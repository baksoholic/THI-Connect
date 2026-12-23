import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteDocumentFromStorage } from "@/lib/gdrive";
import { SessionUser } from "@/types";

/**
 * POST /api/documents/[id]/delete-request
 * Uploader dokumen mengajukan permintaan penghapusan dokumen ke Superadmin beserta alasan.
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;

  try {
    const body = await req.json();
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

    if (reason.length < 5) {
      return NextResponse.json(
        { message: "Alasan penghapusan wajib diisi (minimal 5 karakter)." },
        { status: 400 }
      );
    }

    const doc = await prisma.document.findUnique({
      where: { id: params.id },
      include: { unit: true },
    });

    if (!doc) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    if (doc.uploaderId !== user.id) {
      return NextResponse.json(
        { message: "Hanya pengunggah (uploader) dokumen yang dapat mengajukan permintaan hapus." },
        { status: 403 }
      );
    }

    const existingPending = await prisma.documentDeleteRequest.findFirst({
      where: { documentId: doc.id, status: "PENDING" },
    });

    if (existingPending) {
      return NextResponse.json(
        { message: "Permintaan penghapusan untuk dokumen ini sudah diajukan dan sedang menunggu persetujuan Superadmin." },
        { status: 409 }
      );
    }

    const created = await prisma.documentDeleteRequest.create({
      data: {
        documentId: doc.id,
        requesterId: user.id,
        reason,
        status: "PENDING",
      },
      include: {
        requester: { select: { id: true, name: true, email: true } },
      },
    });

    // Kirim notifikasi ke seluruh Superadmin aktif
    const superadmins = await prisma.user.findMany({
      where: {
        isActive: true,
        role: { name: "SUPERADMIN" },
      },
      select: { id: true },
    });

    if (superadmins.length > 0) {
      await prisma.notification.createMany({
        data: superadmins.map((sa) => ({
          userId: sa.id,
          title: "Permintaan Hapus Dokumen",
          message: `${user.name} mengajukan penghapusan dokumen "${doc.title}" (${doc.documentNumber}). Alasan: ${reason}`,
          type: "DOCUMENT_DELETE_REQUEST",
          referenceId: doc.id,
        })),
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "REQUEST_DELETE_DOCUMENT",
        entityType: "DOCUMENT",
        entityId: doc.id,
        details: `${user.name} mengajukan hapus dokumen "${doc.title}" (${doc.documentNumber}). Alasan: ${reason}`,
      },
    });

    return NextResponse.json(
      { message: "Permintaan hapus dokumen berhasil dikirim ke Superadmin.", data: created },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error POST delete-request:", error);
    return NextResponse.json(
      { message: "Gagal mengajukan permintaan hapus dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/documents/[id]/delete-request
 * Superadmin menyetujui (menghapus dokumen) atau menolak permintaan hapus dokumen.
 */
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
      { message: "Akses ditolak: Hanya Superadmin yang dapat memproses permintaan hapus dokumen." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = body?.action;
    const reviewNotes = typeof body?.reviewNotes === "string" ? body.reviewNotes.trim() : "";

    if (action !== "APPROVE" && action !== "REJECT") {
      return NextResponse.json(
        { message: "Aksi tidak valid. Gunakan APPROVE atau REJECT." },
        { status: 400 }
      );
    }

    const doc = await prisma.document.findUnique({
      where: { id: params.id },
      include: { unit: true },
    });

    if (!doc) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const pendingRequest = await prisma.documentDeleteRequest.findFirst({
      where: {
        documentId: doc.id,
        status: "PENDING",
        ...(body?.requestId ? { id: body.requestId } : {}),
      },
      include: {
        requester: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!pendingRequest) {
      return NextResponse.json(
        { message: "Permintaan penghapusan yang berstatus PENDING tidak ditemukan." },
        { status: 404 }
      );
    }

    if (action === "APPROVE") {
      const storageResult = await deleteDocumentFromStorage(
        doc.gdriveFileId,
        doc.storedFilename
      );

      await prisma.notification.create({
        data: {
          userId: pendingRequest.requesterId,
          title: "Permintaan Hapus Dokumen Disetujui",
          message: `Permintaan hapus dokumen "${doc.title}" (${doc.documentNumber}) telah disetujui dan dokumen dihapus oleh Superadmin.${
            reviewNotes ? ` Catatan: ${reviewNotes}` : ""
          }`,
          type: "DOCUMENT_DELETE_APPROVED",
          referenceId: null,
        },
      });

      await prisma.document.delete({ where: { id: doc.id } });

      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "APPROVE_DELETE_DOCUMENT",
          entityType: "DOCUMENT",
          entityId: doc.id,
          details: `Superadmin menyetujui permintaan hapus oleh ${pendingRequest.requester.name} untuk dokumen "${doc.title}" (${doc.documentNumber}). Alasan pemohon: ${pendingRequest.reason}${
            reviewNotes ? ` | Catatan Superadmin: ${reviewNotes}` : ""
          }`,
        },
      });

      return NextResponse.json({
        message: "Permintaan hapus disetujui dan dokumen berhasil dihapus.",
        storageWarning: storageResult.warning,
      });
    }

    // action === "REJECT"
    const updatedRequest = await prisma.documentDeleteRequest.update({
      where: { id: pendingRequest.id },
      data: {
        status: "REJECTED",
        reviewedById: user.id,
        reviewNotes: reviewNotes || null,
        reviewedAt: new Date(),
      },
    });

    await prisma.notification.create({
      data: {
        userId: pendingRequest.requesterId,
        title: "Permintaan Hapus Dokumen Ditolak",
        message: `Permintaan hapus dokumen "${doc.title}" (${doc.documentNumber}) ditolak oleh Superadmin.${
          reviewNotes ? ` Catatan: ${reviewNotes}` : ""
        }`,
        type: "DOCUMENT_DELETE_REJECTED",
        referenceId: doc.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "REJECT_DELETE_DOCUMENT",
        entityType: "DOCUMENT",
        entityId: doc.id,
        details: `Superadmin menolak permintaan hapus oleh ${pendingRequest.requester.name} untuk dokumen "${doc.title}" (${doc.documentNumber}).${
          reviewNotes ? ` Catatan: ${reviewNotes}` : ""
        }`,
      },
    });

    return NextResponse.json({
      message: "Permintaan hapus dokumen telah ditolak.",
      data: updatedRequest,
    });
  } catch (error: any) {
    console.error("Error PATCH delete-request:", error);
    return NextResponse.json(
      { message: "Gagal memproses permintaan hapus dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
