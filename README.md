# Website AUM — Masjid Kasyful Hikmah (Mandungan, Trangsan, Gatak)

Proyek Tugas 2 Mata Kuliah **Pemrograman Web berbasis Framework (TIF1336)**: membangun website Amal Usaha Muhammadiyah (AUM) dengan arsitektur terpisah antara Backend (**Django 6 + Django REST Framework + SimpleJWT**) dan Frontend (**Vite + React + React Router**).

---

## Identitas Kelompok & Objek AUM

- **Anggota Kelompok:** _Alif Faiq Saputra (L200240226), Farih Abdillah (L200240234)_
- **Objek AUM:** Masjid Kasyful Hikmah
- **Jenis:** AUM Lainnya (Masjid Jami)
- **Wilayah:** Dukuh Mandungan RT 03 / RW 10, Desa Trangsan, Kecamatan Gatak, Kabupaten Sukoharjo, Jawa Tengah 57557
- **Organisasi Induk:** PCM Gatak / PDM Kabupaten Sukoharjo _(konfirmasi keterhubungan ranting/takmir saat kunjungan)_
- **Izin Pengurus / Takmir:** _(isi nama takmir yang memberi izin setelah kunjungan menggunakan Surat Tugas; lembar bertanda tangan dikumpulkan melalui Google Classroom dan tidak diunggah ke repo)_

---

## Sumber Data Riil

Seluruh data awal pada perintah `seed_data` diambil dari publikasi resmi/terbuka berikut (tanpa mengarang data nama pengurus atau jadwal yang belum terkonfirmasi):

| Data | Sumber | Tanggal Diambil |
|---|---|---|
| Nama masjid (`KASYFUL HIKMAH`), ID SIMAS (`01.4.14.11.11.000109`), tipologi (Masjid Jami), alamat (`Mandungan RT.03 RW.10 Trangsan Gatak Sukoharjo`), tahun berdiri (1918), status tanah (Wakaf), 10 fasilitas, 8 kegiatan rutin, jumlah personel (15 pengurus, 3 imam, 10 khatib, 2 muazin, 17 remaja) | Portal Sistem Informasi Masjid (SIMAS) Kementerian Agama RI (`https://simas.kemenag.go.id/profil/masjid/01.4.14.11.11.000109`) | 21 Desember 2026 |
| Arsip kegiatan pengukuran/kalibrasi ulang arah kiblat tahun 2009, gambar citra arah kiblat (`arah_kiblat_masjid_kasyful_hikmah_mandungan_trngsan_gatak_sukoharjo_by_pakarfisika.jpg`), catatan sejarah bangunan era 1928, serta nama Ketua Takmir yang tercatat pada arsip 2009 (`KH. Drs. Djaiz Marjono` / *Mbah Kyai Jaiz Sardjono*) | Arsip Dokumentasi Club Astronomi Santri Assalaam (`blogcasa.wordpress.com` & `pakarfisika.wordpress.com`) | 21–24 Desember 2026 |
| Lokasi & koordinat Google Maps (`-7.5823096, 110.7354287`) serta jadwal sholat standar Kemenag RI (`method=20`) | Google Maps listing **Masjid Kasyful Hikmah** & Aladhan API (`method=20`) dengan fallback astronomis lokal | 21–24 Desember 2026 |
| Dokumentasi agenda kegiatan Masjid Kasyful Hikmah (Gerakan Bersih Masjid KUA Gatak Nov 2020, Sholat Idulfitri 1441 H, Rehab Atap & Lantai Mei 2020, Doa Santri TPA Nov 2019) | Kanal YouTube **Achmad Shobron** (`@ahmadtabah`) & **fahris Terapi herbal** (`@fahristerapiherbal995`) | 28 Desember 2026 |
| Jadwal & Imam/Khatib Sholat Idulfitri 1442 H (`13 Mei 2021`, Bp. Sudarno, A.Ma — Lingkungan Gersan–Mandungan) | Spanduk kegiatan pada galeri Google Maps **Masjid Kasyful Hikmah** (foto berwajah jamaah/santri tidak ditampilkan demi kepatuhan privasi tugas) | 28 Desember 2026 |
| Info tipologi Masjid Jami (KMA 394/2004), panduan verifikasi arah kiblat, pendaftaran SIMAS, & SE Menag 5/2022 pengeras suara | Portal **Info Terkini SIMAS Kemenag RI** (`https://simas.kemenag.go.id/page/news`) | 28 Desember 2026 |
| Struktur naungan PCM Gatak & PDM Kabupaten Sukoharjo | `pdmsukoharjo.or.id` | 14 Desember 2026 |
| Logo Muhammadiyah pada header | Wikimedia Commons `File:Muhammadiyah.svg` oleh K. H. Siradj Dahlan, vektor oleh Hibensis (lisensi CC BY-SA 4.0) | 14 Desember 2026 |
| Foto asli layanan, berita & latar **Masjid Kasyful Hikmah** | Galeri publik Google Maps **Masjid Kasyful Hikmah** (`gerbang`, `interior`, `ruang TPA`, dan `kerja bakti`), seluruh wajah warga/jamaah/santri disensor (*pixelate + blur*) secara otomatis pada `seed_data.py` untuk kepatuhan privasi | 28 Desember 2026 |

---

## Arsitektur Sistem

```
Browser (Pengunjung / Takmir)
   │
   ▼  HTTPS (Domain Frontend: https://<subdomain>.<domain-anda>)
Frontend: Vite + React + React Router (Vercel / Docker Nginx)
   │
   ▼  REST API + Header Authorization: Bearer <JWT>
Backend: Django 6 + DRF + drf-spectacular (Render / Cloud Run / Docker Gunicorn)
   ├── Database: SQLite (dev) / PostgreSQL 17 (Docker) / Neon or Supabase (prod)
   └── Media: Lokal media/ (dev/Docker volume) / Object Storage S3-compatible (prod)
```

---

## Menjalankan Secara Lokal

### 1. Backend (`backend/`)
Prasyarat: Python `>= 3.12` dan `uv`.

```bash
cd backend
cp .env.example .env
uv sync
uv run python manage.py migrate
uv run python manage.py seed_data --reset
uv run python manage.py createsuperuser
uv run python manage.py test
uv run python manage.py runserver
```

- Root API: `http://127.0.0.1:8000/api/`
- Swagger UI: `http://127.0.0.1:8000/api/docs/`
- Admin Django: `http://127.0.0.1:8000/admin/`

### 2. Frontend (`frontend/`)
Prasyarat: Node.js LTS dan `npm`.

```bash
cd frontend
cp .env.example .env
npm install
npm run build
npm run dev
```

Frontend berjalan di `http://localhost:3000`. Pastikan `package-lock.json` ikut di-commit setelah menjalankan `npm install`.

---

## Menjalankan Dengan Docker (Bagian C)

Dari root repositori:

```bash
docker compose up --build
```

Isi data awal dan buat akun staf pada container `api`:

```bash
docker compose exec api uv run --no-sync python manage.py seed_data
docker compose exec api uv run --no-sync python manage.py createsuperuser
```

Akses layanan:
- Frontend: `http://localhost:3000`
- REST API: `http://localhost:8000/api/`
- Swagger UI: `http://localhost:8000/api/docs/`
- Admin Django: `http://localhost:8000/admin/`

---

## Penyimpanan Token JWT & Keamanan

- **Lokasi Penyimpanan:** Token `access` dan `refresh` JWT (beserta `username` dan flag `is_staff`) disimpan di `sessionStorage` peramban (lihat `frontend/src/lib/api.ts`). Pemilihan `sessionStorage` membuat sesi otomatis bersih ketika tab atau peramban ditutup, tidak seperti `localStorage` yang persisten lintas sesi.
- **Risiko:** Penyimpanan token di JavaScript (`sessionStorage` maupun `localStorage`) tetap rentan terhadap serangan **Cross-Site Scripting (XSS)** apabila terdapat celah injeksi skrip. Karena itu, aplikasi menghindari `dangerouslySetInnerHTML`, memvalidasi input di sisi server, dan tidak menyimpan data sensitif lain di storage browser.
- **Token Kedaluwarsa:** Masa berlaku `access` token adalah 60 menit dan `refresh` token 7 hari (`SIMPLE_JWT` di `backend/config/settings.py`). Saat endpoint `/api/kelola/*` mengembalikan HTTP `401`, klien otomatis mencoba memperbarui token lewat `POST /api/auth/token/refresh/`. Jika `refresh` token juga sudah kedaluwarsa atau tidak valid, sesi di `sessionStorage` dihapus dan pengguna diarahkan ke `/masuk` dengan pesan peringatan.

---

## Daftar Environment Variable

- Backend: lihat [backend/.env.example](backend/.env.example) (`SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, `DATABASE_URL`, dan konfigurasi S3 object storage opsional).
- Frontend: lihat [frontend/.env.example](frontend/.env.example) (`VITE_API_URL`).

> **Penting:** Jangan pernah meng-commit berkas `.env` maupun nilai rahasia ke repositori.

---

## Panduan Deployment Produksi (Supabase + Vercel — Bagian D)

1. **Siapkan Supabase (PostgreSQL + Storage S3):**
   - Buat project baru di [Supabase](https://supabase.com/), lalu salin **Connection String** PostgreSQL (Session Pooler / Direct URL dengan `sslmode=require`) untuk `DATABASE_URL`.
   - Buka **Storage → Buckets → New bucket**, buat bucket bernama `media` dan centang **Public bucket**.
   - Buka **Project Settings → Storage → S3 Access Keys**, buat Access Key ID dan Secret Access Key.
2. **Migrasi & Seed Database Produksi dari Lokal:**
   - Di terminal lokal (`backend/`), set sementara environment variable `DATABASE_URL` dan kredensial S3 Supabase, lalu jalankan:
     ```powershell
     uv run python manage.py migrate
     uv run python manage.py seed_data --reset
     uv run python manage.py createsuperuser
     ```
3. **Deploy Backend (`backend/`) ke Vercel:**
   - Import repo GitHub di Vercel, atur **Root Directory** = `backend`, dan isi environment variable:
     - `SECRET_KEY` (nilai acak panjang, jangan pakai nilai dev)
     - `DEBUG=False`
     - `ALLOWED_HOSTS` (mis. `api.domain-anda.my.id,.vercel.app`)
     - `CSRF_TRUSTED_ORIGINS` (mis. `https://api.domain-anda.my.id,https://proyek-api.vercel.app`)
     - `CORS_ALLOWED_ORIGINS` (mis. `https://kasyfulhikmah.domain-anda.my.id,http://localhost:3000`)
     - `DATABASE_URL` (URL PostgreSQL Supabase)
     - `USE_S3_STORAGE=True`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME=media`, `AWS_S3_REGION_NAME=ap-southeast-1`, `AWS_S3_ENDPOINT_URL=https://<project-ref>.storage.supabase.co/storage/v1/s3`, `AWS_S3_CUSTOM_DOMAIN=<project-ref>.supabase.co/storage/v1/object/public/media`
4. **Deploy Frontend (`frontend/`) ke Vercel & Pasang Domain Pribadi:**
   - Buat project Vercel kedua dari repo yang sama, atur **Root Directory** = `frontend`, isi `VITE_API_URL=https://<domain-api-anda>` (tanpa slash di akhir), lalu deploy.
   - Pasang subdomain domain pribadi Anda (mis. `masjid.domain-anda.my.id` ke Frontend dan `api.domain-anda.my.id` ke Backend) lewat **Settings → Domains** di Vercel dan tambahkan record CNAME di registrar domain Anda.

---

## Informasi Produksi & Domain (Diisi Setelah Deployment — Bagian D)

- **URL Produksi Frontend:** _(isi setelah deploy ke domain pribadi HTTPS)_
- **URL Produksi API & Docs:** _(isi URL API & `/api/docs/`)_
- **Platform yang Dipilih & Alasan:** _(isi platform FE, BE, DB PostgreSQL, dan Object Storage)_
- **Registrar & Domain:** _(isi registrar PANDI, nama domain, dan tabel record DNS CNAME/A)_
