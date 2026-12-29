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
  Wallet,
} from "lucide-react";
import ThiConnectLogo from "./ThiConnectLogo";
import { canAccessHouseholdFinance } from "@/lib/householdFinanceCatalog";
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
        {
          name: "Keuangan Kerumahtanggaan",
          href: "/dashboard/household-finance",
          icon: Wallet,
          show: canAccessHouseholdFinance(user),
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
            collapsed && !isMobile ? "justify-center px-1.5" : "justify-between px-3"
          } py-2.5 border-b border-border gap-1.5`}
        >
          <Link
            href="/dashboard"
            className={`flex items-center min-w-0 ${
              collapsed && !isMobile ? "flex-col gap-1" : "gap-2"
            }`}
          >
            <div
              className={`flex items-center shrink-0 rounded-xl bg-white/95 dark:bg-white shadow-[0_4px_14px_rgba(0,89,41,0.14)] border border-gold/40 ${
                collapsed && !isMobile ? "flex-col gap-1 p-1" : "gap-1.5 px-1.5 py-1"
              }`}
            >
              <img
                src="/logo-thi.png"
                alt="Logo YPI Tunas Harapan Ilahi"
                className={`${collapsed && !isMobile ? "w-6 h-6" : "w-7 h-7"} object-contain`}
              />
              <span
                className={`${
                  collapsed && !isMobile ? "w-5 h-px" : "w-px h-5"
                } bg-emerald-900/15 shrink-0`}
              />
              <ThiConnectLogo
                className={`${collapsed && !isMobile ? "w-5 h-5" : "w-6 h-6"} shrink-0`}
              />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-brand tracking-tight truncate">
                  THI Connect
                </p>
                <p className="text-[10px] font-medium text-muted-foreground truncate">
                  YPI Tunas Harapan Ilahi
                </p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-xl text-muted-foreground hover:bg-brand-soft/60"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden md:flex p-1.5 rounded-xl text-muted-foreground hover:text-brand hover:bg-brand-soft transition-colors"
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
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.16em] hover:text-brand transition-colors"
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
                            } py-2 rounded-xl text-xs font-medium text-foreground hover:text-brand hover:bg-brand-soft/60 transition-all`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 shrink-0 text-brand" />
                              {(!collapsed || isMobile) && (
                                <span className="truncate">{item.name}</span>
                              )}
                            </span>
                            {(!collapsed || isMobile) && (
                              <ExternalLink className="w-3 h-3 shrink-0 text-muted-foreground" />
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
                              ? "bg-gradient-to-r from-[#005929] to-[#107c41] dark:from-emerald-400 dark:to-emerald-300 text-white dark:!text-emerald-950 font-bold shadow-[0_6px_18px_rgba(0,89,41,0.22)]"
                              : "text-foreground hover:text-brand hover:bg-brand-soft/60"
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? "text-[#fbbf24] dark:!text-emerald-950" : "text-muted-foreground"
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
        <div className="mx-3 mt-6 p-3 rounded-xl glass">
          <p className="overline-label">YPI THI</p>
          <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed italic">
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
        className={`hidden md:flex flex-col bg-sidebar backdrop-blur-2xl border-r border-border py-3 transition-all duration-200 shrink-0 sticky top-0 h-screen overflow-y-auto ${
          collapsed ? "w-[74px]" : "w-68"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer (Sheet) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] glass-strong h-full py-3 shadow-2xl overflow-y-auto z-10 border-r border-border">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
