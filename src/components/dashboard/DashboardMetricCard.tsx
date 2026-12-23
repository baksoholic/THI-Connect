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
  green: { bg: "bg-brand-soft", text: "text-brand", stroke: "#005929" },
  emerald: { bg: "bg-emerald-500/15", text: "text-emerald-700 dark:text-emerald-300", stroke: "#10b981" },
  gold: { bg: "bg-gold-soft", text: "text-gold", stroke: "#d97706" },
  blue: { bg: "bg-sky-500/15", text: "text-sky-700 dark:text-sky-300", stroke: "#0ea5e9" },
  amber: { bg: "bg-amber-500/15", text: "text-amber-700 dark:text-amber-300", stroke: "#f59e0b" },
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
    <div className="glass glass-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="overline-label">
            {title}
          </p>
          <p className="text-2xl font-extrabold text-foreground mt-1 tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        <div
          className={`w-10 h-10 rounded-xl ${palette.bg} ${palette.text} flex items-center justify-center shrink-0`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pt-2 border-t border-border">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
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
