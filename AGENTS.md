# Antigravity Agent Guidelines & Project Context

## Project Overview
**Sistem Informasi Persuratan dan Laporan YPI Tunas Harapan Ilahi** adalah platform pengelolaan arsip surat-menyurat dan dokumen laporan berbasis Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma ORM, dan integrasi Google Cloud (Google Drive API v3 & Google OAuth 2.0).

---

## 👥 Role-Based Access Control (RBAC)
Aplikasi memiliki 4 level peran (`roles`):
1. **`SUPERADMIN`**:
   - Akses penuh CRUD manajemen pengguna (`/dashboard/users`).
   - Penugasan akses dokumen kepada Kepala Unit/Bidang (`/api/documents/[id]/assign`).
   - Melakukan persetujuan resmi Yayasan (**"Approve"**) pada dokumen masuk (`/api/documents/[id]/approve`).
   - Mengelola pengaturan kredensial Google OAuth dan Google Drive Yayasan (`/dashboard/settings`).
2. **`YAYASAN`**:
   - Hak akses **Global Read-Only** (`/dashboard/archive`).
   - Dapat mencari, mempratinjau, dan mengunduh seluruh dokumen masuk dan keluar dari semua unit tanpa batasan.
   - Dilarang mengunggah, mengubah, atau menghapus berkas.
3. **`KEPALA_UNIT` & `KEPALA_BIDANG`**:
   - Hanya dapat mengakses dokumen unggahan sendiri dan dokumen yang ditugaskan oleh Superadmin (`/dashboard/documents`).
   - Memiliki tombol aksi khusus **"Tandai Telah Diterima"** (`/api/documents/[id]/receive`) yang mencatat timestamp konfirmasi penerimaan.

---

## 📁 Format Penamaan Dokumen Otomatis
Setiap dokumen yang diunggah otomatis diganti namanya mengikuti format:
`[KODE-UNIT]-[YYYYMMDD]-[UNIX-TIMESTAMP]-[NAMA-ASLI].pdf`
Implementasi: `src/lib/fileNaming.ts`.

---

## ☁️ Integrasi Google Drive & Dual-Layer Storage
- Implementasi: `src/lib/gdrive.ts` dan `src/lib/settings.ts`.
- Penyimpanan dokumen fisik menggunakan Google Cloud Service Account langsung ke Google Drive Yayasan.
- Memiliki sistem *fallback* otomatis ke direktori lokal `public/uploads/` jika kredensial belum diisi di database atau `.env`.

---

## 🛠️ Stack Teknologi & Perintah Utama
- **Framework**: Next.js 14.2 (App Router) + React 18 + Tailwind CSS + Lucide Icons.
- **ORM**: Prisma 5.x (SQLite `dev.db` untuk dev lokal / PostgreSQL untuk produksi).
- **Authentication**: NextAuth.js (Google Provider & Credentials Provider).
- **Commands**:
  - `npm run dev`: Menjalankan development server di port 3000.
  - `npm run build`: Build produksi Next.js.
  - `npx prisma db push`: Sinkronisasi skema database.
  - `node prisma/seed.js`: Seeding data role, unit, dan akun demo.
