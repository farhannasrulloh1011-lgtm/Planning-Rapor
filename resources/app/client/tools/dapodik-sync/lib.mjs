// ============================================================================
// Logika murni konektor Dapodik -> PLAR.
//
// Dipisah dari CLI (dapodik-sync.mjs) supaya pemetaan data bisa diuji tanpa
// jaringan maupun server Dapodik (lihat test.mjs).
//
// Bentuk respons web service Dapodik antar versi bisa berbeda (array langsung,
// {data:[...]}, {rows:[...]}, atau kunci lain). Semua fungsi di sini dibuat
// toleran: toArray() mencari array-nya, pick() mencari nama field alternatif.
// ============================================================================

/** Ambil array data dari respons Dapodik berbentuk apa pun. */
export function toArray(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (typeof v === 'object') {
    for (const k of ['data', 'rows', 'result', 'records']) if (Array.isArray(v[k])) return v[k];
    const first = Object.values(v).find(Array.isArray);
    if (first) return first;
  }
  return [];
}

/** Nilai pertama yang tidak kosong dari daftar nama field alternatif. */
export function pick(o, keys, dflt = '') {
  if (!o || typeof o !== 'object') return dflt;
  for (const k of keys) {
    const v = o[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return dflt;
}

const digits = (v) => String(v == null ? '' : v).replace(/\D/g, '');
const oneLine = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

/** Kelas (1-6) dari satu baris rombel Dapodik. */
export function kelasDariRombel(r) {
  const tingkat = digits(pick(r, ['tingkat_pendidikan_id', 'tingkat', 'tingkat_pendidikan']));
  if (tingkat) return tingkat.slice(0, 2);
  const nama = oneLine(pick(r, ['nama', 'nm_kelas', 'nama_rombel']));
  const m = nama.match(/\d+/);
  return m ? String(parseInt(m[0], 10)) : '';
}

/** Peta rombongan_belajar_id -> kelas dari daftar rombel Dapodik. */
export function rombelKelasMap(rombelList) {
  const map = new Map();
  (rombelList || []).forEach((r) => {
    const id = String(pick(r, ['rombongan_belajar_id', 'id_rombel', 'id']));
    if (id) map.set(id, kelasDariRombel(r));
  });
  return map;
}

/** Satu siswa Dapodik -> baris siswa PLAR (kontrak /api/data). */
export function mapSiswa(pd, kelasMap) {
  const rombel = String(pick(pd, ['rombongan_belajar_id', 'id_rombel', 'rombongan_belajar']));
  const kelas = (kelasMap && kelasMap.get(rombel)) || digits(pick(pd, ['tingkat_pendidikan_id'])) || '';
  return {
    dapodikId: String(pick(pd, ['peserta_didik_id', 'id_peserta_didik', 'id'])),
    nama: oneLine(pick(pd, ['nama', 'nm_siswa', 'nama_siswa', 'nama_lengkap'])),
    nis: oneLine(pick(pd, ['nipd', 'nis', 'no_induk', 'nis_local'])),
    nisn: oneLine(pick(pd, ['nisn'])),
    kelas,
    jk: oneLine(pick(pd, ['jenis_kelamin', 'jk'])).charAt(0).toUpperCase(),
    tempatLahir: oneLine(pick(pd, ['tempat_lahir'])),
    tglLahir: oneLine(pick(pd, ['tanggal_lahir', 'tgl_lahir'])),
    agama: oneLine(pick(pd, ['agama_id_str', 'agama', 'nama_agama'])),
    alamat: oneLine(pick(pd, ['alamat_jalan', 'alamat', 'alamat_siswa'])),
    ayah: oneLine(pick(pd, ['nama_ayah', 'nm_ayah', 'ayah'])),
    ibu: oneLine(pick(pd, ['nama_ibu', 'nm_ibu', 'ibu']))
  };
}

/** Jenis guru PLAR dari teks jenis PTK Dapodik. */
export function guruJenis(jenisPtk) {
  return /guru kelas|wali kelas/i.test(String(jenisPtk || '')) ? 'wali_kelas' : 'guru_mapel';
}

/** Satu GTK Dapodik -> baris guru PLAR. */
export function mapGuru(gtk) {
  const jenisPtk = oneLine(pick(gtk, ['jenis_ptk_id_str', 'jenis_ptk', 'nama_jenis_ptk']));
  return {
    dapodikId: String(pick(gtk, ['ptk_id', 'id_ptk', 'id'])),
    nama: oneLine(pick(gtk, ['nama', 'nm_ptk', 'nama_ptk'])),
    nip: oneLine(pick(gtk, ['nip', 'nuptk'])),
    jenisPtk,
    jenis: guruJenis(jenisPtk)
  };
}

/** Baris CSV dari daftar objek (kolom sesuai header). */
export function toCsv(headers, rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [headers.map(esc).join(',')]
    .concat((rows || []).map(r => headers.map(h => esc(r[h])).join(',')))
    .join('\r\n') + '\r\n';
}

// Header CSV mengikuti alias yang dikenali PLAR (xlsx.js SISWA_SPEC), jadi
// file hasilnya bisa langsung diimpor di menu Data Siswa.
export const SISWA_HEADERS = ['Nama', 'NIPD', 'NISN', 'Rombel Saat Ini', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Agama', 'Alamat', 'Data Ayah', 'Data Ibu'];
export const GURU_HEADERS = ['Nama', 'NIP', 'Jenis PTK', 'Jenis'];

export function siswaCsvRows(mapped) {
  return (mapped || []).map(s => ({
    'Nama': s.nama, 'NIPD': s.nis, 'NISN': s.nisn, 'Rombel Saat Ini': s.kelas, 'JK': s.jk,
    'Tempat Lahir': s.tempatLahir, 'Tanggal Lahir': s.tglLahir, 'Agama': s.agama,
    'Alamat': s.alamat, 'Data Ayah': s.ayah, 'Data Ibu': s.ibu
  }));
}

export function guruCsvRows(mapped) {
  return (mapped || []).map(g => ({
    'Nama': g.nama, 'NIP': g.nip, 'Jenis PTK': g.jenisPtk, 'Jenis': g.jenis
  }));
}
