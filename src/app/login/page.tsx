"use client";

import React, { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";

const REMEMBER_EMAIL_KEY = "thi_connect_remember_email";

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
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    const cleanEmail = email.trim().toLowerCase();
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // ignore
    }

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: cleanEmail,
        password,
        callbackUrl,
      });

      if (res?.error) {
        setErrorMessage(res.error);
      } else if (res?.ok) {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setErrorMessage("Terjadi kesalahan pada saat login.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    signIn("google", { callbackUrl });
  };

  return (
    <main className="relative z-10 w-full max-w-md rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/25 shadow-[0_8px_32px_0_rgba(15,23,42,0.45)] p-6 sm:p-9 transition-all duration-300">
      {/* Efek Kilau Cahaya Halus pada Sudut Atas Kartu */}
      <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />

      {/* Header Kartu */}
      <div className="text-center mb-7">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/15 border border-white/30 shadow-inner mb-4 backdrop-blur-md">
          <span className="font-extrabold text-lg tracking-tight text-white">THI</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          THI CONNECT
        </h1>
        <p className="mt-2 text-sm text-white/75">
          KPI Tracker &amp; Document Management System
        </p>
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-2xl bg-rose-950/50 backdrop-blur-xl border border-rose-400/40 text-rose-100 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* Formulir Login */}
      <form onSubmit={handleCredentialsLogin} className="space-y-5">
        {/* Input Email */}
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-medium uppercase tracking-wider text-white/85 mb-2"
          >
            Alamat Email
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-white/60 group-focus-within:text-white transition-colors">
              <Mail className="w-5 h-5" />
            </div>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="nama@tunasharapanilahi.sch.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/45 text-sm focus:outline-none focus:bg-white/15 focus:border-white/50 focus:ring-2 focus:ring-white/25 transition-all duration-200"
            />
          </div>
        </div>

        {/* Input Password */}
        <div>
          <label
            htmlFor="password"
            className="block text-xs font-medium uppercase tracking-wider text-white/85 mb-2"
          >
            Kata Sandi
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-white/60 group-focus-within:text-white transition-colors">
              <Lock className="w-5 h-5" />
            </div>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-11 pr-11 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/45 text-sm focus:outline-none focus:bg-white/15 focus:border-white/50 focus:ring-2 focus:ring-white/25 transition-all duration-200"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Tampilkan atau sembunyikan kata sandi"
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-white/60 hover:text-white focus:outline-none transition-colors"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Ingat Saya & Lupa Kata Sandi */}
        <div className="flex items-center justify-between text-xs sm:text-sm pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none group">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-white/30 bg-white/10 text-pink-500 focus:ring-white/30 cursor-pointer accent-pink-500"
            />
            <span className="text-white/80 group-hover:text-white transition-colors">
              Ingat saya
            </span>
          </label>

          <Link
            href="/forgot-password"
            className="font-medium text-pink-200 hover:text-white underline-offset-4 hover:underline transition-colors"
          >
            Lupa kata sandi?
          </Link>
        </div>

        {/* Tombol Utama Masuk */}
        <button
          type="submit"
          disabled={isLoading}
          className="relative w-full py-3.5 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 hover:from-pink-400 hover:via-purple-400 hover:to-indigo-400 shadow-[0_6px_20px_rgba(236,72,153,0.4)] hover:shadow-[0_8px_25px_rgba(236,72,153,0.6)] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-white" />
              <span>Memproses...</span>
            </>
          ) : (
            <span>Masuk</span>
          )}
        </button>
      </form>

      {/* Pembatas Atau lanjutkan dengan */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-white/20" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="px-3 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-white/75 py-0.5">
            Atau lanjutkan dengan
          </span>
        </div>
      </div>

      {/* Tombol Masuk dengan Google */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/35 text-sm font-medium text-white backdrop-blur-md shadow-sm transition-all duration-200 active:scale-[0.99] cursor-pointer disabled:opacity-60"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path
            fill="#EA4335"
            d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
          />
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
          />
          <path
            fill="#FBBC05"
            d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.8z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"
          />
        </svg>
        <span>Masuk dengan Google</span>
      </button>

      {/* Tautan Daftar Sekarang */}
      <p className="mt-7 text-center text-xs sm:text-sm text-white/75">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-semibold text-white hover:text-pink-200 underline underline-offset-4 transition-colors"
        >
          Daftar sekarang
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-indigo-950 via-purple-900 to-slate-900 text-white flex items-center justify-center p-4 sm:p-6 selection:bg-pink-500 selection:text-white">
      {/* Dekorasi Latar Belakang: Blobs Gradien Melayang */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-20 -left-20 w-72 h-72 sm:w-96 sm:h-96 bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 rounded-full mix-blend-screen filter blur-3xl opacity-65 animate-blob-slow" />
        <div className="absolute top-1/4 -right-20 w-80 h-80 sm:w-[28rem] sm:h-[28rem] bg-gradient-to-bl from-cyan-400 via-sky-500 to-indigo-600 rounded-full mix-blend-screen filter blur-3xl opacity-60 animate-blob-medium" />
        <div className="absolute -bottom-24 left-1/4 w-72 h-72 sm:w-96 sm:h-96 bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-500 rounded-full mix-blend-screen filter blur-3xl opacity-65 animate-blob-fast" />
        <div className="hidden sm:block absolute top-1/2 left-1/2 -translate-x-[145%] -translate-y-[110%] w-36 h-36 bg-gradient-to-br from-amber-300 to-pink-500 rounded-full opacity-80 blur-sm" />
        <div className="hidden sm:block absolute top-1/2 left-1/2 translate-x-[65%] translate-y-[45%] w-44 h-44 bg-gradient-to-tr from-cyan-300 to-blue-600 rounded-full opacity-80 blur-sm" />
      </div>

      <Suspense
        fallback={
          <div className="text-white flex items-center gap-2 text-sm z-10">
            <Loader2 className="w-5 h-5 animate-spin" /> Memuat...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
