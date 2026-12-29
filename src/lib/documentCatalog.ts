/**
 * Katalog Hierarkis Arsip Dokumen, Persuratan & Laporan THI-Connect
 */

export type MainCategoryCode =
  | "DOKUMEN"
  | "SURAT_MASUK"
  | "SURAT_KELUAR"
  | "LAPORAN";

export interface MainCategoryOption {
  code: MainCategoryCode;
  label: string;
  description: string;
}

export const MAIN_CATEGORIES: MainCategoryOption[] = [
  {
    code: "DOKUMEN",
    label: "Dokumen (Non-Surat)",
    description: "Legalitas, Kepegawaian, Kurikulum, Keuangan/LPJ, SOP & Pedoman",
  },
  {
    code: "SURAT_MASUK",
    label: "Surat Masuk",
    description: "Surat diterima dari Instansi, Mitra/Vendor, Internal, atau Wali Murid",
  },
  {
    code: "SURAT_KELUAR",
    label: "Surat Keluar",
    description: "19 Jenis Surat Resmi Yayasan/Unit dengan Penomoran Terstandar",
  },
  {
    code: "LAPORAN",
    label: "Laporan",
    description: "Laporan Bulanan, Triwulan, Semester, dan Tahunan",
  },
];

export const DOKUMEN_SUBCATEGORIES = [
  { code: "LEGALITAS_TATA_KELOLA", label: "Legalitas & Tata Kelola Yayasan", short: "LEGAL" },
  { code: "KEPEGAWAIAN_SDM", label: "Kepegawaian & SDM", short: "SDM" },
  { code: "KURIKULUM_AKADEMIK", label: "Kurikulum & Akademik", short: "KUR" },
  { code: "KEUANGAN_PENGADAAN_LPJ", label: "Keuangan/Pengadaan & LPJ", short: "KEU" },
  { code: "SOP_PEDOMAN_PUBLIKASI", label: "SOP/Pedoman & Publikasi", short: "SOP" },
] as const;

export const SURAT_MASUK_SUBCATEGORIES = [
  { code: "INSTANSI_PEMERINTAH", label: "Instansi Pemerintah/Dinas", short: "DINAS" },
  { code: "EKSTERNAL_MITRA_VENDOR", label: "Eksternal/Mitra/Vendor", short: "MITRA" },
  { code: "INTERNAL_UNIT", label: "Internal/Unit", short: "INT" },
  { code: "ORANG_TUA_WALI", label: "Orang Tua/Wali Murid", short: "WALI" },
] as const;

export interface SuratKeluarTypeOption {
  code: string; // "01".."19"
  abbr: string; // "SK", "SU", dst.
  label: string;
}

export const SURAT_KELUAR_TYPES: SuratKeluarTypeOption[] = [
  { code: "01", abbr: "SK", label: "Surat Keputusan" },
  { code: "02", abbr: "SU", label: "Surat Undangan" },
  { code: "03", abbr: "SPm", label: "Surat Permohonan" },
  { code: "04", abbr: "SPb", label: "Surat Pemberitahuan" },
  { code: "05", abbr: "SPp", label: "Surat Peminjaman" },
  { code: "06", abbr: "SPn", label: "Surat Pernyataan" },
  { code: "07", abbr: "SM", label: "Surat Mandat" },
  { code: "08", abbr: "ST", label: "Surat Tugas" },
  { code: "09", abbr: "SKet", label: "Surat Keterangan" },
  { code: "10", abbr: "SR", label: "Surat Rekomendasi" },
  { code: "11", abbr: "SB", label: "Surat Balasan" },
  { code: "12", abbr: "SPPD", label: "Surat Perintah Perjalanan Dinas" },
  { code: "13", abbr: "SRT", label: "Sertifikat" },
  { code: "14", abbr: "PK", label: "Perjanjian Kerja" },
  { code: "15", abbr: "SPeng", label: "Surat Pengantar" },
  { code: "16", abbr: "BA", label: "Berita Acara" },
  { code: "17", abbr: "SPK", label: "Surat Perintah Kerja" },
  { code: "18", abbr: "SE", label: "Surat Edaran" },
  { code: "19", abbr: "SP", label: "Surat Peringatan" },
];

export const LAPORAN_SUBCATEGORIES = [
  { code: "BULANAN", label: "Laporan Bulanan", short: "BULANAN" },
  { code: "TRIWULAN", label: "Laporan Triwulan (Q1 / Q2 / Q3 / Q4)", short: "TRIWULAN" },
  { code: "SEMESTER", label: "Laporan Semester (Ganjil / Genap)", short: "SEMESTER" },
  { code: "TAHUNAN", label: "Laporan Tahunan", short: "TAHUNAN" },
] as const;

export const BULAN_INDONESIA = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const TRIWULAN_OPTIONS = [
  "Triwulan I",
  "Triwulan II",
  "Triwulan III",
  "Triwulan IV",
] as const;

export const SEMESTER_OPTIONS = ["Semester Ganjil", "Semester Genap"] as const;

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

/**
 * Mengonversi tanggal atau angka bulan (1-12) menjadi angka Romawi I-XII
 */
export function toRomanMonth(dateOrMonth: Date | number | string): string {
  let monthIndex: number;
  if (typeof dateOrMonth === "number") {
    monthIndex = dateOrMonth - 1;
  } else {
    const parsed = dateOrMonth instanceof Date ? dateOrMonth : new Date(dateOrMonth);
    monthIndex = Number.isNaN(parsed.getTime()) ? new Date().getMonth() : parsed.getMonth();
  }
  return ROMAN_MONTHS[Math.max(0, Math.min(11, monthIndex))] || "I";
}

export function findSuratKeluarType(codeOrAbbr?: string | null): SuratKeluarTypeOption | undefined {
  if (!codeOrAbbr) return undefined;
  const normalized = codeOrAbbr.trim();
  return SURAT_KELUAR_TYPES.find(
    (item) =>
      item.code === normalized ||
      item.abbr.toLowerCase() === normalized.toLowerCase()
  );
}

/**
 * Format standar nomor surat keluar:
 * - Yayasan: [KODE].[URUT]/[SINGKATAN]-THI/[BULAN_ROMAWI]/[TAHUN]
 *   Contoh: 03.020/SPm-THI/IX/2026
 * - Unit:    [KODE].[URUT]/[SINGKATAN]-THI/[UNIT]/[BULAN_ROMAWI]/[TAHUN]
 *   Contoh: 03.020/SPm-THI/SDIT/IX/2026
 */
export function formatSuratKeluarNumber(params: {
  letterCode: string;
  sequenceNumber: number;
  abbr?: string;
  date: Date | string;
  unitCode?: string | null;
}): string {
  const typeObj = findSuratKeluarType(params.letterCode);
  const code = (typeObj?.code || params.letterCode).padStart(2, "0").slice(-2);
  const abbr = params.abbr || typeObj?.abbr || "SRT";
  const seq = String(Math.max(1, params.sequenceNumber)).padStart(3, "0");
  const d = params.date instanceof Date ? params.date : new Date(params.date);
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const roman = toRomanMonth(validDate);
  const year = validDate.getFullYear();
  const unitTag = formatUnitLetterTag(params.unitCode);
  if (unitTag) {
    return `${code}.${seq}/${abbr}-THI/${unitTag}/${roman}/${year}`;
  }
  return `${code}.${seq}/${abbr}-THI/${roman}/${year}`;
}

/**
 * Ekstrak nomor urut dari format nomor surat (e.g. "03.020/SPm-THI/IX/2026" -> 20)
 */
export function parseSequenceFromLetterNumber(docNumber: string): number | null {
  const match = docNumber.trim().match(/^\d{1,2}\.(\d{1,4})\//);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Format teks periode laporan standar:
 * - BULANAN: "Bulanan - Desember 2026"
 * - TRIWULAN: "Triwulan IV 2026"
 * - SEMESTER: "Semester Ganjil 2026/2027"
 * - TAHUNAN: "Tahunan 2026"
 */
export function formatReportPeriod(params: {
  subCategory: string;
  month?: string;
  quarter?: string;
  semester?: string;
  year?: string | number;
}): string {
  const sub = (params.subCategory || "BULANAN").toUpperCase();
  const yearStr = String(params.year || new Date().getFullYear()).trim();

  if (sub === "BULANAN") {
    const m = params.month || BULAN_INDONESIA[new Date().getMonth()];
    return `Bulanan - ${m} ${yearStr}`;
  }
  if (sub === "TRIWULAN") {
    const q = params.quarter || "Triwulan I";
    return `${q} ${yearStr}`;
  }
  if (sub === "SEMESTER") {
    const s = params.semester || "Semester Ganjil";
    return `${s} ${yearStr}`;
  }
  return `Tahunan ${yearStr}`;
}

/**
 * Memetakan dokumen lama (yang belum punya mainCategory) ke 4 kategori induk baru
 */
export function resolveMainCategory(doc: {
  mainCategory?: string | null;
  category?: string | null;
}): MainCategoryCode {
  if (
    doc.mainCategory === "DOKUMEN" ||
    doc.mainCategory === "SURAT_MASUK" ||
    doc.mainCategory === "SURAT_KELUAR" ||
    doc.mainCategory === "LAPORAN"
  ) {
    return doc.mainCategory;
  }
  const cat = (doc.category || "").toUpperCase();
  if (cat === "SURAT_MASUK") return "SURAT_MASUK";
  if (cat === "SURAT_KELUAR") return "SURAT_KELUAR";
  if (cat.startsWith("LAPORAN")) return "LAPORAN";
  return "DOKUMEN";
}

export function getMainCategoryLabel(code?: string | null): string {
  return MAIN_CATEGORIES.find((m) => m.code === code)?.label || code || "Dokumen";
}

export function getSubCategoryLabel(mainCategory: string, subCategory?: string | null): string {
  if (!subCategory) return "-";
  if (mainCategory === "DOKUMEN") {
    return DOKUMEN_SUBCATEGORIES.find((s) => s.code === subCategory)?.label || subCategory;
  }
  if (mainCategory === "SURAT_MASUK") {
    return SURAT_MASUK_SUBCATEGORIES.find((s) => s.code === subCategory)?.label || subCategory;
  }
  if (mainCategory === "SURAT_KELUAR") {
    const found = findSuratKeluarType(subCategory);
    return found ? `${found.code} - ${found.label} (${found.abbr})` : subCategory;
  }
  if (mainCategory === "LAPORAN") {
    return LAPORAN_SUBCATEGORIES.find((s) => s.code === subCategory)?.label || subCategory;
  }
  return subCategory;
}

/**
 * Cek apakah role termasuk User Yayasan (akses semua unit & upload/edit lintas unit)
 */
export function isYayasanAdminRole(role?: string | null): boolean {
  return role === "SUPERADMIN" || role === "YAYASAN";
}

/**
 * Tag singkat nama unit untuk disisipkan ke penomoran Surat Keluar Unit (misal `/SDIT/`).
 * Mengembalikan string kosong `""` untuk level `YAYASAN` agar format Yayasan tetap
 * `[KODE].[URUT]/[SINGKATAN]-THI/[ROMAWI]/[TAHUN]`.
 */
export function formatUnitLetterTag(unitCode?: string | null): string {
  const raw = (unitCode || "YAYASAN").toUpperCase().trim();
  if (!raw || raw === "YAYASAN") return "";

  const aliasMap: Record<string, string> = {
    TKIT_THI: "TKIT",
    TKIT_CIPONDOH: "TKIT",
    TK: "TKIT",
    SDIT_THI: "SDIT",
    SDIT_CIPONDOH: "SDIT",
    SD: "SDIT",
    SMPIT_THI: "SMPIT",
    SMPIT_CIPONDOH: "SMPIT",
    SMP: "SMPIT",
    SMAIT_THI: "SMAIT",
    SMAIT_CIPONDOH: "SMAIT",
    SMA: "SMAIT",
    RA_HK: "RA-HK",
    RA_HK_CIPONDOH: "RA-HK",
    SDIT_MOTHI: "SDIT-MOTHI",
    SDIT_MOTHI_SEPATAN: "SDIT-MOTHI",
    SMPIT_HATHI: "SMPIT-HATHI",
    SMPIT_HATHI_SEPATAN: "SMPIT-HATHI",
    SDIT_BAITHI: "SDIT-BAITHI",
    SDIT_BAITHI_BUARAN: "SDIT-BAITHI",
    SMPI_DI_SERANG: "SMPI-DI",
    MA_DI_SERANG: "MA-DI",
    BID_PENDIDIKAN: "BID-PENDIDIKAN",
    BID_KEUANGAN: "BID-KEUANGAN",
    KEU: "BID-KEUANGAN",
    BID_SARPRAS: "BID-SARPRAS",
    SARPRAS: "BID-SARPRAS",
    BID_SDM: "BID-SDM",
    SDM: "BID-SDM",
    BID_BISNIS: "BID-BISNIS",
    SATGAS_MONEV: "MONEV",
  };
  if (aliasMap[raw]) return aliasMap[raw];

  const cleaned = raw
    .replace(/_THI$/, "")
    .replace(/[/\\_\s]+/g, "-")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/^-|-$/g, "");
  return cleaned || "UNIT";
}

/**
 * Scope key unik untuk counter penomoran surat keluar per unit ("YAYASAN" atau tag unit seperti "SDIT").
 */
export function resolveUnitScopeKey(unitCode?: string | null): string {
  return formatUnitLetterTag(unitCode) || "YAYASAN";
}

/**
 * Ringkas nama unit untuk penamaan file agar bersih dan konsisten
 */
export function formatUnitSlugForFilename(unitCode?: string | null): string {
  const raw = (unitCode || "YAYASAN").toUpperCase().trim();
  const aliasMap: Record<string, string> = {
    YAYASAN: "YAYASAN",
    TKIT_THI: "TK",
    TK: "TK",
    RA_HK: "RA-HK",
    SDIT_MOTHI: "SDIT-MOTHI",
    SDIT_THI: "SDIT-THI",
    SMPIT_HATHI: "SMPIT-HATHI",
    SMPIT_THI: "SMPIT-THI",
    SMAIT_THI: "SMAIT",
    SMAIT: "SMAIT",
    SDIT_BAITHI: "SDIT-BAITHI",
  };
  if (aliasMap[raw]) return aliasMap[raw];
  return raw.replace(/[/\\_\s]+/g, "-").replace(/[^A-Z0-9-]/g, "") || "UNIT";
}
