import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendDocumentAssignedEmail } from "@/lib/mailer";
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

  // Hanya Superadmin yang berhak memberikan akses dokumen kepada user lain
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat menugaskan akses dokumen." },
      { status: 403 }
    );
  }

  const documentId = params.id;

  try {
    const { targetUserIds } = await req.json();

    if (!Array.isArray(targetUserIds) || targetUserIds.length === 0) {
      return NextResponse.json(
        { message: "Pilih minimal satu pengguna untuk diberikan akses." },
        { status: 400 }
      );
    }

    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    // Proses assignment untuk setiap target user
    for (const targetUserId of targetUserIds) {
      // Upsert akses agar idempotent
      await prisma.documentAccess.upsert({
        where: {
          documentId_userId: {
            documentId,
            userId: targetUserId,
          },
        },
        update: {
          grantedById: user.id,
        },
        create: {
          documentId,
          userId: targetUserId,
          grantedById: user.id,
          isReceived: false,
        },
      });

      // Buat Notifikasi In-App untuk penerima
      await prisma.notification.create({
        data: {
          userId: targetUserId,
          title: "Dokumen Baru Ditugaskan",
          message: `Superadmin telah memberikan Anda akses ke dokumen: "${document.title}" (${document.documentNumber}). Silakan cek dan tandai telah diterima.`,
          type: "DOCUMENT_ASSIGNED",
          referenceId: document.id,
        },
      });

      // Kirim Notifikasi Email
      const targetUser = await prisma.user.findUnique({
        where: { id: targetUserId },
      });
      if (targetUser?.email) {
        await sendDocumentAssignedEmail(
          targetUser.email,
          targetUser.name,
          document.title,
          document.documentNumber,
          user.name
        );
      }
    }

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "ASSIGN_ACCESS",
        entityType: "DOCUMENT",
        entityId: document.id,
        details: `Memberikan akses dokumen ${document.documentNumber} kepada ${targetUserIds.length} pengguna`,
      },
    });

    return NextResponse.json({
      message: `Akses dokumen berhasil diberikan kepada ${targetUserIds.length} pengguna dan notifikasi telah dikirim.`,
      success: true,
    });
  } catch (error: any) {
    console.error("Error penugasan akses dokumen:", error);
    return NextResponse.json(
      { message: "Gagal memberikan akses dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
