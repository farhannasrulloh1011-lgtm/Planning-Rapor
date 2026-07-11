# Struktur Database — Planning Rapor 26/27

## Lokasi Database

```
resources/app/instance/database.db
```

- **Format:** SQLite (via sql.js WebAssembly)
- **File:** Binary `.db`
- **Dikelola oleh:** `app/db.js`

---

## Entity Relationship Diagram

```
┌──────────────────┐
│     schools      │
│──────────────────│
│ id (PK)          │◄──────────────────────────────────────────────────────┐
│ name             │                                                      │
│ address          │                                                      │
│ kepala_sekolah   │                                                      │
│ login_key        │                                                      │
│ app_data         │──→ [JSON: sekolah settings, tahun, ambilKelas]      │
│ created_at       │                                                      │
│ updated_at       │                                                      │
└────────┬─────────┘                                                      │
         │                                                                │
         │ 1:N                                                            │
         ├───────────────────────────────────────────┐                    │
         │                                           │                    │
         ▼                                           ▼                    │
┌──────────────────┐                      ┌──────────────────┐            │
│     users        │                      │    students      │            │
│──────────────────│                      │──────────────────│            │
│ id (PK)          │                      │ id (PK)          │            │
│ school_id (FK) ──┼──▶ schools(id)      │ school_id (FK) ──┼──▶ schools(id)
│ username (UNIQUE) │                      │ nama             │            │
│ password_hash    │                      │ nis              │            │
│ display_name     │                      │ nisn             │            │
│ role             │                      │ kelas            │            │
│ guru_access      │                      │ jk               │            │
│ last_login       │                      │ tempat_lahir     │            │
│ last_activity    │                      │ tgl_lahir        │            │
│ is_active        │                      │ agama            │            │
│ created_at       │                      │ alamat           │            │
└────────┬─────────┘                      │ ayah             │            │
         │                                │ ibu              │            │
         │ 1:N                            │ created_at       │            │
         ▼                                │ updated_at       │            │
┌──────────────────┐                      └──────────────────┘            │
│  activity_log    │                                                      │
│──────────────────│                      ┌──────────────────┐            │
│ id (PK)          │                      │    teachers      │            │
│ school_id (FK) ──┼──▶ schools(id)      │──────────────────│            │
│ user_id (FK) ────┼──▶ users(id)        │ id (PK)          │            │
│ action           │                      │ school_id (FK) ──┼──▶ schools(id)
│ detail           │                      │ nama             │            │
│ created_at       │                      │ nip              │            │
└──────────────────┘                      │ kelas            │            │
                                          │ jumlah_siswa     │            │
┌──────────────────┐                      │ wali_kelas       │            │
│    deadlines     │                      │ created_at       │            │
│──────────────────│                      │ updated_at       │            │
│ id (PK)          │                      └──────────────────┘            │
│ school_id (FK) ──┼──▶ schools(id)                                      │
│ semester         │                      ┌──────────────────┐            │
│ tahun_ajaran     │                      │    subjects      │            │
│ jenis            │                      │──────────────────│            │
│ mapel_id         │                      │ id (PK)          │            │
│ kelas            │                      │ school_id (FK) ──┼──▶ schools(id)
│ tenggat          │                      │ nama             │            │
│ created_by       │                      │ kkm              │            │
│ created_at       │                      │ kelompok         │            │
└──────────────────┘                      │ guru_id ─────────┼──▶ teachers(id)
                                          │ created_at       │            │
                                          │ updated_at       │            │
                                          └────────┬─────────┘            │
                                                   │                     │
                                                   │ 1:N                 │
                                                   ▼                     │
                                          ┌──────────────────┐            │
                                          │     grades       │            │
                                          │──────────────────│            │
                                          │ id (PK)          │            │
                                          │ school_id (FK) ──┼──▶ schools(id)
                                          │ siswa_id ────────┼──▶ students(id)
                                          │ mapel_id ────────┼──▶ subjects(id)
                                          │ jenis            │            │
                                          │ guru_id ─────────┼──▶ teachers(id)
                                          │ created_at       │            │
                                          │ updated_at       │            │
                                          │ UNIQUE(school_id,│            │
                                          │   siswa_id,      │            │
                                          │   mapel_id, jenis)│           │
                                          └────────┬─────────┘            │
                                                   │                     │
                                     ┌─────────────┴──────────────┐      │
                                     │                            │      │
                                     ▼                            ▼      │
                          ┌──────────────────┐      ┌──────────────────┐ │
                          │  grade_entries   │      │grade_entries_bak  │ │
                          │──────────────────│      │──────────────────│ │
                          │ id (PK)          │      │ id (PK)          │ │
                          │ school_id (FK)   │      │ school_id (FK)   │ │
                          │ grade_id (FK) ───┼──▶   │ grade_id (FK) ───┼─┘
                          │ idx              │      │ idx              │
                          │ nilai            │      │ nilai            │
                          │ created_at       │      │ created_at       │
                          └──────────────────┘      └──────────────────┘

                                          ┌──────────────────┐
                                          │extracurriculars  │
                                          │──────────────────│
                                          │ id (PK)          │
                                          │ school_id (FK) ──┼──▶ schools(id)
                                          │ nama             │
                                          │ nilai            │
                                          │ created_at       │
                                          │ updated_at       │
                                          └──────────────────┘
```

---

## Tabel

### 1. `schools` (Master Sekolah)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `name` | TEXT | NOT NULL | Nama sekolah |
| `address` | TEXT | | Alamat |
| `kepala_sekolah` | TEXT | | Nama kepala sekolah |
| `login_key` | TEXT | | Magic link guru |
| `app_data` | TEXT | DEFAULT '{}' | JSON: settings, tahun, ambilKelas |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

---

### 2. `users` (Login User)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** | |
| `username` | TEXT | NOT NULL, UNIQUE | Login username |
| `password_hash` | TEXT | | bcrypt hash |
| `display_name` | TEXT | | Nama tampilan |
| `role` | TEXT | DEFAULT 'operator' | `operator` / `kepsek` / `guru` |
| `guru_access` | TEXT | DEFAULT '{}' | JSON: `{ mapel_ids: [], kelas: [] }` |
| `last_login` | TEXT | | Timestamp login terakhir |
| `last_activity` | TEXT | | Timestamp aktivitas terakhir |
| `is_active` | INTEGER | DEFAULT 1 | 1=Aktif, 0=Nonaktif |
| `created_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_users_school`, `idx_users_username`

---

### 3. `students` (Data Siswa)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `nama` | TEXT | NOT NULL | Nama siswa |
| `nis` | TEXT | | Nomor Induk Siswa |
| `nisn` | TEXT | | Nomor Induk Siswa Nasional |
| `kelas` | TEXT | | Kelas (1-6) |
| `jk` | TEXT | | Jenis Kelamin (L/P) |
| `tempat_lahir` | TEXT | | Tempat Lahir |
| `tgl_lahir` | TEXT | | Tanggal Lahir |
| `agama` | TEXT | | Agama |
| `alamat` | TEXT | | Alamat |
| `ayah` | TEXT | | Nama Ayah |
| `ibu` | TEXT | | Nama Ibu |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_students_school`, `idx_students_kelas`

---

### 4. `teachers` (Data Guru)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `nama` | TEXT | NOT NULL | Nama guru |
| `nip` | TEXT | | NIP/NUPTK |
| `kelas` | TEXT | | Kelas yang diampu (comma separated) |
| `jumlah_siswa` | INTEGER | DEFAULT 0 | Jumlah siswa |
| `wali_kelas` | INTEGER | DEFAULT 0 | 1=Wali Kelas, 0=Bukan |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_teachers_school`

---

### 5. `subjects` (Mata Pelajaran)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `nama` | TEXT | NOT NULL | Nama mata pelajaran |
| `kkm` | INTEGER | DEFAULT 70 | KKM mata pelajaran |
| `kelompok` | TEXT | DEFAULT 'A' | A=Muatan Nasional, B=Lokal, C=Peminatan |
| `guru_id` | TEXT | | **FK → teachers(id)** (guru pengampu) |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_subjects_school`, `idx_subjects_guru`

---

### 6. `grades` (Rekap Nilai per Siswa/Mapel/Jenis)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `siswa_id` | TEXT | NOT NULL, **FK → students(id)** | Siswa terkait |
| `mapel_id` | TEXT | NOT NULL, **FK → subjects(id)** | Mapel terkait |
| `jenis` | TEXT | NOT NULL | `harian` / `pts` / `pas` |
| `guru_id` | TEXT | | **FK → teachers(id)** (guru penginput) |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

**UNIQUE:** `(school_id, siswa_id, mapel_id, jenis)`

**Index:** `idx_grades_school`, `idx_grades_siswa`, `idx_grades_mapel`, `idx_grades_guru`

---

### 7. `grade_entries` (Nilai per Pertemuan/Entri)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `grade_id` | TEXT | NOT NULL, **FK → grades(id)** | Grade parent |
| `idx` | INTEGER | NOT NULL, DEFAULT 0 | Urutan entri (0, 1, 2, ...) |
| `nilai` | REAL | | Nilai angka |
| `created_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_grade_entries_grade`

---

### 8. `grade_entries_backup` (Backup Nilai Asli / Remedial)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `grade_id` | TEXT | NOT NULL, **FK → grades(id)** | Grade parent |
| `idx` | INTEGER | NOT NULL, DEFAULT 0 | Urutan entri |
| `nilai` | REAL | | Nilai asli sebelum remedial |
| `created_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_grade_entries_bak_grade`

---

### 9. `extracurriculars` (Ekstrakurikuler)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** ON DELETE CASCADE | |
| `nama` | TEXT | NOT NULL | Nama kegiatan |
| `nilai` | TEXT | | Nilai/predikat |
| `created_at` | TIMESTAMP | DEFAULT NOW | |
| `updated_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_extracurriculars_school`

---

### 10. `deadlines` (Tenggat Waktu)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** | |
| `semester` | TEXT | | '1' atau '2' |
| `tahun_ajaran` | TEXT | | '26/27' |
| `jenis` | TEXT | NOT NULL | `PH` / `PTS` / `PAS` |
| `mapel_id` | TEXT | | ID mapel (kosong = semua) |
| `kelas` | TEXT | | Kelas (kosong = semua) |
| `tenggat` | TEXT | NOT NULL | Tanggal tenggat |
| `created_by` | TEXT | | user ID pembuat |
| `created_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_deadlines_school`

---

### 11. `activity_log` (Audit Trail)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `id` | TEXT | **PRIMARY KEY** | UUID 12 char |
| `school_id` | TEXT | NOT NULL, **FK → schools(id)** | |
| `user_id` | TEXT | NOT NULL, **FK → users(id)** | |
| `action` | TEXT | NOT NULL | Jenis aksi |
| `detail` | TEXT | DEFAULT '{}' | JSON detail |
| `created_at` | TIMESTAMP | DEFAULT NOW | |

**Index:** `idx_activity_school`, `idx_activity_user`

---

### 12. `_migration` (Status Migrasi)

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|------------|------------|
| `key` | TEXT | **PRIMARY KEY** | Nama migrasi |
| `value` | TEXT | | Status |
| `migrated_at` | TIMESTAMP | DEFAULT NOW | Waktu migrasi |

---

## Ringkasan Relasi

| Relasi | Tipe | Foreign Key |
|--------|------|-------------|
| `schools` → `users` | 1:N | `users.school_id` |
| `schools` → `students` | 1:N | `students.school_id` |
| `schools` → `teachers` | 1:N | `teachers.school_id` |
| `schools` → `subjects` | 1:N | `subjects.school_id` |
| `schools` → `grades` | 1:N | `grades.school_id` |
| `schools` → `grade_entries` | 1:N | `grade_entries.school_id` |
| `schools` → `grade_entries_backup` | 1:N | `grade_entries_backup.school_id` |
| `schools` → `extracurriculars` | 1:N | `extracurriculars.school_id` |
| `schools` → `deadlines` | 1:N | `deadlines.school_id` |
| `schools` → `activity_log` | 1:N | `activity_log.school_id` |
| `users` → `activity_log` | 1:N | `activity_log.user_id` |
| `students` → `grades` | 1:N | `grades.siswa_id` |
| `teachers` → `grades` | 1:N | `grades.guru_id` |
| `teachers` → `subjects` | 1:N | `subjects.guru_id` |
| `subjects` → `grades` | 1:N | `grades.mapel_id` |
| `grades` → `grade_entries` | 1:N | `grade_entries.grade_id` |
| `grades` → `grade_entries_backup` | 1:N | `grade_entries_backup.grade_id` |

---

## Normalisasi: Sebelum vs Sesudah

### Sebelum (Denormalized)
```
schools.app_data = {
  "siswa": [...],     ← JSON array di dalam 1 kolom
  "guru": [...],      ← JSON array di dalam 1 kolom
  "mapel": [...],     ← JSON array di dalam 1 kolom
  "nilai": {...},     ← JSON nested object
  "ekstrakurikuler": [...]
}
```

### Sesudah (Normalized)
```
students     ← Tabel terpisah, bisa di-query langsung
teachers     ← Tabel terpisah, bisa di-query langsung
subjects     ← Tabel terpisah, bisa di-query langsung
grades       ← Tabel terpisah dengan relasi FK
grade_entries ← Tabel child dari grades
grade_entries_backup ← Backup nilai asli (remedial)
extracurriculars ← Tabel terpisah
```

### Keuntungan Normalisasi
1. Query lebih cepat (tidak perlu parse JSON)
2. Relasi antar data jelas (FK constraint)
3. Index bisa digunakan untuk pencarian
4. Data integrity terjaga (CASCADE delete)
5. Skalabel untuk fitur baru (reporting, analytics)
6. Partial update tanpa rewrite seluruh JSON

---

## Data Flow

```
Frontend (data.js)
    │
    ├─ GET /api/data
    │   └─ getSchoolData(schoolId)
    │       ├─ getStudents()     → students table
    │       ├─ getTeachers()     → teachers table
    │       ├─ getSubjects()     → subjects table
    │       ├─ getGradesBySchool() + getGradeEntries() → grades + grade_entries
    │       └─ getExtracurriculars() → extracurriculars table
    │
    └─ POST /api/save
        ├─ saveSiswaToTables()     → upsert students table
        ├─ saveGuruToTables()      → upsert teachers table
        ├─ saveMapelToTables()     → upsert subjects table
        ├─ saveNilaiToTables()     → upsert grades + grade_entries
        ├─ saveEkskulToTables()    → upsert extracurriculars
        └─ syncAppDataBlob()       → sync JSON blob (backward compat)
```
