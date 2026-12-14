import React from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export default function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
}: EmptyStateProps) {
  return (
    <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
      <div className="w-10 h-10 rounded-xl bg-[#F5F7F6] border border-[#E5E7EB] flex items-center justify-center text-[#6B7280] mb-2.5">
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-xs font-semibold text-[#1F2937]">{title}</p>
      {description && (
        <p className="text-[11px] text-[#6B7280] mt-1 max-w-xs">{description}</p>
      )}
    </div>
  );
}
