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
    const body = await req.json().catch(() => ({}));
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const action = body.action === "REJECT" ? "REJECT" : "APPROVE";
    const commentSuffix = notes ? ` Catatan: "${notes}"` : "";

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        uploader: true,
        approvalSteps: { orderBy: { stepOrder: "asc" } },
      },
    });

    if (!document) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    // Jika dokumen memiliki alur persetujuan berjenjang (DocumentApprovalStep)
    const pendingSteps = document.approvalSteps.filter((s) => s.status === "PENDING");

    if (pendingSteps.length > 0) {
      const currentStep = pendingSteps[0];

      // Cek apakah user berhak menyetujui tahap ini
      const isSuperadmin = user.role === "SUPERADMIN";
      const roleMatches = currentStep.approverRole === user.role;
      const subRoleMatches =
        !currentStep.approverSubRole || currentStep.approverSubRole === user.subRole;
      const userMatches =
        !currentStep.approverUserId || currentStep.approverUserId === user.id;

      if (!isSuperadmin && !(roleMatches && subRoleMatches && userMatches)) {
        return NextResponse.json(
          {
            message: `Tahap ini (${currentStep.stepName}) hanya dapat disetujui oleh ${currentStep.approverRole}${
              currentStep.approverSubRole ? ` (${currentStep.approverSubRole})` : ""
            }.`,
          },
          { status: 403 }
        );
      }

      await prisma.documentApprovalStep.update({
        where: { id: currentStep.id },
        data: {
          status: action === "REJECT" ? "REJECTED" : "APPROVED",
          approverUserId: user.id,
          notes: notes || null,
          actedAt: new Date(),
        },
      });

      if (action === "REJECT") {
        const rejectedDoc = await prisma.document.update({
          where: { id: documentId },
          data: {
            status: "REJECTED",
            approvalNotes: notes || `Ditolak pada tahap ${currentStep.stepName}`,
          },
        });

        await prisma.notification.create({
          data: {
            userId: document.uploaderId,
            title: "Dokumen Ditolak",
            message: `Dokumen "${document.title}" (${document.documentNumber}) ditolak pada tahap ${currentStep.stepName} oleh ${user.name}.${commentSuffix}`,
            type: "DOCUMENT_REJECTED",
            referenceId: document.id,
          },
        });

        return NextResponse.json({
          message: `Dokumen ditolak pada tahap "${currentStep.stepName}".`,
          data: rejectedDoc,
        });
      }

      // Cek apakah masih ada tahap berikutnya
      const remainingSteps = pendingSteps.slice(1);
      if (remainingSteps.length > 0) {
        const nextStep = remainingSteps[0];
        const nextApprovers = await prisma.user.findMany({
          where: {
            isActive: true,
            ...(nextStep.approverUserId
              ? { id: nextStep.approverUserId }
              : {
                  role: { name: nextStep.approverRole },
                  ...(nextStep.approverSubRole ? { subRole: nextStep.approverSubRole } : {}),
                }),
          },
          select: { id: true },
        });

        if (nextApprovers.length > 0) {
          await prisma.notification.createMany({
            data: nextApprovers.map((u) => ({
              userId: u.id,
              title: `Giliran Approval: ${nextStep.stepName}`,
              message: `Dokumen "${document.title}" (${document.documentNumber}) telah disetujui pada tahap ${currentStep.stepOrder} dan menunggu persetujuan Anda (${nextStep.stepName}).`,
              type: "DOCUMENT_APPROVAL_REQUEST",
              referenceId: document.id,
            })),
          });
        }

        return NextResponse.json({
          message: `Tahap "${currentStep.stepName}" disetujui! Dilanjutkan ke tahap "${nextStep.stepName}".`,
        });
      }
    } else if (user.role !== "SUPERADMIN" && user.role !== "YAYASAN") {
      return NextResponse.json(
        { message: "Akses ditolak: Hanya Superadmin atau Pengurus Yayasan yang dapat melakukan persetujuan." },
        { status: 403 }
      );
    }

    // Final Approval
    const updatedDocument = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: action === "REJECT" ? "REJECTED" : "APPROVED",
        approvedById: user.id,
        approvedAt: new Date(),
        approvalNotes: notes || null,
      },
    });

    await prisma.notification.create({
      data: {
        userId: document.uploaderId,
        title: action === "REJECT" ? "Dokumen Ditolak" : "Dokumen Disetujui Yayasan",
        message: `Dokumen Anda "${document.title}" (${document.documentNumber}) telah ${
          action === "REJECT" ? "ditolak" : "disetujui final"
        } oleh ${user.name}.${commentSuffix}`,
        type: action === "REJECT" ? "DOCUMENT_REJECTED" : "DOCUMENT_APPROVED",
        referenceId: document.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: action === "REJECT" ? "REJECT" : "APPROVE",
        entityType: "DOCUMENT",
        entityId: document.id,
        details: `${user.name} melakukan ${action} pada dokumen ${document.documentNumber}`,
      },
    });

    return NextResponse.json({
      message: "Dokumen berhasil disetujui (Approved) oleh Yayasan.",
      data: updatedDocument,
    });
  } catch (error: any) {
    console.error("Error approve dokumen:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses persetujuan dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
