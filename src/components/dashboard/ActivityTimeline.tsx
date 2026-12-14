import React from "react";
import Link from "next/link";
import { Clock, ArrowRight } from "lucide-react";
import DashboardSectionHeader from "./DashboardSectionHeader";
import EmptyState from "./EmptyState";

export interface ActivityItem {
  id: string;
  description: string;
  userName: string;
  timestamp: string | Date;
  status: string;
  href: string;
}

export default function ActivityTimeline({ activities }: { activities: ActivityItem[] }) {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs space-y-4">
      <DashboardSectionHeader
        title="Aktivitas Terbaru"
        subtitle="Log persuratan, persetujuan, dan pembaruan KPI"
        icon={Clock}
      />

      {activities.length === 0 ? (
        <EmptyState
          title="Belum ada aktivitas terbaru"
          description="Aktivitas surat dan pembaruan KPI akan muncul di sini."
          icon={Clock}
        />
      ) : (
        <div className="space-y-3">
          {activities.slice(0, 6).map((act) => (
            <div
              key={act.id}
              className="flex items-start gap-3 pb-3 border-b border-[#E5E7EB]/60 last:border-b-0 last:pb-0"
            >
              <span className="w-2 h-2 rounded-full bg-[#087A50] mt-1.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[#1F2937] leading-snug">
                  {act.description}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-[#6B7280]">
                  <span className="font-semibold text-[#005929]">{act.userName}</span>
                  <span>&bull;</span>
                  <span>
                    {new Date(act.timestamp).toLocaleString("id-ID", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
              <Link
                href={act.href}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#005929] hover:bg-[#E8F4ED] shrink-0"
                title="Lihat detail"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
