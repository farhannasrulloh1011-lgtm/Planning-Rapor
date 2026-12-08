// Test logika murni sinkronisasi akun guru (lib/usersync.js).
// Jalankan: node test_usersync.mjs
import { guruUsername, planGuruSync } from './src/lib/usersync.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- guruUsername ---
ok('username guru_', guruUsername('abc123') === 'guru_abc123');
ok('id kosong -> kosong', guruUsername('') === '' && guruUsername(null) === '' && guruUsername(undefined) === '');

// --- planGuruSync ---
ok('tidak ada guru -> tidak ada rencana', eq(planGuruSync([], []), []));
ok('semua guru baru direncanakan',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't2', nama: 'Dua' }], []),
    [{ teacher_id: 't1', username: 'guru_t1', display_name: 'Satu', jenis: 'wali_kelas', kelas: [] },
     { teacher_id: 't2', username: 'guru_t2', display_name: 'Dua', jenis: 'wali_kelas', kelas: [] }]));
ok('yang sudah punya akun dilewati',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't2', nama: 'Dua' }], ['guru_t1']).map(p => p.username),
    ['guru_t2']));
ok('existing sebagai objek {username} diterima',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }], [{ username: 'guru_t1' }]), []));
ok('perbandingan tidak peka huruf besar',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }], ['GURU_T1']), []));
ok('duplikat guru tidak dibuat dua kali',
  planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't1', nama: 'Satu' }], []).length === 1);
ok('guru tanpa id dilewati', eq(planGuruSync([{ nama: 'Tanpa ID' }], []), []));
ok('nama kosong -> display_name username',
  planGuruSync([{ id: 't9', nama: '' }], [])[0].display_name === 'guru_t9');
ok('username lain (operator) tidak ikut terencana',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }], ['admin']).length, 1));
ok('jenis guru_mapel dari data guru dipertahankan',
  planGuruSync([{ id: 't1', nama: 'A', jenis: 'guru_mapel' }], [])[0].jenis === 'guru_mapel');
ok('jenis tak dikenal jatuh ke wali_kelas',
  planGuruSync([{ id: 't1', nama: 'A', jenis: 'aneh' }], [])[0].jenis === 'wali_kelas');
ok('kelas string "1, 3" dipecah',
  eq(planGuruSync([{ id: 't1', nama: 'A', kelas: '1, 3' }], [])[0].kelas, ['1', '3']));
ok('kelas array dinormalkan ke string',
  eq(planGuruSync([{ id: 't1', nama: 'A', kelas: [1, '2'] }], [])[0].kelas, ['1', '2']));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
