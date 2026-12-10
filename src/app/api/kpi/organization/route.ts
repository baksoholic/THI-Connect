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
    const [units, perspectives, categories, users] = await Promise.all([
      prisma.unit.findMany({
        orderBy: [{ category: "asc" }, { name: "asc" }],
      }),
      prisma.strategicPerspective.findMany({
        orderBy: { sortOrder: "asc" },
      }),
      prisma.kpiCategory.findMany({
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          unitId: true,
          role: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      units,
      perspectives,
      categories,
      users,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat struktur organisasi.", error: error.message },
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
      { message: "Hanya Superadmin yang dapat menambah struktur organisasi." },
      { status: 403 }
    );
  }

  try {
    const { code, name, category, parentId } = await req.json();
    if (!code || !name) {
      return NextResponse.json(
        { message: "Kode dan Nama Unit/Bidang wajib diisi." },
        { status: 400 }
      );
    }

    const cleanCode = code.toUpperCase().trim().replace(/\s+/g, "_");
    const created = await prisma.unit.create({
      data: {
        code: cleanCode,
        name: name.trim(),
        category: category || "UNIT",
        parentId: parentId || null,
        source: "LOCAL",
      },
    });

    return NextResponse.json({ message: "Unit/Bidang berhasil ditambahkan.", data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menambah struktur organisasi (pastikan kode unik).", error: error.message },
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
    const { id, name, category, isActive } = await req.json();
    if (!id) {
      return NextResponse.json({ message: "ID unit wajib diisi." }, { status: 400 });
    }

    const updated = await prisma.unit.update({
      where: { id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(category ? { category } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });

    return NextResponse.json({ message: "Struktur organisasi diperbarui.", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui unit.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID unit wajib disertakan." }, { status: 400 });
    }

    await prisma.unit.delete({ where: { id } });
    return NextResponse.json({ message: "Unit/Bidang berhasil dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Unit tidak dapat dihapus karena masih memiliki data KPI/Pengguna terkait.", error: error.message },
      { status: 400 }
    );
  }
}
