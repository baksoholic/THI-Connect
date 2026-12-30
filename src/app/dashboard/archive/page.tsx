"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Archive, Lock, Info, UploadCloud, ShieldCheck } from "lucide-react";
import DocumentTable from "@/components/DocumentTable";
import UploadDocumentModal from "@/components/UploadDocumentModal";
import { isYayasanAdminRole } from "@/lib/documentCatalog";
import { DocumentItem, SessionUser } from "@/types";

export default function GlobalArchivePage() {
  const { data: session } = useSession();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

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

  const isYayasan = isYayasanAdminRole(user.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-[#D6AD50]" />
            Arsip Dokumen, Persuratan &amp; Laporan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {isYayasan
              ? "Repositori terpusat seluruh surat-menyurat, dokumen, dan laporan lintas unit YPI THI."
              : `Repositori arsip khusus unit ${user.unitName}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="px-3.5 py-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold rounded-xl flex items-center gap-1.5">
            {isYayasan ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-[#005929]" />
                Akses Yayasan (Semua Unit)
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                Terkunci: {user.unitName}
              </>
            )}
          </div>
          <button
            onClick={() => setIsUploadOpen(true)}
            className="px-4 py-2 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5"
          >
            <UploadCloud className="w-4 h-4" />
            Unggah Arsip
          </button>
        </div>
      </div>

      <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex items-start gap-3">
        <Info className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-900 leading-relaxed">
          <p className="font-semibold">Informasi Arsip Terintegrasi:</p>
          <p className="text-emerald-800 mt-0.5">
            {isYayasan
              ? "Pengurus & Admin Yayasan dapat mencari, memfilter, mengunduh, mengedit, dan mengunggah arsip untuk seluruh unit maupun bidang."
              : `Anda login sebagai ${user.unitName}. Anda dapat mengakses arsip milik unit Anda, dokumen yang ditugaskan kepada Anda, serta dokumen publik Yayasan.`}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
          Memuat data arsip...
        </div>
      ) : (
        <DocumentTable
          documents={documents}
          user={user}
          onRefresh={fetchDocuments}
          isArchiveView={true}
        />
      )}

      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        user={user}
        onSuccess={fetchDocuments}
      />
    </div>
  );
}
