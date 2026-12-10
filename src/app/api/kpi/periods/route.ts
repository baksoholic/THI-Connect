import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  try {
    const periods = await prisma.academicPeriod.findMany({
      orderBy: { startDate: "desc" },
    });
    return NextResponse.json({ data: periods });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat periode penilaian.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Hanya Superadmin yang dapat membuat periode penilaian baru." },
      { status: 403 }
    );
  }

  try {
    const { name, label, startDate, endDate, isActive } = await req.json();
    if (!name || !startDate || !endDate) {
      return NextResponse.json(
        { message: "Nama periode, tanggal mulai, dan tanggal selesai wajib diisi." },
        { status: 400 }
      );
    }

    if (isActive) {
      await prisma.academicPeriod.updateMany({ data: { isActive: false } });
    }

    const created = await prisma.academicPeriod.create({
      data: {
        name: name.trim(),
        label: label?.trim() || `Tahun Pelajaran ${name.trim()}`,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: Boolean(isActive),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "CREATE_PERIOD",
        entityType: "ACADEMIC_PERIOD",
        entityId: created.id,
        details: `Membuat periode penilaian ${created.name}`,
      },
    });

    return NextResponse.json({ message: "Periode penilaian berhasil dibuat.", data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal membuat periode penilaian.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const { id, isActive } = await req.json();
    if (!id) {
      return NextResponse.json({ message: "ID periode wajib diisi." }, { status: 400 });
    }

    if (isActive) {
      await prisma.academicPeriod.updateMany({ data: { isActive: false } });
    }

    const updated = await prisma.academicPeriod.update({
      where: { id },
      data: { isActive: Boolean(isActive) },
    });

    return NextResponse.json({ message: "Status periode diperbarui.", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui periode.", error: error.message },
      { status: 500 }
    );
  }
}
