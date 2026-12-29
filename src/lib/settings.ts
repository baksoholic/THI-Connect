import { prisma } from "@/lib/prisma";
import { decryptSecretValue, encryptSecretValue } from "@/lib/security";

export const SETTING_KEYS = {
  // Google OAuth
  GOOGLE_CLIENT_ID: "GOOGLE_CLIENT_ID",
  GOOGLE_CLIENT_SECRET: "GOOGLE_CLIENT_SECRET",

  // Google Drive
  GDRIVE_AUTH_MODE: "GDRIVE_AUTH_MODE", // "oauth" | "service_account"
  GDRIVE_CLIENT_EMAIL: "GDRIVE_CLIENT_EMAIL",
  GDRIVE_PRIVATE_KEY: "GDRIVE_PRIVATE_KEY",
  GDRIVE_OAUTH_CLIENT_ID: "GDRIVE_OAUTH_CLIENT_ID",
  GDRIVE_OAUTH_CLIENT_SECRET: "GDRIVE_OAUTH_CLIENT_SECRET",
  GDRIVE_OAUTH_REFRESH_TOKEN: "GDRIVE_OAUTH_REFRESH_TOKEN",
  GDRIVE_FOLDER_ID: "GDRIVE_FOLDER_ID",

  // General Yayasan
  INSTITUTION_NAME: "INSTITUTION_NAME",
  STORAGE_MODE: "STORAGE_MODE",

  // HRMS Integration (MongoDB via REST API / Webhook)
  HRMS_API_URL: "HRMS_API_URL",
  HRMS_API_KEY: "HRMS_API_KEY",
  HRMS_WEBHOOK_SECRET: "HRMS_WEBHOOK_SECRET",
  HRMS_AUTO_SYNC_ENABLED: "HRMS_AUTO_SYNC_ENABLED",

  // SMTP Email (Gmail)
  SMTP_HOST: "SMTP_HOST",
  SMTP_PORT: "SMTP_PORT",
  SMTP_USER: "SMTP_USER",
  SMTP_PASS: "SMTP_PASS",
  SMTP_FROM: "SMTP_FROM",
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
      return setting.isSecret ? decryptSecretValue(setting.value) : setting.value;
    }
  } catch (error) {
    console.error(`Gagal membaca setting ${key} dari DB:`, error);
  }

  // Fallback ke environment variable
  return process.env[key] || defaultValue;
}

/**
 * Mengambil konfigurasi Google Drive Yayasan aktif (mendukung OAuth 2.0 Refresh Token & Service Account)
 */
export async function getGdriveConfig() {
  const [
    authModeRaw,
    clientEmail,
    privateKey,
    oauthClientId,
    oauthClientSecret,
    oauthRefreshToken,
    folderId,
    storageMode,
  ] = await Promise.all([
    getSetting(SETTING_KEYS.GDRIVE_AUTH_MODE),
    getSetting(SETTING_KEYS.GDRIVE_CLIENT_EMAIL),
    getSetting(SETTING_KEYS.GDRIVE_PRIVATE_KEY),
    getSetting(SETTING_KEYS.GDRIVE_OAUTH_CLIENT_ID),
    getSetting(SETTING_KEYS.GDRIVE_OAUTH_CLIENT_SECRET),
    getSetting(SETTING_KEYS.GDRIVE_OAUTH_REFRESH_TOKEN),
    getSetting(SETTING_KEYS.GDRIVE_FOLDER_ID),
    getSetting(SETTING_KEYS.STORAGE_MODE, "auto"),
  ]);

  const cleanFolderId = folderId.trim();
  const isOAuthConfigured = Boolean(
    oauthClientId.trim() &&
      oauthClientSecret.trim() &&
      oauthRefreshToken.trim() &&
      cleanFolderId
  );
  const isServiceAccountConfigured = Boolean(
    clientEmail.trim() && privateKey.trim() && cleanFolderId
  );

  let authMode: "oauth" | "service_account" = "oauth";
  if (authModeRaw === "service_account" || authModeRaw === "oauth") {
    authMode = authModeRaw;
  } else if (isOAuthConfigured) {
    authMode = "oauth";
  } else if (isServiceAccountConfigured) {
    authMode = "service_account";
  }

  const isConfigured =
    authMode === "oauth" ? isOAuthConfigured : isServiceAccountConfigured;

  return {
    authMode,
    clientEmail: clientEmail.trim(),
    privateKey: privateKey.trim().replace(/\\n/g, "\n"),
    oauthClientId: oauthClientId.trim(),
    oauthClientSecret: oauthClientSecret.trim(),
    oauthRefreshToken: oauthRefreshToken.trim(),
    folderId: cleanFolderId,
    storageMode,
    isOAuthConfigured,
    isServiceAccountConfigured,
    isConfigured,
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
 * Mengambil konfigurasi SMTP Gmail aktif (dari DB atau fallback .env)
 */
export async function getSmtpConfig() {
  const [host, port, user, pass, from] = await Promise.all([
    getSetting(SETTING_KEYS.SMTP_HOST, "smtp.gmail.com"),
    getSetting(SETTING_KEYS.SMTP_PORT, "587"),
    getSetting(SETTING_KEYS.SMTP_USER),
    getSetting(SETTING_KEYS.SMTP_PASS),
    getSetting(SETTING_KEYS.SMTP_FROM),
  ]);

  const cleanUser = user.trim();
  const cleanPass = pass.trim();
  const cleanFrom =
    from.trim() ||
    (cleanUser
      ? `"YPI Tunas Harapan Ilahi" <${cleanUser}>`
      : '"YPI Tunas Harapan Ilahi" <noreply@tunasharapanilahi.sch.id>');

  return {
    host: host.trim() || "smtp.gmail.com",
    port: Number(port) || 587,
    user: cleanUser,
    pass: cleanPass,
    from: cleanFrom,
    isConfigured: Boolean(cleanUser && cleanPass),
  };
}

/**
 * Menyimpan konfigurasi secara dinamis ke DB
 */
export async function saveSettings(
  settings: Array<{ key: string; value: string; group?: string; isSecret?: boolean }>
) {
  for (const s of settings) {
    const storedValue = s.isSecret ? encryptSecretValue(s.value) : s.value;
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {
        value: storedValue,
        group: s.group || "GENERAL",
        isSecret: s.isSecret || false,
      },
      create: {
        key: s.key,
        value: storedValue,
        group: s.group || "GENERAL",
        isSecret: s.isSecret || false,
      },
    });
  }
}
