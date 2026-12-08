// Logika murni sinkronisasi akun guru — padanan POST /api/sync-guru-accounts.
//
// Username akun guru hasil sinkron sekarang dari nama guru (slug, mudah
// diingat — mis. "Farhan Nasrulloh Y, S.Ag." -> "farhan-nasrulloh-y-s-ag"),
// dengan akhiran -2, -3, ... bila bentrok. Format lama 'guru_<id guru>'
// tetap dikenali sebagai tanda "sudah tersinkron" supaya akun lama tidak
// terduplikasi; akun baru juga menyimpan guru_access.teacher_id sebagai
// penghubung resminya ke baris teachers.
//
// Dipakai oleh sbSyncGuruAccounts() di lib/db.js; dipisah di sini supaya
// bisa diuji tanpa klien Supabase (lihat test_usersync.mjs).

/** Username gaya lama untuk satu baris teachers. '' bila guru tak ber-id. */
export function guruUsername(teacherId) {
  if (teacherId === null || teacherId === undefined || String(teacherId).trim() === '') return '';
  return 'guru_' + String(teacherId);
}

/** Slug username dari nama guru: huruf kecil, aksen dibuang, selain
 *  [a-z0-9] menjadi '-', dipotong maksimal 48 karakter. '' bila kosong. */
export function slugUsername(name) {
  const s = String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
  return s.slice(0, 48).replace(/-+$/g, '');
}

/** Normalkan kelas guru (array, atau string "1,3" ala data.guru) ke string[]. */
function normalizeKelas(kelas) {
  if (Array.isArray(kelas)) return kelas.map(String).map(s => s.trim()).filter(Boolean);
  if (typeof kelas === 'string') return kelas.split(',').map(s => s.trim()).filter(Boolean);
  return [];
}

/** guru_access user bisa objek (Supabase) atau string JSON (Express). */
function parseGuruAccess(u) {
  let ga = (u && typeof u === 'object') ? u.guru_access : null;
  if (typeof ga === 'string') { try { ga = JSON.parse(ga); } catch (e) { ga = null; } }
  return ga || {};
}

/** Kumpulan id guru yang SUDAH punya akun, dari daftar user yang ada:
 *  - guru_access.teacher_id (format baru), atau
 *  - username gaya lama 'guru_<id guru>'. */
function linkedTeacherIds(existing) {
  const out = new Set();
  (existing || []).forEach((u) => {
    if (!u || typeof u === 'string') {
      const name = String(u || '');
      if (name.toLowerCase().startsWith('guru_')) out.add(name.slice(5));
      return;
    }
    const ga = parseGuruAccess(u);
    if (ga.teacher_id !== undefined && ga.teacher_id !== null && String(ga.teacher_id) !== '') {
      out.add(String(ga.teacher_id));
    }
    if (u.teacher_id !== undefined && u.teacher_id !== null && String(u.teacher_id) !== '') {
      out.add(String(u.teacher_id));
    }
    const name = String(u.username || '');
    if (name.toLowerCase().startsWith('guru_')) out.add(name.slice(5));
  });
  return out;
}

/**
 * Rencanakan akun guru yang harus dibuat.
 *
 * @param teachers daftar baris teachers ({id, nama, jenis, kelas, user_id?})
 *                 satu sekolah; kelas boleh array atau string "1,3".
 * @param existing daftar user yang ada: string username, atau objek
 *                 {id, username, guru_access}.
 * @returns daftar { teacher_id, username, display_name, jenis, kelas } yang
 *          BELUM punya akun, unik per username, urutan mengikuti daftar
 *          guru. Guru yang sudah tersinkron (format lama maupun baru,
 *          lewat guru_access.teacher_id / teachers.user_id) dilewati.
 */
export function planGuruSync(teachers, existing) {
  const list = existing || [];
  const usedNames = new Set();
  const existingIds = new Set();
  list.forEach((u) => {
    const name = typeof u === 'string' ? u : (u && u.username);
    if (name) usedNames.add(String(name).toLowerCase());
    if (u && typeof u === 'object' && u.id) existingIds.add(String(u.id));
  });
  const linked = linkedTeacherIds(list);
  const plannedTeachers = new Set();

  const out = [];
  (teachers || []).forEach((t) => {
    if (!t || t.id === null || t.id === undefined || String(t.id).trim() === '') return;
    const tid = String(t.id);
    if (linked.has(tid) || plannedTeachers.has(tid)) return;
    const tUserId = t.user_id || t.userId;
    if (tUserId && existingIds.has(String(tUserId))) return;

    const nama = String(t.nama || '').trim();
    const base = slugUsername(nama) || guruUsername(tid);
    let candidate = base;
    let n = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      candidate = base + '-' + n;
      n++;
    }
    usedNames.add(candidate.toLowerCase());
    plannedTeachers.add(tid);
    out.push({
      teacher_id: tid,
      username: candidate,
      display_name: nama || candidate,
      jenis: t.jenis === 'guru_mapel' ? 'guru_mapel' : 'wali_kelas',
      kelas: normalizeKelas(t.kelas)
    });
  });
  return out;
}
