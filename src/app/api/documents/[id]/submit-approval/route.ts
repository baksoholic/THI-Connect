import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendApprovalRequestEmail } from "@/lib/mailer";
import { SessionUser } from "@/types";

/**
 * Mengajukan dokumen untuk proses persetujuan berjenjang (Multi-Stage Approval)
 * berdasarkan tipe/kategori dokumen yang dikonfigurasi Superadmin.
 */
export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;
  const documentId = params.id;

  if (!["SUPERADMIN", "KEPALA_BIDANG", "KEPALA_UNIT"].includes(user.role)) {
    return NextResponse.json(
      { message: "Hanya Kepala Bidang / Kepala Unit / Superadmin yang dapat mengajukan approval ke Yayasan." },
      { status: 403 }
    );
  }

  try {
    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: { approvalSteps: true },
    });

    if (!doc) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    // IDOR Guard: selain Superadmin, hanya pemilik unit / pengunggah yang boleh mengajukan approval dokumen
    if (
      user.role !== "SUPERADMIN" &&
      doc.uploaderId !== user.id &&
      doc.unitId !== user.unitId
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda tidak berwenang mengajukan persetujuan dokumen milik unit lain." },
        { status: 403 }
      );
    }

    if (doc.scope === "INTERNAL_UNIT") {
      return NextResponse.json(
        { message: "Dokumen internal unit tidak perlu diajukan ke approval Yayasan." },
        { status: 400 }
      );
    }

    // Ambil konfigurasi alur persetujuan untuk kategori dokumen ini
    const flows = await prisma.approvalFlow.findMany({
      where: { documentCategory: doc.category, isActive: true },
      orderBy: { stepOrder: "asc" },
    });

    // Hapus step lama jika diajukan ulang
    await prisma.documentApprovalStep.deleteMany({ where: { documentId } });

    const stepsToCreate =
      flows.length > 0
        ? flows.map((f) => ({
            documentId,
            stepOrder: f.stepOrder,
            stepName: f.stepName,
            approverRole: f.approverRole,
            approverSubRole: f.approverSubRole,
            approverUserId: f.approverUserId,
            status: "PENDING",
          }))
        : [
            {
              documentId,
              stepOrder: 1,
              stepName: "Persetujuan Pengurus Yayasan",
              approverRole: "YAYASAN",
              approverSubRole: null,
              approverUserId: null,
              status: "PENDING",
            },
          ];

    await prisma.documentApprovalStep.createMany({ data: stepsToCreate });
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "IN_REVIEW" },
    });

    // Kirim notifikasi secara PARALEL ke seluruh pihak penyetuju (In-App + Email SMTP)
    const notifiedUserIds = new Set<string>();
    const notificationsToCreate: Array<{
      userId: string;
      title: string;
      message: string;
      type: string;
      referenceId: string;
    }> = [];
    const emailJobs: Array<Promise<void>> = [];

    for (const step of stepsToCreate) {
      const targetUsers = await prisma.user.findMany({
        where: {
          isActive: true,
          ...(step.approverUserId
            ? { id: step.approverUserId }
            : {
                role: { name: step.approverRole },
                ...(step.approverSubRole ? { subRole: step.approverSubRole } : {}),
              }),
        },
        select: { id: true, name: true, email: true },
      });

      for (const u of targetUsers) {
        if (notifiedUserIds.has(u.id)) continue;
        notifiedUserIds.add(u.id);
        notificationsToCreate.push({
          userId: u.id,
          title: `Permintaan Approval: ${step.stepName}`,
          message: `${user.name} mengajukan dokumen "${doc.title}" (${doc.documentNumber}) untuk persetujuan Anda (${step.stepName}).`,
          type: "DOCUMENT_APPROVAL_REQUEST",
          referenceId: doc.id,
        });
        if (u.email) {
          emailJobs.push(
            sendApprovalRequestEmail(
              u.email,
              u.name,
              doc.title,
              doc.documentNumber,
              user.name,
              step.stepName
            )
          );
        }
      }
    }

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({ data: notificationsToCreate });
    }
    if (emailJobs.length > 0) {
      await Promise.allSettled(emailJobs);
    }

    return NextResponse.json({
      message: `Dokumen berhasil diajukan untuk persetujuan paralel (${stepsToCreate.length} pihak penyetuju) dan notifikasi telah dikirim.`,
      stepsCount: stepsToCreate.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal mengajukan persetujuan dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
