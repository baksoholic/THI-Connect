import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface DashboardMetricCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  trendPct?: number;
  trendLabel?: string;
  sparkline?: number[];
  accent?: "green" | "emerald" | "gold" | "blue" | "amber";
}

const ACCENT_MAP = {
  green: { bg: "bg-[#E8F4ED]", text: "text-[#005929]", stroke: "#005929" },
  emerald: { bg: "bg-emerald-50", text: "text-[#087A50]", stroke: "#087A50" },
  gold: { bg: "bg-amber-50", text: "text-[#D6AD50]", stroke: "#D6AD50" },
  blue: { bg: "bg-blue-50", text: "text-[#3B82F6]", stroke: "#3B82F6" },
  amber: { bg: "bg-amber-50", text: "text-[#F59E0B]", stroke: "#F59E0B" },
};

export default function DashboardMetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trendPct,
  trendLabel,
  sparkline,
  accent = "green",
}: DashboardMetricCardProps) {
  const palette = ACCENT_MAP[accent];

  // Build mini SVG sparkline path
  let sparkPath = "";
  if (sparkline && sparkline.length > 1) {
    const maxVal = Math.max(...sparkline, 1);
    const width = 64;
    const height = 22;
    const points = sparkline.map((v, idx) => {
      const x = (idx / (sparkline.length - 1)) * width;
      const y = height - (v / maxVal) * (height - 4) - 2;
      return `${x},${y}`;
    });
    sparkPath = `M ${points.join(" L ")}`;
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            {title}
          </p>
          <p className="text-2xl font-extrabold text-[#1F2937] mt-1 tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        <div
          className={`w-10 h-10 rounded-xl ${palette.bg} ${palette.text} flex items-center justify-center shrink-0`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pt-1 border-t border-[#E5E7EB]/60">
        <div className="min-w-0">
          <p className="text-[11px] text-[#6B7280] truncate">{subtitle}</p>
          {typeof trendPct === "number" && (
            <div className="flex items-center gap-1 mt-1">
              {trendPct > 0 ? (
                <TrendingUp className="w-3 h-3 text-[#16A34A]" />
              ) : trendPct < 0 ? (
                <TrendingDown className="w-3 h-3 text-[#DC2626]" />
              ) : (
                <Minus className="w-3 h-3 text-[#6B7280]" />
              )}
              <span
                className={`text-[10px] font-bold tabular-nums ${
                  trendPct > 0
                    ? "text-[#16A34A]"
                    : trendPct < 0
                    ? "text-[#DC2626]"
                    : "text-[#6B7280]"
                }`}
              >
                {trendPct > 0 ? `+${trendPct}%` : `${trendPct}%`}
              </span>
              {trendLabel && (
                <span className="text-[10px] text-[#6B7280]">{trendLabel}</span>
              )}
            </div>
          )}
        </div>

        {sparkPath && (
          <svg width="64" height="22" className="shrink-0 overflow-visible" aria-hidden="true">
            <path
              d={sparkPath}
              fill="none"
              stroke={palette.stroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}
