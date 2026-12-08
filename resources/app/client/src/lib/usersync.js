// Logika murni sinkronisasi akun guru — padanan POST /api/sync-guru-accounts
// versi Express (app/routes/data.js): untuk setiap guru (teachers) yang
// belum punya akun, buat username 'guru_<id guru>'.
//
// Dipakai oleh sbSyncGuruAccounts() di lib/db.js; dipisah di sini supaya
// bisa diuji tanpa klien Supabase (lihat test_usersync.mjs).

/** Username akun guru untuk satu baris teachers. '' bila guru tak ber-id. */
export function guruUsername(teacherId) {
  if (teacherId === null || teacherId === undefined || String(teacherId).trim() === '') return '';
  return 'guru_' + String(teacherId);
}

/** Normalkan kelas guru (array, atau string "1,3" ala data.guru) ke string[]. */
function normalizeKelas(kelas) {
  if (Array.isArray(kelas)) return kelas.map(String).map(s => s.trim()).filter(Boolean);
  if (typeof kelas === 'string') return kelas.split(',').map(s => s.trim()).filter(Boolean);
  return [];
}

/**
 * Rencanakan akun guru yang harus dibuat.
 *
 * @param teachers          daftar baris teachers ({id, nama, jenis, kelas})
 *                          satu sekolah; kelas boleh array atau string
 *                          "1,3" (bentuk data.guru di aplikasi)
 * @param existingUsernames username yang sudah ada (string, atau objek
 *                          {username}) — perbandingan tidak peka huruf besar
 * @returns daftar { teacher_id, username, display_name, jenis, kelas } yang
 *          BELUM punya akun, unik per username, urutan mengikuti daftar guru.
 *          jenis/kelas ikut dari baris guru supaya label role di Manajemen
 *          Pengguna cocok dengan Data Guru (dulu selalu kosong sehingga
 *          semua guru tampil sebagai Wali Kelas).
 */
export function planGuruSync(teachers, existingUsernames) {
  const taken = new Set();
  (existingUsernames || []).forEach((u) => {
    const name = typeof u === 'string' ? u : (u && u.username);
    if (name) taken.add(String(name).toLowerCase());
  });

  const planned = new Set();
  const out = [];
  (teachers || []).forEach((t) => {
    const username = guruUsername(t && t.id);
    if (!username) return;
    const key = username.toLowerCase();
    if (taken.has(key) || planned.has(key)) return;
    planned.add(key);
    const nama = String((t && t.nama) || '').trim();
    out.push({
      teacher_id: String(t.id),
      username,
      display_name: nama || username,
      jenis: (t && t.jenis === 'guru_mapel') ? 'guru_mapel' : 'wali_kelas',
      kelas: normalizeKelas(t && t.kelas)
    });
  });
  return out;
}
