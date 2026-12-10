# Panduan Deployment THI CONNECT di Ubuntu Server (Satu Server dengan HRMS)

Dokumen ini memandu langkah-langkah *deployment* aplikasi **THI CONNECT** (Persuratan, Laporan, & THI KPI Tracking System) ke **Ubuntu Server internal yang sama dengan aplikasi HRMS (`guru-manager-pro`)** menggunakan **Docker Container**, tanpa bentrok port.

---

## 🏗️ Arsitektur Co-Hosting (HRMS + THI CONNECT dalam 1 Ubuntu Server)

```text
[ Pengguna / Browser Jaringan Internal ]
     │
     ├──► Port 80   (atau hrms.thi.sch.id)     ──► [ Docker: hrms_frontend & hrms_backend (MongoDB) ]
     └──► Port 3000 (atau connect.thi.sch.id)  ──► [ Docker: thi_connect_app (Next.js + Prisma) ]
                                                         ▲
                                                         │ Sinkronisasi REST API & Webhook
                                                         │ via http://host.docker.internal
                                                         ▼
                                                   [ hrms_backend ]
```

* **HRMS (`guru-manager-pro`)** berjalan di port `80` (frontend) dan `8000` (backend internal).
* **THI CONNECT** berjalan di port `3000` (`${PORT:-3000}:3000`), sehingga **tidak terjadi bentrok port**.

---

## 📌 Langkah 1: Clone & Siapkan THI CONNECT di Ubuntu Server

Masuk ke Ubuntu Server via SSH (di direktori `/var/www`, berdampingan dengan folder `guru-manager-pro`):

```bash
cd /var/www
git clone https://github.com/baksoholic/THI-Connect.git thi-connect
cd thi-connect

# Salin konfigurasi environment
cp .env.example .env
nano .env
```

Sesuaikan `.env` di `/var/www/thi-connect/.env`:
```env
NEXTAUTH_URL="https://connect.thi.web.id"
NEXTAUTH_SECRET="ganti-dengan-string-acak-panjang-minimal-32-karakter"

# Koneksi ke HRMS di server yang sama
HRMS_API_URL="http://host.docker.internal"
HRMS_API_KEY="SAMAKAN_DENGAN_WEBHOOK_CRON_SECRET_DI_HRMS"
HRMS_WEBHOOK_SECRET="SAMAKAN_DENGAN_WEBHOOK_CRON_SECRET_DI_HRMS"

# Isi jika menjalankan cloudflared khusus di container THI CONNECT:
CLOUDFLARE_TUNNEL_TOKEN=""
```

---

## 🌐 Langkah 2B: Konfigurasi Cloudflare Tunnel (`https://connect.thi.web.id`)

Pilih salah satu dari dua opsi di bawah ini sesuai cara Anda menjalankan Cloudflare Tunnel di Ubuntu Server:

### Opsi 1: Menggunakan Tunnel yang Sudah Ada (Bare-metal Ubuntu atau di Container HRMS) — *Paling Praktis*
Jika `cloudflared` sudah berjalan di Ubuntu Server atau di container HRMS untuk domain `thi.web.id`:
1. Buka **Cloudflare Zero Trust Dashboard** &gt; **Networks** &gt; **Tunnels** &gt; pilih tunnel aktif Anda &gt; **Configure**.
2. Masuk ke tab **Public Hostname** &gt; klik **Add a public hostname**:
   - **Subdomain**: `connect`
   - **Domain**: `thi.web.id`
   - **Service Type**: `HTTP`
   - **URL**:
     - Isi `localhost:3000` jika `cloudflared` terinstal langsung di Ubuntu Server.
     - Isi `host.docker.internal:3000` (atau `IP-LOKAL-UBUNTU:3000`) jika `cloudflared` berjalan di dalam Docker container HRMS.
3. Simpan (*Save hostname*). Cloudflare otomatis membuat DNS CNAME untuk `connect.thi.web.id`.

### Opsi 2: Menjalankan Container `cloudflared` Khusus di THI CONNECT
1. Buat Tunnel baru di Cloudflare Zero Trust, salin **Tunnel Token** ke `.env` (`CLOUDFLARE_TUNNEL_TOKEN=...`).
2. Di Cloudflare Public Hostname, arahkan `connect.thi.web.id` ke Service `HTTP` → **`app:3000`**.
3. Jalankan container beserta tunnel:
   ```bash
   docker compose --profile tunnel up -d
   ```

> ⚠️ **Penting untuk Google OAuth 2.0**:
> Pastikan di **Google Cloud Console &gt; Credentials &gt; OAuth 2.0 Client IDs**, Anda mendaftarkan Authorized Redirect URI:
> `https://connect.thi.web.id/api/auth/callback/google`

---

## 📌 Langkah 2: Build & Jalankan Container Docker

```bash
chmod +x deploy.sh
./deploy.sh

# Isi database awal (Role, Struktur Organisasi, Periode 2026/2027, KPI, & Akun Demo)
docker compose exec app node prisma/seed.js
```

Periksa status container:
```bash
docker compose ps
```
Pastikan `thi_connect_app` berstatus `Up` pada port `0.0.0.0:3000->3000/tcp`.

---

## 📌 Langkah 3: Hubungkan Webhook dari HRIS ke THI CONNECT

Di folder HRIS Ubuntu Server (`/var/www/guru-manager-pro/backend/.env` atau `docker-compose.yml` HRIS), pastikan variabel berikut aktif:

```env
DMS_WEBHOOK_URL=http://host.docker.internal:3000/api/integrations/hrms/webhook
DMS_API_KEY=SAMAKAN_DENGAN_HRMS_WEBHOOK_SECRET_DI_ATAS
```

*(Jika HRIS frontend memakai port `80` untuk proxy `/api/*` ke `hrms_backend`, maka dari dalam container THI CONNECT cukup memanggil `http://host.docker.internal` sebagai `HRMS_API_URL`)*.

---

## 📌 Langkah 4: (Opsional) Nginx Reverse Proxy untuk Subdomain

Jika menggunakan subdomain (misal `connect.tunasharapanilahi.sch.id` dan `hris.tunasharapanilahi.sch.id`):
1. Salin [`nginx/app.conf`](nginx/app.conf) ke `/etc/nginx/sites-available/thi-connect`.
2. Sesuaikan `server_name connect.tunasharapanilahi.sch.id;`.
3. Aktifkan & reload Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/thi-connect /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## 🔄 Update Aplikasi dari GitHub (`git pull`)

Setiap ada update kode terbaru yang sudah di-push ke `https://github.com/baksoholic/THI-Connect.git`:

```bash
cd /var/www/thi-connect
./deploy.sh
```
Skrip `deploy.sh` otomatis menarik commit terbaru dari GitHub, mem-build ulang image Docker, dan me-restart container tanpa menghapus database (`app_data`) maupun file upload (`app_uploads`).
