// Logika murni Peta Mapel — tampilan pemetaan mapel per kelas.
//
// Peta Mapel TIDAK punya data sendiri: isinya diturunkan dari entry
// "Input Mapel" + Data Guru, yaitu:
//   - mapel yang diinput wali kelas (subjects.guruId = id wali) muncul di
//     kelas-kelas yang diampu wali tersebut (teachers.kelas / teacher_kelas),
//   - mapel yang diampu guru mapel (teachers.mapelId, atau subjects.guruId
//     menunjuk guru mapel tsb) muncul di kelas-kelas yang diajar gurunya;
//     guru mapel tanpa kelas khusus mengajar semua kelas, jadi mapelnya
//     muncul di semua card.
// Mapel tanpa guru pengampu tidak muncul di card mana pun.
//
// Fase mengikuti kurikulum SD: A = kelas 1-2, B = kelas 3-4, C = kelas 5-6.

export function faseOfKelas(kelas) {
  const n = parseInt(kelas, 10);
  if (n >= 1 && n <= 2) return 'A';
  if (n >= 3 && n <= 4) return 'B';
  if (n >= 5 && n <= 6) return 'C';
  return '';
}

export function faseLabel(kelas) {
  const f = faseOfKelas(kelas);
  if (f === 'A') return 'Fase A';
  if (f === 'B') return 'Fase B';
  if (f === 'C') return 'Fase C';
  return '-';
}

/** Kelas-kelas yang diampu satu guru: dari guru.kelas ("1,3" atau [1,3]). */
function kelasOfGuru(g) {
  if (!g) return [];
  if (Array.isArray(g.kelas)) return g.kelas.map(String).map(s => s.trim()).filter(Boolean);
  if (typeof g.kelas === 'string') return g.kelas.split(',').map(s => s.trim()).filter(Boolean);
  return [];
}

/**
 * Susun peta per kelas dari data aplikasi ({ guru, mapel } bentuk /api/data).
 * @returns daftar per kelas (urutan kelasList):
 *   { kelas, fase, waliNama, mapels: [{ id, nama, kkm, kelompok, guruId, guruNama }] }
 */
export function buildPetaMapel(data, kelasList = []) {
  const guruList = (data && data.guru) || [];
  const mapelList = (data && data.mapel) || [];
  const guruById = new Map(guruList.map(g => [String(g.id), g]));

  // Guru pengampu satu mapel: pemilik entry (subjects.guruId), lalu guru yang
  // penugasannya memuat mapel ini (mapelIds), lalu teachers.mapelId (lama).
  const ownerOf = (m) => {
    if (m.guruId && guruById.has(String(m.guruId))) return guruById.get(String(m.guruId));
    return guruList.find(x => Array.isArray(x.mapelIds) && x.mapelIds.map(String).includes(String(m.id)))
      || guruList.find(x => x.mapelId && String(x.mapelId) === String(m.id))
      || null;
  };
  const ownerByMapel = new Map(mapelList.map(m => [String(m.id), ownerOf(m)]));

  return (kelasList || []).map((k) => {
    const kelas = String(k);
    const wali = guruList.find(g =>
      (g.jenis === 'wali_kelas' || g.waliKelas === true) && kelasOfGuru(g).indexOf(kelas) >= 0) || null;
    const mapels = mapelList
      .filter((m) => {
        const owner = ownerByMapel.get(String(m.id));
        // Belum ada guru pengampu: tetap tampil di semua kelas agar mapel
        // hasil input tidak hilang diam-diam dari peta.
        if (!owner) return true;
        // Mapel yang tercatat di penugasan guru (mapelIds) dianggap berlaku
        // semua kelas: kontrak data.guru lama tidak membedakan kelas per mapel.
        if (Array.isArray(owner.mapelIds) && owner.mapelIds.map(String).includes(String(m.id))) return true;
        const oc = kelasOfGuru(owner);
        // Guru mapel tanpa kelas khusus mengajar semua kelas.
        if (owner.jenis === 'guru_mapel' && oc.length === 0) return true;
        return oc.indexOf(kelas) >= 0;
      })
      .map(m => {
        const owner = ownerByMapel.get(String(m.id));
        return { ...m, guruId: (owner && owner.id) || m.guruId || '', guruNama: owner ? (owner.nama || '') : '' };
      });
    return { kelas, fase: faseOfKelas(kelas), waliNama: wali ? (wali.nama || '') : '', mapels };
  });
}
