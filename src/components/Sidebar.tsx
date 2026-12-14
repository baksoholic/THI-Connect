"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Archive,
  Users,
  Settings,
  ShieldAlert,
  BarChart3,
  Activity,
  ClipboardCheck,
  Briefcase,
  Database,
  FileSpreadsheet,
  Building2,
} from "lucide-react";
import { SessionUser } from "@/types";

interface SidebarProps {
  user: SessionUser;
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();

  const isSuperadmin = user.role === "SUPERADMIN";
  const isYayasan = user.role === "YAYASAN";
  const isStaffTu = user.role === "STAFF_TU";

  const kpiNavigation = [
    {
      name: "Executive Dashboard",
      href: "/dashboard/kpi",
      icon: BarChart3,
      show: !isStaffTu,
    },
    {
      name: "Monitoring KPI",
      href: "/dashboard/kpi/monitoring",
      icon: Activity,
      show: !isStaffTu,
    },
    {
      name: "Evaluasi Kinerja",
      href: "/dashboard/kpi/evaluation",
      icon: ClipboardCheck,
      show: !isStaffTu,
    },
    {
      name: "Program Kerja",
      href: "/dashboard/kpi/programs",
      icon: Briefcase,
      show: !isStaffTu,
    },
    {
      name: "Master Data KPI",
      href: "/dashboard/kpi/master",
      icon: Database,
      show: isSuperadmin || user.role === "KEPALA_BIDANG" || user.role === "KEPALA_UNIT",
    },
    {
      name: "Laporan KPI",
      href: "/dashboard/kpi/reports",
      icon: FileSpreadsheet,
      show: !isStaffTu,
    },
    {
      name: "Struktur & Periode",
      href: "/dashboard/kpi/organization",
      icon: Building2,
      show: isSuperadmin,
    },
  ];

  const persuratanNavigation = [
    {
      name: "Ringkasan Persuratan",
      href: "/dashboard",
      icon: LayoutDashboard,
      show: true,
    },
    {
      name: "Manajemen Dokumen",
      href: "/dashboard/documents",
      icon: FileText,
      show: true,
    },
    {
      name: "Arsip Global Yayasan",
      href: "/dashboard/archive",
      icon: Archive,
      show: isSuperadmin || isYayasan,
    },
    {
      name: "Manajemen Pengguna",
      href: "/dashboard/users",
      icon: Users,
      show: isSuperadmin,
    },
    {
      name: "Pengaturan Sistem",
      href: "/dashboard/settings",
      icon: Settings,
      show: isSuperadmin,
    },
  ];

  const renderLink = (item: { name: string; href: string; icon: any }) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
          isActive
            ? "bg-[#005929] text-white font-semibold shadow-sm"
            : "text-gray-600 hover:text-[#005929] hover:bg-[#F5F7F6]"
        }`}
      >
        <Icon
          className={`w-4 h-4 shrink-0 ${
            isActive ? "text-[#C6A15B]" : "text-gray-400"
          }`}
        />
        <span className="truncate">{item.name}</span>
      </Link>
    );
  };

  return (
    <aside className="w-full md:w-64 bg-white border-r border-gray-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-5">
        <div>
          <div className="px-3 py-1.5 text-[10px] font-bold text-[#005929] uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B]" />
            THI KPI Tracking
          </div>
          <nav className="space-y-1 mt-1">
            {kpiNavigation.filter((i) => i.show).map(renderLink)}
          </nav>
        </div>

        <div>
          <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            Persuratan & Sistem
          </div>
          <nav className="space-y-1 mt-1">
            {persuratanNavigation.filter((i) => i.show).map(renderLink)}
          </nav>
        </div>
      </div>

      {/* Role Notice Card */}
      <div className="mt-8 p-3 rounded-xl bg-[#F5F7F6] border border-gray-200/70">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#005929]">
          <ShieldAlert className="w-4 h-4 text-[#C6A15B]" />
          Hak Akses: {user.role.replace("_", " ")}
        </div>
        <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
          {isSuperadmin && "Kendali penuh seluruh modul KPI, persuratan, user, HRIS sync & pengaturan."}
          {isYayasan && "Akses eksekutif Read-Only untuk memantau seluruh KPI, laporan, & arsip yayasan."}
          {user.role === "REVIEWER" && "Tim Monitoring & Evaluasi: Verifikasi & berikan catatan pada realisasi KPI."}
          {user.role === "PIC_KPI" && "Penanggung Jawab Indikator: Input realisasi & dokumen bukti KPI."}
          {(user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG") &&
            "Kelola KPI, input realisasi, evaluasi triwulanan, & dokumen unit/bidang Anda."}
        </p>
      </div>
    </aside>
  );
}
