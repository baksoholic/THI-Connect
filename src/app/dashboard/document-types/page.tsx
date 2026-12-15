"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Tags, Plus, Edit3, Trash2, CheckCircle, XCircle, X, AlertCircle } from "lucide-react";
import { SessionUser } from "@/types";

interface DocTypeItem {
  id: string;
  code: string;
  name: string;
  direction: "MASUK" | "KELUAR" | "BOTH";
  description?: string | null;
  isActive: boolean;
  sortOrder: number;
}

const DIRECTION_META: Record<string, { label: string; badge: string }> = {
  MASUK: {
    label: "Dokumen Masuk",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  KELUAR: {
    label: "Dokumen Keluar",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
  BOTH: {
    label: "Masuk & Keluar",
    badge: "bg-emerald-50 text-[#005929] border-[#005929]/20",
  },
};

export default function DocumentTypesMasterPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [types, setTypes] = useState<DocTypeItem[]>([]);
  const [directionFilter, setDirectionFilter] = useState<"ALL" | "MASUK" | "KELUAR" | "BOTH">("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<DocTypeItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    direction: "MASUK" as "MASUK" | "KELUAR" | "BOTH",
    description: "",
    sortOrder: "0",
    isActive: true,
  });

  const fetchTypes = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/document-types?all=true");
      if (res.ok) {
        const json = await res.json();
        setTypes(json.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTypes();
  }, []);

  if (!user) return null;

  if (user.role !== "SUPERADMIN") {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-2">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="text-sm font-bold text-rose-900">Akses Ditolak</h2>
        <p className="text-xs text-rose-700">
          Hanya Superadmin yang dapat mengelola master tipe/kategori dokumen.
        </p>
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: "",
      name: "",
      direction: directionFilter === "KELUAR" ? "KELUAR" : directionFilter === "BOTH" ? "BOTH" : "MASUK",
      description: "",
      sortOrder: String(types.length + 1),
      isActive: true,
    });
    setShowModal(true);
  };

  const openEdit = (item: DocTypeItem) => {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      direction: item.direction || "BOTH",
      description: item.description || "",
      sortOrder: String(item.sortOrder),
      isActive: item.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/document-types", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? {
                id: editing.id,
                name: form.name,
                direction: form.direction,
                description: form.description,
                sortOrder: Number(form.sortOrder),
                isActive: form.isActive,
              }
            : {
                code: form.code,
                name: form.name,
                direction: form.direction,
                description: form.description,
                sortOrder: Number(form.sortOrder),
              }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.message || "Gagal menyimpan tipe dokumen.");
      } else {
        setShowModal(false);
        fetchTypes();
      }
    } catch {
      alert("Terjadi kesalahan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: DocTypeItem) => {
    try {
      const res = await fetch("/api/document-types", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
      });
      if (res.ok) fetchTypes();
    } catch {
      // silent
    }
  };

  const handleDelete = async (item: DocTypeItem) => {
    if (!confirm(`Hapus master tipe dokumen "${item.name}"?`)) return;
    try {
      const res = await fetch(`/api/document-types?id=${item.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) alert(json.message || "Gagal menghapus.");
      else fetchTypes();
    } catch {
      alert("Terjadi kesalahan.");
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight flex items-center gap-2">
            <Tags className="w-6 h-6 text-[#005929]" />
            Master Tipe &amp; Kategori Dokumen
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            Kelola daftar pilihan jenis dokumen (Surat Masuk, Keluar, Approval, Notulensi, dll) yang tampil pada form unggah dan alur persetujuan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 bg-[#005929] hover:bg-[#087A50] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-[#D6AD50]" />
          Tambah Tipe Dokumen
        </button>
      </div>

      {/* Filter Tabs: Semua / Dokumen Masuk / Dokumen Keluar */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "ALL", label: `Semua Tipe (${types.length})` },
          {
            key: "MASUK",
            label: `Dokumen Masuk (${types.filter((t) => t.direction === "MASUK").length})`,
          },
          {
            key: "KELUAR",
            label: `Dokumen Keluar (${types.filter((t) => t.direction === "KELUAR").length})`,
          },
          {
            key: "BOTH",
            label: `Masuk & Keluar (${types.filter((t) => t.direction === "BOTH").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setDirectionFilter(tab.key as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border ${
              directionFilter === tab.key
                ? "bg-[#005929] text-white border-[#005929]"
                : "bg-white text-[#6B7280] border-[#E5E7EB] hover:bg-[#F5F7F6]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#6B7280] font-bold border-b border-[#E5E7EB]">
              <tr>
                <th className="px-4 py-3">Urutan</th>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Tipe Dokumen</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6B7280]">
                    Memuat data tipe dokumen...
                  </td>
                </tr>
              ) : types.filter((t) => directionFilter === "ALL" || t.direction === directionFilter).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6B7280]">
                    Belum ada master tipe dokumen pada kategori ini.
                  </td>
                </tr>
              ) : (
                types
                  .filter((t) => directionFilter === "ALL" || t.direction === directionFilter)
                  .map((t) => {
                    const dirMeta = DIRECTION_META[t.direction] || DIRECTION_META.BOTH;
                    return (
                  <tr key={t.id} className="hover:bg-[#F5F7F6]/60 transition-colors">
                    <td className="px-4 py-3 font-bold text-[#6B7280] tabular-nums">
                      {t.sortOrder}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#005929]">{t.code}</td>
                    <td className="px-4 py-3 font-semibold text-[#1F2937]">{t.name}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${dirMeta.badge}`}>
                        {dirMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#6B7280] max-w-xs">
                      {t.description || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(t)}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          t.isActive
                            ? "bg-[#E8F4ED] text-[#005929] border-[#005929]/20"
                            : "bg-gray-100 text-[#6B7280] border-[#E5E7EB]"
                        }`}
                      >
                        {t.isActive ? (
                          <>
                            <CheckCircle className="w-3 h-3" /> Aktif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" /> Non-Aktif
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#005929] bg-[#E8F4ED] hover:bg-[#005929]/15 rounded-lg"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-[#E5E7EB] max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#005929] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editing ? "Edit Tipe Dokumen" : "Tambah Tipe Dokumen Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              {!editing && (
                <div>
                  <label className="block font-semibold text-[#1F2937] mb-1">
                    Kode Tipe (Otomatis jika dikosongkan)
                  </label>
                  <input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="Contoh: NOTULENSI atau BERITA_ACARA"
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono uppercase"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">
                  Nama Tipe Dokumen *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Notulensi Rapat"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">
                  Kategori Dokumen *
                </label>
                <select
                  value={form.direction}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      direction: e.target.value as "MASUK" | "KELUAR" | "BOTH",
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white"
                >
                  <option value="MASUK">Dokumen Masuk</option>
                  <option value="KELUAR">Dokumen Keluar</option>
                  <option value="BOTH">Masuk &amp; Keluar (Umum)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">Urutan Tampil</label>
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1F2937] mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Deskripsi singkat penggunaan tipe dokumen ini..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB]"
                />
              </div>

              {editing && (
                <label className="flex items-center gap-2 font-semibold text-[#1F2937]">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  Aktif (tampil pada pilihan unggah dokumen)
                </label>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-[#6B7280] hover:bg-[#F5F7F6]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl font-bold text-white bg-[#005929] hover:bg-[#087A50] disabled:opacity-50"
                >
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
