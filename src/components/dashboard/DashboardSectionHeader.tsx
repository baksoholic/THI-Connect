import React from "react";

interface DashboardSectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
}

export default function DashboardSectionHeader({
  title,
  subtitle,
  icon: Icon,
  action,
}: DashboardSectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
      <div>
        <h2 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-[#005929] shrink-0" />}
          <span>{title}</span>
        </h2>
        {subtitle && <p className="text-[11px] text-[#6B7280] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
