"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  MapPin,
  Map as MapIcon,
  Plus,
  Search,
  ExternalLink,
  FileText,
  Edit3,
  Trash2,
  X,
  Globe,
  Layers,
  CheckCircle2,
  Clock,
  AlertCircle,
  Compass,
} from "lucide-react";
import { SessionUser } from "@/types";
import { parseGmapsInput } from "@/lib/landAssetMap";

interface LandAssetItem {
  id: string;
  assetNumber?: number | null;
  name: string;
  assetType: string;
  location?: string | null;
  areaSqm?: number | null;
  valuation?: number | null;
  ownershipStatus?: string | null;
  ownershipNumber?: string | null;
  scanDocumentName?: string | null;
  scanDocumentUrl?: string | null;
  action?: string | null;
  priority?: string | null;
  progressStatus: string;
  targetCompletion?: string | null;
  gmapsInput?: string | null;
  bhumiUrl?: string | null;
  notes?: string | null;
}

interface LandSummary {
  totalCount: number;
  totalAreaSqm: number;
  mappedCount: number;
  byLocation: Array<{ location: string; areaSqm: number; count: number }>;
  byOwnership: Array<{ status: string; areaSqm: number; count: number }>;
}

const OWNERSHIP_OPTIONS = ["SERTIFIKAT WAKAF", "SHM", "AJB", "AIW", "LAINNYA"];
const PRIORITY_OPTIONS = ["Tinggi", "Sedang", "Rendah"];
const PROGRESS_OPTIONS = ["Belum Dimulai", "Sedang Berjalan", "Selesai"];

export default function LandAssetsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [assets, setAssets] = useState<LandAssetItem[]>([]);
  const [summary, setSummary] = useState<LandSummary>({
    totalCount: 0,
    totalAreaSqm: 0,
    mappedCount: 0,
    byLocation: [],
    byOwnership: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState("");
  const [progressFilter, setProgressFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  // Map Viewer Modal
  const [mapViewerAsset, setMapViewerAsset] = useState<LandAssetItem | null>(null);
  const [activeMapTab, setActiveMapTab] = useState<"gmaps" | "bhumi">("gmaps");
  const [showBhumiIframe, setShowBhumiIframe] = useState(false);

  // Add / Edit Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<LandAssetItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Form fields
  const [fAssetNumber, setFAssetNumber] = useState("");
  const [fName, setFName] = useState("");
  const [fAssetType, setFAssetType] = useState("Tanah");
  const [fLocation, setFLocation] = useState("");
  const [fAreaSqm, setFAreaSqm] = useState("");
  const [fValuation, setFValuation] = useState("");
  const [fOwnershipStatus, setFOwnershipStatus] = useState("");
  const [fOwnershipNumber, setFOwnershipNumber] = useState("");
  const [fScanDocumentName, setFScanDocumentName] = useState("");
  const [fScanDocumentUrl, setFScanDocumentUrl] = useState("");
  const [fAction, setFAction] = useState("");
  const [fPriority, setFPriority] = useState("");
  const [fProgressStatus, setFProgressStatus] = useState("Belum Dimulai");
  const [fTargetCompletion, setFTargetCompletion] = useState("");
  const [fGmapsInput, setFGmapsInput] = useState("");
  const [fBhumiUrl, setFBhumiUrl] = useState("");
  const [fNotes, setFNotes] = useState("");

  const canAccess = user?.role === "SUPERADMIN" || user?.role === "YAYASAN";
  const canManage = canAccess;
  const isSuperadmin = user?.role === "SUPERADMIN";

  const fetchAssets = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (locationFilter) params.set("location", locationFilter);
      if (ownershipFilter) params.set("ownershipStatus", ownershipFilter);
      if (progressFilter) params.set("progressStatus", progressFilter);
      if (priorityFilter) params.set("priority", priorityFilter);

      const res = await fetch(`/api/land-assets?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setAssets(json.data || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (e) {
      console.error("Failed to fetch land assets:", e);
    } finally {
      setIsLoading(false);
    }
  }, [search, locationFilter, ownershipFilter, progressFilter, priorityFilter]);

  useEffect(() => {
    if (canAccess) {
      fetchAssets();
    }
  }, [canAccess, fetchAssets]);

  if (user && !canAccess) {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-3xl text-center space-y-2">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-900">Akses Ditolak</h2>
        <p className="text-xs text-rose-700">
          Modul Peta Asset Tanah hanya dapat diakses oleh pengguna Yayasan dan Superadmin.
        </p>
      </div>
    );
  }

  const openAddModal = () => {
    setEditingAsset(null);
    setFAssetNumber("");
    setFName("");
    setFAssetType("Tanah");
    setFLocation("");
    setFAreaSqm("");
    setFValuation("");
    setFOwnershipStatus("");
    setFOwnershipNumber("");
    setFScanDocumentName("");
    setFScanDocumentUrl("");
    setFAction("");
    setFPriority("Sedang");
    setFProgressStatus("Belum Dimulai");
    setFTargetCompletion("");
    setFGmapsInput("");
    setFBhumiUrl("");
    setFNotes("");
    setFormError("");
    setFormModalOpen(true);
  };

  const openEditModal = (item: LandAssetItem) => {
    setEditingAsset(item);
    setFAssetNumber(item.assetNumber != null ? String(item.assetNumber) : "");
    setFName(item.name || "");
    setFAssetType(item.assetType || "Tanah");
    setFLocation(item.location || "");
    setFAreaSqm(item.areaSqm != null ? String(item.areaSqm) : "");
    setFValuation(item.valuation != null ? String(item.valuation) : "");
    setFOwnershipStatus(item.ownershipStatus || "");
    setFOwnershipNumber(item.ownershipNumber || "");
    setFScanDocumentName(item.scanDocumentName || "");
    setFScanDocumentUrl(item.scanDocumentUrl || "");
    setFAction(item.action || "");
    setFPriority(item.priority || "");
    setFProgressStatus(item.progressStatus || "Belum Dimulai");
    setFTargetCompletion(item.targetCompletion || "");
    setFGmapsInput(item.gmapsInput || "");
    setFBhumiUrl(item.bhumiUrl || "");
    setFNotes(item.notes || "");
    setFormError("");
    setFormModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFormError("");

    try {
      const payload = {
        assetNumber: fAssetNumber,
        name: fName,
        assetType: fAssetType,
        location: fLocation,
        areaSqm: fAreaSqm,
        valuation: fValuation,
        ownershipStatus: fOwnershipStatus,
        ownershipNumber: fOwnershipNumber,
        scanDocumentName: fScanDocumentName,
        scanDocumentUrl: fScanDocumentUrl,
        action: fAction,
        priority: fPriority,
        progressStatus: fProgressStatus,
        targetCompletion: fTargetCompletion,
        gmapsInput: fGmapsInput,
        bhumiUrl: fBhumiUrl,
        notes: fNotes,
      };

      const url = editingAsset ? `/api/land-assets/${editingAsset.id}` : "/api/land-assets";
      const method = editingAsset ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Gagal menyimpan data asset tanah.");
      }

      setFormModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      setFormError(err.message || "Terjadi kesalahan saat menyimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAsset = async (item: LandAssetItem) => {
    if (!confirm(`Hapus asset tanah "${item.name}" secara permanen?`)) return;
    try {
      const res = await fetch(`/api/land-assets/${item.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Gagal menghapus asset tanah.");
      } else {
        fetchAssets();
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus asset.");
    }
  };

  const openMapViewer = (item: LandAssetItem) => {
    setMapViewerAsset(item);
    setShowBhumiIframe(false);
    if (item.gmapsInput) {
      setActiveMapTab("gmaps");
    } else if (item.bhumiUrl) {
      setActiveMapTab("bhumi");
    } else {
      setActiveMapTab("gmaps");
    }
  };

  const parsedFormGmaps = parseGmapsInput(fGmapsInput);
  const parsedViewerGmaps = mapViewerAsset ? parseGmapsInput(mapViewerAsset.gmapsInput) : null;

  const uniqueLocations = Array.from(
    new Set(summary.byLocation.map((l) => l.location).filter((l) => l && l !== "Belum Ditentukan"))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
            <MapPin className="w-6 h-6 text-[#005929]" />
            Peta Asset Tanah Yayasan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Inventarisasi bidang tanah YPI Tunas Harapan Ilahi, legalitas sertifikat, dokumen scan,
            serta integrasi peta Google Maps &amp; Bhumi ATR/BPN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://bhumi.atrbpn.go.id/peta"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold rounded-2xl shadow-sm transition-all flex items-center gap-2"
          >
            <Globe className="w-4 h-4 text-sky-600" />
            Portal Bhumi ATR/BPN
            <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
          </a>

          {canManage && (
            <button
              onClick={openAddModal}
              className="px-5 py-2.5 bg-[#005929] hover:bg-[#087A50] text-white text-xs font-bold rounded-2xl shadow-md shadow-emerald-700/20 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Tambah Asset Tanah
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Total Bidang Tanah
          </p>
          <p className="text-2xl font-black text-gray-900 mt-1">
            {summary.totalCount} <span className="text-xs font-semibold text-gray-500">Bidang</span>
          </p>
          <p className="text-[11px] text-emerald-700 font-medium mt-1">
            {summary.mappedCount} bidang sudah memiliki link peta
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Total Luas Tanah
          </p>
          <p className="text-2xl font-black text-[#005929] mt-1">
            {summary.totalAreaSqm.toLocaleString("id-ID")}{" "}
            <span className="text-xs font-semibold text-gray-500">m²</span>
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Tersebar di {summary.byLocation.length} wilayah lokasi
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
            Berdasarkan Lokasi
          </p>
          <div className="space-y-1 max-h-24 overflow-y-auto pr-1 text-[11px]">
            {summary.byLocation.map((loc) => (
              <div key={loc.location} className="flex items-center justify-between">
                <span className="text-gray-700 font-medium truncate">{loc.location}</span>
                <span className="font-bold text-gray-900 shrink-0 ml-2">
                  {loc.areaSqm.toLocaleString("id-ID")} m² ({loc.count})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
            Bukti Kepemilikan
          </p>
          <div className="space-y-1 max-h-24 overflow-y-auto pr-1 text-[11px]">
            {summary.byOwnership.map((own) => (
              <div key={own.status} className="flex items-center justify-between">
                <span className="text-gray-700 font-medium truncate">{own.status}</span>
                <span className="font-bold text-gray-900 shrink-0 ml-2">
                  {own.areaSqm.toLocaleString("id-ID")} m² ({own.count})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bar Pencarian & Filter */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center justify-between">
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama tanah, nomor bukti, lokasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#005929]/30 outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Lokasi</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={ownershipFilter}
            onChange={(e) => setOwnershipFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Bukti Kepemilikan</option>
            {OWNERSHIP_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Prioritas</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={progressFilter}
            onChange={(e) => setProgressFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Status</option>
            {PROGRESS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel Asset Tanah */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/80 text-[11px] uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-3 py-3 w-10">No</th>
                <th className="px-3 py-3">Nama Asset &amp; Lokasi</th>
                <th className="px-3 py-3 text-right">Luas</th>
                <th className="px-3 py-3">Bukti Kepemilikan &amp; Scan</th>
                <th className="px-3 py-3">Action &amp; Progress</th>
                <th className="px-3 py-3">Peta Lokasi</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                    Memuat data asset tanah...
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                    Tidak ada data asset tanah yang sesuai filter.
                  </td>
                </tr>
              ) : (
                assets.map((item, idx) => {
                  const hasGmaps = Boolean(item.gmapsInput);
                  const hasBhumi = Boolean(item.bhumiUrl);
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 transition-colors align-top">
                      <td className="px-3 py-3 font-mono text-[11px] text-gray-400">
                        {item.assetNumber ?? idx + 1}
                      </td>

                      <td className="px-3 py-3 min-w-[200px] max-w-[250px]">
                        <p className="font-bold text-gray-900 leading-snug">{item.name}</p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <MapPin className="w-2.5 h-2.5" />
                            {item.location || "Lokasi belum diisi"}
                          </span>
                          <span className="text-[10px] text-gray-400">{item.assetType}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap font-bold text-gray-900">
                        {item.areaSqm != null ? `${item.areaSqm.toLocaleString("id-ID")} m²` : "-"}
                      </td>

                      <td className="px-3 py-3 min-w-[210px] max-w-[270px] space-y-1">
                        {item.ownershipStatus ? (
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            {item.ownershipStatus}
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-400 italic">Belum ada status</span>
                        )}
                        {item.ownershipNumber && (
                          <p className="text-[11px] text-gray-700 leading-snug">
                            {item.ownershipNumber}
                          </p>
                        )}
                        {item.scanDocumentUrl ? (
                          <a
                            href={item.scanDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#005929] hover:underline"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {item.scanDocumentName || "Lihat Scan Dokumen"}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ) : item.scanDocumentName ? (
                          <p className="text-[11px] text-gray-500">{item.scanDocumentName}</p>
                        ) : null}
                      </td>

                      <td className="px-3 py-3 min-w-[180px] space-y-1">
                        {item.action && (
                          <p className="text-[11px] font-medium text-gray-800 leading-snug">
                            {item.action}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              item.progressStatus === "Selesai"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : item.progressStatus === "Sedang Berjalan"
                                ? "bg-sky-50 text-sky-700 border-sky-200"
                                : "bg-gray-50 text-gray-600 border-gray-200"
                            }`}
                          >
                            {item.progressStatus === "Selesai" ? (
                              <CheckCircle2 className="w-2.5 h-2.5" />
                            ) : (
                              <Clock className="w-2.5 h-2.5" />
                            )}
                            {item.progressStatus}
                          </span>
                          {item.priority && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                item.priority === "Tinggi"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : item.priority === "Sedang"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-slate-50 text-slate-600 border-slate-200"
                              }`}
                            >
                              {item.priority}
                            </span>
                          )}
                        </div>
                        {item.targetCompletion && (
                          <p className="text-[10px] text-gray-400">
                            Target: {item.targetCompletion}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 min-w-[155px]">
                        <div className="flex flex-col gap-1.5 items-start">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                hasGmaps
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-gray-50 text-gray-400 border-gray-200"
                              }`}
                            >
                              GMaps {hasGmaps ? "✓" : "—"}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                hasBhumi
                                  ? "bg-sky-50 text-sky-700 border-sky-200"
                                  : "bg-gray-50 text-gray-400 border-gray-200"
                              }`}
                            >
                              Bhumi {hasBhumi ? "✓" : "—"}
                            </span>
                          </div>
                          <button
                            onClick={() => openMapViewer(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#005929] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                          >
                            <MapIcon className="w-3 h-3" />
                            Lihat Peta
                          </button>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {canManage && (
                            <button
                              onClick={() => openEditModal(item)}
                              className="p-1.5 text-gray-600 hover:text-[#005929] hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Edit Asset & Link Peta"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {isSuperadmin && (
                            <button
                              onClick={() => handleDeleteAsset(item)}
                              className="p-1.5 text-gray-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Hapus Asset"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Modal Viewer Peta (Google Maps & Bhumi ATR/BPN) */}
      {mapViewerAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-[#005929] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <MapIcon className="w-4 h-4 text-[#D6AD50]" />
                  Peta Lokasi: {mapViewerAsset.name}
                </h3>
                <p className="text-[11px] text-emerald-100 mt-0.5">
                  {mapViewerAsset.location || "Lokasi belum diisi"} •{" "}
                  {mapViewerAsset.areaSqm != null
                    ? `${mapViewerAsset.areaSqm.toLocaleString("id-ID")} m²`
                    : "Luas belum dihitung"}{" "}
                  • {mapViewerAsset.ownershipStatus || "-"}
                </p>
              </div>
              <button
                onClick={() => setMapViewerAsset(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Peta */}
            <div className="px-6 pt-3 pb-2 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveMapTab("gmaps")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    activeMapTab === "gmaps"
                      ? "bg-[#005929] text-white shadow-sm"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  Google Maps / Koordinat
                </button>
                <button
                  onClick={() => setActiveMapTab("bhumi")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    activeMapTab === "bhumi"
                      ? "bg-sky-700 text-white shadow-sm"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Peta Bhumi ATR/BPN
                </button>
              </div>

              {canManage && (
                <button
                  onClick={() => {
                    const target = mapViewerAsset;
                    setMapViewerAsset(null);
                    openEditModal(target);
                  }}
                  className="text-xs font-semibold text-[#005929] hover:underline flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Link Peta
                </button>
              )}
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {activeMapTab === "gmaps" ? (
                parsedViewerGmaps && parsedViewerGmaps.kind !== "empty" ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200">
                      <div>
                        <p className="text-[11px] font-semibold text-gray-500">
                          Input Koordinat / Link Google Maps:
                        </p>
                        <p className="font-mono text-xs text-gray-900 break-all">
                          {mapViewerAsset.gmapsInput}
                        </p>
                      </div>
                      {parsedViewerGmaps.directUrl && (
                        <a
                          href={parsedViewerGmaps.directUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-[#005929] hover:bg-[#087A50] text-white font-bold inline-flex items-center gap-1.5 shrink-0"
                        >
                          Buka di Google Maps
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    {parsedViewerGmaps.embedUrl ? (
                      <div className="rounded-2xl overflow-hidden border border-gray-200 h-[380px] bg-gray-100">
                        <iframe
                          src={parsedViewerGmaps.embedUrl}
                          className="w-full h-full border-0"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 text-center space-y-2">
                        <p className="font-semibold">
                          Link pendek Google Maps tidak dapat di-embed langsung.
                        </p>
                        <p className="text-[11px]">
                          Gunakan tombol &ldquo;Buka di Google Maps&rdquo; di atas, atau masukkan
                          koordinat (contoh: <code>-6.178306, 106.631889</code>) / link embed untuk
                          menampilkan pratinjau peta langsung di sini.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-8 rounded-2xl border border-dashed border-gray-300 text-center space-y-2 text-gray-500">
                    <Compass className="w-8 h-8 mx-auto text-gray-300" />
                    <p className="font-semibold text-gray-700">
                      Koordinat atau Embed Google Maps belum diisi.
                    </p>
                    <p className="text-[11px]">
                      Klik &ldquo;Edit Link Peta&rdquo; untuk menempelkan koordinat atau link embed
                      Google Maps.
                    </p>
                  </div>
                )
              ) : mapViewerAsset.bhumiUrl ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-sky-50/70 p-4 rounded-2xl border border-sky-200">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-sky-900">
                        Link Share Peta Bhumi ATR/BPN:
                      </p>
                      <p className="font-mono text-[11px] text-sky-800 break-all mt-0.5">
                        {mapViewerAsset.bhumiUrl}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowBhumiIframe(!showBhumiIframe)}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-gray-50 text-sky-800 border border-sky-200 font-semibold"
                      >
                        {showBhumiIframe ? "Tutup Preview" : "Coba Preview Inline"}
                      </button>
                      <a
                        href={mapViewerAsset.bhumiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold inline-flex items-center gap-1.5"
                      >
                        Buka di Bhumi ATR/BPN
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  {showBhumiIframe ? (
                    <div className="space-y-2">
                      <div className="rounded-2xl overflow-hidden border border-gray-200 h-[380px] bg-gray-100">
                        <iframe
                          src={mapViewerAsset.bhumiUrl}
                          className="w-full h-full border-0"
                          loading="lazy"
                        />
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Catatan: Jika portal Bhumi ATR/BPN memblokir tampilan iframe di browser,
                        gunakan tombol &ldquo;Buka di Bhumi ATR/BPN&rdquo; untuk membuka bidang
                        tanah langsung di tab baru.
                      </p>
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl border border-gray-200 bg-gray-50 text-gray-600 text-[11px] leading-relaxed">
                      Klik <strong>&ldquo;Buka di Bhumi ATR/BPN&rdquo;</strong> untuk melihat posisi
                      persil/bidang tanah resmi pada peta interaktif Kementerian ATR/BPN (
                      <code>bhumi.atrbpn.go.id/peta</code>).
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-8 rounded-2xl border border-dashed border-gray-300 text-center space-y-2 text-gray-500">
                  <Layers className="w-8 h-8 mx-auto text-gray-300" />
                  <p className="font-semibold text-gray-700">
                    Link Bhumi ATR/BPN belum ditempelkan.
                  </p>
                  <p className="text-[11px]">
                    Buka{" "}
                    <a
                      href="https://bhumi.atrbpn.go.id/peta"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-700 underline"
                    >
                      bhumi.atrbpn.go.id/peta
                    </a>
                    , salin link share lokasi bidang, lalu tempel di menu Edit Asset.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Asset Tanah */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D6AD50]" />
                {editingAsset ? `Edit Asset Tanah: ${editingAsset.name}` : "Tambah Asset Tanah Baru"}
              </h3>
              <button
                onClick={() => setFormModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="p-6 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">No. Urut</label>
                  <input
                    type="number"
                    value={fAssetNumber}
                    onChange={(e) => setFAssetNumber(e.target.value)}
                    placeholder="Otomatis"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-gray-700 mb-1">
                    Nama Asset <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={fName}
                    onChange={(e) => setFName(e.target.value)}
                    placeholder="Contoh: Tanah eks Komariah (Kokom)"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jenis Asset</label>
                  <input
                    value={fAssetType}
                    onChange={(e) => setFAssetType(e.target.value)}
                    placeholder="Tanah"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Lokasi</label>
                  <input
                    value={fLocation}
                    onChange={(e) => setFLocation(e.target.value)}
                    placeholder="Sambi Doyong / Palima Serang / ..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Luas (m²)</label>
                  <input
                    type="number"
                    step="any"
                    value={fAreaSqm}
                    onChange={(e) => setFAreaSqm(e.target.value)}
                    placeholder="Contoh: 123"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Valuasi (Rp)</label>
                  <input
                    type="number"
                    step="any"
                    value={fValuation}
                    onChange={(e) => setFValuation(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Status Bukti Kepemilikan
                  </label>
                  <select
                    value={fOwnershipStatus}
                    onChange={(e) => setFOwnershipStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]/30"
                  >
                    <option value="">-- Pilih Status Bukti --</option>
                    {OWNERSHIP_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Nomor Bukti Kepemilikan
                  </label>
                  <input
                    value={fOwnershipNumber}
                    onChange={(e) => setFOwnershipNumber(e.target.value)}
                    placeholder="Contoh: AJB No.5 2021 atas nama ..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Nama File Scan Dokumen
                  </label>
                  <input
                    value={fScanDocumentName}
                    onChange={(e) => setFScanDocumentName(e.target.value)}
                    placeholder="Contoh: Salinan AJB.pdf"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Link Scan Dokumen (Google Drive)
                  </label>
                  <input
                    type="url"
                    value={fScanDocumentUrl}
                    onChange={(e) => setFScanDocumentUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              {/* 2 INPUT PETA LOKASI */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                <p className="font-bold text-[#005929] flex items-center gap-1.5">
                  <MapIcon className="w-4 h-4" />
                  Integrasi Peta Lokasi (2 Input)
                </p>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    1. Koordinat atau Link / Embed Google Maps
                  </label>
                  <input
                    value={fGmapsInput}
                    onChange={(e) => setFGmapsInput(e.target.value)}
                    placeholder="Contoh: -6.178306, 106.631889 atau https://www.google.com/maps/embed?..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]/30 font-mono text-[11px]"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">
                    Bisa isi koordinat (<code>lat, lng</code>), URL Google Maps, atau tag{" "}
                    <code>&lt;iframe&gt;</code> embed.
                    {parsedFormGmaps.embedUrl && (
                      <span className="ml-1.5 text-emerald-700 font-semibold">
                        ✓ Siap ditampilkan sebagai peta interaktif
                      </span>
                    )}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-gray-700">
                      2. Link Share Peta Bhumi ATR/BPN
                    </label>
                    <a
                      href="https://bhumi.atrbpn.go.id/peta"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold text-sky-700 hover:underline inline-flex items-center gap-1"
                    >
                      Buka bhumi.atrbpn.go.id/peta
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={fBhumiUrl}
                    onChange={(e) => setFBhumiUrl(e.target.value)}
                    placeholder="Tempel link share dari https://bhumi.atrbpn.go.id/peta..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-sky-500/30 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-gray-700 mb-1">Action</label>
                  <input
                    value={fAction}
                    onChange={(e) => setFAction(e.target.value)}
                    placeholder="Pengurusan Ikrar Wakaf"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Prioritas</label>
                  <select
                    value={fPriority}
                    onChange={(e) => setFPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
                  >
                    <option value="">-- Pilih --</option>
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Status</label>
                  <select
                    value={fProgressStatus}
                    onChange={(e) => setFProgressStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
                  >
                    {PROGRESS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Target Selesai</label>
                  <input
                    value={fTargetCompletion}
                    onChange={(e) => setFTargetCompletion(e.target.value)}
                    placeholder="Contoh: December 2026"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Catatan</label>
                  <input
                    value={fNotes}
                    onChange={(e) => setFNotes(e.target.value)}
                    placeholder="Catatan tambahan (opsional)"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 font-bold text-white bg-[#005929] hover:bg-[#087A50] rounded-xl disabled:opacity-50"
                >
                  {isSaving ? "Menyimpan..." : "Simpan Asset Tanah"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
