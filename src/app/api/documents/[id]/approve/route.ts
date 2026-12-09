import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;

  // Hanya Superadmin yang berhak melakukan aksi Approve dokumen Yayasan
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat melakukan persetujuan (Approve) dokumen." },
      { status: 403 }
    );
  }

  const documentId = params.id;

  try {
    const { notes } = await req.json().catch(() => ({ notes: "" }));

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { uploader: true },
    });

    if (!document) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const updatedDocument = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "APPROVED",
        approvedById: user.id,
        approvedAt: new Date(),
        approvalNotes: notes || null,
      },
    });

    // Kirim notifikasi in-app kepada pengunggah dokumen
    await prisma.notification.create({
      data: {
        userId: document.uploaderId,
        title: "Dokumen Disetujui Yayasan",
        message: `Dokumen Anda "${document.title}" (${document.documentNumber}) telah disetujui oleh Yayasan. Catatan: ${notes || "Tidak ada catatan khusus."}`,
        type: "DOCUMENT_APPROVED",
        referenceId: document.id,
      },
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "APPROVE",
        entityType: "DOCUMENT",
        entityId: document.id,
        details: `Superadmin menyetujui dokumen ${document.documentNumber}`,
      },
    });

    return NextResponse.json({
      message: "Dokumen berhasil disetujui (Approved) oleh Yayasan.",
      data: updatedDocument,
    });
  } catch (error: any) {
    console.error("Error approve dokumen:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat menyetujui dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
