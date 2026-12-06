// ============================================================================
// DATA READINESS GATE (AGENTS.md §2.5)
//
// "Link akses guru baru bisa dirilis setelah data Sekolah, Rombel, Siswa,
//  dan Mapping Guru-Mapel lengkap di Supabase."
//
// Dipisah dari komponen supaya aturannya bisa dibaca & diuji sendiri.
// Mengembalikan daftar cek + status keseluruhan `ready`.
// ============================================================================

/**
 * @param {object} data  objek data aplikasi (kontrak /api/data)
 * @returns {{ready:boolean, checks:Array<{key:string,label:string,ok:boolean,detail:string}>}}
 */
export function checkReadiness(data) {
  const sekolah = (data && data.sekolah) || {};
  const siswa = (data && data.siswa) || [];
  const mapel = (data && data.mapel) || [];

  // Rombel = rombongan belajar = kelas unik yang benar-benar punya siswa.
  const kelasSet = new Set(
    siswa.map(s => String(s.kelas || '').trim()).filter(Boolean)
  );

  // Mapping guru-mapel: setiap mata pelajaran harus punya guru pengampu.
  // Tanpa ini guru tidak bisa melihat/mengisi nilai mapel tersebut.
  const petakan = mapel.filter(m => m && m.guruId);

  const checks = [
    {
      key: 'sekolah', label: 'Data Sekolah',
      ok: Boolean(sekolah.nama && sekolah.alamat),
      detail: !sekolah.nama ? 'Nama sekolah belum diisi'
        : !sekolah.alamat ? 'Alamat sekolah belum diisi'
        : 'Lengkap'
    },
    {
      key: 'rombel', label: 'Rombel',
      ok: kelasSet.size > 0,
      detail: kelasSet.size > 0
        ? kelasSet.size + ' kelas (' + Array.from(kelasSet).sort().join(', ') + ')'
        : 'Belum ada siswa dengan kelas'
    },
    {
      key: 'siswa', label: 'Siswa',
      ok: siswa.length > 0,
      detail: siswa.length > 0 ? siswa.length + ' siswa' : 'Belum ada siswa'
    },
    {
      key: 'guru_mapel', label: 'Mapping Guru-Mapel',
      ok: mapel.length > 0 && petakan.length === mapel.length,
      detail: !mapel.length ? 'Belum ada mata pelajaran'
        : petakan.length === mapel.length ? petakan.length + '/' + mapel.length + ' mapel terpetakan'
        : (mapel.length - petakan.length) + ' dari ' + mapel.length + ' mapel belum ada guru'
    }
  ];

  return { ready: checks.every(c => c.ok), checks };
}

/** Ringkasan singkat untuk tooltip/teks bantu. */
export function readinessSummary(result) {
  const belum = result.checks.filter(c => !c.ok).map(c => c.label);
  if (!belum.length) return 'Semua data siap.';
  return 'Lengkapi dulu: ' + belum.join(', ') + '.';
}
