import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/kpiEngine";
import { SessionUser } from "@/types";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul KPI." },
      { status: 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const requestedPeriodId = searchParams.get("periodId") || "";
  const quarter = searchParams.get("quarter") ? Number(searchParams.get("quarter")) : 1;
  const bidangId = searchParams.get("bidangId") || "";
  const unitId = searchParams.get("unitId") || "";
  const categoryId = searchParams.get("categoryId") || "";

  try {
    const periods = await prisma.academicPeriod.findMany({ orderBy: { startDate: "desc" } });
    const activePeriod =
      periods.find((p) => p.id === requestedPeriodId) ||
      periods.find((p) => p.isActive) ||
      periods[0];

    if (!activePeriod) {
      return NextResponse.json({
        periods: [],
        summary: {
          totalKpis: 0,
          totalBidang: 0,
          totalUnits: 0,
          avgAchievement: 0,
          achievedCount: 0,
          achievedPct: 0,
          inProgressCount: 0,
          notAchievedCount: 0,
          noDataCount: 0,
        },
        quarterlyTrends: [],
        bidangRankings: [],
        unitRankings: [],
        perspectiveStats: [],
      });
    }

    const where: any = {
      periodId: activePeriod.id,
      isActive: true,
    };

    if (bidangId) where.bidangId = bidangId;
    if (unitId) where.unitId = unitId;
    if (categoryId) where.categoryId = categoryId;

    // RBAC Isolation untuk selain Superadmin / Yayasan / Reviewer
    if (user.role === "KEPALA_UNIT" && user.unitId) {
      where.unitId = user.unitId;
    } else if (user.role === "KEPALA_BIDANG" && user.unitId) {
      where.OR = [{ bidangId: user.unitId }, { unitId: user.unitId }];
    } else if (user.role === "PIC_KPI") {
      where.picId = user.id;
    }

    const [indicators, allUnits, perspectives] = await Promise.all([
      prisma.kpiIndicator.findMany({
        where,
        include: {
          perspective: true,
          bidang: true,
          unit: true,
          realizations: {
            where: { periodId: activePeriod.id },
          },
        },
      }),
      prisma.unit.findMany({ where: { isActive: true } }),
      prisma.strategicPerspective.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    const totalBidang = allUnits.filter((u) => u.category === "BIDANG" || u.category === "SATGAS").length;
    const totalUnits = allUnits.filter((u) => u.category === "UNIT").length;

    // Hitung summary pada triwulan terpilih
    let achievedCount = 0;
    let inProgressCount = 0;
    let notAchievedCount = 0;
    let noDataCount = 0;
    let sumAchievement = 0;
    let countedWithRealization = 0;

    for (const ind of indicators) {
      const r = ind.realizations.find((item) => item.quarter === quarter);
      if (!r || r.realizationValue === null || r.realizationValue === undefined) {
        noDataCount++;
        continue;
      }
      countedWithRealization++;
      sumAchievement += r.achievementPct;

      if (r.statusColor === "GREEN") achievedCount++;
      else if (r.statusColor === "YELLOW") inProgressCount++;
      else if (r.statusColor === "RED") notAchievedCount++;
      else noDataCount++;
    }

    const totalKpis = indicators.length;
    const avgAchievement =
      countedWithRealization > 0 ? round2(sumAchievement / countedWithRealization) : 0;
    const achievedPct = totalKpis > 0 ? round2((achievedCount / totalKpis) * 100) : 0;

    // Tren pencapaian Q1 - Q4
    const quarterlyTrends = [1, 2, 3, 4].map((q) => {
      const qRealizations = indicators
        .map((ind) => ind.realizations.find((r) => r.quarter === q))
        .filter((r) => r && r.realizationValue !== null);
      const avg =
        qRealizations.length > 0
          ? round2(
              qRealizations.reduce((acc, r) => acc + (r?.achievementPct || 0), 0) /
                qRealizations.length
            )
          : 0;
      return {
        quarter: `Q${q}`,
        avgAchievement: avg,
        submittedCount: qRealizations.length,
      };
    });

    // Ranking Bidang
    const bidangList = allUnits.filter((u) => u.category === "BIDANG" || u.category === "SATGAS");
    const bidangRankings = bidangList
      .map((b) => {
        const bInds = indicators.filter((ind) => ind.bidangId === b.id || ind.unitId === b.id);
        const reals = bInds
          .map((ind) => ind.realizations.find((r) => r.quarter === quarter))
          .filter((r) => r && r.realizationValue !== null);
        const avg =
          reals.length > 0
            ? round2(reals.reduce((acc, r) => acc + (r?.achievementPct || 0), 0) / reals.length)
            : 0;
        return {
          id: b.id,
          code: b.code,
          name: b.name,
          kpiCount: bInds.length,
          avgAchievement: avg,
        };
      })
      .sort((a, b) => b.avgAchievement - a.avgAchievement);

    // Ranking Unit Sekolah
    const unitList = allUnits.filter((u) => u.category === "UNIT");
    const unitRankings = unitList
      .map((u) => {
        const uInds = indicators.filter((ind) => ind.unitId === u.id);
        const reals = uInds
          .map((ind) => ind.realizations.find((r) => r.quarter === quarter))
          .filter((r) => r && r.realizationValue !== null);
        const avg =
          reals.length > 0
            ? round2(reals.reduce((acc, r) => acc + (r?.achievementPct || 0), 0) / reals.length)
            : 0;
        return {
          id: u.id,
          code: u.code,
          name: u.name,
          kpiCount: uInds.length,
          avgAchievement: avg,
        };
      })
      .sort((a, b) => b.avgAchievement - a.avgAchievement);

    // Kontribusi 8 Perspektif Strategis
    const perspectiveStats = perspectives.map((p) => {
      const pInds = indicators.filter((ind) => ind.perspectiveId === p.id);
      const reals = pInds
        .map((ind) => ind.realizations.find((r) => r.quarter === quarter))
        .filter((r) => r && r.realizationValue !== null);
      const avg =
        reals.length > 0
          ? round2(reals.reduce((acc, r) => acc + (r?.achievementPct || 0), 0) / reals.length)
          : 0;
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        kpiCount: pInds.length,
        avgAchievement: avg,
      };
    });

    return NextResponse.json({
      activePeriod,
      periods,
      summary: {
        totalKpis,
        totalBidang,
        totalUnits,
        avgAchievement,
        achievedCount,
        achievedPct,
        inProgressCount,
        notAchievedCount,
        noDataCount,
      },
      quarterlyTrends,
      bidangRankings,
      unitRankings,
      perspectiveStats,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat Executive Dashboard KPI.", error: error.message },
      { status: 500 }
    );
  }
}
