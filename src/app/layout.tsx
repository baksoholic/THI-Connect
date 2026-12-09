import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "Sistem Persuratan & Laporan - YPI Tunas Harapan Ilahi",
  description:
    "Aplikasi Manajemen Dokumen Laporan dan Persuratan Yayasan Pendidikan Islam Tunas Harapan Ilahi",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
