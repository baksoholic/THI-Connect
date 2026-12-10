"use client";

import React, { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, LogIn, AlertCircle, Sparkles, Loader2 } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const urlError = searchParams.get("error");
  const initialError =
    urlError === "AccessDenied"
      ? "Akun Anda tidak punya akses ke aplikasi."
      : urlError || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: email.trim().toLowerCase(),
        password,
        callbackUrl,
      });

      if (res?.error) {
        setErrorMessage(res.error);
      } else if (res?.ok) {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err: any) {
      setErrorMessage("Terjadi kesalahan pada saat login.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    signIn("google", { callbackUrl });
  };

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Password123!");
    setErrorMessage("");
  };

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-emerald-800/20">
      {/* Header & Logo */}
      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#005929] to-[#00834A] flex items-center justify-center text-white font-black text-2xl shadow-lg mx-auto mb-3 border border-[#C6A15B]/50">
          THI
        </div>
        <h1 className="text-xl font-black text-[#005929] tracking-tight">
          THI CONNECT
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Sistem Persuratan, Laporan & KPI Tracking YPI Tunas Harapan Ilahi
        </p>
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* Google OAuth Button */}
      <button
        onClick={handleGoogleLogin}
        disabled={isLoading}
        className="w-full py-2.5 px-4 bg-white border border-gray-300 hover:bg-gray-50 rounded-xl text-xs font-semibold text-gray-700 transition-all flex items-center justify-center gap-2.5 shadow-sm hover:shadow"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
          />
        </svg>
        Masuk dengan Akun Google
      </button>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center text-[10px] uppercase">
          <span className="bg-white px-2 text-gray-400 font-semibold tracking-wider">
            atau masuk dengan email
          </span>
        </div>
      </div>

      {/* Conventional Email / Password Form */}
      <form onSubmit={handleCredentialsLogin} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Alamat Email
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
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-all shadow-md shadow-emerald-700/20 disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Memproses...
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" />
              Masuk ke Portal
            </>
          )}
        </button>
      </form>

      {/* Quick Demo Fill Buttons */}
      <div className="mt-6 pt-4 border-t border-gray-100">
        <p className="text-[11px] font-semibold text-gray-500 mb-2 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          Klik Akun Demo untuk Pengujian Cepat:
        </p>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() => fillDemoAccount("superadmin@tunasharapanilahi.sch.id")}
            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 font-medium rounded-lg text-left truncate transition-colors border border-rose-200"
          >
            👑 Superadmin
          </button>
          <button
            type="button"
            onClick={() => fillDemoAccount("yayasan@tunasharapanilahi.sch.id")}
            className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium rounded-lg text-left truncate transition-colors border border-amber-200"
          >
            🏛️ Yayasan (Read-Only)
          </button>
          <button
            type="button"
            onClick={() => fillDemoAccount("kepala.sd@tunasharapanilahi.sch.id")}
            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium rounded-lg text-left truncate transition-colors border border-emerald-200"
          >
            🏫 Kepala Unit SD
          </button>
          <button
            type="button"
            onClick={() => fillDemoAccount("kabid.keuangan@tunasharapanilahi.sch.id")}
            className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium rounded-lg text-left truncate transition-colors border border-sky-200"
          >
            💼 Kabid Keuangan
          </button>
        </div>
      </div>

      {/* Link ke Registrasi */}
      <div className="mt-5 text-center">
        <p className="text-xs text-gray-500">
          Belum memiliki akun?{" "}
          <Link
            href="/register"
            className="text-emerald-700 font-semibold hover:underline"
          >
            Daftar di sini
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900">
      <Suspense
        fallback={
          <div className="text-white flex items-center gap-2 text-sm">
            <Loader2 className="w-5 h-5 animate-spin" /> Memuat...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
