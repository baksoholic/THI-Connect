import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SETTING_KEYS,
  getGdriveConfig,
  getHrmsConfig,
  getOAuthConfig,
  getSmtpConfig,
  getSetting,
  saveSettings,
} from "@/lib/settings";
import { SessionUser } from "@/types";

const MASKED_SECRET = "••••••••••••••••";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang berhak mengakses pengaturan sistem." },
      { status: 403 }
    );
  }

  try {
    const [oauthConfig, gdriveConfig, hrmsConfig, smtpConfig, institutionName] = await Promise.all([
      getOAuthConfig(),
      getGdriveConfig(),
      getHrmsConfig(),
      getSmtpConfig(),
      getSetting(SETTING_KEYS.INSTITUTION_NAME, "YPI Tunas Harapan Ilahi"),
    ]);

    const fwdHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const fwdProto = req.headers.get("x-forwarded-proto") || (fwdHost.includes("localhost") ? "http" : "https");
    const envAppUrl = process.env.NEXTAUTH_URL || "";
    const appUrl =
      envAppUrl && !envAppUrl.includes("localhost")
        ? envAppUrl.replace(/\/+$/, "")
        : fwdHost
        ? `${fwdProto}://${fwdHost}`
        : "http://localhost:3000";
    const googleRedirectUri = `${appUrl}/api/auth/callback/google`;

    return NextResponse.json({
      googleOAuth: {
        clientId: oauthConfig.clientId,
        hasClientSecret: Boolean(oauthConfig.clientSecret),
        clientSecretMasked: oauthConfig.clientSecret ? MASKED_SECRET : "",
        redirectUri: googleRedirectUri,
      },
      googleDrive: {
        authMode: gdriveConfig.authMode,
        clientEmail: gdriveConfig.clientEmail,
        hasPrivateKey: Boolean(gdriveConfig.privateKey),
        privateKeyMasked: gdriveConfig.privateKey ? MASKED_SECRET : "",
        oauthClientId: gdriveConfig.oauthClientId,
        hasOAuthClientSecret: Boolean(gdriveConfig.oauthClientSecret),
        oauthClientSecretMasked: gdriveConfig.oauthClientSecret ? MASKED_SECRET : "",
        hasOAuthRefreshToken: Boolean(gdriveConfig.oauthRefreshToken),
        oauthRefreshTokenMasked: gdriveConfig.oauthRefreshToken ? MASKED_SECRET : "",
        folderId: gdriveConfig.folderId,
        isOAuthConfigured: gdriveConfig.isOAuthConfigured,
        isServiceAccountConfigured: gdriveConfig.isServiceAccountConfigured,
        isConfigured: gdriveConfig.isConfigured,
      },
      hrms: {
        apiUrl: hrmsConfig.apiUrl,
        hasApiKey: Boolean(hrmsConfig.apiKey),
        apiKeyMasked: hrmsConfig.apiKey ? MASKED_SECRET : "",
        hasWebhookSecret: Boolean(hrmsConfig.webhookSecret),
        webhookSecretMasked: hrmsConfig.webhookSecret ? MASKED_SECRET : "",
        autoSyncEnabled: hrmsConfig.autoSyncEnabled,
        isConfigured: hrmsConfig.isConfigured,
        webhookUrl: `${appUrl}/api/integrations/hrms/webhook`,
        exportApiUrl: `${appUrl}/api/integrations/hrms/export`,
      },
      general: {
        institutionName,
      },
      smtp: {
        host: smtpConfig.host,
        port: String(smtpConfig.port),
        user: smtpConfig.user,
        hasPass: Boolean(smtpConfig.pass),
        passMasked: smtpConfig.pass ? MASKED_SECRET : "",
        from: smtpConfig.from,
        isConfigured: smtpConfig.isConfigured,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat pengaturan sistem.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang berhak mengubah pengaturan sistem." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const settingsToSave: Array<{
      key: string;
      value: string;
      group?: string;
      isSecret?: boolean;
    }> = [];

    // 1. Google OAuth Settings
    if (typeof body.googleClientId === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.GOOGLE_CLIENT_ID,
        value: body.googleClientId.trim(),
        group: "OAUTH",
      });
    }

    // Hanya update secret jika diisi nilai baru (bukan placeholder masked)
    if (
      typeof body.googleClientSecret === "string" &&
      body.googleClientSecret.trim() !== "" &&
      body.googleClientSecret !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.GOOGLE_CLIENT_SECRET,
        value: body.googleClientSecret.trim(),
        group: "OAUTH",
        isSecret: true,
      });
    }

    // 2. Google Drive Yayasan Settings (OAuth 2.0 & Service Account)
    if (body.gdriveAuthMode === "oauth" || body.gdriveAuthMode === "service_account") {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_AUTH_MODE,
        value: body.gdriveAuthMode,
        group: "GDRIVE",
      });
    }

    if (typeof body.gdriveOauthClientId === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_OAUTH_CLIENT_ID,
        value: body.gdriveOauthClientId.trim(),
        group: "GDRIVE",
      });
    }

    if (
      typeof body.gdriveOauthClientSecret === "string" &&
      body.gdriveOauthClientSecret.trim() !== "" &&
      body.gdriveOauthClientSecret !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_OAUTH_CLIENT_SECRET,
        value: body.gdriveOauthClientSecret.trim(),
        group: "GDRIVE",
        isSecret: true,
      });
    }

    if (
      typeof body.gdriveOauthRefreshToken === "string" &&
      body.gdriveOauthRefreshToken.trim() !== "" &&
      body.gdriveOauthRefreshToken !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_OAUTH_REFRESH_TOKEN,
        value: body.gdriveOauthRefreshToken.trim(),
        group: "GDRIVE",
        isSecret: true,
      });
    }

    if (typeof body.gdriveClientEmail === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_CLIENT_EMAIL,
        value: body.gdriveClientEmail.trim(),
        group: "GDRIVE",
      });
    }

    if (
      typeof body.gdrivePrivateKey === "string" &&
      body.gdrivePrivateKey.trim() !== "" &&
      body.gdrivePrivateKey !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_PRIVATE_KEY,
        value: body.gdrivePrivateKey.trim(),
        group: "GDRIVE",
        isSecret: true,
      });
    }

    if (typeof body.gdriveFolderId === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.GDRIVE_FOLDER_ID,
        value: body.gdriveFolderId.trim(),
        group: "GDRIVE",
      });
    }

    // 3. General Settings
    if (typeof body.institutionName === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.INSTITUTION_NAME,
        value: body.institutionName.trim(),
        group: "GENERAL",
      });
    }

    // 4. HRMS Integration Settings
    if (typeof body.hrmsApiUrl === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.HRMS_API_URL,
        value: body.hrmsApiUrl.trim().replace(/\/+$/, ""),
        group: "HRMS",
      });
    }

    if (
      typeof body.hrmsApiKey === "string" &&
      body.hrmsApiKey.trim() !== "" &&
      body.hrmsApiKey !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.HRMS_API_KEY,
        value: body.hrmsApiKey.trim(),
        group: "HRMS",
        isSecret: true,
      });
    }

    if (
      typeof body.hrmsWebhookSecret === "string" &&
      body.hrmsWebhookSecret.trim() !== "" &&
      body.hrmsWebhookSecret !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.HRMS_WEBHOOK_SECRET,
        value: body.hrmsWebhookSecret.trim(),
        group: "HRMS",
        isSecret: true,
      });
    }

    if (typeof body.hrmsAutoSyncEnabled === "boolean") {
      settingsToSave.push({
        key: SETTING_KEYS.HRMS_AUTO_SYNC_ENABLED,
        value: body.hrmsAutoSyncEnabled ? "true" : "false",
        group: "HRMS",
      });
    }

    // 5. SMTP Gmail Settings
    if (typeof body.smtpHost === "string" && body.smtpHost.trim()) {
      settingsToSave.push({
        key: SETTING_KEYS.SMTP_HOST,
        value: body.smtpHost.trim(),
        group: "SMTP",
      });
    }
    if (typeof body.smtpPort === "string" && body.smtpPort.trim()) {
      settingsToSave.push({
        key: SETTING_KEYS.SMTP_PORT,
        value: body.smtpPort.trim(),
        group: "SMTP",
      });
    }
    if (typeof body.smtpUser === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.SMTP_USER,
        value: body.smtpUser.trim(),
        group: "SMTP",
      });
    }
    if (
      typeof body.smtpPass === "string" &&
      body.smtpPass.trim() !== "" &&
      body.smtpPass !== MASKED_SECRET
    ) {
      settingsToSave.push({
        key: SETTING_KEYS.SMTP_PASS,
        value: body.smtpPass.trim(),
        group: "SMTP",
        isSecret: true,
      });
    }
    if (typeof body.smtpFrom === "string") {
      settingsToSave.push({
        key: SETTING_KEYS.SMTP_FROM,
        value: body.smtpFrom.trim(),
        group: "SMTP",
      });
    }

    await saveSettings(settingsToSave);

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_SETTINGS",
        entityType: "SYSTEM_SETTING",
        details: `Superadmin memperbarui konfigurasi sistem (${settingsToSave.map((s) => s.key).join(", ")})`,
      },
    });

    return NextResponse.json({
      message: "Pengaturan sistem berhasil disimpan.",
      success: true,
    });
  } catch (error: any) {
    console.error("Error simpan pengaturan:", error);
    return NextResponse.json(
      { message: "Gagal menyimpan pengaturan sistem.", error: error.message },
      { status: 500 }
    );
  }
}
