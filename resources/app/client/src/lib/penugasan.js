// Logika murni pemisahan AKUN vs PENUGASAN (pola e-Rapor).
//
// Akun (users) hanya menentukan siapa yang login dan peran dasarnya
// (operator/kepsek/guru). Penugasan disimpan terpisah di tabel `penugasan`:
//   { teacher_id, jenis: 'wali_kelas' | 'guru_mapel', kelas, mapel_id, semester }
// - wali kelas : satu baris per kelas yang dibina
// - guru mapel : satu baris per mapel yang diampu (kelas boleh kosong = semua)
//
// Halaman lama tetap memakai bentuk `data.guru` (id, kelas, jenis, mapelId).
// Fungsi di sini menjembatani kedua bentuk itu, dan bisa diuji tanpa React.

export const JENIS_PENUGASAN = ['wali_kelas', 'guru_mapel'];

/** Semua id mapel milik satu entri guru: mapelIds (baru) atau mapelId (lama). */
function daftarMapel(g) {
  const arr = (g && Array.isArray(g.mapelIds)) ? g.mapelIds : [];
  const ids = arr.length ? arr : (g && g.mapelId ? [g.mapelId] : []);
  return [...new Set(ids.map(x => String(x || '').trim()).filter(Boolean))];
}

/** Ringkasan penugasan satu guru untuk badge UI: { wali: [kelas], mapel: [id] }. */
export function ringkasPenugasan(g) {
  const wali = String((g && g.kelas) || '').split(',').map(k => k.trim()).filter(Boolean);
  return { wali: [...new Set(wali)], mapel: daftarMapel(g) };
}

/** Seragamkan satu baris penugasan (menerima snake_case maupun camelCase). */
export function normalizeAssignment(a) {
  const src = a || {};
  return {
    teacher_id: String(src.teacher_id ?? src.teacherId ?? ''),
    jenis: src.jenis === 'guru_mapel' ? 'guru_mapel' : 'wali_kelas',
    kelas: String(src.kelas ?? '').trim(),
    mapel_id: String(src.mapel_id ?? src.mapelId ?? '').trim(),
    semester: String(src.semester ?? '').trim()
  };
}

/**
 * Pecah satu daftar guru bentuk lama menjadi baris penugasan.
 * Wali kelas dengan "1,2" menghasilkan dua baris; guru mapel satu baris
 * per mapel (kelas dibiarkan apa adanya, biasa kosong = semua kelas).
 */
export function assignmentsFromGuru(guru) {
  const out = [];
  (guru || []).forEach((g) => {
    const teacherId = String((g && g.id) || '');
    if (!teacherId) return;
    if (g.jenis === 'guru_mapel') {
      const mapelIds = daftarMapel(g);
      if (!mapelIds.length) out.push({ teacher_id: teacherId, jenis: 'guru_mapel', kelas: String(g.kelas || '').trim(), mapel_id: '', semester: '' });
      mapelIds.forEach(mid => out.push({ teacher_id: teacherId, jenis: 'guru_mapel', kelas: String(g.kelas || '').trim(), mapel_id: mid, semester: '' }));
      return;
    }
    const kelasArr = String(g.kelas || '').split(',').map(k => k.trim()).filter(Boolean);
    if (!kelasArr.length) {
      out.push({ teacher_id: teacherId, jenis: 'wali_kelas', kelas: '', mapel_id: '', semester: '' });
    } else {
      kelasArr.forEach(k => out.push({ teacher_id: teacherId, jenis: 'wali_kelas', kelas: k, mapel_id: '', semester: '' }));
    }
    // Guru yang merangkap wali + guru mapel: kontrak lama hanya menyimpan
    // satu `jenis`, jadi penugasan mapelnya ikut ditulis supaya tidak hilang.
    daftarMapel(g).forEach(mid => {
      out.push({ teacher_id: teacherId, jenis: 'guru_mapel', kelas: '', mapel_id: mid, semester: '' });
    });
  });
  return out;
}

/** Kelompokkan penugasan per guru: { teacherId: [assignment, ...] }. */
function groupByTeacher(assignments) {
  const by = {};
  (assignments || []).forEach((a) => {
    const n = normalizeAssignment(a);
    if (!n.teacher_id) return;
    (by[n.teacher_id] = by[n.teacher_id] || []).push(n);
  });
  return by;
}

/**
 * Bangun `data.guru` (kontrak lama) dari baris teachers + penugasan.
 *
 * Penugasan menang bila ada; guru yang belum punya penugasan jatuh ke
 * kolom lama (teachers.jenis/mapel_id dan teacher_kelas) sehingga data
 * sebelum migrasi tetap tampil sama.
 *
 * @param teachers baris tabel teachers ({id, nama, nip, jenis, mapel_id, jumlah_siswa})
 * @param assignments baris penugasan (boleh kosong/null)
 * @param kelasByTeacher { teacherId: ['1','2'] } dari teacher_kelas (warisan)
 */
export function guruFromTeachers(teachers, assignments, kelasByTeacher) {
  const by = groupByTeacher(assignments);
  return (teachers || []).map((t) => {
    const asg = by[String(t.id)] || [];
    const wali = asg.filter(a => a.jenis === 'wali_kelas');
    const mapel = asg.filter(a => a.jenis === 'guru_mapel');
    const legacyKelas = (kelasByTeacher && kelasByTeacher[t.id]) || [];

    const kelasArr = wali.length
      ? [...new Set(wali.map(a => a.kelas).filter(Boolean))]
      : legacyKelas;
    const jenis = wali.length ? 'wali_kelas'
      : mapel.length ? 'guru_mapel'
        : (t.jenis || 'wali_kelas');
    const mapelIds = [...new Set(mapel.map(a => a.mapel_id).filter(Boolean))];
    const legacyMapel = t.mapel_id ? [t.mapel_id] : [];

    return {
      id: t.id, nama: t.nama, nip: t.nip,
      userId: t.user_id || '',
      kelas: kelasArr.join(','),
      waliKelas: jenis === 'wali_kelas',
      jenis, mapelId: mapelIds.length ? mapelIds[0] : (legacyMapel[0] || ''),
      mapelIds: mapelIds.length ? mapelIds : legacyMapel,
      jumlahSiswa: t.jumlah_siswa || 0
    };
  });
}

/**
 * Turunkan `users.guru_access` untuk satu guru dari penugasannya.
 * Mengembalikan null bila guru belum punya penugasan (pemanggil memakai
 * nilai lama). Bila guru merangkap wali + mapel, `jenis` diambil wali
 * (lebih membatasi data yang terlihat); daftar mapel tetap diekspos lewat
 * `mapel_ids`.
 */
export function guruAccessFromAssignments(assignments, teacherId) {
  const asg = (assignments || [])
    .map(normalizeAssignment)
    .filter(a => String(a.teacher_id) === String(teacherId));
  if (!asg.length) return null;
  const wali = asg.filter(a => a.jenis === 'wali_kelas');
  const mapel = asg.filter(a => a.jenis === 'guru_mapel');
  const out = {
    teacher_id: String(teacherId),
    jenis: wali.length ? 'wali_kelas' : 'guru_mapel'
  };
  // Hanya isi yang benar-benar ada. Field kosong sengaja TIDAK ditulis
  // (bukan []), supaya penggabungan dengan guru_access tersimpan tidak
  // menghapus kelas/mapel lama hanya karena penugasannya belum lengkap.
  const kelas = [...new Set(wali.map(a => a.kelas).filter(Boolean))];
  if (kelas.length) out.kelas = kelas;
  const mapelIds = [...new Set(mapel.map(a => a.mapel_id).filter(Boolean))];
  if (mapelIds.length) out.mapel_ids = mapelIds;
  return out;
}

/**
 * Gabungkan mapel milik guru dari dua sumber:
 *  - penugasan (mapelIds/mapelId pada data.guru), dan
 *  - subjects.guru_id (mapel yang diinput guru sendiri lewat Input Mapel).
 * Dipakai saat memuat data agar Input Mapel langsung terlihat di dashboard
 * admin/wali (Data Guru, monitoring) tanpa perlu mengubah tabel penugasan.
 * Mengembalikan daftar guru BARU; mapelId tetap mapel pertama (kontrak lama).
 */
export function gabungMapelGuru(guruList, mapelList) {
  const byGuru = {};
  (mapelList || []).forEach((m) => {
    if (!m || !m.guruId) return;
    const k = String(m.guruId);
    (byGuru[k] = byGuru[k] || []).push(String(m.id));
  });
  return (guruList || []).map((g) => {
    const asal = Array.isArray(g.mapelIds) ? g.mapelIds : (g.mapelId ? [g.mapelId] : []);
    const ids = [...new Set([...asal, ...(byGuru[String(g.id)] || [])])];
    return { ...g, mapelIds: ids, mapelId: ids[0] || '' };
  });
}
