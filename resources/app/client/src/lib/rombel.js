// Logika murni plotting kelas (pengelompokan peserta didik).
//
// Dipakai panel kelas melayang di halaman Data Siswa: mengurutkan nama
// kelas dan mengelompokkan siswa per kelas untuk ditampilkan. Fungsi di
// sini murni (tanpa React) supaya bisa diuji di test_rombel.mjs.
// Nama kelas disimpan sebagai teks apa adanya (mis. '1', '4', '1A').

/** Urutkan nama kelas: angka dulu ('1'..'6'), lalu kelas lain ('1A') di belakang. */
export function urutKelas(list) {
  const angkaMurni = (k) => (/^\d+$/.test(k) ? parseInt(k, 10) : null);
  return [...new Set((list || []).map(k => String(k == null ? '' : k).trim()).filter(Boolean))]
    .sort((a, b) => {
      const na = angkaMurni(a), nb = angkaMurni(b);
      // Kelas angka murni ('1'..'6') selalu di depan.
      if (na !== null && nb !== null) return na - nb;
      if (na !== null) return -1;
      if (nb !== null) return 1;
      // Kelas campuran ('1A', '2B'): urut menurut awalan angka lalu teks.
      const pa = parseInt(a, 10), pb = parseInt(b, 10);
      const va = Number.isFinite(pa), vb = Number.isFinite(pb);
      if (va && vb && pa !== pb) return pa - pb;
      if (va !== vb) return va ? -1 : 1;
      return a.localeCompare(b, 'id');
    });
}

/** Hitung jumlah siswa per kelas: { kelas: jumlah }. */
export function hitungPerKelas(siswa) {
  const out = {};
  (siswa || []).forEach((s) => {
    const k = String((s && s.kelas) || '').trim();
    if (!k) return;
    out[k] = (out[k] || 0) + 1;
  });
  return out;
}

/** Siswa tanpa kelas (kelas kosong). */
export function tanpaKelas(siswa) {
  return (siswa || []).filter(s => !String((s && s.kelas) || '').trim());
}

/**
 * Kelompokkan siswa per kelas, terurut menurut urutKelas dan nama siswa.
 * @returns Array<{ kelas: string, siswa: Array }>
 */
export function kelompokkanSiswa(siswa) {
  const g = {};
  (siswa || []).forEach((s) => {
    const k = String((s && s.kelas) || '').trim();
    if (!k) return;
    (g[k] = g[k] || []).push(s);
  });
  return urutKelas(Object.keys(g)).map(k => ({
    kelas: k,
    siswa: g[k].slice().sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'))
  }));
}
