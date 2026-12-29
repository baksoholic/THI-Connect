"use client";

import React, { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import ThiConnectLogo from "@/components/ThiConnectLogo";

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
    <main className="relative z-10 w-full max-w-md rounded-2xl glass-strong p-6 sm:p-9 transition-all duration-300">
      {/* Header Kartu */}
      <div className="text-center mb-7">
        <div className="inline-flex items-center justify-center gap-3 rounded-2xl bg-white/90 dark:bg-white/95 shadow-[0_8px_24px_rgba(0,89,41,0.18)] border border-gold/40 mb-4 px-3.5 py-2.5">
          <img
            src="/logo-thi.png"
            alt="Logo YPI Tunas Harapan Ilahi"
            className="w-11 h-11 object-contain"
          />
          <span className="w-px h-8 bg-emerald-900/15" />
          <ThiConnectLogo className="w-11 h-11" />
        </div>
        <p className="overline-label mb-1">YPI Tunas Harapan Ilahi</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          THI CONNECT
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">
          KPI Tracker &amp; Document Management System
        </p>
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-destructive text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* Formulir Login */}
      <form onSubmit={handleCredentialsLogin} className="space-y-4">
        {/* Input Email */}
        <div>
          <label
            htmlFor="email"
            className="overline-label block mb-2"
          >
            Alamat Email
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-brand transition-colors">
              <Mail className="w-4 h-4" />
            </div>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="nama@tunasharapanilahi.sch.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-glass w-full pl-10 pr-4 py-2.5"
            />
          </div>
        </div>

        {/* Input Password */}
        <div>
          <label
            htmlFor="password"
            className="overline-label block mb-2"
          >
            Kata Sandi
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-brand transition-colors">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-glass w-full pl-10 pr-10 py-2.5"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Tampilkan atau sembunyikan kata sandi"
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted-foreground hover:text-foreground focus:outline-none transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Ingat Saya & Lupa Kata Sandi */}
        <div className="flex items-center justify-between text-xs pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none group">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-input text-brand focus:ring-ring cursor-pointer accent-[#005929]"
            />
            <span className="text-muted-foreground group-hover:text-foreground transition-colors">
              Ingat saya
            </span>
          </label>

          <Link
            href="/forgot-password"
            className="font-semibold text-gold hover:underline underline-offset-4 transition-colors"
          >
            Lupa kata sandi?
          </Link>
        </div>

        {/* Tombol Utama Masuk */}
        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary-glass w-full !py-3 !text-sm cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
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
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="px-3 rounded-full glass text-muted-foreground py-0.5 text-[11px]">
            Atau lanjutkan dengan
          </span>
        </div>
      </div>

      {/* Tombol Masuk dengan Google */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isLoading}
        className="btn-ghost-glass w-full !py-2.5 !text-sm cursor-pointer disabled:opacity-60"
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
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden mesh-bg text-foreground flex items-center justify-center p-4 sm:p-6">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Dekorasi Mesh Glow Halus Emerald & Warm Gold */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-24 -left-24 w-80 h-80 sm:w-96 sm:h-96 bg-emerald-500/20 dark:bg-emerald-500/25 rounded-full filter blur-3xl animate-blob-slow" />
        <div className="absolute top-1/4 -right-20 w-80 h-80 sm:w-[26rem] sm:h-[26rem] bg-amber-500/15 dark:bg-amber-500/15 rounded-full filter blur-3xl animate-blob-medium" />
        <div className="absolute -bottom-24 left-1/4 w-72 h-72 sm:w-96 sm:h-96 bg-teal-500/15 dark:bg-teal-500/20 rounded-full filter blur-3xl animate-blob-fast" />
      </div>

      <Suspense
        fallback={
          <div className="text-foreground flex items-center gap-2 text-sm z-10">
            <Loader2 className="w-5 h-5 animate-spin text-brand" /> Memuat...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
