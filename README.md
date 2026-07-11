# Planning Rapor 26/27

Aplikasi **desktop** untuk pengelolaan **rapor sekolah dasar**, berjalan secara lokal di komputer guru/operator sekolah. Dibangun dengan **Electron** + **Express.js** + **SQLite (sql.js / WebAssembly)** — tidak membutuhkan server cloud untuk operasional harian.

> Versi: `1.0.0` · Tahun Ajaran: `2026/2027`

---

## ✨ Fitur Utama

- **Autentikasi multi-peran** — 3 role: `operator`, `kepala sekolah`, `guru`. Login via username+password (bcrypt) atau *magic link* untuk guru.
- **Manajemen data master** — Siswa, Guru (Wali Kelas / Guru Mapel), Mata Pelajaran (KKM + kelompok A/B/C), Ekstrakurikuler. CRUD lengkap dengan import/export **Excel**.
- **Input & pengelolaan nilai** — 3 jenis penilaian: **Harian (PH)**, **PTS**, **PAS**. Multi-entri nilai per pertemuan, sistem remedial dengan backup nilai asli. Bobot default: Harian 50% / PTS 30% / PAS 20% (configurable).
- **Monitoring & analitik** — Progress input per guru, sanitasi data (nilai kosong/tidak valid), dan *warning system* (NA < KKM, PH turun drastis).
- **Cetak & ekspor** — Rekap nilai per kelas, sertifikat dengan *template designer*, ekspor **XLSX**, dan cetak rapor ke **PDF** (jsPDF + html2canvas).
- **Lainnya** — Profil sekolah (logo/nama/alamat/kepala sekolah), tenggat waktu input nilai, *activity log* (audit trail), dan sinkronisasi ke server pusat.

---

## 🧱 Tech Stack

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

## 📦 Dependencies

```json
{
  "bcryptjs": "^2.4",
  "ejs": "^3.1",
  "express": "^4.18",
  "express-session": "^1.17",
  "multer": "^2.2.0",
  "sql.js": "^1.10",
  "xlsx": "^0.18"
}
```

---

## 🚀 Cara Menjalankan

### Opsi 1 — Mode Desktop (Electron)

Gunakan build siap pakai (hasil `electron-builder`):

```bash
Planning Rapor 2627.exe
```

Aplikasi akan otomatis menyalakan server lokal dan membuka jendela aplikasi di `http://localhost:3000`.

### Opsi 2 — Mode Standalone (Node.js, untuk development)

```bash
cd resources/app
npm install
node server.js
# Buka http://localhost:5000
```

---

## 🗂️ Struktur Project

```
resources/app/
├── server.js                 # Entry point server Express
├── package.json
├── electron/
│   └── main.js              # Electron main process (start server + buka window)
├── app/
│   ├── db.js                # Database layer (schema, CRUD, migrasi)
│   ├── middleware.js         # Auth & error handling
│   └── routes/
│       ├── createRouter.js  # Route aggregator
│       ├── auth.js          # Login / Register / Logout
│       ├── data.js          # CRUD data & API utama
│       ├── management.js    # User mgmt, monitoring, sync
│       └── index.js         # Page routes
├── views/                   # Template EJS
│   ├── index.ejs            # Dashboard utama (SPA-like)
│   ├── login.ejs
│   ├── register.ejs
│   ├── landing.ejs
│   └── guru_masuk.ejs
├── public/
│   ├── css/app.css
│   ├── js/
│   │   ├── data.js          # Frontend data layer
│   │   ├── helpers.js       # Utility functions
│   │   ├── ui.js            # UI components
│   │   ├── pages/           # 19 modul halaman
│   │   └── vendor/          # html2canvas, jsPDF, XLSX
│   └── uploads/             # File upload directory
├── instance/
│   └── database.db          # SQLite database (generated)
└── node_modules/
```

> **Catatan:** Folder `win-unpacked` (di luar `resources/app`) adalah *build output* Electron. Binary Electron tidak di-track ke Git (lihat `.gitignore`).

---

## 🗄️ Database

Database berupa **SQLite** (`instance/database.db`) yang dikelola via **sql.js (WebAssembly)**. Semua perubahan langsung di-*persist* ke disk.

### Tabel (12 tabel)

| Kelompok | Tabel |
|----------|-------|
| Original (compat) | `schools`, `users`, `deadlines`, `activity_log` |
| Normalized | `students`, `teachers`, `subjects`, `grades`, `grade_entries`, `grade_entries_backup`, `extracurriculars`, `_migration` |

- **Relasi** menggunakan foreign key dengan `ON DELETE CASCADE`.
- **Migrasi otomatis**: dari struktur lama (JSON blob `schools.app_data`) ke tabel *normalized* berjalan saat aplikasi start (`_migration` sebagai flag). Backward compatibility dijaga via `syncAppDataBlob()`.
- **ID**: UUID 12 karakter.

Penjelasan lengkap skema & ERD tersedia di [`DATABASE_STRUCTURE.md`](DATABASE_STRUCTURE.md) dan [`NORMALISASI_DATABASE.md`](NORMALISASI_DATABASE.md).

### Klasifikasi Guru

| Jenis | Akses |
|-------|-------|
| **Wali Kelas** | Semua mapel (kecuali PAIBP & PJOK), 1 kelas |
| **Guru Mapel** | 1 mapel (by `mapel_id`), semua kelas |

---

## 🔌 API Endpoints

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

## ⚙️ Environment Variables

| Variable | Default | Fungsi |
|----------|---------|--------|
| `PORT` | `5000` | Port server (mode standalone) |
| `SESSION_SECRET` | random | Secret untuk session cookie |
| `CENTRAL_URL` | - | URL server pusat untuk sync |
| `SCHOOL_TOKEN` | - | Token sekolah untuk sync |

---

## 📝 Catatan Teknis

- Database disimpan di `instance/database.db` (SQLite binary).
- Setiap perubahan data langsung di-persist ke disk (`persistDb()`).
- Foreign key dengan `ON DELETE CASCADE` untuk integritas data.
- UUID 12 karakter digunakan sebagai primary key.
- `app_data` blob tetap di-sync untuk backward compatibility.

---

## 📄 Lisensi

Hak cipta © 2026 Planning Rapor. Aplikasi ini dikembangkan untuk keperluan pengelolaan rapor sekolah dasar.
