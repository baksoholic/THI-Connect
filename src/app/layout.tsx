import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "THI CONNECT - Sistem Persuratan, Laporan & KPI YPI Tunas Harapan Ilahi",
  description:
    "THI CONNECT: Platform Manajemen Persuratan, Laporan, dan KPI Tracking System Yayasan Pendidikan Islam Tunas Harapan Ilahi",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F5F7F6] text-[#1F2937] font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
