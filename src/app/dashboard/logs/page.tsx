"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  ScrollText,
  RefreshCw,
  Search,
  ShieldAlert,
  Activity,
  FolderSync,
  FileSpreadsheet,
} from "lucide-react";
import { exportToExcel } from "@/lib/kpiExport";
import { SessionUser } from "@/types";

interface AuditLogItem {
  id: string;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: { name: string };
  } | null;
}

interface HrmsLogItem {
  id: string;
  direction: string;
  eventType: string;
  status: string;
  recordsTotal: number;
  recordsSaved: number;
  message?: string | null;
  createdAt: string;
}

export default function SystemLogsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [activeTab, setActiveTab] = useState<"audit" | "hrms">("audit");
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [hrmsLogs, setHrmsLogs] = useState<HrmsLogItem[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [entityTypes, setEntityTypes] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [search, setSearch] = useState("");

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (actionFilter) params.set("action", actionFilter);
      if (entityFilter) params.set("entityType", entityFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/logs?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setAuditLogs(json.auditLogs || []);
        setHrmsLogs(json.hrmsLogs || []);
        setActions(json.actions || []);
        setEntityTypes(json.entityTypes || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [actionFilter, entityFilter, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  if (!user) return null;

  if (user.role !== "SUPERADMIN") {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="text-sm font-bold text-rose-900">Akses Ditolak</h2>
        <p className="text-xs text-rose-700">
          Halaman log aktivitas sistem hanya dapat diakses oleh Superadmin.
        </p>
      </div>
    );
  }

  const handleExportAudit = () => {
    exportToExcel(
      "Log_Aktivitas_THI_Connect.xlsx",
      "Audit Log",
      [
        { header: "Waktu", key: "time" },
        { header: "Pengguna", key: "user" },
        { header: "Email", key: "email" },
        { header: "Aksi", key: "action" },
        { header: "Entitas", key: "entityType" },
        { header: "Detail", key: "details" },
      ],
      auditLogs.map((l) => ({
        time: new Date(l.createdAt).toLocaleString("id-ID"),
        user: l.user?.name || "Sistem",
        email: l.user?.email || "-",
        action: l.action,
        entityType: l.entityType,
        details: l.details || "-",
      }))
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight flex items-center gap-2">
            <ScrollText className="w-6 h-6 text-[#005929]" />
            Log Aktivitas &amp; Audit Sistem
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Pantau riwayat aktivitas pengguna, persetujuan dokumen, perubahan pengaturan, serta sinkronisasi HRMS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportAudit}
            className="px-3.5 py-2 bg-white border border-[#E5E7EB] hover:border-[#005929] text-[#1F2937] text-xs font-semibold rounded-xl flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#087A50]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={fetchLogs}
            className="px-3.5 py-2 bg-[#005929] hover:bg-[#087A50] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
            activeTab === "audit"
              ? "bg-[#005929] text-white"
              : "bg-white text-[#6B7280] border border-[#E5E7EB] hover:bg-[#F5F7F6]"
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Log Aktivitas Sistem ({auditLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("hrms")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
            activeTab === "hrms"
              ? "bg-[#005929] text-white"
              : "bg-white text-[#6B7280] border border-[#E5E7EB] hover:bg-[#F5F7F6]"
          }`}
        >
          <FolderSync className="w-3.5 h-3.5" />
          Log Sinkronisasi HRMS ({hrmsLogs.length})
        </button>
      </div>

      {activeTab === "audit" ? (
        <>
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-wrap gap-2">
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6]"
              >
                <option value="">Semua Aksi</option>
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6]"
              >
                <option value="">Semua Entitas</option>
                {entityTypes.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari detail log, aksi, atau ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#6B7280] font-bold border-b border-[#E5E7EB]">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Aksi</th>
                    <th className="px-4 py-3">Entitas</th>
                    <th className="px-4 py-3">Detail Aktivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-[#6B7280]">
                        Memuat log aktivitas...
                      </td>
                    </tr>
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-[#6B7280]">
                        Belum ada catatan log aktivitas yang sesuai.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F5F7F6]/60 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-[11px] text-[#6B7280] tabular-nums">
                          {new Date(log.createdAt).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1F2937]">
                            {log.user?.name || "Sistem"}
                          </p>
                          <p className="text-[10px] text-[#6B7280]">
                            {log.user?.email || "-"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#005929] border border-[#005929]/20">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#6B7280]">
                          {log.entityType}
                        </td>
                        <td className="px-4 py-3 text-[#1F2937] max-w-md">
                          {log.details || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#6B7280] font-bold border-b border-[#E5E7EB]">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Arah &amp; Event</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rekord</th>
                  <th className="px-4 py-3">Pesan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {hrmsLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[#6B7280]">
                      Belum ada riwayat sinkronisasi HRMS.
                    </td>
                  </tr>
                ) : (
                  hrmsLogs.map((hl) => (
                    <tr key={hl.id} className="hover:bg-[#F5F7F6]/60 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-[11px] text-[#6B7280] tabular-nums">
                        {new Date(hl.createdAt).toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[#1F2937] block">
                          {hl.direction}
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280]">
                          {hl.eventType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            hl.status === "SUCCESS"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : hl.status === "PARTIAL"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {hl.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {hl.recordsSaved}/{hl.recordsTotal}
                      </td>
                      <td className="px-4 py-3 text-[#1F2937] max-w-md">
                        {hl.message || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
