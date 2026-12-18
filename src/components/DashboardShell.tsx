"use client";

import React, { useState, Suspense } from "react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import MoodTrackerWidget from "./MoodTrackerWidget";
import { SessionUser } from "@/types";

interface DashboardShellProps {
  user: SessionUser;
  children: React.ReactNode;
}

export default function DashboardShell({ user, children }: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F7F6] flex">
      <Suspense fallback={<div className="hidden md:block w-64 bg-white border-r border-[#E5E7EB]" />}>
        <Sidebar
          user={user}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
      </Suspense>

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar user={user} onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <MoodTrackerWidget userName={user.name} />
    </div>
  );
}
