// Test logika murni Reset PLAR (lib/reset.js).
// Jalankan: node test_reset.mjs
import { patchResetSekolah, hitungEntriNilai, ringkasReset, KUNCI_DATA_APPDATA } from './src/lib/reset.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- patchResetSekolah: pertahankan profil/pengaturan ---
const appData = {
  tahun: '26/27',
  sekolah: {
    nama: 'SD Contoh', alamat: 'Jl. X', bobotNilai: { harian: 50, pts: 30, pas: 20 },
    petaMapel: { 1: ['m1'] }, kehadiran: { s1: { sakit: 1 } }, catatanWali: { s1: 'baik' }, deskripsiMapel: { s1_m1: 'x' }
  }
};
const patch = patchResetSekolah({ appData });
ok('app_data tetap ada', !!patch.app_data);
ok('profil sekolah dipertahankan', patch.app_data.sekolah.nama === 'SD Contoh' && patch.app_data.sekolah.alamat === 'Jl. X');
ok('pengaturan bobot dipertahankan', eq(patch.app_data.sekolah.bobotNilai, appData.sekolah.bobotNilai));
KUNCI_DATA_APPDATA.forEach(k => ok('kunci data dibuang: ' + k, !(k in patch.app_data.sekolah)));
ok('tahun ajaran dipertahankan', patch.app_data.tahun === '26/27');
ok('objek asli tidak berubah', 'petaMapel' in appData.sekolah);

// --- patchResetSekolah: kosongkan total ---
ok('includeProfile -> app_data kosong', eq(patchResetSekolah({ appData, includeProfile: true }), { app_data: {} }));
ok('appData null aman', eq(patchResetSekolah({ appData: null }), { app_data: { sekolah: {} } }));

// --- hitung / ringkas ---
ok('hitung entri nilai', hitungEntriNilai({ harian: { a: 1, b: 2 }, pts: { c: 3 }, pas: {} }) === 3);
ok('hitung nilai kosong', hitungEntriNilai(null) === 0);
ok('ringkas reset', eq(ringkasReset({ siswa: [1, 2], guru: [1], mapel: [1, 2, 3], nilai: { harian: { x: 1 } } }),
  [{ label: 'Siswa', jumlah: 2 }, { label: 'Guru', jumlah: 1 }, { label: 'Mapel', jumlah: 3 }, { label: 'Entri nilai', jumlah: 1 }]));
ok('ringkas data kosong', ringkasReset(null).every(r => r.jumlah === 0));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
