export type KpiIndicatorType =
  | "HIGHER_IS_BETTER"
  | "LOWER_IS_BETTER"
  | "QUALITATIVE"
  | "MILESTONE";

export type KpiStatusColor = "GREEN" | "YELLOW" | "RED" | "GRAY";

export type KpiWorkflowStatus = "DRAFT" | "SUBMITTED" | "REVIEWED" | "APPROVED";

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Engine Kalkulasi KPI YPI Tunas Harapan Ilahi
 * - Higher is Better: (Realisasi / Target) * 100%
 * - Lower is Better: (Target / Realisasi) * 100% (aman dari pembagian nol)
 * - Qualitative & Milestone: (Realisasi / Target) * 100%
 * - Skor maksimal dibatasi 100% dari bobotnya: MIN(Persentase, 100%) / 100 * Bobot
 */
export function calculateKpiMetrics(params: {
  indicatorType: string;
  targetValue: number;
  realizationValue: number | null | undefined;
  weight: number;
}): {
  achievementPct: number;
  weightedScore: number;
  statusColor: KpiStatusColor;
} {
  const { indicatorType, targetValue, realizationValue, weight } = params;

  if (
    realizationValue === null ||
    realizationValue === undefined ||
    Number.isNaN(realizationValue)
  ) {
    return {
      achievementPct: 0,
      weightedScore: 0,
      statusColor: "GRAY",
    };
  }

  let rawPct = 0;

  switch (indicatorType) {
    case "LOWER_IS_BETTER": {
      if (realizationValue <= 0) {
        // Realisasi 0 pada indikator Lower is Better berarti sangat baik (tidak ada temuan/keterlambatan)
        rawPct = targetValue >= 0 ? 100 : 0;
      } else if (targetValue <= 0) {
        // Target 0 namun realisasi > 0
        rawPct = Math.max(0, 100 - realizationValue * 10);
      } else {
        rawPct = (targetValue / realizationValue) * 100;
      }
      break;
    }

    case "QUALITATIVE":
    case "MILESTONE":
    case "HIGHER_IS_BETTER":
    default: {
      if (targetValue > 0) {
        rawPct = (realizationValue / targetValue) * 100;
      } else {
        rawPct = realizationValue > 0 ? 100 : 0;
      }
      break;
    }
  }

  const achievementPct = round2(Math.max(0, rawPct));
  const cappedPct = Math.min(achievementPct, 100);
  const weightedScore = round2((cappedPct / 100) * (weight || 0));

  let statusColor: KpiStatusColor = "RED";
  if (achievementPct >= 95) {
    statusColor = "GREEN";
  } else if (achievementPct >= 75) {
    statusColor = "YELLOW";
  }

  return {
    achievementPct,
    weightedScore,
    statusColor,
  };
}

export function getStatusLabel(color: string): string {
  switch (color) {
    case "GREEN":
      return "Target Tercapai";
    case "YELLOW":
      return "Mendekati Target";
    case "RED":
      return "Jauh dari Target";
    default:
      return "Belum Ada Realisasi";
  }
}

export function getStatusBadgeClasses(color: string): string {
  switch (color) {
    case "GREEN":
      return "bg-emerald-50 text-[#005929] border-emerald-200";
    case "YELLOW":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "RED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-gray-100 text-gray-600 border-gray-200";
  }
}

export function getQuarterLabel(quarter: number, periodName = "2026/2027"): string {
  const [startYearStr, endYearStr] = periodName.split("/");
  const y1 = startYearStr || "2026";
  const y2 = endYearStr || String(Number(y1) + 1);

  switch (quarter) {
    case 1:
      return `Triwulan 1 (Jul – Sep ${y1})`;
    case 2:
      return `Triwulan 2 (Okt – Des ${y1})`;
    case 3:
      return `Triwulan 3 (Jan – Mar ${y2})`;
    case 4:
      return `Triwulan 4 (Apr – Jun ${y2})`;
    default:
      return `Triwulan ${quarter}`;
  }
}
