import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/kpiEngine";
import { SessionUser } from "@/types";

function getKpiStatusClassification(pct: number): string {
  if (pct >= 95) return "Sangat Baik";
  if (pct >= 80) return "Baik";
  if (pct >= 65) return "Cukup";
  if (pct >= 40) return "Perlu Perhatian";
  return "Tidak Tercapai";
}

function buildSparkline(dates: Date[], days: number = 7): number[] {
  const now = new Date();
  const buckets = Array(days).fill(0);
  for (const d of dates) {
    const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0 && diffDays < days) {
      buckets[days - 1 - diffDays]++;
    }
  }
  return buckets;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") || "30d";
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const quarterParam = Number(searchParams.get("quarter") || "1");
  const filterUnitId = searchParams.get("unitId") || "";

  // Compute date range
  const now = new Date();
  let startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  let endDate = now;

  if (range === "7d") {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (range === "custom" && fromParam && toParam) {
    startDate = new Date(fromParam);
    endDate = new Date(toParam);
    endDate.setHours(23, 59, 59, 999);
  }

  const prevDurationMs = Math.max(endDate.getTime() - startDate.getTime(), 24 * 60 * 60 * 1000);
  const prevStartDate = new Date(startDate.getTime() - prevDurationMs);

  try {
    // 1. RBAC Document Scope
    const docScopeWhere: any = {};
    if (user.role === "STAFF_TU") {
      docScopeWhere.AND = [
        {
          OR: [
            { isPublic: true },
            {
              AND: [
                { scope: "INTERNAL_UNIT" },
                ...(user.unitId ? [{ unitId: user.unitId }] : [{ uploaderId: user.id }]),
              ],
            },
          ],
        },
      ];
    } else if (user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG") {
      docScopeWhere.AND = [
        {
          OR: [
            { isPublic: true },
            { uploaderId: user.id },
            { accesses: { some: { userId: user.id } } },
            ...(user.role === "KEPALA_BIDANG"
              ? [{ approvalSteps: { some: { approverRole: "KEPALA_BIDANG" } } }]
              : []),
          ],
        },
      ];
    } else if (user.role === "YAYASAN") {
      docScopeWhere.OR = [{ scope: "YAYASAN" }, { isPublic: true }];
    } else if (user.role !== "SUPERADMIN") {
      docScopeWhere.OR = [
        { isPublic: true },
        { uploaderId: user.id },
        { accesses: { some: { userId: user.id } } },
      ];
    }

    const [allScopedDocs, notifications, auditLogs, activePeriod] = await Promise.all([
      prisma.document.findMany({
        where: docScopeWhere,
        include: {
          uploader: { select: { id: true, name: true } },
          unit: { select: { id: true, code: true, name: true } },
          accesses: { select: { userId: true, isReceived: true } },
          approvalSteps: { select: { status: true, approverRole: true, approverSubRole: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.auditLog.findMany({
        where:
          user.role === "SUPERADMIN" || user.role === "YAYASAN"
            ? {}
            : { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.academicPeriod.findFirst({ where: { isActive: true } }),
    ]);

    // Filter docs in current selected window vs previous window
    const docsInRange = allScopedDocs.filter(
      (d) => d.createdAt >= startDate && d.createdAt <= endDate
    );
    const docsPrevRange = allScopedDocs.filter(
      (d) => d.createdAt >= prevStartDate && d.createdAt < startDate
    );

    const calcPctChange = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const incomingAll = allScopedDocs.filter((d) => d.category === "SURAT_MASUK");
    const incomingRange = docsInRange.filter((d) => d.category === "SURAT_MASUK");
    const incomingPrev = docsPrevRange.filter((d) => d.category === "SURAT_MASUK");
    const unreadIncoming = incomingAll.filter((d) =>
      d.accesses.some((a) => (user.role === "SUPERADMIN" || user.role === "YAYASAN" ? !a.isReceived : a.userId === user.id && !a.isReceived))
    ).length;

    const outgoingAll = allScopedDocs.filter((d) => d.category === "SURAT_KELUAR");
    const outgoingRange = docsInRange.filter((d) => d.category === "SURAT_KELUAR");
    const outgoingPrev = docsPrevRange.filter((d) => d.category === "SURAT_KELUAR");
    const pendingOutgoing = outgoingAll.filter(
      (d) => d.status === "SUBMITTED" || d.status === "IN_REVIEW"
    ).length;

    // Tindak lanjut: dokumen menunggu aksi/penerimaan/approval
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const followUpDocs = allScopedDocs.filter((d) => {
      const hasUnreceived = d.accesses.some((a) =>
        user.role === "SUPERADMIN" || user.role === "YAYASAN"
          ? !a.isReceived
          : a.userId === user.id && !a.isReceived
      );
      const isPendingApproval = d.status === "SUBMITTED" || d.status === "IN_REVIEW";
      return hasUnreceived || isPendingApproval;
    });
    const overdueFollowUps = followUpDocs.filter((d) => d.createdAt < sevenDaysAgo).length;
    const completedDocsCount = allScopedDocs.filter((d) => d.status === "APPROVED").length;
    const completionPct =
      allScopedDocs.length > 0 ? Math.round((completedDocsCount / allScopedDocs.length) * 100) : 0;

    // Correspondence analytics (in range)
    const statusDistribution = [
      {
        key: "SUBMITTED",
        label: "Baru / Diajukan",
        count: docsInRange.filter((d) => d.status === "SUBMITTED").length,
        color: "#3B82F6",
      },
      {
        key: "IN_REVIEW",
        label: "Menunggu Persetujuan",
        count: docsInRange.filter((d) => d.status === "IN_REVIEW").length,
        color: "#F59E0B",
      },
      {
        key: "ASSIGNED",
        label: "Didisposisikan",
        count: docsInRange.filter((d) => d.accesses.length > 0).length,
        color: "#087A50",
      },
      {
        key: "RECEIVED",
        label: "Dibaca / Diterima",
        count: docsInRange.filter((d) => d.accesses.some((a) => a.isReceived)).length,
        color: "#D6AD50",
      },
      {
        key: "APPROVED",
        label: "Selesai / Disetujui",
        count: docsInRange.filter((d) => d.status === "APPROVED").length,
        color: "#16A34A",
      },
      {
        key: "REJECTED",
        label: "Ditolak",
        count: docsInRange.filter((d) => d.status === "REJECTED").length,
        color: "#DC2626",
      },
    ];

    // 2. KPI Analytics (omitted for STAFF_TU)
    let kpiAchievement: {
      avgAchievement: number;
      targetPct: number;
      achievedCount: number;
      totalKpis: number;
      statusLabel: string;
    } | null = null;

    let kpiAnalytics: {
      quarterlyTrends: Array<{ quarter: string; avgAchievement: number; targetPct: number; submittedCount: number }>;
      perspectiveStats: Array<{ id: string; code: string; name: string; kpiCount: number; avgAchievement: number }>;
      unitPerformance: Array<{
        id: string;
        code: string;
        name: string;
        category: string;
        totalKpi: number;
        avgAchievement: number;
        targetPct: number;
        statusLabel: string;
      }>;
    } | null = null;

    if (user.role !== "STAFF_TU" && activePeriod) {
      const kpiWhere: any = { periodId: activePeriod.id, isActive: true };
      if (filterUnitId) kpiWhere.unitId = filterUnitId;

      if (user.role === "KEPALA_UNIT" && user.unitId) {
        kpiWhere.unitId = user.unitId;
      } else if (user.role === "KEPALA_BIDANG" && user.unitId) {
        kpiWhere.OR = [{ bidangId: user.unitId }, { unitId: user.unitId }];
      } else if (user.role === "PIC_KPI") {
        kpiWhere.picId = user.id;
      }

      const [indicators, perspectives, units] = await Promise.all([
        prisma.kpiIndicator.findMany({
          where: kpiWhere,
          include: {
            perspective: true,
            unit: true,
            bidang: true,
            realizations: { where: { periodId: activePeriod.id } },
          },
        }),
        prisma.strategicPerspective.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.unit.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      ]);

      let sumAch = 0;
      let counted = 0;
      let achievedCount = 0;
      for (const ind of indicators) {
        const r = ind.realizations.find((x) => x.quarter === quarterParam);
        if (r && r.realizationValue !== null && r.realizationValue !== undefined) {
          counted++;
          sumAch += r.achievementPct;
          if (r.statusColor === "GREEN") achievedCount++;
        }
      }
      const avgAchievement = counted > 0 ? round2(sumAch / counted) : 0;

      kpiAchievement = {
        avgAchievement,
        targetPct: 100,
        achievedCount,
        totalKpis: indicators.length,
        statusLabel: getKpiStatusClassification(avgAchievement),
      };

      const quarterlyTrends = [1, 2, 3, 4].map((q) => {
        let qSum = 0;
        let qCount = 0;
        for (const ind of indicators) {
          const r = ind.realizations.find((x) => x.quarter === q);
          if (r && r.realizationValue !== null && r.realizationValue !== undefined) {
            qSum += r.achievementPct;
            qCount++;
          }
        }
        return {
          quarter: `Q${q}`,
          avgAchievement: qCount > 0 ? round2(qSum / qCount) : 0,
          targetPct: 100,
          submittedCount: qCount,
        };
      });

      const perspectiveStats = perspectives.map((p) => {
        const pInds = indicators.filter((i) => i.perspectiveId === p.id);
        let pSum = 0;
        let pCount = 0;
        for (const ind of pInds) {
          const r = ind.realizations.find((x) => x.quarter === quarterParam);
          if (r && r.realizationValue !== null && r.realizationValue !== undefined) {
            pSum += r.achievementPct;
            pCount++;
          }
        }
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          kpiCount: pInds.length,
          avgAchievement: pCount > 0 ? round2(pSum / pCount) : 0,
        };
      });

      const unitPerformance = units
        .map((u) => {
          const uInds = indicators.filter((i) => i.unitId === u.id || i.bidangId === u.id);
          if (uInds.length === 0) return null;
          let uSum = 0;
          let uCount = 0;
          for (const ind of uInds) {
            const r = ind.realizations.find((x) => x.quarter === quarterParam);
            if (r && r.realizationValue !== null && r.realizationValue !== undefined) {
              uSum += r.achievementPct;
              uCount++;
            }
          }
          const avg = uCount > 0 ? round2(uSum / uCount) : 0;
          return {
            id: u.id,
            code: u.code,
            name: u.name,
            category: u.category,
            totalKpi: uInds.length,
            avgAchievement: avg,
            targetPct: 100,
            statusLabel: uCount === 0 ? "Belum Ada Data" : getKpiStatusClassification(avg),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => b.avgAchievement - a.avgAchievement);

      kpiAnalytics = { quarterlyTrends, perspectiveStats, unitPerformance };
    }

    // Resolve user names for audit logs
    const auditUserIds = Array.from(
      new Set(auditLogs.map((l) => l.userId).filter((id): id is string => Boolean(id)))
    );
    const auditUsers =
      auditUserIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: auditUserIds } },
            select: { id: true, name: true },
          })
        : [];
    const auditUserNameMap = new Map(auditUsers.map((u) => [u.id, u.name]));

    // Recent activities combined from auditLogs & recent documents
    const recentActivities =
      auditLogs.length > 0
        ? auditLogs.map((log) => ({
            id: log.id,
            description: log.details || log.action,
            userName: (log.userId && auditUserNameMap.get(log.userId)) || "Sistem",
            timestamp: log.createdAt,
            status: log.action,
            href:
              log.entityType === "KPI"
                ? "/dashboard/kpi/monitoring"
                : "/dashboard/documents",
          }))
        : allScopedDocs.slice(0, 8).map((doc) => ({
            id: doc.id,
            description: `${doc.documentNumber} — ${doc.title}`,
            userName: doc.uploader?.name || "Sistem",
            timestamp: doc.createdAt,
            status: doc.status,
            href: "/dashboard/documents",
          }));

    return NextResponse.json({
      activePeriod: activePeriod
        ? { id: activePeriod.id, name: activePeriod.name, label: activePeriod.label }
        : null,
      metrics: {
        suratMasuk: {
          total: incomingAll.length,
          unread: unreadIncoming,
          changePct: calcPctChange(incomingRange.length, incomingPrev.length),
          sparkline: buildSparkline(incomingAll.map((d) => d.createdAt)),
        },
        suratKeluar: {
          total: outgoingAll.length,
          pendingApproval: pendingOutgoing,
          changePct: calcPctChange(outgoingRange.length, outgoingPrev.length),
          sparkline: buildSparkline(outgoingAll.map((d) => d.createdAt)),
        },
        tindakLanjut: {
          total: followUpDocs.length,
          overdue: overdueFollowUps,
          completionPct,
          sparkline: buildSparkline(followUpDocs.map((d) => d.createdAt)),
        },
        kpiAchievement,
      },
      correspondenceAnalytics: {
        incomingCount: incomingRange.length,
        outgoingCount: outgoingRange.length,
        otherCount: Math.max(docsInRange.length - incomingRange.length - outgoingRange.length, 0),
        totalInRange: docsInRange.length,
        statusDistribution,
      },
      kpiAnalytics,
      recentActivities,
      reminders: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
    });
  } catch (error: any) {
    console.error("Dashboard overview error:", error);
    return NextResponse.json(
      { message: "Gagal memuat ringkasan dashboard.", error: error.message },
      { status: 500 }
    );
  }
}
