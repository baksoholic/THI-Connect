#!/bin/bash
# ==============================================================================
# Script Otomatisasi Deployment & Update Sistem Persuratan YPI THI
# Menjalankan Git Pull, Build Docker Container, dan Restart Service di Ubuntu Server
# ==============================================================================

set -e

echo "🚀 [1/5] Memulai proses pembaruan aplikasi YPI Tunas Harapan Ilahi..."

# 1. Tarik pembaruan kode terbaru dari repositori GitHub
echo "📥 [2/5] Menarik update kode terbaru dari GitHub (git pull origin main)..."
git pull origin main

# 2. Pastikan file konfigurasi environment produksi tersedia
if [ ! -f .env ]; then
    echo "⚠️  File .env tidak ditemukan. Menyalin template dari .env.example..."
    cp .env.example .env
    echo "Silakan sesuaikan konfigurasi .env jika diperlukan."
fi

# 3. Build ulang image container dengan kode terbaru
echo "🔨 [3/5] Membangun ulang Docker Container..."
docker compose build app

# 4. Jalankan container di latar belakang
echo "🔄 [4/5] Menjalankan layanan container terbaru..."
docker compose up -d app

# 5. Bersihkan cache image lama yang tidak terpakai
echo "🧹 [5/5] Membersihkan cache Docker lama..."
docker image prune -f

echo "=========================================================================="
echo "✅ Pembaruan Berhasil! Aplikasi berjalan di http://localhost:3000"
echo "=========================================================================="
docker compose ps
