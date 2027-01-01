"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { MotionConfig } from "motion/react";
import LateNightReminder from "./LateNightReminder";
import { Toaster } from "./ui/sonner";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <MotionConfig reducedMotion="user">
        {children}
        <LateNightReminder />
        <Toaster />
      </MotionConfig>
    </SessionProvider>
  );
}
