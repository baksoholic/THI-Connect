"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Archive, Lock, Info } from "lucide-react";
import DocumentTable from "@/components/DocumentTable";
import { DocumentItem, SessionUser } from "@/types";

export default function GlobalArchivePage() {
  const { data: session } = useSession();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-amber-600" />
            Arsip Global Dokumen Yayasan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Repositori terpusat seluruh surat-menyurat dan berkas laporan antar unit dan bidang.
          </p>
        </div>

        <div className="px-3.5 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 self-start sm:self-auto">
          <Lock className="w-3.5 h-3.5 text-amber-600" />
          Akses Global Read-Only
        </div>
      </div>

      <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex items-start gap-3">
        <Info className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-900 leading-relaxed">
          <p className="font-semibold">Informasi Arsip Yayasan:</p>
          <p className="text-emerald-800 mt-0.5">
            Halaman ini menampilkan seluruh lalu lintas dokumen resmi secara lengkap tanpa batasan unit. Anda dapat menelusuri, membaca (*preview*), serta mengunduh berkas fisik asli yang tersimpan di Google Drive Yayasan.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
          Memuat seluruh arsip yayasan...
        </div>
      ) : (
        <DocumentTable
          documents={documents}
          user={user}
          onRefresh={fetchDocuments}
          isArchiveView={true}
        />
      )}
    </div>
  );
}
