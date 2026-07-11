# Normalisasi Database — Planning Rapor 26/27

## Ringkasan

Migrasi database dari **JSON blob tunggal** (`app_data TEXT`) ke **tabel normalized** dengan dual-write pattern untuk backward compatibility.

---

## Struktur Database

### Tabel Original (tidak diubah)
| Tabel | Keterangan |
|-------|------------|
| `schools` | Info sekolah + `app_data` blob (compat) |
| `users` | User accounts (operator, kepsek, guru) |
| `deadlines` | Tenggat input nilai |
| `activity_log` | Log aktivitas user |

### Tabel Normalized (baru)
| Tabel | Kolom Utama | Keterangan |
|-------|-------------|------------|
| `students` | id, school_id, nama, nis, nisn, kelas, jk, tempat_lahir, tgl_lahir, agama, alamat, ayah, ibu | Data siswa |
| `teachers` | id, school_id, nama, nip, kelas, jumlah_siswa, wali_kelas, **jenis**, **mapel_id** | Data guru + klasifikasi |
| `subjects` | id, school_id, nama, kkm, kelompok, guru_id | Mata pelajaran |
| `grades` | id, school_id, siswa_id, mapel_id, jenis, guru_id | Header nilai (unique per siswa+mapel+jenis) |
| `grade_entries` | id, school_id, grade_id, idx, nilai | Entri nilai per index |
| `grade_entries_backup` | id, school_id, grade_id, idx, nilai | Backup/remedial |
| `extracurriculars` | id, school_id, nama, nilai | Ekstrakurikuler |
| `_migration` | key, value, migrated_at | Flag status migrasi |

### Index
```
idx_students_school, idx_students_kelas
idx_teachers_school
idx_subjects_school, idx_subjects_guru
idx_grades_school, idx_grades_siswa, idx_grades_mapel, idx_grades_guru
idx_grade_entries_grade, idx_grade_entries_bak_grade
idx_extracurriculars_school
idx_users_school, idx_users_username
idx_deadlines_school, idx_activity_school, idx_activity_user
```

---

## Klasifikasi Guru

### Wali Kelas (`jenis = 'wali_kelas'`)
- Mengampu **semua mapel** KECUALI PAIBP (m1) & PJOK (m8)
- Hanya untuk **1 kelas** (atau beberapa kelas via comma-separated)
- Diidentifikasi via `teachers.kelas`

### Guru Mapel (`jenis = 'guru_mapel'`)
- Mengampu **1 mapel** saja
- Mengajar di **semua kelas**
- Diidentifikasi via `teachers.mapel_id`

### Mapping
```
teachers.jenis     → 'wali_kelas' | 'guru_mapel'
teachers.mapel_id  → subjects.id (untuk guru mapel)
subjects.guru_id   → teachers.id (sinkron)
```

---

## Migrasi

### Alur Migrasi
```
1. Server start → initDatabase()
2. createOriginalTables() + createNormalizedTables()
3. migrateSchema() — tambah kolom baru jika belum ada
4. migrateToNormalized() — cek flag _migration
   ├── Jika sudah normalized → skip
   └── Jika belum:
       ├── Baca app_data JSON dari schools
       ├── Insert ke tabel normalized
       ├── Tandai _migration('normalized', 'true')
       └── persistDb()
5. persistDb() — save ke file
```

### Dual-Write Pattern
```
Write:
  POST /api/data
  ├── Save ke tabel normalized (CRUD)
  └── syncAppDataBlob() → Update app_data JSON

Read:
  GET /api/data
  └── getSchoolData() → rebuildAppData() dari tabel normalized
```

---

## Monitoring

### Progress Guru (`GET /api/monitoring/progress`)
| Jenis | myMapels | mySiswa |
|-------|----------|---------|
| Wali Kelas | Semua mapel (kecuali m1, m8) | Siswa di kelasnya |
| Guru Mapel | 1 mapel (by mapel_id) | Semua siswa |

### Sanitasi (`GET /api/monitoring/sanitization`)
- Cek nilai kosong (>100 atau <0)
- Logika filter sama dengan progress

### Warning System (`GET /api/monitoring/warning-system`)
- Cek NA < KKM
- Cek PH turun drastis (>20 poin)
- Identifikasi responsible guru via `guruMap` + `mapelGuruMap`

---

## API Endpoints

### Data
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/api/data` | Ambil semua data sekolah (filtered untuk guru) |
| POST | `/api/save` | Simpan data (operator: semua, guru: nilai+mapel+profil) |
| POST | `/api/save-profile` | Update profil sekolah |
| POST | `/api/upload-foto` | Upload foto operator |
| POST | `/api/sync-guru-accounts` | Sinkronisasi akun guru |
| GET | `/api/guru/mapel-access` | Akses mapel guru login |
| GET | `/api/guru-login-list` | Daftar login guru |

### Management
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/api/users` | Daftar user |
| POST | `/api/users/create` | Buat user |
| POST | `/api/users/update` | Update user |
| POST | `/api/users/delete` | Hapus user (soft delete) |
| POST | `/api/generate-guru-link` | Generate magic link guru |
| GET | `/api/deadlines` | Daftar tenggat |
| POST | `/api/deadlines` | Tambah tenggat |
| POST | `/api/deadlines/delete` | Hapus tenggat |
| GET | `/api/activity` | Log aktivitas |
| GET | `/api/monitoring/progress` | Progress guru |
| GET | `/api/monitoring/sanitization` | Cek sanitasi |
| GET | `/api/monitoring/warning-system` | Sistem peringatan |
| POST | `/api/sync` | Sync ke server pusat |

---

## Frontend

### Halaman yang Diubah
| File | Perubahan |
|------|-----------|
| `beranda.js` | Jabatan guru berdasarkan jenis, filter siswa |
| `guru.js` | Dropdown jenis, conditional fields, badge tabel |
| `guru-mapel.js` | Filter mapel/progress sesuai jenis |
| `guru-nilai.js` | Dropdown mapel + kelas filter sesuai jenis |
| `monitoring.js` | Monitoring dashboard (tidak diubah, baca dari API) |

### Fungsi Helper Frontend
```javascript
// Identifikasi guru login
var guruId = USERNAME.replace('guru_', '');
var currentGuru = data.guru.find(g => g.id === guruId);

// Cek jenis
if (currentGuru.jenis === 'guru_mapel') {
  // Guru Mapel: 1 mapel, semua kelas
} else {
  // Wali Kelas: semua mapel (kecuali m1,m8), filter kelas
}
```

---

## File yang Diubah

| File | Baris | Status |
|------|-------|--------|
| `app/db.js` | 778 | ✅ Schema + CRUD + Migrasi + Rebuild |
| `app/routes/data.js` | 353 | ✅ Read/Write normalized + Guru filter |
| `app/routes/management.js` | 406 | ✅ Monitoring + User CRUD |
| `app/routes/index.js` | 49 | ✅ Pakai getSchoolData() |
| `app/routes/auth.js` | - | Tidak diubah |
| `app/middleware.js` | - | Tidak diubah |
| `public/js/pages/beranda.js` | 146 | ✅ Jabatan + filter siswa |
| `public/js/pages/guru.js` | 120 | ✅ Form jenis + badge |
| `public/js/pages/guru-mapel.js` | 142 | ✅ Filter by jenis |
| `public/js/pages/guru-nilai.js` | 299 | ✅ Filter mapel/kelas |
| `public/js/pages/monitoring.js` | - | Tidak diubah |

---

## Cara Pakai

### 1. Setup Guru
```
Operator → Data Guru → Tambah
├── Pilih Jenis: "Wali Kelas" → Isi Kelas
└── Pilih Jenis: "Guru Mapel" → Pilih Mapel
```

### 2. Login Guru
```
Username: guru_[id_guru]
Password: (belum di-set, perlu sync akun)
```

### 3. Input Nilai
```
Guru Mapel: Lihat semua siswa → Input untuk 1 mapel di semua kelas
Wali Kelas: Lihat siswa di kelasnya → Input untuk semua mapel (kecuali PAIBP/PJOK)
```

### 4. Monitoring (Operator/Kepsek)
```
Beranda → Monitoring Progress Guru
├── Progress PH/PTS/PAS per guru
├── Sanitasi: Nilai kosong/tidak valid
└── Warning: NA < KKM, PH turun drastis
```

---

## Catatan Teknis

- **SQLite via sql.js** (WebAssembly, bukan native)
- **`crypto.randomUUID()`** hanya tersedia di Node.js 19+
- **`app_data` blob tetap di-sync** untuk backward compatibility
- **No foreign key constraint** antara grades → students/subjects (manual delete cascade)
- **ID format**: 12 karakter random (`crypto.randomUUID().slice(0, 12)`)

---

*Dokumentasi terakhir diperbarui: Juni 2026*
