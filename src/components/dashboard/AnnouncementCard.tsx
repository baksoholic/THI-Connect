import React from "react";
import { Bell } from "lucide-react";
import DashboardSectionHeader from "./DashboardSectionHeader";
import EmptyState from "./EmptyState";

export interface ReminderItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string | Date;
}

export default function AnnouncementCard({ reminders }: { reminders: ReminderItem[] }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs space-y-4">
      <DashboardSectionHeader
        title="Pengingat & Notifikasi"
        subtitle="Batas waktu pelaporan, approval, dan pengumuman sistem"
        icon={Bell}
      />

      {reminders.length === 0 ? (
        <EmptyState
          title="Tidak ada pengingat aktif"
          description="Semua notifikasi persetujuan dan pengisian KPI telah Anda tindak lanjuti."
          icon={Bell}
        />
      ) : (
        <div className="space-y-2.5">
          {reminders.map((r) => (
            <div
              key={r.id}
              className={`p-3 rounded-xl border text-xs transition-colors ${
                r.isRead
                  ? "bg-[#F5F7F6]/60 border-[#E5E7EB]"
                  : "bg-[#E8F4ED]/60 border-[#005929]/20"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[#1F2937]">{r.title}</p>
                {!r.isRead && (
                  <span className="w-2 h-2 rounded-full bg-[#005929] shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#6B7280] mt-1 leading-relaxed">{r.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
