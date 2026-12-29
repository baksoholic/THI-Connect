/**
 * Katalog & Helper Modul Keuangan Kerumahtanggaan (Kas RT Yayasan YPI THI)
 */

export function canAccessHouseholdFinance(user?: {
  role?: string | null;
  subRole?: string | null;
  unitCode?: string | null;
  unitName?: string | null;
  email?: string | null;
} | null): boolean {
  if (!user) return false;
  if (user.role === "SUPERADMIN" || user.role === "YAYASAN") return true;
  if (user.role === "KEPALA_BIDANG") {
    const hay = [user.unitCode, user.unitName, user.subRole, user.email]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes("keuangan");
  }
  return false;
}

export const HOUSEHOLD_EXPENSE_CATEGORIES = [
  "Pulsa Internet/Jasa",
  "Snack Rapat",
  "Pengurusan Perizinan",
  "ATK/Peralatan",
  "Makan Siang/ Malam",
  "Bingkisan",
  "Perjalanan Dinas",
  "Beban Rumah Tangga",
] as const;

export const HOUSEHOLD_INCOME_CATEGORIES = [
  "Tf Operasional Rumah Tangga Yayasan",
  "Tf Perjalanan & Pengurusan Wakaf",
  "Tf Sertifikat Wakaf",
  "Penerimaan Lainnya",
] as const;

export function normalizeHouseholdCategory(raw: string, type: "INCOME" | "EXPENSE"): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    return type === "INCOME" ? "Tf Operasional Rumah Tangga Yayasan" : "Beban Rumah Tangga";
  }

  if (type === "EXPENSE") {
    const match = HOUSEHOLD_EXPENSE_CATEGORIES.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    if (match) return match;
    if (trimmed.toLowerCase().includes("beban rumah tangga")) return "Beban Rumah Tangga";
  }

  return trimmed;
}

export function classifyIncomeCategory(description: string): string {
  const lower = (description || "").toLowerCase();
  if (lower.includes("sertifikat")) return "Tf Sertifikat Wakaf";
  if (lower.includes("wakaf") || lower.includes("perjalanan")) {
    return "Tf Perjalanan & Pengurusan Wakaf";
  }
  if (lower.includes("operasional")) return "Tf Operasional Rumah Tangga Yayasan";
  return "Penerimaan Lainnya";
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

/**
 * Ekstrak Google Drive File ID dari URL Drive agar bisa dipratinjau / thumbnail di UI
 */
export function extractGdriveFileId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export function getReceiptPreviewUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/api/uploads/") && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const fileId = extractGdriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }
  return trimmed;
}

export function getReceiptThumbnailUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/api/uploads/") && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const fileId = extractGdriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`;
  }
  if (trimmed.startsWith("/api/uploads/") || /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}
