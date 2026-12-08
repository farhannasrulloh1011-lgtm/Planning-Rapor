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

/**
 * Rencanakan akun guru yang harus dibuat.
 *
 * @param teachers          daftar baris teachers ({id, nama}) satu sekolah
 * @param existingUsernames username yang sudah ada (string, atau objek
 *                          {username}) — perbandingan tidak peka huruf besar
 * @returns daftar { teacher_id, username, display_name } yang BELUM punya
 *          akun, unik per username, urutan mengikuti daftar guru.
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
      display_name: nama || username
    });
  });
  return out;
}
