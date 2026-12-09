"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  RefreshCw,
  Copy,
  Check,
  Key,
  Webhook,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Code2,
  ChevronDown,
  ChevronUp,
  Users,
  Building2,
} from "lucide-react";

interface SyncLog {
  id: string;
  direction: string;
  eventType: string;
  status: string;
  recordsTotal: number;
  recordsSaved: number;
  message: string | null;
  createdAt: string;
}

interface HrmsIntegrationSectionProps {
  hrmsApiUrl: string;
  setHrmsApiUrl: (val: string) => void;
  hrmsApiKey: string;
  setHrmsApiKey: (val: string) => void;
  hrmsWebhookSecret: string;
  setHrmsWebhookSecret: (val: string) => void;
  webhookUrl: string;
  exportApiUrl: string;
  isConfigured: boolean;
}

export default function HrmsIntegrationSection({
  hrmsApiUrl,
  setHrmsApiUrl,
  hrmsApiKey,
  setHrmsApiKey,
  hrmsWebhookSecret,
  setHrmsWebhookSecret,
  webhookUrl,
  exportApiUrl,
  isConfigured,
}: HrmsIntegrationSectionProps) {
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [stats, setStats] = useState({ hrmsUsersCount: 0, hrmsUnitsCount: 0 });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showSnippet, setShowSnippet] = useState(false);

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/integrations/hrms/sync");
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        setStats(data.stats || { hrmsUsersCount: 0, hrmsUnitsCount: 0 });
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const copyText = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const generateSecret = () => {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let secret = "thi_hrms_";
    for (let i = 0; i < 32; i++) {
      secret += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setHrmsWebhookSecret(secret);
    if (!hrmsApiKey || hrmsApiKey.includes("••••")) {
      setHrmsApiKey(secret);
    }
  };

  const handlePullSync = async () => {
    setIsSyncing(true);
    setSyncResult(null);

    try {
      const res = await fetch("/api/integrations/hrms/sync", {
        method: "POST",
      });
      const data = await res.json();
      setSyncResult({
        success: data.success,
        message: data.message,
      });
      fetchLogs();
    } catch (err: any) {
      setSyncResult({
        success: false,
        message: "Gagal menghubungi server saat menarik data HRMS.",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const mongooseSnippet = `// Contoh integrasi di backend HRMS (Node.js + MongoDB/Mongoose)
// Panggil fungsi ini saat ada perubahan Data Pegawai atau Unit Kerja:

async function syncToDocumentManagement(event, payload) {
  const DMS_WEBHOOK_URL = "${webhookUrl || "http://localhost:3000/api/integrations/hrms/webhook"}";
  const DMS_SECRET = "SECRET_KEY_YANG_DISIMPAN_DI_SETTING";

  const res = await fetch(DMS_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": DMS_SECRET,
    },
    body: JSON.stringify({
      event, // "unit.sync" | "user.sync" | "user.deactivated" | "batch.sync"
      data: payload,
    }),
  });
  return res.json();
}

// Contoh kirim batch Unit & User dari MongoDB:
// await fetch(DMS_WEBHOOK_URL, {
//   method: "POST",
//   headers: { "Content-Type": "application/json", "x-api-key": DMS_SECRET },
//   body: JSON.stringify({
//     units: [{ _id: "65f1...", code: "SD", name: "Unit SD Islam THI", category: "UNIT" }],
//     users: [{ _id: "65f2...", nip: "19900101", name: "Ahmad", email: "ahmad@thi.sch.id", role: "KEPALA_UNIT", unitCode: "SD", isActive: true }]
//   })
// });`;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-700">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">
              4. Integrasi Database HRMS (MongoDB via REST API & Webhook)
            </h2>
            <p className="text-xs text-gray-500">
              Sinkronisasi otomatis Data Pengguna (Pegawai) dan Data Unit Kerja antara HRMS & Sistem Persuratan.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Integrasi Aktif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Belum Dikonfigurasi
            </span>
          )}
        </div>
      </div>

      {/* Sync Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex items-center gap-3">
          <Users className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Pengguna Tersinkron dari HRMS</p>
            <p className="text-lg font-bold text-indigo-900">{stats.hrmsUsersCount} Akun</p>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex items-center gap-3">
          <Building2 className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Unit Kerja Tersinkron dari HRMS</p>
            <p className="text-lg font-bold text-indigo-900">{stats.hrmsUnitsCount} Unit</p>
          </div>
        </div>
      </div>

      {/* Endpoints Info */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
            <Webhook className="w-3.5 h-3.5 text-indigo-600" />
            Webhook Endpoint URL (Untuk Push Data Real-Time dari HRMS ke Aplikasi Ini):
          </label>
          <div className="flex items-center gap-2">
            <code className="text-xs font-mono bg-white px-3 py-2 rounded-xl border border-slate-300 flex-1 text-gray-800 break-all">
              {webhookUrl || "http://localhost:3000/api/integrations/hrms/webhook"}
            </code>
            <button
              type="button"
              onClick={() =>
                copyText(
                  webhookUrl || "http://localhost:3000/api/integrations/hrms/webhook",
                  "webhook"
                )
              }
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
            >
              {copiedField === "webhook" ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Salin
                </>
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Export API URL (Untuk HRMS Membaca Data Unit & User dari Aplikasi Ini):
          </label>
          <div className="flex items-center gap-2">
            <code className="text-xs font-mono bg-white px-3 py-2 rounded-xl border border-slate-300 flex-1 text-gray-800 break-all">
              {exportApiUrl || "http://localhost:3000/api/integrations/hrms/export"}
            </code>
            <button
              type="button"
              onClick={() =>
                copyText(
                  exportApiUrl || "http://localhost:3000/api/integrations/hrms/export",
                  "export"
                )
              }
              className="px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
            >
              {copiedField === "export" ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Salin
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Form Inputs */}
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            HRMS REST API Base URL (Opsional, untuk Pull Sync dari HRMS)
          </label>
          <input
            type="url"
            placeholder="contoh: http://localhost:4000 atau https://hrms.tunasharapanilahi.sch.id"
            value={hrmsApiUrl}
            onChange={(e) => setHrmsApiUrl(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
          />
          <span className="text-[11px] text-gray-400 mt-1 block">
            Sistem akan memanggil <code>GET /api/units</code> dan <code>GET /api/employees</code> pada URL tersebut saat sinkronisasi manual.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              HRMS Webhook Secret / Token
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Klik Generate atau masukkan token..."
                value={hrmsWebhookSecret}
                onChange={(e) => setHrmsWebhookSecret(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
              <button
                type="button"
                onClick={generateSecret}
                className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl flex items-center gap-1 shrink-0"
                title="Buat Token Acak Aman"
              >
                <Key className="w-3.5 h-3.5" /> Generate
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              HRMS API Key (Untuk Request ke REST API HRMS)
            </label>
            <input
              type="password"
              placeholder="••••••••••••••••"
              value={hrmsApiKey}
              onChange={(e) => setHrmsApiKey(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>
        </div>

        {/* Tombol Pull Sync */}
        <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={handlePullSync}
            disabled={isSyncing || !hrmsApiUrl}
            className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold rounded-xl border border-indigo-200 transition-colors flex items-center gap-2 self-start disabled:opacity-50"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                Menarik Data dari HRMS...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 text-indigo-600" />
                Tarik Data Unit & Pegawai dari HRMS
              </>
            )}
          </button>

          {syncResult && (
            <div
              className={`text-xs px-3.5 py-2 rounded-xl flex items-center gap-2 ${
                syncResult.success
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-rose-50 text-rose-800 border border-rose-200"
              }`}
            >
              {syncResult.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{syncResult.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Node.js / Mongoose Snippet */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSnippet(!showSnippet)}
          className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-800 flex items-center justify-between transition-colors"
        >
          <span className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-indigo-600" />
            Lihat Contoh Kode Integrasi untuk Backend HRMS (Node.js / MongoDB)
          </span>
          {showSnippet ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showSnippet && (
          <div className="p-4 bg-slate-900 text-slate-100 relative">
            <button
              type="button"
              onClick={() => copyText(mongooseSnippet, "snippet")}
              className="absolute top-3 right-3 px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-[11px] rounded-lg flex items-center gap-1"
            >
              {copiedField === "snippet" ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" /> Disalin
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" /> Salin Kode
                </>
              )}
            </button>
            <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed">
              <code>{mongooseSnippet}</code>
            </pre>
          </div>
        )}
      </div>

      {/* Sync Logs */}
      {logs.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-bold text-gray-700">Riwayat Sinkronisasi Terbaru</h3>
          <div className="border border-gray-100 rounded-xl overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-3 py-2">Waktu</th>
                  <th className="px-3 py-2">Arah</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Jumlah</th>
                  <th className="px-3 py-2">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.slice(0, 5).map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2 text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("id-ID", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-3 py-2 font-mono text-gray-700">{log.direction}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          log.status === "SUCCESS"
                            ? "bg-emerald-50 text-emerald-700"
                            : log.status === "PARTIAL"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {log.recordsSaved}/{log.recordsTotal}
                    </td>
                    <td className="px-3 py-2 text-gray-600 truncate max-w-xs" title={log.message || ""}>
                      {log.message || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
