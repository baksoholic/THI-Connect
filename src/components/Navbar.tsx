"use client";

import React from "react";
import { signOut } from "next-auth/react";
import { LogOut, User as UserIcon, Shield, Building2 } from "lucide-react";
import NotificationDropdown from "./NotificationDropdown";
import { SessionUser } from "@/types";

interface NavbarProps {
  user: SessionUser;
}

export default function Navbar({ user }: NavbarProps) {
  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPERADMIN":
        return "bg-rose-100 text-rose-800 border-rose-200";
      case "YAYASAN":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "KEPALA_BIDANG":
        return "bg-sky-100 text-sky-800 border-sky-200";
      case "KEPALA_UNIT":
      default:
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "SUPERADMIN":
        return "Superadmin";
      case "YAYASAN":
        return "Pengurus Yayasan (Read-Only)";
      case "KEPALA_BIDANG":
        return "Kepala Bidang";
      case "KEPALA_UNIT":
      default:
        return "Kepala Unit";
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#005929] to-[#00834A] flex items-center justify-center text-white font-black text-lg shadow-md border border-[#C6A15B]/40">
              THI
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-[#005929] leading-tight tracking-tight">
                THI CONNECT
              </h1>
              <p className="text-[11px] text-gray-500 font-medium">
                Persuratan, Laporan & KPI Tracking — YPI THI
              </p>
            </div>
          </div>

          {/* User Profile, Badges, & Actions */}
          <div className="flex items-center gap-3 sm:gap-5">
            {/* Role & Unit Badges */}
            <div className="hidden md:flex flex-col items-end">
              <span className="text-sm font-semibold text-gray-800">{user.name}</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${getRoleBadge(
                    user.role
                  )} flex items-center gap-1`}
                >
                  <Shield className="w-3 h-3" />
                  {getRoleLabel(user.role)}
                </span>
                {user.unitCode && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200 flex items-center gap-1">
                    <Building2 className="w-3 h-3" />
                    {user.unitCode}
                  </span>
                )}
              </div>
            </div>

            {/* Notification Dropdown */}
            <NotificationDropdown />

            {/* Logout Button */}
            <button
              onClick={async () => {
                await signOut({ redirect: false });
                window.location.href = `${window.location.origin}/login`;
              }}
              className="p-2 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold"
              title="Keluar dari Sistem"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
