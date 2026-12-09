import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SETTING_KEYS,
  getGdriveConfig,
  getHrmsConfig,
  getOAuthConfig,
  getSetting,
  saveSettings,
} from "@/lib/settings";
import { SessionUser } from "@/types";

const MASKED_SECRET = "••••••••••••••••";

export async function GET() {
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
    const [oauthConfig, gdriveConfig, hrmsConfig, institutionName] = await Promise.all([
      getOAuthConfig(),
      getGdriveConfig(),
      getHrmsConfig(),
      getSetting(SETTING_KEYS.INSTITUTION_NAME, "YPI Tunas Harapan Ilahi"),
    ]);

    const appUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const googleRedirectUri = `${appUrl}/api/auth/callback/google`;

    return NextResponse.json({
      googleOAuth: {
        clientId: oauthConfig.clientId,
        hasClientSecret: Boolean(oauthConfig.clientSecret),
        clientSecretMasked: oauthConfig.clientSecret ? MASKED_SECRET : "",
        redirectUri: googleRedirectUri,
      },
      googleDrive: {
        clientEmail: gdriveConfig.clientEmail,
        hasPrivateKey: Boolean(gdriveConfig.privateKey),
        privateKeyMasked: gdriveConfig.privateKey ? MASKED_SECRET : "",
        folderId: gdriveConfig.folderId,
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

    // 2. Google Drive Yayasan Settings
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
