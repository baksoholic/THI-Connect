import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateKpiMetrics } from "@/lib/kpiEngine";
import { generateStandardizedFilename } from "@/lib/fileNaming";
import { uploadDocumentToStorage } from "@/lib/gdrive";
import { SessionUser } from "@/types";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;

  if (user.role === "YAYASAN" || user.role === "STAFF_TU" || user.role === "REVIEWER") {
    return NextResponse.json(
      { message: "Akses ditolak: Anda tidak memiliki izin menginput realisasi KPI." },
      { status: 403 }
    );
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let indicatorId = "";
    let periodId = "";
    let quarter = 1;
    let realizationValue: number | null = null;
    let achievementNote = "";
    let obstacleNote = "";
    let followUpPlan = "";
    let submitForReview = false;
    let file: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      indicatorId = String(formData.get("indicatorId") || "");
      periodId = String(formData.get("periodId") || "");
      quarter = Number(formData.get("quarter") || 1);
      const rawVal = formData.get("realizationValue");
      realizationValue = rawVal !== null && rawVal !== "" ? Number(rawVal) : null;
      achievementNote = String(formData.get("achievementNote") || "");
      obstacleNote = String(formData.get("obstacleNote") || "");
      followUpPlan = String(formData.get("followUpPlan") || "");
      submitForReview = formData.get("submitForReview") === "true";
      file = formData.get("evidenceFile") as File | null;
    } else {
      const body = await req.json();
      indicatorId = body.indicatorId;
      periodId = body.periodId;
      quarter = Number(body.quarter || 1);
      realizationValue =
        body.realizationValue !== null && body.realizationValue !== undefined && body.realizationValue !== ""
          ? Number(body.realizationValue)
          : null;
      achievementNote = body.achievementNote || "";
      obstacleNote = body.obstacleNote || "";
      followUpPlan = body.followUpPlan || "";
      submitForReview = Boolean(body.submitForReview);
    }

    if (!indicatorId || !periodId || ![1, 2, 3, 4].includes(quarter)) {
      return NextResponse.json(
        { message: "Indikator, periode, dan triwulan (1-4) wajib valid." },
        { status: 400 }
      );
    }

    const indicator = await prisma.kpiIndicator.findUnique({
      where: { id: indicatorId },
      include: { unit: true },
    });

    if (!indicator) {
      return NextResponse.json({ message: "Indikator KPI tidak ditemukan." }, { status: 404 });
    }

    // RBAC Ownership Guard untuk input realisasi KPI
    if (user.role === "KEPALA_UNIT" && indicator.unitId !== user.unitId) {
      return NextResponse.json(
        { message: "Akses ditolak: Indikator KPI ini bukan milik unit Anda." },
        { status: 403 }
      );
    }
    if (
      user.role === "KEPALA_BIDANG" &&
      indicator.bidangId !== user.unitId &&
      indicator.unitId !== user.unitId
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Indikator KPI ini bukan milik bidang Anda." },
        { status: 403 }
      );
    }
    if (
      user.role === "PIC_KPI" &&
      indicator.picId !== user.id &&
      (!user.unitId || indicator.unitId !== user.unitId)
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda bukan PIC indikator KPI ini." },
        { status: 403 }
      );
    }

    // Cek existing realization
    const existing = await prisma.kpiRealization.findUnique({
      where: { indicatorId_periodId_quarter: { indicatorId, periodId, quarter } },
    });

    if (existing?.workflowStatus === "APPROVED" && user.role !== "SUPERADMIN") {
      return NextResponse.json(
        { message: "Realisasi ini sudah berstatus APPROVED. Hubungi Superadmin untuk membuka kembali." },
        { status: 403 }
      );
    }

    // Target sesuai triwulan
    const targetMap: Record<number, number> = {
      1: indicator.q1Target || indicator.annualTarget,
      2: indicator.q2Target || indicator.annualTarget,
      3: indicator.q3Target || indicator.annualTarget,
      4: indicator.q4Target || indicator.annualTarget,
    };
    const targetValue = targetMap[quarter] ?? indicator.annualTarget;

    // Upload dokumen bukti jika ada
    let evidenceUrl = existing?.evidenceUrl || null;
    let evidenceFilename = existing?.evidenceFilename || null;
    if (file && file.size > 0) {
      const unitCode = indicator.unit?.code || user.unitCode || "KPI";
      const { storedFilename } = generateStandardizedFilename(unitCode, file.name);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadDocumentToStorage(
        buffer,
        file.type || "application/pdf",
        storedFilename
      );
      evidenceUrl = uploaded.webViewLink;
      evidenceFilename = storedFilename;
    }

    // Kalkulasi otomatis via KPI Calculation Engine
    const metrics = calculateKpiMetrics({
      indicatorType: indicator.indicatorType,
      targetValue,
      realizationValue,
      weight: indicator.weight,
    });

    const nextWorkflow = submitForReview ? "SUBMITTED" : existing?.workflowStatus || "DRAFT";

    const saved = await prisma.kpiRealization.upsert({
      where: { indicatorId_periodId_quarter: { indicatorId, periodId, quarter } },
      update: {
        targetValue,
        realizationValue,
        achievementPct: metrics.achievementPct,
        weightedScore: metrics.weightedScore,
        statusColor: metrics.statusColor,
        workflowStatus: nextWorkflow,
        achievementNote,
        obstacleNote,
        followUpPlan,
        evidenceUrl,
        evidenceFilename,
        submittedById: user.id,
        submittedAt: submitForReview ? new Date() : existing?.submittedAt,
      },
      create: {
        indicatorId,
        periodId,
        quarter,
        targetValue,
        realizationValue,
        achievementPct: metrics.achievementPct,
        weightedScore: metrics.weightedScore,
        statusColor: metrics.statusColor,
        workflowStatus: nextWorkflow,
        achievementNote,
        obstacleNote,
        followUpPlan,
        evidenceUrl,
        evidenceFilename,
        submittedById: user.id,
        submittedAt: submitForReview ? new Date() : null,
      },
    });

    // Catat riwayat perubahan data
    await prisma.kpiRealizationHistory.create({
      data: {
        realizationId: saved.id,
        userId: user.id,
        previousValue: existing?.realizationValue ?? null,
        newValue: realizationValue,
        action: submitForReview ? "SUBMIT" : existing ? "UPDATE" : "INPUT",
        note: achievementNote || `Triwulan ${quarter} diperbarui`,
      },
    });

    // Notifikasi jika diajukan untuk review
    if (submitForReview) {
      const reviewers = await prisma.user.findMany({
        where: { role: { name: { in: ["SUPERADMIN", "REVIEWER"] } }, isActive: true },
        select: { id: true },
      });
      if (reviewers.length > 0) {
        await prisma.notification.createMany({
          data: reviewers.map((r) => ({
            userId: r.id,
            title: "Pengajuan Review Realisasi KPI",
            message: `${user.name} mengajukan realisasi Q${quarter} untuk ${indicator.code} (${indicator.name}).`,
            type: "KPI_SUBMITTED",
            referenceId: saved.id,
          })),
        });
      }
    }

    return NextResponse.json({
      message: submitForReview
        ? "Realisasi KPI disimpan dan diajukan untuk direview."
        : "Realisasi KPI berhasil disimpan.",
      data: saved,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menyimpan realisasi KPI.", error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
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

  try {
    const { realizationId, action, reviewNote } = await req.json();
    // action: "SUBMIT" | "REVIEW" | "REVISE" | "APPROVE" | "REOPEN"

    if (!realizationId || !action) {
      return NextResponse.json({ message: "ID realisasi dan aksi wajib diisi." }, { status: 400 });
    }

    const existing = await prisma.kpiRealization.findUnique({
      where: { id: realizationId },
      include: { indicator: true },
    });
    if (!existing) {
      return NextResponse.json({ message: "Data realisasi tidak ditemukan." }, { status: 404 });
    }

    let nextStatus = existing.workflowStatus;
    const updateData: any = {};

    if (action === "SUBMIT") {
      if (user.role === "YAYASAN" || user.role === "REVIEWER") {
        return NextResponse.json({ message: "Anda tidak berwenang mengajukan realisasi." }, { status: 403 });
      }
      if (user.role === "KEPALA_UNIT" && existing.indicator.unitId !== user.unitId) {
        return NextResponse.json({ message: "Akses ditolak: Bukan realisasi unit Anda." }, { status: 403 });
      }
      if (
        user.role === "KEPALA_BIDANG" &&
        existing.indicator.bidangId !== user.unitId &&
        existing.indicator.unitId !== user.unitId
      ) {
        return NextResponse.json({ message: "Akses ditolak: Bukan realisasi bidang Anda." }, { status: 403 });
      }
      if (
        user.role === "PIC_KPI" &&
        existing.indicator.picId !== user.id &&
        (!user.unitId || existing.indicator.unitId !== user.unitId)
      ) {
        return NextResponse.json({ message: "Akses ditolak: Anda bukan PIC indikator ini." }, { status: 403 });
      }
      nextStatus = "SUBMITTED";
      updateData.submittedById = user.id;
      updateData.submittedAt = new Date();
    } else if (action === "REVIEW") {
      if (!["SUPERADMIN", "REVIEWER"].includes(user.role)) {
        return NextResponse.json({ message: "Hanya Reviewer/Superadmin yang dapat memverifikasi." }, { status: 403 });
      }
      nextStatus = "REVIEWED";
      updateData.reviewedById = user.id;
      updateData.reviewedAt = new Date();
      updateData.reviewNote = reviewNote || null;
    } else if (action === "REVISE") {
      if (!["SUPERADMIN", "REVIEWER"].includes(user.role)) {
        return NextResponse.json({ message: "Hanya Reviewer/Superadmin yang dapat mengembalikan untuk revisi." }, { status: 403 });
      }
      nextStatus = "DRAFT";
      updateData.reviewNote = reviewNote || "Dikembalikan untuk revisi";
    } else if (action === "APPROVE") {
      if (!["SUPERADMIN", "YAYASAN"].includes(user.role)) {
        return NextResponse.json({ message: "Hanya Superadmin/Yayasan yang dapat menyetujui KPI." }, { status: 403 });
      }
      nextStatus = "APPROVED";
      updateData.approvedById = user.id;
      updateData.approvedAt = new Date();
      updateData.reviewNote = reviewNote || existing.reviewNote;
    } else if (action === "REOPEN") {
      if (user.role !== "SUPERADMIN") {
        return NextResponse.json({ message: "Hanya Superadmin yang dapat membuka kembali KPI yang sudah disetujui." }, { status: 403 });
      }
      nextStatus = "DRAFT";
      updateData.reviewNote = reviewNote || "Dibuka kembali oleh Administrator";
    }

    updateData.workflowStatus = nextStatus;

    const updated = await prisma.kpiRealization.update({
      where: { id: realizationId },
      data: updateData,
    });

    await prisma.kpiRealizationHistory.create({
      data: {
        realizationId: updated.id,
        userId: user.id,
        previousValue: existing.realizationValue,
        newValue: existing.realizationValue,
        action,
        note: reviewNote || `Status diubah menjadi ${nextStatus}`,
      },
    });

    if (existing.submittedById) {
      await prisma.notification.create({
        data: {
          userId: existing.submittedById,
          title: `Status KPI: ${nextStatus}`,
          message: `Realisasi Q${existing.quarter} untuk ${existing.indicator.code} telah di-${action.toLowerCase()} oleh ${user.name}.`,
          type: `KPI_${action}`,
          referenceId: updated.id,
        },
      });
    }

    return NextResponse.json({ message: `Status realisasi diperbarui menjadi ${nextStatus}.`, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memproses workflow realisasi.", error: error.message },
      { status: 500 }
    );
  }
}
