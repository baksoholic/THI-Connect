"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  Activity,
  Search,
  FileSpreadsheet,
  FileText,
  Edit3,
  History,
  Upload,
  CheckCircle,
  Send,
  RotateCcw,
  ShieldCheck,
  X,
  ExternalLink,
} from "lucide-react";
import { exportToExcel, exportToPdf } from "@/lib/kpiExport";
import { getStatusBadgeClasses, getStatusLabel, getQuarterLabel } from "@/lib/kpiEngine";
import { SessionUser } from "@/types";

export default function KpiMonitoringPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [indicators, setIndicators] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Sorting
  const [periodId, setPeriodId] = useState("");
  const [quarter, setQuarter] = useState(1);
  const [bidangFilter, setBidangFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [perspectiveFilter, setPerspectiveFilter] = useState("");
  const [perspectives, setPerspectives] = useState<any[]>([]);
  const [sortBy, setSortBy] = useState<"code_asc" | "achievement_asc" | "achievement_desc">("code_asc");
  const [search, setSearch] = useState("");

  // Modal Input Realisasi
  const [editingInd, setEditingInd] = useState<any | null>(null);
  const [realizationVal, setRealizationVal] = useState("");
  const [achievementNote, setAchievementNote] = useState("");
  const [obstacleNote, setObstacleNote] = useState("");
  const [followUpPlan, setFollowUpPlan] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitForReview, setSubmitForReview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Modal History
  const [historyModalInd, setHistoryModalInd] = useState<any | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/kpi/periods").then((r) => r.json()),
      fetch("/api/kpi/organization").then((r) => r.json()),
    ])
      .then(([pRes, oRes]) => {
        const pList = pRes.data || [];
        setPeriods(pList);
        const active = pList.find((p: any) => p.isActive) || pList[0];
        if (active) setPeriodId(active.id);
        setUnits(oRes.units || []);
        setPerspectives(oRes.perspectives || []);
      })
      .catch(console.error);
  }, []);

  const fetchIndicators = useCallback(async () => {
    if (!periodId) return;
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ periodId });
      if (bidangFilter) params.set("bidangId", bidangFilter);
      if (unitFilter) params.set("unitId", unitFilter);
      if (perspectiveFilter) params.set("perspectiveId", perspectiveFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/kpi/indicators?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setIndicators(json.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [periodId, bidangFilter, unitFilter, perspectiveFilter, search]);

  useEffect(() => {
    fetchIndicators();
  }, [fetchIndicators]);

  if (!user) return null;

  const isYayasan = user.role === "YAYASAN";
  const isSuperadmin = user.role === "SUPERADMIN";
  const isReviewer = user.role === "REVIEWER";

  const bidangOptions = units.filter((u) => u.category === "BIDANG" || u.category === "SATGAS");
  const unitOptions = units.filter((u) => u.category === "UNIT");

  const sortedIndicators = indicators.toSorted((a, b) => {
    if (sortBy === "code_asc") return String(a.code).localeCompare(String(b.code));
    const ra = a.realizations?.find((item: any) => item.quarter === quarter);
    const rb = b.realizations?.find((item: any) => item.quarter === quarter);
    const pctA = ra && ra.realizationValue !== null && ra.realizationValue !== undefined ? ra.achievementPct : -1;
    const pctB = rb && rb.realizationValue !== null && rb.realizationValue !== undefined ? rb.achievementPct : -1;
    return sortBy === "achievement_asc" ? pctA - pctB : pctB - pctA;
  });

  const openEditModal = (ind: any) => {
    const r = ind.realizations?.find((item: any) => item.quarter === quarter);
    setEditingInd(ind);
    setRealizationVal(
      r?.realizationValue !== null && r?.realizationValue !== undefined
        ? String(r.realizationValue)
        : ""
    );
    setAchievementNote(r?.achievementNote || "");
    setObstacleNote(r?.obstacleNote || "");
    setFollowUpPlan(r?.followUpPlan || "");
    setEvidenceFile(null);
    setSubmitForReview(false);
  };

  const handleSaveRealization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInd) return;
    setIsSaving(true);

    try {
      const formData = new FormData();
      formData.append("indicatorId", editingInd.id);
      formData.append("periodId", periodId);
      formData.append("quarter", String(quarter));
      formData.append("realizationValue", realizationVal);
      formData.append("achievementNote", achievementNote);
      formData.append("obstacleNote", obstacleNote);
      formData.append("followUpPlan", followUpPlan);
      formData.append("submitForReview", String(submitForReview));
      if (evidenceFile) formData.append("evidenceFile", evidenceFile);

      const res = await fetch("/api/kpi/realizations", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Gagal menyimpan realisasi.");
      } else {
        toast.success(json.message || "Realisasi KPI berhasil disimpan.");
        setEditingInd(null);
        fetchIndicators();
      }
    } catch (err) {
      console.error(err);
      toast.error("Terjadi kesalahan saat menyimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleWorkflowAction = async (realizationId: string, action: string) => {
    let reviewNote = "";
    if (action === "REVISE" || action === "REVIEW" || action === "REOPEN") {
      const input = prompt(`Catatan untuk aksi ${action} (opsional):`);
      if (input === null) return;
      reviewNote = input;
    }

    try {
      const res = await fetch("/api/kpi/realizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ realizationId, action, reviewNote }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Gagal memproses aksi.");
      } else {
        toast.success(json.message || "Aksi workflow berhasil diproses.");
        fetchIndicators();
      }
    } catch (e) {
      console.error(e);
      toast.error("Terjadi kesalahan saat memproses aksi.");
    }
  };

  const buildExportRows = () => {
    return sortedIndicators.map((ind, idx) => {
      const r = ind.realizations?.find((item: any) => item.quarter === quarter);
      const targetMap: Record<number, number> = {
        1: ind.q1Target || ind.annualTarget,
        2: ind.q2Target || ind.annualTarget,
        3: ind.q3Target || ind.annualTarget,
        4: ind.q4Target || ind.annualTarget,
      };
      const targetVal = r?.targetValue ?? targetMap[quarter] ?? ind.annualTarget;
      return {
        no: idx + 1,
        code: ind.code,
        name: ind.name,
        unit: ind.unit?.name || ind.bidang?.name || "Yayasan",
        target: `${targetVal} ${ind.measurementUnit}`,
        realization:
          r?.realizationValue !== null && r?.realizationValue !== undefined
            ? `${r.realizationValue} ${ind.measurementUnit}`
            : "-",
        pct: r ? `${r.achievementPct}%` : "0%",
        weight: `${ind.weight}%`,
        score: r ? r.weightedScore : 0,
        status: getStatusLabel(r?.statusColor || "GRAY"),
        workflow: r?.workflowStatus || "DRAFT",
        pic: ind.pic?.name || "-",
      };
    });
  };

  const handleExportExcel = () => {
    const rows = buildExportRows();
    exportToExcel(
      `Monitoring_KPI_Q${quarter}.xlsx`,
      `Monitoring Q${quarter}`,
      [
        { header: "No", key: "no" },
        { header: "Kode KPI", key: "code" },
        { header: "Indikator KPI", key: "name" },
        { header: "Unit/Bidang", key: "unit" },
        { header: "Target", key: "target" },
        { header: "Realisasi", key: "realization" },
        { header: "Pencapaian", key: "pct" },
        { header: "Bobot", key: "weight" },
        { header: "Skor", key: "score" },
        { header: "Status", key: "status" },
        { header: "Workflow", key: "workflow" },
        { header: "PIC", key: "pic" },
      ],
      rows
    );
  };

  const handleExportPdf = () => {
    const activeP = periods.find((p) => p.id === periodId);
    exportToPdf({
      filename: `Monitoring_KPI_Q${quarter}.pdf`,
      title: "LAPORAN MONITORING PENCAPAIAN KPI",
      subtitle: getQuarterLabel(quarter, activeP?.name || "2026/2027"),
      columns: [
        { header: "No", key: "no" },
        { header: "Kode", key: "code" },
        { header: "Indikator KPI", key: "name" },
        { header: "Unit/Bidang", key: "unit" },
        { header: "Target", key: "target" },
        { header: "Realisasi", key: "realization" },
        { header: "%", key: "pct" },
        { header: "Bobot", key: "weight" },
        { header: "Skor", key: "score" },
        { header: "Status", key: "status" },
        { header: "PIC", key: "pic" },
      ],
      rows: buildExportRows(),
    });
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#005929]" />
            Monitoring KPI & Realisasi Triwulanan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Input realisasi, unggah dokumen bukti, pantau skor berbobot, dan proses verifikasi berjenjang.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-2 bg-white border border-gray-200 hover:border-[#005929] text-gray-700 hover:text-[#005929] text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#00834A]" />
            Export Excel
          </button>
          <button
            onClick={handleExportPdf}
            className="px-3.5 py-2 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <FileText className="w-4 h-4 text-[#C6A15B]" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2.5 items-center">
          <select
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                TP {p.name}
              </option>
            ))}
          </select>

          <select
            value={quarter}
            onChange={(e) => setQuarter(Number(e.target.value))}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value={1}>Triwulan 1 (Jul–Sep)</option>
            <option value={2}>Triwulan 2 (Okt–Des)</option>
            <option value={3}>Triwulan 3 (Jan–Mar)</option>
            <option value={4}>Triwulan 4 (Apr–Jun)</option>
          </select>

          <select
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value="">Semua Bidang</option>
            {bidangOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value="">Semua Unit</option>
            {unitOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={perspectiveFilter}
            onChange={(e) => setPerspectiveFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value="">Semua Perspektif</option>
            {perspectives.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "code_asc" | "achievement_asc" | "achievement_desc")}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-medium outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value="code_asc">Urut: Kode KPI</option>
            <option value="achievement_asc">Capaian Terendah → Tertinggi</option>
            <option value="achievement_desc">Capaian Tertinggi → Terendah</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari kode / indikator KPI..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929] outline-none"
          />
        </div>
      </div>

      {/* Monitoring Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-gray-500 font-bold border-b border-gray-200">
              <tr>
                <th className="px-3 py-3.5">No</th>
                <th className="px-3 py-3.5">Kode KPI</th>
                <th className="px-3 py-3.5">Indikator KPI</th>
                <th className="px-3 py-3.5">Target</th>
                <th className="px-3 py-3.5">Realisasi</th>
                <th className="px-3 py-3.5">Capaian</th>
                <th className="px-3 py-3.5">Bobot</th>
                <th className="px-3 py-3.5">Skor</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5">PIC</th>
                <th className="px-3 py-3.5 text-right">Aksi Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-gray-400">
                    Memuat data monitoring KPI...
                  </td>
                </tr>
              ) : sortedIndicators.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-gray-400">
                    Belum ada indikator KPI untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                sortedIndicators.map((ind, idx) => {
                  const r = ind.realizations?.find((item: any) => item.quarter === quarter);
                  const targetMap: Record<number, number> = {
                    1: ind.q1Target || ind.annualTarget,
                    2: ind.q2Target || ind.annualTarget,
                    3: ind.q3Target || ind.annualTarget,
                    4: ind.q4Target || ind.annualTarget,
                  };
                  const targetVal = r?.targetValue ?? targetMap[quarter] ?? ind.annualTarget;
                  const statusColor = r?.statusColor || "GRAY";
                  const wf = r?.workflowStatus || "DRAFT";
                  const isLocked = wf === "APPROVED" && !isSuperadmin;

                  return (
                    <tr key={ind.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-3 py-3.5 font-medium text-gray-500">{idx + 1}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-[11px] font-bold text-[#005929] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {ind.code}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 max-w-xs">
                        <p className="font-semibold text-gray-900 leading-snug">{ind.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-gray-400">
                          <span>{ind.unit?.name || ind.bidang?.name || "Yayasan"}</span>
                          <span>&bull;</span>
                          <span>{ind.perspective?.name}</span>
                          {r?.evidenceUrl && (
                            <a
                              href={r.evidenceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#00834A] hover:underline inline-flex items-center gap-0.5 font-semibold"
                            >
                              <ExternalLink className="w-3 h-3" /> Bukti
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap font-semibold text-gray-800">
                        {targetVal} {ind.measurementUnit}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap font-bold text-[#005929]">
                        {r?.realizationValue !== null && r?.realizationValue !== undefined
                          ? `${r.realizationValue} ${ind.measurementUnit}`
                          : "-"}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap font-bold">
                        {r ? `${r.achievementPct}%` : "0%"}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{ind.weight}%</td>
                      <td className="px-3 py-3.5 whitespace-nowrap font-black text-gray-900">
                        {r ? r.weightedScore : 0}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap space-y-1">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadgeClasses(
                            statusColor
                          )}`}
                        >
                          {getStatusLabel(statusColor)}
                        </span>
                        <span className="block text-[9px] font-mono font-bold text-gray-400">
                          [{wf}]
                        </span>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-[11px]">
                        {ind.pic?.name || "-"}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!isYayasan && !isLocked && (
                            <button
                              onClick={() => openEditModal(ind)}
                              className="px-2 py-1 text-[11px] font-semibold bg-[#005929] hover:bg-[#00834A] text-white rounded-lg inline-flex items-center gap-1"
                              title="Input / Edit Realisasi"
                            >
                              <Edit3 className="w-3 h-3" />
                              Input
                            </button>
                          )}

                          {r && (isSuperadmin || isReviewer) && wf === "SUBMITTED" && (
                            <>
                              <button
                                onClick={() => handleWorkflowAction(r.id, "REVIEW")}
                                className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg"
                                title="Verifikasi (Reviewed)"
                              >
                                <CheckCircle className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleWorkflowAction(r.id, "REVISE")}
                                className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg"
                                title="Kembalikan untuk Revisi"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {r && (isSuperadmin || isYayasan) && (wf === "REVIEWED" || wf === "SUBMITTED") && (
                            <button
                              onClick={() => handleWorkflowAction(r.id, "APPROVE")}
                              className="px-2 py-1 text-[10px] font-bold bg-[#C6A15B] hover:opacity-90 text-white rounded-lg inline-flex items-center gap-1"
                              title="Setujui Akhir (Approve)"
                            >
                              <ShieldCheck className="w-3 h-3" /> Approve
                            </button>
                          )}

                          {r && isSuperadmin && wf === "APPROVED" && (
                            <button
                              onClick={() => handleWorkflowAction(r.id, "REOPEN")}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Buka Kembali (Reopen)"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            onClick={() => setHistoryModalInd(ind)}
                            className="p-1.5 text-gray-500 hover:text-[#005929] hover:bg-gray-100 rounded-lg"
                            title="Riwayat Perubahan"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input / Edit Realisasi */}
      {editingInd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100">
            <div className="px-6 py-4 bg-[#005929] text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">
                  Input Realisasi KPI — Triwulan {quarter}
                </h2>
                <p className="text-[11px] text-emerald-100">
                  {editingInd.code}: {editingInd.name}
                </p>
              </div>
              <button onClick={() => setEditingInd(null)} className="p-1 hover:bg-white/10 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRealization} className="p-6 space-y-3.5 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Nilai Realisasi ({editingInd.measurementUnit})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={realizationVal}
                  onChange={(e) => setRealizationVal(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Catatan Capaian
                </label>
                <textarea
                  rows={2}
                  value={achievementNote}
                  onChange={(e) => setAchievementNote(e.target.value)}
                  placeholder="Ringkasan hasil capaian..."
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Catatan Kendala
                </label>
                <textarea
                  rows={2}
                  value={obstacleNote}
                  onChange={(e) => setObstacleNote(e.target.value)}
                  placeholder="Hambatan yang dihadapi (jika ada)..."
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Rencana Tindak Lanjut
                </label>
                <textarea
                  rows={2}
                  value={followUpPlan}
                  onChange={(e) => setFollowUpPlan(e.target.value)}
                  placeholder="Langkah perbaikan / tindak lanjut..."
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Upload Dokumen Bukti (PDF / Gambar / Dokumen)
                </label>
                <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-gray-300 hover:border-[#005929] cursor-pointer text-xs text-gray-600 bg-gray-50">
                  <Upload className="w-4 h-4 text-[#005929]" />
                  <span>{evidenceFile ? evidenceFile.name : "Pilih berkas bukti..."}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 pt-1">
                <input
                  type="checkbox"
                  checked={submitForReview}
                  onChange={(e) => setSubmitForReview(e.target.checked)}
                  className="rounded text-[#005929]"
                />
                Ajukan langsung untuk direview Tim Monitoring (Submitted)
              </label>

              <div className="pt-3 flex justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingInd(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#005929] hover:bg-[#00834A] rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSaving ? "Menyimpan..." : "Simpan Realisasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Riwayat Perubahan */}
      {historyModalInd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">
                Riwayat Perubahan — {historyModalInd.code} (Q{quarter})
              </h3>
              <button onClick={() => setHistoryModalInd(null)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 max-h-80 overflow-y-auto space-y-3">
              {(
                historyModalInd.realizations?.find((r: any) => r.quarter === quarter)
                  ?.histories || []
              ).length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">
                  Belum ada riwayat perubahan pada triwulan ini.
                </p>
              ) : (
                historyModalInd.realizations
                  .find((r: any) => r.quarter === quarter)
                  .histories.map((h: any) => (
                    <div key={h.id} className="p-3 rounded-xl bg-[#F5F7F6] border border-gray-200 text-xs">
                      <div className="flex justify-between font-semibold text-gray-900">
                        <span>{h.action}</span>
                        <span className="text-[10px] text-gray-400">
                          {new Date(h.createdAt).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <p className="text-gray-600 mt-1">
                        Oleh: {h.user?.name || "-"} &bull; Nilai: {h.previousValue ?? "-"} &rarr;{" "}
                        <strong>{h.newValue ?? "-"}</strong>
                      </p>
                      {h.note && <p className="text-[11px] text-gray-500 mt-0.5 italic">{h.note}</p>}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
