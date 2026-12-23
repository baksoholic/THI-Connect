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
    <div className="min-h-screen mesh-bg flex">
      <Suspense fallback={<div className="hidden md:block w-68 bg-sidebar backdrop-blur-2xl border-r border-border" />}>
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
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <MoodTrackerWidget userName={user.name} />
    </div>
  );
}
