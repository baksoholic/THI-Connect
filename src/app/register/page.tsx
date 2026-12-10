"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, Lock, User, Building2, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("KEPALA_UNIT");
  const [unitCode, setUnitCode] = useState("SD");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          roleName,
          unitCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal melakukan registrasi.");

      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || "Terjadi kesalahan.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-emerald-800/20">
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Login
        </Link>

        <div className="text-center mb-6">
          <h1 className="text-xl font-black text-[#005929] tracking-tight">
            Pendaftaran THI CONNECT
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Daftarkan akun Kepala Unit / Kepala Bidang YPI Tunas Harapan Ilahi
          </p>
        </div>

        {isSuccess ? (
          <div className="p-6 text-center space-y-3 bg-emerald-50 rounded-2xl border border-emerald-200 animate-in fade-in">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-base font-bold text-emerald-900">
              Registrasi Berhasil!
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Tautan verifikasi kepemilikan email telah dikirimkan ke <strong>{email}</strong>. Silakan periksa kotak masuk atau spam Anda dan klik link verifikasi untuk mengaktifkan akun.
            </p>
            <div className="pt-3">
              <Link
                href="/login"
                className="inline-block px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
              >
                Menuju Halaman Login
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nama Lengkap & Gelar
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Contoh: Ahmad Zaki, S.Pd"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Email Dinas / Pribadi
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="nama@tunasharapanilahi.sch.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Jabatan / Tingkat
                </label>
                <select
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  <option value="KEPALA_UNIT">Kepala Unit Sekolah</option>
                  <option value="KEPALA_BIDANG">Kepala Bidang Yayasan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Unit / Bidang
                </label>
                <select
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  <option value="TK">TK Islam THI</option>
                  <option value="SD">SD Islam THI</option>
                  <option value="SMP">SMP Islam THI</option>
                  <option value="SMA">SMA Islam THI</option>
                  <option value="KEU">Bidang Keuangan</option>
                  <option value="SDM">Bidang SDM</option>
                  <option value="SARPRAS">Bidang Sarpras</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-all shadow-md shadow-emerald-700/20 disabled:opacity-50 mt-4 flex items-center justify-center gap-2"
            >
              {isLoading ? "Mendaftarkan Akun..." : "Daftar & Kirim Email Verifikasi"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
