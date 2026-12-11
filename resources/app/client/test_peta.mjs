// Test logika murni Peta Mapel (lib/peta.js): tampilan diturunkan dari
// entry Input Mapel + Data Guru, bukan data tersendiri.
// Jalankan: node test_peta.mjs
import { faseOfKelas, faseLabel, buildPetaMapel } from './src/lib/peta.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- fase ---
ok('kelas 1 -> A', faseOfKelas('1') === 'A');
ok('kelas 2 -> A', faseOfKelas('2') === 'A');
ok('kelas 3 -> B', faseOfKelas('3') === 'B');
ok('kelas 4 -> B', faseOfKelas('4') === 'B');
ok('kelas 5 -> C', faseOfKelas('5') === 'C');
ok('kelas 6 -> C', faseOfKelas('6') === 'C');
ok('kelas 7 -> kosong', faseOfKelas('7') === '');
ok('label fase B', faseLabel('3') === 'Fase B');

// --- buildPetaMapel dari entry Input Mapel ---
const data = {
  guru: [
    { id: 'w1', nama: 'Wali Satu', jenis: 'wali_kelas', kelas: '1' },
    { id: 's1', nama: 'Spesialis PJOK', jenis: 'guru_mapel', kelas: '', mapelId: 'm8' },
    { id: 's2', nama: 'Spesialis Agama', jenis: 'guru_mapel', kelas: '2', mapelId: 'm1' }
  ],
  mapel: [
    { id: 'm1', nama: 'PAI', kelompok: 'A', guruId: '' },
    { id: 'm2', nama: 'Matematika', kelompok: 'A', guruId: 'w1' },
    { id: 'm8', nama: 'PJOK', kelompok: 'B', guruId: 's1' },
    { id: 'm9', nama: 'Tanpa Guru', kelompok: 'A', guruId: '' }
  ]
};
const peta = buildPetaMapel(data, ['1', '2', '3']);
const ids = (c) => c.mapels.map(m => m.id);

ok('kelas 1: mapel wali + spesialis semua kelas + tanpa guru', eq(ids(peta[0]), ['m2', 'm8', 'm9']));
ok('kelas 2: mapel spesialis kelas 2 + semua kelas + tanpa guru', eq(ids(peta[1]), ['m1', 'm8', 'm9']));
ok('kelas 3: spesialis semua kelas + tanpa guru', eq(ids(peta[2]), ['m8', 'm9']));
ok('mapel tanpa guru tetap tampil di semua kelas (tidak hilang diam-diam)',
  peta.every(c => c.mapels.some(m => m.id === 'm9')));
ok('mapel wali murni hanya di kelas wali', ids(peta[0]).includes('m2') && !ids(peta[1]).includes('m2'));
ok('wali yang mengampu mapel tampil di semua kelas',
  (() => {
    const p = buildPetaMapel({
      guru: [{ id: 'w1', nama: 'W', jenis: 'wali_kelas', kelas: '1', mapelIds: ['m5'] }],
      mapel: [{ id: 'm5', nama: 'IPA', guruId: 'w1' }]
    }, ['1', '2']);
    return p.every(c => c.mapels.some(m => m.id === 'm5'));
  })());
ok('waliNama kelas 1 terisi', peta[0].waliNama === 'Wali Satu');
ok('waliNama kelas 2 kosong', peta[1].waliNama === '');
ok('fase kelas 3 = B', peta[2].fase === 'B');
ok('guruNama mapel spesialis terisi',
  peta[1].mapels.find(m => m.id === 'm1').guruNama === 'Spesialis Agama');
ok('kelas array (angka) pada guru diterima',
  eq(ids(buildPetaMapel(
    { guru: [{ id: 'w9', nama: 'W', jenis: 'wali_kelas', kelas: [1, 2] }],
      mapel: [{ id: 'x1', nama: 'X', guruId: 'w9' }] }, ['1', '2', '3'])[1]), ['x1']));

// --- kosong ---
ok('data kosong -> card kosong tanpa error',
  eq(buildPetaMapel({}, ['1']), [{ kelas: '1', fase: 'A', waliNama: '', mapels: [] }]));
ok('null -> card kosong tanpa error',
  eq(buildPetaMapel(null, ['1'])[0].mapels, []));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
