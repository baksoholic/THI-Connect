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
  const documentId = params.id;

  try {
    // Cari entri hak akses
    const access = await prisma.documentAccess.findUnique({
      where: {
        documentId_userId: {
          documentId,
          userId: user.id,
        },
      },
      include: {
        document: true,
      },
    });

    if (!access) {
      return NextResponse.json(
        { message: "Akses ditolak: Dokumen ini tidak ditugaskan kepada Anda." },
        { status: 403 }
      );
    }

    if (access.isReceived) {
      return NextResponse.json(
        { message: "Dokumen ini sudah pernah Anda tandai telah diterima sebelumnya." },
        { status: 200 }
      );
    }

    const updated = await prisma.documentAccess.update({
      where: {
        documentId_userId: {
          documentId,
          userId: user.id,
        },
      },
      data: {
        isReceived: true,
        receivedAt: new Date(),
      },
    });

    // Berikan notifikasi in-app kepada Superadmin yang menugaskan
    await prisma.notification.create({
      data: {
        userId: access.grantedById,
        title: "Dokumen Telah Diterima",
        message: `${user.name} (${user.unitCode || "Unit/Bidang"}) telah menandai penerimaan dokumen "${access.document.title}".`,
        type: "DOCUMENT_RECEIVED",
        referenceId: documentId,
      },
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "MARK_RECEIVED",
        entityType: "DOCUMENT",
        entityId: documentId,
        details: `${user.name} menandai penerimaan dokumen ${access.document.documentNumber}`,
      },
    });

    return NextResponse.json({
      message: "Berhasil menandai dokumen telah diterima!",
      data: updated,
    });
  } catch (error: any) {
    console.error("Error menandai dokumen diterima:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses penerimaan dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
