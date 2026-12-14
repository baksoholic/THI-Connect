import React from "react";

export function CardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 animate-pulse space-y-3">
      <div className="flex justify-between items-center">
        <div className="h-3 w-24 bg-gray-200 rounded" />
        <div className="h-8 w-8 bg-gray-100 rounded-xl" />
      </div>
      <div className="h-7 w-16 bg-gray-200 rounded" />
      <div className="h-2.5 w-32 bg-gray-100 rounded" />
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 animate-pulse space-y-4">
      <div className="h-4 w-40 bg-gray-200 rounded" />
      <div className="h-40 w-full bg-gray-100 rounded-xl" />
    </div>
  );
}
