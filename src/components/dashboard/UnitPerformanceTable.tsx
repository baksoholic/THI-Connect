"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, ArrowUpDown } from "lucide-react";
import DashboardSectionHeader from "./DashboardSectionHeader";
import StatusBadge from "./StatusBadge";
import EmptyState from "./EmptyState";

export interface UnitPerformanceRow {
  id: string;
  code: string;
  name: string;
  category: string;
  totalKpi: number;
  avgAchievement: number;
  targetPct: number;
  statusLabel: string;
}

interface UnitPerformanceTableProps {
  rows: UnitPerformanceRow[];
}

export default function UnitPerformanceTable({ rows }: UnitPerformanceTableProps) {
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [categoryFilter, setCategoryFilter] = useState("");

  const filtered = rows
    .filter((r) => !categoryFilter || r.category === categoryFilter)
    .sort((a, b) =>
      sortDir === "desc"
        ? b.avgAchievement - a.avgAchievement
        : a.avgAchievement - b.avgAchievement
    );

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs space-y-4">
      <DashboardSectionHeader
        title="Kinerja Unit Kerja & Bidang"
        subtitle="Perbandingan pencapaian KPI antar unit organisasi"
        icon={Building2}
        action={
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] text-[#1F2937]"
            >
              <option value="">Semua Tipe</option>
              <option value="BIDANG">Bidang</option>
              <option value="UNIT">Unit Sekolah</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F5F7F6] text-[#1F2937]"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#005929]" />
              {sortDir === "desc" ? "Tertinggi" : "Terendah"}
            </button>
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data kinerja unit"
          description="Indikator KPI akan tampil di sini setelah dikonfigurasi untuk unit atau bidang."
          icon={Building2}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7F6] text-[10px] uppercase tracking-wider text-[#6B7280] font-bold">
              <tr>
                <th className="px-3 py-2.5 rounded-l-lg">Unit Kerja</th>
                <th className="px-3 py-2.5">Total KPI</th>
                <th className="px-3 py-2.5">Target</th>
                <th className="px-3 py-2.5">Realisasi</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right rounded-r-lg">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#F5F7F6]/60 transition-colors">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-[#1F2937]">{row.name}</p>
                    <p className="text-[10px] font-mono text-[#6B7280]">{row.code}</p>
                  </td>
                  <td className="px-3 py-3 font-semibold text-[#1F2937] tabular-nums">
                    {row.totalKpi}
                  </td>
                  <td className="px-3 py-3 text-[#6B7280] tabular-nums">{row.targetPct}%</td>
                  <td className="px-3 py-3 min-w-[130px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                        <div
                          className="h-1.5 rounded-full bg-[#005929]"
                          style={{ width: `${Math.min(row.avgAchievement, 100)}%` }}
                        />
                      </div>
                      <span className="font-bold text-[#005929] tabular-nums">
                        {row.avgAchievement}%
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={row.statusLabel} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Link
                      href="/dashboard/kpi/monitoring"
                      className="text-[11px] font-semibold text-[#005929] hover:underline"
                    >
                      Detail
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
