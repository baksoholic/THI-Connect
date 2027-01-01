"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  Users,
  UserPlus,
  Trash2,
  Shield,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit3,
  Search,
  X,
  Ban,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { SessionUser } from "@/types";

interface UserRecord {
  id: string;
  nip?: string | null;
  position?: string | null;
  name: string;
  email: string;
  subRole?: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  failedLoginAttempts?: number;
  lockedUntil?: string | null;
  blockReason?: string | null;
  blockedAt?: string | null;
  source: string;
  role: { id: string; name: string };
  unit?: { id: string; code: string; name: string; category?: string } | null;
  createdAt: string;
}

interface RoleOption {
  id: string;
  name: string;
  description: string;
}

interface UnitOption {
  id: string;
  code: string;
  name: string;
  category?: string;
}

type UserCategory = "YAYASAN" | "DIREKTORAT" | "UNIT";

const YAYASAN_SUBCATEGORIES = [
  { value: "PEMBINA", label: "Pembina" },
  { value: "PENGAWAS", label: "Pengawas" },
  { value: "KETUA", label: "Ketua" },
  { value: "SEKRETARIS", label: "Sekretaris" },
  { value: "BENDAHARA", label: "Bendahara" },
];

const DIREKTORAT_SUBCATEGORIES = [
  "Bidang Pendidikan",
  "Bidang Keuangan",
  "Bidang SDM & Kerumahtanggaan",
  "Bidang Bisnis",
  "Bidang Sarana dan Prasarana Pendidikan",
];

function getUserCategoryInfo(u: UserRecord): {
  category: UserCategory | "";
  categoryLabel: string;
  subLabel: string;
} {
  if (
    u.unit?.category === "YAYASAN" ||
    (!u.unit && (u.subRole || u.role.name === "YAYASAN"))
  ) {
    const matchedSub = YAYASAN_SUBCATEGORIES.find((s) => s.value === u.subRole);
    return {
      category: "YAYASAN",
      categoryLabel: "Yayasan",
      subLabel: matchedSub?.label || u.subRole || u.unit?.name || "Pengurus Yayasan",
    };
  }
  if (u.unit?.category === "BIDANG") {
    return {
      category: "DIREKTORAT",
      categoryLabel: "Direktorat",
      subLabel: u.unit.name,
    };
  }
  if (u.unit) {
    return {
      category: "UNIT",
      categoryLabel: "Unit",
      subLabel: u.unit.name,
    };
  }
  return {
    category: "",
    categoryLabel: "Umum",
    subLabel: "Pusat Yayasan",
  };
}

export default function UserManagementPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [userCategory, setUserCategory] = useState<UserCategory | "">("UNIT");
  const [subCategory, setSubCategory] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");

  // Search & Filter states
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<UserCategory | "">("");
  const [sourceFilter, setSourceFilter] = useState("");

  // Edit User Modal states
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRoleId, setEditRoleId] = useState("");
  const [editUserCategory, setEditUserCategory] = useState<UserCategory | "">("");
  const [editSubCategory, setEditSubCategory] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPassword, setEditPassword] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // Quick Block Modal states
  const [blockingTarget, setBlockingTarget] = useState<UserRecord | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState("");
  const [blockLoading, setBlockLoading] = useState(false);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setRoles(data.roles || []);
        setUnits(data.units || []);
        if (data.roles?.length && !roleId) {
          setRoleId(data.roles[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  if (!user) return null;

  if (user.role !== "SUPERADMIN") {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-3xl text-center space-y-2">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-rose-900">Akses Ditolak</h2>
        <p className="text-xs text-rose-700">
          Hanya Superadmin yang memiliki izin untuk mengelola data pengguna.
        </p>
      </div>
    );
  }

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError("");

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          roleId,
          userCategory: userCategory || undefined,
          subCategory: subCategory || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal menambah pengguna.");

      setName("");
      setEmail("");
      setPassword("");
      setSubCategory("");
      setShowAddForm(false);
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message || "Terjadi kesalahan.");
    } finally {
      setFormLoading(false);
    }
  };

  const openEditUser = (u: UserRecord) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditRoleId(u.role.id);
    const info = getUserCategoryInfo(u);
    setEditUserCategory(info.category);
    if (info.category === "YAYASAN") {
      setEditSubCategory(u.subRole || "");
    } else if (info.category === "DIREKTORAT") {
      setEditSubCategory(u.unit?.name || "");
    } else if (info.category === "UNIT") {
      setEditSubCategory(u.unit?.id || "");
    } else {
      setEditSubCategory("");
    }
    setEditIsActive(u.isActive !== false);
    setEditPassword("");
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (editPassword.trim().length > 0 && editPassword.trim().length < 8) {
      alert("Kata sandi baru minimal 8 karakter.");
      return;
    }
    setEditLoading(true);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingUser.id,
          name: editName,
          email: editEmail,
          roleId: editRoleId,
          userCategory: editUserCategory || undefined,
          subCategory: editSubCategory || undefined,
          isActive: editIsActive,
          ...(editPassword.trim().length >= 8 ? { password: editPassword.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal memperbarui pengguna.");
      else {
        setEditingUser(null);
        fetchUsers();
      }
    } catch (err) {
      alert("Terjadi kesalahan saat memperbarui pengguna.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleConfirmBlockToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingTarget) return;
    setBlockLoading(true);
    try {
      const nextActive = !blockingTarget.isActive;
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: blockingTarget.id,
          isActive: nextActive,
          blockReason: nextActive ? null : blockReasonInput.trim() || "Diblokir karena aktivitas mencurigakan / email diretas",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Gagal memperbarui status blokir akun.");
      } else {
        setBlockingTarget(null);
        setBlockReasonInput("");
        fetchUsers();
      }
    } catch {
      alert("Terjadi kesalahan jaringan.");
    } finally {
      setBlockLoading(false);
    }
  };

  const handleUnlockTempLock = async (u: UserRecord) => {
    if (!confirm(`Buka kunci sementara untuk akun "${u.name}" (${u.email})?`)) return;
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, unlock: true }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal membuka kunci sementara.");
      else fetchUsers();
    } catch {
      alert("Terjadi kesalahan.");
    }
  };

  const unitCategoryOptions = units.filter(
    (u) => u.category === "UNIT" || (u.category !== "YAYASAN" && u.category !== "BIDANG")
  );

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.nip || "").toLowerCase().includes(q);
    const matchRole = !roleFilter || u.role.name === roleFilter;
    const matchCategory = !categoryFilter || getUserCategoryInfo(u).category === categoryFilter;
    const matchSource = !sourceFilter || u.source === sourceFilter;
    return matchSearch && matchRole && matchCategory && matchSource;
  });

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!confirm(`Hapus pengguna "${userName}" secara permanen?`)) return;

    try {
      const res = await fetch(`/api/users?id=${userId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) alert(data.message || "Gagal menghapus pengguna.");
      fetchUsers();
    } catch (e) {
      console.error(e);
      alert("Terjadi kesalahan.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-700" />
            Manajemen Pengguna & Hak Akses
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Kelola data akun, peran (*Role-Based Access Control*), dan penetapan unit sekolah/bidang.
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-2xl shadow-md shadow-emerald-700/20 transition-all flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          {showAddForm ? "Tutup Form" : "Tambah Pengguna Baru"}
        </button>
      </div>

      {/* Form Tambah User */}
      {showAddForm && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-md animate-in fade-in space-y-4">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            Form Pendaftaran Pengguna Baru oleh Superadmin
          </h2>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleAddUser} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Dra. Nurhayati"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="nama@tunasharapanilahi.sch.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Kata Sandi Sementara
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Tingkatan Peran (Role)
                </label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} - {r.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Kategori
                </label>
                <select
                  value={userCategory}
                  onChange={(e) => {
                    setUserCategory(e.target.value as UserCategory | "");
                    setSubCategory("");
                  }}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="">-- Pilih Kategori --</option>
                  <option value="YAYASAN">Yayasan</option>
                  <option value="DIREKTORAT">Direktorat</option>
                  <option value="UNIT">Unit</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Sub Kategori
                </label>
                <select
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  disabled={!userCategory}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white disabled:bg-gray-50 disabled:text-gray-400"
                >
                  <option value="">
                    {userCategory ? "-- Pilih Sub Kategori --" : "-- Pilih Kategori Dulu --"}
                  </option>
                  {userCategory === "YAYASAN" &&
                    YAYASAN_SUBCATEGORIES.map((sub) => (
                      <option key={sub.value} value={sub.value}>
                        {sub.label}
                      </option>
                    ))}
                  {userCategory === "DIREKTORAT" &&
                    DIREKTORAT_SUBCATEGORIES.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  {userCategory === "UNIT" &&
                    unitCategoryOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        [{u.code}] {u.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={formLoading}
                className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm disabled:opacity-50"
              >
                {formLoading ? "Menyimpan..." : "Simpan Pengguna"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter & Pencarian Pengguna */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama, email, atau NIP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Role</option>
            {roles.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as UserCategory | "")}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Kategori</option>
            <option value="YAYASAN">Yayasan</option>
            <option value="DIREKTORAT">Direktorat</option>
            <option value="UNIT">Unit</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none"
          >
            <option value="">Semua Sumber</option>
            <option value="HRMS">Sinkronisasi HRMS</option>
            <option value="LOCAL">Lokal THI CONNECT</option>
          </select>
          <span className="text-[11px] font-semibold text-gray-500 px-2">
            Total: {filteredUsers.length} akun
          </span>
        </div>
      </div>

      {/* Tabel Pengguna */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-3 py-3">Nama &amp; Email</th>
                <th className="px-3 py-3">Peran</th>
                <th className="px-3 py-3">Kategori &amp; Sub Kategori</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-3 py-3 max-w-[230px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-semibold text-gray-900 break-words">{u.name}</p>
                        {u.source === "HRMS" && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            HRMS
                          </span>
                        )}
                        {!u.isActive && (
                          <span
                            title={u.blockReason || "Akun diblokir / dinonaktifkan"}
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            Diblokir / Non-Aktif
                          </span>
                        )}
                        {u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now() && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            Terkunci Sementara ({u.failedLoginAttempts || 5}x gagal)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 break-all">
                        {u.email}
                      </p>
                      {!u.isActive && u.blockReason && (
                        <p className="text-[10px] text-rose-600 mt-0.5">
                          Alasan: {u.blockReason}
                        </p>
                      )}
                      {(u.nip || u.position) && (
                        <p className="text-[10px] text-gray-400 truncate">
                          {u.nip ? `NIP: ${u.nip}` : ""}
                          {u.nip && u.position ? " • " : ""}
                          {u.position || ""}
                        </p>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                        <Shield className="w-3 h-3 shrink-0" />
                        {u.role.name}
                      </span>
                    </td>

                    <td className="px-3 py-3 max-w-[200px]">
                      {(() => {
                        const catInfo = getUserCategoryInfo(u);
                        const badgeColor =
                          catInfo.category === "YAYASAN"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : catInfo.category === "DIREKTORAT"
                            ? "bg-sky-50 text-sky-800 border-sky-200"
                            : catInfo.category === "UNIT"
                            ? "bg-teal-50 text-teal-800 border-teal-200"
                            : "bg-gray-50 text-gray-600 border-gray-200";
                        return (
                          <div className="space-y-0.5">
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeColor}`}
                            >
                              {catInfo.categoryLabel}
                            </span>
                            <span className="font-medium text-gray-800 block leading-snug">
                              {catInfo.subLabel}
                            </span>
                            {u.unit?.code && (
                              <span className="text-[10px] text-gray-400 font-mono block">
                                {u.unit.code}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-3 py-3">
                      {u.isEmailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <XCircle className="w-3 h-3 text-amber-600 shrink-0" />
                          Belum Aktif
                        </span>
                      )}
                      <span className="block text-[10px] text-gray-400 mt-0.5">
                        {new Date(u.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </td>

                    <td className="px-3 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now() && (
                          <button
                            onClick={() => handleUnlockTempLock(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
                            title="Buka Kunci Sementara"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Buka Kunci</span>
                          </button>
                        )}
                        <button
                          onClick={() => openEditUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                          title="Edit Pengguna"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {u.id !== user.id && (
                          <button
                            onClick={() => {
                              setBlockingTarget(u);
                              setBlockReasonInput(
                                u.isActive ? "Email / akun dicurigai diretas" : ""
                              );
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                              u.isActive
                                ? "text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200"
                                : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                            }`}
                            title={u.isActive ? "Blokir Akun Segera" : "Aktifkan Kembali Akun"}
                          >
                            {u.isActive ? (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                <span>Blokir</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Aktifkan</span>
                              </>
                            )}
                          </button>
                        )}
                        {u.id !== user.id && (
                          <button
                            onClick={() => handleDeleteUser(u.id, u.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                            title="Hapus Pengguna"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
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

      {/* Modal Edit Role & Unit Pengguna */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100">
            <div className="px-6 py-4 bg-[#005929] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Review & Edit Role Pengguna</h3>
                <p className="text-[11px] text-emerald-100">{editingUser.email}</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="p-1 hover:bg-white/10 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Lengkap</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="nama@tunasharapanilahi.sch.id"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Peran (Role) di THI CONNECT
                </label>
                <select
                  value={editRoleId}
                  onChange={(e) => setEditRoleId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.description}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-gray-400 mt-1 block">
                  Role yang diubah manual akan dikunci agar tidak tertimpa saat sinkronisasi HRMS berikutnya.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Kategori</label>
                  <select
                    value={editUserCategory}
                    onChange={(e) => {
                      setEditUserCategory(e.target.value as UserCategory | "");
                      setEditSubCategory("");
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929]"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    <option value="YAYASAN">Yayasan</option>
                    <option value="DIREKTORAT">Direktorat</option>
                    <option value="UNIT">Unit</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Sub Kategori</label>
                  <select
                    value={editSubCategory}
                    onChange={(e) => setEditSubCategory(e.target.value)}
                    disabled={!editUserCategory}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-[#005929] disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    <option value="">
                      {editUserCategory ? "-- Pilih Sub Kategori --" : "-- Pilih Kategori Dulu --"}
                    </option>
                    {editUserCategory === "YAYASAN" &&
                      YAYASAN_SUBCATEGORIES.map((sub) => (
                        <option key={sub.value} value={sub.value}>
                          {sub.label}
                        </option>
                      ))}
                    {editUserCategory === "DIREKTORAT" && (
                      <>
                        {DIREKTORAT_SUBCATEGORIES.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                        {editSubCategory &&
                          !DIREKTORAT_SUBCATEGORIES.includes(editSubCategory) && (
                            <option value={editSubCategory}>{editSubCategory}</option>
                          )}
                      </>
                    )}
                    {editUserCategory === "UNIT" &&
                      unitCategoryOptions.map((un) => (
                        <option key={un.id} value={un.id}>
                          [{un.code}] {un.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Reset Kata Sandi (Opsional, minimal 8 karakter)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Kosongkan jika tidak ingin mengubah sandi"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-[#005929]"
                />
              </div>

              <label className="flex items-center gap-2 font-semibold text-gray-700 pt-1">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                />
                Akun Aktif (diizinkan masuk ke THI CONNECT)
              </label>

              <div className="pt-3 flex justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-2 font-bold text-white bg-[#005929] hover:bg-[#00834A] rounded-xl disabled:opacity-50"
                >
                  {editLoading ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Blokir / Aktifkan Akun Cepat */}
      {blockingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100">
            <div
              className={`px-6 py-4 text-white flex items-center justify-between ${
                blockingTarget.isActive ? "bg-rose-700" : "bg-[#005929]"
              }`}
            >
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  {blockingTarget.isActive ? (
                    <>
                      <Ban className="w-4 h-4" />
                      Blokir Akun Pengguna Segera
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Aktifkan Kembali Akun
                    </>
                  )}
                </h3>
                <p className="text-[11px] text-white/85">
                  {blockingTarget.name} ({blockingTarget.email})
                </p>
              </div>
              <button
                onClick={() => setBlockingTarget(null)}
                className="p-1 hover:bg-white/10 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBlockToggle} className="p-6 space-y-4 text-xs">
              {blockingTarget.isActive ? (
                <>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 leading-relaxed">
                    Pemblokiran akan langsung:
                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                      <li>Mencabut semua sesi login aktif pengguna ini.</li>
                      <li>Memutus tautan Google OAuth &amp; menghapus token reset kata sandi.</li>
                      <li>Menolak login password, Login Google, dan Lupa Kata Sandi.</li>
                    </ul>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Alasan Pemblokiran
                    </label>
                    <input
                      type="text"
                      required
                      value={blockReasonInput}
                      onChange={(e) => setBlockReasonInput(e.target.value)}
                      placeholder="Contoh: Email pegawai diretas / aktivitas mencurigakan"
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 leading-relaxed">
                  Akun akan diaktifkan kembali dan diwajibkan mengganti kata sandi saat login pertama. Pastikan email/akun pegawai sudah aman sebelum diaktifkan.
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setBlockingTarget(null)}
                  className="px-4 py-2 font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={blockLoading}
                  className={`px-5 py-2 font-bold text-white rounded-xl disabled:opacity-50 ${
                    blockingTarget.isActive
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-[#005929] hover:bg-[#00834A]"
                  }`}
                >
                  {blockLoading
                    ? "Memproses..."
                    : blockingTarget.isActive
                    ? "Ya, Blokir Sekarang"
                    : "Ya, Aktifkan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
