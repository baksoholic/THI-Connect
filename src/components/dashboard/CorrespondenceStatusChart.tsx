"use client";

import React from "react";
import { Mail } from "lucide-react";
import DashboardSectionHeader from "./DashboardSectionHeader";
import EmptyState from "./EmptyState";

interface StatusDistItem {
  key: string;
  label: string;
  count: number;
  color: string;
}

interface CorrespondenceStatusChartProps {
  incomingCount: number;
  outgoingCount: number;
  otherCount: number;
  totalInRange: number;
  statusDistribution: StatusDistItem[];
  range: string;
  onRangeChange: (range: string) => void;
  customFrom: string;
  customTo: string;
  onCustomDateChange: (from: string, to: string) => void;
}

export default function CorrespondenceStatusChart({
  incomingCount,
  outgoingCount,
  otherCount,
  totalInRange,
  statusDistribution,
  range,
  onRangeChange,
  customFrom,
  customTo,
  onCustomDateChange,
}: CorrespondenceStatusChartProps) {
  const safeTotal = Math.max(totalInRange, 1);
  const inPct = (incomingCount / safeTotal) * 100;
  const outPct = (outgoingCount / safeTotal) * 100;

  const donutStyle =
    totalInRange === 0
      ? { background: "#E5E7EB" }
      : {
          background: `conic-gradient(#005929 0% ${inPct}%, #D6AD50 ${inPct}% ${
            inPct + outPct
          }%, #087A50 ${inPct + outPct}% 100%)`,
        };

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs space-y-5">
      <DashboardSectionHeader
        title="Analitik Persuratan"
        subtitle="Distribusi surat masuk, keluar, dan status tindak lanjut"
        icon={Mail}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={range}
              onChange={(e) => onRangeChange(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] text-[#1F2937] font-medium focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
            >
              <option value="7d">7 Hari Terakhir</option>
              <option value="30d">30 Hari Terakhir</option>
              <option value="month">Bulan Ini</option>
              <option value="custom">Rentang Kustom</option>
            </select>
            {range === "custom" && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => onCustomDateChange(e.target.value, customTo)}
                  className="text-[11px] px-2 py-1 rounded-lg border border-[#E5E7EB]"
                />
                <span className="text-[10px] text-[#6B7280]">–</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => onCustomDateChange(customFrom, e.target.value)}
                  className="text-[11px] px-2 py-1 rounded-lg border border-[#E5E7EB]"
                />
              </div>
            )}
          </div>
        }
      />

      {totalInRange === 0 ? (
        <EmptyState
          title="Belum ada lalu lintas surat pada periode ini"
          description="Ubah rentang tanggal atau unggah dokumen baru untuk melihat distribusi persuratan."
          icon={Mail}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
          {/* Donut Chart */}
          <div className="sm:col-span-5 flex flex-col items-center justify-center gap-3">
            <div className="relative w-36 h-36 rounded-full p-4" style={donutStyle}>
              <div className="w-full h-full bg-white rounded-full flex flex-col items-center justify-center shadow-inner">
                <span className="text-2xl font-extrabold text-[#1F2937] tabular-nums">
                  {totalInRange}
                </span>
                <span className="text-[10px] font-medium text-[#6B7280]">Total Berkas</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-[#1F2937]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#005929]" />
                Masuk ({incomingCount})
              </span>
              <span className="flex items-center gap-1.5 font-medium text-[#1F2937]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D6AD50]" />
                Keluar ({outgoingCount})
              </span>
              {otherCount > 0 && (
                <span className="flex items-center gap-1.5 font-medium text-[#1F2937]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#087A50]" />
                  Laporan ({otherCount})
                </span>
              )}
            </div>
          </div>

          {/* Status Distribution Bars */}
          <div className="sm:col-span-7 space-y-2.5">
            {statusDistribution.map((item) => {
              const pct = Math.round((item.count / safeTotal) * 100);
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1F2937]">{item.label}</span>
                    <span className="font-bold text-[#1F2937] tabular-nums">
                      {item.count}{" "}
                      <span className="text-[10px] font-normal text-[#6B7280]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F5F7F6] rounded-full overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
