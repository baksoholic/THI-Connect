# Panduan Deployment ke Ubuntu Server Menggunakan Docker Container & Integrasi GitHub

Dokumen ini memandu langkah-langkah *deployment* aplikasi **Sistem Informasi Persuratan dan Laporan YPI Tunas Harapan Ilahi** ke server internal (Ubuntu Server 20.04 / 22.04 / 24.04 LTS) menggunakan Docker Container serta cara menghubungkannya ke GitHub agar setiap ada pembaruan kode (*commit update*), aplikasi dapat diperbarui dengan cepat dan otomatis.

---

## 🏗️ Arsitektur Deployment

```
[ Developer / Admin PC ]
        │  (git push)
        ▼
[ GitHub Repository (Private) ]
        │
   ┌────┴────────────────────────┐
   │ (Pilihan A: SSH Action)     │ (Pilihan B: Manual/Cron ./deploy.sh)
   ▼                             ▼
┌──────────────────────────────────────────────────────────────┐
│                  UBUNTU SERVER (INTERNAL)                    │
│                                                              │
│   Port 80/443  ───► [ Nginx Reverse Proxy ]                  │
│                             │                                │
│                        (proxy_pass)                          │
│                             ▼                                │
│   Port 3000    ───► [ Docker: Next.js App ]                  │
│                             │                                │
│                   [ Persistent Volumes ]                     │
│                   ├── Database SQLite/PostgreSQL             │
│                   └── Fallback Uploads Folder                │
└──────────────────────────────────────────────────────────────┘
```

---

## 📌 Bagian 1: Mengunggah Kode ke GitHub dari Komputer Lokal

Jika proyek ini belum diunggah ke repositori GitHub:

1. **Buat Repositori Baru di GitHub**:
   - Buka [GitHub](https://github.com/new).
   - Beri nama repositori, misalnya: `persuratan-ypi-thi`.
   - Pilih visibilitas **Private** (disarankan untuk sistem internal yayasan).
   - Jangan centang initialize README (karena kita sudah memiliki kode).

2. **Inisialisasi Git & Push Kode dari Komputer Anda**:
   Buka Terminal / PowerShell di folder proyek ini (`g:\DOCUMENT MANAGEMENT`):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Sistem Persuratan & Laporan YPI THI"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/persuratan-ypi-thi.git
   git push -u origin main
   ```

---

## 📌 Bagian 2: Persiapan di Ubuntu Server

Masuk ke Ubuntu Server Anda melalui terminal SSH:
```bash
ssh user@ip-server-anda
```

### 1. Instalasi Docker, Docker Compose, Git & Nginx
Jalankan perintah berikut di Ubuntu Server:
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ufw nginx docker.io docker-compose-v2

# Berikan hak akses docker ke user Anda (agar tidak perlu selalu sudo)
sudo usermod -aG docker $USER
newgrp docker

# Aktifkan service docker
sudo systemctl enable --now docker
```

### 2. Clone Repositori dari GitHub
Pindahkan ke direktori web (misal `/var/www`):
```bash
sudo mkdir -p /var/www
sudo chown -R $USER:$USER /var/www
cd /var/www

# Clone repositori GitHub Anda
git clone https://github.com/USERNAME_ANDA/persuratan-ypi-thi.git document-management
cd document-management
```

### 3. Konfigurasi Environment Produksi
Salin template konfigurasi:
```bash
cp .env.example .env
nano .env
```
Sesuaikan variabel penting di dalam file `.env`:
- `NEXTAUTH_URL`: Ganti dengan IP Server atau Domain internal Anda (contoh: `http://192.168.1.100` atau `http://persuratan.tunasharapanilahi.sch.id`).
- `NEXTAUTH_SECRET`: Masukkan string acak panjang untuk enkripsi sesi.
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`: Kredensial OAuth (bisa juga diisi nanti via menu Pengaturan Sistem Superadmin).
- `GDRIVE_CLIENT_EMAIL`, `GDRIVE_PRIVATE_KEY`, `GDRIVE_FOLDER_ID`: Kredensial Google Drive Yayasan.

---

## 📌 Bagian 3: Menjalankan Aplikasi dengan Docker

### 1. Eksekusi Skrip Deployment Pertama Kali
Kami telah menyediakan skrip otomatis [`deploy.sh`](file:///g:/DOCUMENT%20MANAGEMENT/deploy.sh):
```bash
chmod +x deploy.sh
./deploy.sh
```

Perintah di atas akan:
1. Membangun (*build*) Docker image berbasis Node 20 Alpine yang ringan dan aman.
2. Menjalankan migrasi skema database Prisma secara otomatis.
3. Menyalakan kontainer di port `3000`.

### 2. Jalankan Seeding Akun Demo Awal
Setelah kontainer aktif, isi data role, unit, dan akun awal dengan perintah:
```bash
docker compose exec app node prisma/seed.js
```

### 3. Periksa Status Kontainer
```bash
docker compose ps
docker compose logs -f app
```

---

## 📌 Bagian 4: Menghubungkan Nginx Reverse Proxy & Port 80

Agar aplikasi dapat diakses langsung melalui IP atau Domain tanpa mengetikkan port `:3000`, gunakan Nginx:

1. Salin konfigurasi Nginx yang telah kami sediakan:
   ```bash
   sudo cp nginx/app.conf /etc/nginx/sites-available/document-management
   ```

2. Buka file konfigurasi dan sesuaikan nama domain/IP Anda:
   ```bash
   sudo nano /etc/nginx/sites-available/document-management
   # Ubah baris 'server_name' sesuai IP/domain Ubuntu Server Anda
   ```

3. Aktifkan konfigurasi dan reload Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/document-management /etc/nginx/sites-enabled/
   sudo rm -f /etc/nginx/sites-enabled/default  # Hapus halaman default nginx jika ada
   sudo nginx -t
   sudo systemctl reload nginx
   ```

Sekarang Anda dapat membuka browser di laptop/PC jaringan internal:
👉 **`http://IP-SERVER-UBUNTU`** atau **`http://persuratan.tunasharapanilahi.sch.id`**

---

## 📌 Bagian 5: Alur Otomatisasi Update (Commit Update dari GitHub)

Terdapat 2 metode yang dapat Anda pilih sesuai kondisi jaringan server:

### 🌟 METODE A: Satu-Klik Update di Server (Rekomendasi untuk Server Internal / LAN)
Kapan pun developer melakukan `git commit` dan `git push` ke GitHub, untuk memperbarui server Anda hanya perlu menjalankan satu perintah ini di Ubuntu Server:
```bash
cd /var/www/document-management
./deploy.sh
```
Skrip `deploy.sh` akan otomatis:
- Menarik kode terbaru (`git pull origin main`).
- Membangun ulang image Docker dengan kode baru.
- Menjalankan kontainer baru tanpa menghapus data database dan dokumen yang sudah diunggah.
- Membersihkan cache lama.

---

### 🌟 METODE B: CI/CD Otomatis Menggunakan GitHub Actions
Jika Ubuntu Server Anda dapat diakses melalui SSH dari internet (memiliki IP Publik, Cloudflare Tunnel, Tailscale, atau Port Forwarding):

Kami telah membuatkan file alur kerja GitHub Actions di [`.github/workflows/deploy.yml`](file:///g:/DOCUMENT%20MANAGEMENT/.github/workflows/deploy.yml).

1. Buka Repositori GitHub Anda &gt; **Settings** &gt; **Secrets and variables** &gt; **Actions**.
2. Tambahkan **Repository Secrets** berikut:
   - `UBUNTU_SERVER_HOST`: IP Publik atau Domain SSH server Anda.
   - `UBUNTU_SERVER_USER`: Username Ubuntu (contoh: `ubuntu` atau `admin`).
   - `UBUNTU_SERVER_SSH_KEY`: Private Key SSH server (`id_rsa` / `id_ed25519`).
   - `UBUNTU_PROJECT_PATH`: Lokasi folder di server (contoh: `/var/www/document-management`).
3. Selesai! Setiap kali Anda melakukan `git push origin main`, GitHub Actions akan otomatis memvalidasi build dan memerintahkan server Anda mengeksekusi `./deploy.sh` secara otomatis.
