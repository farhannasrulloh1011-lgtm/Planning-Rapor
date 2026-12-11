// Logika murni kepemilikan mapel.
//
// Aturan: satu baris mapel (subjects) milik SATU guru (subjects.guru_id).
// Hanya pemiliknya (wali kelas / guru mapel yang menginput) yang boleh
// mengubah atau menghapusnya; staf (operator/kepsek) boleh mengelola semua.
// Guru lain tidak boleh menimpa mapel di kelas lain.
//
// Dipakai lib/db.js (saveMapel) dan halaman Mapel/GuruMapel supaya UI dan
// penulisan data memakai aturan yang sama. Murni, mudah diuji.

/** id guru (teachers.id) dari objek user login, atau '' bila belum tertaut. */
export function guruIdDariUser(user) {
  if (!user) return '';
  let ga = user.guru_access || {};
  if (typeof ga === 'string') { try { ga = JSON.parse(ga); } catch (e) { ga = {}; } }
  if (ga.teacher_id) return String(ga.teacher_id);
  const uname = String(user.username || '');
  return uname.startsWith('guru_') ? uname.slice(5) : '';
}

/** true bila pengguna boleh mengubah mapel ini. Staf selalu boleh. */
export function bolehUbahMapel(m, guruId, isStaff) {
  if (isStaff) return true;
  const gid = String(guruId || '');
  if (!gid) return false;
  return String((m && m.guruId) || '') === gid;
}

/**
 * Rencana penulisan mapel: { upsert: [...], hapus: [id, ...] }.
 *
 * - Staf: semua mapel masuk seperti biasa; yang tidak ada di daftar dihapus.
 * - Guru: hanya mapel miliknya yang ditulis/dihapus. Mapel baru dipaksa
 *   memakai guruId miliknya. Mapel guru lain diabaikan sepenuhnya.
 *
 * @param existing baris lama [{ id, guruId }] (guruId dari subjects.guru_id)
 * @param incoming mapel dari payload [{ id, nama, kkm, kelompok, guruId }]
 */
export function rencanaSimpanMapel({ existing = [], incoming = [], guruId = '', isStaff = false }) {
  const lama = new Map((existing || []).map(m => [String(m.id), m]));
  const daftar = new Set((incoming || []).map(m => String(m.id)));
  const upsert = [];
  const hapus = [];

  (incoming || []).forEach((m) => {
    const id = String((m && m.id) || '');
    if (!id) return;
    const asli = lama.get(id);
    if (!asli) {
      // Mapel baru: guru hanya boleh membuat atas namanya sendiri.
      if (isStaff) upsert.push({ ...m, guruId: m.guruId || '' });
      else if (guruId) upsert.push({ ...m, guruId: String(guruId) });
      return;
    }
    if (bolehUbahMapel(asli, guruId, isStaff)) {
      upsert.push({ ...m, guruId: isStaff ? (m.guruId || '') : String(guruId) });
    }
    // selain itu: milik guru lain -> dilewati, tidak ditimpa
  });

  (existing || []).forEach((m) => {
    if (daftar.has(String(m.id))) return;
    if (bolehUbahMapel(m, guruId, isStaff)) hapus.push(String(m.id));
  });

  return { upsert, hapus };
}
