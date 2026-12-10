"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Target,
  TrendingUp,
  Award,
  Layers,
  Filter,
} from "lucide-react";
import { getQuarterLabel } from "@/lib/kpiEngine";

interface DashboardData {
  activePeriod?: { id: string; name: string; label: string };
  periods: Array<{ id: string; name: string; label: string; isActive: boolean }>;
  summary: {
    totalKpis: number;
    totalBidang: number;
    totalUnits: number;
    avgAchievement: number;
    achievedCount: number;
    achievedPct: number;
    inProgressCount: number;
    notAchievedCount: number;
    noDataCount: number;
  };
  quarterlyTrends: Array<{ quarter: string; avgAchievement: number; submittedCount: number }>;
  bidangRankings: Array<{ id: string; code: string; name: string; kpiCount: number; avgAchievement: number }>;
  unitRankings: Array<{ id: string; code: string; name: string; kpiCount: number; avgAchievement: number }>;
  perspectiveStats: Array<{ id: string; code: string; name: string; kpiCount: number; avgAchievement: number }>;
}

export default function KpiExecutiveDashboardPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [periodId, setPeriodId] = useState("");
  const [quarter, setQuarter] = useState(1);
  const [bidangId, setBidangId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [categoryId, setCategoryId] = useState("");

  // Master dropdown options
  const [units, setUnits] = useState<Array<{ id: string; code: string; name: string; category: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    fetch("/api/kpi/organization")
      .then((r) => r.json())
      .then((res) => {
        setUnits(res.units || []);
        setCategories(res.categories || []);
      })
      .catch(console.error);
  }, []);

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (periodId) params.set("periodId", periodId);
      params.set("quarter", String(quarter));
      if (bidangId) params.set("bidangId", bidangId);
      if (unitId) params.set("unitId", unitId);
      if (categoryId) params.set("categoryId", categoryId);

      const res = await fetch(`/api/kpi/dashboard?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
        if (!periodId && json.activePeriod?.id) {
          setPeriodId(json.activePeriod.id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [periodId, quarter, bidangId, unitId, categoryId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (!session?.user) return null;

  const summary = data?.summary || {
    totalKpis: 0,
    totalBidang: 0,
    totalUnits: 0,
    avgAchievement: 0,
    achievedCount: 0,
    achievedPct: 0,
    inProgressCount: 0,
    notAchievedCount: 0,
    noDataCount: 0,
  };

  // Gauge calculation (semi-circle SVG arc)
  const gaugePct = Math.min(Math.max(summary.avgAchievement, 0), 100);
  const gaugeCircumference = Math.PI * 70; // r = 70
  const gaugeOffset = gaugeCircumference - (gaugePct / 100) * gaugeCircumference;

  // Donut calculation
  const totalStatus = Math.max(summary.totalKpis, 1);
  const greenDeg = (summary.achievedCount / totalStatus) * 360;
  const yellowDeg = (summary.inProgressCount / totalStatus) * 360;
  const redDeg = (summary.notAchievedCount / totalStatus) * 360;

  const bidangOptions = units.filter((u) => u.category === "BIDANG" || u.category === "SATGAS");
  const unitOptions = units.filter((u) => u.category === "UNIT");

  return (
    <div className="space-y-6 pb-10">
      {/* Executive Header */}
      <div className="bg-gradient-to-r from-[#005929] to-[#00834A] rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b-4 border-[#C6A15B]">
        <div>
          <div className="flex items-center gap-2 text-[#C6A15B] text-xs font-bold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            THI KPI Tracking System — Executive Dashboard
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Dashboard Kinerja Strategis YPI Tunas Harapan Ilahi
          </h1>
          <p className="text-xs text-emerald-100 mt-1">
            {data?.activePeriod?.label || "Tahun Pelajaran 2026/2027"} &bull;{" "}
            {getQuarterLabel(quarter, data?.activePeriod?.name || "2026/2027")}
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl px-4 py-3 text-right shrink-0">
          <span className="text-[10px] uppercase tracking-wider text-emerald-100 block">
            Rata-rata Capaian Yayasan
          </span>
          <span className="text-2xl font-black text-[#C6A15B]">
            {summary.avgAchievement}%
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#005929] mr-2">
          <Filter className="w-4 h-4" />
          Filter:
        </div>

        <select
          value={periodId}
          onChange={(e) => setPeriodId(e.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[#005929] outline-none"
        >
          {(data?.periods || []).map((p) => (
            <option key={p.id} value={p.id}>
              TP {p.name} {p.isActive ? "(Aktif)" : ""}
            </option>
          ))}
        </select>

        <select
          value={quarter}
          onChange={(e) => setQuarter(Number(e.target.value))}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[#005929] outline-none"
        >
          <option value={1}>Triwulan 1 (Jul–Sep)</option>
          <option value={2}>Triwulan 2 (Okt–Des)</option>
          <option value={3}>Triwulan 3 (Jan–Mar)</option>
          <option value={4}>Triwulan 4 (Apr–Jun)</option>
        </select>

        <select
          value={bidangId}
          onChange={(e) => setBidangId(e.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[#005929] outline-none"
        >
          <option value="">Semua Bidang</option>
          {bidangOptions.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={unitId}
          onChange={(e) => setUnitId(e.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[#005929] outline-none"
        >
          <option value="">Semua Unit Sekolah</option>
          {unitOptions.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[#005929] outline-none"
        >
          <option value="">Semua Kategori KPI</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Total KPI Aktif</span>
            <Target className="w-4 h-4 text-[#005929]" />
          </div>
          <p className="text-2xl font-black text-gray-900 mt-1">{summary.totalKpis}</p>
          <span className="text-[10px] text-gray-400">Indikator terpantau</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Bidang & Unit</span>
            <Building2 className="w-4 h-4 text-[#C6A15B]" />
          </div>
          <p className="text-2xl font-black text-gray-900 mt-1">
            {summary.totalBidang} / {summary.totalUnits}
          </p>
          <span className="text-[10px] text-gray-400">Bidang / Unit Sekolah</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/30 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#005929]">Target Tercapai</span>
            <CheckCircle2 className="w-4 h-4 text-[#005929]" />
          </div>
          <p className="text-2xl font-black text-[#005929] mt-1">
            {summary.achievedCount}{" "}
            <span className="text-xs font-semibold">({summary.achievedPct}%)</span>
          </p>
          <span className="text-[10px] text-emerald-700">Status Hijau (≥ 95%)</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-800">Dalam Proses</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-700 mt-1">{summary.inProgressCount}</p>
          <span className="text-[10px] text-amber-700">Status Kuning (75–94%)</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-rose-200 bg-rose-50/30 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-rose-800">Belum Tercapai</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-700 mt-1">
            {summary.notAchievedCount}
          </p>
          <span className="text-[10px] text-rose-700">
            Status Merah (&lt; 75%) &bull; {summary.noDataCount} Belum Input
          </span>
        </div>
      </div>

      {/* Row 2: Gauge Chart + Donut Chart + Quarterly Trend Line Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Gauge Chart */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col items-center justify-between">
          <div className="w-full text-left">
            <h3 className="text-sm font-bold text-gray-900">Indeks Pencapaian Yayasan</h3>
            <p className="text-[11px] text-gray-500">Gauge rata-rata capaian Q{quarter}</p>
          </div>
          <div className="relative flex flex-col items-center my-4">
            <svg width="180" height="105" viewBox="0 0 180 105">
              <path
                d="M 20 90 A 70 70 0 0 1 160 90"
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M 20 90 A 70 70 0 0 1 160 90"
                fill="none"
                stroke="#005929"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                strokeDashoffset={gaugeOffset}
              />
            </svg>
            <div className="text-center -mt-9">
              <span className="text-3xl font-black text-[#005929]">{summary.avgAchievement}%</span>
              <span className="block text-[10px] font-semibold text-gray-400">
                Skor Agregat Triwulan {quarter}
              </span>
            </div>
          </div>
          <div className="w-full flex justify-between text-[10px] text-gray-400 border-t border-gray-100 pt-2">
            <span>0% (Kritis)</span>
            <span>75% (Cukup)</span>
            <span>100% (Optimal)</span>
          </div>
        </div>

        {/* 2. Donut Chart */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Distribusi Status KPI</h3>
            <p className="text-[11px] text-gray-500">Proporsi status pencapaian indikator</p>
          </div>

          <div className="flex items-center justify-around my-4 gap-4">
            <div
              className="w-32 h-32 rounded-full flex items-center justify-center relative shadow-inner"
              style={{
                background:
                  summary.totalKpis === 0
                    ? "#E5E7EB"
                    : `conic-gradient(
                        #005929 0deg ${greenDeg}deg,
                        #F59E0B ${greenDeg}deg ${greenDeg + yellowDeg}deg,
                        #E11D48 ${greenDeg + yellowDeg}deg ${greenDeg + yellowDeg + redDeg}deg,
                        #9CA3AF ${greenDeg + yellowDeg + redDeg}deg 360deg
                      )`,
              }}
            >
              <div className="w-20 h-20 rounded-full bg-white flex flex-col items-center justify-center shadow-sm">
                <span className="text-lg font-black text-gray-900">{summary.totalKpis}</span>
                <span className="text-[9px] text-gray-400 uppercase">Total KPI</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-[#005929]" />
                <span className="text-gray-700">Tercapai ({summary.achievedCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-amber-500" />
                <span className="text-gray-700">Mendekati ({summary.inProgressCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-rose-600" />
                <span className="text-gray-700">Jauh ({summary.notAchievedCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-gray-400" />
                <span className="text-gray-700">Belum Input ({summary.noDataCount})</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Line / Trend Chart per Triwulan */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#00834A]" />
              Tren Pencapaian per Triwulan
            </h3>
            <p className="text-[11px] text-gray-500">Perkembangan capaian Q1 – Q4</p>
          </div>

          <div className="mt-4 space-y-3">
            {(data?.quarterlyTrends || []).map((t) => (
              <div key={t.quarter} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-gray-700">
                    {t.quarter}{" "}
                    <span className="text-[10px] font-normal text-gray-400">
                      ({t.submittedCount} terisi)
                    </span>
                  </span>
                  <span className="text-[#005929]">{t.avgAchievement}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-2.5 rounded-full bg-gradient-to-r from-[#005929] to-[#00834A] transition-all duration-500"
                    style={{ width: `${Math.min(t.avgAchievement, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: 8 Strategic Perspectives Alignment */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#005929]" />
              Kontribusi 8 Perspektif Strategis (Strategic Alignment)
            </h3>
            <p className="text-[11px] text-gray-500">
              Roadmap 2035 &rarr; STA &rarr; ETBSC &rarr; ATP Bidang &rarr; ATP Unit &rarr; KPI
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(data?.perspectiveStats || []).map((p) => (
            <div
              key={p.id}
              className="p-4 rounded-xl bg-[#F5F7F6] border border-gray-200/70 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#005929]">{p.name}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                  {p.kpiCount} KPI
                </span>
              </div>
              <div className="flex items-end justify-between">
                <span className="text-lg font-black text-gray-900">{p.avgAchievement}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-1.5">
                <div
                  className="h-1.5 rounded-full bg-[#00834A]"
                  style={{ width: `${Math.min(p.avgAchievement, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 4: Ranking Bidang & Ranking Unit Sekolah */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ranking Bidang */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
            <Award className="w-4 h-4 text-[#C6A15B]" />
            Ranking Pencapaian Bidang Yayasan
          </h3>
          {isLoading ? (
            <p className="text-xs text-gray-400">Memuat peringkat...</p>
          ) : (
            <div className="space-y-3">
              {(data?.bidangRankings || []).map((b, idx) => (
                <div key={b.id} className="space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-800">
                      #{idx + 1} {b.name}{" "}
                      <span className="text-[10px] font-normal text-gray-400">
                        ({b.kpiCount} KPI)
                      </span>
                    </span>
                    <span className="font-bold text-[#005929]">{b.avgAchievement}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="h-2 rounded-full bg-[#005929]"
                      style={{ width: `${Math.min(b.avgAchievement, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Ranking Unit Sekolah */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
            <Award className="w-4 h-4 text-[#00834A]" />
            Ranking Pencapaian Unit Sekolah
          </h3>
          {isLoading ? (
            <p className="text-xs text-gray-400">Memuat peringkat...</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(data?.unitRankings || []).map((u, idx) => (
                <div key={u.id} className="space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-800">
                      #{idx + 1} {u.name}{" "}
                      <span className="text-[10px] font-normal text-gray-400">
                        ({u.kpiCount} KPI)
                      </span>
                    </span>
                    <span className="font-bold text-[#00834A]">{u.avgAchievement}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="h-2 rounded-full bg-[#00834A]"
                      style={{ width: `${Math.min(u.avgAchievement, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
