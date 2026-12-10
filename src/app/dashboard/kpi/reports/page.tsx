"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { exportToExcel, exportToPdf, ExportColumn } from "@/lib/kpiExport";
import { getStatusLabel, getQuarterLabel } from "@/lib/kpiEngine";

type ReportType =
  | "YAYASAN"
  | "BIDANG"
  | "UNIT"
  | "TRIWULAN"
  | "TAHUNAN"
  | "UNACHIEVED"
  | "PROGRAMS"
  | "COMPARISON";

export default function KpiReportsPage() {
  const { data: session } = useSession();
  const [reportType, setReportType] = useState<ReportType>("YAYASAN");
  const [periods, setPeriods] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [indicators, setIndicators] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);

  const [periodId, setPeriodId] = useState("");
  const [quarter, setQuarter] = useState(1);
  const [selectedUnitId, setSelectedUnitId] = useState("");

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

  const fetchData = useCallback(async () => {
    if (!periodId) return;
    const [indRes, progRes] = await Promise.all([
      fetch(`/api/kpi/indicators?periodId=${periodId}`).then((r) => r.json()),
      fetch(`/api/kpi/programs?periodId=${periodId}`).then((r) => r.json()),
    ]);
    setIndicators(indRes.data || []);
    setPrograms(progRes.data || []);
  }, [periodId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (!session?.user) return null;

  const activePeriod = periods.find((p) => p.id === periodId);

  const getReportConfig = (): {
    title: string;
    columns: ExportColumn[];
    rows: Record<string, any>[];
  } => {
    if (reportType === "PROGRAMS") {
      return {
        title: "LAPORAN PROGRAM KERJA & KETERKAITAN KPI",
        columns: [
          { header: "No", key: "no" },
          { header: "Unit/Bidang", key: "unit" },
          { header: "Nama Program", key: "name" },
          { header: "Target", key: "target" },
          { header: "Timeline", key: "timeline" },
          { header: "Status", key: "status" },
          { header: "Realisasi %", key: "realizationPct" },
        ],
        rows: programs.map((p, idx) => ({
          no: idx + 1,
          unit: p.unit?.name || "-",
          name: p.name,
          target: p.target,
          timeline: p.timeline,
          status: p.status,
          realizationPct: `${p.realizationPct}%`,
        })),
      };
    }

    if (reportType === "COMPARISON" || reportType === "TAHUNAN") {
      return {
        title:
          reportType === "TAHUNAN"
            ? "LAPORAN KPI TAHUNAN YAYASAN"
            : "PERBANDINGAN PENCAPAIAN ANTARTRIWULAN (Q1–Q4)",
        columns: [
          { header: "Kode", key: "code" },
          { header: "Indikator KPI", key: "name" },
          { header: "Unit/Bidang", key: "unit" },
          { header: "Target Tahunan", key: "annualTarget" },
          { header: "Q1 (%)", key: "q1" },
          { header: "Q2 (%)", key: "q2" },
          { header: "Q3 (%)", key: "q3" },
          { header: "Q4 (%)", key: "q4" },
          { header: "Bobot", key: "weight" },
        ],
        rows: indicators.map((ind) => {
          const getQ = (q: number) => {
            const r = ind.realizations?.find((x: any) => x.quarter === q);
            return r && r.realizationValue !== null ? `${r.achievementPct}%` : "-";
          };
          return {
            code: ind.code,
            name: ind.name,
            unit: ind.unit?.name || ind.bidang?.name || "Yayasan",
            annualTarget: `${ind.annualTarget} ${ind.measurementUnit}`,
            q1: getQ(1),
            q2: getQ(2),
            q3: getQ(3),
            q4: getQ(4),
            weight: `${ind.weight}%`,
          };
        }),
      };
    }

    let filtered = indicators;
    if (reportType === "BIDANG") {
      filtered = indicators.filter((i) =>
        selectedUnitId ? i.bidangId === selectedUnitId || i.unitId === selectedUnitId : i.bidangId
      );
    } else if (reportType === "UNIT") {
      filtered = indicators.filter((i) => (selectedUnitId ? i.unitId === selectedUnitId : i.unitId));
    } else if (reportType === "UNACHIEVED") {
      filtered = indicators.filter((i) => {
        const r = i.realizations?.find((x: any) => x.quarter === quarter);
        return !r || r.statusColor === "RED" || r.statusColor === "YELLOW" || r.statusColor === "GRAY";
      });
    }

    const titleMap: Record<string, string> = {
      YAYASAN: "LAPORAN KPI YAYASAN",
      BIDANG: "LAPORAN KPI PER BIDANG",
      UNIT: "LAPORAN KPI PER UNIT SEKOLAH",
      TRIWULAN: `LAPORAN KPI TRIWULAN ${quarter}`,
      UNACHIEVED: `LAPORAN INDIKATOR BELUM TERCAPAI (Q${quarter})`,
    };

    return {
      title: titleMap[reportType] || "LAPORAN KPI",
      columns: [
        { header: "No", key: "no" },
        { header: "Kode KPI", key: "code" },
        { header: "Indikator KPI", key: "name" },
        { header: "Unit/Bidang", key: "unit" },
        { header: "Target", key: "target" },
        { header: "Realisasi", key: "realization" },
        { header: "Capaian", key: "pct" },
        { header: "Skor", key: "score" },
        { header: "Status", key: "status" },
      ],
      rows: filtered.map((ind, idx) => {
        const r = ind.realizations?.find((x: any) => x.quarter === quarter);
        const targetMap: Record<number, number> = {
          1: ind.q1Target || ind.annualTarget,
          2: ind.q2Target || ind.annualTarget,
          3: ind.q3Target || ind.annualTarget,
          4: ind.q4Target || ind.annualTarget,
        };
        const targetVal = r?.targetValue ?? targetMap[quarter] ?? ind.annualTarget;
        return {
          no: idx + 1,
          code: ind.code,
          name: ind.name,
          unit: ind.unit?.name || ind.bidang?.name || "Yayasan",
          target: `${targetVal} ${ind.measurementUnit}`,
          realization:
            r?.realizationValue !== null && r?.realizationValue !== undefined
              ? `${r.realizationValue} ${ind.measurementUnit}`
              : "-",
          pct: r ? `${r.achievementPct}%` : "0%",
          score: r ? r.weightedScore : 0,
          status: getStatusLabel(r?.statusColor || "GRAY"),
        };
      }),
    };
  };

  const report = getReportConfig();

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#005929]" />
            Pusat Laporan KPI Otomatis
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Unduh laporan resmi KPI Yayasan, Bidang, Unit, Triwulanan, Tahunan, dan Program Kerja dalam format Excel & PDF.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportToExcel(
                `Laporan_KPI_${reportType}.xlsx`,
                reportType,
                report.columns,
                report.rows
              )
            }
            className="px-4 py-2 bg-white border border-gray-200 hover:border-[#005929] text-gray-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#00834A]" />
            Unduh Excel
          </button>
          <button
            onClick={() =>
              exportToPdf({
                filename: `Laporan_KPI_${reportType}.pdf`,
                title: report.title,
                subtitle: getQuarterLabel(quarter, activePeriod?.name || "2026/2027"),
                columns: report.columns,
                rows: report.rows,
              })
            }
            className="px-4 py-2 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
          >
            <FileText className="w-4 h-4 text-[#C6A15B]" />
            Unduh PDF
          </button>
        </div>
      </div>

      {/* Report Selector */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center">
        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value as ReportType)}
          className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold text-[#005929]"
        >
          <option value="YAYASAN">1. Laporan KPI Yayasan</option>
          <option value="BIDANG">2. Laporan KPI per Bidang</option>
          <option value="UNIT">3. Laporan KPI per Unit Sekolah</option>
          <option value="TRIWULAN">4. Laporan KPI Triwulanan</option>
          <option value="TAHUNAN">5. Laporan KPI Tahunan</option>
          <option value="UNACHIEVED">6. Laporan Indikator Belum Tercapai</option>
          <option value="PROGRAMS">7. Laporan Program Kerja</option>
          <option value="COMPARISON">8. Perbandingan Pencapaian Antarperiode/Triwulan</option>
        </select>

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

        {(reportType === "BIDANG" || reportType === "UNIT") && (
          <select
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white"
          >
            <option value="">Semua</option>
            {units
              .filter((u) =>
                reportType === "BIDANG"
                  ? u.category === "BIDANG" || u.category === "SATGAS"
                  : u.category === "UNIT"
              )
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        )}
      </div>

      {/* Preview Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-[#005929] text-white border-b-2 border-[#C6A15B]">
          <h2 className="text-sm font-bold">{report.title}</h2>
          <p className="text-[11px] text-emerald-100">
            {getQuarterLabel(quarter, activePeriod?.name || "2026/2027")} &bull; {report.rows.length}{" "}
            baris data
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-[#F5F7F6] text-[11px] uppercase text-gray-500 font-bold border-b border-gray-200">
              <tr>
                {report.columns.map((c) => (
                  <th key={c.key} className="px-4 py-3">
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={report.columns.length} className="px-4 py-10 text-center text-gray-400">
                    Tidak ada data untuk laporan ini.
                  </td>
                </tr>
              ) : (
                report.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    {report.columns.map((c) => (
                      <td key={c.key} className="px-4 py-3">
                        {r[c.key]}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
