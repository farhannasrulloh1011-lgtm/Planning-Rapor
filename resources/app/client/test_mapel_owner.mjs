// Test logika murni kepemilikan mapel (lib/mapel.js).
// Jalankan: node test_mapel_owner.mjs
import { guruIdDariUser, bolehUbahMapel, rencanaSimpanMapel } from './src/lib/mapel.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- guruIdDariUser ---
ok('user: teacher_id di guru_access', guruIdDariUser({ guru_access: { teacher_id: 't1' } }) === 't1');
ok('user: guru_access string JSON', guruIdDariUser({ guru_access: '{"teacher_id":"t2"}' }) === 't2');
ok('user: fallback username guru_', guruIdDariUser({ username: 'guru_t3' }) === 't3');
ok('user: slug tanpa tautan -> kosong', guruIdDariUser({ username: 'farhan' }) === '');
ok('user: null -> kosong', guruIdDariUser(null) === '');

// --- bolehUbahMapel ---
ok('staf selalu boleh', bolehUbahMapel({ guruId: 'lain' }, '', true));
ok('pemilik boleh', bolehUbahMapel({ guruId: 't1' }, 't1', false));
ok('guru lain tidak boleh', !bolehUbahMapel({ guruId: 't2' }, 't1', false));
ok('mapel tanpa guru tidak boleh oleh guru', !bolehUbahMapel({ guruId: '' }, 't1', false));

// --- rencanaSimpanMapel: staf (perilaku lama) ---
const existing = [
  { id: 'm1', guruId: 't1' }, { id: 'm2', guruId: 't2' }, { id: 'm3', guruId: '' }
];
const staf = rencanaSimpanMapel({
  existing, isStaff: true,
  incoming: [{ id: 'm1', nama: 'A', guruId: 't1' }, { id: 'm9', nama: 'Baru', guruId: 't2' }]
});
ok('staf: semua masuk', eq(staf.upsert.map(m => m.id).sort(), ['m1', 'm9']));
ok('staf: yang hilang dihapus', eq(staf.hapus.sort(), ['m2', 'm3']));

// --- rencanaSimpanMapel: guru t1 ---
const g1 = rencanaSimpanMapel({
  existing, guruId: 't1',
  incoming: [
    { id: 'm1', nama: 'A', guruId: 't1' },        // milik sendiri
    { id: 'm2', nama: 'B BERUBAH', guruId: 't2' }, // milik guru lain -> jangan disentuh
    { id: 'm3', nama: 'C', guruId: '' },           // tanpa pemilik -> bukan haknya
    { id: 'm7', nama: 'Baru', guruId: 't2' }       // baru, tapi mengaku milik t2
  ]
});
ok('guru: hanya mapel sendiri + mapel baru atas namanya',
  eq(g1.upsert.map(m => m.id), ['m1', 'm7']));
ok('guru: mapel baru tidak bisa mengaku milik guru lain',
  g1.upsert.find(m => m.id === 'm7').guruId === 't1');
ok('guru: mapel baru dipaksa atas namanya', rencanaSimpanMapel({
  existing: [], guruId: 't1', incoming: [{ id: 'x1', nama: 'X', guruId: 't2' }]
}).upsert[0].guruId === 't1');
ok('guru: tidak menghapus mapel guru lain',
  !g1.hapus.includes('m2') && !g1.hapus.includes('m3'));
const g2 = rencanaSimpanMapel({
  existing, guruId: 't1', incoming: [{ id: 'm1', nama: 'A', guruId: 't1' }]
});
ok('guru: mapel miliknya yang dibuang ikut dihapus', eq(g2.hapus, []));
const g3 = rencanaSimpanMapel({
  existing, guruId: 't1', incoming: []
});
ok('guru: daftar kosong -> hanya mapel sendiri yang dihapus', eq(g3.hapus, ['m1']));
ok('guru: upsert memaksa guruId sendiri',
  rencanaSimpanMapel({ existing, guruId: 't1', incoming: [{ id: 'm1', nama: 'A' }] }).upsert[0].guruId === 't1');
ok('guru tanpa tautan: tidak menulis apa pun',
  rencanaSimpanMapel({ existing, guruId: '', incoming: [{ id: 'm9', nama: 'Baru' }] }).upsert.length === 0);

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
