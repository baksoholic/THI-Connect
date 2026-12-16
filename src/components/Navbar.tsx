"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LogOut,
  Shield,
  Building2,
  Menu,
  ChevronDown,
  Plus,
  UploadCloud,
  Activity,
  FileSpreadsheet,
  KeyRound,
  ChevronRight,
  LayoutGrid,
  ExternalLink,
} from "lucide-react";
import NotificationDropdown from "./NotificationDropdown";
import GlobalSearch from "./GlobalSearch";
import { SessionUser } from "@/types";

interface NavbarProps {
  user: SessionUser;
  onOpenMobileMenu: () => void;
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  documents: "Manajemen Surat",
  archive: "Arsip Global",
  users: "Pengguna",
  settings: "Pengaturan",
  kpi: "KPI Tracking",
  monitoring: "Input Realisasi",
  evaluation: "Penilaian",
  programs: "Program Kerja",
  master: "Master Data KPI",
  reports: "Laporan KPI",
  organization: "Unit Kerja & Periode",
  calendar: "Kalender Akademik",
  "document-types": "Kategori Surat",
  logs: "Log Aktivitas",
};

export default function Navbar({ user, onOpenMobileMenu }: NavbarProps) {
  const pathname = usePathname();
  const [accountOpen, setAccountOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
      }
      if (portalRef.current && !portalRef.current.contains(e.target as Node)) {
        setPortalOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "SUPERADMIN":
        return "Superadmin";
      case "YAYASAN":
        return user.subRole ? `Yayasan (${user.subRole})` : "Pengurus Yayasan";
      case "KEPALA_BIDANG":
        return "Kepala Bidang";
      case "STAFF_TU":
        return "Staff TU Unit";
      case "KEPALA_UNIT":
        return "Kepala Unit";
      default:
        return role;
    }
  };

  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => ({
    label: ROUTE_LABELS[seg] || seg,
    href: "/" + segments.slice(0, idx + 1).join("/"),
    isLast: idx === segments.length - 1,
  }));

  const isYayasan = user.role === "YAYASAN";
  const isStaffTu = user.role === "STAFF_TU";

  return (
    <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-30">
      <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-xl text-[#1F2937] hover:bg-[#F5F7F6] border border-[#E5E7EB]"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-4 h-4" />
          </button>

          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs">
            <Link
              href="/dashboard"
              className="font-semibold text-[#005929] hover:underline"
            >
              THI Connect
            </Link>
            {breadcrumbs.map((bc) => (
              <React.Fragment key={bc.href}>
                <ChevronRight className="w-3.5 h-3.5 text-[#6B7280]" />
                {bc.isLast ? (
                  <span className="font-semibold text-[#1F2937]">{bc.label}</span>
                ) : (
                  <Link href={bc.href} className="text-[#6B7280] hover:text-[#005929]">
                    {bc.label}
                  </Link>
                )}
              </React.Fragment>
            ))}
          </nav>
        </div>

        {/* Center: Global Search */}
        <div className="flex-1 flex justify-center max-w-md">
          <GlobalSearch />
        </div>

        {/* Right: Portal Switcher, Quick Action, Notifications, Profile Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Portal Aplikasi THI Dropdown */}
          <div ref={portalRef} className="relative">
            <button
              type="button"
              onClick={() => setPortalOpen((v) => !v)}
              className="px-2.5 py-1.5 bg-[#F5F7F6] hover:bg-[#E8F4ED] text-[#1F2937] hover:text-[#005929] border border-[#E5E7EB] text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
              title="Portal Aplikasi YPI THI"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#005929]" />
              <span className="hidden lg:inline">Portal THI</span>
            </button>

            {portalOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl py-2 z-50">
                <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Ekosistem Aplikasi YPI THI
                </p>
                {[
                  {
                    name: "KPI Tracker & Manajemen Dokumen",
                    url: "https://connect.thi.web.id",
                  },
                  {
                    name: "Manajemen Approval Bidang",
                    url: "https://approval.thi.web.id",
                  },
                  {
                    name: "Human Resources Management System (HRMS)",
                    url: "https://hrms.thi.web.id",
                  },
                  {
                    name: "Perpustakaan SMPIT Tunas Harapan Ilahi",
                    url: "https://perpustakaan.thi.web.id",
                  },
                  {
                    name: "Cloud Storage Foto & Video Kegiatan",
                    url: "https://storage.thi.web.id",
                  },
                ].map((app) => (
                  <a
                    key={app.url}
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setPortalOpen(false)}
                    className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs text-[#1F2937] hover:bg-[#E8F4ED]/70 hover:text-[#005929] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{app.name}</p>
                      <p className="text-[10px] text-[#6B7280] truncate">{app.url}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Quick Action Dropdown */}
          <div ref={quickRef} className="relative">
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              className="px-3 py-1.5 bg-[#005929] hover:bg-[#087A50] text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-[#D6AD50]" />
              <span className="hidden lg:inline">Aksi Cepat</span>
            </button>

            {quickOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl py-1.5 z-50">
                {!isYayasan && (
                  <Link
                    href="/dashboard/documents"
                    onClick={() => setQuickOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#1F2937] hover:bg-[#E8F4ED]/70 hover:text-[#005929]"
                  >
                    <UploadCloud className="w-4 h-4 text-[#005929]" />
                    Unggah / Buat Surat Baru
                  </Link>
                )}
                {!isStaffTu && !isYayasan && (
                  <Link
                    href="/dashboard/kpi/monitoring"
                    onClick={() => setQuickOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#1F2937] hover:bg-[#E8F4ED]/70 hover:text-[#005929]"
                  >
                    <Activity className="w-4 h-4 text-[#087A50]" />
                    Input Realisasi KPI
                  </Link>
                )}
                {!isStaffTu && (
                  <Link
                    href="/dashboard/kpi/reports"
                    onClick={() => setQuickOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#1F2937] hover:bg-[#E8F4ED]/70 hover:text-[#005929]"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#D6AD50]" />
                    Lihat Laporan KPI
                  </Link>
                )}
                {isYayasan && (
                  <Link
                    href="/dashboard/archive"
                    onClick={() => setQuickOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#1F2937] hover:bg-[#E8F4ED]/70 hover:text-[#005929]"
                  >
                    <Building2 className="w-4 h-4 text-[#005929]" />
                    Arsip Global Yayasan
                  </Link>
                )}
              </div>
            )}
          </div>

          <NotificationDropdown />

          {/* Account Dropdown */}
          <div ref={accountRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border border-[#E5E7EB] hover:bg-[#F5F7F6] transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-[#E8F4ED] text-[#005929] font-bold text-xs flex items-center justify-center">
                {user.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-[#1F2937] leading-none max-w-[130px] truncate">
                  {user.name}
                </p>
                <p className="text-[10px] text-[#6B7280] mt-0.5 leading-none">
                  {getRoleLabel(user.role)}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl py-2 z-50">
                <div className="px-4 py-2 border-b border-[#E5E7EB]">
                  <p className="text-xs font-bold text-[#1F2937] truncate">{user.name}</p>
                  <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#005929]">
                      <Shield className="w-2.5 h-2.5" />
                      {getRoleLabel(user.role)}
                    </span>
                    {user.unitCode && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F5F7F6] text-[#6B7280] border border-[#E5E7EB]">
                        <Building2 className="w-2.5 h-2.5" />
                        {user.unitCode}
                      </span>
                    )}
                  </div>
                </div>

                <Link
                  href="/change-password"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#1F2937] hover:bg-[#F5F7F6]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#6B7280]" />
                  Ganti Kata Sandi
                </Link>

                <button
                  type="button"
                  onClick={async () => {
                    await signOut({ redirect: false });
                    window.location.href = `${window.location.origin}/login`;
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar dari Sistem
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
