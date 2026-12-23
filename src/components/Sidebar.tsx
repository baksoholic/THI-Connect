"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Archive,
  Users,
  Settings,
  BarChart3,
  Activity,
  ClipboardCheck,
  Briefcase,
  Database,
  FileSpreadsheet,
  Building2,
  Inbox,
  Send,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  KeyRound,
  X,
  CalendarDays,
  Tags,
  ExternalLink,
  BookOpen,
  UserCheck,
  CheckCircle2,
  Images,
  ScrollText,
  MapPin,
} from "lucide-react";
import { SessionUser } from "@/types";

interface SidebarProps {
  user: SessionUser;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
  matchExact?: boolean;
  external?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export default function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get("category") || "";
  const currentDirection = searchParams.get("direction") || "";
  const currentStatus = searchParams.get("status") || "";

  const isSuperadmin = user.role === "SUPERADMIN";
  const isYayasan = user.role === "YAYASAN";
  const isStaffTu = user.role === "STAFF_TU";

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    dashboard: true,
    surat: true,
    kpi: true,
    master: true,
    system: true,
    portal: true,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const groups: NavGroup[] = [
    {
      id: "dashboard",
      label: "DASHBOARD",
      items: [
        {
          name: "Overview",
          href: "/dashboard",
          icon: LayoutDashboard,
          show: true,
          matchExact: true,
        },
        {
          name: "Kalender Akademik",
          href: "/dashboard/calendar",
          icon: CalendarDays,
          show: true,
        },
        {
          name: "Peta Asset Tanah",
          href: "/dashboard/land-assets",
          icon: MapPin,
          show: isSuperadmin || isYayasan,
        },
      ],
    },
    {
      id: "surat",
      label: "MANAJEMEN SURAT",
      items: [
        {
          name: "Semua Dokumen",
          href: "/dashboard/documents",
          icon: FileText,
          show: true,
          matchExact: true,
        },
        {
          name: "Dokumen Masuk",
          href: "/dashboard/documents?direction=MASUK",
          icon: Inbox,
          show: true,
        },
        {
          name: "Dokumen Keluar",
          href: "/dashboard/documents?direction=KELUAR",
          icon: Send,
          show: true,
        },
        {
          name: "Persetujuan",
          href: "/dashboard/documents?status=IN_REVIEW",
          icon: CheckSquare,
          show: !isStaffTu,
        },
        {
          name: "Arsip Surat",
          href: "/dashboard/archive",
          icon: Archive,
          show: isSuperadmin || isYayasan,
        },
      ],
    },
    {
      id: "kpi",
      label: "KPI TRACKING",
      items: [
        {
          name: "Dashboard KPI",
          href: "/dashboard/kpi",
          icon: BarChart3,
          show: !isStaffTu,
          matchExact: true,
        },
        {
          name: "Input Realisasi",
          href: "/dashboard/kpi/monitoring",
          icon: Activity,
          show: !isStaffTu,
        },
        {
          name: "Penilaian",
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
          name: "Laporan KPI",
          href: "/dashboard/kpi/reports",
          icon: FileSpreadsheet,
          show: !isStaffTu,
        },
      ],
    },
    {
      id: "master",
      label: "MASTER DATA",
      items: [
        {
          name: "Unit Kerja & Periode",
          href: "/dashboard/kpi/organization",
          icon: Building2,
          show: isSuperadmin,
        },
        {
          name: "Pengguna",
          href: "/dashboard/users",
          icon: Users,
          show: isSuperadmin,
        },
        {
          name: "Kategori Surat",
          href: "/dashboard/document-types",
          icon: Tags,
          show: isSuperadmin,
        },
        {
          name: "Indikator KPI",
          href: "/dashboard/kpi/master",
          icon: Database,
          show: isSuperadmin || user.role === "KEPALA_BIDANG" || user.role === "KEPALA_UNIT",
        },
      ],
    },
    {
      id: "system",
      label: "SYSTEM",
      items: [
        {
          name: "Pengaturan",
          href: "/dashboard/settings",
          icon: Settings,
          show: isSuperadmin,
        },
        {
          name: "Log Aktivitas",
          href: "/dashboard/logs",
          icon: ScrollText,
          show: isSuperadmin,
        },
        {
          name: "Ganti Kata Sandi",
          href: "/change-password",
          icon: KeyRound,
          show: true,
        },
      ],
    },
    {
      id: "portal",
      label: "PORTAL APLIKASI THI",
      items: [
        {
          name: "KPI & Manajemen Dokumen",
          href: "https://connect.thi.web.id",
          icon: LayoutDashboard,
          show: true,
          external: true,
        },
        {
          name: "Manajemen Approval Bidang",
          href: "https://approval.thi.web.id",
          icon: CheckCircle2,
          show: true,
          external: true,
        },
        {
          name: "HRMS YPI THI",
          href: "https://hrms.thi.web.id",
          icon: UserCheck,
          show: true,
          external: true,
        },
        {
          name: "Perpustakaan SMPIT THI",
          href: "https://perpustakaan.thi.web.id",
          icon: BookOpen,
          show: true,
          external: true,
        },
        {
          name: "Cloud Storage Foto & Video Kegiatan",
          href: "https://storage.thi.web.id",
          icon: Images,
          show: true,
          external: true,
        },
      ],
    },
  ];

  const isItemActive = (item: NavItem) => {
    const [basePath, queryStr] = item.href.split("?");
    if (queryStr) {
      const params = new URLSearchParams(queryStr);
      const qCat = params.get("category") || "";
      const qDir = params.get("direction") || "";
      const qStatus = params.get("status") || "";
      return (
        pathname === basePath &&
        ((qCat && currentCategory === qCat) ||
          (qDir && currentDirection === qDir) ||
          (qStatus && currentStatus === qStatus))
      );
    }
    if (item.matchExact && basePath === "/dashboard/documents") {
      return pathname === basePath && !currentCategory && !currentDirection && !currentStatus;
    }
    return pathname === basePath;
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-4">
        {/* Brand Header inside Sidebar */}
        <div
          className={`flex items-center ${
            collapsed && !isMobile ? "justify-center px-2" : "justify-between px-3"
          } py-2 border-b border-[#E5E7EB]`}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#005929] to-[#087A50] flex items-center justify-center text-white font-extrabold text-sm shadow-sm border border-[#D6AD50]/50 shrink-0">
              THI
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#005929] tracking-tight truncate">
                  THI Connect
                </p>
                <p className="text-[10px] font-medium text-[#6B7280] truncate">
                  YPI Tunas Harapan Ilahi
                </p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F5F7F6]"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden md:flex p-1.5 rounded-lg text-[#6B7280] hover:text-[#005929] hover:bg-[#E8F4ED] transition-colors"
              title={collapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <div className="space-y-3 px-2">
          {groups.map((group) => {
            const visibleItems = group.items.filter((i) => i.show);
            if (visibleItems.length === 0) return null;
            const isOpen = openGroups[group.id] !== false;

            return (
              <div key={group.id}>
                {(!collapsed || isMobile) && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold text-[#6B7280] uppercase tracking-wider hover:text-[#005929] transition-colors"
                  >
                    <span>{group.label}</span>
                    {isOpen ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                )}

                {(isOpen || (collapsed && !isMobile)) && (
                  <nav className="space-y-0.5 mt-1">
                    {visibleItems.map((item) => {
                      const active = !item.external && isItemActive(item);
                      const Icon = item.icon;
                      if (item.external) {
                        return (
                          <a
                            key={item.href}
                            href={item.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={isMobile ? onCloseMobile : undefined}
                            title={collapsed && !isMobile ? item.name : item.href}
                            className={`flex items-center ${
                              collapsed && !isMobile ? "justify-center px-2" : "justify-between px-3"
                            } py-2 rounded-xl text-xs font-medium text-[#1F2937] hover:text-[#005929] hover:bg-[#E8F4ED]/70 transition-all`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 shrink-0 text-[#087A50]" />
                              {(!collapsed || isMobile) && (
                                <span className="truncate">{item.name}</span>
                              )}
                            </span>
                            {(!collapsed || isMobile) && (
                              <ExternalLink className="w-3 h-3 shrink-0 text-[#6B7280]" />
                            )}
                          </a>
                        );
                      }
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={isMobile ? onCloseMobile : undefined}
                          title={collapsed && !isMobile ? item.name : undefined}
                          className={`flex items-center ${
                            collapsed && !isMobile ? "justify-center px-2" : "gap-2.5 px-3"
                          } py-2 rounded-xl text-xs font-medium transition-all ${
                            active
                              ? "bg-[#005929] text-white font-semibold shadow-sm"
                              : "text-[#1F2937] hover:text-[#005929] hover:bg-[#E8F4ED]/70"
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? "text-[#D6AD50]" : "text-[#6B7280]"
                            }`}
                          />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">{item.name}</span>
                          )}
                        </Link>
                      );
                    })}
                  </nav>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Institutional Footer */}
      {(!collapsed || isMobile) && (
        <div className="mx-3 mt-6 p-3 rounded-xl bg-[#E8F4ED]/70 border border-[#005929]/15">
          <p className="text-[11px] font-bold text-[#005929]">YPI THI</p>
          <p className="text-[10px] text-[#6B7280] mt-0.5 leading-relaxed italic">
            &ldquo;Berakar Iman, Bertumbuh Ilmu, Berdampak Mulia.&rdquo;
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white border-r border-[#E5E7EB] py-3 transition-all duration-200 shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full py-3 shadow-2xl overflow-y-auto z-10">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
