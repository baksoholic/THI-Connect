import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadDocumentToStorage } from "@/lib/gdrive";
import { generateArchiveFilename } from "@/lib/fileNaming";
import {
  MainCategoryCode,
  findSuratKeluarType,
  formatReportPeriod,
  formatSuratKeluarNumber,
  formatUnitLetterTag,
  formatUnitSlugForFilename,
  isYayasanAdminRole,
  parseSequenceFromLetterNumber,
  resolveUnitScopeKey,
} from "@/lib/documentCatalog";
import { SessionUser } from "@/types";

const DOCUMENT_INCLUDE = {
  uploader: {
    select: { id: true, name: true, email: true },
  },
  approver: {
    select: { id: true, name: true },
  },
  unit: {
    select: { id: true, code: true, name: true, category: true, parentId: true },
  },
  accesses: {
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  },
  approvalSteps: {
    orderBy: { stepOrder: "asc" as const },
    include: {
      approver: { select: { id: true, name: true } },
    },
  },
  deleteRequests: {
    orderBy: { createdAt: "desc" as const },
    include: {
      requester: { select: { id: true, name: true, email: true } },
      reviewer: { select: { id: true, name: true } },
    },
  },
};

function mapMainToLegacyCategory(
  mainCategory: MainCategoryCode,
  subCategory?: string | null,
  explicitCategory?: string | null
): string {
  if (mainCategory === "SURAT_MASUK") return "SURAT_MASUK";
  if (mainCategory === "SURAT_KELUAR") return "SURAT_KELUAR";
  if (mainCategory === "LAPORAN") {
    const sub = (subCategory || "").toUpperCase();
    if (sub === "BULANAN") return "LAPORAN_BULANAN";
    if (sub === "TRIWULAN") return "LAPORAN_TRIWULAN";
    if (sub === "SEMESTER") return "LAPORAN_SEMESTER";
    if (sub === "TAHUNAN") return "LAPORAN_TAHUNAN";
    return explicitCategory || "LAPORAN_BULANAN";
  }
  return explicitCategory || "DOKUMEN";
}

/**
 * GET /api/documents
 * Mendukung query filtering + RBAC ketat:
 * - User Yayasan (SUPERADMIN & YAYASAN): dapat melihat semua unit & filter unitId
 * - User Unit (KEPALA_UNIT, STAFF_TU, KEPALA_BIDANG, dll): SELALU dipaksa unitId = user.unitId
 */
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const isYayasan = isYayasanAdminRole(user.role);

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const unitIdParam = (searchParams.get("unitId") || "").trim();
  const bidangIdParam = (searchParams.get("bidangId") || "").trim();
  const mainCategoryParam = (searchParams.get("mainCategory") || "").trim();
  const subCategoryParam = (searchParams.get("subCategory") || "").trim();
  const reportPeriodParam = (searchParams.get("reportPeriod") || "").trim();
  const numberingModeParam = (searchParams.get("numberingMode") || "").trim();
  const yearParam = (searchParams.get("year") || "").trim();
  const dateFromParam = (searchParams.get("dateFrom") || "").trim();
  const dateToParam = (searchParams.get("dateTo") || "").trim();
  const statusParam = (searchParams.get("status") || "").trim();
  const legacyCategoryParam = (searchParams.get("category") || "").trim();
  const sortParam = searchParams.get("sort") === "oldest" ? "asc" : "desc";

  try {
    const andClauses: any[] = [];

    // 1. RBAC Filter Unit & Penugasan Dokumen
    if (isYayasan) {
      if (unitIdParam) {
        andClauses.push({ unitId: unitIdParam });
      }
      if (bidangIdParam) {
        andClauses.push({
          OR: [{ unitId: bidangIdParam }, { unit: { parentId: bidangIdParam } }],
        });
      }
    } else {
      // User Direktorat/Bidang & Unit dapat melihat:
      // 1) Dokumen milik unit/bidangnya sendiri (STAFF_TU terbatas ke INTERNAL_UNIT)
      // 2) Dokumen yang diunggah sendiri
      // 3) Dokumen yang ditugaskan kepadanya oleh Superadmin (DocumentAccess)
      // 4) Dokumen yang membutuhkan persetujuannya (DocumentApprovalStep)
      // 5) Dokumen Publik
      const visibilityOrClauses: any[] = [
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
      ];

      if (user.unitId) {
        if (user.role === "STAFF_TU") {
          visibilityOrClauses.push({
            AND: [{ unitId: user.unitId }, { scope: "INTERNAL_UNIT" }],
          });
        } else if (user.role === "KEPALA_BIDANG") {
          visibilityOrClauses.push({ unitId: user.unitId });
          visibilityOrClauses.push({ unit: { parentId: user.unitId } });
        } else {
          visibilityOrClauses.push({ unitId: user.unitId });
        }
      }

      andClauses.push({ OR: visibilityOrClauses });
    }

    // 2. Pencarian teks (Nomor Dokumen, Perihal/Judul, Deskripsi, Periode, Nama File, Nama Unit)
    if (q) {
      andClauses.push({
        OR: [
          { documentNumber: { contains: q } },
          { title: { contains: q } },
          { description: { contains: q } },
          { reportPeriod: { contains: q } },
          { storedFilename: { contains: q } },
          { originalFilename: { contains: q } },
          { unit: { name: { contains: q } } },
        ],
      });
    }

    // 3. Filter Kategori Induk (dengan backward-compatibility untuk dokumen lama)
    if (mainCategoryParam) {
      if (mainCategoryParam === "SURAT_MASUK") {
        andClauses.push({
          OR: [
            { mainCategory: "SURAT_MASUK" },
            { mainCategory: null, category: "SURAT_MASUK" },
          ],
        });
      } else if (mainCategoryParam === "SURAT_KELUAR") {
        andClauses.push({
          OR: [
            { mainCategory: "SURAT_KELUAR" },
            { mainCategory: null, category: "SURAT_KELUAR" },
          ],
        });
      } else if (mainCategoryParam === "LAPORAN") {
        andClauses.push({
          OR: [
            { mainCategory: "LAPORAN" },
            { mainCategory: null, category: { startsWith: "LAPORAN" } },
          ],
        });
      } else if (mainCategoryParam === "DOKUMEN") {
        andClauses.push({
          OR: [
            { mainCategory: "DOKUMEN" },
            {
              mainCategory: null,
              AND: [
                { category: { not: "SURAT_MASUK" } },
                { category: { not: "SURAT_KELUAR" } },
                { NOT: { category: { startsWith: "LAPORAN" } } },
              ],
            },
          ],
        });
      }
    }

    if (legacyCategoryParam) {
      andClauses.push({ category: legacyCategoryParam });
    }

    // 4. Filter Sub-Kategori / Jenis Surat
    if (subCategoryParam) {
      andClauses.push({
        OR: [
          { subCategory: subCategoryParam },
          { letterTypeCode: subCategoryParam },
        ],
      });
    }

    // 5. Filter Periode Laporan (Bulan / Triwulan / Semester / Tahun)
    if (reportPeriodParam) {
      andClauses.push({
        reportPeriod: { contains: reportPeriodParam },
      });
    }

    // 6. Filter Mode Nomor (Otomatis / Manual)
    if (numberingModeParam === "AUTO" || numberingModeParam === "MANUAL") {
      andClauses.push({ numberingMode: numberingModeParam });
    }

    // 7. Filter Tahun Dokumen
    if (yearParam && /^\d{4}$/.test(yearParam)) {
      const y = parseInt(yearParam, 10);
      const startOfYear = new Date(`${y}-01-01T00:00:00.000Z`);
      const endOfYear = new Date(`${y}-12-31T23:59:59.999Z`);
      andClauses.push({
        OR: [
          { documentYear: y },
          {
            documentYear: null,
            createdAt: { gte: startOfYear, lte: endOfYear },
          },
        ],
      });
    }

    // 8. Filter Rentang Tanggal Dokumen
    if (dateFromParam) {
      const fromDate = new Date(`${dateFromParam}T00:00:00.000Z`);
      if (!Number.isNaN(fromDate.getTime())) {
        andClauses.push({
          OR: [
            { documentDate: { gte: fromDate } },
            { documentDate: null, createdAt: { gte: fromDate } },
          ],
        });
      }
    }
    if (dateToParam) {
      const toDate = new Date(`${dateToParam}T23:59:59.999Z`);
      if (!Number.isNaN(toDate.getTime())) {
        andClauses.push({
          OR: [
            { documentDate: { lte: toDate } },
            { documentDate: null, createdAt: { lte: toDate } },
          ],
        });
      }
    }

    // 9. Filter Status Persetujuan
    if (statusParam) {
      andClauses.push({ status: statusParam });
    }

    const whereClause = andClauses.length > 0 ? { AND: andClauses } : {};

    const documents = await prisma.document.findMany({
      where: whereClause,
      include: DOCUMENT_INCLUDE,
      orderBy: [{ createdAt: sortParam }],
    });

    return NextResponse.json({ data: documents });
  } catch (error: any) {
    console.error("Error GET documents:", error);
    return NextResponse.json(
      { message: "Gagal memuat daftar dokumen.", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/documents
 * Mengunggah dokumen baru dengan kategori hierarkis, penomoran Surat Keluar Otomatis/Manual,
 * periode dinamis Laporan, penamaan file terstandar (`/` -> `-`), dan guard RBAC Unit.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const isYayasan = isYayasanAdminRole(user.role);

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const title = ((formData.get("title") as string) || "").trim();
    const description = ((formData.get("description") as string) || "").trim();
    const rawMainCategory = ((formData.get("mainCategory") as string) || "").trim().toUpperCase();
    const legacyCategory = ((formData.get("category") as string) || "").trim();
    const subCategory = ((formData.get("subCategory") as string) || "").trim();
    const letterTypeCodeInput = ((formData.get("letterTypeCode") as string) || "").trim();
    const numberingModeRaw = ((formData.get("numberingMode") as string) || "AUTO").trim().toUpperCase();
    const manualDocNumber = ((formData.get("documentNumber") as string) || "").trim();
    const setAsLastSeq = formData.get("setAsLastSeq") === "true";

    const reportMonth = ((formData.get("reportMonth") as string) || "").trim();
    const reportQuarter = ((formData.get("reportQuarter") as string) || "").trim();
    const reportSemester = ((formData.get("reportSemester") as string) || "").trim();
    const reportYear = ((formData.get("reportYear") as string) || "").trim();
    const reportPeriodInput = ((formData.get("reportPeriod") as string) || "").trim();

    const docDateInput = ((formData.get("documentDate") as string) || "").trim();
    const requestedUnitId = ((formData.get("unitId") as string) || "").trim();
    const isPublic = formData.get("isPublic") === "true";
    const explicitScope = ((formData.get("scope") as string) || "").trim();

    if (!file || !title) {
      return NextResponse.json(
        { message: "File fisik dan Perihal/Judul dokumen wajib diisi." },
        { status: 400 }
      );
    }

    // RBAC Penentuan Unit:
    // User Yayasan dapat memilih unit tujuan; User Unit terkunci ke unit miliknya sendiri.
    const finalUnitId = isYayasan && requestedUnitId ? requestedUnitId : user.unitId;
    if (!finalUnitId) {
      return NextResponse.json(
        { message: "Akun atau tujuan unggah belum memiliki unit kerja yang valid." },
        { status: 400 }
      );
    }
    const targetUnit = await prisma.unit.findUnique({
      where: { id: finalUnitId },
      select: { id: true, code: true, name: true },
    });

    if (!targetUnit) {
      return NextResponse.json(
        { message: "Unit kerja tujuan tidak ditemukan." },
        { status: 400 }
      );
    }

    // Tentukan mainCategory (support payload baru maupun payload lama)
    let mainCategory: MainCategoryCode = "DOKUMEN";
    if (
      rawMainCategory === "DOKUMEN" ||
      rawMainCategory === "SURAT_MASUK" ||
      rawMainCategory === "SURAT_KELUAR" ||
      rawMainCategory === "LAPORAN"
    ) {
      mainCategory = rawMainCategory;
    } else if (legacyCategory === "SURAT_MASUK") {
      mainCategory = "SURAT_MASUK";
    } else if (legacyCategory === "SURAT_KELUAR") {
      mainCategory = "SURAT_KELUAR";
    } else if (legacyCategory.startsWith("LAPORAN")) {
      mainCategory = "LAPORAN";
    }

    const parsedDocDate = docDateInput ? new Date(docDateInput) : new Date();
    const documentDate = Number.isNaN(parsedDocDate.getTime()) ? new Date() : parsedDocDate;
    const documentYear = documentDate.getFullYear();
    const unitSlug = formatUnitSlugForFilename(targetUnit.code);

    let finalSubCategory: string | null = subCategory || null;
    let letterTypeCode: string | null = null;
    let letterTypeAbbr: string | null = null;
    let numberingMode: string | null = null;
    let sequenceNumber: number | null = null;
    let finalReportPeriod: string | null = null;
    let finalDocNumber = manualDocNumber;

    // 1. Logika Khusus SURAT KELUAR (Otomatis vs Input Manual)
    if (mainCategory === "SURAT_KELUAR") {
      const typeObj = findSuratKeluarType(letterTypeCodeInput || subCategory);
      if (!typeObj) {
        return NextResponse.json(
          { message: "Jenis Surat Keluar (01-19) wajib dipilih." },
          { status: 400 }
        );
      }

      letterTypeCode = typeObj.code;
      letterTypeAbbr = typeObj.abbr;
      finalSubCategory = typeObj.code;
      numberingMode = numberingModeRaw === "MANUAL" ? "MANUAL" : "AUTO";

      const unitTag = formatUnitLetterTag(targetUnit.code);
      const unitScope = resolveUnitScopeKey(targetUnit.code);

      if (numberingMode === "AUTO") {
        // Transaksi atomik untuk reservasi nomor urut berikutnya per unitScope agar bebas race condition
        const reserved = await prisma.$transaction(async (tx) => {
          const counter = await tx.letterSequenceCounter.findUnique({
            where: {
              letterCode_year_unitScope: {
                letterCode: typeObj.code,
                year: documentYear,
                unitScope,
              },
            },
          });

          const maxAgg = await tx.document.aggregate({
            where: {
              letterTypeCode: typeObj.code,
              documentYear,
              numberingMode: "AUTO",
              ...(unitTag
                ? { documentNumber: { contains: `/${unitTag}/` } }
                : { unit: { code: "YAYASAN" } }),
            },
            _max: { sequenceNumber: true },
          });

          let candidateSeq =
            Math.max(counter?.lastSeq || 0, maxAgg._max?.sequenceNumber || 0) + 1;
          let candidateNumber = formatSuratKeluarNumber({
            letterCode: typeObj.code,
            sequenceNumber: candidateSeq,
            abbr: typeObj.abbr,
            date: documentDate,
            unitCode: targetUnit.code,
          });

          // Skip jika nomor persis tersebut sudah pernah diinput manual
          let guard = 0;
          while (guard < 50) {
            const exists = await tx.document.findUnique({
              where: { documentNumber: candidateNumber },
              select: { id: true },
            });
            if (!exists) break;
            candidateSeq += 1;
            candidateNumber = formatSuratKeluarNumber({
              letterCode: typeObj.code,
              sequenceNumber: candidateSeq,
              abbr: typeObj.abbr,
              date: documentDate,
              unitCode: targetUnit.code,
            });
            guard += 1;
          }

          await tx.letterSequenceCounter.upsert({
            where: {
              letterCode_year_unitScope: {
                letterCode: typeObj.code,
                year: documentYear,
                unitScope,
              },
            },
            update: { lastSeq: candidateSeq },
            create: {
              letterCode: typeObj.code,
              year: documentYear,
              unitScope,
              lastSeq: candidateSeq,
            },
          });

          return { seq: candidateSeq, number: candidateNumber };
        });

        sequenceNumber = reserved.seq;
        finalDocNumber = reserved.number;
      } else {
        // Mode MANUAL (Arsip dokumen lama)
        if (!finalDocNumber) {
          return NextResponse.json(
            {
              message:
                "Nomor surat wajib diisi saat menggunakan Mode Penomoran Manual.",
            },
            { status: 400 }
          );
        }

        const dup = await prisma.document.findUnique({
          where: { documentNumber: finalDocNumber },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            {
              message: `Nomor dokumen "${finalDocNumber}" sudah terdaftar. Nomor surat tidak boleh duplikat.`,
            },
            { status: 409 }
          );
        }

        const parsedSeq = parseSequenceFromLetterNumber(finalDocNumber);
        sequenceNumber = parsedSeq;

        // Hanya update counter last_seq jika user secara eksplisit mencentang opsi
        if (setAsLastSeq && parsedSeq !== null) {
          await prisma.letterSequenceCounter.upsert({
            where: {
              letterCode_year_unitScope: {
                letterCode: typeObj.code,
                year: documentYear,
                unitScope,
              },
            },
            update: { lastSeq: parsedSeq },
            create: {
              letterCode: typeObj.code,
              year: documentYear,
              unitScope,
              lastSeq: parsedSeq,
            },
          });
        }
      }
    } else if (mainCategory === "LAPORAN") {
      // 2. Logika Khusus LAPORAN
      finalSubCategory = (subCategory || "BULANAN").toUpperCase();
      finalReportPeriod =
        reportPeriodInput ||
        formatReportPeriod({
          subCategory: finalSubCategory,
          month: reportMonth,
          quarter: reportQuarter,
          semester: reportSemester,
          year: reportYear || documentYear,
        });

      if (finalDocNumber) {
        const dup = await prisma.document.findUnique({
          where: { documentNumber: finalDocNumber },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            { message: `Nomor dokumen "${finalDocNumber}" sudah terdaftar.` },
            { status: 409 }
          );
        }
      } else {
        const rand = Math.floor(1000 + Math.random() * 9000);
        finalDocNumber = `LAP/${unitSlug}/${finalSubCategory}/${documentYear}/${rand}`;
      }
    } else {
      // 3. Logika DOKUMEN (Non-Surat) & SURAT_MASUK
      if (finalDocNumber) {
        const dup = await prisma.document.findUnique({
          where: { documentNumber: finalDocNumber },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            { message: `Nomor dokumen "${finalDocNumber}" sudah terdaftar.` },
            { status: 409 }
          );
        }
      } else {
        const prefix = mainCategory === "SURAT_MASUK" ? "SM" : "DOK";
        const rand = Math.floor(1000 + Math.random() * 9000);
        finalDocNumber = `${prefix}/${unitSlug}/${documentYear}/${rand}`;
      }
    }

    // 4. Penamaan File Otomatis terstandar (`/` diganti `-`)
    const { storedFilename } = generateArchiveFilename({
      mainCategory,
      subCategory: finalSubCategory,
      letterTypeCode,
      letterTypeAbbr,
      unitCode: targetUnit.code,
      documentYear,
      documentNumber: finalDocNumber,
      reportPeriod: finalReportPeriod,
      title,
      originalFilename: file.name,
    });

    // 5. Upload fisik ke Google Drive Yayasan (atau local fallback)
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const uploadResult = await uploadDocumentToStorage(
      buffer,
      file.type || "application/pdf",
      storedFilename
    );

    const effectiveScope =
      explicitScope === "INTERNAL_UNIT" || explicitScope === "YAYASAN"
        ? explicitScope
        : user.role === "STAFF_TU"
        ? "INTERNAL_UNIT"
        : "YAYASAN";

    const finalCategoryColumn = mapMainToLegacyCategory(
      mainCategory,
      finalSubCategory,
      legacyCategory
    );

    const doc = await prisma.document.create({
      data: {
        documentNumber: finalDocNumber,
        title,
        description: description || null,
        category: finalCategoryColumn,
        mainCategory,
        subCategory: finalSubCategory,
        letterTypeCode,
        letterTypeAbbr,
        numberingMode,
        sequenceNumber,
        reportPeriod: finalReportPeriod,
        documentYear,
        documentDate,
        scope: effectiveScope,
        isPublic,
        originalFilename: file.name,
        storedFilename,
        gdriveFileId: uploadResult.fileId,
        gdriveWebViewLink: uploadResult.webViewLink,
        gdriveDownloadLink: uploadResult.downloadLink,
        mimeType: file.type || "application/pdf",
        fileSizeBytes: file.size,
        uploaderId: user.id,
        unitId: targetUnit.id,
        status: "SUBMITTED",
      },
      include: {
        unit: { select: { name: true, code: true } },
        uploader: { select: { name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPLOAD_DOCUMENT",
        entityType: "DOCUMENT",
        entityId: doc.id,
        details: `Mengunggah [${mainCategory}${finalSubCategory ? ` / ${finalSubCategory}` : ""}] "${doc.title}" (${doc.documentNumber}) untuk unit ${targetUnit.name} → ${storedFilename}`,
      },
    });

    return NextResponse.json(
      {
        message: uploadResult.isCloudStorage
          ? "Dokumen berhasil diunggah ke Google Drive Yayasan."
          : "Dokumen disimpan ke penyimpanan lokal server (Google Drive belum dikonfigurasi/gagal).",
        data: doc,
        isCloudStorage: uploadResult.isCloudStorage,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error POST documents:", error);
    if (error?.code === "P2002") {
      return NextResponse.json(
        { message: "Nomor dokumen sudah terdaftar di database (duplikat)." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { message: "Gagal mengunggah dokumen.", error: error.message },
      { status: 500 }
    );
  }
}
