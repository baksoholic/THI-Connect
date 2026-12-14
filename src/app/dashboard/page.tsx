"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Inbox,
  Send,
  ClipboardList,
  Target,
  FileText,
  ArrowRight,
  Calendar,
  Building2,
  Shield,
  FolderLock,
} from "lucide-react";
import DocumentTable from "@/components/DocumentTable";
import UploadDocumentModal from "@/components/UploadDocumentModal";
import DashboardMetricCard from "@/components/dashboard/DashboardMetricCard";
import QuickActionCard from "@/components/dashboard/QuickActionCard";
import CorrespondenceStatusChart from "@/components/dashboard/CorrespondenceStatusChart";
import KPITrendChart from "@/components/dashboard/KPITrendChart";
import KPIProgressCard from "@/components/dashboard/KPIProgressCard";
import UnitPerformanceTable from "@/components/dashboard/UnitPerformanceTable";
import ActivityTimeline from "@/components/dashboard/ActivityTimeline";
import AnnouncementCard from "@/components/dashboard/AnnouncementCard";
import { CardSkeleton, PanelSkeleton } from "@/components/dashboard/LoadingSkeleton";
import { DocumentItem, SessionUser } from "@/types";

export default function DashboardOverviewPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [overview, setOverview] = useState<any>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // Filters
  const [range, setRange] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [quarter, setQuarter] = useState(1);

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ range, quarter: String(quarter) });
      if (range === "custom" && customFrom && customTo) {
        params.set("from", customFrom);
        params.set("to", customTo);
      }

      const [ovRes, docRes] = await Promise.all([
        fetch(`/api/dashboard/overview?${params.toString()}`),
        fetch("/api/documents"),
      ]);

      if (ovRes.ok) {
        const ovJson = await ovRes.json();
        setOverview(ovJson);
      }
      if (docRes.ok) {
        const docJson = await docRes.json();
        setDocuments(docJson.data || []);
      }
    } catch (e) {
      console.error("Gagal memuat dashboard:", e);
    } finally {
      setIsLoading(false);
    }
  }, [range, customFrom, customTo, quarter]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  if (!user) return null;

  const isStaffTu = user.role === "STAFF_TU";
  const todayFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const getRoleDisplay = (role: string) => {
    switch (role) {
      case "SUPERADMIN":
        return "Super Administrator";
      case "YAYASAN":
        return user.subRole ? `Pengurus Yayasan (${user.subRole})` : "Pengurus Yayasan / BPH";
      case "KEPALA_BIDANG":
        return "Kepala Bidang";
      case "KEPALA_UNIT":
        return "Kepala Unit Sekolah";
      case "STAFF_TU":
        return "Staff TU Unit";
      default:
        return role;
    }
  };

  const metrics = overview?.metrics;
  const corr = overview?.correspondenceAnalytics;
  const kpi = overview?.kpiAnalytics;

  return (
    <div className="space-y-6 pb-8">
      {/* A. Welcome Section */}
      <section className="rounded-2xl bg-[#005929] thi-pattern text-white p-6 sm:p-7 shadow-sm border border-[#005929]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#E8F4ED]">
              <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-0.5 rounded-full">
                <Calendar className="w-3 h-3 text-[#D6AD50]" />
                {todayFormatted}
              </span>
              <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-0.5 rounded-full">
                <Shield className="w-3 h-3 text-[#D6AD50]" />
                {getRoleDisplay(user.role)}
              </span>
              {user.unitName && (
                <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-0.5 rounded-full">
                  <Building2 className="w-3 h-3 text-[#D6AD50]" />
                  {user.unitName}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight pt-1">
              Selamat Datang, {user.name}
            </h1>
            <p className="text-xs sm:text-sm text-[#E8F4ED]/90 max-w-2xl">
              Pantau aktivitas, kinerja, dan pencapaian organisasi dalam satu tempat.
            </p>
          </div>

          {overview?.activePeriod && !isStaffTu && (
            <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl px-4 py-2.5 shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-[#D6AD50] font-bold">
                Periode Pelaporan Aktif
              </p>
              <p className="text-xs font-bold text-white mt-0.5">
                {overview.activePeriod.label}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Quick Actions */}
      <QuickActionCard user={user} onOpenUpload={() => setIsUploadOpen(true)} />

      {/* B. Summary Metric Cards */}
      {isLoading && !overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <DashboardMetricCard
            title="Surat Masuk"
            value={metrics?.suratMasuk?.total ?? 0}
            subtitle={`${metrics?.suratMasuk?.unread ?? 0} belum ditandai diterima`}
            icon={Inbox}
            trendPct={metrics?.suratMasuk?.changePct ?? 0}
            trendLabel="vs periode lalu"
            sparkline={metrics?.suratMasuk?.sparkline}
            accent="green"
          />

          <DashboardMetricCard
            title="Surat Keluar"
            value={metrics?.suratKeluar?.total ?? 0}
            subtitle={`${metrics?.suratKeluar?.pendingApproval ?? 0} menunggu persetujuan`}
            icon={Send}
            trendPct={metrics?.suratKeluar?.changePct ?? 0}
            trendLabel="vs periode lalu"
            sparkline={metrics?.suratKeluar?.sparkline}
            accent="gold"
          />

          <DashboardMetricCard
            title="Tindak Lanjut"
            value={metrics?.tindakLanjut?.total ?? 0}
            subtitle={`${metrics?.tindakLanjut?.overdue ?? 0} melewati 7 hari • ${
              metrics?.tindakLanjut?.completionPct ?? 0
            }% selesai`}
            icon={ClipboardList}
            sparkline={metrics?.tindakLanjut?.sparkline}
            accent="amber"
          />

          {!isStaffTu ? (
            <DashboardMetricCard
              title="Capaian KPI"
              value={`${metrics?.kpiAchievement?.avgAchievement ?? 0}%`}
              subtitle={`${metrics?.kpiAchievement?.achievedCount ?? 0}/${
                metrics?.kpiAchievement?.totalKpis ?? 0
              } KPI tercapai • ${metrics?.kpiAchievement?.statusLabel || "-"}`}
              icon={Target}
              accent="emerald"
            />
          ) : (
            <DashboardMetricCard
              title="Dokumen Internal"
              value={documents.length}
              subtitle="Arsip internal unit terisolasi"
              icon={FolderLock}
              accent="blue"
            />
          )}
        </div>
      )}

      {/* C & E. Correspondence Analytics + KPI Progress Card */}
      {isLoading && !overview ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <PanelSkeleton />
          </div>
          <div className="lg:col-span-4">
            <PanelSkeleton />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={!isStaffTu ? "lg:col-span-8" : "lg:col-span-12"}>
            <CorrespondenceStatusChart
              incomingCount={corr?.incomingCount ?? 0}
              outgoingCount={corr?.outgoingCount ?? 0}
              otherCount={corr?.otherCount ?? 0}
              totalInRange={corr?.totalInRange ?? 0}
              statusDistribution={corr?.statusDistribution ?? []}
              range={range}
              onRangeChange={setRange}
              customFrom={customFrom}
              customTo={customTo}
              onCustomDateChange={(f, t) => {
                setCustomFrom(f);
                setCustomTo(t);
              }}
            />
          </div>

          {!isStaffTu && metrics?.kpiAchievement && (
            <div className="lg:col-span-4">
              <KPIProgressCard
                avgAchievement={metrics.kpiAchievement.avgAchievement}
                targetPct={metrics.kpiAchievement.targetPct}
                achievedCount={metrics.kpiAchievement.achievedCount}
                totalKpis={metrics.kpiAchievement.totalKpis}
                statusLabel={metrics.kpiAchievement.statusLabel}
              />
            </div>
          )}
        </div>
      )}

      {/* D & G. KPI Performance Analytics + Unit Performance Table (hidden for STAFF_TU) */}
      {!isStaffTu && kpi && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <KPITrendChart
              quarterlyTrends={kpi.quarterlyTrends || []}
              perspectiveStats={kpi.perspectiveStats || []}
              quarter={quarter}
              onQuarterChange={setQuarter}
            />
          </div>
          <div className="lg:col-span-7">
            <UnitPerformanceTable rows={kpi.unitPerformance || []} />
          </div>
        </div>
      )}

      {/* F & H. Recent Activities & Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ActivityTimeline activities={overview?.recentActivities || []} />
        </div>
        <div className="lg:col-span-5">
          <AnnouncementCard reminders={overview?.reminders || []} />
        </div>
      </div>

      {/* Latest Documents Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#005929]" />
            Dokumen Terbaru
          </h2>
          <Link
            href="/dashboard/documents"
            className="text-xs font-semibold text-[#005929] hover:text-[#087A50] flex items-center gap-1"
          >
            Lihat Semua Dokumen
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <DocumentTable
          documents={documents.slice(0, 6)}
          user={user}
          onRefresh={fetchDashboardData}
        />
      </div>

      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        user={user}
        onSuccess={fetchDashboardData}
      />
    </div>
  );
}
