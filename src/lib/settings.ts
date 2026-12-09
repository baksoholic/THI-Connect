import { prisma } from "@/lib/prisma";

export const SETTING_KEYS = {
  // Google OAuth
  GOOGLE_CLIENT_ID: "GOOGLE_CLIENT_ID",
  GOOGLE_CLIENT_SECRET: "GOOGLE_CLIENT_SECRET",

  // Google Drive
  GDRIVE_CLIENT_EMAIL: "GDRIVE_CLIENT_EMAIL",
  GDRIVE_PRIVATE_KEY: "GDRIVE_PRIVATE_KEY",
  GDRIVE_FOLDER_ID: "GDRIVE_FOLDER_ID",

  // General Yayasan
  INSTITUTION_NAME: "INSTITUTION_NAME",
  STORAGE_MODE: "STORAGE_MODE",

  // HRMS Integration (MongoDB via REST API / Webhook)
  HRMS_API_URL: "HRMS_API_URL",
  HRMS_API_KEY: "HRMS_API_KEY",
  HRMS_WEBHOOK_SECRET: "HRMS_WEBHOOK_SECRET",
  HRMS_AUTO_SYNC_ENABLED: "HRMS_AUTO_SYNC_ENABLED",
};

/**
 * Mengambil nilai setting dari Database (SystemSetting),
 * jika belum diset di DB, fallback ke process.env
 */
export async function getSetting(key: string, defaultValue: string = ""): Promise<string> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key },
    });

    if (setting && setting.value.trim() !== "") {
      return setting.value;
    }
  } catch (error) {
    console.error(`Gagal membaca setting ${key} dari DB:`, error);
  }

  // Fallback ke environment variable
  return process.env[key] || defaultValue;
}

/**
 * Mengambil konfigurasi Google Drive Yayasan aktif
 */
export async function getGdriveConfig() {
  const [clientEmail, privateKey, folderId, storageMode] = await Promise.all([
    getSetting(SETTING_KEYS.GDRIVE_CLIENT_EMAIL),
    getSetting(SETTING_KEYS.GDRIVE_PRIVATE_KEY),
    getSetting(SETTING_KEYS.GDRIVE_FOLDER_ID),
    getSetting(SETTING_KEYS.STORAGE_MODE, "auto"),
  ]);

  return {
    clientEmail: clientEmail.trim(),
    privateKey: privateKey.trim().replace(/\\n/g, "\n"),
    folderId: folderId.trim(),
    storageMode,
    isConfigured: Boolean(clientEmail.trim() && privateKey.trim() && folderId.trim()),
  };
}

/**
 * Mengambil konfigurasi Google OAuth 2.0 aktif
 */
export async function getOAuthConfig() {
  const [clientId, clientSecret] = await Promise.all([
    getSetting(SETTING_KEYS.GOOGLE_CLIENT_ID),
    getSetting(SETTING_KEYS.GOOGLE_CLIENT_SECRET),
  ]);

  return {
    clientId: clientId.trim(),
    clientSecret: clientSecret.trim(),
    isConfigured: Boolean(clientId.trim() && clientSecret.trim()),
  };
}

/**
 * Mengambil konfigurasi integrasi HRMS (MongoDB via REST API / Webhook)
 */
export async function getHrmsConfig() {
  const [apiUrl, apiKey, webhookSecret, autoSyncEnabled] = await Promise.all([
    getSetting(SETTING_KEYS.HRMS_API_URL),
    getSetting(SETTING_KEYS.HRMS_API_KEY),
    getSetting(SETTING_KEYS.HRMS_WEBHOOK_SECRET),
    getSetting(SETTING_KEYS.HRMS_AUTO_SYNC_ENABLED, "false"),
  ]);

  return {
    apiUrl: apiUrl.trim().replace(/\/+$/, ""),
    apiKey: apiKey.trim(),
    webhookSecret: webhookSecret.trim(),
    autoSyncEnabled: autoSyncEnabled === "true",
    isConfigured: Boolean(apiUrl.trim() || webhookSecret.trim() || apiKey.trim()),
  };
}

/**
 * Menyimpan konfigurasi secara dinamis ke DB
 */
export async function saveSettings(
  settings: Array<{ key: string; value: string; group?: string; isSecret?: boolean }>
) {
  for (const s of settings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {
        value: s.value,
        group: s.group || "GENERAL",
        isSecret: s.isSecret || false,
      },
      create: {
        key: s.key,
        value: s.value,
        group: s.group || "GENERAL",
        isSecret: s.isSecret || false,
      },
    });
  }
}
