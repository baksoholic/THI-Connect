"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ChevronRight, ChevronLeft, Sparkles, Users } from "lucide-react";

interface MoodOption {
  key: "VERY_HAPPY" | "HAPPY" | "NEUTRAL" | "TIRED" | "STRESSED";
  emoji: string;
  label: string;
  badgeClass: string;
  barColor: string;
}

const MOOD_OPTIONS: MoodOption[] = [
  {
    key: "VERY_HAPPY",
    emoji: "😄",
    label: "Sangat Senang",
    badgeClass: "bg-emerald-50 border-emerald-300 text-emerald-800",
    barColor: "#16A34A",
  },
  {
    key: "HAPPY",
    emoji: "🙂",
    label: "Baik / Semangat",
    badgeClass: "bg-[#E8F4ED] border-[#087A50]/30 text-[#005929]",
    barColor: "#087A50",
  },
  {
    key: "NEUTRAL",
    emoji: "😐",
    label: "Biasa Saja",
    badgeClass: "bg-amber-50 border-amber-200 text-amber-800",
    barColor: "#D6AD50",
  },
  {
    key: "TIRED",
    emoji: "😴",
    label: "Lelah",
    badgeClass: "bg-sky-50 border-sky-200 text-sky-800",
    barColor: "#3B82F6",
  },
  {
    key: "STRESSED",
    emoji: "😣",
    label: "Kurang Fit / Stres",
    badgeClass: "bg-rose-50 border-rose-200 text-rose-800",
    barColor: "#DC2626",
  },
];

interface MoodPayload {
  todayDate: string;
  myMood: { id: string; mood: string; note?: string | null } | null;
  totalCount: number;
  counts: Record<string, number>;
  recentMoods: Array<{
    id: string;
    mood: string;
    note?: string | null;
    userName: string;
    unitCode?: string | null;
    updatedAt: string;
  }>;
}

export default function MoodTrackerWidget({ userName }: { userName: string }) {
  const [data, setData] = useState<MoodPayload | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [isHiddenRight, setIsHiddenRight] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [animatingKey, setAnimatingKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [note, setNote] = useState("");

  const fetchMoods = useCallback(async () => {
    try {
      const res = await fetch("/api/moods");
      if (res.ok) {
        const json: MoodPayload = await res.json();
        setData(json);
        if (!json.myMood) {
          setShowPopup(true);
        }
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchMoods();
  }, [fetchMoods]);

  // Auto-hide panel rekap mood ke kanan setelah 3 detik (dijeda saat cursor berada di atas panel)
  useEffect(() => {
    if (!data || showPopup || isHiddenRight || isHovered) return;
    const timer = setTimeout(() => {
      setIsHiddenRight(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, [data, showPopup, isHiddenRight, isHovered]);

  const handleSelectMood = async (moodKey: MoodOption["key"]) => {
    if (isSaving) return;
    setAnimatingKey(moodKey);
    setIsSaving(true);

    try {
      const res = await fetch("/api/moods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood: moodKey, note }),
      });

      if (res.ok) {
        const json: MoodPayload = await res.json();
        // Biarkan animasi lucu selesai sejenak sebelum menutup popup
        setTimeout(() => {
          setData(json);
          setShowPopup(false);
          setAnimatingKey(null);
          setIsSaving(false);
        }, 600);
      } else {
        setAnimatingKey(null);
        setIsSaving(false);
      }
    } catch {
      setAnimatingKey(null);
      setIsSaving(false);
    }
  };

  const myCurrentOption = MOOD_OPTIONS.find((m) => m.key === data?.myMood?.mood);
  const total = data?.totalCount || 0;

  return (
    <>
      {/* 1. POP-UP WAJIB SAAT LOGIN (JIKA HARI INI BELUM PILIH MOOD) */}
      {showPopup && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <div className="max-w-lg w-full bg-white rounded-3xl shadow-2xl border border-[#E5E7EB] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-[#005929] to-[#087A50] px-6 py-5 text-white text-center relative">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#D6AD50]" />
                Check-in Mood Harian
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold">
                Assalamu&apos;alaikum, {userName}!
              </h2>
              <p className="text-xs text-emerald-100 mt-1">
                Bagaimana perasaan / suasana hati Anda hari ini? Klik salah satu emoticon di bawah untuk melanjutkan.
              </p>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-5 gap-2 sm:gap-3">
                {MOOD_OPTIONS.map((opt) => {
                  const isAnimating = animatingKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSelectMood(opt.key)}
                      className={`group flex flex-col items-center justify-center p-3 rounded-2xl border transition-all duration-200 cursor-pointer ${
                        isAnimating
                          ? "bg-[#E8F4ED] border-[#005929] ring-2 ring-[#005929]/30 shadow-md"
                          : "bg-[#F5F7F6] border-[#E5E7EB] hover:bg-[#E8F4ED]/70 hover:border-[#005929]/50 hover:-translate-y-1 hover:shadow-md"
                      }`}
                    >
                      <span
                        className={`text-3xl sm:text-4xl select-none transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-6 ${
                          isAnimating ? "animate-mood-pop" : ""
                        }`}
                      >
                        {opt.emoji}
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-bold text-[#1F2937] mt-2 text-center leading-tight">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={120}
                  placeholder="Catatan singkat hari ini (opsional, misal: Siap rapat koordinasi!)"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                />
              </div>

              <p className="text-[11px] text-center text-[#6B7280]">
                Pilihan mood Anda tercatat dalam rekap harian tim YPI THI.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. FLOATING REKAP MOOD HARIAN DI SISI KANAN (AUTO-HIDE 3 DETIK & BISA DISEMBUNYIKAN) */}
      {data && (
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`fixed right-0 top-1/2 -translate-y-1/2 z-40 transition-transform duration-300 ease-in-out flex items-center ${
            isHiddenRight ? "translate-x-[calc(100%-36px)]" : "translate-x-0"
          }`}
        >
          {/* Handle / Toggle Tab ke Kanan */}
          <button
            type="button"
            onClick={() => setIsHiddenRight((v) => !v)}
            title={isHiddenRight ? "Tampilkan Rekap Mood Hari Ini" : "Sembunyikan ke Kanan"}
            className="flex flex-col items-center justify-center gap-1 w-9 py-3 bg-[#005929] hover:bg-[#087A50] text-white rounded-l-2xl shadow-lg border border-r-0 border-[#005929] cursor-pointer"
          >
            <span className="text-base leading-none animate-mood-float">
              {myCurrentOption?.emoji || "😊"}
            </span>
            {isHiddenRight ? (
              <ChevronLeft className="w-4 h-4 text-[#D6AD50]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#D6AD50]" />
            )}
          </button>

          {/* Panel Rekap Mood 1 Hari */}
          <div className="w-64 bg-white/95 backdrop-blur-md border border-r-0 border-[#E5E7EB] rounded-l-none shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
              <div>
                <p className="text-xs font-extrabold text-[#005929]">Mood Pegawai Hari Ini</p>
                <p className="text-[10px] text-[#6B7280] flex items-center gap-1 mt-0.5">
                  <Users className="w-3 h-3" />
                  {total} pegawai check-in ({data.todayDate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPopup(true)}
                className="text-[10px] font-bold text-[#087A50] hover:underline"
                title="Ubah Mood Anda"
              >
                Ubah
              </button>
            </div>

            {/* Rekap Emoticon 1 Hari */}
            <div className="space-y-2">
              {MOOD_OPTIONS.map((opt) => {
                const count = data.counts?.[opt.key] || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                const isMine = data.myMood?.mood === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelectMood(opt.key)}
                    title={`Klik untuk ganti mood ke ${opt.label}`}
                    className={`w-full text-left p-1.5 rounded-xl transition-colors border ${
                      isMine
                        ? "bg-[#E8F4ED]/80 border-[#005929]/30"
                        : "bg-transparent border-transparent hover:bg-[#F5F7F6]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-semibold text-[#1F2937]">
                        <span
                          className={`text-base inline-block ${
                            animatingKey === opt.key ? "animate-mood-pop" : ""
                          }`}
                        >
                          {opt.emoji}
                        </span>
                        <span className="truncate max-w-[110px]">{opt.label}</span>
                      </span>
                      <span className="font-bold text-[#005929] tabular-nums">
                        {count}{" "}
                        <span className="text-[10px] font-normal text-[#6B7280]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#F5F7F6] rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: opt.barColor }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {data.recentMoods.length > 0 && (
              <div className="pt-2 border-t border-[#E5E7EB]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] mb-1.5">
                  Terbaru Hari Ini
                </p>
                <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                  {data.recentMoods.slice(0, 4).map((rm) => {
                    const opt = MOOD_OPTIONS.find((m) => m.key === rm.mood);
                    return (
                      <div
                        key={rm.id}
                        className="flex items-center justify-between text-[10px] text-[#1F2937]"
                      >
                        <span className="truncate max-w-[155px]">
                          {opt?.emoji} {rm.userName}
                        </span>
                        {rm.unitCode && (
                          <span className="font-mono text-[9px] text-[#6B7280] bg-[#F5F7F6] px-1 rounded">
                            {rm.unitCode}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
