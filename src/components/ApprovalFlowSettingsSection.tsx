"use client";

import React, { useState, useEffect } from "react";
import { GitMerge, Plus, Trash2, CheckCircle2 } from "lucide-react";

interface ApprovalFlowItem {
  id: string;
  documentCategory: string;
  stepOrder: number;
  stepName: string;
  approverRole: string;
  approverSubRole?: string | null;
  approverUserId?: string | null;
  approverUser?: { id: string; name: string; email: string } | null;
}

interface ActiveUserOption {
  id: string;
  name: string;
  email: string;
  role: { name: string };
}

const CATEGORIES = [
  "SURAT_MASUK",
  "SURAT_KELUAR",
  "LAPORAN_BULANAN",
  "LAPORAN_KEUANGAN",
  "LAPORAN_KEGIATAN",
  "PROPOSAL",
  "LAINNYA",
];

export default function ApprovalFlowSettingsSection() {
  const [flows, setFlows] = useState<ApprovalFlowItem[]>([]);
  const [docTypes, setDocTypes] = useState<Array<{ code: string; name: string }>>([]);
  const [usersList, setUsersList] = useState<ActiveUserOption[]>([]);
  const [documentCategory, setDocumentCategory] = useState("PROPOSAL");
  const [stepName, setStepName] = useState("");
  const [approverRole, setApproverRole] = useState("YAYASAN");
  const [approverSubRole, setApproverSubRole] = useState("");
  const [approverUserId, setApproverUserId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchFlows = async () => {
    try {
      const res = await fetch("/api/approval-flows");
      if (res.ok) {
        const json = await res.json();
        setFlows(json.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchFlows();
    fetch("/api/document-types")
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => {
        if (res.data?.length) setDocTypes(res.data);
      })
      .catch(() => {});
    fetch("/api/users")
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((res) => {
        setUsersList((res.users || []).filter((u: any) => u.isActive !== false));
      })
      .catch(() => {});
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const selectedUser = usersList.find((u) => u.id === approverUserId);
      const effectiveRole = selectedUser ? selectedUser.role.name : approverRole;

      const res = await fetch("/api/approval-flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentCategory,
          stepName,
          approverRole: effectiveRole,
          approverSubRole: effectiveRole === "YAYASAN" && !approverUserId ? approverSubRole || null : null,
          approverUserId: approverUserId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) alert(json.message);
      else {
        setStepName("");
        setApproverUserId("");
        fetchFlows();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/approval-flows?id=${id}`, { method: "DELETE" });
    fetchFlows();
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200 shadow-sm space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
        <div className="p-2.5 rounded-2xl bg-emerald-50 text-[#005929]">
          <GitMerge className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">
            5. Pengaturan Persetujuan Paralel (Multi-Approver)
          </h2>
          <p className="text-xs text-gray-500">
            Tambahkan satu atau beberapa pihak/personil penyetuju secara paralel berdasarkan tipe dokumen. Seluruh pihak yang terdaftar akan langsung menerima notifikasi secara bersamaan.
          </p>
        </div>
      </div>

      {/* Form tambah tahap */}
      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div className="sm:col-span-2">
          <label className="block font-semibold text-gray-700 mb-1">Tipe Dokumen</label>
          <select
            value={documentCategory}
            onChange={(e) => setDocumentCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
          >
            {docTypes.length > 0
              ? docTypes.map((dt) => (
                  <option key={dt.code} value={dt.code}>
                    {dt.name}
                  </option>
                ))
              : CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, " ")}
                  </option>
                ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="block font-semibold text-gray-700 mb-1">Label Persetujuan</label>
          <input
            required
            placeholder="Contoh: Persetujuan Bendahara Yayasan / Kabid Pendidikan"
            value={stepName}
            onChange={(e) => setStepName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block font-semibold text-gray-700 mb-1">
            Personil Spesifik (Opsional)
          </label>
          <select
            value={approverUserId}
            onChange={(e) => setApproverUserId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white"
          >
            <option value="">-- Berdasarkan Role / Jabatan --</option>
            {usersList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role.name})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block font-semibold text-gray-700 mb-1">Role Penyetuju</label>
          <select
            disabled={Boolean(approverUserId)}
            value={approverRole}
            onChange={(e) => setApproverRole(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white disabled:opacity-50"
          >
            <option value="KEPALA_BIDANG">Kepala Bidang</option>
            <option value="YAYASAN">Pengurus Yayasan</option>
            <option value="KEPALA_UNIT">Kepala Unit</option>
            <option value="SUPERADMIN">Super Admin</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block font-semibold text-gray-700 mb-1">
            Jabatan Yayasan (Opsional)
          </label>
          <select
            disabled={Boolean(approverUserId) || approverRole !== "YAYASAN"}
            value={approverSubRole}
            onChange={(e) => setApproverSubRole(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white disabled:opacity-50"
          >
            <option value="">Semua Pengurus Yayasan</option>
            <option value="KETUA">Ketua Yayasan</option>
            <option value="BENDAHARA">Bendahara Yayasan</option>
            <option value="SEKRETARIS">Sekretaris Yayasan</option>
          </select>
        </div>

        <div className="sm:col-span-6 flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSaving}
            className="py-2 px-5 bg-[#005929] hover:bg-[#00834A] text-white font-bold rounded-xl inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Pihak Penyetuju
          </button>
        </div>
      </form>

      {/* Daftar Alur */}
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {flows.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">
            Belum ada pihak penyetuju yang dikonfigurasi.
          </p>
        ) : (
          flows.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-[#005929]">
                  {f.documentCategory}
                </span>
                <span className="font-bold text-gray-800">{f.stepName}</span>
                <span className="text-[11px] text-gray-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00834A]" />
                  {f.approverUser
                    ? `${f.approverUser.name} (${f.approverUser.email})`
                    : `${f.approverRole}${f.approverSubRole ? ` (${f.approverSubRole})` : ""}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(f.id)}
                className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
