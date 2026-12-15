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
  const includeAll = searchParams.get("all") === "true";
  const direction = searchParams.get("direction") || "";

  try {
    const where: any = includeAll ? {} : { isActive: true };
    if (direction === "MASUK" || direction === "KELUAR") {
      where.direction = { in: [direction, "BOTH"] };
    }

    const types = await prisma.documentType.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ data: types });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat daftar tipe dokumen.", error: error.message },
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
      { message: "Akses ditolak: Hanya Superadmin yang dapat menambah tipe dokumen." },
      { status: 403 }
    );
  }

  try {
    const { code, name, direction, description, sortOrder } = await req.json();
    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { message: "Nama tipe dokumen wajib diisi." },
        { status: 400 }
      );
    }

    const validDirection = ["MASUK", "KELUAR", "BOTH"].includes(direction)
      ? direction
      : "BOTH";

    const cleanCode = (code ? String(code) : String(name))
      .toUpperCase()
      .trim()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");

    if (!cleanCode) {
      return NextResponse.json({ message: "Kode tipe dokumen tidak valid." }, { status: 400 });
    }

    const existing = await prisma.documentType.findUnique({ where: { code: cleanCode } });
    if (existing) {
      return NextResponse.json(
        { message: `Kode tipe dokumen "${cleanCode}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const created = await prisma.documentType.create({
      data: {
        code: cleanCode,
        name: String(name).trim(),
        direction: validDirection,
        description: description ? String(description).trim() : null,
        sortOrder: Number(sortOrder) || 0,
        isActive: true,
      },
    });

    return NextResponse.json(
      { message: "Tipe dokumen baru berhasil ditambahkan.", data: created },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menambah tipe dokumen.", error: error.message },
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
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat mengubah tipe dokumen." },
      { status: 403 }
    );
  }

  try {
    const { id, name, direction, description, isActive, sortOrder } = await req.json();
    if (!id) {
      return NextResponse.json({ message: "ID tipe dokumen wajib diisi." }, { status: 400 });
    }

    const updated = await prisma.documentType.update({
      where: { id },
      data: {
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {}),
        ...(direction && ["MASUK", "KELUAR", "BOTH"].includes(direction)
          ? { direction }
          : {}),
        ...(description !== undefined
          ? { description: description ? String(description).trim() : null }
          : {}),
        ...(typeof isActive === "boolean" ? { isActive } : {}),
        ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) || 0 } : {}),
      },
    });

    return NextResponse.json({
      message: "Tipe dokumen berhasil diperbarui.",
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui tipe dokumen.", error: error.message },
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
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat menghapus tipe dokumen." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID tipe dokumen wajib diisi." }, { status: 400 });
    }

    await prisma.documentType.delete({ where: { id } });
    return NextResponse.json({ message: "Tipe dokumen berhasil dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus tipe dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
