// Test logika murni Rapor Siswa (lib/rapor.js).
// Jalankan: node test_rapor.mjs
import {
  deskripsiOtomatis, mapelUntukKelas, barisRapor,
  normalisasiKehadiran, kehadiranSiswa, catatanWaliSiswa, simpanKelengkapan, rataRapor,
  simpanDeskripsiMapel, deskripsiMapelTersimpan, kunciDeskripsi,
  semesterDalamScope, semesterLabel
} from './src/lib/rapor.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const data = {
  sekolah: { nama: 'SD Contoh', bobotNilai: { harian: 50, pts: 30, pas: 20 } },
  siswa: [
    { id: 's1', nama: 'Ahmad Fauzi', kelas: '1', nisn: '111', nis: '1001' },
    { id: 's2', nama: 'Budi Santoso', kelas: '1', nisn: '222', nis: '1002' }
  ],
  guru: [
    { id: 'w1', nama: 'Wali Satu', jenis: 'wali_kelas', kelas: '1' },
    { id: 'g1', nama: 'Guru MTK', jenis: 'guru_mapel', kelas: '', mapelId: 'm4' }
  ],
  mapel: [
    { id: 'm4', nama: 'Matematika', kkm: 70, kelompok: 'A', guruId: 'g1' },
    { id: 'm3', nama: 'Bahasa Indonesia', kkm: 70, kelompok: 'A', guruId: 'w1' },
    { id: 'm9', nama: 'Mapel Bebas', kkm: 70, kelompok: 'B', guruId: '' }
  ],
  nilai: {
    harian: { 's1_m4': { nilai: [80, 90] }, 's2_m4': { nilai: [60] } },
    pts: { 's1_m4': { nilai: [100] }, 's2_m4': { nilai: [50] } },
    pas: { 's1_m4': { nilai: [70] }, 's2_m4': { nilai: [40] } }
  },
  ekstrakurikuler: [{ nama: 'Pramuka', nilai: 'Baik' }]
};

// --- deskripsi otomatis ---
ok('deskripsi tuntas menyebut KKM & nilai',
  /telah mencapai ketuntasan.*Matematika.*87.*KKM 70/.test(deskripsiOtomatis(data.siswa[0], data.mapel[0], 87)));
ok('deskripsi belum tuntas menyebut pendampingan',
  /perlu pendampingan.*54.*KKM 70/.test(deskripsiOtomatis(data.siswa[1], data.mapel[0], 54)));
ok('deskripsi tanpa nilai jujur',
  /belum memiliki nilai/.test(deskripsiOtomatis(data.siswa[0], data.mapel[0], 0)));

// --- mapel per kelas (dari Peta Mapel) ---
ok('mapel kelas 1 = mapel berpemilik + mapel tanpa guru',
  eq(mapelUntukKelas(data, '1', ['1']).map(m => m.id).sort(), ['m3', 'm4', 'm9']));
ok('kelas 6: spesialis semua kelas + mapel tanpa guru',
  eq(mapelUntukKelas(data, '6', ['6']).map(m => m.id), ['m4', 'm9']));
ok('tanpa guru pengampu sama sekali -> fallback semua mapel',
  mapelUntukKelas({ guru: [], mapel: data.mapel }, '6', ['6']).length === 3);

// --- baris rapor ---
const rows = barisRapor(data, data.siswa[0], '1', ['1']);
const mtk = rows.find(r => r.mapel.id === 'm4');
ok('nilai akhir Ahmad MTK = 87', mtk && mtk.nilaiAkhir === 87);
ok('status Ahmad Tuntas', mtk && mtk.status === 'Tuntas' && mtk.predikat === 'A');
const rowsBudi = barisRapor(data, data.siswa[1], '1', ['1']);
const mtkB = rowsBudi.find(r => r.mapel.id === 'm4');
ok('nilai akhir Budi MTK = 53', mtkB && mtkB.nilaiAkhir === 53);
ok('status Budi Belum Tuntas', mtkB && mtkB.status === 'Belum Tuntas');
ok('rata-rata rapor dihitung', rataRapor(rows) >= 0 && rataRapor([]) === 0);

// --- kehadiran & catatan ---
ok('normalisasi: negatif/teks busuk -> 0',
  eq(normalisasiKehadiran({ sakit: -2, izin: 'x', alpa: '3' }), { sakit: 0, izin: 0, alpa: 3 }));
ok('default kehadiran kosong',
  eq(kehadiranSiswa(data, 's1'), { sakit: 0, izin: 0, alpa: 0 }));
ok('default catatan kosong', catatanWaliSiswa(data, 's1') === '');

const next = simpanKelengkapan(data, 's1', { kehadiran: { sakit: 2, izin: 1, alpa: 0 }, catatan: '  Bagus sekali. ' });
ok('simpan kelengkapan: kehadiran tersimpan', eq(kehadiranSiswa(next, 's1'), { sakit: 2, izin: 1, alpa: 0 }));
ok('simpan kelengkapan: catatan tertrim', catatanWaliSiswa(next, 's1') === 'Bagus sekali.');
ok('data asli tidak berubah',
  eq(kehadiranSiswa(data, 's1'), { sakit: 0, izin: 0, alpa: 0 }) && catatanWaliSiswa(data, 's1') === '');
ok('siswa lain tidak tersentuh', eq(kehadiranSiswa(next, 's2'), { sakit: 0, izin: 0, alpa: 0 }));

// --- deskripsi manual per mapel ---
ok('kunci deskripsi', kunciDeskripsi('s1', 'm4') === 's1_m4');
const withDesc = simpanDeskripsiMapel(data, 's1', 'm4', '  Deskripsi manual  ');
ok('deskripsi tersimpan tertrim', deskripsiMapelTersimpan(withDesc, 's1', 'm4') === 'Deskripsi manual');
const rowMtk = barisRapor(withDesc, data.siswa[0], '1', ['1']).find(r => r.mapel.id === 'm4');
ok('deskripsi manual menang di baris rapor', rowMtk.deskripsi === 'Deskripsi manual');
ok('draf otomatis tetap tersedia', /telah mencapai ketuntasan/.test(rowMtk.deskripsiOtomatis));
ok('deskripsi siswa lain tidak tersentuh', deskripsiMapelTersimpan(withDesc, 's2', 'm4') === '');
const cleared = simpanDeskripsiMapel(withDesc, 's1', 'm4', '   ');
ok('deskripsi kosong menghapus simpanan', deskripsiMapelTersimpan(cleared, 's1', 'm4') === '');
ok('data asli tidak berubah', deskripsiMapelTersimpan(data, 's1', 'm4') === '');

// --- scope semester: sementara hanya Semester 1 (Ganjil) ---
ok('semester: Ganjil tetap', semesterDalamScope('Ganjil') === 'Ganjil');
ok('semester: Genap ditahan ke Ganjil', semesterDalamScope('Genap') === 'Ganjil');
ok('semester: kosong -> Ganjil', semesterDalamScope('') === 'Ganjil' && semesterDalamScope(null) === 'Ganjil');
ok('semester: label panjang', semesterLabel('Ganjil') === 'Semester 1 (Ganjil)' && semesterLabel('Genap') === 'Semester 1 (Ganjil)');

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
