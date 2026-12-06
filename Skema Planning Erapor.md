# Skema Planning Erapor

> Dokumen **satu halaman** berisi *seluruh informasi* proyek **Planning Rapor 26/27** sebagaimana kondisinya saat ini (termasuk migrasi React + Tailwind yang sedang berjalan). Disusun dari pembacaan kode + verifikasi nyata (`npm install`, `npm run build`, `node --check`, smoke test server + DB, `git`). Hal yang belum diverifikasi ditandai jujur.

- **Nama proyek:** Planning Rapor 26/27 ("Planning Rapor 2627")
- **Versi:** `1.0.0`
- **Tahun ajaran:** `2026/2027` (`tahun` = `26/27`)
- **Tujuan:** aplikasi **desktop lokal** untuk pengelolaan **rapor sekolah dasar** (guru/operator/kepala sekolah), **tanpa server cloud** untuk operasional harian.
- **Repo:** `https://github.com/farhannasrulloh1011-lgtm/Planning-Rapor.git`, branch default `main`. **Branch kerja sekarang:** `migrate-react-tailwind`.
- **Platform:** Node.js **v26.13.1** + npm **11.20.0** (di lingkungan ini). Linux.
- **Tanggal dokumen:** 2026-12-03.

---

## 1. Ringkasan kondisi

Aplikasi **fungsional v1.0.0**: backend + frontend vanilla berjalan, skema DB lengkap + migrasi otomatis, dokumentasi lengkap. Sedang dilakukan **migrasi frontend ke React + Tailwind** secara **bertahap & paralel**:

- App **lama** (vanilla JS + EJS + CSS custom) **tetap di `/`**, tidak dihapus.
- App **baru React + Tailwind** dibangun di `resources/app/client/`, disajikan backend di **`/react`** (+ `/react/*` SPA fallback, auth-gated).
- **Backend Express + SQLite tidak di-rewrite**; hanya ditambah serving + perbaikan kecil (lihat §8).
- **13 dari 19 halaman** React sudah dikonversi + diverifikasi build + smoke API. **Cut-over `/`→React belum.**

### Klasifikasi kematangan
| Area | Status |
|---|---|
| Backend API/DB | **Stabil**, smoke-tested |
| App vanilla lama | **Berfungsi**, tidak disentuh destruktif |
| React + Tailwind | **Fase awal** (fondasi + 4 halaman); paralel |
| Test otomatis | **Belum ada** |
| CI/CD | **Belum ada** `.github/workflows` |
| Build Electron packaging | **Belum lengkap** di repo (lihat §9) |
| Visual parity React | **Belum diverifikasi** (no screenshot/test) |

---

## 2. Tech Stack

| Layer | Teknologi | Catatan |
|---|---|---|
| Desktop shell | **Electron** | `main` = `electron/main.js`; memulai server lokal + buka window; port README 3000 vs kode standalone **5000** (lihat §9) |
| Server | **Express.js** (Node.js) | `server.js`, `express.json({limit:'10mb'})`, `0.0.0.0` |
| Database | **SQLite** via **sql.js** (WebAssembly) | `instance/database.db`; persist manual `persistDb()`; migrasi otomatis |
| Templating (lama) | **EJS** | `views/` (5 halaman) |
| Auth | **express-session** + **bcryptjs** | cookie httpOnly, sameSite=lax, 24h; `SESSION_SECRET`/random |
| Upload | **multer** | `public/uploads/` |
| Export/print | **xlsx**, **jsPDF**, **html2canvas** | vendor lokal di `public/js/vendor` + `node_modules/xlsx` disajikan `/public/js/XLSX` |
| CSS (lama) | **custom `app.css`** (~909 baris) | tanpa framework/build |
| **Frontend baru** | **React 19 + Tailwind v4 + Vite 6** | `client/`, `@vitejs/plugin-react`, `@tailwindcss/vite`, base `/react/`, output `client/dist` |
| Fonts/icons | **Inter**, **Boxicons** | ⚠️ sekarang via **CDN** (Google Fonts + unpkg); belum di-vendor offline |

### Dependencies (`resources/app/package.json`, runtime)
`bcryptjs ^2.4`, `ejs ^3.1`, `express ^4.18`, `express-session ^1.17`, `multer ^2.2.0`, `sql.js ^1.10`, `xlsx ^0.18`. **Tidak ada `scripts`, tidak ada devDependency, `electron`/`electron-builder` tidak di-list.** `version 1.0.0`.

### Dependencies (`resources/app/client/package.json`)
React `^19`, `react-dom ^19`; dev: `vite ^6`, `@vitejs/plugin-react ^4.3.4`, `tailwindcss ^4`, `@tailwindcss/vite ^4`. `type: module`. Scripts `dev`/`build`/`preview`. (110 paket app + 78 paket client ter-install; `node_modules` & `dist` di-gitignore.)

---

## 3. Arsitektur & Alur Data

```
Electron (main.js) ──start server lokal──▶ Express (server.js)
                                            │
   Browser/Window ──▶ GET /        (app vanilla EJS + public/js, session)
                  ──▶ GET /react   (app React+Tailwind, built client/dist, session, auth-gated)
                  ──▶ /api/*       (REST JSON, loginRequired untuk data)
                                            │
                                            ▼
                                sql.js Database (memory) ──persistDb()──▶ instance/database.db
```

- **Frontend ↔ backend hanya lewat `/api/*`.** Tidak ada shared module; contract API = sumber kebenaran.
- **App vanilla**: `views/index.ejs` SPA shell + global `<script>` + `navigate()` + `innerHTML` + `onclick` inline; `APP_DATA` disuntik server; `data.js` lapisan API + `localStorage`; `applyRoleVisibility()`.
- **App React**: `App.jsx` `AppContext`, `fetch('/api/me')` + `fetch('/api/data')`, `navigate` **in-memory** (bukan react-router), `save()`→`POST /api/save`, komponen `Layout`/`Modal`, role-visibility conditional. **Tidak ada localStorage mirror** di versi React.
- **Persistensi**: setiap perubahan DB `persistDb()` menulis ulang `instance/database.db`. FK `ON DELETE CASCADE`. ID **UUID 12 karakter** (`genId`/`crypto.randomUUID().slice(0,12)`). (Catatan: `createTeacher` sekarang **menghormati `data.id`** kalau diberikan, kalau tidak generate.)
- **Backward compat**: kolom `schools.app_data` JSON **tetap di-sync** (`syncAppDataBlob()`); tabel normalized adalah sumber untuk `getSchoolData`.

---

## 4. Struktur Proyek

Root `/home/nycto_code/Documents/Project/Planning-Rapor`:
```
.gitignore
README.md
SUMMARY.md
Skema Planning Erapor.md          # dokumen ini
resources/app/                    # aplikasi sebenarnya
  server.js                       # entry Express + startServer() + serving /react
  package.json, package-lock.json
  electron/main.js                # Electron main (dokumen, belum di-rebuild dgn client/dist)
  app/
    middleware.js                 # loadUser, loginRequired, errorHandler
    routes.js                     # SHIM 2-baris "DIHAPUS" -> routes/createRouter (⚠️ sisa, sebenarnya tak dipakai)
    db.js.bak                     # ⚠️ sisa backup DB lama, ter-track
    routes/
      createRouter.js             # auth + data + management + undo + page
      auth.js                     # login/register/logout/me + magic link guru
      data.js                     # /api/data, /api/save, CRUD nilai, monitoring, sanitization
      management.js               # users, magic link, sync-guru, sync central, monitoring
      undo.js                     # undo
      index.js                    # page routes + /api 404
    db/
      index.js schema.js core.js helpers.js migration.js sync.js
      auth.js backup.js grades.js students.js teachers.js subjects.js
  views/                          # index.ejs, landing.ejs, login.ejs, register.ejs, guru_masuk.ejs
  public/
    css/app.css
    js/ data.js helpers.js ui.js vendor/ XLSX->node_modules
      pages/   # 19 modul vanilla
    uploads/
  instance/database.db            # generated, gitignored
  client/                         # ⬅️ APLIKASI REACT+TAILWIND (migrasi)
    package.json vite.config.js index.html .gitignore
    src/
      main.jsx App.jsx index.css api.js helpers.js
      components/ Layout.jsx Modal.jsx
      pages/ Beranda.jsx Activity.jsx Deadlines.jsx Guru.jsx
    dist/                          # build output (gitignored)
  instance/ ...
```

### Halaman (19 modul vanilla `public/js/pages/`, +1 `guru-dashboard`)
`beranda, siswa, guru, mapel, nilai, rekap, sertifikat, certificate-designer, monitoring, deadlines, activity, pengguna, guru-mapel, guru-nilai, sync, update-app, apresiasi, profile, guru-dashboard`.
- `renderPage()` pemetaan `navigate()`; `nilai` punya sub `nilai_harian/pts/pas`.
- **Catatan akurat:** `sync.js` **tidak punya `renderSync`**; halaman `sync` **tidak ada**. `sync.js` hanya `syncToCentral()` + `pindaiData()`. `openAmbilData()` di `rekap.js`. 

---

## 5. Autentikasi & Peran

**3 role:** `operator`, `kepala sekolah` (`kepsek`), `guru`.
- **operator:** akses penuh data master + administrasi + manajemen pengguna + sync + update; registrasi sekolah baru.
- **kepala sekolah (`kepsek`):** data master + monitoring + administrasi (deadlines/activity); **bukan** manajemen pengguna.
- **guru:** halaman terpisah; input nilai; `guru_access` (`kelas[]`, dll); **server memfilter data** (`/api/data`, `/api/save` mode guru hanya nilai/mapel/sekolah-terbatas); klasifikasi **Wali Kelas** (1 kelas, semua mapel kecuali PAIBP & PJOK) vs **Guru Mapel** (1 mapel, semua kelas).
- Login **username+password (bcrypt)**; guru juga **magic link** `/guru-masuk/:key` + `/api/guru-login-by-key`; magic link kedaluwarsa 24h & single-use. `GET /api/me`. Logout. `is_active`.
- Session `express-session`; `loadUser` menempel `res.locals.user`. 
- **Visibility UI** (`applyRoleVisibility`) + enforcement server-side.

---

## 6. Fitur Utama (seluruh informasi fungsional)

1. **Autentikasi multi-peran** (lihat §5).
2. **Data Master** — **Siswa**, **Guru** (Wali Kelas/Guru Mapel + `kelas` junction `teacher_kelas` + `jumlahSiswa` + `nip` + `mapelId`), **Mata Pelajaran** (KKM + kelompok **A/B/C** + `guruId`), **Ekstrakurikuler**; CRUD + **import/export Excel** (`xlsx`); `genId`.
3. **Input & pengelolaan nilai** — 3 jenis **Harian (PH)**, **PTS**, **PAS**; **multi-entri per pertemuan**; `grades` + `grade_entries`; **remedial** + backup `grade_entries_backup` (nilai asli); **bobot default Harian 50 / PTS 30 / PAS 20** (`sekolah.bobotNilai`, configurable); `getNilaiAkhir`, `getRataAkhir`, `getGrade`, `isTuntas`, `getDeskripsi`; `gradeThreshold` A86/B70/C60; KKM default 70. `nilai` sub harian/PTS/PAS.
4. **Monitoring & analitik** — `GET /api/monitoring/progress` (progress PH/PTS/PAS per guru), `GET /api/monitoring/sanitization` (nilai kosong/tidak valid >100/<0; **Data Sanitizer** `pindaiData`), `GET /api/monitoring/warning-system` (**Early Warning**: NA < KKM + PH turun drastis); widget di `beranda`.
5. **Cetak & ekspor** — **rekap nilai per kelas**, **sertifikat** + **template designer** (`certificate-designer`, canvas/drag), **cetak apresiasi** (`printApresiasi`, `window.open` + `@media print`), **ekspor XLSX**, **cetak rapor PDF** (`jsPDF` + `html2canvas` + `google-fonts-loader`), `@media print`, `no-print`. `printApresiasi`, `downloadApresiasiExcel`, `syncToCentral`. (Lihat caveat PDF/XLSX §8/§9.)
6. **Menu Apresiasi** (guru) — sertifikat prestasi (Prestasi/Sikap/Kerajinan/Kehadiran/Umum), cetak + Excel.
7. **Profil Sekolah** — logo/nama/alamat/NPSN/kepala sekolah/NIP/operator/bobot/`gradeThreshold`, upload foto (`/api/upload-foto`, `/api/upload-image`, multer). `modalProfilSekolah`. `/api/save-profile`.
8. **Tenggat Waktu (Deadlines)** — `GET/POST /api/deadlines`, `/api/deadlines/delete`; jenis PH/PTS/PAS; mapel/kelas; semester; `tahun_ajaran`; sisa hari.
9. **Activity Log (audit trail)** — `activity_log`, `GET /api/activity`, `addActivityLog` (login/logout/input_nilai/edit_nilai/hapus_nilai/import_siswa/tambah_siswa/add_deadline/...).
10. **Sync ke server pusat** — `POST /api/sync`, `CENTRAL_URL`, `SCHOOL_TOKEN`, `syncToCentral`, `/api/sync-guru-accounts`, `/api/generate-guru-link`, `GET /api/guru-login-list`; `schools.login_key*`.
11. **Manajemen Pengguna** — `/api/users*`, `POST /api/users/create|update|delete`, sync guru; nonaktifkan (`is_active`).
12. **Undo** — `app/routes/undo.js`.
13. **Update App** — `update_app` + `update-app.js` (placeholder di app lama; tidak terkait Electron auto-updater terpisah).
14. **UX** — SPA, preloader, transisi, toast, modal, `confirmModal`, mobile sidebar, save-indicator, `rebuildMaps`, `escHtml`, `formatDate`, `navigate`, role-visibility.

### Fitur **React + Tailwind** yang sudah dikonversi (13/19, verified build + smoke API + test XLSX)
- `beranda` (profil + 5 stat + distribusi kelas + Monitoring PH/PTS/PAS + **Data Sanitizer**; **Edit Profil aktif** → `ProfilSekolahModal`)
- **`ProfilSekolahModal`** (pengganti `modalProfilSekolah`): foto user, logo sekolah (≤2MB), nama, NPSN, alamat, **`kecamatan` (baru)**, nama user, jabatan; 2 langkah simpan (`/api/save` + `/api/save-profile`)
- `activity`
- `deadlines` (list + Tambah Deadline modal + hapus; `window.confirm`; per-page toast)
- `guru` (list + Tambah/Edit modal; jenis; kelas/mapel; hapus; `/api/save`; **`jumlahSiswa` sekarang persist**)
- `mapel` (**Skema Penilaian**: bobot PH/PTS/PAS + total + grade A>B>C + simpan; **Daftar Mapel dari Guru**; **XLSX Template/Import aktif** format DAPODIK)
- `pengguna` (`/api/users*`, Tambah/Edit user, kelas guru, Nonaktif, **Generate Link Guru** + Salin, **Sinkron Akun Guru**, `/api/save`; `window.confirm`)
- `monitoring` (`renderMonitoring` + EWS; **tambahan**, lihat catatan renderPage)
- `guru_nilai` (input nilai per kelas/mapel/jenis, remedial `nilai_asli`, simulasi bobot, **XLSX Template/Import/Download** format DAPODIK)
- `rekap` (kartu per guru + progress PH/PTS/PAS + **Export Excel** + `window.print()` + modal **Ambil Data** `ambilKelas`)
- `update_app` (periksa update; catat: endpoint `/api/update/check` **tidak ada** di backend)
- `nilai` (`renderNilai` + `nilaiSub` + `modalInputNilai` + `tambahNilaiBatch`; `getGrade`/`isTuntas`/`getNilaiAkhir`; grouped guru vs Input; immutable `nilai`; preserve `nilai_asli`; `/api/save`)
- `siswa` (`renderSiswa`): CRUD + filter + grouped kelas + **Review** + **massal** + **hapus semua** + cascade nilai + **XLSX Template/Import/Export**; `window.confirm`
- `guru_mapel` (`renderGuruMapelPage`): **Progress Kinerja Anda** (PH/PTS/PAS, totalPossible, `getRataAkhir`), **Data Mata Pelajaran** guru (Wali Kelas→`guruId`, Guru Mapel→`mapelId`, kecuali PAIBP m1/PJOK m8 di progress), **`modalMapel` add/edit**, **`hapusMapel`** (cascade hapus `nilai` `_id`), **`syncGuruMapel`**→save+navigate beranda, `window.confirm`; **XLSX Template/Import aktif** format DAPODIK
Fondasi: `App`, `AppContext`, `Layout` (sidebar+topbar+role-visibility+titles+counts+logout+mobile), `Modal`, `api`, `helpers`, `defaultData`, `genId`, `roleLabel`. Disajikan `/react`.

---

## 7. Database (SQLite / sql.js)

File `resources/app/instance/database.db` (generated, gitignored, `*.db`). **13 tabel** (README menyebut 12; `teacher_kelas` tambahan tidak tercatat di README). ID UUID 12 char. FK `ON DELETE CASCADE`. Index. `WAL` disebut di SUMMARY (kode tidak menampilkan eksplisit). `_migration` flag (`normalized`, `fully_normalized`).

| Kelompok | Tabel | Isi utama |
|---|---|---|
| Original (compat) | `schools` | id, name, address, kepala_sekolah, `app_data` JSON blob, `login_key*`, `updated_at` |
| | `users` | id, school_id, username, `password_hash`, `display_name`, `role`, `guru_access`, `last_login`, `last_activity`, `is_active` |
| | `deadlines` | id, school_id, jenis, `mapel_id`, kelas, tenggat, semester, `tahun_ajaran`, `created_at` |
| | `activity_log` | id, school_id, `user_id`, action, detail, `created_at` |
| Normalized | `students` | id, school_id, nama, nis, nisn, kelas, jk, `tempat_lahir`, `tgl_lahir`, agama, alamat, ayah, ibu |
| | `teachers` | id, school_id, nama, nip, `wali_kelas`, `jenis`, `mapel_id`, **`jumlah_siswa`**, timestamps |
| | `teacher_kelas` | id, `teacher_id`, kelas (junction; kelas dipecah koma) |
| | `subjects` | id, school_id, nama, kkm, kelompok(A/B/C), `guru_id` |
| | `grades` | header nilai per siswa+mapel+jenis (`harian`/`pts`/`pas`) |
| | `grade_entries` | entri per pertemuan/index |
| | `grade_entries_backup` | backup nilai asli (remedial) |
| | `extracurriculars` | nama, nilai, predikat |
| | `_migration` | flag status migrasi |

### Migrasi
`migrateSchema()` (add-column-if-missing; di antaranya `jumlah_siswa`, `login_key*`, `role`, `guru_access`, `is_active`, `jenis`, `mapel_id`, ...); `migrateToNormalized()` (JSON blob lama → tabel; `INSERT OR IGNORE`; `guru.kelas`→`teacher_kelas`; **`jumlahSiswa`→`jumlah_siswa`**); `migrateToFullyNormalized()`; `markNormalized`/`markFullyNormalized`; `syncAppDataBlob()`. `app/db.js.bak` = sisa backup.

---

## 8. API Endpoints (`/api/*`, `loginRequired` untuk data)

**Auth** — `POST /api/login`, `POST /api/login/guru`, `POST /api/guru-login-by-key`, `POST /api/register`, `POST /api/logout`, `GET /api/me`.
**Data** — `GET /api/data`, `POST /api/save`, `POST /api/save-profile`, `POST /api/upload-foto`, `POST /api/upload-image`.
**Management** — `GET /api/users`, `POST /api/users/create`, `POST /api/users/update`, `POST /api/users/delete`, `POST /api/generate-guru-link`, `POST /api/sync-guru-accounts`, `GET /api/guru-login-list`.
**Monitoring** — `GET /api/monitoring/progress`, `GET /api/monitoring/sanitization`, `GET /api/monitoring/warning-system`.
**Deadlines** — `GET/POST /api/deadlines`, `POST /api/deadlines/delete`.
**Lainnya** — `GET /api/activity`, `POST /api/sync`, **undo** (`app/routes/undo.js`).
**Halaman** — `GET /`, `GET /register`, **`GET /login`** (baru; sebelumnya 404), `GET /guru-masuk/:key`, **`GET /react`, `GET /react/*`** (auth→redirect `/`, static `client/dist`, SPA fallback), `POST /api/*`→`/api` 404 JSON, `errorHandler`.

---

## 9. Migrasi React + Tailwind (status nyata + rencana)

**Tujuan user:** migrasi **full** frontend ke **React + Tailwind**. **Kenyataan sekarang:** bertahap, paralel; **bukan selesai**.

### Sudah
- Tooling Vite + React 19 + Tailwind v4 + `@tailwindcss/vite`. `npm run build` → `client/dist` (CSS+JS lokal, base `/react/`). 
- Backend serving `/react` + fallback + auth. Backend kontrak utuh. 
- 13 halaman + fondasi (§6). `npm run build` **100 modul OK**; smoke API **19/19 OK**; app lama `/` 200; `npm run test:xlsx` **21/21 OK** (lihat §9a).

### Fase 2 Supabase — **kode lengkap, verifikasi DITUNDA** (`.env` belum ada)
Keputusan user: **isi `.env` sendiri nanti**, jadi semua yang di bawah ini **belum pernah dijalankan lawan Supabase sungguhan**. Kondisi jalan sekarang tetap **mode Express** (env `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` kosong → `isSupabaseMode === false` → semua lewat `fetch`).

| Artefak | Isi | Status |
|---|---|---|
| `client/src/lib/db.js` | lapisan data Supabase: `sbGetSchoolData` (susun kontrak `{sekolah,siswa,guru,mapel,nilai,ekstrakurikuler,tahun}` dari 9+ tabel), `sbSaveData` (diff-delete/upsert per tabel + `teacher_kelas`), deadlines/activity/users/save-profile/generate-guru-link/monitoring | **kode siap, belum teruji** |
| `client/src/api.js` | **router mode-ganda**: `isSupabaseMode` → `sbDispatch()`, selainnya → `fetch('/api/...')`. 13 halaman **tidak berubah** | **kode siap, teruji jalur Express (smoke 19/19)** |
| `client/src/pages/Landing.jsx` | **landing tunggal + dropdown 4 peran** (Operator, Kepala Sekolah, Guru Mapel, Wali Kelas) — AGENTS.md §2.4 | **kode siap** |
| `client/src/pages/Login.jsx` | masuk sadar-peran (`validateRole`: cek `users.role` + `guru_access.jenis`) | **kode siap** |
| `client/src/pages/Register.jsx` | daftar sekolah baru → akun Operator | **kode siap** |
| `client/src/lib/readiness.js` | **Data Readiness Gate** (AGENTS.md §2.5): 4 cek — Sekolah, Rombel, Siswa, Mapping Guru-Mapel | **terverifikasi unit test 16/16** |
| `client/src/pages/Pengguna.jsx` | gerbang dipasang: tombol **Generate Link Guru** `disabled` selama `!readiness.ready` + panel daftar cek; form user memakai 4 peran UI | **kode siap** |
| `client/src/helpers.js` | `ROLES` (4 peran UI → `role` backend `operator\|kepsek\|guru` + `guru_access.jenis`) | siap |
| `server.js` | **`reactAuth` DIHAPUS** — `/react` kini terbuka; auth ditangani Landing/ Login React (Express & Supabase) | **terverifikasi smoke** |

**Catatan jujur soal Fase 1 + Fase 2:**
- **`/guru-masuk/:key` pindah ke React** — satu-satunya perubahan route backend. Validasi key (404/403) **tetap di server**; hanya `res.render('guru_masuk', ...)` → `res.sendFile(client/dist/index.html)`. Ditambahkan ke smoke test (3 assert).
- **Magic-link guru TIDAK BISA** diselesaikan dari client Supabase (client hanya punya anon key; "masuk jadi guru X tanpa password" butuh service role). `sbGuruLoginByKey` sengaja **jatuh ke jalur Express** dan dikomentari; pilihan nyata (Edge Function / password guru / pertahankan Express) **belum diputuskan** — di Vercel (tanpa Express) ini wajib diselesaikan.
- **`app_register()` di schema.sql memakai `SECURITY DEFINER`** karena saat mendaftar akun belum punya baris `users` → `app_current_school_id()` = null → pola RLS `schools_insert` akan menolak.
- **Belum bisa end-to-end:** login/register Supabase, RLS, dan seluruh query di `lib/db.js` **belum pernah dijalankan**. Butuh `.env` terisi + `supabase/schema.sql` dieksekusi. **Semua klaim jalur Supabase saat ini = kode terbaca, bukan teruji.**
- **`/api/data` di mode Supabase**: kini **sudah diterjemahkan** oleh `api.js` → `lib/db.js` (bukan 401 lagi). Tapi percobaan pertama baru bisa dilakukan setelah `.env` ada.
- **`reactAuth` sudah dihapus** (Fase 2): `/react` terbuka tanpa sesi Express — auth ditangani Landing/ Login React. Loop dev lokal dengan env Supabase terisi **sudah tidak terjadi**. App lama `/` tetap terproteksi `loginRequired` di route masing-masing.
- **Magic-link guru di Vercel**: `/guru-masuk/:key` validasi key-nya di `server.js` Express — di Vercel nanti route ini **tidak ada** (Fase 4 harus menggantinya dengan Edge Function atau membuangnya).

### Belum (jujur)
- **Fase 3–4 Supabase**: sisa halaman (`apresiasi`), `vercel.json` SPA rewrite, `base:'/'`, hapus kode legacy (`electron/`, `server.js`, `views/`, `public/`), magic-link guru tanpa Express.
- **Verifikasi Supabase end-to-end** — butuh `client/.env` terisi + `supabase/schema.sql` dieksekusi. Setelah itu: register/login 4 peran, RLS lintas sekolah, `sbGetSchoolData`/`sbSaveData` round-trip, Data Readiness Gate lawan data asli.
- **`kecamatan`**: handler Express **sudah** (terverifikasi smoke) + field UI **sudah**; di mode Supabase `sbSaveProfile` menulis `app_data.sekolah.kecamatan` (kolom `schools.kecamatan` juga ada di schema.sql, sinkronisasi kolom→blob belum).
- **Sisa konversi halaman**: `apresiasi` (drop vs convert, belum diputus), `guru-dashboard` (tak di-`renderPage`). *Sudah dikonversi:* 13 halaman (§6) termasuk `siswa`, `nilai`, `rekap`, `monitoring`, `guru_mapel`, `guru_nilai`, `update_app`, **+ `ProfilSekolahModal` (Edit Profil) + `Landing`/`Login`/`Register`/`GuruMasuk`**. *Keluar scope:* `sertifikat` + `certificate-designer` (user: tidak diperlukan).
- **PDF/XLSX** belum diport; **print parity** belum diverifikasi; **`confirmModal` bergaya** (React pakai `window.confirm`); **reload `/api/data` setelah save**.
- **Code-split**: bundle kini **1.044 kB** (naik karena `@supabase/supabase-js`) — perlu `manualChunks`/dynamic import.
- **CDN→offline vendoring** (Inter, Boxicons) belum; **Electron** belum di-rebuild/dites dgn `client/dist`; **`electron`/`electron-builder`** tidak di package.json; `electron/main.js` memuat `/` (app lama).
- **Cut-over `/`→React** belum; **file lama belum dihapus**; **paritas visual** belum; docs lama (README/SUMMARY) belum diupdate.
- **Cleanup kandidat** (belum dikerjakan): `app/db.js.bak`, `app/routes.js` shim (tak dipakai), `views/guru_masuk.ejs` + `views/login.ejs` (kini tak dirender), komentar migrasi `jumlah_siswa` kedaluwarsa (lihat §10).

### Urutan yang disarankan
1 ✅ Batch ringan → 2 `siswa` → 3 `nilai` → 4 `rekap`+PDF/XLSX → 5 `monitoring` → 6 `apresiasi` (butuh XLSX) → **7 Fase 1 Supabase (selesai, kode)** → **8 Fase 2 refactor data + Landing 4 peran + Readiness Gate (selesai, kode)** → **8b verifikasi Supabase end-to-end (butuh `.env` + `schema.sql`)** → 9 `vercel.json`, `base:'/'`, cut-over `/`, hapus lama, code-split, test, docs.
*(`sertifikat`+`certificate-designer` keluar scope.)*

---

## 9a. Format Excel: DAPODIK (template & import)

**Acuan:** `Bahan/Format DAPODIK/` (3 file ekspor DAPODIK asli: `daftar_pd`, `daftar-tendik`, `profil`; folder **tidak di-track git** — test sudah dibuat tak bergantung padanya).

### Struktur ekspor DAPODIK (diverifikasi dari file asli)

| Baris | Isi |
|---|---|
| 0 | Judul, mis. `Daftar Peserta Didik` |
| 1 | Nama sekolah |
| 2 | `Kecamatan Kec. ...` |
| 3 | `Tanggal Unduh: ...` + `Pengunduh: ...` |
| 4 | **Header kolom** (66 kolom untuk PD: `No, Nama, Rombel Saat Ini, NIPD, JK, NISN, ...`, `Data Ayah` di 25, `Data Ibu` di 31) |
| 5 | Sub-header (`Nama, Tahun Lahir, ...` per group Ayah/Ibu/Wali) |
| 6+ | Data |

### Bug yang ditemukan & diperbaiki

Importer lama (app vanilla **dan** versi React awal) memakai **`rows.slice(1)`** = asumsi baris 0 = header. Untuk file DAPODIK hasilnya: baris 1–4 (`SD NEGERI ...`, `Kecamatan ...`, `Tanggal Unduh ...`, `No`) **dianggap data** → 4 siswa/guru palsu, data asli tidak terbaca. Ini penyebab *"upload data siswa tidak muncul"*. Selain itu kolom DAPODIK **berurutan beda** dari template lama (`Rombel Saat Ini` vs `Kelas`, `NIPD` vs `NIS`, ada `NIK` di 8, `Tanggal Lahir` vs `Tgl Lahir`).

### Yang dikerjakan (React, `client/src/xlsx.js`)

- `dafoTitleRows(judul, sekolah, pengunduh)` — 4 baris judul gaya DAPODIK.
- `normHeader` / `findHeaderRow` / `parseByHeader(rows, spec)` — **deteksi baris header** (minimal 2 nama kolom cocok, scan 40 baris pertama) + **mapping kolom per NAMA**, bukan posisi. Sub-header baris 5 ikut terbaca (`Data Ayah`→25, `Data Ibu`→31) dan di-skip karena `nama` kosong.
- `parseSiswaRows`, `parseMapelRows`, `parseNilaiRows` — dipakai `Siswa.jsx`, `Mapel.jsx`, `GuruMapel.jsx`, `GuruNilai.jsx`.
- **Template** (`siswa`, `mapel`, `nilai`) sekarang memakai 4 baris judul DAPODIK (nama sekolah + alamat/kecamatan dari `data.sekolah`, `Tanggal Unduh` + `Pengunduh` dari `username`). **Export siswa** juga, sehingga roundtrip export→import jalan.
- **Fallback posisi** dipertahankan kalau header tak dikenali (CSV tanpa header); baris 0 hanya dibuang kalau memang kelihatan header (`looksLikeHeader`) — dulu selalu dibuang → baris data pertama hilang.
- Baris contoh template (`Contoh: ...`) dan sub-header **di-skip** saat import; `kelas` dinormalisasi dari `Rombel Saat Ini` (`Kelas 4a` → `4`, `3A` → `3`); toast import menyebut jumlah baris di-skip.
- **Guard blok judul** `skipDapodikTitle(rows)` (sinyal `/tanggal unduh/i` di 6 baris pertama) dipakai di **fallback posisi** siswa/mapel/nilai → 4 baris judul tak lagi jadi data; CSV polos tak ikut terpotong.
- **Alias nama diperluas**: `SISWA_SPEC.nama` = `['nama','nama siswa','nama lengkap']`, dan filter baris header memakai daftar alias (bukan hardcode `'nama'`).
- **`readRows` CSV** kini pakai `splitCsvLine()` (dukungan quote + escaped `""`), TSV di-trim.
- Test: `cd resources/app/client && npm run test:xlsx` → **21/21 PASS / 0 FAIL**. Fixture **dibangun di kode**, path via `import.meta.url` → `../../Bahan/Format DAPODIK`, file Bahan **opsional (skip kalau hilang)**, exit code non-zero bila gagal. Mencakup: file DAPODIK asli (`daftar_pd`, `daftar-tendik`), file sintetis PD, roundtrip template, template lama, mapel/nilai lama+baru, CSV tanpa header/berkutu.

### Batasan (jujur)

- **`Bahan/Format DAPODIK/daftar_pd-...xlsx` tidak berisi data** (cuma judul + header, 0 baris data). Yang berisi data hanya `daftar-tendik` (3 record) dan `profil`. Jadi test import PD pakai file sintetis yang header-nya diambil dari file asli.
- **`/home/nycto_code/Downloads` kosong** — sample yang dimaksud user tidak ada di sana.
- **`kecamatan` kini tersimpan** di `app_data.sekolah.kecamatan` lewat Edit Profil React → baris judul DAPODIK memakai `Kecamatan ...` sungguhan (fallback `alamat` hanya bila kosong). Di Supabase jadi kolom `schools.kecamatan`.
- **Import DAPODIK `daftar-guru`/`daftar-tendik` belum ada** (app lama pun tidak punya import guru) — hanya format template yang disamakan.
- Kolom DAPODIK yang tidak dipakai app (NIK, RT/RW, KIP, dst.) **diabaikan**; tidak ada field penyimpanannya.
- `exportSiswa` header memakai nama DAPODIK (`Rombel Saat Ini` = `Kelas 1`), sehingga **tidak** persis sama dengan header template lama; file lama tetap terbaca (fallback).

---

## 10. Perbaikan "trouble" yang sudah dikerjakan (verified)

Branch `migrate-react-tailwind`, backend-only kecuali `server.js` serving + `GET /login`:

1. **`jumlahSiswa` tidak disimpan** (sebenarnya kolom `jumlah_siswa` tidak ada + tidak pernah ditulis/dibaca; komentar migrasi *"app computes on demand"* tidak akurat):
   - `schema.js` `teachers` + `jumlah_siswa INTEGER DEFAULT 0`.
   - `helpers.js migrateSchema()` + `ALTER TABLE ... ADD COLUMN jumlah_siswa` kalau belum ada (jalan walau `_migration` sudah normalized; **uji DB lama**).
   - `teachers.js createTeacher` insert; `updateTeacher` update (`parseInt||0`).
   - `sync.js getSchoolData` `guru` + `jumlahSiswa`.
   - `migration.js` `migrateToNormalized` + `jumlah_siswa`.
   - **Test:** add 25→25; update→30; stabil; tak duplikat. Vanilla `renderGuru` kini dapat nilai. 
2. **`createTeacher` mengabaikan `id`** → `const id = data.id || genId();`.
   - Sama untuk **`createStudent`** (`students.js`): `const id = data.id || genId();`. App vanilla selamat karena `localStorage`; app **React** membaca `/api/data`, jadi ini perlu agar **id murid stabil + `nilai` key `siswaId_mapelId` cocok**. Test id kept + `nilai` match. **Test:** `id` tetap; tak duplikat; `saveGuruToTables`→`updateTeacher` berikutnya. 
3. **`GET /login` 404** (`views/login.ejs` tak di-render) → `app.get('/login')`. **Test 200.** 
4. **`app/routes/index.js`...** hanya penambahan di atas; `app/routes.js`/`app/db.js.bak` **tidak** dihapus.
5. **`server.js`**: penambahan `/react`. 
6. **`.gitignore`**: `dist/`. 
7. `npm install` + `npm run build` verified; `node --check`; smoke **DB baru + DB lama**; app lama `/` 200; React `/react` 200; `/api/*` 200.
8. **`save()` React pakai closure basi + toast sukses palsu saat gagal** → ditulis ulang dengan `dataRef`, rollback optimistis, `notify()` toast global, `return false`; **16 call site** di 7 file diubah jadi `if (await save(...))`. **Test:** `POST /api/save` tanpa sesi → 401 (bukan 200).
9. **Import DAPODIK salah baca** (baris judul jadi data) → `skipDapodikTitle`, alias nama, `splitCsvLine`; **`test:xlsx` 21/21** (§9a).
10. **`/guru-masuk/:key`** → menyajikan React (`GuruMasuk.jsx`); validasi key tetap di server. **Test:** key valid → 200 React; key salah → 404; key terpakai → 403; login by key → sesi `role=guru`.
11. **`kecamatan` tidak bisa diisi** → field di `ProfilSekolahModal` + handler di `/api/save-profile` + kolom di `supabase/schema.sql`. **Test:** `kecamatan` muncul di `/api/data`.
12. **Registrasi sekolah ke-2 selalu gagal 500** (`UNIQUE users.username` global + insert `kepsek` hard-coded) → **tidak diperbaiki di Express** (di luar scope, single-tenant); **sudah diperbaiki di skema Supabase** via `unique (school_id, username)`.

### Catatan koreksi (dari analisis saya)
- **Halaman `sync` tidak ada** (salah sebut sebelumnya); `sync.js`≠renderSync. 
- `createTeacher` semula generate id; kini hormati `data.id`. 
- `jumlahSiswa` sebelumnya always-0 (sekarang persist). 
- `GET /login` sebelumnya 404 (kini 200). 
- **13 tabel** (README 12; `teacher_kelas` hilang dari README). 
- **`renderSync`/`sync` menu** tidak ada. 
- **`monitoring.js` page** progress threshold **90** vs `beranda` widget **75** (keduanya di vanilla; React `beranda` memakai 75; page `monitoring` belum dikonversi). 
- `openAmbilData` di `rekap.js`. 
- `POST /api/save` **tidak** auto-`persistDb` gagal→500; React `save()` tidak re-fetch. 

### Hal yang **tidak** diperbaiki (scope/verifikasi)
Backend `jumlahSiswa` sudah; **tidak** menambah test; **tidak** port PDF/XLSX; **tidak** vendor CDN; **tidak** Electron; **tidak** shared toast/confirm; **tidak** menghapus file lama; **tidak** update README/SUMMARY; **tidak** menguji visual pixel-perfect; **tidak** mengklaim celah XSS tanpa bukti (ada `escHtml`, konsistensi di ~100 `innerHTML` belum diaudit; React escape-by-default di versi baru).

---

## 11. Cara Menjalankan

### Standalone Node (**terverifikasi**)
```bash
cd resources/app
npm install
node server.js            # http://localhost:5000   (PORT env; default 5000)
```
### React + Tailwind (**terverifikasi build + serving**)
```bash
# backend tetap seperti di atas
cd resources/app/client
npm install
npm run build             # -> client/dist
# login dulu lewat http://localhost:5000  lalu buka http://localhost:5000/react
# dev: npm run dev (Vite; proxy ke backend perlu diset sendiri)
```
### Electron (**belum di-verifikasi ulang**)
`npm start`/`electron .` memuat `electron/main.js`, menyalakan server lokal, membuka window `/`; app lama. Untuk React perlu ship `client/dist` + `npm run build` + packaging; `electron`/`electron-builder` perlu ditambah. Build siap pakai `Planning Rapor 2627.exe`/`win-unpacked` **tidak di-track**.

### Environment
`PORT` (5000), `SESSION_SECRET`, `CENTRAL_URL`, `SCHOOL_TOKEN`.

**Supabase (Fase 1 — belum diverifikasi, env masih placeholder):**
```bash
cd resources/app/client
cp .env.example .env.local
# isi VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY setelah project dibuat
# lalu eksekusi supabase/schema.sql di SQL Editor Supabase
```
- **Kedua env KOSONG** (kondisi sekarang) → `authMode === 'express'`, aplikasi jalan penuh lewat `/api/*` seperti biasa.
- **Kedua env DIISI** → `isSupabaseMode === true`; login/register pindah ke Supabase Auth, **dan** `api.js` meneruskan `/api/data`, `/api/save`, deadlines, activity, users, save-profile, generate-guru-link, monitoring ke query Supabase (`lib/db.js`). Endpoint yang **belum** punya padanan Supabase (mis. `/api/logout`) tetap lewat Express. **Isi env hanya kalau `schema.sql` sudah dieksekusi** — kalau tidak, muncul pesan "Tabel Supabase belum ada".

---

## 12. Git & Kebersihan

- Branch: `main` (default, sync origin) + **`migrate-react-tailwind`** (kerja ini). `origin` GitHub. 
- `.gitignore` root: Electron binaries, `node_modules/`, `.opencode/`, uploads opsional; `resources/app/.gitignore`: `node_modules/`, `instance/`, `database/`, `*.db`, `*.db-tmp`, `dist/`. 
- **Ter-track:** kode + docs + `package-lock` + vendor + `app/db.js.bak` + `app/routes.js`. **Tidak:** `node_modules`, `client/dist`, `*.db`, `instance`, build Electron. 
- Commit awal proyek; migrasi belum di-commit otomatis. 

---

## 13. Keterbatasan & Risiko yang Diketahui (jujur)

- **Tidak ada test/CI**; migrasi React = rewrite besar + risiko regresi. 
- **Paritas visual** & **print/PDF/XLSX** belum diverifikasi. 
- **Offline Electron** vs **CDN** aset. 
- **`jumlahSiswa`** kini persist (§10) tapi sebelumnya always-0 di app lama. 
- **`teacher_kelas`** tidak tercatat di README; **13 vs 12 tabel**. 
- **Electron packaging** tidak lengkap di repo; **port 3000 vs 5000**. 
- **`app/db.js.bak`, `app/routes.js`** sisa; komentar migrasi kedaluwarsa. 
- **No `GET /login` sebelumnya**; **`login.ejs`** kini di-render. 
- **Backend multi-instance/sql.js single-process**; persist manual; tidak transactional lintas request sepenuhnya. 
- **Versi dependency** `^`, `xlsx 0.18`, `multer 2`, `sql.js 1.10`. 
- Dokumentasi `README/SUMMARY` belum sinkron dengan `app/db/` modular + `teacher_kelas` + `jumlah_siswa` + React. 
- **Supabase Fase 1 = kode saja**; `supabase/schema.sql` **belum pernah dieksekusi** (belum ada project) → RLS, `app_register`, dan seluruh query **belum teruji**. 
- **Bundle 1.012 kB** (supabase-js +240 kB) tanpa code-split. 
- **Magic-link guru di mode Supabase belum ada solusi** (butuh service role / Edge Function); sementara jatuh ke Express. 
- **Registrasi sekolah ke-2 di Express SELALU gagal 500** (`UNIQUE users.username` global + insert `kepsek` hard-coded) — bug asli, **tidak diperbaiki** (di luar scope; sudah diperbaiki di skema Supabase via `unique (school_id, username)`).

---

## 14. Ringkasan eksekutif

**Planning Rapor 26/27** adalah aplikasi **desktop Electron lokal** pengelolaan **rapor SD**, backend **Express + SQLite sql.js**, frontend sekarang **vanilla EJS/JS + custom CSS** sambil **dimigrasikan penuh ke React + Tailwind** (Vite, **`/react`, 13/19 halaman**, app lama tetap `/`, backend utuh) — dan bertransformasi jadi **Pure Cloud SaaS (Vercel + Supabase)** sesuai `AGENTS.md`: **React 19 + Tailwind v4 di Vercel**, backend **Supabase** (PostgreSQL + Auth + Storage, RLS `school_id`), **tanpa Electron/LAN/API Dapodik**, pertukaran data **100% via Excel**. Fitur lengkap: **4 peran di landing (Operator, Kepala Sekolah, Guru Mapel, Wali Kelas — 3 nilai `role` di DB)**, **data master**, **nilai PH/PTS/PAS + remedial + bobot + KKM/grade**, **monitoring/sanitizer/EWS**, **cetak/XLSX/PDF/apresiasi**, **profil sekolah**, **deadlines**, **activity log**, **magic link guru**, **undo**, **Data Readiness Gate**. **13 tabel** + `app_data` compat. **Trouble `jumlahSiswa`, `createTeacher` id, `GET /login`, `save` basi, import DAPODIK, Edit Profil + `kecamatan` sudah diperbaiki & diverifikasi** (smoke 19/19, `test:xlsx` 21/21, `test:readiness` 16/16). **Fase 1 + Fase 2 Supabase selesai ditulis** (`schema.sql`, auth mode-ganda, `lib/db.js`, router `api.js`, Landing/Login/Register 4 peran, Readiness Gate) **tapi belum diverifikasi lawan Supabase sungguhan** (`client/.env` belum ada). Belum: verifikasi end-to-end Supabase, Fase 3–4 (`apresiasi`, `vercel.json`, cut-over `/`, hapus legacy), PDF/XLSX port, code-split, paritas visual, docs sync.
