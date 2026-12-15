"use client";

import React, { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, LogIn, AlertCircle, Loader2, Eye, EyeOff } from "lucide-react";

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
      // ignore storage errors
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
    <div className="relative z-10 max-w-md w-full bg-white/15 backdrop-blur-2xl rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.35)] p-7 sm:p-8 border border-white/25 text-white">
      {/* Header & Logo */}
      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#005929] to-[#087A50] flex items-center justify-center text-white font-black text-xl shadow-lg mx-auto mb-3 border border-[#D6AD50]/60">
          THI
        </div>
        <h1 className="text-xl font-extrabold text-white tracking-tight">
          THI CONNECT
        </h1>
        <p className="text-xs text-emerald-100/85 mt-1">
          Sistem Persuratan, Laporan &amp; KPI Tracking YPI Tunas Harapan Ilahi
        </p>
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-2xl bg-rose-500/20 backdrop-blur-md border border-rose-300/40 text-rose-100 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-200" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isLoading}
        className="w-full py-2.5 px-4 bg-white/95 hover:bg-white rounded-2xl text-xs font-bold text-[#1F2937] transition-all flex items-center justify-center gap-2.5 shadow-lg hover:shadow-xl disabled:opacity-60"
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
          <div className="w-full border-t border-white/20" />
        </div>
        <div className="relative flex justify-center text-[10px] uppercase">
          <span className="px-3 text-emerald-100/80 font-semibold tracking-wider bg-[#064e2b]/70 backdrop-blur-md rounded-full py-0.5">
            atau masuk dengan email
          </span>
        </div>
      </div>

      {/* Conventional Email / Password Form */}
      <form onSubmit={handleCredentialsLogin} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-emerald-50 mb-1.5">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-emerald-100/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="nama@tunasharapanilahi.sch.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs rounded-2xl bg-white/10 border border-white/25 text-white placeholder:text-emerald-100/50 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#D6AD50]/70 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-emerald-50 mb-1.5">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-emerald-100/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 text-xs rounded-2xl bg-white/10 border border-white/25 text-white placeholder:text-emerald-100/50 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#D6AD50]/70 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-100/70 hover:text-white"
              aria-label="Tampilkan kata sandi"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Ingat Saya & Lupa Kata Sandi */}
        <div className="flex items-center justify-between text-xs pt-0.5">
          <label className="flex items-center gap-2 text-emerald-50/90 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-white/30 bg-white/10 text-[#D6AD50] focus:ring-[#D6AD50]"
            />
            <span>Ingat Saya</span>
          </label>

          <Link
            href="/forgot-password"
            className="font-semibold text-[#D6AD50] hover:text-amber-200 hover:underline transition-colors"
          >
            Lupa Kata Sandi?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 text-xs font-extrabold text-[#022c16] bg-gradient-to-r from-[#D6AD50] to-[#eab308] hover:from-[#e4be63] hover:to-[#facc15] rounded-2xl transition-all shadow-lg shadow-black/20 disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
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

      {/* Link ke Registrasi */}
      <div className="mt-6 pt-4 border-t border-white/15 text-center space-y-1.5">
        <p className="text-xs text-emerald-100/80">
          Belum memiliki akun?{" "}
          <Link
            href="/register"
            className="text-[#D6AD50] font-bold hover:underline"
          >
            Daftar di sini
          </Link>
        </p>
        <p className="text-[10px] text-emerald-100/55 italic">
          &ldquo;Berakar Iman, Bertumbuh Ilmu, Berdampak Mulia.&rdquo;
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-gradient-to-br from-[#022c16] via-[#005929] to-[#043d25] thi-pattern">
      {/* Ambient Glassmorphism Glow Orbs */}
      <div
        className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#087A50]/45 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#D6AD50]/25 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-emerald-400/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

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
