# AGENTS.md — Rencana Arsitektur Cloud Plar (Vercel + Supabase)

## 1. Perubahan Paradigma Utama
- **Status Lama:** Aplikasi desktop lokal (Electron + Express.js + SQLite `sql.js`) pada branch `migrate-react-tailwind`.
- **Target Baru (Pure Cloud SaaS):** 100% Web App berbasis **React 19 + Tailwind v4 + Vite** (`resources/app/client/`) yang di-deploy ke **Vercel**, menggunakan **Supabase** (PostgreSQL, Auth, Storage) sebagai backend.
- **Tanpa Keterlibatan LAN/Electron:** Tidak ada koneksi langsung ke API lokal Dapodik (`5774`) maupun *inject* DB e-Rapor. Pertukaran data dengan Dapodik dan e-Rapor dilakukan 100% melalui **import/export file Excel (`.xlsx`)** yang sudah dibangun di `client/src/xlsx.js`.

## 2. Aturan Pengerjaan untuk AI Agent
1. **Fokus Direktori:** Kerjakan perubahan hanya di `resources/app/client/`. Jangan menambah fitur baru di `server.js` (Express) atau `electron/`.
2. **Ganti Lapisan Data (`api.js` & `AppContext.jsx`):**
   - Ganti seluruh pemanggilan `fetch('/api/...')` menjadi pemanggilan `@supabase/supabase-js`.
   - Pertahankan struktur objek `data` yang dikonsumsi oleh ke-13 halaman React yang sudah ada agar tidak perlu merombak ulang komponen UI.
3. **Database & Keamanan (Supabase PostgreSQL):**
   - Konversi 13 tabel dari `app/db/schema.js` ke PostgreSQL dengan *Row Level Security* (RLS) berbasis `school_id`.
   - Pertahankan ID berbasis string (UUID / 12-char ID) agar kompatibel dengan logika `genId()` dan key nilai `${siswaId}_${mapelId}`.
4. **Alur Utama Pengguna:**
   - **Landing Page Tunggal:** Dropdown pemilihan peran (`Operator`, `Kepala Sekolah`, `Guru Mapel`, `Wali Kelas`).
   - **Data Readiness Gate:** Link akses guru baru bisa dirilis setelah data Sekolah, Rombel, Siswa, dan Mapping Guru-Mapel lengkap di Supabase.
   - **Magic Link / Akses Guru:** Login guru tanpa instalasi apapun; setelah nilai selesai diisi dan dikunci, Operator mengunduh file Excel format e-Rapor.

## 3. Tahapan Migrasi Bertahap
- **Fase 1:** Setup `@supabase/supabase-js` di `client/`, buat skema SQL PostgreSQL (`supabase/schema.sql`), dan migrasikan fungsi autentikasi (`/login`, `/register`, `/guru-masuk/:key`) ke React.
- **Fase 2:** Refactor `client/src/api.js` dan `AppContext.jsx` dari REST `/api/*` ke query Supabase (pertahankan kontrak data UI).
- **Fase 3:** Selesaikan sisa halaman React yang belum dimigrasi (`sertifikat`, `certificate-designer`, `apresiasi`, `modalProfilSekolah` + field `kecamatan`).
- **Fase 4:** Konfigurasi `vercel.json` (SPA rewrite) dan hapus kode legacy (`electron/`, `server.js`, `views/`, `public/`).
