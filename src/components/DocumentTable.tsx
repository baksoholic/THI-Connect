"use client";

import React, { useState, useEffect } from "react";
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
  MessageSquare,
  ArrowUpDown,
  X,
  XCircle,
  Edit3,
  Globe,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { DocumentItem, SessionUser } from "@/types";
import AssignAccessModal from "./AssignAccessModal";

interface DocumentTableProps {
  documents: DocumentItem[];
  user: SessionUser;
  onRefresh: () => void;
  isArchiveView?: boolean;
  initialCategory?: string;
  initialDirection?: string;
  initialStatus?: string;
}

export default function DocumentTable({
  documents,
  user,
  onRefresh,
  isArchiveView = false,
  initialCategory = "",
  initialDirection = "",
  initialStatus = "",
}: DocumentTableProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedDirection, setSelectedDirection] = useState(initialDirection);
  const [selectedStatus, setSelectedStatus] = useState(initialStatus);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setSelectedDirection(initialDirection);
  }, [initialDirection]);

  useEffect(() => {
    setSelectedStatus(initialStatus);
  }, [initialStatus]);
  const [selectedBidang, setSelectedBidang] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [orgUnits, setOrgUnits] = useState<Array<{ id: string; code: string; name: string; category: string; parentId?: string | null }>>([]);

  const [assigningDoc, setAssigningDoc] = useState<DocumentItem | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Modal Komentar Approval (Approve / Reject)
  const [approvalModal, setApprovalModal] = useState<{
    doc: DocumentItem;
    action: "APPROVE" | "REJECT";
  } | null>(null);
  const [approvalComment, setApprovalComment] = useState("");

  // Modal Detail Riwayat & Komentar Approval
  const [commentDetailDoc, setCommentDetailDoc] = useState<DocumentItem | null>(null);

  // Modal Ubah Tipe Dokumen (Superadmin)
  const [editingTypeDoc, setEditingTypeDoc] = useState<DocumentItem | null>(null);
  const [newDocCategory, setNewDocCategory] = useState("");
  const [newDocScope, setNewDocScope] = useState("YAYASAN");
  const [newDocIsPublic, setNewDocIsPublic] = useState(false);
  const [newDocDescription, setNewDocDescription] = useState("");
  const [docTypes, setDocTypes] = useState<Array<{ code: string; name: string; direction?: string }>>([]);

  // Modal Konfirmasi Hapus Dokumen (Superadmin)
  const [deletingDoc, setDeletingDoc] = useState<DocumentItem | null>(null);

  // Modal Request Hapus Dokumen (Uploader -> Superadmin)
  const [requestDeleteDoc, setRequestDeleteDoc] = useState<DocumentItem | null>(null);
  const [deleteRequestReason, setDeleteRequestReason] = useState("");

  // Modal Tinjau Permintaan Hapus (Superadmin)
  const [reviewDeleteModal, setReviewDeleteModal] = useState<{
    doc: DocumentItem;
    request: NonNullable<DocumentItem["deleteRequests"]>[number];
  } | null>(null);
  const [deleteReviewNotes, setDeleteReviewNotes] = useState("");

  useEffect(() => {
    fetch("/api/kpi/organization")
      .then((r) => (r.ok ? r.json() : { units: [] }))
      .then((res) => setOrgUnits(res.units || []))
      .catch(() => {});
    fetch("/api/document-types")
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => {
        if (res.data?.length) setDocTypes(res.data);
      })
      .catch(() => {});
  }, []);

  const isSuperadmin = user.role === "SUPERADMIN";
  const isYayasan = user.role === "YAYASAN";
  const isKepala = user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG";

  const bidangOptions = orgUnits.filter((u) => u.category === "BIDANG" || u.category === "SATGAS");
  const unitOptions = orgUnits.filter((u) => u.category === "UNIT");

  // Filter & Sort Dokumen Client-Side
  const filtered = documents
    .filter((doc) => {
      const matchSearch =
        search === "" ||
        doc.title.toLowerCase().includes(search.toLowerCase()) ||
        (doc.description || "").toLowerCase().includes(search.toLowerCase()) ||
        doc.documentNumber.toLowerCase().includes(search.toLowerCase()) ||
        doc.storedFilename.toLowerCase().includes(search.toLowerCase()) ||
        doc.unit?.name.toLowerCase().includes(search.toLowerCase());

      const matchCategory =
        selectedCategory === "" || doc.category === selectedCategory;

      const matchDirection = (() => {
        if (!selectedDirection) return true;
        const foundType = docTypes.find((dt) => dt.code === doc.category);
        if (foundType?.direction) {
          return foundType.direction === selectedDirection || foundType.direction === "BOTH";
        }
        if (selectedDirection === "MASUK") {
          return (
            doc.category === "SURAT_MASUK" ||
            doc.category.startsWith("LAPORAN_")
          );
        }
        if (selectedDirection === "KELUAR") {
          return doc.category === "SURAT_KELUAR" || doc.category === "PROPOSAL" || doc.category === "APPROVAL";
        }
        return true;
      })();

      const matchStatus = selectedStatus === "" || doc.status === selectedStatus;

      const matchBidang =
        selectedBidang === "" ||
        doc.unitId === selectedBidang ||
        doc.unit?.parentId === selectedBidang;

      const matchUnit = selectedUnit === "" || doc.unitId === selectedUnit;

      return matchSearch && matchCategory && matchDirection && matchStatus && matchBidang && matchUnit;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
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

  // Handler: Buka Modal Approve / Reject dengan Komentar
  const openApprovalModal = (doc: DocumentItem, action: "APPROVE" | "REJECT") => {
    setApprovalComment("");
    setApprovalModal({ doc, action });
  };

  // Handler: Submit Approve / Reject Dokumen (Superadmin / Yayasan / Kabid sesuai tahap)
  const submitApprovalAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalModal) return;

    const { doc, action } = approvalModal;
    if (action === "REJECT" && !approvalComment.trim()) {
      alert("Mohon masukkan alasan/komentar penolakan dokumen.");
      return;
    }

    setActionLoadingId(doc.id);
    try {
      const res = await fetch(`/api/documents/${doc.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: approvalComment.trim(), action }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal memproses persetujuan.");
      } else {
        setApprovalModal(null);
        setApprovalComment("");
        onRefresh();
      }
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Buka Modal Ubah Tipe Dokumen (Superadmin)
  const openEditTypeModal = (doc: DocumentItem) => {
    setEditingTypeDoc(doc);
    setNewDocCategory(doc.category);
    setNewDocScope(doc.scope || "YAYASAN");
    setNewDocIsPublic(Boolean(doc.isPublic));
    setNewDocDescription(doc.description || "");
  };

  const submitEditDocumentType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTypeDoc) return;
    setActionLoadingId(editingTypeDoc.id);
    try {
      const res = await fetch(`/api/documents/${editingTypeDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newDocCategory,
          scope: newDocScope,
          isPublic: newDocIsPublic,
          description: newDocDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal mengubah tipe dokumen.");
      } else {
        setEditingTypeDoc(null);
        onRefresh();
      }
    } catch {
      alert("Terjadi kesalahan saat mengubah tipe dokumen.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Hapus Dokumen Salah Upload (Superadmin)
  const confirmDeleteDocument = async () => {
    if (!deletingDoc) return;
    setActionLoadingId(deletingDoc.id);
    try {
      const res = await fetch(`/api/documents/${deletingDoc.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal menghapus dokumen.");
      } else {
        setDeletingDoc(null);
        onRefresh();
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus dokumen.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Uploader Mengajukan Request Hapus Dokumen ke Superadmin
  const submitDeleteRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestDeleteDoc) return;
    setActionLoadingId(requestDeleteDoc.id);
    try {
      const res = await fetch(`/api/documents/${requestDeleteDoc.id}/delete-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteRequestReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal mengajukan permintaan hapus.");
      } else {
        setRequestDeleteDoc(null);
        setDeleteRequestReason("");
        onRefresh();
      }
    } catch {
      alert("Terjadi kesalahan saat mengajukan permintaan hapus.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handler: Superadmin Menyetujui atau Menolak Request Hapus
  const submitReviewDeleteRequest = async (action: "APPROVE" | "REJECT") => {
    if (!reviewDeleteModal) return;
    setActionLoadingId(reviewDeleteModal.doc.id);
    try {
      const res = await fetch(`/api/documents/${reviewDeleteModal.doc.id}/delete-request`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: reviewDeleteModal.request.id,
          action,
          reviewNotes: deleteReviewNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal memproses permintaan hapus.");
      } else {
        setReviewDeleteModal(null);
        setDeleteReviewNotes("");
        onRefresh();
      }
    } catch {
      alert("Terjadi kesalahan saat memproses permintaan hapus.");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Bar Pencarian, Filter & Sort */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col gap-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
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

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Filter className="w-4 h-4 text-gray-400 hidden sm:block" />
            <select
              value={selectedBidang}
              onChange={(e) => setSelectedBidang(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="">Semua Bidang</option>
              {bidangOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="">Semua Unit</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="">Semua Kategori</option>
              {docTypes.length > 0 ? (
                docTypes.map((dt) => (
                  <option key={dt.code} value={dt.code}>
                    {dt.name}
                  </option>
                ))
              ) : (
                <>
                  <option value="SURAT_MASUK">Surat Masuk</option>
                  <option value="SURAT_KELUAR">Surat Keluar</option>
                  <option value="LAPORAN_BULANAN">Laporan Bulanan</option>
                  <option value="LAPORAN_KEUANGAN">Laporan Keuangan</option>
                  <option value="LAPORAN_KEGIATAN">Laporan Kegiatan</option>
                  <option value="PROPOSAL">Proposal</option>
                </>
              )}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="">Semua Status</option>
              <option value="SUBMITTED">Menunggu Persetujuan</option>
              <option value="IN_REVIEW">Proses Approval</option>
              <option value="APPROVED">Disetujui Yayasan</option>
              <option value="REJECTED">Ditolak</option>
            </select>

            <div className="flex items-center gap-1 border border-gray-200 rounded-xl px-2.5 py-1.5 bg-gray-50">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
                className="text-xs bg-transparent focus:outline-none font-medium text-gray-700"
              >
                <option value="newest">Terbaru → Terlama</option>
                <option value="oldest">Terlama → Terbaru</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Tabel Dokumen */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-3 py-3">Dokumen &amp; Berkas</th>
                <th className="px-3 py-3">Unit &amp; Kategori</th>
                <th className="px-3 py-3">Status &amp; Penerimaan</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-gray-400">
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
                      {/* Dokumen, Judul & Hyperlink Nama File */}
                      <td className="px-3 py-3 max-w-[340px]">
                        <div className="flex items-start gap-2">
                          <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 shrink-0 mt-0.5">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                {doc.documentNumber}
                              </span>
                              {doc.scope === "INTERNAL_UNIT" && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  INTERNAL UNIT
                                </span>
                              )}
                              {doc.isPublic && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                                  <Globe className="w-2.5 h-2.5" />
                                  PUBLIK
                                </span>
                              )}
                            </div>

                            <a
                              href={doc.gdriveWebViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-gray-900 hover:text-[#005929] hover:underline mt-1 leading-snug block break-words"
                              title="Klik untuk membuka berkas"
                            >
                              {doc.title}
                            </a>

                            {doc.description && (
                              <p
                                className="text-[11px] text-gray-600 mt-0.5 line-clamp-2 leading-relaxed"
                                title={doc.description}
                              >
                                {doc.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-gray-400">
                              <span>
                                Oleh: {doc.uploader?.name || "Sistem"} &bull;{" "}
                                {new Date(doc.createdAt).toLocaleDateString("id-ID", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                              <span>&bull;</span>
                              <a
                                href={doc.gdriveWebViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[10px] text-[#087A50] hover:text-[#005929] hover:underline max-w-[180px] truncate"
                                title={`Buka ${doc.storedFilename}`}
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{doc.storedFilename}</span>
                              </a>
                              <span>({(doc.fileSizeBytes / 1024 / 1024).toFixed(2)} MB)</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Unit & Kategori */}
                      <td className="px-3 py-3 max-w-[160px]">
                        <span className="font-medium text-gray-800 block leading-snug">
                          {doc.unit?.name || "-"}
                        </span>
                        <span className="text-[10px] text-gray-400 block font-mono mb-1">
                          {doc.unit?.code}
                        </span>
                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                          {doc.category.replace(/_/g, " ")}
                        </span>
                      </td>

                      {/* Status Yayasan & Penerimaan Unit */}
                      <td className="px-3 py-3 max-w-[200px]">
                        <div className="space-y-1.5">
                          <div>
                            {doc.status === "APPROVED" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                                Disetujui
                              </span>
                            ) : doc.status === "REJECTED" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                                Ditolak
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                {doc.status === "IN_REVIEW" ? "Proses Approval" : "Menunggu"}
                              </span>
                            )}
                            {doc.approvalSteps && doc.approvalSteps.length > 0 && (
                              <div className="text-[10px] text-gray-500 mt-0.5 leading-snug">
                                {(() => {
                                  const approvedCount = doc.approvalSteps.filter(
                                    (s) => s.status === "APPROVED"
                                  ).length;
                                  const pendingList = doc.approvalSteps.filter(
                                    (s) => s.status === "PENDING"
                                  );
                                  if (pendingList.length === 0) {
                                    return `Selesai (${approvedCount}/${doc.approvalSteps.length} menyetujui)`;
                                  }
                                  return `${approvedCount}/${doc.approvalSteps.length} Menyetujui • Menunggu ${pendingList
                                    .map((s) => s.stepName)
                                    .join(", ")}`;
                                })()}
                              </div>
                            )}
                            {doc.approver && (
                              <span className="text-[10px] text-gray-400 block">
                                Oleh {doc.approver.name}
                              </span>
                            )}
                            {(doc.approvalNotes || doc.approvalSteps?.some((s) => s.notes || s.actedAt)) && (
                              <button
                                type="button"
                                onClick={() => setCommentDetailDoc(doc)}
                                className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 transition-colors"
                                title="Lihat Komentar & Riwayat Persetujuan"
                              >
                                <MessageSquare className="w-3 h-3" />
                                Komentar
                              </button>
                            )}
                          </div>

                          {/* Penerimaan Unit */}
                          <div>
                            {isKepala && isAssignedToMe ? (
                              isReceivedByMe ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCheck className="w-3 h-3" />
                                  Telah Diterima
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleMarkReceived(doc.id)}
                                  disabled={actionLoadingId === doc.id}
                                  className="px-2 py-1 text-[10px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-all inline-flex items-center gap-1"
                                >
                                  <CheckCircle className="w-3 h-3" />
                                  Tandai Diterima
                                </button>
                              )
                            ) : (
                              <div className="text-[10px] text-gray-500">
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
                          </div>
                        </div>
                      </td>

                      {/* Aksi Dokumen */}
                      <td className="px-3 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          {/* Download */}
                          <a
                            href={doc.gdriveDownloadLink}
                            download
                            className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Unduh Berkas"
                          >
                            <Download className="w-4 h-4" />
                          </a>

                          {/* Superadmin: Assign Akses, Ubah Tipe, & Hapus Dokumen */}
                          {isSuperadmin && (
                            <>
                              {(() => {
                                const pendingDel = doc.deleteRequests?.find(
                                  (r) => r.status === "PENDING"
                                );
                                if (!pendingDel) return null;
                                return (
                                  <button
                                    onClick={() => {
                                      setReviewDeleteModal({ doc, request: pendingDel });
                                      setDeleteReviewNotes("");
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors"
                                    title={`Permintaan hapus dari ${pendingDel.requester?.name || "Uploader"}: ${pendingDel.reason}`}
                                  >
                                    Tinjau Hapus
                                  </button>
                                );
                              })()}
                              <button
                                onClick={() => openEditTypeModal(doc)}
                                className="p-1.5 text-gray-600 hover:text-[#005929] hover:bg-emerald-50 rounded-lg transition-colors"
                                title="Ubah Tipe / Kategori Dokumen"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setAssigningDoc(doc)}
                                className="p-1.5 text-gray-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors"
                                title="Tugaskan Akses Dokumen ke Kepala Unit/Bidang"
                              >
                                <UserPlus className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingDoc(doc)}
                                disabled={actionLoadingId === doc.id}
                                className="p-1.5 text-gray-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                                title="Hapus Dokumen (Salah Upload)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {/* Uploader (Non-Superadmin): Request Hapus ke Superadmin */}
                          {!isSuperadmin &&
                            doc.uploaderId === user.id &&
                            (() => {
                              const pendingDel = doc.deleteRequests?.find(
                                (r) => r.status === "PENDING"
                              );
                              if (pendingDel) {
                                return (
                                  <span
                                    className="px-2 py-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg"
                                    title={`Menunggu persetujuan Superadmin. Alasan: ${pendingDel.reason}`}
                                  >
                                    Menunggu Hapus
                                  </span>
                                );
                              }
                              return (
                                <button
                                  onClick={() => {
                                    setRequestDeleteDoc(doc);
                                    setDeleteRequestReason("");
                                  }}
                                  disabled={actionLoadingId === doc.id}
                                  className="p-1.5 text-gray-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                                  title="Ajukan Permintaan Hapus ke Superadmin"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              );
                            })()}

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

                          {/* Tombol Approve/Reject Paralel sesuai pihak penyetuju atau Superadmin */}
                          {(() => {
                            const hasAnyPending = doc.approvalSteps?.some(
                              (s) => s.status === "PENDING"
                            );
                            const matchingPendingStep = doc.approvalSteps?.find(
                              (s) =>
                                s.status === "PENDING" &&
                                (isSuperadmin ||
                                  (s.approverUserId
                                    ? s.approverUserId === user.id
                                    : s.approverRole === user.role &&
                                      (!s.approverSubRole ||
                                        s.approverSubRole === user.subRole)))
                            );
                            const canLegacyApprove =
                              !hasAnyPending &&
                              doc.status === "SUBMITTED" &&
                              (isSuperadmin || isYayasan);

                            if (!matchingPendingStep && !canLegacyApprove) return null;
                            return (
                              <>
                                <button
                                  onClick={() => openApprovalModal(doc, "APPROVE")}
                                  disabled={actionLoadingId === doc.id}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-all"
                                  title="Setujui Dokumen"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => openApprovalModal(doc, "REJECT")}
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

      {/* Modal Input Komentar Approval (Approve / Reject) */}
      {approvalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                {approvalModal.action === "APPROVE" ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600" />
                )}
                {approvalModal.action === "APPROVE"
                  ? "Setujui Pengajuan Dokumen"
                  : "Tolak Pengajuan Dokumen"}
              </h3>
              <button
                onClick={() => setApprovalModal(null)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitApprovalAction} className="p-5 space-y-4">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs">
                <p className="font-mono text-[10px] text-emerald-700 font-semibold">
                  {approvalModal.doc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900 mt-0.5">
                  {approvalModal.doc.title}
                </p>
              </div>

              {approvalModal.doc.approvalSteps &&
                approvalModal.doc.approvalSteps.some((s) => s.notes) && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-gray-600">
                      Komentar Tahap Sebelumnya:
                    </p>
                    <div className="max-h-28 overflow-y-auto space-y-1.5">
                      {approvalModal.doc.approvalSteps
                        .filter((s) => s.notes)
                        .map((s) => (
                          <div
                            key={s.id}
                            className="text-[11px] bg-amber-50/70 border border-amber-100 p-2 rounded-lg"
                          >
                            <span className="font-semibold text-gray-800">
                              {s.stepName} ({s.approver?.name || s.approverRole}):
                            </span>{" "}
                            <span className="text-gray-700">{s.notes}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Komentar / Catatan Persetujuan{" "}
                  {approvalModal.action === "REJECT" ? (
                    <span className="text-rose-600">* (Wajib diisi saat menolak)</span>
                  ) : (
                    <span className="text-gray-400 font-normal">(Opsional)</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  value={approvalComment}
                  onChange={(e) => setApprovalComment(e.target.value)}
                  required={approvalModal.action === "REJECT"}
                  placeholder={
                    approvalModal.action === "REJECT"
                      ? "Tuliskan alasan penolakan atau bagian yang perlu direvisi..."
                      : "Tuliskan catatan atau arahan persetujuan untuk pengaju..."
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApprovalModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoadingId === approvalModal.doc.id}
                  className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm transition-all ${
                    approvalModal.action === "APPROVE"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {actionLoadingId === approvalModal.doc.id
                    ? "Memproses..."
                    : approvalModal.action === "APPROVE"
                    ? "Konfirmasi Setujui"
                    : "Konfirmasi Tolak"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Komentar & Riwayat Approval */}
      {commentDetailDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-700" />
                Riwayat & Komentar Approval
              </h3>
              <button
                onClick={() => setCommentDetailDoc(null)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs">
                <p className="font-mono text-[10px] text-emerald-700 font-semibold">
                  {commentDetailDoc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900 mt-0.5">
                  {commentDetailDoc.title}
                </p>
              </div>

              {commentDetailDoc.approvalSteps && commentDetailDoc.approvalSteps.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-700">Tahapan Persetujuan:</p>
                  {commentDetailDoc.approvalSteps.map((step) => (
                    <div
                      key={step.id}
                      className="p-3 rounded-xl border border-gray-200 bg-white text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900">
                          Tahap {step.stepOrder}: {step.stepName}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            step.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : step.status === "REJECTED"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {step.status === "APPROVED"
                            ? "Disetujui"
                            : step.status === "REJECTED"
                            ? "Ditolak"
                            : "Menunggu"}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Approver: {step.approver?.name || step.approverRole}
                        {step.actedAt &&
                          ` • ${new Date(step.actedAt).toLocaleString("id-ID")}`}
                      </p>
                      {step.notes && (
                        <p className="text-xs text-gray-800 bg-gray-50 p-2 rounded-lg border border-gray-100 mt-1">
                          &ldquo;{step.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {commentDetailDoc.approvalNotes && (
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
                  <p className="font-bold text-emerald-900 mb-1">
                    Catatan Akhir Persetujuan / Penolakan:
                  </p>
                  <p className="text-emerald-800 whitespace-pre-wrap">
                    {commentDetailDoc.approvalNotes}
                  </p>
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setCommentDetailDoc(null)}
                className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ubah Tipe Dokumen (Superadmin) */}
      {editingTypeDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#D6AD50]" />
                Ubah Tipe Dokumen
              </h3>
              <button
                onClick={() => setEditingTypeDoc(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitEditDocumentType} className="p-5 space-y-4 text-xs">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                <p className="font-mono text-[10px] text-emerald-700 font-semibold">
                  {editingTypeDoc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900 mt-0.5">{editingTypeDoc.title}</p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  Tipe / Kategori Dokumen
                </label>
                <select
                  value={newDocCategory}
                  onChange={(e) => setNewDocCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                >
                  {docTypes.length > 0 ? (
                    docTypes.map((dt) => (
                      <option key={dt.code} value={dt.code}>
                        {dt.name}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="SURAT_MASUK">Surat Masuk</option>
                      <option value="SURAT_KELUAR">Surat Keluar</option>
                      <option value="LAPORAN_BULANAN">Laporan Bulanan</option>
                      <option value="LAPORAN_KEUANGAN">Laporan Keuangan</option>
                      <option value="LAPORAN_KEGIATAN">Laporan Kegiatan</option>
                      <option value="PROPOSAL">Proposal</option>
                      <option value="LAINNYA">Lainnya</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  Cakupan Dokumen (Scope)
                </label>
                <select
                  value={newDocScope}
                  onChange={(e) => setNewDocScope(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                >
                  <option value="YAYASAN">Dokumen Yayasan</option>
                  <option value="INTERNAL_UNIT">Internal Unit</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  Deskripsi Dokumen
                </label>
                <textarea
                  rows={2}
                  value={newDocDescription}
                  onChange={(e) => setNewDocDescription(e.target.value)}
                  placeholder="Keterangan isi dokumen / pokok pembahasan rapat..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                />
              </div>

              <label className="flex items-center gap-2 font-semibold text-teal-800 bg-teal-50 p-3 rounded-xl border border-teal-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newDocIsPublic}
                  onChange={(e) => setNewDocIsPublic(e.target.checked)}
                />
                <Globe className="w-3.5 h-3.5 text-teal-700" />
                Publik (Dapat dilihat semua user &amp; pegawai)
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingTypeDoc(null)}
                  className="px-4 py-2 font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoadingId === editingTypeDoc.id}
                  className="px-4 py-2 font-bold text-white bg-[#005929] hover:bg-[#087A50] rounded-xl disabled:opacity-50"
                >
                  {actionLoadingId === editingTypeDoc.id ? "Menyimpan..." : "Simpan Tipe"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Dokumen (Superadmin) */}
      {deletingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-rose-600 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Konfirmasi Hapus Dokumen
              </h3>
              <button
                onClick={() => setDeletingDoc(null)}
                disabled={actionLoadingId === deletingDoc.id}
                className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-gray-700 leading-relaxed">
                Anda yakin ingin menghapus dokumen berikut secara permanen? Berkas fisik di
                Google Drive / server serta riwayat persetujuan &amp; akses terkait akan ikut
                terhapus.
              </p>

              <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 space-y-1">
                <p className="font-mono text-[10px] text-rose-700 font-semibold">
                  {deletingDoc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900">{deletingDoc.title}</p>
                <p className="text-[11px] text-gray-600">
                  File: <span className="font-medium">{deletingDoc.originalFilename}</span>
                </p>
                {deletingDoc.unit?.name && (
                  <p className="text-[11px] text-gray-600">
                    Unit: <span className="font-medium">{deletingDoc.unit.name}</span>
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setDeletingDoc(null)}
                  disabled={actionLoadingId === deletingDoc.id}
                  className="px-4 py-2 font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteDocument}
                  disabled={actionLoadingId === deletingDoc.id}
                  className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {actionLoadingId === deletingDoc.id ? "Menghapus..." : "Ya, Hapus Dokumen"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajukan Permintaan Hapus Dokumen (Uploader -> Superadmin) */}
      {requestDeleteDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-rose-600 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Ajukan Penghapusan Dokumen
              </h3>
              <button
                onClick={() => setRequestDeleteDoc(null)}
                disabled={actionLoadingId === requestDeleteDoc.id}
                className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitDeleteRequest} className="p-5 space-y-4 text-xs">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-1">
                <p className="font-mono text-[10px] text-emerald-700 font-semibold">
                  {requestDeleteDoc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900">{requestDeleteDoc.title}</p>
                <p className="text-[11px] text-gray-500">
                  File: {requestDeleteDoc.originalFilename}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  Alasan Penghapusan <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={deleteRequestReason}
                  onChange={(e) => setDeleteRequestReason(e.target.value)}
                  placeholder="Jelaskan alasan penghapusan (contoh: salah upload file lampiran, nomor surat keliru, duplikat)..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Permintaan ini akan dikirimkan ke Superadmin untuk ditinjau.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setRequestDeleteDoc(null)}
                  disabled={actionLoadingId === requestDeleteDoc.id}
                  className="px-4 py-2 font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    actionLoadingId === requestDeleteDoc.id ||
                    deleteRequestReason.trim().length < 5
                  }
                  className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50"
                >
                  {actionLoadingId === requestDeleteDoc.id
                    ? "Mengirim..."
                    : "Kirim Permintaan Hapus"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tinjau Permintaan Hapus (Superadmin) */}
      {reviewDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Tinjau Permintaan Hapus Dokumen
              </h3>
              <button
                onClick={() => setReviewDeleteModal(null)}
                disabled={actionLoadingId === reviewDeleteModal.doc.id}
                className="p-1 rounded-lg hover:bg-white/10 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-1">
                <p className="font-mono text-[10px] text-emerald-700 font-semibold">
                  {reviewDeleteModal.doc.documentNumber}
                </p>
                <p className="font-semibold text-gray-900">{reviewDeleteModal.doc.title}</p>
                <p className="text-[11px] text-gray-500">
                  File: {reviewDeleteModal.doc.originalFilename}
                </p>
              </div>

              <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-900">
                  Diajukan oleh: {reviewDeleteModal.request.requester?.name || "Uploader"}
                </p>
                <p className="text-gray-800 leading-relaxed">
                  &ldquo;{reviewDeleteModal.request.reason}&rdquo;
                </p>
                <p className="text-[10px] text-amber-700">
                  Diajukan pada{" "}
                  {new Date(reviewDeleteModal.request.createdAt).toLocaleString("id-ID")}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  Catatan Superadmin (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={deleteReviewNotes}
                  onChange={(e) => setDeleteReviewNotes(e.target.value)}
                  placeholder="Catatan persetujuan atau alasan penolakan..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => submitReviewDeleteRequest("REJECT")}
                  disabled={actionLoadingId === reviewDeleteModal.doc.id}
                  className="px-4 py-2 font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl disabled:opacity-50"
                >
                  Tolak Permintaan
                </button>
                <button
                  type="button"
                  onClick={() => submitReviewDeleteRequest("APPROVE")}
                  disabled={actionLoadingId === reviewDeleteModal.doc.id}
                  className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {actionLoadingId === reviewDeleteModal.doc.id
                    ? "Memproses..."
                    : "Setujui & Hapus"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
