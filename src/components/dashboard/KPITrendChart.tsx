"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import DashboardSectionHeader from "./DashboardSectionHeader";

interface QuarterlyPoint {
  quarter: string;
  avgAchievement: number;
  targetPct: number;
  submittedCount: number;
}

interface PerspectiveStat {
  id: string;
  code: string;
  name: string;
  kpiCount: number;
  avgAchievement: number;
}

interface KPITrendChartProps {
  quarterlyTrends: QuarterlyPoint[];
  perspectiveStats: PerspectiveStat[];
  quarter: number;
  onQuarterChange: (q: number) => void;
}

export default function KPITrendChart({
  quarterlyTrends,
  perspectiveStats,
  quarter,
  onQuarterChange,
}: KPITrendChartProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs space-y-5">
      <DashboardSectionHeader
        title="Analitik Kinerja KPI (Target vs Realisasi)"
        subtitle="Tren pencapaian triwulanan & 4 Perspektif Balanced Scorecard"
        icon={BarChart3}
        action={
          <select
            value={quarter}
            onChange={(e) => onQuarterChange(Number(e.target.value))}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] text-[#1F2937] font-medium focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
          >
            <option value={1}>Triwulan 1</option>
            <option value={2}>Triwulan 2</option>
            <option value={3}>Triwulan 3</option>
            <option value={4}>Triwulan 4</option>
          </select>
        }
      />

      {/* Quarterly Target vs Realization Bars */}
      <div className="grid grid-cols-4 gap-3 pt-1">
        {quarterlyTrends.map((qt) => {
          const val = Math.min(qt.avgAchievement, 100);
          return (
            <div
              key={qt.quarter}
              className="group p-3 rounded-xl bg-[#F5F7F6] border border-[#E5E7EB]/70 flex flex-col items-center gap-2"
              title={`${qt.quarter}: Realisasi ${qt.avgAchievement}% dari Target ${qt.targetPct}% (${qt.submittedCount} KPI terisi)`}
            >
              <div className="w-full h-24 bg-white rounded-lg border border-[#E5E7EB] flex items-end justify-center p-1.5 relative overflow-hidden">
                <div
                  className="w-full max-w-[32px] rounded-t-md bg-gradient-to-t from-[#005929] to-[#087A50] transition-all duration-300"
                  style={{ height: `${Math.max(val, 4)}%` }}
                />
              </div>
              <div className="text-center">
                <p className="text-xs font-bold text-[#1F2937]">{qt.quarter}</p>
                <p className="text-[11px] font-extrabold text-[#005929] tabular-nums">
                  {qt.avgAchievement}%
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4 Balanced Scorecard Perspectives */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {perspectiveStats.map((p) => (
          <div
            key={p.id}
            className="p-3 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1F2937]">{p.name}</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#005929] tabular-nums">
                {p.kpiCount} KPI
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <div className="flex-1 h-1.5 bg-[#F5F7F6] rounded-full mr-3 overflow-hidden">
                <div
                  className="h-1.5 rounded-full bg-[#087A50]"
                  style={{ width: `${Math.min(p.avgAchievement, 100)}%` }}
                />
              </div>
              <span className="font-bold text-[#005929] tabular-nums">
                {p.avgAchievement}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
