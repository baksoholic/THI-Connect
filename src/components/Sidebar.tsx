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
} from "lucide-react";
import { SessionUser } from "@/types";

interface SidebarProps {
  user: SessionUser;
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();

  const isSuperadmin = user.role === "SUPERADMIN";
  const isYayasan = user.role === "YAYASAN";

  const navigation = [
    {
      name: "Ringkasan Dashboard",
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

  return (
    <aside className="w-full md:w-64 bg-white border-r border-gray-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between">
      <div>
        <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Menu Utama
        </div>
        <nav className="space-y-1 mt-1">
          {navigation
            .filter((item) => item.show)
            .map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-emerald-50 text-emerald-800 font-semibold"
                      : "text-gray-600 hover:text-emerald-700 hover:bg-gray-50"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? "text-emerald-700" : "text-gray-400 group-hover:text-emerald-600"
                    }`}
                  />
                  {item.name}
                </Link>
              );
            })}
        </nav>
      </div>

      {/* Role Notice Card */}
      <div className="mt-8 p-3 rounded-xl bg-gray-50 border border-gray-100">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <ShieldAlert className="w-4 h-4 text-emerald-600" />
          Hak Akses Sistem
        </div>
        <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
          {isSuperadmin && "Anda login sebagai Superadmin: Memiliki kendali penuh atas pengguna, penugasan dokumen, approval, dan pengaturan Google OAuth/Drive."}
          {isYayasan && "Anda login sebagai Pengurus Yayasan: Memiliki akses Read-Only global untuk seluruh berkas persuratan."}
          {!isSuperadmin && !isYayasan && "Anda login sebagai Kepala Unit/Bidang: Hanya dapat mengelola dokumen milik sendiri dan yang ditugaskan."}
        </p>
      </div>
    </aside>
  );
}
