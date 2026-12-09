"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  FileText,
  CheckCircle2,
  Clock,
  Inbox,
  UploadCloud,
  ArrowRight,
  Building,
} from "lucide-react";
import Link from "next/link";
import DocumentTable from "@/components/DocumentTable";
import UploadDocumentModal from "@/components/UploadDocumentModal";
import { DocumentItem, SessionUser } from "@/types";

export default function DashboardOverviewPage() {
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

  const isYayasan = user.role === "YAYASAN";
  const isSuperadmin = user.role === "SUPERADMIN";

  // Statistik Dinamis
  const totalDocs = documents.length;
  const approvedDocs = documents.filter((d) => d.status === "APPROVED").length;
  const pendingDocs = documents.filter((d) => d.status === "SUBMITTED").length;

  const assignedToMe = documents.filter((d) =>
    d.accesses?.some((a) => a.userId === user.id)
  ).length;

  const needMyReceipt = documents.filter((d) =>
    d.accesses?.some((a) => a.userId === user.id && !a.isReceived)
  ).length;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-emerald-900/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-1">
            <Building className="w-4 h-4" />
            Portal Persuratan & Laporan
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Selamat Datang, {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-xl leading-relaxed">
            {isYayasan &&
              "Anda memiliki hak akses Read-Only global untuk melihat dan mengunduh seluruh arsip dokumen yayasan."}
            {isSuperadmin &&
              "Anda memiliki wewenang Superadmin untuk mengelola pengguna, membagikan hak akses dokumen, dan melakukan persetujuan (approval)."}
            {!isYayasan &&
              !isSuperadmin &&
              `Anda bertindak sebagai ${user.role} untuk Unit ${user.unitCode || "THI"}. Pantau dokumen keluar-masuk dan tandai dokumen yang telah Anda terima.`}
          </p>
        </div>

        {!isYayasan && (
          <button
            onClick={() => setIsUploadOpen(true)}
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold rounded-2xl shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 shrink-0"
          >
            <UploadCloud className="w-4 h-4" />
            Unggah Dokumen Baru
          </button>
        )}
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Total Dokumen</p>
            <h3 className="text-2xl font-bold text-gray-900 mt-1">{totalDocs}</h3>
            <span className="text-[10px] text-gray-400">Dalam cakupan akses</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Disetujui Yayasan</p>
            <h3 className="text-2xl font-bold text-emerald-600 mt-1">{approvedDocs}</h3>
            <span className="text-[10px] text-gray-400">Status Approved</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Menunggu Approval</p>
            <h3 className="text-2xl font-bold text-amber-600 mt-1">{pendingDocs}</h3>
            <span className="text-[10px] text-gray-400">Status Submitted</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">
              {isSuperadmin || isYayasan ? "Ditugaskan Antar Unit" : "Ditujukan ke Saya"}
            </p>
            <h3 className="text-2xl font-bold text-sky-600 mt-1">
              {isSuperadmin || isYayasan ? totalDocs : assignedToMe}
            </h3>
            <span className="text-[10px] text-gray-400">
              {!isSuperadmin && !isYayasan && needMyReceipt > 0
                ? `${needMyReceipt} belum ditandai`
                : "Akses tersinkronisasi"}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Inbox className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Dokumen Terbaru */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-700" />
            Dokumen Terbaru
          </h2>
          <Link
            href="/dashboard/documents"
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
          >
            Lihat Semua Dokumen <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
            Memuat daftar dokumen...
          </div>
        ) : (
          <DocumentTable
            documents={documents.slice(0, 10)}
            user={user}
            onRefresh={fetchDocuments}
          />
        )}
      </div>

      {/* Modal Upload */}
      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        user={user}
        onSuccess={fetchDocuments}
      />
    </div>
  );
}
