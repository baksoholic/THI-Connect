"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2, Send } from "lucide-react";
import ThiConnectLogo from "@/components/ThiConnectLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSuccessMsg("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message || "Gagal mengirim permintaan reset kata sandi.");
      } else {
        setSuccessMsg(json.message);
      }
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-indigo-950 via-purple-900 to-slate-900 text-white flex items-center justify-center p-4 sm:p-6">
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-20 -left-20 w-72 h-72 sm:w-96 sm:h-96 bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 rounded-full mix-blend-screen filter blur-3xl opacity-65 animate-blob-slow" />
        <div className="absolute top-1/4 -right-20 w-80 h-80 sm:w-[28rem] sm:h-[28rem] bg-gradient-to-bl from-cyan-400 via-sky-500 to-indigo-600 rounded-full mix-blend-screen filter blur-3xl opacity-60 animate-blob-medium" />
        <div className="absolute -bottom-24 left-1/4 w-72 h-72 sm:w-96 sm:h-96 bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-500 rounded-full mix-blend-screen filter blur-3xl opacity-65 animate-blob-fast" />
      </div>

      <main className="relative z-10 max-w-md w-full rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/25 shadow-[0_8px_32px_0_rgba(15,23,42,0.45)] p-6 sm:p-9">
        <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />

        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/90 border border-white/60 shadow-lg mb-3 backdrop-blur-md">
            <img
              src="/logo-thi.png"
              alt="Logo YPI Tunas Harapan Ilahi"
              className="w-9 h-9 object-contain"
            />
            <span className="w-px h-7 bg-emerald-900/15" />
            <ThiConnectLogo className="w-9 h-9" />
          </div>
          <h1 className="text-xl font-bold text-white">Lupa Kata Sandi</h1>
          <p className="text-xs sm:text-sm text-white/75 mt-1.5">
            Masukkan alamat email terdaftar Anda untuk menerima tautan reset kata sandi.
          </p>
        </div>

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-400/40 text-emerald-100 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-950/50 border border-rose-400/40 text-rose-100 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/85 mb-2">
              Alamat Email Akun
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="nama@tunasharapanilahi.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 text-sm rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/45 focus:bg-white/15 focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/25"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 hover:from-pink-400 hover:via-purple-400 hover:to-indigo-400 shadow-[0_6px_20px_rgba(236,72,153,0.4)] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Mengirim Tautan...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Kirim Tautan Reset Password
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/15 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-pink-200 hover:text-white underline-offset-4 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Halaman Login
          </Link>
        </div>
      </main>
    </div>
  );
}
