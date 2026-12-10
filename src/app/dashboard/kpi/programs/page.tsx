"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Briefcase, Plus, Trash2, Edit3, X, ExternalLink } from "lucide-react";
import { SessionUser } from "@/types";

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  NOT_STARTED: { label: "Belum Dimulai", cls: "bg-gray-100 text-gray-700 border-gray-200" },
  IN_PROGRESS: { label: "Sedang Berjalan", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  COMPLETED: { label: "Selesai", cls: "bg-emerald-50 text-[#005929] border-emerald-200" },
  DELAYED: { label: "Tertunda", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  NOT_EXECUTED: { label: "Tidak Terlaksana", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export default function WorkProgramsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [programs, setPrograms] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [indicators, setIndicators] = useState<any[]>([]);
  const [periodId, setPeriodId] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    objective: "",
    successIndicator: "",
    target: "",
    timeline: "",
    budget: "",
    status: "NOT_STARTED",
    realizationPct: "0",
    evidenceUrl: "",
    unitId: "",
    indicatorIds: [] as string[],
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/kpi/periods").then((r) => r.json()),
      fetch("/api/kpi/organization").then((r) => r.json()),
    ]).then(([pRes, oRes]) => {
      const pList = pRes.data || [];
      setPeriods(pList);
      const active = pList.find((p: any) => p.isActive) || pList[0];
      if (active) setPeriodId(active.id);
      setUnits(oRes.units || []);
    });
  }, []);

  const fetchAll = useCallback(async () => {
    if (!periodId) return;
    setIsLoading(true);
    try {
      const [progRes, indRes] = await Promise.all([
        fetch(`/api/kpi/programs?periodId=${periodId}`).then((r) => r.json()),
        fetch(`/api/kpi/indicators?periodId=${periodId}`).then((r) => r.json()),
      ]);
      setPrograms(progRes.data || []);
      setIndicators(indRes.data || []);
    } finally {
      setIsLoading(false);
    }
  }, [periodId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  if (!user) return null;
  const isYayasan = user.role === "YAYASAN";

  const openModal = (prog?: any) => {
    if (prog) {
      setEditId(prog.id);
      setForm({
        name: prog.name,
        objective: prog.objective,
        successIndicator: prog.successIndicator,
        target: prog.target,
        timeline: prog.timeline,
        budget: prog.budget ? String(prog.budget) : "",
        status: prog.status,
        realizationPct: String(prog.realizationPct || 0),
        evidenceUrl: prog.evidenceUrl || "",
        unitId: prog.unitId,
        indicatorIds: (prog.kpis || []).map((k: any) => k.indicatorId),
      });
    } else {
      setEditId(null);
      setForm({
        name: "",
        objective: "",
        successIndicator: "",
        target: "",
        timeline: "Juli 2026 - Juni 2027",
        budget: "",
        status: "NOT_STARTED",
        realizationPct: "0",
        evidenceUrl: "",
        unitId: user.unitId || units[0]?.id || "",
        indicatorIds: [],
      });
    }
    setShowModal(true);
  };

  const toggleKpi = (id: string) => {
    setForm((prev) => ({
      ...prev,
      indicatorIds: prev.indicatorIds.includes(id)
        ? prev.indicatorIds.filter((x) => x !== id)
        : [...prev.indicatorIds, id],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editId ? "PATCH" : "POST";
    const res = await fetch("/api/kpi/programs", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editId ? { ...form, id: editId } : { ...form, periodId }),
    });
    const json = await res.json();
    if (!res.ok) alert(json.message);
    else {
      setShowModal(false);
      fetchAll();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus program kerja "${name}"?`)) return;
    await fetch(`/api/kpi/programs?id=${id}`, { method: "DELETE" });
    fetchAll();
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-[#005929]" />
            Program Kerja & Keterkaitan KPI
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Kelola program kerja Bidang/Unit dan hubungkan langsung dengan indikator KPI strategis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                TP {p.name}
              </option>
            ))}
          </select>

          {!isYayasan && (
            <button
              onClick={() => openModal()}
              className="px-4 py-2 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Program Kerja
            </button>
          )}
        </div>
      </div>

      {/* Program Cards */}
      {isLoading ? (
        <div className="p-10 text-center text-xs text-gray-400 bg-white rounded-2xl border">
          Memuat program kerja...
        </div>
      ) : programs.length === 0 ? (
        <div className="p-10 text-center text-xs text-gray-400 bg-white rounded-2xl border">
          Belum ada program kerja untuk periode ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {programs.map((prog) => {
            const st = STATUS_LABELS[prog.status] || STATUS_LABELS.NOT_STARTED;
            return (
              <div
                key={prog.id}
                className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-[#005929] uppercase">
                        {prog.unit?.name} &bull; {prog.timeline}
                      </span>
                      <h3 className="text-sm font-bold text-gray-900 mt-0.5">{prog.name}</h3>
                    </div>
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600">{prog.objective}</p>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F5F7F6] p-2.5 rounded-xl">
                    <div>
                      <span className="text-gray-400 block">Target / Keberhasilan</span>
                      <span className="font-semibold text-gray-800">{prog.target}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Anggaran</span>
                      <span className="font-semibold text-gray-800">
                        {prog.budget ? `Rp ${Number(prog.budget).toLocaleString("id-ID")}` : "-"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-semibold mb-1">
                      <span className="text-gray-500">Realisasi Pelaksanaan</span>
                      <span className="text-[#005929]">{prog.realizationPct}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className="h-2 rounded-full bg-[#00834A]"
                        style={{ width: `${Math.min(prog.realizationPct, 100)}%` }}
                      />
                    </div>
                  </div>

                  {prog.kpis?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {prog.kpis.map((k: any) => (
                        <span
                          key={k.id}
                          className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-[#005929] border border-emerald-200"
                        >
                          {k.indicator?.code}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                  {prog.evidenceUrl ? (
                    <a
                      href={prog.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#00834A] font-semibold inline-flex items-center gap-1 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Bukti Kegiatan
                    </a>
                  ) : (
                    <span className="text-[11px] text-gray-400">PIC: {prog.pic?.name || "-"}</span>
                  )}

                  {!isYayasan && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openModal(prog)}
                        className="p-1.5 text-gray-500 hover:text-[#005929] hover:bg-emerald-50 rounded-lg"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(prog.id, prog.name)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Add/Edit Program */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden">
            <div className="px-6 py-4 bg-[#005929] text-white flex justify-between items-center">
              <h2 className="text-sm font-bold">
                {editId ? "Edit Program Kerja" : "Tambah Program Kerja Baru"}
              </h2>
              <button onClick={() => setShowModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Program Kerja *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Tujuan Program *</label>
                <textarea
                  required
                  rows={2}
                  value={form.objective}
                  onChange={(e) => setForm({ ...form, objective: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Unit / Bidang</label>
                  <select
                    value={form.unitId}
                    onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Timeline</label>
                  <input
                    value={form.timeline}
                    onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Target</label>
                  <input
                    value={form.target}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Anggaran (Rp)</label>
                  <input
                    type="number"
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Realisasi (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.realizationPct}
                    onChange={(e) => setForm({ ...form, realizationPct: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Status Pelaksanaan</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                  >
                    <option value="NOT_STARTED">Belum Dimulai</option>
                    <option value="IN_PROGRESS">Sedang Berjalan</option>
                    <option value="COMPLETED">Selesai</option>
                    <option value="DELAYED">Tertunda</option>
                    <option value="NOT_EXECUTED">Tidak Terlaksana</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Link Bukti Kegiatan</label>
                  <input
                    placeholder="https://drive.google.com/..."
                    value={form.evidenceUrl}
                    onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Hubungkan dengan Indikator KPI:
                </label>
                <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-xl p-2 space-y-1">
                  {indicators.map((ind) => (
                    <label key={ind.id} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-gray-50 rounded">
                      <input
                        type="checkbox"
                        checked={form.indicatorIds.includes(ind.id)}
                        onChange={() => toggleKpi(ind.id)}
                      />
                      <span className="font-mono font-bold text-[#005929]">{ind.code}</span>
                      <span className="truncate">{ind.name}</span>
                    </label>
                  ))}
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
                  Simpan Program
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
