import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteDocumentFromStorage } from "@/lib/gdrive";
import { isYayasanAdminRole } from "@/lib/documentCatalog";
import { SessionUser } from "@/types";

/**
 * GET /api/documents/[id]
 * Mengambil detail satu dokumen dengan guard RBAC ketat per unit
 */
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const isYayasan = isYayasanAdminRole(user.role);

  try {
    const whereClause = isYayasan
      ? { id: params.id }
      : {
          id: params.id,
          OR: [
            { isPublic: true },
            { uploaderId: user.id },
            { accesses: { some: { userId: user.id } } },
            {
              approvalSteps: {
                some: {
                  OR: [
                    { approverUserId: user.id },
                    {
                      approverUserId: null,
                      approverRole: user.role,
                      ...(user.subRole
                        ? { OR: [{ approverSubRole: null }, { approverSubRole: user.subRole }] }
                        : { approverSubRole: null }),
                    },
                  ],
                },
              },
            },
            ...(user.unitId
              ? user.role === "STAFF_TU"
                ? [{ AND: [{ unitId: user.unitId }, { scope: "INTERNAL_UNIT" }] }]
                : user.role === "KEPALA_BIDANG"
                ? [{ unitId: user.unitId }, { unit: { parentId: user.unitId } }]
                : [{ unitId: user.unitId }]
              : []),
          ],
        };

    const doc = await prisma.document.findFirst({
      where: whereClause,
      include: {
        uploader: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true } },
        unit: { select: { id: true, code: true, name: true, category: true, parentId: true } },
        accesses: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        approvalSteps: {
          orderBy: { stepOrder: "asc" },
          include: { approver: { select: { id: true, name: true } } },
        },
        deleteRequests: {
          orderBy: { createdAt: "desc" },
          include: {
            requester: { select: { id: true, name: true, email: true } },
            reviewer: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!doc) {
      return NextResponse.json(
        { message: "Dokumen tidak ditemukan atau Anda tidak memiliki akses unit ke dokumen ini." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: doc });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat detail dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/documents/[id]
 * Mengubah metadata / tipe / kategori / unit dokumen:
 * - User Yayasan (SUPERADMIN & YAYASAN) dapat mengedit dokumen seluruh unit
 * - User Unit hanya dapat mengedit dokumen milik unitnya sendiri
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
  const isYayasan = isYayasanAdminRole(user.role);

  try {
    const existing = await prisma.document.findUnique({
      where: { id: params.id },
      include: { unit: true },
    });

    if (!existing) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    if (!isYayasan && existing.unitId !== user.unitId) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda hanya dapat mengedit arsip milik unit Anda sendiri." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      title,
      category,
      mainCategory,
      subCategory,
      reportPeriod,
      documentDate,
      documentYear,
      documentNumber,
      unitId,
      scope,
      isPublic,
      description,
    } = body;

    const updateData: any = {};

    if (typeof title === "string" && title.trim()) {
      updateData.title = title.trim();
    }
    if (typeof category === "string" && category.trim()) {
      updateData.category = category.trim();
    }
    if (typeof mainCategory === "string" && mainCategory.trim()) {
      updateData.mainCategory = mainCategory.trim();
    }
    if (subCategory !== undefined) {
      updateData.subCategory = typeof subCategory === "string" ? subCategory.trim() || null : null;
    }
    if (reportPeriod !== undefined) {
      updateData.reportPeriod = typeof reportPeriod === "string" ? reportPeriod.trim() || null : null;
    }
    if (documentDate !== undefined && documentDate) {
      const parsed = new Date(documentDate);
      if (!Number.isNaN(parsed.getTime())) {
        updateData.documentDate = parsed;
        updateData.documentYear = parsed.getFullYear();
      }
    }
    if (typeof documentYear === "number" && Number.isFinite(documentYear)) {
      updateData.documentYear = documentYear;
    }
    if (typeof documentNumber === "string" && documentNumber.trim() && documentNumber.trim() !== existing.documentNumber) {
      const dup = await prisma.document.findUnique({
        where: { documentNumber: documentNumber.trim() },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { message: `Nomor dokumen "${documentNumber.trim()}" sudah digunakan.` },
          { status: 409 }
        );
      }
      updateData.documentNumber = documentNumber.trim();
    }
    // Hanya User Yayasan yang boleh memindahkan unit dokumen
    if (isYayasan && typeof unitId === "string" && unitId.trim()) {
      updateData.unitId = unitId.trim();
    }
    if (scope === "YAYASAN" || scope === "INTERNAL_UNIT") {
      if (user.role === "STAFF_TU" && scope !== "INTERNAL_UNIT") {
        return NextResponse.json(
          { message: "Akses ditolak: Staff TU Unit hanya dapat mengelola dokumen internal unit." },
          { status: 403 }
        );
      }
      updateData.scope = scope;
    }
    if (typeof isPublic === "boolean") {
      updateData.isPublic = isPublic;
    }
    if (typeof description === "string") {
      updateData.description = description.trim() || null;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { message: "Tidak ada perubahan yang dikirimkan." },
        { status: 400 }
      );
    }

    const updated = await prisma.document.update({
      where: { id: params.id },
      data: updateData,
      include: { unit: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_DOCUMENT",
        entityType: "DOCUMENT",
        entityId: updated.id,
        details: `${user.name} memperbarui dokumen "${updated.title}" (${updated.documentNumber})`,
      },
    });

    return NextResponse.json({
      message: "Dokumen berhasil diperbarui.",
      data: updated,
    });
  } catch (error: any) {
    console.error("Error PATCH document:", error);
    return NextResponse.json(
      { message: "Gagal memperbarui dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/documents/[id]
 * Menghapus dokumen yang salah upload (hanya SUPERADMIN) beserta file di Drive/Lokal
 */
export async function DELETE(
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
