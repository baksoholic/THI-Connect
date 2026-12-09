/**
 * Helper untuk membuat nama file dokumen standar YPI Tunas Harapan Ilahi:
 * Format: [KODE-UNIT]-[YYYYMMDD]-[UNIX-TIMESTAMP]-[NAMA-ASLI]
 */
export function generateStandardizedFilename(
  unitCode: string,
  originalFilename: string
): {
  storedFilename: string;
  sanitizedOriginalName: string;
} {
  // Ambil ekstensi berkas
  const lastDotIndex = originalFilename.lastIndexOf(".");
  const ext = lastDotIndex !== -1 ? originalFilename.substring(lastDotIndex) : "";
  const rawBaseName =
    lastDotIndex !== -1 ? originalFilename.substring(0, lastDotIndex) : originalFilename;

  // Sanitasi karakter agar aman untuk filesystem dan URL
  const sanitizedBaseName = rawBaseName
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "");

  const sanitizedOriginalName = `${sanitizedBaseName}${ext}`;

  // Format tanggal YYYYMMDD
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const yyyymmdd = `${year}${month}${day}`;

  // Timestamp Unix (milidetik)
  const timestamp = Date.now();

  // Bersihkan unit code
  const cleanUnitCode = (unitCode || "THI").toUpperCase().replace(/[^A-Z0-9_-]/g, "");

  const storedFilename = `${cleanUnitCode}-${yyyymmdd}-${timestamp}-${sanitizedOriginalName}`;

  return {
    storedFilename,
    sanitizedOriginalName,
  };
}
