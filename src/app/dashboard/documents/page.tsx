"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { FileText, UploadCloud, CheckCircle2, AlertTriangle, X } from "lucide-react";
import { motion } from "motion/react";
import DocumentTable from "@/components/DocumentTable";
import UploadDocumentModal from "@/components/UploadDocumentModal";
import { DocumentItem, SessionUser } from "@/types";

function DocumentsContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "";
  const initialDirection = searchParams.get("direction") || "";
  const initialStatus = searchParams.get("status") || "";
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "mine" | "assigned" | "public">("all");
  const [uploadNotice, setUploadNotice] = useState<{
    message: string;
    isCloudStorage?: boolean;
    documentNumber?: string;
    title?: string;
  } | null>(null);

  useEffect(() => {
    if (!uploadNotice) return;
    const timer = setTimeout(() => setUploadNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [uploadNotice]);

  const user = session?.user as SessionUser | undefined;

  const fetchDocuments = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  if (!user) return null;

  const isYayasan = user.role === "YAYASAN";
  const isSuperadmin = user.role === "SUPERADMIN";
  const hasAllUnitAccess = isSuperadmin || isYayasan;
  const defaultMainCategory =
    initialDirection === "MASUK"
      ? "SURAT_MASUK"
      : initialDirection === "KELUAR"
      ? "SURAT_KELUAR"
      : "DOKUMEN";

  // Filter Dokumen berdasarkan Tab
  const displayedDocs = documents.filter((doc) => {
    if (activeTab === "mine") {
      return doc.uploaderId === user.id;
    }
    if (activeTab === "assigned") {
      return doc.accesses?.some((a) => a.userId === user.id);
    }
    if (activeTab === "public") {
      return Boolean(doc.isPublic);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-[#005929]" />
            Manajemen Dokumen, Persuratan &amp; Laporan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Pengarsipan terstandar THI-Connect ke Google Drive Yayasan dengan penomoran otomatis.
          </p>
        </div>

        <button
          onClick={() => setIsUploadOpen(true)}
          className="px-5 py-2.5 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-2xl shadow-md shadow-emerald-700/20 transition-all flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <UploadCloud className="w-4 h-4" />
          Unggah Dokumen Baru
        </button>
      </div>

      {uploadNotice && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 text-xs shadow-sm ${
            uploadNotice.isCloudStorage === false
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {uploadNotice.isCloudStorage === false ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold">{uploadNotice.message}</p>
              {(uploadNotice.title || uploadNotice.documentNumber) && (
                <p className="text-[11px] opacity-90 mt-0.5">
                  {uploadNotice.documentNumber && (
                    <span className="font-mono font-semibold mr-1.5">
                      {uploadNotice.documentNumber}
                    </span>
                  )}
                  {uploadNotice.title}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUploadNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 transition-colors shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tab Navigasi Khusus User Unit */}
      {!hasAllUnitAccess && (
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
          {[
            { id: "all" as const, label: `Semua Dokumen Saya (${documents.length})`, isTeal: false },
            {
              id: "mine" as const,
              label: `Unggahan Saya (${documents.filter((d) => d.uploaderId === user.id).length})`,
              isTeal: false,
            },
            {
              id: "assigned" as const,
              label: `Ditugaskan ke Saya (${documents.filter((d) => d.accesses?.some((a) => a.userId === user.id)).length})`,
              isTeal: false,
            },
            {
              id: "public" as const,
              label: `Dokumen Publik (${documents.filter((d) => d.isPublic).length})`,
              isTeal: true,
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? tab.isTeal
                      ? "text-teal-900"
                      : "text-emerald-900"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="documentsActiveTab"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className={`absolute inset-0 rounded-xl -z-10 ${
                      tab.isTeal ? "bg-teal-100" : "bg-emerald-100"
                    }`}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
          Memuat data dokumen...
        </div>
      ) : (
        <DocumentTable
          documents={displayedDocs}
          user={user}
          onRefresh={fetchDocuments}
          initialCategory={initialCategory}
          initialDirection={initialDirection}
          initialStatus={initialStatus}
        />
      )}

      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        user={user}
        onSuccess={(info) => {
          if (info) setUploadNotice(info);
          fetchDocuments();
        }}
        defaultMainCategory={defaultMainCategory}
      />
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
          Memuat halaman dokumen...
        </div>
      }
    >
      <DocumentsContent />
    </Suspense>
  );
}
