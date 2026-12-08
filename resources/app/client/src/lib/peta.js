// Logika murni Peta Mapel — pemetaan mata pelajaran per kelas.
//
// Bentuk data yang disimpan (di dalam objek `sekolah`, sama seperti field
// `kecamatan`): { "1": ["m1", "m3"], "2": [...], ... }
//   kunci  = kelas (string, isi KELAS_LIST)
//   nilai  = daftar id mapel (isi data.mapel) yang diajarkan di kelas itu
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

/** Normalkan data peta mentah menjadi { kelas: [mapelId, ...] } yang bersih:
 *  - kelas di luar daftar dibuang,
 *  - id mapel duplikat / bukan string dibuang,
 *  - bila mapelIds diberikan, id yang tidak dikenal (sudah dihapus) dibuang,
 *  - bila urutanMapel diberikan, tiap daftar diurutkan mengikuti urutan itu.
 */
export function normalizePeta(raw, kelasList = [], mapelIds = null, urutanMapel = null) {
  const valid = mapelIds ? new Set(mapelIds.map(String)) : null;
  const out = {};
  (kelasList || []).forEach((k) => {
    const key = String(k);
    const arr = raw && Array.isArray(raw[key]) ? raw[key] : [];
    const seen = new Set();
    const ids = [];
    arr.forEach((v) => {
      const s = String(v);
      if (!s || seen.has(s)) return;
      if (valid && !valid.has(s)) return;
      seen.add(s);
      ids.push(s);
    });
    if (urutanMapel && urutanMapel.length) {
      const pos = new Map(urutanMapel.map((id, i) => [String(id), i]));
      ids.sort((a, b) => (pos.has(a) ? pos.get(a) : 1e9) - (pos.has(b) ? pos.get(b) : 1e9));
    }
    out[key] = ids;
  });
  return out;
}

/** Kembalikan peta BARU dengan satu mapel dicentang/dihapus di satu kelas. */
export function toggleMapel(peta, kelas, mapelId) {
  const key = String(kelas);
  const id = String(mapelId);
  const cur = Array.isArray((peta || {})[key]) ? [...peta[key]] : [];
  const i = cur.indexOf(id);
  if (i >= 0) cur.splice(i, 1); else cur.push(id);
  return { ...(peta || {}), [key]: cur };
}

/** Kembalikan peta BARU dengan isi satu kelas diganti penuh (ids = semua / []). */
export function setKelasMapel(peta, kelas, ids) {
  return { ...(peta || {}), [String(kelas)]: [...(ids || [])].map(String) };
}

export function countMapel(peta, kelas) {
  const arr = (peta || {})[String(kelas)];
  return Array.isArray(arr) ? arr.length : 0;
}

/** true bila dua peta isinya sama untuk semua kelas dalam daftar. */
export function samePeta(a, b, kelasList = []) {
  const na = normalizePeta(a, kelasList);
  const nb = normalizePeta(b, kelasList);
  return kelasList.every((k) => {
    const x = na[String(k)] || [], y = nb[String(k)] || [];
    return x.length === y.length && x.every((v) => y.indexOf(v) >= 0);
  });
}
