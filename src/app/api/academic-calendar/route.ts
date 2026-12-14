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

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "";
  const unitId = searchParams.get("unitId") || "";
  const periodId = searchParams.get("periodId") || "";
  const search = (searchParams.get("search") || "").trim();

  try {
    const where: any = {};
    if (category) where.category = category;
    if (unitId) where.unitId = unitId;
    if (periodId) where.periodId = periodId;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [events, units, periods] = await Promise.all([
      prisma.academicEvent.findMany({
        where,
        include: {
          unit: { select: { id: true, code: true, name: true } },
          period: { select: { id: true, name: true, label: true } },
        },
        orderBy: { startDate: "asc" },
      }),
      prisma.unit.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, category: true },
        orderBy: [{ category: "asc" }, { name: "asc" }],
      }),
      prisma.academicPeriod.findMany({
        orderBy: { startDate: "desc" },
        select: { id: true, name: true, label: true, isActive: true },
      }),
    ]);

    return NextResponse.json({ events, units, periods });
  } catch (error: any) {
    console.error("Error GET academic-calendar:", error);
    return NextResponse.json(
      { message: "Gagal memuat kalender akademik.", error: error.message },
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
  if (user.role !== "SUPERADMIN" && user.role !== "KEPALA_BIDANG" && user.role !== "KEPALA_UNIT") {
    return NextResponse.json(
      { message: "Hanya Superadmin, Kepala Bidang, atau Kepala Unit yang dapat menambah agenda." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { title, description, category, startDate, endDate, isAllDay, unitId, periodId } = body;

    if (!title || !startDate) {
      return NextResponse.json(
        { message: "Judul agenda dan tanggal mulai wajib diisi." },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : new Date(startDate);

    // Kepala Unit/Bidang otomatis mengaitkan ke unitnya jika tidak Superadmin
    const resolvedUnitId =
      user.role === "SUPERADMIN" ? unitId || null : user.unitId || unitId || null;

    const created = await prisma.academicEvent.create({
      data: {
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        category: category || "KEGIATAN_AKADEMIK",
        startDate: start,
        endDate: end < start ? start : end,
        isAllDay: isAllDay !== false,
        unitId: resolvedUnitId,
        periodId: periodId || null,
        createdById: user.id,
      },
      include: {
        unit: { select: { id: true, code: true, name: true } },
        period: { select: { id: true, name: true, label: true } },
      },
    });

    return NextResponse.json(
      { message: "Agenda kalender akademik berhasil ditambahkan.", data: created },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error POST academic-calendar:", error);
    return NextResponse.json(
      { message: "Gagal menambah agenda.", error: error.message },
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
  if (user.role !== "SUPERADMIN" && user.role !== "KEPALA_BIDANG" && user.role !== "KEPALA_UNIT") {
    return NextResponse.json(
      { message: "Anda tidak memiliki izin mengubah agenda." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { id, title, description, category, startDate, endDate, isAllDay, unitId, periodId } =
      body;
    if (!id) {
      return NextResponse.json({ message: "ID agenda wajib diisi." }, { status: 400 });
    }

    const existing = await prisma.academicEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Agenda tidak ditemukan." }, { status: 404 });
    }

    if (user.role !== "SUPERADMIN" && existing.createdById !== user.id) {
      return NextResponse.json(
        { message: "Anda hanya dapat mengubah agenda yang Anda buat sendiri." },
        { status: 403 }
      );
    }

    const start = startDate ? new Date(startDate) : existing.startDate;
    const end = endDate ? new Date(endDate) : existing.endDate;

    const updated = await prisma.academicEvent.update({
      where: { id },
      data: {
        title: title ? String(title).trim() : existing.title,
        description:
          description !== undefined ? (description ? String(description).trim() : null) : existing.description,
        category: category || existing.category,
        startDate: start,
        endDate: end < start ? start : end,
        isAllDay: typeof isAllDay === "boolean" ? isAllDay : existing.isAllDay,
        unitId: unitId !== undefined ? unitId || null : existing.unitId,
        periodId: periodId !== undefined ? periodId || null : existing.periodId,
      },
      include: {
        unit: { select: { id: true, code: true, name: true } },
        period: { select: { id: true, name: true, label: true } },
      },
    });

    return NextResponse.json({ message: "Agenda berhasil diperbarui.", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui agenda.", error: error.message },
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
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ message: "ID agenda wajib diisi." }, { status: 400 });
  }

  try {
    const existing = await prisma.academicEvent.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Agenda tidak ditemukan." }, { status: 404 });
    }

    if (user.role !== "SUPERADMIN" && existing.createdById !== user.id) {
      return NextResponse.json(
        { message: "Anda tidak memiliki izin menghapus agenda ini." },
        { status: 403 }
      );
    }

    await prisma.academicEvent.delete({ where: { id } });
    return NextResponse.json({ message: "Agenda berhasil dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus agenda.", error: error.message },
      { status: 500 }
    );
  }
}
