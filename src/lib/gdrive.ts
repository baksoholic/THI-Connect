import { google } from "googleapis";
import { Readable } from "stream";
import fs from "fs";
import path from "path";
import { getGdriveConfig } from "@/lib/settings";

export interface UploadResult {
  fileId: string;
  webViewLink: string;
  downloadLink: string;
  isCloudStorage: boolean;
  storageNote?: string;
}

export interface TestDriveParams {
  authMode?: "oauth" | "service_account";
  clientEmail?: string;
  privateKey?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthRefreshToken?: string;
  folderId?: string;
}

/**
 * Mendapatkan authenticated Google Drive client via Service Account
 */
export function getDriveClient(clientEmail: string, privateKey: string) {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, "\n"),
    },
    scopes: ["https://www.googleapis.com/auth/drive"],
  });

  return google.drive({ version: "v3", auth });
}

/**
 * Mendapatkan authenticated Google Drive client via OAuth 2.0 Refresh Token
 * (Otomatis me-refresh access token setiap kali request dijalankan)
 */
export function getDriveClientFromOAuth(
  clientId: string,
  clientSecret: string,
  refreshToken: string
) {
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: "v3", auth: oauth2Client });
}

/**
 * Menguji koneksi Google Drive (OAuth 2.0 Refresh Token atau Service Account) & izin tulis ke Folder Yayasan
 */
export async function testGoogleDriveConnection(params: TestDriveParams = {}) {
  try {
    const config = await getGdriveConfig();

    const authMode = params.authMode || config.authMode;
    const folderId = (params.folderId || config.folderId || "").trim();

    if (!folderId) {
      return {
        success: false,
        message: "ID Folder Google Drive Yayasan wajib diisi.",
      };
    }

    let drive;
    let accountIdentity = "";

    if (authMode === "oauth") {
      const oauthClientId = (params.oauthClientId || config.oauthClientId || "").trim();
      const oauthClientSecret = (params.oauthClientSecret || config.oauthClientSecret || "").trim();
      const oauthRefreshToken = (params.oauthRefreshToken || config.oauthRefreshToken || "").trim();

      if (!oauthClientId || !oauthClientSecret || !oauthRefreshToken) {
        return {
          success: false,
          message:
            "Kredensial OAuth 2.0 (Client ID, Client Secret, dan Refresh Token) belum lengkap.",
        };
      }

      drive = getDriveClientFromOAuth(oauthClientId, oauthClientSecret, oauthRefreshToken);
      const aboutRes = await drive.about.get({ fields: "user(emailAddress,displayName)" });
      accountIdentity =
        aboutRes.data.user?.emailAddress || aboutRes.data.user?.displayName || "Akun Google OAuth";
    } else {
      const clientEmail = (params.clientEmail || config.clientEmail || "").trim();
      const privateKey = (params.privateKey || config.privateKey || "")
        .trim()
        .replace(/\\n/g, "\n");

      if (!clientEmail || !privateKey) {
        return {
          success: false,
          message: "Kredensial Service Account (Email & Private Key) belum lengkap.",
        };
      }

      drive = getDriveClient(clientEmail, privateKey);
      accountIdentity = clientEmail;
    }

    // 1. Uji akses baca folder target
    const folderRes = await drive.files.get({
      fileId: folderId,
      fields: "id, name, mimeType, capabilities",
      supportsAllDrives: true,
    });

    const folderName = folderRes.data.name || "Unnamed Folder";

    // 2. Uji kemampuan upload (write test) & langsung hapus file uji
    try {
      const probeStream = new Readable();
      probeStream.push("thi-connect-probe");
      probeStream.push(null);

      const probeFile = await drive.files.create({
        requestBody: {
          name: `.thi_connect_probe_${Date.now()}.txt`,
          parents: [folderId],
        },
        media: {
          mimeType: "text/plain",
          body: probeStream,
        },
        fields: "id",
        supportsAllDrives: true,
      });

      if (probeFile.data.id) {
        await drive.files
          .delete({ fileId: probeFile.data.id, supportsAllDrives: true })
          .catch(() => {});
      }
    } catch (writeErr: any) {
      const msg = writeErr?.message || "";
      if (msg.includes("storageQuota") || msg.includes("do not have storage quota")) {
        return {
          success: false,
          message: `Folder "${folderName}" ditemukan, TETAPI Service Account Google tidak memiliki kuota penyimpanan di My Drive pribadi (@gmail.com). Gunakan mode "OAuth 2.0 (Refresh Token)" untuk memakai kuota akun Google Drive 2 TB Anda, atau gunakan Shared Drive (Drive Bersama) di Google Workspace.`,
        };
      }
      return {
        success: false,
        message: `Folder "${folderName}" dapat dibaca, tetapi gagal menulis file uji: ${msg}`,
      };
    }

    return {
      success: true,
      message: `Koneksi (${authMode === "oauth" ? "OAuth 2.0" : "Service Account"}) & izin upload berhasil! Terhubung ke folder "${folderName}" (${folderId}) sebagai ${accountIdentity}.`,
      folderName,
      accountEmail: accountIdentity,
    };
  } catch (error: any) {
    console.error("Uji koneksi Google Drive gagal:", error);
    let errorMessage = error.message || "Gagal menghubungi Google Drive API.";

    if (errorMessage.includes("invalid_grant")) {
      errorMessage =
        "Token atau Private Key tidak valid / kedaluwarsa (invalid_grant). Periksa kembali Refresh Token OAuth 2.0 atau format Private Key Service Account.";
    } else if (errorMessage.includes("invalid_client")) {
      errorMessage =
        "Google OAuth Client ID atau Client Secret tidak valid (invalid_client).";
    } else if (errorMessage.includes("File not found")) {
      errorMessage =
        "Folder ID tidak ditemukan atau akun Google / Service Account belum diberi akses 'Editor' pada folder tersebut.";
    }

    return {
      success: false,
      message: errorMessage,
    };
  }
}

/**
 * Upload dokumen ke Google Drive Yayasan (OAuth 2.0 Refresh Token atau Service Account).
 * Menyediakan fallback penyimpanan lokal otomatis jika kredensial belum diisi atau gagal.
 */
export async function uploadDocumentToStorage(
  fileBuffer: Buffer,
  mimeType: string,
  storedFilename: string
): Promise<UploadResult> {
  const config = await getGdriveConfig();

  if (config.isConfigured) {
    try {
      const drive =
        config.authMode === "oauth"
          ? getDriveClientFromOAuth(
              config.oauthClientId,
              config.oauthClientSecret,
              config.oauthRefreshToken
            )
          : getDriveClient(config.clientEmail, config.privateKey);

      const stream = new Readable();
      stream.push(fileBuffer);
      stream.push(null);

      const response = await drive.files.create({
        requestBody: {
          name: storedFilename,
          parents: [config.folderId],
        },
        media: {
          mimeType: mimeType,
          body: stream,
        },
        fields: "id, webViewLink, webContentLink",
        supportsAllDrives: true,
      });

      // Berikan izin view agar berkas dapat diakses melalui link jika diizinkan
      try {
        await drive.permissions.create({
          fileId: response.data.id!,
          requestBody: {
            role: "reader",
            type: "anyone",
          },
          supportsAllDrives: true,
        });
      } catch (permError) {
        console.warn("Gagal set public permission di Google Drive (opsional):", permError);
      }

      return {
        fileId: response.data.id || `gdrive-${Date.now()}`,
        webViewLink:
          response.data.webViewLink ||
          `https://drive.google.com/file/d/${response.data.id}/view`,
        downloadLink:
          response.data.webContentLink ||
          `https://drive.google.com/uc?id=${response.data.id}&export=download`,
        isCloudStorage: true,
      };
    } catch (gdriveError: any) {
      console.error(
        `Gagal mengunggah ke Google Drive API (mode: ${config.authMode}), beralih ke local storage:`,
        gdriveError?.message || gdriveError
      );
    }
  }

  // Fallback: Simpan ke folder public/uploads dan sajikan melalui /api/uploads/...
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const filePath = path.join(uploadDir, storedFilename);
  await fs.promises.writeFile(filePath, fileBuffer);

  const localFileId = `local-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  const relativeUrl = `/api/uploads/${encodeURIComponent(storedFilename)}`;

  return {
    fileId: localFileId,
    webViewLink: relativeUrl,
    downloadLink: relativeUrl,
    isCloudStorage: false,
    storageNote: config.isConfigured
      ? "Upload ke Google Drive gagal, file disimpan di penyimpanan lokal server."
      : "Google Drive belum dikonfigurasi, file disimpan di penyimpanan lokal server.",
  };
}

/**
 * Hapus berkas fisik dokumen dari Google Drive maupun penyimpanan lokal server.
 * Tidak melempar error jika berkas sudah tidak ditemukan agar penghapusan metadata DB tetap berjalan.
 */
export async function deleteDocumentFromStorage(
  gdriveFileId: string,
  storedFilename: string
): Promise<{ deletedFromCloud: boolean; deletedFromLocal: boolean; warning?: string }> {
  let deletedFromCloud = false;
  let deletedFromLocal = false;
  let warning: string | undefined;

  // 1. Hapus dari Google Drive jika bukan ID lokal
  if (gdriveFileId && !gdriveFileId.startsWith("local-")) {
    try {
      const config = await getGdriveConfig();
      if (config.isConfigured) {
        const drive =
          config.authMode === "oauth"
            ? getDriveClientFromOAuth(
                config.oauthClientId,
                config.oauthClientSecret,
                config.oauthRefreshToken
              )
            : getDriveClient(config.clientEmail, config.privateKey);

        await drive.files.delete({
          fileId: gdriveFileId,
          supportsAllDrives: true,
        });
        deletedFromCloud = true;
      } else {
        warning = "Konfigurasi Google Drive tidak aktif; berkas cloud dilewati.";
      }
    } catch (gdriveError: any) {
      const msg = gdriveError?.message || String(gdriveError);
      // Abaikan jika file memang sudah tidak ada (404), catat selain itu sebagai warning
      if (!msg.includes("File not found") && !msg.includes("404")) {
        console.warn("Gagal menghapus file dari Google Drive:", msg);
        warning = `File di Google Drive gagal dihapus: ${msg}`;
      }
    }
  }

  // 2. Hapus dari penyimpanan lokal jika ada (untuk file lokal atau sisa fallback)
  if (storedFilename) {
    try {
      const safeName = path.basename(storedFilename);
      const localPath = path.join(process.cwd(), "public", "uploads", safeName);
      if (fs.existsSync(localPath)) {
        await fs.promises.unlink(localPath);
        deletedFromLocal = true;
      }
    } catch (localError: any) {
      console.warn("Gagal menghapus file lokal:", localError?.message || localError);
      warning = warning || `File lokal gagal dihapus: ${localError?.message || localError}`;
    }
  }

  return { deletedFromCloud, deletedFromLocal, warning };
}
