"use client";

import React, { useState, useEffect } from "react";
import { Moon, GlassWater, X } from "lucide-react";

const DISMISS_KEY = "thi_connect_lembur_dismissed";

export default function LateNightReminder() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissedDate = sessionStorage.getItem(DISMISS_KEY);
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const hour = now.getHours();

      // Mode Lembur aktif jika pengunjung membuka website lewat tengah malam (00:00 - 04:59)
      if (hour >= 0 && hour < 5 && dismissedDate !== todayStr) {
        setVisible(true);
      }
    } catch {
      // ignore storage error
    }
  }, []);

  const handleClose = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, new Date().toISOString().slice(0, 10));
    } catch {
      // ignore
    }
  };

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[60] max-w-xs w-[calc(100vw-2rem)] bg-slate-900/95 backdrop-blur-xl text-white rounded-2xl shadow-2xl border border-indigo-400/30 p-4 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/30 to-sky-500/30 border border-indigo-300/30 flex items-center justify-center shrink-0 relative">
        <GlassWater className="w-5 h-5 text-sky-300" />
        <Moon className="w-3 h-3 text-amber-300 absolute -top-1 -right-1" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            🌙 Mode Lembur
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-0.5 rounded-lg transition-colors"
            aria-label="Tutup pengingat mode lembur"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-xs text-slate-100 mt-1 leading-relaxed">
          Sudah malam, jangan lupa tidur dan perbanyak minum air putih 🛏️🥤
        </p>
      </div>
    </div>
  );
}
