import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getHrmsConfig } from "@/lib/settings";
import { timingSafeEqualStr } from "@/lib/security";

export interface HrmsUnitPayload {
  externalId?: string;
  _id?: string;
  id?: string;
  code?: string;
  name?: string;
  nama?: string; // Field dari HRIS FastAPI MongoDB
  keterangan?: string;
  category?: string; // "UNIT" | "BIDANG"
}

export interface HrmsUserPayload {
  externalId?: string;
  _id?: string;
  id?: string;
  user_id?: string; // Field dari HRIS FastAPI MongoDB
  employee_id?: string;
  nip?: string;
  name?: string;
  nama?: string; // Field dari HRIS FastAPI MongoDB
  email: string;
  position?: string;
  jabatan?: string; // Field dari HRIS FastAPI MongoDB
  role?: string; // SUPERADMIN | YAYASAN | KEPALA_UNIT | KEPALA_BIDANG
  unitCode?: string;
  unit?: string; // Nama/Kode unit dari HRIS FastAPI MongoDB
  unitExternalId?: string;
  password?: string;
  isActive?: boolean;
  status_aktif?: string; // "aktif" | "nonaktif" | "resign"
  avatarUrl?: string;
  picture?: string; // Field dari HRIS FastAPI MongoDB
}

/**
 * Memverifikasi request masuk dari HRMS (Webhook / REST API)
 * Mendukung header: x-api-key, Authorization: Bearer, atau x-hrms-signature (HMAC-SHA256)
 */
export async function verifyHrmsRequest(
  headers: Headers,
  rawBody?: string
): Promise<{ valid: boolean; reason?: string }> {
  const config = await getHrmsConfig();
  const validSecret = config.webhookSecret || config.apiKey;

  if (!validSecret) {
    return {
      valid: false,
      reason: "HRMS Webhook Secret / API Key belum dikonfigurasi di Pengaturan Sistem.",
    };
  }

  const apiKeyHeader = headers.get("x-api-key")?.trim();
  const authHeader = headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const signatureHeader = headers.get("x-hrms-signature")?.trim();

  // 1. Cek API Key / Bearer Token langsung dengan constant-time comparison
  if (
    timingSafeEqualStr(apiKeyHeader, validSecret) ||
    timingSafeEqualStr(authHeader, validSecret) ||
    (config.apiKey &&
      (timingSafeEqualStr(apiKeyHeader, config.apiKey) ||
        timingSafeEqualStr(authHeader, config.apiKey)))
  ) {
    return { valid: true };
  }

  // 2. Cek HMAC-SHA256 Signature jika tersedia
  if (signatureHeader && rawBody && config.webhookSecret) {
    const expectedSig = crypto
      .createHmac("sha256", config.webhookSecret)
      .update(rawBody)
      .digest("hex");

    const cleanSig = signatureHeader.replace(/^sha256=/i, "");
    try {
      if (
        cleanSig.length === expectedSig.length &&
        crypto.timingSafeEqual(Buffer.from(cleanSig), Buffer.from(expectedSig))
      ) {
        return { valid: true };
      }
    } catch {
      return { valid: false, reason: "Signature HRMS tidak valid." };
    }
  }

  return { valid: false, reason: "API Key atau Signature HRMS tidak valid." };
}

/**
 * Normalisasi nama role dari HRMS ke 6 role resmi aplikasi THI CONNECT
 * Catatan: Pegawai biasa ('pegawai') dipetakan ke PIC_KPI (bukan KEPALA_UNIT),
 * kecuali jabatannya secara eksplisit Kepala Unit / Kepala Sekolah.
 */
function normalizeRoleName(rawRole?: string, position?: string): string {
  const upper = (rawRole || "").toUpperCase().trim();
  const posUpper = (position || "").toUpperCase().trim();

  if (upper === "SUPERADMIN" || upper === "SUPER_ADMIN" || upper === "ADMIN") {
    return "SUPERADMIN";
  }
  if (
    upper === "YAYASAN" ||
    upper === "PEMBINA" ||
    upper === "PENGURUS" ||
    upper === "VIEWER"
  ) {
    return "YAYASAN";
  }
  if (upper === "REVIEWER" || upper === "MONEV" || upper === "SATGAS_MONEV") {
    return "REVIEWER";
  }
  if (
    upper === "KEPALA_BIDANG" ||
    upper === "KABID" ||
    upper === "KABID_SDM" ||
    upper === "KABID_KEUANGAN" ||
    upper === "KEUANGAN" ||
    upper === "HEAD_OF_DEPARTMENT"
  ) {
    return "KEPALA_BIDANG";
  }
  if (
    upper === "KEPALA_UNIT" ||
    upper === "KEPALA_SEKOLAH" ||
    upper === "HEAD_OF_UNIT" ||
    posUpper.includes("KEPALA SEKOLAH") ||
    posUpper.includes("KEPALA UNIT")
  ) {
    return "KEPALA_UNIT";
  }
  return "PIC_KPI";
}

/**
 * Sinkronisasi data Unit / Departemen dari HRMS (MongoDB) ke database lokal
 */
export async function syncUnitsFromHrms(units: HrmsUnitPayload[]) {
  let saved = 0;
  const errors: string[] = [];

  for (const item of units) {
    try {
      const externalId = String(item.externalId || item._id || item.id || "").trim() || null;
      const name = (item.name || item.nama || "").trim();
      const rawCode = item.code || name;
      const code = rawCode
        .toUpperCase()
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^A-Z0-9_-]/g, "");

      if (!code || !name) {
        errors.push(`Unit dilewati karena code atau name kosong`);
        continue;
      }

      const category = (item.category || "UNIT").toUpperCase() === "BIDANG" ? "BIDANG" : "UNIT";

      // Cari berdasarkan externalId terlebih dahulu, lalu code
      const existing = await prisma.unit.findFirst({
        where: {
          OR: [
            ...(externalId ? [{ externalId }] : []),
            { code },
          ],
        },
      });

      if (existing) {
        await prisma.unit.update({
          where: { id: existing.id },
          data: {
            externalId: externalId || existing.externalId,
            code,
            name,
            category,
            source: "HRMS",
            syncedAt: new Date(),
          },
        });
      } else {
        await prisma.unit.create({
          data: {
            externalId,
            code,
            name,
            category,
            source: "HRMS",
            syncedAt: new Date(),
          },
        });
      }
      saved++;
    } catch (err: any) {
      errors.push(`Gagal sync unit ${item.code}: ${err.message}`);
    }
  }

  return { total: units.length, saved, errors };
}

const PROTECTED_SUPERADMIN_EMAILS = new Set(["ypitunasharapanilahi@gmail.com"]);

/**
 * Sinkronisasi data Pengguna / Pegawai dari HRMS (MongoDB) ke database lokal
 */
export async function syncUsersFromHrms(users: HrmsUserPayload[]) {
  let saved = 0;
  const errors: string[] = [];

  // Cache roles & units untuk lookup cepat
  const allRoles = await prisma.role.findMany();
  const roleMap = new Map(allRoles.map((r) => [r.name, r.id]));

  const allUnits = await prisma.unit.findMany();
  const unitByCode = new Map(allUnits.map((u) => [u.code.toUpperCase(), u.id]));
  const unitByName = new Map(allUnits.map((u) => [u.name.toUpperCase(), u.id]));
  const unitByExtId = new Map(
    allUnits.filter((u) => u.externalId).map((u) => [u.externalId!, u.id])
  );

  for (const item of users) {
    try {
      const externalId =
        String(item.externalId || item.user_id || item._id || item.id || "").trim() || null;
      const email = (item.email || "").toLowerCase().trim();
      const name = (item.name || item.nama || "").trim();
      const position = item.position ?? item.jabatan;
      const avatarUrl = item.avatarUrl || item.picture;
      const isActive =
        item.isActive !== undefined
          ? item.isActive
          : item.status_aktif !== undefined
          ? item.status_aktif.toLowerCase() === "aktif"
          : undefined;

      if (!email || !name) {
        errors.push(`User dilewati karena email atau name kosong.`);
        continue;
      }

      const targetRoleName = normalizeRoleName(item.role, position);
      const roleId = roleMap.get(targetRoleName) || roleMap.get("PIC_KPI") || roleMap.get("KEPALA_UNIT");
      if (!roleId) {
        errors.push(`Role tidak ditemukan untuk ${email}`);
        continue;
      }

      // Resolve Unit ID (mendukung unitExternalId, unitCode, atau nama unit dari HRIS)
      let unitId: string | null = null;
      const rawUnit = (item.unitCode || item.unit || "").toUpperCase().trim();
      const normalizedUnitCode = rawUnit.replace(/\s+/g, "_").replace(/[^A-Z0-9_-]/g, "");

      if (item.unitExternalId && unitByExtId.has(String(item.unitExternalId))) {
        unitId = unitByExtId.get(String(item.unitExternalId))!;
      } else if (rawUnit && unitByCode.has(rawUnit)) {
        unitId = unitByCode.get(rawUnit)!;
      } else if (normalizedUnitCode && unitByCode.has(normalizedUnitCode)) {
        unitId = unitByCode.get(normalizedUnitCode)!;
      } else if (rawUnit && unitByName.has(rawUnit)) {
        unitId = unitByName.get(rawUnit)!;
      }

      const passwordHash = item.password
        ? await bcrypt.hash(item.password, 10)
        : undefined;

      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            ...(externalId ? [{ externalId }] : []),
            { email },
          ],
        },
        include: { role: { select: { name: true } } },
      });

      const isProtectedSuperadmin =
        PROTECTED_SUPERADMIN_EMAILS.has(email) ||
        (existing && PROTECTED_SUPERADMIN_EMAILS.has(existing.email.toLowerCase())) ||
        existing?.role?.name === "SUPERADMIN";

      if (existing) {
        const superadminRoleId = roleMap.get("SUPERADMIN");
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            externalId: externalId || existing.externalId,
            nip: item.nip !== undefined ? item.nip : existing.nip,
            position: position !== undefined ? position : existing.position,
            name,
            email,
            // Lindungi Superadmin utama & role yang dikunci agar tidak tertimpa oleh HRMS
            ...(isProtectedSuperadmin
              ? {
                  ...(superadminRoleId ? { roleId: superadminRoleId } : {}),
                  roleLocked: true,
                  isActive: true,
                }
              : existing.roleLocked
              ? {}
              : { roleId }),
            unitId: unitId !== null ? unitId : existing.unitId,
            // Jangan menimpa status aktivasi (isActive) yang sudah diatur di THI Connect
            isEmailVerified: true,
            avatarUrl: avatarUrl || existing.avatarUrl,
            ...(passwordHash ? { passwordHash } : {}),
            source: isProtectedSuperadmin ? existing.source : "HRMS",
            syncedAt: new Date(),
          },
        });
      } else {
        // Default password jika tidak dikirim oleh HRMS (user disarankan login via Google OAuth atau reset)
        const fallbackHash = passwordHash || (await bcrypt.hash("HrmsUser123!", 10));
        await prisma.user.create({
          data: {
            externalId,
            nip: item.nip || null,
            position: position || null,
            name,
            email,
            passwordHash: fallbackHash,
            roleId,
            unitId,
            // User baru yang ditarik dari HRMS default non-aktif sampai diaktifkan di THI Connect
            isActive: false,
            isEmailVerified: true,
            avatarUrl: avatarUrl || null,
            source: "HRMS",
            syncedAt: new Date(),
          },
        });
      }
      saved++;
    } catch (err: any) {
      errors.push(`Gagal sync user ${item.email}: ${err.message}`);
    }
  }

  return { total: users.length, saved, errors };
}

/**
 * Menarik data Unit & Pegawai dari REST API HRMS (MongoDB backend)
 */
export async function pullSyncFromHrmsApi() {
  const config = await getHrmsConfig();

  if (!config.apiUrl) {
    throw new Error("HRMS API Base URL belum dikonfigurasi di Pengaturan Sistem.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey) {
    headers["x-api-key"] = config.apiKey;
    headers["Authorization"] = `Bearer ${config.apiKey}`;
  }

  let unitResult = { total: 0, saved: 0, errors: [] as string[] };
  let userResult = { total: 0, saved: 0, errors: [] as string[] };

  // 1. Pull Units / Departments dari HRMS (/api/integrations/dms/units atau /api/master/units)
  try {
    let unitRes = await fetch(`${config.apiUrl}/api/integrations/dms/units`, {
      method: "GET",
      headers,
      cache: "no-store",
    });

    if (!unitRes.ok && unitRes.status === 404) {
      unitRes = await fetch(`${config.apiUrl}/api/master/units`, {
        method: "GET",
        headers,
        cache: "no-store",
      });
    }

    if (unitRes.ok) {
      const json = await unitRes.json();
      const unitList = Array.isArray(json) ? json : json.data || json.units || [];
      unitResult = await syncUnitsFromHrms(unitList);
    } else {
      unitResult.errors.push(`HTTP ${unitRes.status} saat mengambil data unit`);
    }
  } catch (err: any) {
    unitResult.errors.push(`Gagal fetch units: ${err.message}`);
  }

  // 2. Pull Users / Employees dari HRMS (/api/integrations/dms/users atau /api/users)
  try {
    let userRes = await fetch(`${config.apiUrl}/api/integrations/dms/users`, {
      method: "GET",
      headers,
      cache: "no-store",
    });

    if (!userRes.ok && userRes.status === 404) {
      userRes = await fetch(`${config.apiUrl}/api/users`, {
        method: "GET",
        headers,
        cache: "no-store",
      });
    }

    if (!userRes.ok) {
      userRes = await fetch(`${config.apiUrl}/api/employees`, {
        method: "GET",
        headers,
        cache: "no-store",
      });
    }

    if (userRes.ok) {
      const json = await userRes.json();
      const userList = Array.isArray(json) ? json : json.data || json.employees || json.users || [];
      userResult = await syncUsersFromHrms(userList);
    } else {
      userResult.errors.push(`HTTP ${userRes.status} saat mengambil data pengguna/pegawai`);
    }
  } catch (err: any) {
    userResult.errors.push(`Gagal fetch users/employees: ${err.message}`);
  }

  const totalRecords = unitResult.total + userResult.total;
  const savedRecords = unitResult.saved + userResult.saved;
  const allErrors = [...unitResult.errors, ...userResult.errors];

  const status =
    allErrors.length === 0
      ? "SUCCESS"
      : savedRecords > 0
      ? "PARTIAL"
      : "FAILED";

  await prisma.hrmsSyncLog.create({
    data: {
      direction: "REST_PULL",
      eventType: "batch.pull",
      status,
      recordsTotal: totalRecords,
      recordsSaved: savedRecords,
      message:
        allErrors.length > 0
          ? allErrors.slice(0, 3).join(" | ")
          : `Berhasil menyinkronkan ${unitResult.saved} unit dan ${userResult.saved} pegawai dari HRMS.`,
      payload: JSON.stringify({ unitResult, userResult }),
    },
  });

  return {
    status,
    unitResult,
    userResult,
    totalRecords,
    savedRecords,
  };
}

/**
 * Menonaktifkan pengguna saat dihapus atau resign dari HRMS
 */
export async function deactivateUsersFromHrms(
  identifiers: Array<{ externalId?: string; user_id?: string; id?: string; email?: string }>
) {
  let updated = 0;
  for (const item of identifiers) {
    const externalId = String(item.externalId || item.user_id || item.id || "").trim() || null;
    const email = (item.email || "").toLowerCase().trim() || null;

    if (!externalId && !email) continue;

    const res = await prisma.user.updateMany({
      where: {
        OR: [
          ...(externalId ? [{ externalId }] : []),
          ...(email ? [{ email }] : []),
        ],
      },
      data: {
        isActive: false,
        syncedAt: new Date(),
      },
    });
    updated += res.count;
  }
  return { total: identifiers.length, saved: updated, errors: [] as string[] };
}
