import React from "react";
import { Award } from "lucide-react";
import StatusBadge from "./StatusBadge";

interface KPIProgressCardProps {
  avgAchievement: number;
  targetPct: number;
  achievedCount: number;
  totalKpis: number;
  statusLabel: string;
}

export default function KPIProgressCard({
  avgAchievement,
  targetPct,
  achievedCount,
  totalKpis,
  statusLabel,
}: KPIProgressCardProps) {
  const clamped = Math.min(Math.max(avgAchievement, 0), 100);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const ringColor =
    clamped >= 80 ? "#16A34A" : clamped >= 65 ? "#F59E0B" : "#DC2626";

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
            Progres Capaian KPI
          </p>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            {achievedCount} dari {totalKpis} indikator tercapai
          </p>
        </div>
        <div className="w-9 h-9 rounded-xl bg-[#E8F4ED] text-[#005929] flex items-center justify-center">
          <Award className="w-4 h-4" />
        </div>
      </div>

      <div className="flex items-center justify-center py-2">
        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="w-32 h-32 -rotate-90" viewBox="0 0 124 124">
            <circle
              cx="62"
              cy="62"
              r={radius}
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="10"
            />
            <circle
              cx="62"
              cy="62"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold text-[#1F2937] tabular-nums">
              {avgAchievement}%
            </span>
            <span className="text-[10px] text-[#6B7280]">Realisasi</span>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
        <span className="text-[#6B7280]">
          Target: <strong className="text-[#1F2937] tabular-nums">{targetPct}%</strong>
        </span>
        <StatusBadge status={statusLabel} size="md" />
      </div>
    </div>
  );
}
