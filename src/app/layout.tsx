import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "THI CONNECT - KPI Tracker & Document Management System",
  description:
    "KPI Tracker & Document Management System — Yayasan Pendidikan Islam Tunas Harapan Ilahi",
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
