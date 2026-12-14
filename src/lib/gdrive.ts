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
}

/**
 * Mendapatkan authenticated Google Drive client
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
 * Menguji koneksi Google Drive Service Account dan akses ke Folder Yayasan
 */
export async function testGoogleDriveConnection(
  customEmail?: string,
  customPrivateKey?: string,
  customFolderId?: string
) {
  try {
    const config = await getGdriveConfig();

    const clientEmail = customEmail || config.clientEmail;
    const privateKey = customPrivateKey || config.privateKey;
    const folderId = customFolderId || config.folderId;

    if (!clientEmail || !privateKey || !folderId) {
      return {
        success: false,
        message: "Kredensial Service Account atau ID Folder Google Drive belum lengkap.",
      };
    }

    const drive = getDriveClient(clientEmail, privateKey);

    // 1. Uji akses informasi folder
    const folderRes = await drive.files.get({
      fileId: folderId,
      fields: "id, name, mimeType, capabilities",
      supportsAllDrives: true,
    });

    const folderName = folderRes.data.name || "Unnamed Folder";

    // 2. Uji kemampuan upload (write test) ke folder tersebut agar terdeteksi jika Service Account tidak punya kuota My Drive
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
        await drive.files.delete({ fileId: probeFile.data.id, supportsAllDrives: true }).catch(() => {});
      }
    } catch (writeErr: any) {
      const msg = writeErr?.message || "";
      if (msg.includes("storageQuota") || msg.includes("do not have storage quota")) {
        return {
          success: false,
          message: `Folder "${folderName}" ditemukan, TETAPI Service Account Google tidak memiliki kuota penyimpanan di My Drive pribadi. Gunakan Shared Drive (Drive Bersama) di Google Workspace dan tambahkan Service Account sebagai Pengelola Konten, jika tidak file akan otomatis disimpan ke penyimpanan lokal server.`,
        };
      }
      return {
        success: false,
        message: `Folder "${folderName}" dapat dibaca, tetapi gagal menulis file uji: ${msg}`,
      };
    }

    return {
      success: true,
      message: `Koneksi & izin upload berhasil! Terhubung penuh ke folder "${folderName}" (${folderId}).`,
      folderName,
      accountEmail: clientEmail,
    };
  } catch (error: any) {
    console.error("Uji koneksi Google Drive gagal:", error);
    let errorMessage = error.message || "Gagal menghubungi Google Drive API.";

    if (errorMessage.includes("invalid_grant")) {
      errorMessage =
        "Kunci privat (Private Key) tidak valid atau formatnya rusak. Pastikan menyertakan -----BEGIN PRIVATE KEY----- dan -----END PRIVATE KEY-----.";
    } else if (errorMessage.includes("File not found")) {
      errorMessage =
        "Folder ID tidak ditemukan atau Service Account belum diberi akses 'Editor' pada folder tersebut di Google Drive.";
    }

    return {
      success: false,
      message: errorMessage,
    };
  }
}

/**
 * Upload dokumen ke Google Drive Yayasan via Service Account.
 * Menyediakan fallback penyimpanan lokal otomatis jika kredensial belum diisi.
 */
export async function uploadDocumentToStorage(
  fileBuffer: Buffer,
  mimeType: string,
  storedFilename: string
): Promise<UploadResult> {
  const config = await getGdriveConfig();

  // 1. Jika Service Account Google Drive terkonfigurasi, unggah ke Google Drive
  if (config.isConfigured) {
    try {
      const drive = getDriveClient(config.clientEmail, config.privateKey);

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
    } catch (gdriveError) {
      console.error(
        "Gagal mengunggah ke Google Drive API, beralih ke local storage:",
        gdriveError
      );
    }
  }

  // 2. Fallback: Simpan ke folder public/uploads untuk kemudahan pengujian lokal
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
  };
}
