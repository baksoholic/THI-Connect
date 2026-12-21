"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import LateNightReminder from "./LateNightReminder";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      {children}
      <LateNightReminder />
    </SessionProvider>
  );
}
