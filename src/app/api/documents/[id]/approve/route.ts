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

    // Jika dokumen memiliki daftar penyetuju paralel (DocumentApprovalStep)
    const pendingSteps = document.approvalSteps.filter((s) => s.status === "PENDING");

    if (pendingSteps.length > 0) {
      const isSuperadmin = user.role === "SUPERADMIN";

      // Cari step PENDING yang sesuai dengan peran/subRole/user saat ini (paralel, tidak harus urutan ke-1)
      const matchingStep = pendingSteps.find((step) => {
        const roleMatches = step.approverRole === user.role;
        const subRoleMatches = !step.approverSubRole || step.approverSubRole === user.subRole;
        const userMatches = !step.approverUserId || step.approverUserId === user.id;
        return roleMatches && subRoleMatches && userMatches;
      });

      const currentStep = matchingStep || (isSuperadmin ? pendingSteps[0] : null);

      if (!currentStep) {
        const expectedRoles = pendingSteps
          .map((s) => `${s.approverRole}${s.approverSubRole ? ` (${s.approverSubRole})` : ""}`)
          .join(", ");
        return NextResponse.json(
          {
            message: `Persetujuan menunggu pihak: ${expectedRoles}.`,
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
            approvalNotes: notes || `Ditolak pada ${currentStep.stepName}`,
          },
        });

        await prisma.notification.create({
          data: {
            userId: document.uploaderId,
            title: "Dokumen Ditolak",
            message: `Dokumen "${document.title}" (${document.documentNumber}) ditolak oleh ${user.name} (${currentStep.stepName}).${commentSuffix}`,
            type: "DOCUMENT_REJECTED",
            referenceId: document.id,
          },
        });

        return NextResponse.json({
          message: `Dokumen ditolak (${currentStep.stepName}).`,
          data: rejectedDoc,
        });
      }

      // Cek apakah masih ada pihak penyetuju lain yang statusnya PENDING
      const remainingSteps = pendingSteps.filter((s) => s.id !== currentStep.id);
      if (remainingSteps.length > 0) {
        return NextResponse.json({
          message: `Persetujuan "${currentStep.stepName}" berhasil dicatat! Menunggu ${remainingSteps.length} pihak penyetuju lainnya.`,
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
