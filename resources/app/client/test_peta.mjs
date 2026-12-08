// Test logika murni Peta Mapel (lib/peta.js).
// Jalankan: node test_peta.mjs
import { faseOfKelas, faseLabel, normalizePeta, toggleMapel, setKelasMapel, countMapel, samePeta } from './src/lib/peta.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- faseOfKelas ---
ok('kelas 1 -> A', faseOfKelas('1') === 'A');
ok('kelas 2 -> A', faseOfKelas('2') === 'A');
ok('kelas 3 -> B', faseOfKelas('3') === 'B');
ok('kelas 4 -> B', faseOfKelas('4') === 'B');
ok('kelas 5 -> C', faseOfKelas('5') === 'C');
ok('kelas 6 -> C', faseOfKelas('6') === 'C');
ok('kelas 7 -> kosong', faseOfKelas('7') === '');
ok('kelas x -> kosong', faseOfKelas('x') === '');
ok('label fase B', faseLabel('3') === 'Fase B');

// --- normalizePeta ---
const KELAS = ['1', '2', '3'];
ok('null -> semua kelas kosong', eq(normalizePeta(null, KELAS), { '1': [], '2': [], '3': [] }));
ok('kelas tak dikenal dibuang', eq(normalizePeta({ '9': ['m1'] }, KELAS), { '1': [], '2': [], '3': [] }));
ok('duplikat dibuang', eq(normalizePeta({ '1': ['m1', 'm1', 'm2'] }, KELAS)['1'], ['m1', 'm2']));
ok('id tak dikenal (mapel dihapus) dibuang',
  eq(normalizePeta({ '1': ['m1', 'mX'] }, KELAS, ['m1', 'm2'])['1'], ['m1']));
ok('urutan mengikuti urutan mapel',
  eq(normalizePeta({ '1': ['m2', 'm1'] }, KELAS, ['m1', 'm2'], ['m1', 'm2'])['1'], ['m1', 'm2']));
ok('nilai bukan array -> kosong', eq(normalizePeta({ '1': 'm1' }, KELAS)['1'], []));

// --- toggleMapel (immutability) ---
const p0 = { '1': ['m1'] };
const p1 = toggleMapel(p0, '1', 'm2');
ok('toggle tambah', eq(p1['1'], ['m1', 'm2']) && eq(p0['1'], ['m1']));
const p2 = toggleMapel(p1, '1', 'm1');
ok('toggle hapus', eq(p2['1'], ['m2']));

// --- setKelasMapel / countMapel / samePeta ---
ok('set semua', eq(setKelasMapel(p0, '2', ['m1', 'm2'])['2'], ['m1', 'm2']));
ok('countMapel', countMapel({ '3': ['m1', 'm2'] }, '3') === 2 && countMapel({}, '3') === 0);
ok('samePeta sama (urutan beda)', samePeta({ '1': ['m1', 'm2'] }, { '1': ['m2', 'm1'] }, KELAS));
ok('samePeta beda isi', !samePeta({ '1': ['m1'] }, { '1': ['m2'] }, KELAS));
ok('samePeta kosong vs null', samePeta(null, {}, KELAS));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
