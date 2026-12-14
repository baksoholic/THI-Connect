"use client";

import React, { useState } from "react";
import {
  FileText,
  ExternalLink,
  Download,
  CheckCircle,
  Clock,
  UserPlus,
  CheckCheck,
  Search,
  Filter,
} from "lucide-react";
import { DocumentItem, SessionUser } from "@/types";
import AssignAccessModal from "./AssignAccessModal";

interface DocumentTableProps {
  documents: DocumentItem[];
  user: SessionUser;
  onRefresh: () => void;
  isArchiveView?: boolean;
}

export default function DocumentTable({
  documents,
  user,
  onRefresh,
  isArchiveView = false,
}: DocumentTableProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [assigningDoc, setAssigningDoc] = useState<DocumentItem | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const isSuperadmin = user.role === "SUPERADMIN";
  const isYayasan = user.role === "YAYASAN";
  const isKepala = user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG";

  // Filter Dokumen Client-Side
  const filtered = documents.filter((doc) => {
    const matchSearch =
      search === "" ||
      doc.title.toLowerCase().includes(search.toLowerCase()) ||
      doc.documentNumber.toLowerCase().includes(search.toLowerCase()) ||
      doc.storedFilename.toLowerCase().includes(search.toLowerCase()) ||
      doc.unit?.name.toLowerCase().includes(search.toLowerCase());

    const matchCategory =
      selectedCategory === "" || doc.category === selectedCategory;

    const matchStatus = selectedStatus === "" || doc.status === selectedStatus;

    return matchSearch && matchCategory && matchStatus;
  });

  // Handler: Tandai Telah Diterima (Kepala Unit/Bidang)
  const handleMarkReceived = async (docId: string) => {
    if (!confirm("Tandai bahwa Anda telah menerima dan membaca dokumen ini?")) return;
    setActionLoadingId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/receive`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal menandai penerimaan.");
      onRefresh();
    } catch (e) {
      console.error(e);
      alert("Terjadi kesalahan.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Ajukan Approval Berjenjang ke Yayasan
  const handleSubmitApproval = async (docId: string) => {
    if (!confirm("Ajukan dokumen ini ke alur persetujuan Yayasan?")) return;
    setActionLoadingId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/submit-approval`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal mengajukan approval.");
      else alert(data.message);
      onRefresh();
    } catch (e) {
      console.error(e);
      alert("Terjadi kesalahan.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Approve / Reject Dokumen (Superadmin / Yayasan / Kabid sesuai tahap)
  const handleApprove = async (docId: string, action: "APPROVE" | "REJECT" = "APPROVE") => {
    const notes = prompt(
      action === "REJECT"
        ? "Masukkan alasan penolakan:"
        : "Masukkan catatan persetujuan Yayasan (opsional):"
    );
    if (notes === null) return; // Batal klik

    setActionLoadingId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, action }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal memproses persetujuan.");
      onRefresh();
    } catch (e) {
      console.error(e);
      alert("Terjadi kesalahan.");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Bar Pencarian & Filter */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nomor surat, judul, atau unit..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="">Semua Kategori</option>
            <option value="SURAT_MASUK">Surat Masuk</option>
            <option value="SURAT_KELUAR">Surat Keluar</option>
            <option value="LAPORAN_BULANAN">Laporan Bulanan</option>
            <option value="LAPORAN_KEUANGAN">Laporan Keuangan</option>
            <option value="LAPORAN_KEGIATAN">Laporan Kegiatan</option>
            <option value="PROPOSAL">Proposal</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="">Semua Status</option>
            <option value="SUBMITTED">Menunggu Persetujuan</option>
            <option value="APPROVED">Disetujui Yayasan</option>
          </select>
        </div>
      </div>

      {/* Tabel Dokumen */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-4 py-3.5">Dokumen & Judul</th>
                <th className="px-4 py-3.5">Unit / Asal</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Nama File Terstandarisasi</th>
                <th className="px-4 py-3.5">Status Yayasan</th>
                <th className="px-4 py-3.5">Penerimaan Unit</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    Belum ada dokumen yang sesuai dengan filter atau hak akses Anda.
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => {
                  // Cek apakah user saat ini ditugaskan dokumen ini
                  const myAccess = doc.accesses?.find((a) => a.userId === user.id);
                  const isAssignedToMe = Boolean(myAccess);
                  const isReceivedByMe = myAccess?.isReceived || false;

                  return (
                    <tr key={doc.id} className="hover:bg-gray-50/70 transition-colors">
                      {/* Dokumen & Judul */}
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="flex items-start gap-2.5">
                          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 shrink-0 mt-0.5">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                {doc.documentNumber}
                              </span>
                              {doc.scope === "INTERNAL_UNIT" && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  INTERNAL UNIT
                                </span>
                              )}
                            </div>
                            <p className="font-semibold text-gray-900 mt-1 leading-snug">
                              {doc.title}
                            </p>
                            <span className="text-[10px] text-gray-400 block mt-0.5">
                              Oleh: {doc.uploader?.name || "Sistem"} &bull;{" "}
                              {new Date(doc.createdAt).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Unit */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-medium text-gray-800">
                          {doc.unit?.name || "-"}
                        </span>
                        <span className="text-[10px] text-gray-400 block font-mono">
                          {doc.unit?.code}
                        </span>
                      </td>

                      {/* Kategori */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                          {doc.category.replace(/_/g, " ")}
                        </span>
                      </td>

                      {/* Stored Filename */}
                      <td className="px-4 py-3.5 max-w-[200px]">
                        <code
                          className="font-mono text-[10px] text-gray-600 truncate block bg-gray-50 p-1 rounded border border-gray-100"
                          title={doc.storedFilename}
                        >
                          {doc.storedFilename}
                        </code>
                        <span className="text-[10px] text-gray-400 block mt-0.5">
                          {(doc.fileSizeBytes / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </td>

                      {/* Status Yayasan */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {doc.status === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            Disetujui
                          </span>
                        ) : doc.status === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                            Ditolak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Clock className="w-3 h-3 text-amber-600" />
                            {doc.status === "IN_REVIEW" ? "Proses Approval" : "Menunggu"}
                          </span>
                        )}
                        {doc.approvalSteps && doc.approvalSteps.length > 0 && (
                          <div className="text-[10px] text-gray-500 mt-1">
                            {(() => {
                              const pending = doc.approvalSteps.find((s) => s.status === "PENDING");
                              if (!pending) return `Selesai (${doc.approvalSteps.length} tahap)`;
                              return `Tahap ${pending.stepOrder}/${doc.approvalSteps.length}: ${pending.stepName}`;
                            })()}
                          </div>
                        )}
                        {doc.approver && (
                          <span className="text-[10px] text-gray-400 block mt-0.5">
                            Oleh {doc.approver.name}
                          </span>
                        )}
                      </td>

                      {/* Status Penerimaan Unit */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isKepala && isAssignedToMe ? (
                          isReceivedByMe ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              <CheckCheck className="w-3.5 h-3.5" />
                              Telah Diterima
                            </span>
                          ) : (
                            <button
                              onClick={() => handleMarkReceived(doc.id)}
                              disabled={actionLoadingId === doc.id}
                              className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-all flex items-center gap-1"
                            >
                              <CheckCircle className="w-3 h-3" />
                              Tandai Telah Diterima
                            </button>
                          )
                        ) : (
                          <div className="text-[11px] text-gray-500">
                            {doc.accesses && doc.accesses.length > 0 ? (
                              <span className="font-medium text-gray-700">
                                {doc.accesses.filter((a) => a.isReceived).length}/
                                {doc.accesses.length} Unit Menerima
                              </span>
                            ) : (
                              <span className="text-gray-400 italic">Belum ditugaskan</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Aksi Dokumen */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Preview Drive / View */}
                          <a
                            href={doc.gdriveWebViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Buka / Preview di Google Drive"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>

                          {/* Download */}
                          <a
                            href={doc.gdriveDownloadLink}
                            download
                            className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Unduh Berkas"
                          >
                            <Download className="w-4 h-4" />
                          </a>

                          {/* Superadmin: Assign Akses ke Unit Lain */}
                          {isSuperadmin && (
                            <button
                              onClick={() => setAssigningDoc(doc)}
                              className="p-1.5 text-gray-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors"
                              title="Tugaskan Akses Dokumen ke Kepala Unit/Bidang"
                            >
                              <UserPlus className="w-4 h-4" />
                            </button>
                          )}

                          {/* Kepala Bidang / Kepala Unit / Superadmin: Ajukan ke Alur Approval Yayasan */}
                          {doc.scope !== "INTERNAL_UNIT" &&
                            doc.status === "SUBMITTED" &&
                            (!doc.approvalSteps || doc.approvalSteps.length === 0) &&
                            (user.role === "KEPALA_BIDANG" ||
                              user.role === "KEPALA_UNIT" ||
                              isSuperadmin) && (
                              <button
                                onClick={() => handleSubmitApproval(doc.id)}
                                disabled={actionLoadingId === doc.id}
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#005929] hover:bg-[#00834A] rounded-lg shadow-sm transition-all"
                                title="Ajukan Persetujuan Berjenjang ke Yayasan"
                              >
                                Ajukan Approval
                              </button>
                            )}

                          {/* Tombol Approve/Reject sesuai tahap aktif atau Superadmin */}
                          {(() => {
                            const pendingStep = doc.approvalSteps?.find(
                              (s) => s.status === "PENDING"
                            );
                            const canApproveStep =
                              pendingStep &&
                              (isSuperadmin ||
                                (pendingStep.approverRole === user.role &&
                                  (!pendingStep.approverSubRole ||
                                    pendingStep.approverSubRole === user.subRole)));
                            const canLegacyApprove =
                              !pendingStep &&
                              doc.status === "SUBMITTED" &&
                              (isSuperadmin || isYayasan);

                            if (!canApproveStep && !canLegacyApprove) return null;
                            return (
                              <>
                                <button
                                  onClick={() => handleApprove(doc.id, "APPROVE")}
                                  disabled={actionLoadingId === doc.id}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-all"
                                  title="Setujui Dokumen"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleApprove(doc.id, "REJECT")}
                                  disabled={actionLoadingId === doc.id}
                                  className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-all"
                                  title="Tolak Dokumen"
                                >
                                  Tolak
                                </button>
                              </>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Penugasan Akses */}
      <AssignAccessModal
        isOpen={Boolean(assigningDoc)}
        document={assigningDoc}
        onClose={() => setAssigningDoc(null)}
        onSuccess={onRefresh}
      />
    </div>
  );
}
