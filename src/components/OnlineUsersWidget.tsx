"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Users, Circle } from "lucide-react";

interface OnlineUserItem {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: string;
  subRole?: string | null;
  unitCode?: string | null;
  unitName?: string | null;
  lastActiveAt: string | null;
  lastActivePath: string;
}

const AVATAR_RING_COLORS = [
  "bg-emerald-600 text-white ring-emerald-300/60",
  "bg-amber-600 text-white ring-amber-300/60",
  "bg-sky-600 text-white ring-sky-300/60",
  "bg-teal-600 text-white ring-teal-300/60",
  "bg-rose-600 text-white ring-rose-300/60",
  "bg-indigo-600 text-white ring-indigo-300/60",
];

function getAvatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_RING_COLORS[hash % AVATAR_RING_COLORS.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || "U").toUpperCase();
}

function formatPathLabel(path: string): string {
  if (path.startsWith("/dashboard/land-assets")) return "Peta Asset Tanah";
  if (path.startsWith("/dashboard/documents")) return "Manajemen Surat";
  if (path.startsWith("/dashboard/archive")) return "Arsip Global";
  if (path.startsWith("/dashboard/kpi/monitoring")) return "Input Realisasi KPI";
  if (path.startsWith("/dashboard/kpi/evaluation")) return "Penilaian KPI";
  if (path.startsWith("/dashboard/kpi/programs")) return "Program Kerja";
  if (path.startsWith("/dashboard/kpi/reports")) return "Laporan KPI";
  if (path.startsWith("/dashboard/kpi/master")) return "Master Data KPI";
  if (path.startsWith("/dashboard/kpi/organization")) return "Unit & Periode";
  if (path.startsWith("/dashboard/kpi")) return "Dashboard KPI";
  if (path.startsWith("/dashboard/calendar")) return "Kalender Akademik";
  if (path.startsWith("/dashboard/users")) return "Manajemen Pengguna";
  if (path.startsWith("/dashboard/settings")) return "Pengaturan Sistem";
  if (path.startsWith("/dashboard/logs")) return "Log Aktivitas";
  return "Dashboard Overview";
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Aktif";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return "Baru saja";
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  return `${Math.floor(diffSec / 60)} mnt lalu`;
}

export default function OnlineUsersWidget({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const pathname = usePathname();
  const [onlineUsers, setOnlineUsers] = useState<OnlineUserItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const sendHeartbeat = useCallback(async () => {
    try {
      const res = await fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname || "/dashboard" }),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.users)) {
          setOnlineUsers(json.users);
        }
      }
    } catch {
      // Abaikan gangguan jaringan sementara
    }
  }, [pathname]);

  useEffect(() => {
    sendHeartbeat();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
      }
    }, 25000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [sendHeartbeat]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const visibleAvatars = onlineUsers.slice(0, 4);
  const extraCount = Math.max(0, onlineUsers.length - visibleAvatars.length);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-2 px-2 py-1 rounded-xl border border-border bg-white/50 hover:bg-white/80 dark:bg-white/5 dark:hover:bg-white/10 transition-all"
        title={`${onlineUsers.length || 1} pengguna sedang online`}
        aria-label="Pengguna sedang online"
      >
        {/* Live green pulse */}
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>

        {/* Google Sheets style overlapping avatars */}
        <div className="flex items-center -space-x-2">
          {visibleAvatars.map((u) => (
            <div
              key={u.id}
              title={`${u.name} (${formatPathLabel(u.lastActivePath)})`}
              className={`w-6 h-6 rounded-full ring-2 ring-white dark:ring-emerald-950 flex items-center justify-center text-[10px] font-bold shadow-sm overflow-hidden ${getAvatarColor(
                u.id
              )}`}
            >
              {u.avatarUrl ? (
                <img
                  src={u.avatarUrl}
                  alt={u.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(u.name)
              )}
            </div>
          ))}
          {extraCount > 0 && (
            <div className="w-6 h-6 rounded-full ring-2 ring-white dark:ring-emerald-950 bg-brand-soft text-brand flex items-center justify-center text-[10px] font-bold">
              +{extraCount}
            </div>
          )}
        </div>

        <span className="hidden xl:inline text-[11px] font-semibold text-foreground tabular-nums">
          {onlineUsers.length || 1} online
        </span>
      </button>

      {/* Popover Daftar Pengguna Online */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 glass-strong rounded-2xl shadow-xl py-2.5 z-50">
          <div className="px-4 pb-2 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-brand" />
              <span className="overline-label">Sedang Online</span>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-soft text-brand tabular-nums">
              {onlineUsers.length} aktif
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-border/60">
            {onlineUsers.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                Memuat status pengguna online...
              </div>
            ) : (
              onlineUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <div
                    key={u.id}
                    className="px-4 py-2.5 flex items-center gap-3 hover:bg-brand-soft/40 transition-colors"
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden ${getAvatarColor(
                          u.id
                        )}`}
                      >
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(u.name)
                        )}
                      </div>
                      <Circle className="w-2.5 h-2.5 fill-emerald-500 text-white dark:text-emerald-950 absolute -bottom-0.5 -right-0.5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-bold text-foreground truncate">
                          {u.name}
                          {isSelf && (
                            <span className="ml-1 text-[10px] font-semibold text-brand">
                              (Anda)
                            </span>
                          )}
                        </p>
                        <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                          {formatRelativeTime(u.lastActiveAt)}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {u.role}
                        {u.subRole ? ` (${u.subRole})` : ""}
                        {u.unitName ? ` • ${u.unitName}` : ""}
                      </p>
                      <p className="text-[10px] font-medium text-brand truncate mt-0.5">
                        Membuka: {formatPathLabel(u.lastActivePath)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
