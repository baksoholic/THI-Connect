"use client";

import React, { useState, useEffect } from "react";
import { X, UserPlus, Check, AlertCircle } from "lucide-react";
import { DocumentItem } from "@/types";

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: { name: string };
  unit?: { code: string; name: string } | null;
}

interface AssignAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: DocumentItem | null;
  onSuccess: () => void;
}

export default function AssignAccessModal({
  isOpen,
  onClose,
  document,
  onSuccess,
}: AssignAccessModalProps) {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (isOpen && document) {
      // Ambil daftar pengguna
      fetch("/api/users")
        .then((res) => res.json())
        .then((data) => {
          // Hanya tampilkan Kepala Unit & Kepala Bidang
          const targets = (data.users || []).filter(
            (u: any) =>
              u.role?.name === "KEPALA_UNIT" || u.role?.name === "KEPALA_BIDANG"
          );
          setUsers(targets);

          // Tandai yang sudah memiliki akses
          const existingIds = (document.accesses || []).map((a) => a.userId);
          setSelectedUserIds(existingIds);
        })
        .catch((e) => console.error(e));
    }
  }, [isOpen, document]);

  if (!isOpen || !document) return null;

  const toggleUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSave = async () => {
    if (selectedUserIds.length === 0) {
      setErrorMsg("Pilih minimal satu Kepala Unit atau Kepala Bidang.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    try {
      const res = await fetch(`/api/documents/${document.id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserIds: selectedUserIds }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal menugaskan dokumen.");

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-600" />
              Penugasan Akses Dokumen
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">
              {document.documentNumber} - {document.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <p className="text-xs text-gray-600">
            Pilih Kepala Unit atau Kepala Bidang yang berhak melihat dan menandai penerimaan dokumen ini:
          </p>

          <div className="max-h-64 overflow-y-auto space-y-2 border border-gray-100 rounded-xl p-2 bg-gray-50/30">
            {users.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">Memuat pengguna...</p>
            ) : (
              users.map((u) => {
                const isSelected = selectedUserIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    onClick={() => toggleUser(u.id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? "bg-emerald-50/70 border-emerald-300 text-emerald-900"
                        : "bg-white border-gray-100 hover:border-gray-200 text-gray-700"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold">{u.name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-gray-500">
                        <span>{u.email}</span>
                        {u.unit && (
                          <span className="bg-gray-100 px-1.5 py-0.5 rounded font-mono">
                            {u.unit.code}
                          </span>
                        )}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        isSelected
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm disabled:opacity-50"
            >
              {isLoading ? "Menyimpan..." : "Kirim Penugasan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
