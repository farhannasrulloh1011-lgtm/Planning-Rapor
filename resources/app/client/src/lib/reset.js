// Logika murni untuk fitur "Reset PLAR".
//
// Reset mengosongkan data sekolah agar bisa mulai dari nol tanpa install
// ulang. Bagian yang AMAN untuk diuji tanpa database ada di sini:
//  - menyusun patch app_data sekolah (pertahankan profil/pengaturan atau
//    tidak),
//  - merangkum jumlah data yang akan terhapus untuk ditampilkan ke user.

/** Kunci app_data yang isinya milik data (ikut dihapus saat reset). */
export const KUNCI_DATA_APPDATA = ['petaMapel', 'kehadiran', 'catatanWali', 'deskripsiMapel'];

/**
 * Patch untuk kolom schools saat reset.
 * - includeProfile true  -> app_data dikosongkan total (profil & pengaturan
 *   kembali default).
 * - includeProfile false -> hanya kunci data yang dibuang; profil sekolah,
 *   bobot nilai, dan pengaturan lain tetap.
 * Tidak mengubah objek asli.
 */
export function patchResetSekolah({ appData, includeProfile = false }) {
  if (includeProfile) return { app_data: {} };
  const ad = appData || {};
  const sekolah = { ...(ad.sekolah || {}) };
  KUNCI_DATA_APPDATA.forEach(k => { delete sekolah[k]; });
  return { app_data: { ...ad, sekolah } };
}

/** Jumlah entri nilai (semua jenis) pada objek nilai PLAR. */
export function hitungEntriNilai(nilai) {
  return Object.values(nilai || {}).reduce((n, jenis) => n + Object.keys(jenis || {}).length, 0);
}

/** Ringkasan singkat data yang akan dikosongkan (untuk konfirmasi UI). */
export function ringkasReset(data) {
  const d = data || {};
  return [
    { label: 'Siswa', jumlah: (d.siswa || []).length },
    { label: 'Guru', jumlah: (d.guru || []).length },
    { label: 'Mapel', jumlah: (d.mapel || []).length },
    { label: 'Entri nilai', jumlah: hitungEntriNilai(d.nilai) }
  ];
}
