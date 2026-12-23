"use client";

import React, { useState, useEffect } from "react";
import { X, UploadCloud, FileText, CheckCircle2, AlertCircle, Globe } from "lucide-react";
import { generateStandardizedFilename } from "@/lib/fileNaming";
import { SessionUser } from "@/types";

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: SessionUser;
  onSuccess: () => void;
}

export default function UploadDocumentModal({
  isOpen,
  onClose,
  user,
  onSuccess,
}: UploadDocumentModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("SURAT_MASUK");
  const [documentNumber, setDocumentNumber] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [docTypes, setDocTypes] = useState<Array<{ code: string; name: string }>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/document-types")
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => {
        if (res.data?.length) {
          setDocTypes(res.data);
          setCategory((prev) =>
            res.data.some((t: any) => t.code === prev) ? prev : res.data[0].code
          );
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const unitCode = user.unitCode || "THI";

  // Hitung preview auto-generate nama file
  const previewName = file
    ? generateStandardizedFilename(unitCode, file.name).storedFilename
    : `[${unitCode}]-[YYYYMMDD]-[TIMESTAMP]-[NAMA-FILE].pdf`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg("Pilih berkas fisik dokumen terlebih dahulu.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Judul dokumen wajib diisi.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title);
      if (description.trim()) {
        formData.append("description", description.trim());
      }
      formData.append("category", category);
      formData.append("isPublic", String(isPublic));
      if (documentNumber.trim()) {
        formData.append("documentNumber", documentNumber);
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Gagal mengunggah dokumen.");
      }

      // Berhasil
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan saat mengunggah.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden border border-gray-100">
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50 shrink-0">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-emerald-600" />
              Unggah Dokumen Baru
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              File otomatis disimpan ke Google Drive Yayasan
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 space-y-3 sm:space-y-4 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Drag & Drop or File Picker */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Berkas Fisik (PDF / Dokumen) <span className="text-rose-500">*</span>
            </label>
            <div className="border-2 border-dashed border-gray-200 hover:border-emerald-500 rounded-xl p-4 text-center cursor-pointer transition-colors bg-gray-50/30">
              <input
                type="file"
                id="docFileInput"
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setFile(e.target.files[0]);
                  }
                }}
              />
              <label htmlFor="docFileInput" className="cursor-pointer">
                <FileText className="w-8 h-8 text-emerald-600 mx-auto mb-1.5" />
                {file ? (
                  <div>
                    <span className="text-xs font-semibold text-emerald-700 block">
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
                    <span className="text-[11px] text-gray-400">
                      Format disarankan: PDF (Maks. 25MB)
                    </span>
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Auto-rename preview callout */}
          <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl">
            <span className="text-[11px] font-semibold text-emerald-900 block flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Sistem Auto-Generate Nama Dokumen:
            </span>
            <code className="text-[11px] text-emerald-800 break-all font-mono block mt-1 bg-white/80 p-1.5 rounded border border-emerald-200">
              {previewName}
            </code>
          </div>

          {/* Judul Dokumen */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Perihal / Judul Dokumen <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Laporan Pertanggungjawaban Kegiatan Semester 1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Deskripsi / Pokok Isi Dokumen */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Deskripsi Dokumen <span className="text-gray-400">(Opsional)</span>
            </label>
            <textarea
              rows={2}
              placeholder="Terangkan isi dokumen, misalnya untuk Notulensi Rapat: pokok pembahasan & keputusan rapat..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Kategori & Nomor Dokumen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Kategori Dokumen <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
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
                    <option value="APPROVAL">Approval / Pengajuan Persetujuan</option>
                    <option value="NOTULENSI">Notulensi Rapat</option>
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
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nomor Surat Resmi <span className="text-gray-400">(Opsional)</span>
              </label>
              <input
                type="text"
                placeholder="Auto jika dikosongkan"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/70 border border-teal-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="mt-0.5"
            />
            <div className="text-xs">
              <span className="font-bold text-teal-900 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-teal-700" />
                Dokumen Publik (Semua User &amp; Pegawai)
              </span>
              <span className="text-[11px] text-teal-700 block mt-0.5">
                Jika dicentang, dokumen ini dapat dilihat dan diunduh oleh seluruh pengguna termasuk pegawai.
              </span>
            </div>
          </label>

          </div>

          <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-2 shrink-0">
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
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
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
        </form>
      </div>
    </div>
  );
}
