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
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul Program Kerja KPI." },
      { status: 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const periodId = searchParams.get("periodId") || "";
  const unitId = searchParams.get("unitId") || "";
  const status = searchParams.get("status") || "";

  try {
    const where: any = {};
    if (periodId) where.periodId = periodId;
    if (unitId) where.unitId = unitId;
    if (status) where.status = status;

    if ((user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG") && user.unitId) {
      where.unitId = user.unitId;
    }

    const programs = await prisma.workProgram.findMany({
      where,
      include: {
        unit: { select: { id: true, code: true, name: true, category: true } },
        period: { select: { id: true, name: true } },
        pic: { select: { id: true, name: true } },
        kpis: {
          include: {
            indicator: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: programs });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat Program Kerja.", error: error.message },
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
  if (user.role === "YAYASAN" || user.role === "STAFF_TU" || user.role === "REVIEWER") {
    return NextResponse.json(
      { message: "Akses ditolak: Anda tidak memiliki izin menambah program kerja." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const {
      name,
      objective,
      successIndicator,
      target,
      timeline,
      budget,
      status,
      realizationPct,
      evidenceUrl,
      unitId,
      periodId,
      picId,
      indicatorIds,
    } = body;

    const targetUnitId = user.role === "SUPERADMIN" ? unitId || user.unitId : user.unitId;
    if (!name || !objective || !targetUnitId || !periodId) {
      return NextResponse.json(
        { message: "Nama program, tujuan, unit/bidang, dan periode wajib diisi." },
        { status: 400 }
      );
    }

    const created = await prisma.workProgram.create({
      data: {
        name: name.trim(),
        objective: objective.trim(),
        successIndicator: successIndicator?.trim() || "-",
        target: target?.trim() || "100%",
        timeline: timeline?.trim() || "-",
        budget: budget ? Number(budget) : null,
        status: status || "NOT_STARTED",
        realizationPct: Number(realizationPct) || 0,
        evidenceUrl: evidenceUrl || null,
        unitId: targetUnitId,
        periodId,
        picId: picId || user.id,
        kpis: Array.isArray(indicatorIds) && indicatorIds.length > 0
          ? { create: indicatorIds.map((indId: string) => ({ indicatorId: indId })) }
          : undefined,
      },
      include: {
        unit: true,
        kpis: { include: { indicator: true } },
      },
    });

    return NextResponse.json({ message: "Program kerja berhasil ditambahkan.", data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menambahkan program kerja.", error: error.message },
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
  if (user.role === "YAYASAN" || user.role === "STAFF_TU" || user.role === "REVIEWER") {
    return NextResponse.json(
      { message: "Akses ditolak: Anda tidak berwenang mengubah program kerja." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ message: "ID program kerja wajib diisi." }, { status: 400 });
    }

    const existing = await prisma.workProgram.findUnique({
      where: { id: body.id },
      select: { id: true, unitId: true, picId: true },
    });
    if (!existing) {
      return NextResponse.json({ message: "Program kerja tidak ditemukan." }, { status: 404 });
    }

    if (
      user.role !== "SUPERADMIN" &&
      existing.unitId !== user.unitId &&
      existing.picId !== user.id
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Program kerja ini bukan milik unit Anda." },
        { status: 403 }
      );
    }

    const updated = await prisma.workProgram.update({
      where: { id: body.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.objective !== undefined ? { objective: body.objective } : {}),
        ...(body.successIndicator !== undefined ? { successIndicator: body.successIndicator } : {}),
        ...(body.target !== undefined ? { target: body.target } : {}),
        ...(body.timeline !== undefined ? { timeline: body.timeline } : {}),
        ...(body.budget !== undefined ? { budget: body.budget ? Number(body.budget) : null } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.realizationPct !== undefined ? { realizationPct: Number(body.realizationPct) } : {}),
        ...(body.evidenceUrl !== undefined ? { evidenceUrl: body.evidenceUrl } : {}),
      },
    });

    if (Array.isArray(body.indicatorIds)) {
      await prisma.workProgramKpi.deleteMany({ where: { workProgramId: body.id } });
      if (body.indicatorIds.length > 0) {
        await prisma.workProgramKpi.createMany({
          data: body.indicatorIds.map((indicatorId: string) => ({
            workProgramId: body.id,
            indicatorId,
          })),
        });
      }
    }

    return NextResponse.json({ message: "Program kerja diperbarui.", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui program kerja.", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;
  if (user.role === "YAYASAN" || user.role === "STAFF_TU" || user.role === "REVIEWER") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID program wajib disertakan." }, { status: 400 });
    }

    const existing = await prisma.workProgram.findUnique({
      where: { id },
      select: { id: true, unitId: true, picId: true },
    });
    if (!existing) {
      return NextResponse.json({ message: "Program kerja tidak ditemukan." }, { status: 404 });
    }

    if (
      user.role !== "SUPERADMIN" &&
      existing.unitId !== user.unitId &&
      existing.picId !== user.id
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Program kerja ini bukan milik unit Anda." },
        { status: 403 }
      );
    }

    await prisma.workProgram.delete({ where: { id } });
    return NextResponse.json({ message: "Program kerja berhasil dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus program kerja.", error: error.message },
      { status: 500 }
    );
  }
}
