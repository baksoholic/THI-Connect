"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Database,
  Plus,
  Copy,
  Upload,
  FileSpreadsheet,
  Trash2,
  Edit3,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { exportToExcel, parseExcelFile } from "@/lib/kpiExport";
import { SessionUser } from "@/types";

export default function KpiMasterDataPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [indicators, setIndicators] = useState<any[]>([]);
  const [totalWeight, setTotalWeight] = useState(0);
  const [periods, setPeriods] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [perspectives, setPerspectives] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [periodId, setPeriodId] = useState("");
  const [bidangFilter, setBidangFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [perspectiveFilter, setPerspectiveFilter] = useState("");
  const [sortBy, setSortBy] = useState<"code_asc" | "achievement_asc" | "achievement_desc">("code_asc");
  const [searchFilter, setSearchFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Modal Form
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    description: "",
    perspectiveId: "",
    categoryId: "",
    bidangId: "",
    unitId: "",
    picId: "",
    measurementUnit: "%",
    annualTarget: "100",
    q1Target: "25",
    q2Target: "50",
    q3Target: "75",
    q4Target: "100",
    weight: "10",
    indicatorType: "HIGHER_IS_BETTER",
    calculationMethod: "",
    dataSource: "",
    strategicLevel: "KPI",
  });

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
        setCategories(oRes.categories || []);
        setUsersList(oRes.users || []);
        if (oRes.perspectives?.[0]) {
          setForm((prev) => ({ ...prev, perspectiveId: oRes.perspectives[0].id }));
        }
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
      if (searchFilter) params.set("search", searchFilter);

      const res = await fetch(`/api/kpi/indicators?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setIndicators(json.data || []);
        setTotalWeight(json.totalWeight || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [periodId, bidangFilter, unitFilter, perspectiveFilter, searchFilter]);

  useEffect(() => {
    fetchIndicators();
  }, [fetchIndicators]);

  if (!user) return null;

  const isSuperadmin = user.role === "SUPERADMIN";

  const openCreateModal = () => {
    setEditId(null);
    setForm({
      code: "",
      name: "",
      description: "",
      perspectiveId: perspectives[0]?.id || "",
      categoryId: categories[0]?.id || "",
      bidangId: "",
      unitId: "",
      picId: "",
      measurementUnit: "%",
      annualTarget: "100",
      q1Target: "80",
      q2Target: "85",
      q3Target: "90",
      q4Target: "100",
      weight: "10",
      indicatorType: "HIGHER_IS_BETTER",
      calculationMethod: "",
      dataSource: "",
      strategicLevel: "KPI",
    });
    setShowModal(true);
  };

  const openEditModal = (ind: any) => {
    setEditId(ind.id);
    setForm({
      code: ind.code,
      name: ind.name,
      description: ind.description || "",
      perspectiveId: ind.perspectiveId,
      categoryId: ind.categoryId || "",
      bidangId: ind.bidangId || "",
      unitId: ind.unitId || "",
      picId: ind.picId || "",
      measurementUnit: ind.measurementUnit,
      annualTarget: String(ind.annualTarget),
      q1Target: String(ind.q1Target),
      q2Target: String(ind.q2Target),
      q3Target: String(ind.q3Target),
      q4Target: String(ind.q4Target),
      weight: String(ind.weight),
      indicatorType: ind.indicatorType,
      calculationMethod: ind.calculationMethod || "",
      dataSource: ind.dataSource || "",
      strategicLevel: ind.strategicLevel || "KPI",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editId ? "PATCH" : "POST";
    const payload = editId ? { ...form, id: editId } : { ...form, periodId };

    const res = await fetch("/api/kpi/indicators", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      alert(json.message || "Gagal menyimpan indikator KPI.");
    } else {
      setShowModal(false);
      fetchIndicators();
    }
  };

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`Hapus indikator KPI ${code}?`)) return;
    const res = await fetch(`/api/kpi/indicators?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) alert(json.message || "Gagal menghapus.");
    else fetchIndicators();
  };

  const handleDuplicate = async () => {
    const otherPeriods = periods.filter((p) => p.id !== periodId);
    if (otherPeriods.length === 0) {
      alert("Belum ada periode lain sebagai sumber duplikasi. Buat periode baru di menu Struktur & Periode.");
      return;
    }
    const source = otherPeriods[0];
    if (!confirm(`Duplikasi seluruh KPI aktif dari TP ${source.name} ke periode saat ini?`)) return;

    const res = await fetch("/api/kpi/indicators", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DUPLICATE_FROM_PERIOD",
        sourcePeriodId: source.id,
        targetPeriodId: periodId,
      }),
    });
    const json = await res.json();
    alert(json.message);
    fetchIndicators();
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !periodId) return;
    try {
      const items = await parseExcelFile(file);
      const res = await fetch("/api/kpi/indicators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "BULK_IMPORT", periodId, items }),
      });
      const json = await res.json();
      alert(json.message);
      fetchIndicators();
    } catch (err) {
      alert("Gagal membaca file Excel.");
    }
    e.target.value = "";
  };

  const handleExportMaster = () => {
    exportToExcel(
      "Master_Data_KPI_THI.xlsx",
      "Master KPI",
      [
        { header: "Kode KPI", key: "code" },
        { header: "Nama Indikator", key: "name" },
        { header: "Perspektif", key: "perspective" },
        { header: "Unit/Bidang", key: "unit" },
        { header: "Satuan", key: "measurementUnit" },
        { header: "Target Tahunan", key: "annualTarget" },
        { header: "Target Q1", key: "q1Target" },
        { header: "Target Q2", key: "q2Target" },
        { header: "Target Q3", key: "q3Target" },
        { header: "Target Q4", key: "q4Target" },
        { header: "Bobot", key: "weight" },
        { header: "Jenis", key: "indicatorType" },
      ],
      indicators.map((i) => ({
        code: i.code,
        name: i.name,
        perspective: i.perspective?.name,
        unit: i.unit?.code || i.bidang?.code || "YAYASAN",
        measurementUnit: i.measurementUnit,
        annualTarget: i.annualTarget,
        q1Target: i.q1Target,
        q2Target: i.q2Target,
        q3Target: i.q3Target,
        q4Target: i.q4Target,
        weight: i.weight,
        indicatorType: i.indicatorType,
      }))
    );
  };

  const bidangList = units.filter((u) => u.category === "BIDANG" || u.category === "SATGAS");
  const unitList = units.filter((u) => u.category === "UNIT" || u.category === "YAYASAN");

  const getLatestAchievement = (ind: any) => {
    const filled = (ind.realizations || []).filter(
      (r: any) => r.realizationValue !== null && r.realizationValue !== undefined
    );
    if (filled.length === 0) return -1;
    return filled[filled.length - 1].achievementPct ?? 0;
  };

  const sortedIndicators = [...indicators].sort((a, b) => {
    if (sortBy === "code_asc") return String(a.code).localeCompare(String(b.code));
    const pctA = getLatestAchievement(a);
    const pctB = getLatestAchievement(b);
    return sortBy === "achievement_asc" ? pctA - pctB : pctB - pctA;
  });

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Database className="w-6 h-6 text-[#005929]" />
            Master Data Indikator KPI
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Konfigurasi kode, target tahunan/triwulanan, bobot, rumus perhitungan, dan perspektif strategis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                TP {p.name}
              </option>
            ))}
          </select>

          <label className="px-3 py-2 bg-white border border-gray-200 hover:border-[#005929] text-gray-700 text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#005929]" />
            Import Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImportExcel} />
          </label>

          <button
            onClick={handleExportMaster}
            className="px-3 py-2 bg-white border border-gray-200 hover:border-[#005929] text-gray-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#00834A]" />
            Export
          </button>

          {isSuperadmin && (
            <button
              onClick={handleDuplicate}
              className="px-3 py-2 bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplikasi Periode
            </button>
          )}

          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah KPI
          </button>
        </div>
      </div>

      {/* Weight Validation Banner */}
      <div
        className={`p-4 rounded-2xl border flex items-center justify-between text-xs ${
          Math.abs(totalWeight - 100) < 0.01
            ? "bg-emerald-50 border-emerald-200 text-emerald-900"
            : "bg-amber-50 border-amber-200 text-amber-900"
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          {Math.abs(totalWeight - 100) < 0.01 ? (
            <CheckCircle2 className="w-4 h-4 text-[#005929]" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          )}
          <span>
            Total Bobot Indikator Aktif: <strong>{totalWeight}%</strong>{" "}
            {Math.abs(totalWeight - 100) < 0.01
              ? "(Valid — Total bobot tepat 100%)"
              : "(Perhatian: Total bobot idealnya berjumlah 100%)"}
          </span>
        </div>
        <span className="text-[11px] font-mono">{sortedIndicators.length} Indikator</span>
      </div>

      {/* Filter & Sort Bar Master KPI */}
      <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-2.5 items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
          >
            <option value="">Semua Bidang</option>
            {bidangList.map((b) => (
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
            {unitList.map((u) => (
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

        <input
          type="text"
          placeholder="Cari kode / nama indikator..."
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929] w-full sm:w-60"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-gray-500 font-bold border-b border-gray-200">
              <tr>
                <th className="px-4 py-3.5">Kode</th>
                <th className="px-4 py-3.5">Indikator & Perspektif</th>
                <th className="px-4 py-3.5">Bidang / Unit</th>
                <th className="px-4 py-3.5">Jenis Rumus</th>
                <th className="px-4 py-3.5">Target (Tahunan / Q1–Q4)</th>
                <th className="px-4 py-3.5">Bobot</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                    Memuat master data KPI...
                  </td>
                </tr>
              ) : (
                sortedIndicators.map((ind) => (
                  <tr key={ind.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3.5 font-mono font-bold text-[#005929] whitespace-nowrap">
                      {ind.code}
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      <p className="font-semibold text-gray-900">{ind.name}</p>
                      <span className="text-[10px] text-[#C6A15B] font-bold">
                        {ind.perspective?.name} &bull; {ind.strategicLevel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-medium text-gray-800">{ind.unit?.name || "-"}</p>
                      <span className="text-[10px] text-gray-400">{ind.bidang?.name || ""}</span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                        {ind.indicatorType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-gray-900">
                        {ind.annualTarget} {ind.measurementUnit}
                      </p>
                      <span className="text-[10px] text-gray-400">
                        Q1:{ind.q1Target} | Q2:{ind.q2Target} | Q3:{ind.q3Target} | Q4:{ind.q4Target}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#005929]">{ind.weight}%</td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(ind)}
                        className="p-1.5 text-gray-500 hover:text-[#005929] hover:bg-emerald-50 rounded-lg"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {isSuperadmin && (
                        <button
                          onClick={() => handleDelete(ind.id, ind.code)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Create/Edit KPI */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-gray-100">
            <div className="px-6 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {editId ? "Edit Indikator KPI" : "Tambah Indikator KPI Baru"}
              </h2>
              <button onClick={() => setShowModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-3.5 max-h-[82vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Kode KPI *</label>
                  <input
                    required
                    disabled={Boolean(editId)}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="KPI-EDU-03"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-gray-700 mb-1">Nama Indikator *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Perspektif Strategis *</label>
                  <select
                    value={form.perspectiveId}
                    onChange={(e) => setForm({ ...form, perspectiveId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    {perspectives.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Bidang Penanggung Jawab</label>
                  <select
                    value={form.bidangId}
                    onChange={(e) => setForm({ ...form, bidangId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="">-- Pilih Bidang --</option>
                    {bidangList.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Unit Sekolah Terkait</label>
                  <select
                    value={form.unitId}
                    onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="">-- Pilih Unit --</option>
                    {unitList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jenis Indikator</label>
                  <select
                    value={form.indicatorType}
                    onChange={(e) => setForm({ ...form, indicatorType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="HIGHER_IS_BETTER">Higher is Better</option>
                    <option value="LOWER_IS_BETTER">Lower is Better</option>
                    <option value="QUALITATIVE">Qualitative</option>
                    <option value="MILESTONE">Milestone</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Satuan</label>
                  <input
                    value={form.measurementUnit}
                    onChange={(e) => setForm({ ...form, measurementUnit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Bobot (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.weight}
                    onChange={(e) => setForm({ ...form, weight: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">PIC</label>
                  <select
                    value={form.picId}
                    onChange={(e) => setForm({ ...form, picId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="">-- Pilih PIC --</option>
                    {usersList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Tahunan</label>
                  <input
                    type="number"
                    step="any"
                    value={form.annualTarget}
                    onChange={(e) => setForm({ ...form, annualTarget: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Q1</label>
                  <input
                    type="number"
                    step="any"
                    value={form.q1Target}
                    onChange={(e) => setForm({ ...form, q1Target: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Q2</label>
                  <input
                    type="number"
                    step="any"
                    value={form.q2Target}
                    onChange={(e) => setForm({ ...form, q2Target: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Q3</label>
                  <input
                    type="number"
                    step="any"
                    value={form.q3Target}
                    onChange={(e) => setForm({ ...form, q3Target: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Q4</label>
                  <input
                    type="number"
                    step="any"
                    value={form.q4Target}
                    onChange={(e) => setForm({ ...form, q4Target: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-[#005929] hover:bg-[#00834A] rounded-xl"
                >
                  Simpan Indikator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
