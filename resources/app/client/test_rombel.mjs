// Test logika murni plotting kelas (lib/rombel.js).
// Jalankan: node test_rombel.mjs
import { urutKelas, hitungPerKelas, tanpaKelas, kelompokkanSiswa } from './src/lib/rombel.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- urutKelas ---
ok('urut: angka dulu lalu kelas lain',
  eq(urutKelas(['3', '1A', '2', '1', '2B']), ['1', '2', '3', '1A', '2B']));
ok('urut: duplikat & kosong dibuang', eq(urutKelas(['2', '2', '', null, ' 1 ']), ['1', '2']));
ok('urut: list kosong', eq(urutKelas(null), []));

// --- hitungPerKelas ---
const siswa = [
  { id: 'a', nama: 'Andi', kelas: '1' },
  { id: 'b', nama: 'Budi', kelas: '1' },
  { id: 'c', nama: 'Citra', kelas: '2' },
  { id: 'd', nama: 'Dewi', kelas: '' }
];
ok('hitung per kelas', eq(hitungPerKelas(siswa), { '1': 2, '2': 1 }));
ok('tanpa kelas', eq(tanpaKelas(siswa).map(s => s.id), ['d']));

// --- kelompokkanSiswa ---
const grup = kelompokkanSiswa([
  ...siswa,
  { id: 'e', nama: 'Ani', kelas: '2' },
  { id: 'f', nama: 'Zaki', kelas: '1A' }
]);
ok('kelompok: jumlah kelas', grup.length === 3);
ok('kelompok: urutan kelas', eq(grup.map(g => g.kelas), ['1', '2', '1A']));
ok('kelompok: anggota terurut nama',
  eq(grup.find(g => g.kelas === '1').siswa.map(s => s.nama), ['Andi', 'Budi']));
ok('kelompok: kelas non-angka ikut tampil',
  eq(grup.find(g => g.kelas === '1A').siswa.map(s => s.id), ['f']));
ok('kelompok: siswa tanpa kelas tidak masuk grup', grup.every(g => g.siswa.every(s => s.kelas)));
ok('kelompok: kosong -> []', eq(kelompokkanSiswa([]), []));
ok('kelompok: data asli tidak diubah',
  siswa[0].kelas === '1' && siswa[0].nama === 'Andi');

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
