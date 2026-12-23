import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteDocumentFromStorage } from "@/lib/gdrive";
import { SessionUser } from "@/types";

const ALLOWED_CATEGORIES = [
  "SURAT_MASUK",
  "SURAT_KELUAR",
  "LAPORAN_BULANAN",
  "LAPORAN_KEUANGAN",
  "LAPORAN_KEGIATAN",
  "PROPOSAL",
  "LAINNYA",
];

const ALLOWED_SCOPES = ["YAYASAN", "INTERNAL_UNIT"];

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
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
    const body = await req.json();
    const { category, scope, isPublic, description } = body;

    if (!category || typeof category !== "string") {
      return NextResponse.json(
        { message: "Tipe/kategori dokumen tidak valid." },
        { status: 400 }
      );
    }

    const dbTypeCount = await prisma.documentType.count();
    if (dbTypeCount > 0) {
      const validType = await prisma.documentType.findFirst({
        where: { code: category },
      });
      if (!validType) {
        return NextResponse.json(
          { message: "Tipe/kategori dokumen tidak ditemukan di Master Tipe Dokumen." },
          { status: 400 }
        );
      }
    } else if (!ALLOWED_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { message: "Tipe/kategori dokumen tidak valid." },
        { status: 400 }
      );
    }

    if (scope && !ALLOWED_SCOPES.includes(scope)) {
      return NextResponse.json(
        { message: "Cakupan (scope) dokumen tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.document.findUnique({
      where: { id: params.id },
    });

    if (!existing) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const updated = await prisma.document.update({
      where: { id: params.id },
      data: {
        category,
        ...(scope ? { scope } : {}),
        ...(typeof isPublic === "boolean" ? { isPublic } : {}),
        ...(description !== undefined
          ? { description: description ? String(description).trim() : null }
          : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_DOCUMENT_TYPE",
        entityType: "DOCUMENT",
        entityId: updated.id,
        details: `Superadmin mengubah tipe dokumen "${updated.title}" (${updated.documentNumber}) dari ${existing.category} menjadi ${category}`,
      },
    });

    return NextResponse.json({
      message: "Tipe dokumen berhasil diperbarui.",
      data: updated,
    });
  } catch (error: any) {
    console.error("Error PATCH document type:", error);
    return NextResponse.json(
      { message: "Gagal mengubah tipe dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat menghapus dokumen." },
      { status: 403 }
    );
  }

  try {
    const existing = await prisma.document.findUnique({
      where: { id: params.id },
      include: { unit: true },
    });

    if (!existing) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const storageResult = await deleteDocumentFromStorage(
      existing.gdriveFileId,
      existing.storedFilename
    );

    await prisma.notification.deleteMany({
      where: { referenceId: existing.id },
    });

    await prisma.document.delete({
      where: { id: params.id },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "DELETE_DOCUMENT",
        entityType: "DOCUMENT",
        entityId: existing.id,
        details: `Superadmin menghapus dokumen "${existing.title}" (${existing.documentNumber}, berkas: ${existing.originalFilename}) milik unit ${existing.unit?.name || existing.unitId}`,
      },
    });

    return NextResponse.json({
      message: "Dokumen berhasil dihapus.",
      storageWarning: storageResult.warning,
    });
  } catch (error: any) {
    console.error("Error DELETE document:", error);
    return NextResponse.json(
      { message: "Gagal menghapus dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
