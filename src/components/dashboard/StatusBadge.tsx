import React from "react";

interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

const STATUS_STYLES: Record<string, string> = {
  "Sangat Baik": "bg-[#E8F4ED] text-[#005929] border-[#005929]/20",
  Baik: "bg-emerald-50 text-[#16A34A] border-emerald-200",
  Cukup: "bg-amber-50 text-[#F59E0B] border-amber-200",
  "Perlu Perhatian": "bg-orange-50 text-orange-700 border-orange-200",
  "Tidak Tercapai": "bg-rose-50 text-[#DC2626] border-rose-200",
  "Belum Ada Data": "bg-gray-100 text-[#6B7280] border-[#E5E7EB]",
  APPROVED: "bg-[#E8F4ED] text-[#16A34A] border-emerald-200",
  SUBMITTED: "bg-blue-50 text-[#3B82F6] border-blue-200",
  IN_REVIEW: "bg-amber-50 text-[#F59E0B] border-amber-200",
  REJECTED: "bg-rose-50 text-[#DC2626] border-rose-200",
};

export default function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] || "bg-gray-100 text-[#6B7280] border-[#E5E7EB]";
  const sizeClass = size === "sm" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-1";

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border ${style} ${sizeClass}`}
    >
      {status}
    </span>
  );
}
