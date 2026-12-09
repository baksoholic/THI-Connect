"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Tautan verifikasi tidak memiliki token yang valid.");
      return;
    }

    fetch(`/api/auth/verify-email?token=${token}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok) {
          setStatus("success");
          setMessage(data.message || "Email berhasil diverifikasi!");
        } else {
          setStatus("error");
          setMessage(data.message || "Gagal memverifikasi email.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Terjadi kendala jaringan saat memverifikasi.");
      });
  }, [token]);

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-emerald-800/20 text-center">
      {status === "loading" && (
        <div className="py-8 space-y-3">
          <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto" />
          <h2 className="text-base font-bold text-gray-800">
            Memverifikasi Email Anda...
          </h2>
          <p className="text-xs text-gray-500">
            Mohon tunggu sebentar selagi kami mengaktifkan akun Anda.
          </p>
        </div>
      )}

      {status === "success" && (
        <div className="py-6 space-y-4 animate-in fade-in">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
          <h2 className="text-lg font-bold text-gray-900">
            Aktivasi Akun Berhasil!
          </h2>
          <p className="text-xs text-gray-600 leading-relaxed">{message}</p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-block px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-700/20 transition-all"
            >
              Masuk ke Aplikasi
            </Link>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="py-6 space-y-4 animate-in fade-in">
          <AlertCircle className="w-14 h-14 text-rose-600 mx-auto" />
          <h2 className="text-lg font-bold text-gray-900">Verifikasi Gagal</h2>
          <p className="text-xs text-rose-700 leading-relaxed">{message}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/register"
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition-all"
            >
              Daftar Ulang
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition-all"
            >
              Ke Halaman Login
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900">
      <Suspense
        fallback={
          <div className="text-white flex items-center gap-2 text-sm">
            <Loader2 className="w-5 h-5 animate-spin" /> Memuat...
          </div>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
