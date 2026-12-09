# Sistem Informasi Persuratan & Laporan Dinas YPI Tunas Harapan Ilahi

Aplikasi manajemen dokumen, laporan, dan persuratan dinas terintegrasi antara Kepala Bidang, Kepala Unit Sekolah (TK, SD, SMP, SMA), dan Pihak Pengurus Yayasan Pendidikan Islam (YPI) Tunas Harapan Ilahi.

---

## 🌟 Fitur Utama & Spesifikasi

### 1. Role-Based Access Control (RBAC) 3 Level
* **Superadmin**: 
  - Kendali penuh (CRUD) pengguna sistem.
  - Membagikan hak akses suatu dokumen kepada Kepala Unit/Bidang tertentu (*Assign Document Access*).
  - Melakukan aksi persetujuan resmi Yayasan (**"Approve"**) pada dokumen yang masuk.
* **Pengguna Yayasan**:
  - Hak akses **Global Read-Only**.
  - Dapat mencari, membaca/pratinjau (*preview*), dan mengunduh seluruh dokumen masuk dan keluar dari semua unit tanpa batasan.
  - Tidak dapat mengubah, menghapus, atau mengunggah dokumen baru.
* **Kepala Unit & Kepala Bidang**:
  - Hanya dapat mengakses dokumen yang **diunggah sendiri** atau **ditugaskan (*assigned*) oleh Superadmin**.
  - Memiliki tombol aksi khusus **"Tandai Telah Diterima"** yang mencatat konfirmasi penerimaan dan stempel waktu (*timestamp*).

### 2. Integrasi Google Drive API v3 (Cloud Storage)
* Berkas fisik tidak membebani kapasitas penyimpanan server lokal.
* Otomatis diunggah ke Google Drive Yayasan menggunakan **Google Cloud Service Account**.
* Database hanya menyimpan metadata, `fileId`, `webViewLink`, dan `downloadLink`.
* Dilengkapi sistem deteksi otomatis (*auto-fallback* ke penyimpanan lokal saat kredensial Google Cloud belum diisi untuk kemudahan pengujian).

### 3. Pipa Penamaan Otomatis (*Auto-Generate Filename*)
Setiap berkas yang diunggah otomatis diganti namanya mengikuti format terstandarisasi:
```text
[KODE-UNIT]-[YYYYMMDD]-[UNIX-TIMESTAMP]-[NAMA-ASLI].pdf
```
*Contoh:* `SD-20260909-1725871234567-Laporan_Keuangan_Semester_1.pdf`

### 4. Sistem Keamanan & Otentikasi Ganda
* **Google OAuth 2.0**: Masuk cepat dengan akun Google institusi (`@tunasharapanilahi.sch.id`).
* **Login Konvensional**: Email & password terenkripsi bcrypt dengan verifikasi kepemilikan email via link SMTP (Nodemailer) sebelum akun aktif.
* **Sistem Notifikasi In-App & Email**: Notifikasi otomatis saat Superadmin menugaskan dokumen ke unit tertentu.
* **Ready for Production (Docker & Ubuntu Server)**: Sudah dilengkapi Dockerfile multi-stage, Docker Compose, konfigurasi Nginx Reverse Proxy, dan pipeline CI/CD GitHub Actions untuk kemudahan pembaruan kode. (Lihat [DEPLOYMENT_UBUNTU.md](DEPLOYMENT_UBUNTU.md)).

---

## 🚀 Panduan Memulai Cepat

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Konfigurasi Database (Prisma)
Aplikasi secara default menggunakan SQLite (`dev.db`) agar langsung dapat dijalankan tanpa perlu menginstal PostgreSQL server terlebih dahulu:
```bash
npx prisma generate
npx prisma db push
npm run prisma:seed
```

*(Untuk produksi dengan PostgreSQL, cukup ubah `DATABASE_URL` di `.env` menjadi URL PostgreSQL Anda dan ubah provider di `prisma/schema.prisma` menjadi `postgresql`).*

### 3. Menjalankan Server Pengembangan
```bash
npm run dev
```
Buka browser di: [http://localhost:3000](http://localhost:3000)

---

## 🔑 Akun Demo Siap Pakai

Database seeder telah menyediakan 4 akun demo untuk setiap level hak akses:

| Level Pengguna | Email | Kata Sandi | Unit / Bidang |
| :--- | :--- | :--- | :--- |
| **Superadmin** | `superadmin@tunasharapanilahi.sch.id` | `Password123!` | Sekretariat Yayasan |
| **Pengguna Yayasan** | `yayasan@tunasharapanilahi.sch.id` | `Password123!` | Pengurus Yayasan (Read-Only) |
| **Kepala Unit SD** | `kepala.sd@tunasharapanilahi.sch.id` | `Password123!` | Unit SD Islam THI |
| **Kepala Unit SMP** | `kepala.smp@tunasharapanilahi.sch.id` | `Password123!` | Unit SMP Islam THI |
| **Kabid Keuangan** | `kabid.keuangan@tunasharapanilahi.sch.id` | `Password123!` | Bidang Keuangan Yayasan |

*(Pada halaman login juga tersedia tombol jalan pintas untuk langsung mengisi akun demo di atas).*

---

## ⚙️ Panduan Konfigurasi Google Cloud (Opsional)

Untuk menghubungkan ke Google Drive Yayasan & Google OAuth:
1. Buka [Google Cloud Console](https://console.cloud.google.com/).
2. Buat proyek baru: `YPI Tunas Harapan Ilahi`.
3. Aktifkan **Google Drive API** di *APIs & Services*.
4. **Google OAuth 2.0**:
   - Buat OAuth Client ID (Web Application).
   - Authorized Redirect URI: `http://localhost:3000/api/auth/callback/google`.
   - Masukkan `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` ke `.env`.
5. **Google Drive Service Account**:
   - Buat Service Account, unduh berkas kunci privat JSON.
   - Buat folder di Google Drive Yayasan, lalu *share* folder tersebut ke email Service Account dengan akses *Editor*.
   - Salin email, private key, dan ID Folder ke variabel `GDRIVE_CLIENT_EMAIL`, `GDRIVE_PRIVATE_KEY`, dan `GDRIVE_FOLDER_ID` di file `.env`.
