import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateStandardizedFilename } from "@/lib/fileNaming";
import { uploadDocumentToStorage } from "@/lib/gdrive";
import { SessionUser } from "@/types";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const status = searchParams.get("status") || "";
  const unitId = searchParams.get("unitId") || "";

  try {
    const whereClause: any = {};

    // Filter pencarian teks
    if (search) {
      whereClause.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { documentNumber: { contains: search } },
        { storedFilename: { contains: search } },
      ];
    }

    if (category) whereClause.category = category;
    if (status) whereClause.status = status;
    if (unitId) whereClause.unitId = unitId;

    // RBAC Data Isolation:
    // - SUPERADMIN & YAYASAN: melihat seluruh dokumen YAYASAN (dan Superadmin melihat semua).
    // - STAFF_TU: hanya mengelola dokumen INTERNAL_UNIT milik unitnya sendiri.
    // - KEPALA_UNIT & KEPALA_BIDANG: dokumen unggahan sendiri, yang di-assign, atau menunggu approval mereka.
    if (user.role === "STAFF_TU") {
      whereClause.AND = [
        {
          OR: [
            { isPublic: true },
            {
              AND: [
                { scope: "INTERNAL_UNIT" },
                ...(user.unitId ? [{ unitId: user.unitId }] : [{ uploaderId: user.id }]),
              ],
            },
          ],
        },
      ];
    } else if (user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG") {
      whereClause.AND = [
        {
          OR: [
            { isPublic: true },
            { uploaderId: user.id },
            {
              accesses: {
                some: { userId: user.id },
              },
            },
            ...(user.role === "KEPALA_BIDANG"
              ? [{ approvalSteps: { some: { approverRole: "KEPALA_BIDANG" } } }]
              : []),
          ],
        },
      ];
    } else if (user.role === "YAYASAN") {
      whereClause.AND = [
        {
          OR: [{ scope: "YAYASAN" }, { isPublic: true }],
        },
      ];
    } else if (user.role !== "SUPERADMIN") {
      whereClause.AND = [
        {
          OR: [
            { isPublic: true },
            { uploaderId: user.id },
            { accesses: { some: { userId: user.id } } },
          ],
        },
      ];
    }

    const documents = await prisma.document.findMany({
      where: whereClause,
      include: {
        uploader: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true } },
        unit: { select: { id: true, code: true, name: true, category: true, parentId: true } },
        accesses: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        approvalSteps: {
          orderBy: { stepOrder: "asc" },
          include: {
            approver: { select: { id: true, name: true } },
          },
        },
        deleteRequests: {
          orderBy: { createdAt: "desc" },
          include: {
            requester: { select: { id: true, name: true, email: true } },
            reviewer: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: documents });
  } catch (error: any) {
    console.error("Error mengambil daftar dokumen:", error);
    return NextResponse.json(
      { message: "Gagal mengambil data dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;

  // Aturan RBAC: Yayasan bersifat READ-ONLY secara global dan tidak boleh mengunggah dokumen
  if (user.role === "YAYASAN") {
    return NextResponse.json(
      { message: "Akses ditolak: Pihak Yayasan berstatus Read-Only dan tidak dapat mengunggah dokumen." },
      { status: 403 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const title = formData.get("title") as string;
    const description = formData.get("description") as string | null;
    const category = formData.get("category") as string;
    const rawDocNumber = formData.get("documentNumber") as string | null;

    if (!file || !title || !category) {
      return NextResponse.json(
        { message: "File, judul dokumen, dan kategori wajib diisi." },
        { status: 400 }
      );
    }

    // Tentukan unit pengunggah
    let unitCode = user.unitCode || "THI";
    let targetUnitId = user.unitId;

    if (!targetUnitId) {
      // Jika Superadmin belum diset unitId, cari unit YAYASAN atau default
      const defaultUnit = await prisma.unit.findFirst({
        where: { code: "YAYASAN" },
      });
      targetUnitId = defaultUnit?.id;
      unitCode = defaultUnit?.code || "THI";
    }

    // Scope dokumen: STAFF_TU otomatis INTERNAL_UNIT dengan penomoran terpisah dari Yayasan
    const requestedScope = formData.get("scope") as string | null;
    const isPublic = formData.get("isPublic") === "true";
    const scope =
      user.role === "STAFF_TU" || requestedScope === "INTERNAL_UNIT"
        ? "INTERNAL_UNIT"
        : "YAYASAN";

    // Auto-generate nomor surat/dokumen jika belum diisi manual
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const numberPrefix = scope === "INTERNAL_UNIT" ? "INT" : "DOC";
    const documentNumber =
      rawDocNumber?.trim() ||
      `${numberPrefix}/${unitCode}/${dateStr}/${Math.floor(1000 + Math.random() * 9000)}`;

    // Pipa Penamaan Otomatis: [KODE-UNIT]-[YYYYMMDD]-[UNIX-TIMESTAMP]-[NAMA-ASLI]
    const { storedFilename } = generateStandardizedFilename(unitCode, file.name);

    // Konversi file ke buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Unggah ke Google Drive (atau fallback lokal)
    const storageResult = await uploadDocumentToStorage(
      buffer,
      file.type || "application/pdf",
      storedFilename
    );

    // Simpan metadata ke database
    const document = await prisma.document.create({
      data: {
        documentNumber,
        title,
        description: description?.trim() || null,
        category,
        scope,
        isPublic,
        originalFilename: file.name,
        storedFilename,
        gdriveFileId: storageResult.fileId,
        gdriveWebViewLink: storageResult.webViewLink,
        gdriveDownloadLink: storageResult.downloadLink,
        mimeType: file.type || "application/octet-stream",
        fileSizeBytes: buffer.length,
        uploaderId: user.id,
        unitId: targetUnitId!,
        status: "SUBMITTED",
      },
      include: {
        unit: true,
        uploader: { select: { id: true, name: true, email: true } },
      },
    });

    // Catat ke Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPLOAD",
        entityType: "DOCUMENT",
        entityId: document.id,
        details: `Mengunggah dokumen ${document.storedFilename} (${document.documentNumber})`,
      },
    });

    return NextResponse.json(
      {
        message: "Dokumen berhasil diunggah dan disimpan ke Google Drive Yayasan.",
        data: document,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error saat mengunggah dokumen:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses unggahan dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
