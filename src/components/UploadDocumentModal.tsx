"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  X,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Globe,
  Lock,
  Calendar,
  Hash,
  Sparkles,
} from "lucide-react";
import { generateArchiveFilename } from "@/lib/fileNaming";
import {
  BULAN_INDONESIA,
  DOKUMEN_SUBCATEGORIES,
  LAPORAN_SUBCATEGORIES,
  MainCategoryCode,
  SEMESTER_OPTIONS,
  SURAT_KELUAR_TYPES,
  SURAT_MASUK_SUBCATEGORIES,
  TRIWULAN_OPTIONS,
  formatReportPeriod,
  formatUnitLetterTag,
  isYayasanAdminRole,
} from "@/lib/documentCatalog";
import { SessionUser } from "@/types";

interface UploadSuccessInfo {
  message: string;
  isCloudStorage?: boolean;
  documentNumber?: string;
  title?: string;
}

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: SessionUser;
  onSuccess: (info?: UploadSuccessInfo) => void;
  defaultMainCategory?: MainCategoryCode;
}

interface OrgUnitOption {
  id: string;
  code: string;
  name: string;
  category: string;
}

export default function UploadDocumentModal({
  isOpen,
  onClose,
  user,
  onSuccess,
  defaultMainCategory = "DOKUMEN",
}: UploadDocumentModalProps) {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentYearStr = useMemo(() => String(new Date().getFullYear()), []);
  const isYayasan = isYayasanAdminRole(user.role);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [unitId, setUnitId] = useState(user.unitId || "");
  const [units, setUnits] = useState<OrgUnitOption[]>([]);
  const [documentDate, setDocumentDate] = useState(todayStr);

  // Kategori Hierarkis (3 Induk: DOKUMEN | SURAT | LAPORAN)
  const [parentTab, setParentTab] = useState<"DOKUMEN" | "SURAT" | "LAPORAN">(
    defaultMainCategory === "SURAT_MASUK" || defaultMainCategory === "SURAT_KELUAR"
      ? "SURAT"
      : defaultMainCategory === "LAPORAN"
      ? "LAPORAN"
      : "DOKUMEN"
  );
  const [suratDirection, setSuratDirection] = useState<"SURAT_MASUK" | "SURAT_KELUAR">(
    defaultMainCategory === "SURAT_KELUAR" ? "SURAT_KELUAR" : "SURAT_MASUK"
  );

  const mainCategory: MainCategoryCode =
    parentTab === "SURAT" ? suratDirection : parentTab;

  // Sub-kategori per induk
  const [dokumenSub, setDokumenSub] = useState<string>(DOKUMEN_SUBCATEGORIES[0].code);
  const [suratMasukSub, setSuratMasukSub] = useState<string>(
    SURAT_MASUK_SUBCATEGORIES[0].code
  );
  const [suratKeluarCode, setSuratKeluarCode] = useState<string>("01");
  const [laporanSub, setLaporanSub] = useState<string>("BULANAN");

  // Penomoran Surat Keluar (Otomatis vs Manual)
  const [numberingMode, setNumberingMode] = useState<"AUTO" | "MANUAL">("AUTO");
  const [autoPreviewNumber, setAutoPreviewNumber] = useState<string>("");
  const [isLoadingSeq, setIsLoadingSeq] = useState(false);
  const [manualNumber, setManualNumber] = useState("");
  const [setAsLastSeq, setSetAsLastSeq] = useState(false);

  // Periode Dinamis Laporan
  const [reportMonth, setReportMonth] = useState<string>(
    BULAN_INDONESIA[new Date().getMonth()] || "Januari"
  );
  const [reportQuarter, setReportQuarter] = useState<string>("Triwulan I");
  const [reportSemester, setReportSemester] = useState<string>("Semester Ganjil");
  const [reportYear, setReportYear] = useState<string>(currentYearStr);
  const [reportAcademicYear, setReportAcademicYear] = useState<string>("2026/2027");

  const [isPublic, setIsPublic] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (errorMsg && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [errorMsg]);

  useEffect(() => {
    if (!isOpen) return;
    setUnitId(user.unitId || "");
    fetch("/api/kpi/organization")
      .then((r) => (r.ok ? r.json() : { units: [] }))
      .then((res) => {
        const list = (res.units || []) as OrgUnitOption[];
        setUnits(list);
      })
      .catch(() => {});
  }, [isOpen, user.unitId]);

  useEffect(() => {
    if (defaultMainCategory === "SURAT_MASUK") {
      setParentTab("SURAT");
      setSuratDirection("SURAT_MASUK");
    } else if (defaultMainCategory === "SURAT_KELUAR") {
      setParentTab("SURAT");
      setSuratDirection("SURAT_KELUAR");
    } else if (defaultMainCategory === "LAPORAN") {
      setParentTab("LAPORAN");
    } else {
      setParentTab("DOKUMEN");
    }
  }, [defaultMainCategory, isOpen]);

  const selectedUnitObj = units.find((u) => u.id === unitId);
  const effectiveUnitCode = selectedUnitObj?.code || user.unitCode || "YAYASAN";
  const effectiveUnitTag = formatUnitLetterTag(effectiveUnitCode);

  // Hitung nomor surat otomatis dari server setiap kali jenis surat / tanggal / unit berubah
  useEffect(() => {
    if (!isOpen || mainCategory !== "SURAT_KELUAR" || numberingMode !== "AUTO") {
      return;
    }
    let active = true;
    setIsLoadingSeq(true);
    const params = new URLSearchParams({
      letterCode: suratKeluarCode,
      date: documentDate,
    });
    if (unitId) params.set("unitId", unitId);
    if (effectiveUnitCode) params.set("unitCode", effectiveUnitCode);

    fetch(`/api/documents/next-number?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active && res?.previewNumber) {
          setAutoPreviewNumber(res.previewNumber);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingSeq(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, mainCategory, numberingMode, suratKeluarCode, documentDate, unitId, effectiveUnitCode]);

  if (!isOpen) return null;

  const activeSubCategory =
    mainCategory === "DOKUMEN"
      ? dokumenSub
      : mainCategory === "SURAT_MASUK"
      ? suratMasukSub
      : mainCategory === "SURAT_KELUAR"
      ? suratKeluarCode
      : laporanSub;

  const activeSuratType = SURAT_KELUAR_TYPES.find((s) => s.code === suratKeluarCode);

  const computedReportYear =
    laporanSub === "SEMESTER" ? reportAcademicYear : reportYear;

  const computedReportPeriod =
    mainCategory === "LAPORAN"
      ? formatReportPeriod({
          subCategory: laporanSub,
          month: reportMonth,
          quarter: reportQuarter,
          semester: reportSemester,
          year: computedReportYear,
        })
      : null;

  const docYear = (() => {
    const parsed = new Date(documentDate);
    return Number.isNaN(parsed.getTime())
      ? new Date().getFullYear()
      : parsed.getFullYear();
  })();

  const defaultExampleNumber = effectiveUnitTag
    ? `03.020/SPm-THI/${effectiveUnitTag}/IX/2026`
    : "03.020/SPm-THI/IX/2026";

  const fallbackAutoPreview = effectiveUnitTag
    ? `01.001/${activeSuratType?.abbr || "SK"}-THI/${effectiveUnitTag}/I/${docYear}`
    : `01.001/${activeSuratType?.abbr || "SK"}-THI/I/${docYear}`;

  const effectiveDocNumberForPreview =
    mainCategory === "SURAT_KELUAR"
      ? numberingMode === "AUTO"
        ? autoPreviewNumber || fallbackAutoPreview
        : manualNumber || defaultExampleNumber
      : manualNumber || null;

  const previewFilename = generateArchiveFilename({
    mainCategory,
    subCategory: activeSubCategory,
    letterTypeCode: mainCategory === "SURAT_KELUAR" ? suratKeluarCode : null,
    letterTypeAbbr: mainCategory === "SURAT_KELUAR" ? activeSuratType?.abbr : null,
    unitCode: effectiveUnitCode,
    documentYear: docYear,
    documentNumber: effectiveDocNumberForPreview,
    reportPeriod: computedReportPeriod,
    title: title || "PERIHAL-DOKUMEN",
    originalFilename: file?.name || "dokumen.pdf",
  }).storedFilename;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg("Pilih berkas fisik dokumen terlebih dahulu.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Perihal / Judul dokumen wajib diisi.");
      return;
    }
    if (mainCategory === "SURAT_KELUAR" && numberingMode === "MANUAL" && !manualNumber.trim()) {
      setErrorMsg("Nomor surat wajib diisi untuk mode Input Manual.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title.trim());
      if (description.trim()) {
        formData.append("description", description.trim());
      }
      formData.append("mainCategory", mainCategory);
      formData.append("subCategory", activeSubCategory);
      formData.append("documentDate", documentDate);
      formData.append("isPublic", String(isPublic));

      if (isYayasan && unitId) {
        formData.append("unitId", unitId);
      }

      if (mainCategory === "SURAT_KELUAR") {
        formData.append("letterTypeCode", suratKeluarCode);
        formData.append("numberingMode", numberingMode);
        if (numberingMode === "MANUAL") {
          formData.append("documentNumber", manualNumber.trim());
          formData.append("setAsLastSeq", String(setAsLastSeq));
        }
      } else {
        if (manualNumber.trim()) {
          formData.append("documentNumber", manualNumber.trim());
        }
      }

      if (mainCategory === "LAPORAN") {
        formData.append("reportMonth", reportMonth);
        formData.append("reportQuarter", reportQuarter);
        formData.append("reportSemester", reportSemester);
        formData.append("reportYear", computedReportYear);
        if (computedReportPeriod) {
          formData.append("reportPeriod", computedReportPeriod);
        }
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;
      if (contentType.includes("application/json")) {
        data = await res.json().catch(() => null);
      } else {
        const rawText = await res.text().catch(() => "");
        if (!res.ok) {
          if (res.status === 413) {
            throw new Error(
              "Ukuran berkas melebihi batas unggahan server (HTTP 413). Kompres berkas lalu coba lagi."
            );
          }
          if (res.status === 401) {
            throw new Error("Sesi login Anda telah berakhir. Silakan muat ulang halaman dan login kembali.");
          }
          if (res.status === 502 || res.status === 504) {
            throw new Error(`Server sedang tidak merespons (HTTP ${res.status}). Silakan coba beberapa saat lagi.`);
          }
          throw new Error(
            rawText && rawText.length < 200
              ? rawText
              : `Gagal mengunggah dokumen (HTTP ${res.status}).`
          );
        }
      }

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error(
            data?.message || "Sesi login Anda telah berakhir. Silakan login kembali."
          );
        }
        throw new Error(data?.message || `Gagal mengunggah dokumen (HTTP ${res.status}).`);
      }

      setFile(null);
      setTitle("");
      setDescription("");
      setManualNumber("");
      setSetAsLastSeq(false);
      const uploadedTitle = data?.data?.title || title.trim();
      const uploadedNumber = data?.data?.documentNumber;
      const uploadMessage = data?.message || "Dokumen berhasil diunggah.";
      const detailText = [uploadedNumber, uploadedTitle].filter(Boolean).join(" — ");

      if (data?.isCloudStorage === false) {
        toast.warning(uploadMessage, { description: detailText || undefined });
      } else {
        toast.success(uploadMessage, { description: detailText || undefined });
      }

      onSuccess({
        message: uploadMessage,
        isCloudStorage: data?.isCloudStorage,
        documentNumber: uploadedNumber,
        title: uploadedTitle,
      });
      onClose();
    } catch (err: any) {
      const msg = err.message || "Terjadi kesalahan saat mengunggah.";
      setErrorMsg(msg);
      toast.error("Gagal mengunggah dokumen", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2.5 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-emerald-900/10"
          >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#005929] to-[#00834A] text-white shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-[#D6AD50]" />
              Unggah Arsip Dokumen, Surat &amp; Laporan
            </h2>
            <p className="text-[11px] text-emerald-100 mt-0.5">
              Penomoran terstandar THI &amp; penyimpanan otomatis ke Google Drive Yayasan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
            {errorMsg && (
              <div
                ref={errorRef}
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. Struktur Kategori Induk (3 Tab) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                1. Kategori Induk Arsip <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "DOKUMEN", label: "Dokumen", sub: "Non-Surat" },
                  { id: "SURAT", label: "Surat", sub: "Masuk & Keluar" },
                  { id: "LAPORAN", label: "Laporan", sub: "Periodik Unit" },
                ].map((tab) => {
                  const active = parentTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setParentTab(tab.id as "DOKUMEN" | "SURAT" | "LAPORAN")
                      }
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? "bg-emerald-50 border-[#005929] ring-2 ring-[#005929]/20"
                          : "bg-white border-gray-200 hover:border-emerald-300"
                      }`}
                    >
                      <span
                        className={`block font-bold text-xs ${
                          active ? "text-[#005929]" : "text-gray-800"
                        }`}
                      >
                        {tab.label}
                      </span>
                      <span className="block text-[10px] text-gray-500 mt-0.5">
                        {tab.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sub-toggle Surat Masuk vs Surat Keluar */}
              {parentTab === "SURAT" && (
                <div className="mt-2 grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSuratDirection("SURAT_MASUK")}
                    className={`py-1.5 rounded-lg font-semibold text-xs transition-all ${
                      suratDirection === "SURAT_MASUK"
                        ? "bg-white text-[#005929] shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Surat Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuratDirection("SURAT_KELUAR")}
                    className={`py-1.5 rounded-lg font-semibold text-xs transition-all ${
                      suratDirection === "SURAT_KELUAR"
                        ? "bg-white text-[#005929] shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Surat Keluar (01–19)
                  </button>
                </div>
              )}
            </div>

            {/* 2. Unit Kerja (Terkunci untuk User Unit) & Tanggal Dokumen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-1">
                  <span>
                    Unit / Bidang <span className="text-rose-500">*</span>
                  </span>
                  {!isYayasan && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      <Lock className="w-2.5 h-2.5" />
                      Terkunci sesuai unit
                    </span>
                  )}
                </label>
                <select
                  value={unitId}
                  disabled={!isYayasan}
                  onChange={(e) => setUnitId(e.target.value)}
                  className={`w-full text-xs px-3 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#005929]/30 ${
                    !isYayasan
                      ? "bg-gray-100 text-gray-600 border-gray-200 cursor-not-allowed"
                      : "bg-white border-gray-200"
                  }`}
                >
                  {units.length > 0 ? (
                    units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.code})
                      </option>
                    ))
                  ) : (
                    <option value={user.unitId || ""}>
                      {user.unitName || "Unit Saya"} ({user.unitCode || "UNIT"})
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Tanggal Dokumen / Surat <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    required
                    value={documentDate}
                    onChange={(e) => setDocumentDate(e.target.value)}
                    className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>
            </div>

            {/* 3. Sub-Kategori / Jenis Dinamis */}
            {mainCategory === "DOKUMEN" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Sub-Dokumen <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={dokumenSub}
                    onChange={(e) => setDokumenSub(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  >
                    {DOKUMEN_SUBCATEGORIES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nomor Dokumen <span className="text-gray-400">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto jika dikosongkan"
                    value={manualNumber}
                    onChange={(e) => setManualNumber(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>
            )}

            {mainCategory === "SURAT_MASUK" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Klasifikasi Asal Surat <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={suratMasukSub}
                    onChange={(e) => setSuratMasukSub(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  >
                    {SURAT_MASUK_SUBCATEGORIES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nomor Surat Pengirim <span className="text-gray-400">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 421.3/112/Disdik/2026"
                    value={manualNumber}
                    onChange={(e) => setManualNumber(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>
            )}

            {mainCategory === "SURAT_KELUAR" && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#005929] mb-1">
                    Jenis Surat Resmi (Kode 01–19) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={suratKeluarCode}
                    onChange={(e) => setSuratKeluarCode(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30 font-medium"
                  >
                    {SURAT_KELUAR_TYPES.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code} — {t.label} ({t.abbr})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Toggle Mode Penomoran */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-gray-700 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5 text-[#005929]" />
                      Mode Penomoran Surat Keluar
                    </span>
                    <div className="inline-flex rounded-lg bg-white border border-gray-200 p-0.5">
                      <button
                        type="button"
                        onClick={() => setNumberingMode("AUTO")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                          numberingMode === "AUTO"
                            ? "bg-[#005929] text-white"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        Otomatis
                      </button>
                      <button
                        type="button"
                        onClick={() => setNumberingMode("MANUAL")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                          numberingMode === "MANUAL"
                            ? "bg-[#D6AD50] text-white"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        Input Manual (Arsip Lama)
                      </button>
                    </div>
                  </div>

                  {numberingMode === "AUTO" ? (
                    <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-gray-500 block">
                          Preview Nomor Surat Berikutnya (Read-Only):
                        </span>
                        <code className="font-mono text-xs font-bold text-[#005929]">
                          {isLoadingSeq
                            ? "Menghitung nomor urut..."
                            : autoPreviewNumber || "Memuat..."}
                        </code>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                        <Sparkles className="w-3 h-3" />
                        Auto Counter
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        required
                        placeholder={defaultExampleNumber}
                        value={manualNumber}
                        onChange={(e) => setManualNumber(e.target.value)}
                        className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#D6AD50]"
                      />
                      <label className="flex items-start gap-2 text-[11px] text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={setAsLastSeq}
                          onChange={(e) => setSetAsLastSeq(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          Jadikan sebagai nomor urut terakhir{" "}
                          <span className="text-gray-500">
                            (jika tidak dicentang, counter penomoran otomatis tidak akan berubah)
                          </span>
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {mainCategory === "LAPORAN" && (
              <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      Sub-Kategori Laporan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={laporanSub}
                      onChange={(e) => setLaporanSub(e.target.value)}
                      className="w-full text-xs px-3 py-2.5 rounded-xl border border-amber-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#D6AD50]"
                    >
                      {LAPORAN_SUBCATEGORIES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Nomor Dokumen Laporan <span className="text-gray-400">(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Opsional / teks bebas"
                      value={manualNumber}
                      onChange={(e) => setManualNumber(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                    />
                  </div>
                </div>

                {/* Input Periode Laporan Dinamis */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {laporanSub === "BULANAN" && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Bulan Laporan <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={reportMonth}
                        onChange={(e) => setReportMonth(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        {BULAN_INDONESIA.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {laporanSub === "TRIWULAN" && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Triwulan Laporan <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={reportQuarter}
                        onChange={(e) => setReportQuarter(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        {TRIWULAN_OPTIONS.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {laporanSub === "SEMESTER" && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Semester <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={reportSemester}
                        onChange={(e) => setReportSemester(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        {SEMESTER_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className={laporanSub === "TAHUNAN" ? "sm:col-span-2" : ""}>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      {laporanSub === "SEMESTER" ? "Tahun Ajaran" : "Tahun"}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    {laporanSub === "SEMESTER" ? (
                      <select
                        value={reportAcademicYear}
                        onChange={(e) => setReportAcademicYear(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        <option value="2025/2026">2025/2026</option>
                        <option value="2026/2027">2026/2027</option>
                        <option value="2027/2028">2027/2028</option>
                        <option value="2028/2029">2028/2029</option>
                      </select>
                    ) : (
                      <select
                        value={reportYear}
                        onChange={(e) => setReportYear(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        {[2024, 2025, 2026, 2027, 2028, 2029].map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-amber-900 bg-white/80 px-3 py-1.5 rounded-lg border border-amber-200">
                  Periode tersimpan:{" "}
                  <strong className="font-semibold">{computedReportPeriod}</strong>
                </div>
              </div>
            )}

            {/* 4. Perihal / Judul & Deskripsi */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Perihal / Judul Dokumen <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Permohonan Izin Studi Banding Kurikulum"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Deskripsi / Ringkasan Isi <span className="text-gray-400">(Opsional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="Terangkan pokok pembahasan, lampiran, atau catatan arsip..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
              />
            </div>

            {/* 5. Berkas Fisik + Preview Nama File Otomatis */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Berkas Fisik (PDF / Dokumen) <span className="text-rose-500">*</span>
              </label>
              <div className="border-2 border-dashed border-gray-200 hover:border-[#00834A] rounded-xl p-3.5 text-center cursor-pointer transition-colors bg-gray-50/40">
                <input
                  type="file"
                  id="docFileInput"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setFile(e.target.files[0]);
                    }
                  }}
                />
                <label htmlFor="docFileInput" className="cursor-pointer block">
                  <FileText className="w-7 h-7 text-[#00834A] mx-auto mb-1" />
                  {file ? (
                    <div>
                      <span className="text-xs font-semibold text-[#005929] block">
                        {file.name}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-semibold text-gray-700 block">
                        Klik untuk memilih file dokumen
                      </span>
                      <span className="text-[10px] text-gray-400">
                        Format disarankan: PDF, DOCX, XLSX (Maks. 25MB)
                      </span>
                    </div>
                  )}
                </label>
              </div>
            </div>

            {/* Auto-rename preview callout */}
            <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
              <span className="text-[11px] font-semibold text-emerald-900 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Nama File Otomatis di Google Drive (Karakter &quot;/&quot; disanitasi menjadi &quot;-&quot;):
              </span>
              <code className="text-[11px] text-emerald-900 break-all font-mono block mt-1 bg-white/90 px-2 py-1.5 rounded-lg border border-emerald-200">
                {previewFilename}
              </code>
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="mt-0.5"
              />
              <div className="text-xs">
                <span className="font-bold text-teal-900 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-teal-700" />
                  Dokumen Publik (Dapat diakses seluruh unit &amp; pegawai)
                </span>
              </div>
            </label>
          </div>

          <div className="px-4 py-3 sm:px-5 border-t border-gray-100 bg-gray-50/70 space-y-2 shrink-0">
            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="line-clamp-2">{errorMsg}</span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2 text-xs font-bold text-white bg-[#005929] hover:bg-[#00834A] rounded-xl transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Mengunggah...
                  </>
                ) : (
                  "Simpan & Unggah"
                )}
              </button>
            </div>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
