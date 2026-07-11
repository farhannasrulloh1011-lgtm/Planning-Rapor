# Planning Rapor 26/27 — Ringkasan Proyek

## Overview

Aplikasi desktop untuk pengelolaan rapor sekolah dasar, dibangun dengan **Electron** + **Express.js** + **SQLite (sql.js WebAssembly)**. Aplikasi ini berjalan secara lokal di komputer guru/operator sekolah.

---

## Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Desktop Shell | Electron |
| Server | Express.js (Node.js) |
| Database | SQLite via sql.js (WebAssembly) |
| Templating | EJS |
| Auth | express-session + bcryptjs |
| File Upload | Multer |
| Export | xlsx (Excel), html2canvas, jsPDF |
| CSS | Custom (Inter font + Boxicons) |

---

## Folder Structure

```
win-unpacked/
├── Planning Rapor 2627.exe    # Electron executable
├── resources/
│   ├── elevate.exe
│   └── app/
│       ├── server.js           # Entry point server Express
│       ├── package.json
│       ├── electron/
│       │   └── main.js         # Electron main process
│       ├── app/
│       │   ├── db.js           # Database layer (778 baris)
│       │   ├── middleware.js    # Auth & error handling
│       │   └── routes/
│       │       ├── createRouter.js  # Route aggregator
│       │       ├── auth.js          # Login/Register/Logout
│       │       ├── data.js          # CRUD data & API utama
│       │       ├── management.js    # User mgmt, monitoring, sync
│       │       └── index.js         # Page routes
│       ├── views/              # Template EJS
│       │   ├── index.ejs       # Dashboard utama (SPA-like)
│       │   ├── login.ejs
│       │   ├── register.ejs
│       │   ├── landing.ejs
│       │   └── guru_masuk.ejs
│       ├── public/
│       │   ├── css/app.css
│       │   ├── js/
│       │   │   ├── data.js     # Frontend data layer
│       │   │   ├── helpers.js  # Utility functions
│       │   │   ├── ui.js       # UI components
│       │   │   ├── pages/      # 19 modul halaman
│       │   │   │   ├── beranda.js
│       │   │   │   ├── siswa.js
│       │   │   │   ├── guru.js
│       │   │   │   ├── mapel.js
│       │   │   │   ├── nilai.js
│       │   │   │   ├── rekap.js
│       │   │   │   ├── monitoring.js
│       │   │   │   ├── sertifikat.js
│       │   │   │   ├── certificate-designer.js
│       │   │   │   ├── pengguna.js
│       │   │   │   ├── profile.js
│       │   │   │   ├── deadlines.js
│       │   │   │   ├── activity.js
│       │   │   │   ├── sync.js
│       │   │   │   ├── apresiasi.js
│       │   │   │   ├── guru-dashboard.js
│       │   │   │   ├── guru-mapel.js
│       │   │   │   ├── guru-nilai.js
│       │   │   │   └── update-app.js
│       │   │   └── vendor/     # html2canvas, jsPDF, XLSX
│       │   └── uploads/        # File upload directory
│       ├── instance/
│       │   └── database.db     # SQLite database
│       └── node_modules/
├── locales/                    # 55 locale files (Electron)
├── chrome_100_percent.pak
├── chrome_200_percent.pak
├── d3dcompiler_47.dll
├── ffmpeg.dll
├── icudtl.dat
├── libEGL.dll
├── libGLESv2.dll
├── resources.pak
├── snapshot_blob.bin
├── v8_context_snapshot.bin
├── vk_swiftshader.dll
├── vulkan-1.dll
└── vk_swiftshader_icd.json
```

---

## Database Schema (12 Tabel)

### Tabel Original
| Tabel | Fungsi |
|-------|--------|
| `schools` | Data sekolah + `app_data` JSON blob (backward compat) |
| `users` | Akun login (operator, kepsek, guru) |
| `deadlines` | Tenggat waktu input nilai |
| `activity_log` | Audit trail aktivitas user |

### Tabel Normalized
| Tabel | Fungsi |
|-------|--------|
| `students` | Data siswa (nama, NIS, NISN, kelas, jk, dll) |
| `teachers` | Data guru (nama, NIP, kelas, jenis: wali_kelas/guru_mapel) |
| `subjects` | Mata pelajaran (nama, KKM, kelompok A/B/C) |
| `grades` | Header nilai per siswa+mapel+jenis (harian/pts/pas) |
| `grade_entries` | Entri nilai per pertemuan/index |
| `grade_entries_backup` | Backup nilai asli (untuk remedial) |
| `extracurriculars` | Kegiatan ekstrakurikuler |
| `_migration` | Flag status migrasi JSON → normalized |

---

## Fitur Utama

### 1. Autentikasi & Autorisasi
- **3 Role:** Operator, Kepala Sekolah, Guru
- Login dengan username + password (bcrypt)
- Guru bisa login via magic link (`/guru-masuk/:key`)
- Session-based auth (express-session)

### 2. Manajemen Data
- **Siswa:** CRUD lengkap dengan import/export Excel
- **Guru:** CRUD dengan klasifikasi (Wali Kelas / Guru Mapel)
- **Mata Pelajaran:** CRUD dengan KKM dan kelompok (A/B/C)
- **Ekstrakurikuler:** CRUD nilai/predikat

### 3. Input & Pengelolaan Nilai
- 3 jenis penilaian: **Harian (PH)**, **PTS**, **PAS**
- Multi-entri nilai per pertemuan
- Sistem remedial dengan backup nilai asli
- Bobot nilai: Harian 50%, PTS 30%, PAS 20% (configurable)

### 4. Monitoring & Analitik
- **Progress Guru:** Persentase input nilai per guru
- **Sanitasi Data:** Deteksi nilai kosong & tidak valid
- **Warning System:** Siswa dengan NA < KKM & PH turun drastis

### 5. Cetak & Export
- **Rekap Nilai** per kelas
- **Sertifikat** dengan template designer
- Export ke **Excel** (XLSX)
- Cetak rapor via **PDF** (jsPDF + html2canvas)

### 6. Lainnya
- **Profil Sekolah:** Logo, nama, alamat, kepala sekolah
- **Tenggat Waktu:** Batas waktu input nilai per mapel/kelas
- **Activity Log:** Audit trail semua aktivitas
- **Sync ke Server Pusat:** Kirim data ke central server
- **Guru Dashboard:** View terpisah untuk guru

---

## API Endpoints

### Auth
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| POST | `/api/login` | Login operator/kepsek |
| POST | `/api/login/guru` | Login guru |
| POST | `/api/guru-login-by-key` | Login via magic link |
| POST | `/api/register` | Registrasi sekolah baru |
| POST | `/api/logout` | Logout |
| GET | `/api/me` | Info user login |

### Data
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| GET | `/api/data` | Ambil semua data sekolah |
| POST | `/api/save` | Simpan data (upsert) |
| POST | `/api/save-profile` | Update profil sekolah |
| POST | `/api/upload-foto` | Upload foto operator |
| POST | `/api/upload-image` | Upload gambar |

### Management
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| GET | `/api/users` | Daftar user |
| POST | `/api/users/create` | Buat user baru |
| POST | `/api/users/update` | Update user |
| POST | `/api/users/delete` | Nonaktifkan user |
| POST | `/api/generate-guru-link` | Generate magic link guru |
| POST | `/api/sync-guru-accounts` | Sinkronisasi akun guru |
| GET | `/api/guru-login-list` | Daftar guru untuk login |

### Monitoring
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| GET | `/api/monitoring/progress` | Progress input guru |
| GET | `/api/monitoring/sanitization` | Deteksi data bermasalah |
| GET | `/api/monitoring/warning-system` | Siswa kritis (NA < KKM) |

### Lainnya
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| GET | `/api/deadlines` | Daftar tenggat |
| POST | `/api/deadlines` | Tambah tenggat |
| POST | `/api/deadlines/delete` | Hapus tenggat |
| GET | `/api/activity` | Activity log |
| POST | `/api/sync` | Sync ke server pusat |

---

## Database Migration

Aplikasi mendukung migrasi otomatis dari struktur lama (JSON blob di `schools.app_data`) ke struktur normalized:

- **Lama:** Semua data (siswa, guru, mapel, nilai) disimpan sebagai JSON di 1 kolom
- **Baru:** Tiap entitas punya tabel terpisah dengan foreign key & index
- Migrasi berjalan otomatis saat aplikasi dimulai (`_migration` table sebagai flag)
- Backward compatibility terjaga via `syncAppDataBlob()`

---

## Cara Menjalankan

### Standalone (Node.js)
```bash
cd resources/app
npm install
node server.js
# Buka http://localhost:5000
```

### Electron Desktop
```bash
# Jalankan langsung
Planning Rapor 2627.exe
```

---

## Environment Variables

| Variable | Default | Fungsi |
|----------|---------|--------|
| `PORT` | `5000` | Port server |
| `SESSION_SECRET` | random | Secret untuk session |
| `CENTRAL_URL` | - | URL server pusat untuk sync |
| `SCHOOL_TOKEN` | - | Token sekolah untuk sync |

---

## Catatan Teknis

- Database disimpan di `instance/database.db` (SQLite binary)
- Setiap perubahan data langsung di-persist ke disk (`persistDb()`)
- Foreign key dengan `ON DELETE CASCADE` untuk integritas data
- WAL mode diaktifkan untuk performa SQLite
- UUID 12 karakter digunakan sebagai primary key
- Guru Mapel: input nilai untuk 1 mapel, semua kelas
- Wali Kelas: input nilai untuk semua mapel (kecuali PAIBP & PJOK), 1 kelas
