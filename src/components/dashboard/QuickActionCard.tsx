import React from "react";
import Link from "next/link";
import {
  UploadCloud,
  Inbox,
  CheckSquare,
  Activity,
  FileSpreadsheet,
  Archive,
} from "lucide-react";
import { SessionUser } from "@/types";

interface QuickActionCardProps {
  user: SessionUser;
  onOpenUpload: () => void;
}

export default function QuickActionCard({ user, onOpenUpload }: QuickActionCardProps) {
  const isYayasan = user.role === "YAYASAN";
  const isStaffTu = user.role === "STAFF_TU";

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
            Aksi Cepat
          </h2>
          <p className="text-xs text-[#1F2937] font-medium mt-0.5">
            Akses langsung tugas utama sesuai wewenang Anda
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isYayasan && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#005929] hover:bg-[#087A50] text-white shadow-xs transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5 text-[#D6AD50]" />
              Buat / Unggah Surat
            </button>
          )}

          <Link
            href="/dashboard/documents?category=SURAT_MASUK"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] transition-colors"
          >
            <Inbox className="w-3.5 h-3.5 text-[#005929]" />
            Surat Masuk
          </Link>

          {!isStaffTu && (
            <Link
              href="/dashboard/documents?status=IN_REVIEW"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#F59E0B]" />
              Persetujuan
            </Link>
          )}

          {!isStaffTu && !isYayasan && (
            <Link
              href="/dashboard/kpi/monitoring"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] transition-colors"
            >
              <Activity className="w-3.5 h-3.5 text-[#087A50]" />
              Input Realisasi KPI
            </Link>
          )}

          {!isStaffTu && (
            <Link
              href="/dashboard/kpi/reports"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#D6AD50]" />
              Laporan KPI
            </Link>
          )}

          {(isYayasan || user.role === "SUPERADMIN") && (
            <Link
              href="/dashboard/archive"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] transition-colors"
            >
              <Archive className="w-3.5 h-3.5 text-[#005929]" />
              Arsip Global
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
