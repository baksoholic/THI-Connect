import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul evaluasi KPI." },
      { status: 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const periodId = searchParams.get("periodId") || "";
  const unitId = searchParams.get("unitId") || "";
  const quarter = searchParams.get("quarter") ? Number(searchParams.get("quarter")) : undefined;

  try {
    const where: any = {};
    if (periodId) where.periodId = periodId;
    if (unitId) where.unitId = unitId;
    if (quarter) where.quarter = quarter;

    if ((user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG" || user.role === "PIC_KPI") && user.unitId) {
      where.unitId = user.unitId;
    }

    const evaluations = await prisma.kpiEvaluation.findMany({
      where,
      include: {
        unit: { select: { id: true, code: true, name: true, category: true } },
        period: { select: { id: true, name: true } },
        evaluator: { select: { id: true, name: true } },
      },
      orderBy: [{ quarter: "asc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json({ data: evaluations });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat data evaluasi KPI.", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;

  if (!["SUPERADMIN", "KEPALA_BIDANG", "KEPALA_UNIT", "REVIEWER"].includes(user.role)) {
    return NextResponse.json(
      { message: "Hanya Pimpinan Unit/Bidang atau Reviewer yang dapat mengisi evaluasi." },
      { status: 403 }
    );
  }

  try {
    const { unitId, periodId, quarter, summaryAnalysis, obstacleAnalysis, recommendation } =
      await req.json();

    const targetUnitId =
      user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG"
        ? user.unitId || unitId
        : unitId;

    if (!targetUnitId || !periodId || !quarter || !summaryAnalysis) {
      return NextResponse.json(
        { message: "Unit/Bidang, periode, triwulan, dan ringkasan analisis wajib diisi." },
        { status: 400 }
      );
    }

    const saved = await prisma.kpiEvaluation.upsert({
      where: {
        unitId_periodId_quarter: {
          unitId: targetUnitId,
          periodId,
          quarter: Number(quarter),
        },
      },
      update: {
        summaryAnalysis,
        obstacleAnalysis: obstacleAnalysis || null,
        recommendation: recommendation || null,
        evaluatorId: user.id,
      },
      create: {
        unitId: targetUnitId,
        periodId,
        quarter: Number(quarter),
        summaryAnalysis,
        obstacleAnalysis: obstacleAnalysis || null,
        recommendation: recommendation || null,
        evaluatorId: user.id,
      },
    });

    return NextResponse.json({ message: "Evaluasi kinerja berhasil disimpan.", data: saved });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menyimpan evaluasi kinerja.", error: error.message },
      { status: 500 }
    );
  }
}
