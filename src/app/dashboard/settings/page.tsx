"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Settings,
  HardDrive,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Save,
  Check,
  Copy,
  ExternalLink,
  ShieldAlert,
  Loader2,
  RefreshCw,
  FolderSync,
  Mail,
} from "lucide-react";
import HrmsIntegrationSection from "@/components/HrmsIntegrationSection";
import ApprovalFlowSettingsSection from "@/components/ApprovalFlowSettingsSection";
import DatabaseBackupSection from "@/components/DatabaseBackupSection";
import { SessionUser } from "@/types";

export default function SettingsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  // Form states - Google Drive
  const [gdriveAuthMode, setGdriveAuthMode] = useState<"oauth" | "service_account">("oauth");
  const [gdriveOauthClientId, setGdriveOauthClientId] = useState("");
  const [gdriveOauthClientSecret, setGdriveOauthClientSecret] = useState("");
  const [gdriveOauthRefreshToken, setGdriveOauthRefreshToken] = useState("");
  const [gdriveClientEmail, setGdriveClientEmail] = useState("");
  const [gdrivePrivateKey, setGdrivePrivateKey] = useState("");
  const [gdriveFolderId, setGdriveFolderId] = useState("");
  const [isGdriveConfigured, setIsGdriveConfigured] = useState(false);

  // Form states - Google OAuth
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [redirectUri, setRedirectUri] = useState("");

  // Form states - General
  const [institutionName, setInstitutionName] = useState("");

  // Form states - HRMS Integration
  const [hrmsApiUrl, setHrmsApiUrl] = useState("");
  const [hrmsApiKey, setHrmsApiKey] = useState("");
  const [hrmsWebhookSecret, setHrmsWebhookSecret] = useState("");
  const [hrmsWebhookUrl, setHrmsWebhookUrl] = useState("");
  const [hrmsExportApiUrl, setHrmsExportApiUrl] = useState("");
  const [isHrmsConfigured, setIsHrmsConfigured] = useState(false);

  // Form states - SMTP Gmail
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("");
  const [isSmtpConfigured, setIsSmtpConfigured] = useState(false);
  const [smtpTestEmail, setSmtpTestEmail] = useState("");
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);

  // UI status
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");
  const [saveErrorMsg, setSaveErrorMsg] = useState("");

  // Test connection state
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);

  const [copied, setCopied] = useState(false);

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        setGoogleClientId(data.googleOAuth?.clientId || "");
        setGoogleClientSecret(data.googleOAuth?.clientSecretMasked || "");
        setRedirectUri(data.googleOAuth?.redirectUri || "");

        setGdriveAuthMode(data.googleDrive?.authMode === "service_account" ? "service_account" : "oauth");
        setGdriveOauthClientId(data.googleDrive?.oauthClientId || "");
        setGdriveOauthClientSecret(data.googleDrive?.oauthClientSecretMasked || "");
        setGdriveOauthRefreshToken(data.googleDrive?.oauthRefreshTokenMasked || "");
        setGdriveClientEmail(data.googleDrive?.clientEmail || "");
        setGdrivePrivateKey(data.googleDrive?.privateKeyMasked || "");
        setGdriveFolderId(data.googleDrive?.folderId || "");
        setIsGdriveConfigured(Boolean(data.googleDrive?.isConfigured));

        setInstitutionName(data.general?.institutionName || "YPI Tunas Harapan Ilahi");

        setHrmsApiUrl(data.hrms?.apiUrl || "");
        setHrmsApiKey(data.hrms?.apiKeyMasked || "");
        setHrmsWebhookSecret(data.hrms?.webhookSecretMasked || "");
        setHrmsWebhookUrl(data.hrms?.webhookUrl || "");
        setHrmsExportApiUrl(data.hrms?.exportApiUrl || "");
        setIsHrmsConfigured(Boolean(data.hrms?.isConfigured));

        setSmtpHost(data.smtp?.host || "smtp.gmail.com");
        setSmtpPort(data.smtp?.port || "587");
        setSmtpUser(data.smtp?.user || "");
        setSmtpPass(data.smtp?.passMasked || "");
        setSmtpFrom(data.smtp?.from || "");
        setIsSmtpConfigured(Boolean(data.smtp?.isConfigured));
      }
    } catch (err) {
      console.error("Gagal mengambil pengaturan:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  if (!user) return null;

  if (user.role !== "SUPERADMIN") {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-3xl text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-900">Akses Dibatasi</h2>
        <p className="text-xs text-rose-700">
          Halaman pengaturan sistem hanya dapat diakses oleh akun dengan peran Superadmin.
        </p>
      </div>
    );
  }

  const handleCopyRedirectUri = () => {
    navigator.clipboard.writeText(redirectUri);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestDrive = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/settings/test-gdrive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authMode: gdriveAuthMode,
          oauthClientId: gdriveOauthClientId,
          oauthClientSecret: gdriveOauthClientSecret,
          oauthRefreshToken: gdriveOauthRefreshToken,
          clientEmail: gdriveClientEmail,
          privateKey: gdrivePrivateKey,
          folderId: gdriveFolderId,
        }),
      });

      const data = await res.json();
      setTestResult(data);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: "Gagal melakukan pengetesan koneksi ke server.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccessMsg("");
    setSaveErrorMsg("");

    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleClientId,
          googleClientSecret,
          gdriveAuthMode,
          gdriveOauthClientId,
          gdriveOauthClientSecret,
          gdriveOauthRefreshToken,
          gdriveClientEmail,
          gdrivePrivateKey,
          gdriveFolderId,
          institutionName,
          hrmsApiUrl,
          hrmsApiKey,
          hrmsWebhookSecret,
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass,
          smtpFrom,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal menyimpan pengaturan.");

      setSaveSuccessMsg("Pengaturan sistem berhasil diperbarui!");
      fetchSettings();
    } catch (err: any) {
      setSaveErrorMsg(err.message || "Terjadi kesalahan.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-emerald-700" />
            Pengaturan Sistem & Integrasi Google
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Konfigurasi kredensial Google OAuth 2.0 dan Google Drive Yayasan untuk penyimpanan berkas otomatis.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving || isLoading}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-2xl shadow-md shadow-emerald-700/20 transition-all flex items-center gap-2 self-start sm:self-auto disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Simpan Perubahan
            </>
          )}
        </button>
      </div>

      {saveSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{saveSuccessMsg}</span>
        </div>
      )}

      {saveErrorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{saveErrorMsg}</span>
        </div>
      )}

      {/* SECTION 1: INTEGRASI GOOGLE DRIVE YAYASAN */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-sky-50 text-sky-700">
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                1. Integrasi Google Drive Yayasan (Penyimpanan Berkas)
              </h2>
              <p className="text-xs text-gray-500">
                Dokumen yang diunggah akan otomatis terarsip di Google Drive milik Yayasan.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isGdriveConfigured ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Google Drive Aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Mode Lokal (Fallback)
              </span>
            )}
          </div>
        </div>

        {/* Mode Autentikasi Google Drive */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Metode Autentikasi Google Drive
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setGdriveAuthMode("oauth");
                  setTestResult(null);
                }}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  gdriveAuthMode === "oauth"
                    ? "bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500"
                    : "bg-white border-gray-200 hover:border-gray-300"
                }`}
              >
                <p className="text-xs font-bold text-gray-900">
                  OAuth 2.0 Refresh Token (Direkomendasikan)
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Memakai kuota penyimpanan akun @gmail.com / Google One 2 TB secara langsung.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGdriveAuthMode("service_account");
                  setTestResult(null);
                }}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  gdriveAuthMode === "service_account"
                    ? "bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500"
                    : "bg-white border-gray-200 hover:border-gray-300"
                }`}
              >
                <p className="text-xs font-bold text-gray-900">
                  Service Account (JSON Key)
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Khusus untuk Shared Drive (Drive Bersama) pada Google Workspace.
                </p>
              </button>
            </div>
          </div>

          {gdriveAuthMode === "oauth" ? (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  OAuth 2.0 Client ID (Google Drive Storage)
                </label>
                <input
                  type="text"
                  placeholder="contoh: 1234567890-abcdef.apps.googleusercontent.com"
                  value={gdriveOauthClientId}
                  onChange={(e) => setGdriveOauthClientId(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  OAuth 2.0 Client Secret
                </label>
                <input
                  type="password"
                  placeholder="••••••••••••••••"
                  value={gdriveOauthClientSecret}
                  onChange={(e) => setGdriveOauthClientSecret(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  OAuth 2.0 Refresh Token
                </label>
                <input
                  type="password"
                  placeholder="1//04..."
                  value={gdriveOauthRefreshToken}
                  onChange={(e) => setGdriveOauthRefreshToken(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Dapatkan Refresh Token melalui Google OAuth 2.0 Playground (<code>https://developers.google.com/oauthplayground</code>) dengan scope <code>https://www.googleapis.com/auth/drive</code> menggunakan akun Gmail pemilik folder Yayasan. Biarkan simbol titik jika tidak ingin mengubah token tersimpan.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Google Cloud Service Account Email
                </label>
                <input
                  type="email"
                  placeholder="contoh: drive-service@proyek-yayasan.iam.gserviceaccount.com"
                  value={gdriveClientEmail}
                  onChange={(e) => setGdriveClientEmail(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Email service account yang dibuat pada Google Cloud Console.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Service Account Private Key (Kunci Privat JSON/PEM)
                </label>
                <textarea
                  rows={4}
                  placeholder="-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----"
                  value={gdrivePrivateKey}
                  onChange={(e) => setGdrivePrivateKey(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Salin nilai <code>private_key</code> dari file JSON Service Account yang Anda unduh.
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              ID Folder Google Drive Yayasan
            </label>
            <input
              type="text"
              placeholder="contoh: 1aBcDeFgHiJkLmNoPqRsTuVwXyZ"
              value={gdriveFolderId}
              onChange={(e) => setGdriveFolderId(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
            <span className="text-[11px] text-gray-400 mt-1 block">
              Buka Google Drive Yayasan &gt; Buka Folder Dokumen &gt; Ambil kode acak pada URL setelah <code>/folders/...</code>
            </span>
          </div>

          {/* Tombol Uji Koneksi */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={handleTestDrive}
              disabled={isTesting || !gdriveFolderId}
              className="px-4 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold rounded-xl border border-sky-200 transition-colors flex items-center gap-2 self-start disabled:opacity-50"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
                  Menguji Akses Folder...
                </>
              ) : (
                <>
                  <FolderSync className="w-4 h-4 text-sky-600" />
                  Uji Koneksi Google Drive
                </>
              )}
            </button>

            {testResult && (
              <div
                className={`text-xs px-3.5 py-2 rounded-xl flex items-center gap-2 ${
                  testResult.success
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-800 border border-rose-200"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Panduan Singkat Setup Folder Google Drive */}
        <div className="mt-4 p-4 rounded-2xl bg-gray-50 border border-gray-100 text-xs text-gray-600 space-y-1.5">
          <p className="font-semibold text-gray-800 flex items-center gap-1.5">
            <Check className="w-4 h-4 text-emerald-600" />
            Langkah Menghubungkan Google Drive Yayasan:
          </p>
          <ol className="list-decimal list-inside space-y-1 text-gray-500 pl-1 text-[11px]">
            <li>Buka akun Google Drive resmi milik Yayasan.</li>
            <li>Buat folder baru bernama misalnya: <code>Arsip Surat THI</code>.</li>
            <li>
              Klik kanan folder tersebut &gt; <strong>Bagikan (Share)</strong> &gt; Masukkan email <strong>Service Account</strong> di atas sebagai <strong>Editor</strong>.
            </li>
            <li>Salin ID Folder ke kolom formulir di atas dan klik <strong>Uji Koneksi Google Drive</strong>.</li>
          </ol>
        </div>
      </div>

      {/* SECTION 2: PENGATURAN GOOGLE OAUTH 2.0 */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
          <div className="p-2.5 rounded-2xl bg-rose-50 text-rose-700">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">
              2. Pengaturan Google OAuth 2.0 (Login Akun Google)
            </h2>
            <p className="text-xs text-gray-500">
              Memungkinkan para Kepala Unit & Yayasan login langsung dengan akun Google masing-masing.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Google Client ID
            </label>
            <input
              type="text"
              placeholder="contoh: 1234567890-abcdef.apps.googleusercontent.com"
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Google Client Secret
            </label>
            <input
              type="password"
              placeholder="••••••••••••••••"
              value={googleClientSecret}
              onChange={(e) => setGoogleClientSecret(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
            <span className="text-[11px] text-gray-400 mt-1 block">
              Kosongkan atau biarkan simbol titik jika tidak ingin mengubah kunci secret yang telah tersimpan.
            </span>
          </div>

          {/* Callback URL Card */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
            <label className="block text-xs font-bold text-amber-900">
              Authorized Redirect URI (Wajib didaftarkan di Google Cloud Console):
            </label>
            <div className="flex items-center gap-2">
              <code className="text-xs font-mono bg-white px-3 py-2 rounded-xl border border-amber-300 flex-1 text-gray-800 break-all">
                {redirectUri || "http://localhost:3000/api/auth/callback/google"}
              </code>
              <button
                type="button"
                onClick={handleCopyRedirectUri}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Salin URL
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Daftarkan URL di atas pada Google Cloud Console &gt; Credentials &gt; OAuth 2.0 Client IDs &gt; <strong>Authorized redirect URIs</strong> agar login Google berjalan lancar.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 3: INFORMASI UMUM INSTANSI */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-gray-900 pb-3 border-b border-gray-100">
          3. Identitas Lembaga / Yayasan
        </h2>
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Nama Resmi Yayasan
          </label>
          <input
            type="text"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* SECTION 4: INTEGRASI DATABASE HRMS (MONGODB) */}
      <HrmsIntegrationSection
        hrmsApiUrl={hrmsApiUrl}
        setHrmsApiUrl={setHrmsApiUrl}
        hrmsApiKey={hrmsApiKey}
        setHrmsApiKey={setHrmsApiKey}
        hrmsWebhookSecret={hrmsWebhookSecret}
        setHrmsWebhookSecret={setHrmsWebhookSecret}
        webhookUrl={hrmsWebhookUrl}
        exportApiUrl={hrmsExportApiUrl}
        isConfigured={isHrmsConfigured}
      />

      {/* SECTION 5: ALUR PERSETUJUAN BERJENJANG */}
      <ApprovalFlowSettingsSection />

      {/* SECTION 6: PENGATURAN EMAIL SMTP GMAIL */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-50 text-[#005929]">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                6. Pengaturan Email SMTP Gmail (Notifikasi Approval &amp; Lupa Kata Sandi)
              </h2>
              <p className="text-xs text-gray-500">
                Digunakan untuk mengirim tautan reset kata sandi dan notifikasi email saat ada pengajuan approval baru.
              </p>
            </div>
          </div>
          <span
            className={`text-[11px] font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
              isSmtpConfigured
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-700 border-amber-200"
            }`}
          >
            {isSmtpConfigured ? "SMTP Aktif" : "Belum Dikonfigurasi"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">SMTP Host</label>
            <input
              type="text"
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
              placeholder="smtp.gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1">SMTP Port</label>
            <input
              type="text"
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
              placeholder="587 (TLS) atau 465 (SSL)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Alamat Email Gmail Pengirim (SMTP User)
            </label>
            <input
              type="email"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              placeholder="ypitunasharapanilahi@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              App Password Gmail (16 Karakter)
            </label>
            <input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder="xxxx xxxx xxxx xxxx"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1">
              Nama &amp; Alamat Pengirim (From)
            </label>
            <input
              type="text"
              value={smtpFrom}
              onChange={(e) => setSmtpFrom(e.target.value)}
              placeholder='"THI Connect YPI THI" <ypitunasharapanilahi@gmail.com>'
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200"
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between text-xs">
          <input
            type="email"
            value={smtpTestEmail}
            onChange={(e) => setSmtpTestEmail(e.target.value)}
            placeholder={`Email tujuan tes (default: ${user.email})`}
            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-white"
          />
          <button
            type="button"
            disabled={isTestingSmtp}
            onClick={async () => {
              setIsTestingSmtp(true);
              setSmtpTestResult(null);
              try {
                const res = await fetch("/api/settings/test-smtp", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ testEmail: smtpTestEmail || user.email }),
                });
                const json = await res.json();
                setSmtpTestResult(json);
              } catch {
                setSmtpTestResult({ success: false, message: "Gagal menghubungi server." });
              } finally {
                setIsTestingSmtp(false);
              }
            }}
            className="px-4 py-2 rounded-xl font-bold bg-[#005929] hover:bg-[#087A50] text-white shrink-0 disabled:opacity-50"
          >
            {isTestingSmtp ? "Mengirim Tes..." : "Kirim Email Uji Coba"}
          </button>
        </div>

        {smtpTestResult && (
          <div
            className={`p-3 rounded-xl border text-xs ${
              smtpTestResult.success
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {smtpTestResult.message}
          </div>
        )}
      </div>

      {/* SECTION 7: BACKUP & RESTORE DATABASE */}
      <DatabaseBackupSection />

      {/* Bottom Save Bar */}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={isSaving || isLoading}
          className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-2xl shadow-lg shadow-emerald-700/25 transition-all flex items-center gap-2 disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Menyimpan Pengaturan...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Simpan Seluruh Pengaturan
            </>
          )}
        </button>
      </div>
    </div>
  );
}
