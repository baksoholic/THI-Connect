"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Camera,
  Upload,
  Search,
  Filter,
  ExternalLink,
  Eye,
  Edit3,
  Trash2,
  X,
  Plus,
  FileSpreadsheet,
  FileDown,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Receipt,
  TrendingUp,
  Image as ImageIcon,
  RotateCcw,
  Lock,
} from "lucide-react";
import { SessionUser } from "@/types";
import {
  HOUSEHOLD_EXPENSE_CATEGORIES,
  HOUSEHOLD_INCOME_CATEGORIES,
  canAccessHouseholdFinance,
  formatRupiah,
  getReceiptPreviewUrl,
} from "@/lib/householdFinanceCatalog";

interface HouseholdTx {
  id: string;
  rowNumber?: number | null;
  type: "INCOME" | "EXPENSE" | string;
  transactionDate: string;
  category: string;
  description: string;
  amount: number;
  notes?: string | null;
  receiptName?: string | null;
  receiptUrl?: string | null;
  receiptFileId?: string | null;
  source: string;
  createdAt: string;
}

interface FinanceSummary {
  allTimeIncome: number;
  allTimeExpense: number;
  allTimeBalance: number;
  carryOverBalance: number;
  periodIncome: number;
  periodExpense: number;
  closingBalance: number;
  periodIncomeCount: number;
  periodExpenseCount: number;
  periodExpenseWithReceipt: number;
  byCategory: Array<{
    category: string;
    total: number;
    count: number;
    percentage: number;
  }>;
  monthlyTrend: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
    runningBalance: number;
  }>;
}

const PERIOD_PRESETS = [
  { id: "ALL", label: "Semua Periode", from: "", to: "" },
  { id: "2025", label: "Jul–Des 2025", from: "2025-07-01", to: "2025-12-31" },
  { id: "JAN_2026", label: "Jan 2026", from: "2026-01-01", to: "2026-01-31" },
  { id: "FEB_2026", label: "Feb 2026", from: "2026-02-01", to: "2026-02-28" },
  { id: "MAR_2026", label: "Mar 2026", from: "2026-03-01", to: "2026-03-31" },
  { id: "APR_2026", label: "Apr 2026", from: "2026-04-01", to: "2026-04-30" },
  { id: "MEI_2026", label: "Mei 2026", from: "2026-05-01", to: "2026-05-31" },
  { id: "JUN_2026", label: "Jun 2026", from: "2026-06-01", to: "2026-06-30" },
  { id: "JUL_2026", label: "Jul 2026", from: "2026-07-01", to: "2026-07-31" },
  { id: "AGU_2026", label: "Agu 2026", from: "2026-08-01", to: "2026-08-31" },
  { id: "SEP_2026", label: "Sep 2026", from: "2026-09-01", to: "2026-09-30" },
];

/**
 * Kompres foto dari kamera HP sebelum diunggah ke server agar cepat & ringan
 */
async function compressMobileImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 1_000_000) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const cleanName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
          resolve(new File([blob], cleanName, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function HouseholdFinancePage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [activeTab, setActiveTab] = useState<"rekap" | "expenses" | "incomes">("rekap");
  const [transactions, setTransactions] = useState<HouseholdTx[]>([]);
  const [summary, setSummary] = useState<FinanceSummary>({
    allTimeIncome: 0,
    allTimeExpense: 0,
    allTimeBalance: 0,
    carryOverBalance: 0,
    periodIncome: 0,
    periodExpense: 0,
    closingBalance: 0,
    periodIncomeCount: 0,
    periodExpenseCount: 0,
    periodExpenseWithReceipt: 0,
    byCategory: [],
    monthlyTrend: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Filter State
  const [activePreset, setActivePreset] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [receiptFilter, setReceiptFilter] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  // Modal Tambah / Edit Transaksi
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<HouseholdTx | null>(null);
  const [formType, setFormType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formCategory, setFormCategory] = useState<string>(HOUSEHOLD_EXPENSE_CATEGORIES[1]);
  const [formDescription, setFormDescription] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formReceiptUrl, setFormReceiptUrl] = useState("");
  const [formReceiptName, setFormReceiptName] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [captureSource, setCaptureSource] = useState<"MANUAL" | "MOBILE_CAMERA">("MANUAL");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal Pratinjau Bukti Transaksi (Google Drive / Foto)
  const [previewTx, setPreviewTx] = useState<HouseholdTx | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasAccess = canAccessHouseholdFinance(user);

  const fetchFinanceData = useCallback(async () => {
    if (!hasAccess) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter) params.set("category", categoryFilter);
      if (receiptFilter) params.set("receipt", receiptFilter);
      params.set("sort", sortDir);

      const res = await fetch(`/api/household-finance?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setTransactions(json.data || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo, search, categoryFilter, receiptFilter, sortDir, hasAccess]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchFinanceData();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchFinanceData]);

  if (!user) return null;

  if (!hasAccess) {
    return (
      <div className="max-w-lg mx-auto mt-12 p-8 bg-white rounded-2xl border border-rose-200 text-center space-y-3 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-gray-900">Akses Ditolak</h2>
        <p className="text-xs text-gray-600 leading-relaxed">
          Modul <strong>Pelaporan Keuangan Kerumahtanggaan</strong> hanya dapat diakses oleh pengguna level <strong>Yayasan (Superadmin / BPH)</strong> dan <strong>Kepala Bidang Keuangan</strong>.
        </p>
      </div>
    );
  }

  const canDelete =
    hasAccess && (user.role === "SUPERADMIN" || user.role === "KEPALA_BIDANG");
  const expenses = transactions.filter((t) => t.type === "EXPENSE");
  const incomes = transactions.filter((t) => t.type === "INCOME");

  const receiptCoveragePct =
    summary.periodExpenseCount > 0
      ? Math.round((summary.periodExpenseWithReceipt / summary.periodExpenseCount) * 100)
      : 0;

  const applyPreset = (preset: (typeof PERIOD_PRESETS)[number]) => {
    setActivePreset(preset.id);
    setDateFrom(preset.from);
    setDateTo(preset.to);
  };

  const openCreateModal = (type: "INCOME" | "EXPENSE") => {
    setEditingTx(null);
    setFormType(type);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormCategory(
      type === "INCOME"
        ? HOUSEHOLD_INCOME_CATEGORIES[0]
        : HOUSEHOLD_EXPENSE_CATEGORIES[1]
    );
    setFormDescription("");
    setFormAmount("");
    setFormNotes("");
    setFormReceiptUrl("");
    setFormReceiptName("");
    setReceiptFile(null);
    setReceiptPreview(null);
    setCaptureSource("MANUAL");
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (tx: HouseholdTx) => {
    setEditingTx(tx);
    setFormType(tx.type === "INCOME" ? "INCOME" : "EXPENSE");
    setFormDate(tx.transactionDate.slice(0, 10));
    setFormCategory(tx.category);
    setFormDescription(tx.description);
    setFormAmount(String(tx.amount));
    setFormNotes(tx.notes || "");
    setFormReceiptUrl(tx.receiptUrl || "");
    setFormReceiptName(tx.receiptName || "");
    setReceiptFile(null);
    setReceiptPreview(null);
    setCaptureSource("MANUAL");
    setFormError("");
    setModalOpen(true);
  };

  const handleReceiptSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    sourceMode: "MOBILE_CAMERA" | "MANUAL"
  ) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setCaptureSource(sourceMode);
    const processed = await compressMobileImage(rawFile);
    setReceiptFile(processed);
    setFormReceiptName(processed.name);
    if (processed.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setReceiptPreview(String(reader.result || ""));
      reader.readAsDataURL(processed);
    } else {
      setReceiptPreview(null);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount.replace(/[^\d.]/g, ""));
    if (!formDate || !formDescription.trim() || !numericAmount || numericAmount <= 0) {
      setFormError("Tanggal, uraian transaksi, dan nominal (> 0) wajib diisi.");
      return;
    }

    setIsSaving(true);
    setFormError("");

    try {
      const formData = new FormData();
      formData.append("type", formType);
      formData.append("transactionDate", formDate);
      formData.append("category", formCategory);
      formData.append("description", formDescription.trim());
      formData.append("amount", String(numericAmount));
      formData.append("notes", formNotes.trim());
      formData.append("receiptUrl", formReceiptUrl.trim());
      formData.append("receiptName", formReceiptName.trim());
      formData.append("captureSource", captureSource);
      if (receiptFile) {
        formData.append("file", receiptFile);
      }

      const endpoint = editingTx
        ? `/api/household-finance/${editingTx.id}`
        : "/api/household-finance";
      const method = editingTx ? "PATCH" : "POST";

      const res = await fetch(endpoint, { method, body: formData });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal menyimpan transaksi.");
      }

      setModalOpen(false);
      await fetchFinanceData();
    } catch (err: any) {
      setFormError(err.message || "Terjadi kesalahan saat menyimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (tx: HouseholdTx) => {
    if (!confirm(`Hapus transaksi "${tx.description}" (${formatRupiah(tx.amount)})?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/household-finance/${tx.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal menghapus transaksi.");
      } else {
        await fetchFinanceData();
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus transaksi.");
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const rekapRows = [
      ["LAPORAN REKAP KAS RUMAH TANGGA YPI THI", "", ""],
      [
        "Periode",
        dateFrom || dateTo ? `${dateFrom || "Awal"} s/d ${dateTo || "Sekarang"}` : "Semua Periode",
        "",
      ],
      [],
      ["Pos Keuangan", "Nominal (Rp)", "Keterangan"],
      ["Saldo Bawaan Periode Sebelumnya", summary.carryOverBalance, ""],
      ["Total Penerimaan (Kas Masuk)", summary.periodIncome, `${summary.periodIncomeCount} transaksi`],
      [],
      ["RINCIAN BIAYA OPERASIONAL", "", ""],
      ...summary.byCategory.map((c) => [c.category, c.total, `${c.count} transaksi (${c.percentage}%)`]),
      ["Total Biaya Operasional", summary.periodExpense, `${summary.periodExpenseCount} transaksi`],
      [],
      [
        summary.closingBalance >= 0 ? "Saldo Surplus" : "Saldo Minus",
        summary.closingBalance,
        "",
      ],
    ];
    const wsRekap = XLSX.utils.aoa_to_sheet(rekapRows);
    XLSX.utils.book_append_sheet(wb, wsRekap, "Rekap Kas RT");

    const incomeRows = incomes.map((i, idx) => ({
      No: idx + 1,
      Tanggal: i.transactionDate.slice(0, 10),
      Kategori: i.category,
      "Jenis Penerimaan": i.description,
      "Kas Masuk (Rp)": i.amount,
      Keterangan: i.notes || "",
      "Link Bukti": i.receiptUrl || "",
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(incomeRows), "Penerimaan RT");

    const expenseRows = expenses.map((e, idx) => ({
      No: idx + 1,
      Tanggal: e.transactionDate.slice(0, 10),
      Kategori: e.category,
      Keterangan: e.description,
      "Total Biaya (Rp)": e.amount,
      "Nama Bukti": e.receiptName || "",
      "Link Bukti Transaksi": e.receiptUrl || "",
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expenseRows), "Pengeluaran RT");

    XLSX.writeFile(wb, `Laporan-Kas-Kerumahtanggaan-YPI-THI-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Laporan Keuangan Kerumahtanggaan - YPI Tunas Harapan Ilahi", 14, 15);
    doc.setFontSize(9);

    const totalMasuk = transactions
      .filter((t) => t.type === "INCOME")
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
    const totalKeluar = transactions
      .filter((t) => t.type !== "INCOME")
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

    doc.text(
      `Periode: ${dateFrom || "Jul 2025"} s/d ${dateTo || "Sekarang"}  |  Total Dana Masuk: ${formatRupiah(
        summary.periodIncome
      )}  |  Total Dana Keluar: ${formatRupiah(summary.periodExpense)}  |  Saldo Akhir: ${formatRupiah(
        summary.closingBalance
      )}`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [["No", "Tanggal", "Kategori", "Uraian", "Dana Masuk (Rp)", "Dana Keluar (Rp)", "Bukti"]],
      body: transactions.map((t, i) => {
        const isIncome = t.type === "INCOME";
        return [
          i + 1,
          new Date(t.transactionDate).toLocaleDateString("id-ID"),
          t.category,
          t.description,
          isIncome ? formatRupiah(t.amount) : "-",
          !isIncome ? formatRupiah(t.amount) : "-",
          t.receiptUrl ? t.receiptName || "Ada Link/Foto" : "-",
        ];
      }),
      foot: [
        [
          { content: "TOTAL", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
          { content: formatRupiah(totalMasuk), styles: { halign: "right", fontStyle: "bold", textColor: [0, 89, 41] } },
          { content: formatRupiah(totalKeluar), styles: { halign: "right", fontStyle: "bold", textColor: [185, 28, 28] } },
          { content: `Selisih: ${formatRupiah(totalMasuk - totalKeluar)}`, styles: { halign: "left", fontStyle: "bold" } },
        ],
      ],
      showFoot: "lastPage",
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [0, 89, 41], textColor: [255, 255, 255] },
      footStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39] },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { halign: "center", cellWidth: 24 },
        2: { cellWidth: 42 },
        4: { halign: "right", cellWidth: 36 },
        5: { halign: "right", cellWidth: 36 },
        6: { cellWidth: 35 },
      },
    });

    doc.save(`Laporan-Kas-RT-YPI-THI-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const maxMonthlyVal = Math.max(
    1,
    ...summary.monthlyTrend.map((m) => Math.max(m.income, m.expense))
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-[#005929]" />
            Pelaporan Keuangan Kerumahtanggaan
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Kas Operasional &amp; Pengurusan Aset Rumah Tangga YPI THI &bull; Dilengkapi foto bukti langsung dari kamera HP &amp; link Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal("EXPENSE")}
            className="px-4 py-2.5 bg-[#005929] hover:bg-[#00834A] text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <Camera className="w-4 h-4 text-[#D6AD50]" />
            Catat Pengeluaran (Foto/Struk)
          </button>
          <button
            type="button"
            onClick={() => openCreateModal("INCOME")}
            className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-[#005929] border border-emerald-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Catat Penerimaan
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-semibold rounded-xl flex items-center gap-1.5"
            title="Unduh Excel 3 Sheet"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-semibold rounded-xl flex items-center gap-1.5"
            title="Unduh Laporan PDF"
          >
            <FileDown className="w-4 h-4 text-rose-600" />
            PDF
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white/95 rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              {summary.closingBalance >= 0 ? "Saldo Surplus Kas" : "Saldo Minus Kas"}
            </span>
            <Wallet
              className={`w-5 h-5 ${
                summary.closingBalance >= 0 ? "text-[#005929]" : "text-rose-600"
              }`}
            />
          </div>
          <p
            className={`text-xl sm:text-2xl font-black mt-2 tabular-nums ${
              summary.closingBalance >= 0 ? "text-[#005929]" : "text-rose-600"
            }`}
          >
            {formatRupiah(summary.closingBalance)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {dateFrom
              ? `Termasuk saldo bawaan ${formatRupiah(summary.carryOverBalance)}`
              : `Akumulasi bersih seluruh transaksi`}
          </p>
        </div>

        <div className="bg-white/95 rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Total Kas Masuk
            </span>
            <ArrowDownCircle className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-gray-900 mt-2 tabular-nums">
            {formatRupiah(summary.periodIncome)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {summary.periodIncomeCount} penerimaan pada periode terpilih
          </p>
        </div>

        <div className="bg-white/95 rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Total Pengeluaran RT
            </span>
            <ArrowUpCircle className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-gray-900 mt-2 tabular-nums">
            {formatRupiah(summary.periodExpense)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {summary.periodExpenseCount} transaksi operasional
          </p>
        </div>

        <div className="bg-white/95 rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Bukti Transaksi Terlampir
            </span>
            <Receipt className="w-5 h-5 text-[#D6AD50]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-gray-900 mt-2 tabular-nums">
            {receiptCoveragePct}%
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {summary.periodExpenseWithReceipt} dari {summary.periodExpenseCount} pengeluaran memiliki bukti
          </p>
        </div>
      </div>

      {/* Filter Periode Presets & Date Range */}
      <div className="bg-white/95 rounded-2xl border border-gray-200 p-3.5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-gray-500 mr-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-[#005929]" />
            Periode Rekap:
          </span>
          {PERIOD_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                activePreset === p.id
                  ? "bg-[#005929] text-white shadow-xs"
                  : "bg-gray-100 text-gray-700 hover:bg-emerald-50 hover:text-[#005929]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-gray-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari uraian transaksi, nama bukti, atau kategori..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-3.5 h-3.5 text-gray-400 hidden sm:block" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-gray-200 bg-white text-xs"
            >
              <option value="">Semua Kategori Biaya</option>
              {HOUSEHOLD_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={receiptFilter}
              onChange={(e) => setReceiptFilter(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-gray-200 bg-white text-xs"
            >
              <option value="">Semua Status Bukti</option>
              <option value="with">Ada Bukti Transaksi</option>
              <option value="without">Tanpa Bukti</option>
            </select>

            <div className="flex items-center gap-1">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setActivePreset("CUSTOM");
                  setDateFrom(e.target.value);
                }}
                className="px-2 py-1.5 rounded-xl border border-gray-200 bg-white text-xs"
              />
              <span className="text-gray-400">–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setActivePreset("CUSTOM");
                  setDateTo(e.target.value);
                }}
                className="px-2 py-1.5 rounded-xl border border-gray-200 bg-white text-xs"
              />
            </div>

            <select
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value as "desc" | "asc")}
              className="px-2.5 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-medium"
            >
              <option value="desc">Terbaru → Terlama</option>
              <option value="asc">Terlama → Terbaru</option>
            </select>

            {(search || categoryFilter || receiptFilter || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("");
                  setReceiptFilter("");
                  applyPreset(PERIOD_PRESETS[0]);
                }}
                className="px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 rounded-lg inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs Navigasi */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("rekap")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "rekap"
              ? "bg-[#005929] text-white shadow-sm"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          Rekap Laporan Kas RT
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("expenses")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "expenses"
              ? "bg-[#005929] text-white shadow-sm"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          Pencatatan Pengeluaran RT ({expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("incomes")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "incomes"
              ? "bg-[#005929] text-white shadow-sm"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          Pencatatan Penerimaan RT ({incomes.length})
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-gray-400 bg-white rounded-2xl border border-gray-200">
          Memuat data laporan keuangan kerumahtanggaan...
        </div>
      ) : activeTab === "rekap" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Tabel Rekap Resmi */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-[#005929] text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">Rekapitulasi Kas &amp; Biaya per Kategori</h2>
                <p className="text-[11px] text-emerald-100">
                  Klik kategori untuk langsung melihat rincian transaksi pengeluaran
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white/15">
                {dateFrom || "Awal"} – {dateTo || "Sekarang"}
              </span>
            </div>

            <div className="p-4 space-y-3 text-xs">
              {dateFrom && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                  <span className="font-semibold text-gray-700">
                    Saldo Bawaan Periode Sebelumnya
                  </span>
                  <span className="font-bold text-gray-900 tabular-nums">
                    {formatRupiah(summary.carryOverBalance)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="font-bold text-[#005929]">
                  Penerimaan Kas Masuk Periode Ini
                </span>
                <span className="font-black text-[#005929] tabular-nums">
                  {formatRupiah(summary.periodIncome)}
                </span>
              </div>

              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-3.5 py-2 bg-amber-50/70 border-b border-amber-200/70 font-bold text-gray-800 flex justify-between">
                  <span>Rincian Pengeluaran per Pos Biaya</span>
                  <span>Nominal &amp; Porsi</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {summary.byCategory.map((cat) => (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat.category);
                        setActiveTab("expenses");
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/40 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-gray-800">{cat.category}</span>
                          <span className="ml-2 text-[10px] text-gray-400">
                            ({cat.count} transaksi)
                          </span>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="font-bold text-gray-900 block">
                            {formatRupiah(cat.total)}
                          </span>
                          <span className="text-[10px] text-gray-500">{cat.percentage}%</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full bg-[#00834A] rounded-full transition-all"
                          style={{ width: `${Math.min(100, cat.percentage)}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
                <div className="px-3.5 py-2.5 bg-amber-50 border-t border-amber-200 flex justify-between font-bold text-amber-950">
                  <span>Total Biaya Operasional</span>
                  <span className="tabular-nums">{formatRupiah(summary.periodExpense)}</span>
                </div>
              </div>

              <div
                className={`flex items-center justify-between p-3.5 rounded-xl border ${
                  summary.closingBalance >= 0
                    ? "bg-[#005929] text-white border-[#005929]"
                    : "bg-rose-600 text-white border-rose-700"
                }`}
              >
                <span className="font-bold text-sm">
                  {summary.closingBalance >= 0 ? "Saldo Akhir (Surplus)" : "Saldo Akhir (Minus)"}
                </span>
                <span className="font-black text-base tabular-nums">
                  {formatRupiah(summary.closingBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Grafik Tren Bulanan */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#005929]" />
                  Tren Arus Kas Bulanan
                </h2>
                <p className="text-[11px] text-gray-500">
                  Perbandingan Penerimaan (Hijau) vs Pengeluaran (Emas)
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {summary.monthlyTrend.map((m) => (
                <div key={m.monthKey} className="space-y-1 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-700">{m.label}</span>
                    <span className="text-[10px] text-gray-500 tabular-nums">
                      Saldo kumulatif:{" "}
                      <strong
                        className={
                          m.runningBalance >= 0 ? "text-[#005929]" : "text-rose-600"
                        }
                      >
                        {formatRupiah(m.runningBalance)}
                      </strong>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-[10px] text-emerald-700 font-semibold">
                        Masuk
                      </span>
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#00834A] rounded-full"
                          style={{
                            width: `${Math.round((m.income / maxMonthlyVal) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="w-24 text-right font-mono text-[10px] text-gray-700">
                        {formatRupiah(m.income)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-[10px] text-amber-700 font-semibold">
                        Keluar
                      </span>
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D6AD50] rounded-full"
                          style={{
                            width: `${Math.round((m.expense / maxMonthlyVal) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="w-24 text-right font-mono text-[10px] text-gray-700">
                        {formatRupiah(m.expense)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Tabel Pengeluaran RT atau Penerimaan RT */
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 font-bold border-b border-gray-200">
                <tr>
                  <th className="px-3.5 py-3 w-12">No</th>
                  <th className="px-3.5 py-3">Tanggal</th>
                  <th className="px-3.5 py-3">Kategori</th>
                  <th className="px-3.5 py-3">Uraian / Keterangan</th>
                  <th className="px-3.5 py-3 text-right">Nominal (Rp)</th>
                  <th className="px-3.5 py-3">Bukti Transaksi</th>
                  <th className="px-3.5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(activeTab === "expenses" ? expenses : incomes).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                      Belum ada transaksi sesuai filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  (activeTab === "expenses" ? expenses : incomes).map((tx, idx) => (
                    <tr key={tx.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-3.5 py-3 font-mono text-[11px] text-gray-400">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-medium text-gray-800">
                        {new Date(tx.transactionDate).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                            tx.type === "INCOME"
                              ? "bg-emerald-50 text-[#005929] border-emerald-200"
                              : "bg-amber-50 text-amber-900 border-amber-200"
                          }`}
                        >
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 max-w-xs">
                        <p className="font-semibold text-gray-900 leading-snug">
                          {tx.description}
                        </p>
                        {tx.notes && (
                          <p className="text-[11px] text-gray-500 mt-0.5">{tx.notes}</p>
                        )}
                      </td>
                      <td
                        className={`px-3.5 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          tx.type === "INCOME" ? "text-[#005929]" : "text-gray-900"
                        }`}
                      >
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="px-3.5 py-3">
                        {tx.receiptUrl ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setPreviewTx(tx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#005929] border border-emerald-200 text-[11px] font-semibold transition-colors"
                              title={`Pratinjau ${tx.receiptName || "Bukti Transaksi"}`}
                            >
                              <Eye className="w-3 h-3" />
                              <span className="max-w-[140px] truncate">
                                {tx.receiptName || "Lihat Bukti"}
                              </span>
                            </button>
                            <a
                              href={tx.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 text-gray-500 hover:text-[#005929] rounded hover:bg-gray-100"
                              title="Buka di tab baru"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ) : (
                          <span className="text-[11px] text-gray-400 italic">
                            Tanpa bukti
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            className="p-1.5 text-gray-600 hover:text-[#005929] hover:bg-emerald-50 rounded-lg"
                            title="Edit transaksi / unggah ulang bukti"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(tx)}
                              className="p-1.5 text-gray-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                              title="Hapus transaksi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Input / Edit Transaksi (Dengan Foto Langsung dari Kamera HP) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden border border-gray-200">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#005929] to-[#00834A] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#D6AD50]" />
                  {editingTx
                    ? "Edit Transaksi Kas Rumah Tangga"
                    : formType === "INCOME"
                    ? "Catat Penerimaan Kas RT"
                    : "Catat Pengeluaran RT (Support Kamera HP)"}
                </h3>
                <p className="text-[11px] text-emerald-100">
                  Bukti transaksi otomatis terunggah ke Google Drive Yayasan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto text-xs flex-1">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Tanggal Transaksi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Nominal (Rp) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      placeholder="Contoh: 150000"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Kategori {formType === "INCOME" ? "Penerimaan" : "Biaya"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  >
                    {(formType === "INCOME"
                      ? HOUSEHOLD_INCOME_CATEGORIES
                      : HOUSEHOLD_EXPENSE_CATEGORIES
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Uraian / Keterangan Transaksi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={
                      formType === "INCOME"
                        ? "Contoh: Tf Operasional Rumah Tangga Yayasan"
                        : "Contoh: Beli Snack Rapat BPH / BBM Avanza"
                    }
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>

                {/* Upload Bukti Transaksi via Kamera HP langsung atau Galeri */}
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                  <label className="block font-bold text-[#005929]">
                    Bukti Transaksi (Foto Struk / Nota / PDF)
                  </label>

                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleReceiptSelected(e, "MOBILE_CAMERA")}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleReceiptSelected(e, "MANUAL")}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="px-3 py-2.5 rounded-xl bg-[#005929] hover:bg-[#00834A] text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <Camera className="w-4 h-4 text-[#D6AD50]" />
                      Foto Langsung (Kamera HP)
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-800 border border-emerald-300 font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Upload className="w-4 h-4 text-[#005929]" />
                      Pilih File / Galeri
                    </button>
                  </div>

                  {receiptFile && (
                    <div className="bg-white p-2.5 rounded-xl border border-emerald-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#005929] truncate">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          {receiptFile.name} ({(receiptFile.size / 1024).toFixed(0)} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptFile(null);
                            setReceiptPreview(null);
                          }}
                          className="text-rose-600 text-[11px] font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                      {receiptPreview && (
                        <img
                          src={receiptPreview}
                          alt="Preview Bukti Transaksi"
                          className="w-full max-h-48 object-contain rounded-lg border border-gray-200 bg-gray-50"
                        />
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">
                      Atau tempel Link Google Drive Bukti (opsional jika tidak unggah foto):
                    </label>
                    <input
                      type="url"
                      placeholder="https://drive.google.com/file/d/..."
                      value={formReceiptUrl}
                      onChange={(e) => setFormReceiptUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Catatan Tambahan <span className="text-gray-400">(Opsional)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Catatan tambahan..."
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#005929]/30"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#005929] hover:bg-[#00834A] rounded-xl shadow-sm disabled:opacity-50"
                >
                  {isSaving ? "Menyimpan & Mengunggah..." : "Simpan Transaksi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Bukti Transaksi (Google Drive / Foto Kamera HP / PDF) */}
      {previewTx && previewTx.receiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-gray-200">
            <div className="px-5 py-3.5 bg-[#005929] text-white flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm font-bold flex items-center gap-2 truncate">
                  <ImageIcon className="w-4 h-4 text-[#D6AD50] shrink-0" />
                  Bukti Transaksi: {previewTx.receiptName || previewTx.description}
                </h3>
                <p className="text-[11px] text-emerald-100 truncate">
                  {previewTx.description} &bull; {formatRupiah(previewTx.amount)} &bull;{" "}
                  {new Date(previewTx.transactionDate).toLocaleDateString("id-ID")}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewTx.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Asli
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewTx(null)}
                  className="p-1.5 rounded-lg hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-gray-100 min-h-[420px] flex items-center justify-center overflow-auto p-3">
              {previewTx.receiptUrl.startsWith("/api/uploads/") &&
              /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(previewTx.receiptUrl) ? (
                <img
                  src={previewTx.receiptUrl}
                  alt={previewTx.receiptName || "Bukti Transaksi"}
                  className="max-h-[70vh] object-contain rounded-lg shadow"
                />
              ) : (
                <iframe
                  src={getReceiptPreviewUrl(previewTx.receiptUrl) || previewTx.receiptUrl}
                  title="Pratinjau Bukti Transaksi"
                  className="w-full h-[70vh] rounded-xl bg-white border border-gray-200"
                  allow="autoplay"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
