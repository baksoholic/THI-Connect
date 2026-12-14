"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  List,
  LayoutGrid,
  Clock,
  Building2,
  Edit3,
  Trash2,
  X,
  Search,
  RefreshCw,
  ExternalLink,
  Globe,
} from "lucide-react";
import { SessionUser } from "@/types";

interface AcademicEvent {
  id: string;
  source?: string;
  title: string;
  description?: string | null;
  category: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
  unitId?: string | null;
  periodId?: string | null;
  createdById?: string | null;
  unit?: { id: string; code: string; name: string } | null;
  period?: { id: string; name: string; label: string } | null;
}

const CATEGORY_META: Record<string, { label: string; badge: string; dot: string }> = {
  KEGIATAN_AKADEMIK: {
    label: "Kegiatan Akademik",
    badge: "bg-[#E8F4ED] text-[#005929] border-[#005929]/20",
    dot: "bg-[#005929]",
  },
  LIBUR_NASIONAL: {
    label: "Libur Nasional",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-600",
  },
  LIBUR_SEKOLAH: {
    label: "Libur Sekolah",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  UJIAN_ASESMEN: {
    label: "Ujian & Asesmen",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-600",
  },
  RAPOR_WISUDA: {
    label: "Rapor & Wisuda",
    badge: "bg-emerald-50 text-[#087A50] border-emerald-200",
    dot: "bg-[#087A50]",
  },
  RAPAT_YAYASAN: {
    label: "Rapat Yayasan",
    badge: "bg-amber-50 text-[#9A7420] border-[#D6AD50]/40",
    dot: "bg-[#D6AD50]",
  },
  DEADLINE_KPI: {
    label: "Deadline KPI",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-600",
  },
  LAINNYA: {
    label: "Lainnya",
    badge: "bg-gray-100 text-gray-700 border-gray-200",
    dot: "bg-gray-500",
  },
};

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function AcademicCalendarPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [units, setUnits] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [periods, setPeriods] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [search, setSearch] = useState("");

  // Selected event modal
  const [selectedEvent, setSelectedEvent] = useState<AcademicEvent | null>(null);

  // Create / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "KEGIATAN_AKADEMIK",
    startDate: "",
    endDate: "",
    unitId: "",
    periodId: "",
  });

  // Google Calendar Sync modal (Superadmin)
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleCalendarUrl, setGoogleCalendarUrl] = useState("");
  const [googleHolidayEnabled, setGoogleHolidayEnabled] = useState(true);
  const [isSyncingGoogle, setIsSyncingGoogle] = useState(false);

  const fetchCalendar = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter) params.set("category", categoryFilter);
      if (unitFilter) params.set("unitId", unitFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/academic-calendar?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setEvents(json.events || []);
        setUnits(json.units || []);
        setPeriods(json.periods || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [categoryFilter, unitFilter, search]);

  useEffect(() => {
    fetchCalendar();
    fetch("/api/academic-calendar/google-sync")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res) {
          setGoogleCalendarUrl(res.googleCalendarUrl || "");
          setGoogleHolidayEnabled(res.googleHolidayEnabled !== false);
        }
      })
      .catch(() => {});
  }, [fetchCalendar]);

  const handleSyncGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSyncingGoogle(true);
    try {
      const res = await fetch("/api/academic-calendar/google-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleCalendarUrl,
          googleHolidayEnabled,
        }),
      });
      const json = await res.json();
      alert(json.message || "Sinkronisasi selesai.");
      if (res.ok) {
        setShowGoogleModal(false);
        fetchCalendar();
      }
    } catch {
      alert("Gagal menghubungi server sinkronisasi Google Calendar.");
    } finally {
      setIsSyncingGoogle(false);
    }
  };

  const buildGoogleCalendarAddUrl = (ev: AcademicEvent) => {
    const start = new Date(ev.startDate).toISOString().slice(0, 10).replace(/-/g, "");
    const endDateObj = new Date(ev.endDate);
    endDateObj.setDate(endDateObj.getDate() + 1);
    const end = endDateObj.toISOString().slice(0, 10).replace(/-/g, "");
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: ev.title,
      dates: `${start}/${end}`,
      details: ev.description || "Agenda Kalender Akademik YPI Tunas Harapan Ilahi",
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  if (!user) return null;

  const canManage =
    user.role === "SUPERADMIN" || user.role === "KEPALA_BIDANG" || user.role === "KEPALA_UNIT";

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells: Array<Date | null> = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(new Date(year, month, d));

  const getEventsForDate = (date: Date) => {
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime();

    return events.filter((ev) => {
      const s = new Date(ev.startDate).getTime();
      const e = new Date(ev.endDate).getTime();
      return s <= dayEnd && e >= dayStart;
    });
  };

  const openCreateModal = (presetDate?: Date) => {
    const dateStr = (presetDate || new Date()).toISOString().slice(0, 10);
    const activePeriod = periods.find((p) => p.isActive);
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      category: "KEGIATAN_AKADEMIK",
      startDate: dateStr,
      endDate: dateStr,
      unitId: user.role === "SUPERADMIN" ? "" : user.unitId || "",
      periodId: activePeriod?.id || "",
    });
    setShowFormModal(true);
  };

  const openEditModal = (ev: AcademicEvent) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      description: ev.description || "",
      category: ev.category,
      startDate: ev.startDate.slice(0, 10),
      endDate: ev.endDate.slice(0, 10),
      unitId: ev.unitId || "",
      periodId: ev.periodId || "",
    });
    setSelectedEvent(null);
    setShowFormModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/academic-calendar", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Gagal menyimpan agenda.");
      } else {
        setShowFormModal(false);
        fetchCalendar();
      }
    } catch {
      alert("Terjadi kesalahan saat menyimpan agenda.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus agenda kalender akademik ini?")) return;
    try {
      const res = await fetch(`/api/academic-calendar?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setSelectedEvent(null);
        fetchCalendar();
      } else {
        const json = await res.json();
        alert(json.message || "Gagal menghapus agenda.");
      }
    } catch {
      alert("Terjadi kesalahan.");
    }
  };

  const nowTs = Date.now() - 24 * 60 * 60 * 1000;
  const upcomingEvents = events.filter((e) => new Date(e.endDate).getTime() >= nowTs).slice(0, 6);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-[#005929]" />
            Kalender Akademik YPI THI
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Jadwal kegiatan akademik, ujian, hari libur, rapat yayasan, dan deadline pelaporan KPI seluruh unit.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === "calendar"
                  ? "bg-[#005929] text-white"
                  : "text-[#6B7280] hover:text-[#1F2937]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kalender
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === "list"
                  ? "bg-[#005929] text-white"
                  : "text-[#6B7280] hover:text-[#1F2937]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Daftar Agenda
            </button>
          </div>

          {user.role === "SUPERADMIN" && (
            <button
              type="button"
              onClick={() => setShowGoogleModal(true)}
              className="px-3.5 py-2 bg-white border border-[#E5E7EB] hover:border-[#005929] text-[#1F2937] hover:text-[#005929] text-xs font-semibold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Globe className="w-4 h-4 text-[#3B82F6]" />
              Google Calendar &amp; Libur Nasional
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="px-4 py-2 bg-[#005929] hover:bg-[#087A50] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4 text-[#D6AD50]" />
              Tambah Agenda
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
          >
            <option value="">Semua Kategori Agenda</option>
            {Object.entries(CATEGORY_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
          >
            <option value="">Semua Unit / Yayasan</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari judul atau keterangan agenda..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-[#F5F7F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Calendar / List Panel */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E7EB] shadow-xs p-4 sm:p-6">
          {viewMode === "calendar" ? (
            <div className="space-y-4">
              {/* Month Navigation */}
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#1F2937]">
                  {MONTH_NAMES[month]} {year}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                    className="p-2 rounded-xl border border-[#E5E7EB] hover:bg-[#F5F7F6] text-[#1F2937]"
                    title="Bulan Sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentDate(new Date())}
                    className="px-3 py-1.5 rounded-xl border border-[#E5E7EB] hover:bg-[#E8F4ED] text-xs font-semibold text-[#005929]"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                    className="p-2 rounded-xl border border-[#E5E7EB] hover:bg-[#F5F7F6] text-[#1F2937]"
                    title="Bulan Berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#6B7280] uppercase pb-1">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cellDate, idx) => {
                  if (!cellDate) {
                    return <div key={`empty-${idx}`} className="min-h-[82px] rounded-xl bg-[#F5F7F6]/40" />;
                  }
                  const dayEvents = getEventsForDate(cellDate);
                  const today = new Date();
                  const isToday =
                    cellDate.getDate() === today.getDate() &&
                    cellDate.getMonth() === today.getMonth() &&
                    cellDate.getFullYear() === today.getFullYear();

                  return (
                    <div
                      key={cellDate.toISOString()}
                      onClick={() => canManage && openCreateModal(cellDate)}
                      className={`min-h-[88px] p-1.5 rounded-xl border transition-colors flex flex-col gap-1 ${
                        isToday
                          ? "border-[#005929] bg-[#E8F4ED]/40"
                          : "border-[#E5E7EB] bg-white hover:bg-[#F5F7F6]/60"
                      } ${canManage ? "cursor-pointer" : ""}`}
                    >
                      <span
                        className={`text-[11px] font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                          isToday ? "bg-[#005929] text-white" : "text-[#1F2937]"
                        }`}
                      >
                        {cellDate.getDate()}
                      </span>

                      <div className="space-y-0.5 overflow-hidden">
                        {dayEvents.slice(0, 2).map((ev) => {
                          const meta = CATEGORY_META[ev.category] || CATEGORY_META.LAINNYA;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(ev);
                              }}
                              className={`w-full text-left text-[10px] font-semibold px-1.5 py-0.5 rounded border truncate ${meta.badge}`}
                              title={ev.title}
                            >
                              {ev.title}
                            </button>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <span className="block text-[9px] font-bold text-[#005929] px-1">
                            +{dayEvents.length - 2} lainnya
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#1F2937]">
                Seluruh Agenda Akademik ({events.length})
              </h2>
              {isLoading ? (
                <p className="text-xs text-[#6B7280] py-8 text-center">Memuat agenda...</p>
              ) : events.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-8 text-center">
                  Belum ada agenda sesuai filter.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {events.map((ev) => {
                    const meta = CATEGORY_META[ev.category] || CATEGORY_META.LAINNYA;
                    return (
                      <div
                        key={ev.id}
                        onClick={() => setSelectedEvent(ev)}
                        className="py-3 flex items-start justify-between gap-3 cursor-pointer hover:bg-[#F5F7F6]/60 px-2 rounded-xl transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                            {ev.unit && (
                              <span className="text-[10px] font-mono text-[#6B7280] bg-[#F5F7F6] px-2 py-0.5 rounded">
                                {ev.unit.name}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-[#1F2937]">{ev.title}</p>
                          {ev.description && (
                            <p className="text-[11px] text-[#6B7280] line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </div>
                        <div className="text-right text-[11px] text-[#6B7280] shrink-0">
                          {new Date(ev.startDate).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Upcoming Events Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#1F2937] flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
              <Clock className="w-4 h-4 text-[#005929]" />
              Agenda Terdekat
            </h3>

            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-4 text-center">
                Tidak ada agenda mendatang.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((ev) => {
                  const meta = CATEGORY_META[ev.category] || CATEGORY_META.LAINNYA;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="w-full text-left p-3 rounded-xl border border-[#E5E7EB] hover:border-[#005929]/40 hover:bg-[#E8F4ED]/30 transition-all space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#1F2937]">
                          <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                        <span className="text-[10px] font-semibold text-[#005929]">
                          {new Date(ev.startDate).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#1F2937]">{ev.title}</p>
                      <p className="text-[10px] text-[#6B7280] flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {ev.unit ? ev.unit.name : "Seluruh Unit YPI THI"}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail Agenda */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-[#E5E7EB] max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Detail Agenda Kalender Akademik</h3>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    (CATEGORY_META[selectedEvent.category] || CATEGORY_META.LAINNYA).badge
                  }`}
                >
                  {(CATEGORY_META[selectedEvent.category] || CATEGORY_META.LAINNYA).label}
                </span>
                {selectedEvent.source === "GOOGLE_HOLIDAY" && (
                  <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Libur Nasional (Google)
                  </span>
                )}
                {selectedEvent.source === "GOOGLE_CALENDAR" && (
                  <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Google Calendar
                  </span>
                )}
              </div>
              <h4 className="text-base font-extrabold text-[#1F2937]">{selectedEvent.title}</h4>
              <p className="text-[#6B7280]">
                <strong>Tanggal:</strong>{" "}
                {new Date(selectedEvent.startDate).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}{" "}
                –{" "}
                {new Date(selectedEvent.endDate).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="text-[#6B7280]">
                <strong>Cakupan:</strong>{" "}
                {selectedEvent.unit ? selectedEvent.unit.name : "Seluruh Unit YPI THI"}
              </p>
              {selectedEvent.description && (
                <div className="p-3 rounded-xl bg-[#F5F7F6] border border-[#E5E7EB] text-[#1F2937] leading-relaxed">
                  {selectedEvent.description}
                </div>
              )}

              <div className="pt-2">
                <a
                  href={buildGoogleCalendarAddUrl(selectedEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Tambahkan ke Google Calendar Saya
                </a>
              </div>

              {(user.role === "SUPERADMIN" ||
                (canManage && selectedEvent.createdById === user.id)) && (
                <div className="pt-3 flex justify-end gap-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedEvent)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#E8F4ED] text-[#005929] flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedEvent.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Agenda */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-[#E5E7EB] max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingId ? "Edit Agenda Kalender Akademik" : "Tambah Agenda Kalender Akademik"}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">Judul Agenda *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Rapat Kerja Awal Tahun Pelajaran"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1F2937] mb-1">Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white"
                  >
                    {Object.entries(CATEGORY_META).map(([k, m]) => (
                      <option key={k} value={k}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#1F2937] mb-1">Unit / Cakupan</label>
                  <select
                    value={form.unitId}
                    onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                    disabled={user.role !== "SUPERADMIN"}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white disabled:bg-gray-100"
                  >
                    <option value="">Seluruh Unit YPI THI</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1F2937] mb-1">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1F2937] mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">Keterangan</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Rincian kegiatan atau catatan penting..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-[#6B7280] hover:bg-[#F5F7F6]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl font-bold text-white bg-[#005929] hover:bg-[#087A50] disabled:opacity-50"
                >
                  {isSaving ? "Menyimpan..." : "Simpan Agenda"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Integrasi Google Calendar & Libur Nasional (Superadmin) */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-[#E5E7EB] max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#D6AD50]" />
                Integrasi Google Calendar &amp; Libur Nasional
              </h3>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSyncGoogle} className="p-5 space-y-4 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#E8F4ED]/60 border border-[#005929]/20 cursor-pointer">
                <input
                  type="checkbox"
                  checked={googleHolidayEnabled}
                  onChange={(e) => setGoogleHolidayEnabled(e.target.checked)}
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#005929] block">
                    Sinkronkan Kalender Libur Nasional Indonesia (Google)
                  </span>
                  <span className="text-[11px] text-[#6B7280]">
                    Menarik jadwal hari libur nasional resmi Indonesia langsung dari Google Calendar (`id.indonesian#holiday`).
                  </span>
                </div>
              </label>

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">
                  Google Calendar ID atau URL iCal (.ics) Yayasan (Opsional)
                </label>
                <input
                  type="text"
                  value={googleCalendarUrl}
                  onChange={(e) => setGoogleCalendarUrl(e.target.value)}
                  placeholder="https://calendar.google.com/calendar/ical/.../basic.ics atau ID kalender"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-[11px]"
                />
                <p className="text-[10px] text-[#6B7280] mt-1 leading-relaxed">
                  Buka Google Calendar &rarr; Setelan Kalender &rarr; Integrasikan Kalender &rarr; salin <strong>Alamat rahasia dalam format iCal</strong> atau <strong>ID Kalender</strong> (jika kalender bersifat publik).
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-[#6B7280] hover:bg-[#F5F7F6]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={isSyncingGoogle}
                  className="px-4 py-2 rounded-xl font-bold text-white bg-[#005929] hover:bg-[#087A50] flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGoogle ? "animate-spin" : ""}`} />
                  {isSyncingGoogle ? "Menyinkronkan..." : "Simpan & Sinkronkan Sekarang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
