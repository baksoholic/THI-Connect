"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2, Send } from "lucide-react";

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
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-gradient-to-br from-[#022c16] via-[#005929] to-[#043d25] thi-pattern">
      <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#087A50]/45 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#D6AD50]/25 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-md w-full bg-white/15 backdrop-blur-2xl rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.35)] p-7 sm:p-8 border border-white/25 text-white">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#005929] to-[#087A50] flex items-center justify-center text-white font-black text-lg shadow-lg mx-auto mb-3 border border-[#D6AD50]/60">
            THI
          </div>
          <h1 className="text-lg font-extrabold text-white">Lupa Kata Sandi</h1>
          <p className="text-xs text-emerald-100/80 mt-1">
            Masukkan alamat email terdaftar Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi melalui SMTP Gmail.
          </p>
        </div>

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-500/25 border border-emerald-300/40 text-emerald-50 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-200" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/25 border border-rose-300/40 text-rose-100 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-200" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-emerald-50 mb-1.5">
              Alamat Email Akun
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-emerald-100/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="nama@tunasharapanilahi.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-2xl bg-white/10 border border-white/25 text-white placeholder:text-emerald-100/50 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#D6AD50]/70"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 text-xs font-extrabold text-[#022c16] bg-gradient-to-r from-[#D6AD50] to-[#eab308] hover:from-[#e4be63] hover:to-[#facc15] rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6AD50] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Halaman Login
          </Link>
        </div>
      </div>
    </div>
  );
}
