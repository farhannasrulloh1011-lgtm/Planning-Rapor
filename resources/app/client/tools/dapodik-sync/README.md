# Konektor Dapodik → PLAR

Alat **lokal** (bukan bagian aplikasi cloud) untuk menarik data dari server
Dapodik sekolah lalu memasukkan siswa & guru ke PLAR. Berjalan di komputer
sekolah yang bisa menjangkau Dapodik; token Dapodik dan kredensial tidak
pernah disimpan di PLAR/Supabase.

## Prasyarat

1. **Node.js 18+** di komputer tempat alat ini dijalankan.
2. **Web service lokal Dapodik** aktif: Dapodik → *Pengaturan → Web Service
   Lokal → Tambah* (nama aplikasi bebas) → salin **token**.
3. Server Dapodik terjangkau dari komputer ini (satu jaringan), biasanya
   `http://<IP-server>:5774`.
4. Untuk `sync`: akun **operator** PLAR (username & password yang dipakai
   login di aplikasi).

## Persiapan

```bash
cd resources/app/client/tools/dapodik-sync
cp config.example.json config.json
# lalu edit config.json:
#   dapodik.baseUrl / npsn / token
#   supabase.url / anonKey / username / password
```

`config.json` dan folder `out/` sudah di-ignore git.

## Pemakaian

```bash
node dapodik-sync.mjs pull          # tarik data Dapodik -> out/raw/*.json
node dapodik-sync.mjs csv           # buat file impor PLAR -> out/plar/*.csv
node dapodik-sync.mjs sync --dry-run  # lihat rencana dulu (tanpa menulis)
node dapodik-sync.mjs sync          # kirim ke PLAR (siswa & guru)
```

- **csv**: `out/plar/siswa.csv` bisa langsung diimpor di PLAR →
  *Data Siswa → Import* (header mengikuti format yang dikenali).
- **sync**: masuk ke PLAR sebagai akun operator Anda (bukan service key),
  lalu menambah/memperbarui baris di tabel `students` dan `teachers` secara
  langsung. Siswa dicocokkan lewat **NISN** (atau nama bila NISN kosong),
  guru lewat **NIP** (atau nama).

## Batasan versi ini (jujur)

- Mapel / pembelajaran / `teacher_kelas` belum ikut disinkronkan; pakai
  impor Excel PLAR untuk itu.
- Struktur respons Dapodik bisa berbeda antar versi. Bila `pull` berhasil
  tetapi `csv/sync` menghasilkan kolom kosong, kirimkan contoh JSON mentah
  (tanpa data pribadi siswa) agar pemetaan field-nya disesuaikan.
- `sync` butuh internet ke Supabase dari komputer sekolah.

## Keamanan

- Jangan pernah menempelkan token Dapodik atau password ke chat/komit.
- Jangan membuka port `5774` Dapodik ke internet.
