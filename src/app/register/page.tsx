"use client";

import React from "react";
import Link from "next/link";
import { Lock, ArrowLeft } from "lucide-react";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-emerald-800/20 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#005929] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-black text-[#005929] tracking-tight">
          Akses Internal Terbatas
        </h1>
        <p className="text-xs text-gray-600 leading-relaxed">
          Pendaftaran akun mandiri tidak tersedia. Akun pengguna{" "}
          <strong>THI Connect</strong> hanya dikelola oleh{" "}
          <strong>Superadmin YPI THI</strong> atau disinkronkan melalui{" "}
          <strong>HRMS</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#005929] hover:bg-[#00834A] text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Halaman Login
          </Link>
        </div>
      </div>
    </div>
  );
}
