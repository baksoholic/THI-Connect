import {
  DOKUMEN_SUBCATEGORIES,
  SURAT_MASUK_SUBCATEGORIES,
  findSuratKeluarType,
  formatUnitSlugForFilename,
  MainCategoryCode,
} from "./documentCatalog";

/**
 * Helper sanitasi nama bagian file: ganti `/` jadi `-` agar aman di storage / Google Drive
 */
export function sanitizeArchiveSegment(input: string, maxLen = 40): string {
  return input
    .replace(/\//g, "-")
    .replace(/[\\:*?"<>|]/g, "-")
    .replace(/[^a-zA-Z0-9\-_. ]/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, maxLen);
}

/**
 * Legacy helper (tetap dipertahankan agar kompatibel dengan komponen existing jika masih memanggilnya)
 */
export function generateStandardizedFilename(
  unitCode: string,
  originalFilename: string
): { storedFilename: string; extension: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const yyyymmdd = `${year}${month}${day}`;
  const unixTimestamp = now.getTime();

  const lastDot = originalFilename.lastIndexOf(".");
  const rawName = lastDot !== -1 ? originalFilename.slice(0, lastDot) : originalFilename;
  const extension = lastDot !== -1 ? originalFilename.slice(lastDot) : ".pdf";

  const cleanUnit = unitCode.toUpperCase().replace(/[^A-Z0-9_]/g, "");
  const cleanOriginalName = rawName
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "");

  const storedFilename = `${cleanUnit}-${yyyymmdd}-${unixTimestamp}-${cleanOriginalName || "DOKUMEN"}${extension}`;

  return {
    storedFilename,
    extension,
  };
}

/**
 * Format Penamaan File Arsip Baru (mengganti `/` menjadi `-`):
 * - Dokumen/Surat: [TAHUN]-[UNIT]-[SINGKATAN/SUB]-[NOMOR_BERSIH]-[PERIHAL_SINGKAT].ext
 * - Laporan:       [TAHUN]-[UNIT]-LAP-[SUB_LAPORAN]-[PERIODE_BERSIH]-[PERIHAL_SINGKAT].ext
 */
export function generateArchiveFilename(params: {
  mainCategory: MainCategoryCode;
  subCategory?: string | null;
  letterTypeCode?: string | null;
  letterTypeAbbr?: string | null;
  unitCode: string;
  documentYear?: number;
  documentNumber?: string | null;
  reportPeriod?: string | null;
  title: string;
  originalFilename: string;
}): { storedFilename: string; extension: string } {
  const lastDot = params.originalFilename.lastIndexOf(".");
  const extension =
    lastDot !== -1 ? params.originalFilename.slice(lastDot).toLowerCase() : ".pdf";

  const year = params.documentYear || new Date().getFullYear();
  const unitSlug = formatUnitSlugForFilename(params.unitCode);
  const perihalSlug =
    sanitizeArchiveSegment(params.title || "DOKUMEN", 36).toUpperCase() || "DOKUMEN";

  if (params.mainCategory === "LAPORAN") {
    const subLaporan = sanitizeArchiveSegment(
      (params.subCategory || "BULANAN").toUpperCase(),
      16
    );
    const periodeBersih =
      sanitizeArchiveSegment((params.reportPeriod || String(year)).toUpperCase(), 32) ||
      String(year);

    const storedFilename = `${year}-${unitSlug}-LAP-${subLaporan}-${periodeBersih}-${perihalSlug}${extension}`;
    return { storedFilename, extension };
  }

  let subAbbr = "DOC";
  if (params.mainCategory === "SURAT_KELUAR") {
    const found = findSuratKeluarType(params.letterTypeCode || params.subCategory);
    subAbbr = params.letterTypeAbbr || found?.abbr || "SRT";
  } else if (params.mainCategory === "SURAT_MASUK") {
    const foundSm = SURAT_MASUK_SUBCATEGORIES.find(
      (s) => s.code === params.subCategory || s.label === params.subCategory
    );
    subAbbr = foundSm ? `SM-${foundSm.short}` : "SM";
  } else {
    const foundDoc = DOKUMEN_SUBCATEGORIES.find(
      (s) => s.code === params.subCategory || s.label === params.subCategory
    );
    subAbbr = foundDoc ? foundDoc.short : "DOK";
  }

  const nomorBersih =
    sanitizeArchiveSegment(params.documentNumber || "TANPA-NOMOR", 40) || "TANPA-NOMOR";

  const storedFilename = `${year}-${unitSlug}-${subAbbr}-${nomorBersih}-${perihalSlug}${extension}`;
  return { storedFilename, extension };
}
