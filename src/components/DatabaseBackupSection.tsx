"use client";

import React, { useState, useRef } from "react";
import {
  Database,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileJson,
} from "lucide-react";

interface BackupPreview {
  filename: string;
  exportedAt: string;
  exportedBy?: string;
  counts: Record<string, number>;
  rawPayload: any;
}

export default function DatabaseBackupSection() {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadBackup = async () => {
    setIsDownloading(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/database/backup");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Gagal mengunduh backup database.");
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `thi-connect-backup-${Date.now()}.json`;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatusMsg({
        type: "success",
        text: `Backup database berhasil diunduh (${filename}).`,
      });
    } catch (err: any) {
      setStatusMsg({
        type: "error",
        text: err.message || "Terjadi kesalahan saat backup database.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.metadata?.app !== "THI-Connect" || !parsed?.data) {
        throw new Error(
          "Format file tidak valid. Pilih file JSON hasil backup THI-Connect."
        );
      }

      setPreview({
        filename: file.name,
        exportedAt: parsed.metadata.exportedAt || "-",
        exportedBy: parsed.metadata.exportedBy?.email || "-",
        counts: parsed.metadata.counts || {
          users: parsed.data.users?.length || 0,
          units: parsed.data.units?.length || 0,
          documents: parsed.data.documents?.length || 0,
          kpiIndicators: parsed.data.kpiIndicators?.length || 0,
        },
        rawPayload: parsed,
      });
    } catch (err: any) {
      setPreview(null);
      setStatusMsg({
        type: "error",
        text: err.message || "Gagal membaca file backup JSON.",
      });
    }
  };

  const handleRestoreDatabase = async () => {
    if (!preview) return;
    const confirmed = confirm(
      `PERINGATAN: Restore akan mengganti SELURUH data database saat ini dengan isi backup "${preview.filename}". Lanjutkan?`
    );
    if (!confirmed) return;

    setIsRestoring(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/database/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preview.rawPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal melakukan restore database.");
      }

      setStatusMsg({
        type: "success",
        text: `${data.message} (${data.restoredCounts?.users || 0} pengguna, ${
          data.restoredCounts?.documents || 0
        } dokumen, ${data.restoredCounts?.kpiIndicators || 0} KPI dipulihkan).`,
      });
      setPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: any) {
      setStatusMsg({
        type: "error",
        text: err.message || "Terjadi kesalahan saat restore database.",
      });
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-50 text-[#005929]">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">
              7. Backup &amp; Restore Database (Superadmin)
            </h2>
            <p className="text-xs text-gray-500">
              Ekspor seluruh data sistem ke file JSON portabel dan pulihkan kembali kapan saja.
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
            statusMsg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* Card Backup */}
        <div className="p-5 rounded-2xl border border-gray-200 bg-gray-50/50 space-y-3">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <Download className="w-4 h-4 text-[#005929]" />
            Backup Database
          </h3>
          <p className="text-gray-600 leading-relaxed">
            Mengunduh seluruh tabel (Pengguna, Unit, Dokumen, Approval, KPI, Kalender
            Akademik, Pengaturan, dan Audit Log) dalam satu file JSON terstruktur.
          </p>
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={isDownloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#005929] hover:bg-[#087A50] text-white font-bold shadow-sm disabled:opacity-50 transition-all"
          >
            <Download className="w-4 h-4" />
            {isDownloading ? "Menyiapkan Backup..." : "Unduh Backup Database (.json)"}
          </button>
        </div>

        {/* Card Restore */}
        <div className="p-5 rounded-2xl border border-rose-200 bg-rose-50/30 space-y-3">
          <h3 className="font-bold text-rose-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-rose-600" />
            Restore Database
          </h3>
          <p className="text-gray-600 leading-relaxed">
            Pilih file backup <code className="font-mono">.json</code> untuk memulihkan
            database. Proses berjalan secara atomik (aman dari kegagalan di tengah jalan).
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="block w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-100 file:text-rose-800 hover:file:bg-rose-200 cursor-pointer"
          />
        </div>
      </div>

      {/* Preview Backup Sebelum Restore */}
      {preview && (
        <div className="p-5 rounded-2xl border border-amber-300 bg-amber-50/60 space-y-3 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <FileJson className="w-4 h-4 text-amber-700" />
              <span>Preview File Backup: {preview.filename}</span>
            </div>
            <span className="text-[11px] text-amber-800">
              Diekspor:{" "}
              {preview.exportedAt !== "-"
                ? new Date(preview.exportedAt).toLocaleString("id-ID")
                : "-"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <p className="text-[10px] text-gray-500">Pengguna</p>
              <p className="font-bold text-gray-900">{preview.counts.users ?? 0}</p>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <p className="text-[10px] text-gray-500">Unit / Bidang</p>
              <p className="font-bold text-gray-900">{preview.counts.units ?? 0}</p>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <p className="text-[10px] text-gray-500">Dokumen</p>
              <p className="font-bold text-gray-900">{preview.counts.documents ?? 0}</p>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <p className="text-[10px] text-gray-500">Indikator KPI</p>
              <p className="font-bold text-gray-900">
                {preview.counts.kpiIndicators ?? 0}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-amber-200">
            <p className="text-[11px] text-amber-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              Semua data saat ini akan diganti dengan isi file backup di atas.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                disabled={isRestoring}
                className="px-3.5 py-2 rounded-xl font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRestoreDatabase}
                disabled={isRestoring}
                className="px-4 py-2 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
              >
                {isRestoring ? "Memulihkan Database..." : "Restore Database Sekarang"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
