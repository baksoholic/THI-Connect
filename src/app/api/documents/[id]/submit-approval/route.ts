import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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

    // Kirim notifikasi ke seluruh calon approver di Tahap 1
    const firstStep = stepsToCreate[0];
    const targetUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        ...(firstStep.approverUserId
          ? { id: firstStep.approverUserId }
          : {
              role: { name: firstStep.approverRole },
              ...(firstStep.approverSubRole ? { subRole: firstStep.approverSubRole } : {}),
            }),
      },
      select: { id: true },
    });

    if (targetUsers.length > 0) {
      await prisma.notification.createMany({
        data: targetUsers.map((u) => ({
          userId: u.id,
          title: `Permintaan Approval: ${firstStep.stepName}`,
          message: `${user.name} mengajukan dokumen "${doc.title}" (${doc.documentNumber}) untuk persetujuan tahap ${firstStep.stepOrder}.`,
          type: "DOCUMENT_APPROVAL_REQUEST",
          referenceId: doc.id,
        })),
      });
    }

    return NextResponse.json({
      message: `Dokumen berhasil diajukan ke alur persetujuan (${stepsToCreate.length} tahap) dan notifikasi telah dikirim.`,
      stepsCount: stepsToCreate.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal mengajukan persetujuan dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
