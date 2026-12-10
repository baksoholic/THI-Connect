"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { ClipboardCheck, AlertTriangle, Save, CheckCircle2 } from "lucide-react";
import { getStatusBadgeClasses } from "@/lib/kpiEngine";
import { SessionUser } from "@/types";

export default function KpiEvaluationPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [indicators, setIndicators] = useState<any[]>([]);
  const [prevIndicators, setPrevIndicators] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  const [periodId, setPeriodId] = useState("");
  const [comparePeriodId, setComparePeriodId] = useState("");
  const [quarter, setQuarter] = useState(1);
  const [selectedUnitId, setSelectedUnitId] = useState("");

  // Evaluation form
  const [summaryAnalysis, setSummaryAnalysis] = useState("");
  const [obstacleAnalysis, setObstacleAnalysis] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/kpi/periods").then((r) => r.json()),
      fetch("/api/kpi/organization").then((r) => r.json()),
    ]).then(([pRes, oRes]) => {
      const pList = pRes.data || [];
      setPeriods(pList);
      const active = pList.find((p: any) => p.isActive) || pList[0];
      if (active) setPeriodId(active.id);
      if (pList.length > 1) setComparePeriodId(pList[1].id);
      const uList = oRes.units || [];
      setUnits(uList);
      if (uList[0]) setSelectedUnitId(uList[0].id);
    });
  }, []);

  const fetchData = useCallback(async () => {
    if (!periodId) return;
    const [indRes, evalRes] = await Promise.all([
      fetch(`/api/kpi/indicators?periodId=${periodId}`).then((r) => r.json()),
      fetch(`/api/kpi/evaluations?periodId=${periodId}&quarter=${quarter}`).then((r) => r.json()),
    ]);
    setIndicators(indRes.data || []);
    setEvaluations(evalRes.data || []);

    if (comparePeriodId) {
      const prevRes = await fetch(`/api/kpi/indicators?periodId=${comparePeriodId}`).then((r) =>
        r.json()
      );
      setPrevIndicators(prevRes.data || []);
    } else {
      setPrevIndicators([]);
    }
  }, [periodId, comparePeriodId, quarter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const targetUnit =
      user?.role === "KEPALA_UNIT" || user?.role === "KEPALA_BIDANG"
        ? user.unitId || selectedUnitId
        : selectedUnitId;
    const found = evaluations.find((e) => e.unitId === targetUnit);
    setSummaryAnalysis(found?.summaryAnalysis || "");
    setObstacleAnalysis(found?.obstacleAnalysis || "");
    setRecommendation(found?.recommendation || "");
  }, [evaluations, selectedUnitId, user]);

  if (!user) return null;

  const canEvaluate = ["SUPERADMIN", "KEPALA_BIDANG", "KEPALA_UNIT", "REVIEWER"].includes(
    user.role
  );

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch("/api/kpi/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: selectedUnitId,
          periodId,
          quarter,
          summaryAnalysis,
          obstacleAnalysis,
          recommendation,
        }),
      });
      const json = await res.json();
      if (!res.ok) alert(json.message);
      else {
        setSaveMsg("Evaluasi & rekomendasi berhasil disimpan.");
        fetchData();
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Indikator belum tercapai pada triwulan terpilih
  const unachieved = indicators.filter((ind) => {
    const r = ind.realizations?.find((x: any) => x.quarter === quarter);
    return !r || r.statusColor === "RED" || r.statusColor === "YELLOW" || r.statusColor === "GRAY";
  });

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#005929]" />
            Evaluasi Kinerja KPI
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Perbandingan antartriwulan, perbandingan tahun sebelumnya, analisis kesenjangan, & rekomendasi tindak lanjut.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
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

          <select
            value={quarter}
            onChange={(e) => setQuarter(Number(e.target.value))}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white"
          >
            <option value={1}>Triwulan 1</option>
            <option value={2}>Triwulan 2</option>
            <option value={3}>Triwulan 3</option>
            <option value={4}>Triwulan 4</option>
          </select>

          {periods.length > 1 && (
            <select
              value={comparePeriodId}
              onChange={(e) => setComparePeriodId(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white"
            >
              <option value="">Bandingkan TP Sebelumnya...</option>
              {periods
                .filter((p) => p.id !== periodId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    vs TP {p.name}
                  </option>
                ))}
            </select>
          )}
        </div>
      </div>

      {/* Perbandingan Antartriwulan */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-[#F5F7F6]">
          <h2 className="text-sm font-bold text-[#005929]">
            Matriks Perbandingan Antartriwulan (Q1 – Q4) & Tahun Sebelumnya
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Indikator</th>
                <th className="px-4 py-3">Q1</th>
                <th className="px-4 py-3">Q2</th>
                <th className="px-4 py-3">Q3</th>
                <th className="px-4 py-3">Q4</th>
                <th className="px-4 py-3">Skor Q{quarter}</th>
                {comparePeriodId && <th className="px-4 py-3">Tahun Lalu (Q{quarter})</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {indicators.map((ind) => {
                const qCell = (q: number) => {
                  const r = ind.realizations?.find((x: any) => x.quarter === q);
                  if (!r || r.realizationValue === null) return <span className="text-gray-300">-</span>;
                  return (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClasses(
                        r.statusColor
                      )}`}
                    >
                      {r.achievementPct}%
                    </span>
                  );
                };
                const curr = ind.realizations?.find((x: any) => x.quarter === quarter);
                const prevInd = prevIndicators.find((p) => p.code === ind.code);
                const prevReal = prevInd?.realizations?.find((x: any) => x.quarter === quarter);

                return (
                  <tr key={ind.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#005929]">{ind.code}</td>
                    <td className="px-4 py-3 font-medium text-gray-900 max-w-xs">{ind.name}</td>
                    <td className="px-4 py-3">{qCell(1)}</td>
                    <td className="px-4 py-3">{qCell(2)}</td>
                    <td className="px-4 py-3">{qCell(3)}</td>
                    <td className="px-4 py-3">{qCell(4)}</td>
                    <td className="px-4 py-3 font-bold text-gray-900">
                      {curr ? `${curr.weightedScore} / ${ind.weight}` : `0 / ${ind.weight}`}
                    </td>
                    {comparePeriodId && (
                      <td className="px-4 py-3 font-semibold text-gray-600">
                        {prevReal ? `${prevReal.achievementPct}%` : "-"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analisis Indikator Belum Tercapai & Form Evaluasi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-rose-800 flex items-center gap-2 border-b border-gray-100 pb-3">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Indikator Perlu Perhatian / Belum Tercapai (Q{quarter})
          </h3>
          {unachieved.length === 0 ? (
            <p className="text-xs text-emerald-700 font-semibold py-4">
              Alhamdulillah! Seluruh indikator pada triwulan ini telah mencapai target.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {unachieved.map((ind) => {
                const r = ind.realizations?.find((x: any) => x.quarter === quarter);
                return (
                  <div
                    key={ind.id}
                    className="p-3 rounded-xl bg-rose-50/40 border border-rose-100 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-gray-900">
                      <span>
                        {ind.code} — {ind.name}
                      </span>
                      <span className="text-rose-700">{r ? `${r.achievementPct}%` : "Belum Input"}</span>
                    </div>
                    {r?.obstacleNote && (
                      <p className="text-[11px] text-gray-600">Kendala: {r.obstacleNote}</p>
                    )}
                    {r?.followUpPlan && (
                      <p className="text-[11px] text-[#005929]">Rencana: {r.followUpPlan}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Form Evaluasi Pimpinan */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#005929] border-b border-gray-100 pb-3">
            Catatan Evaluasi & Rekomendasi (Kepala Bidang / Kepala Unit)
          </h3>

          {saveMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#005929]" />
              {saveMsg}
            </div>
          )}

          <form onSubmit={handleSaveEvaluation} className="space-y-3 text-xs">
            {(user.role === "SUPERADMIN" || user.role === "REVIEWER" || user.role === "YAYASAN") && (
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Unit / Bidang</label>
                <select
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Ringkasan Analisis Kinerja Triwulan {quarter}
              </label>
              <textarea
                rows={3}
                required
                disabled={!canEvaluate}
                value={summaryAnalysis}
                onChange={(e) => setSummaryAnalysis(e.target.value)}
                placeholder="Evaluasi menyeluruh capaian unit/bidang pada triwulan ini..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Analisis Hambatan Utama
              </label>
              <textarea
                rows={2}
                disabled={!canEvaluate}
                value={obstacleAnalysis}
                onChange={(e) => setObstacleAnalysis(e.target.value)}
                placeholder="Faktor penghambat pencapaian target..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Rekomendasi Tindak Lanjut
              </label>
              <textarea
                rows={2}
                disabled={!canEvaluate}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                placeholder="Langkah strategis untuk triwulan berikutnya..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
              />
            </div>

            {canEvaluate && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-[#005929] hover:bg-[#00834A] text-white font-bold rounded-xl inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? "Menyimpan..." : "Simpan Evaluasi"}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
