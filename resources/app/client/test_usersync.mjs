// Test logika murni sinkronisasi akun guru (lib/usersync.js).
// Jalankan: node test_usersync.mjs
import { guruUsername, slugUsername, planGuruSync } from './src/lib/usersync.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- guruUsername (format lama) ---
ok('username guru_ (lama)', guruUsername('abc123') === 'guru_abc123');
ok('id kosong -> kosong', guruUsername('') === '' && guruUsername(null) === '' && guruUsername(undefined) === '');

// --- slugUsername ---
ok('slug nama pendek', slugUsername('Farhan') === 'farhan');
ok('slug nama gelar', slugUsername('Farhan Nasrulloh Y, S.Ag.') === 'farhan-nasrulloh-y-s-ag');
ok('slug spasi & tanda baca', slugUsername('  Agus   Dedi!! ') === 'agus-dedi');
ok('slug aksen dibuang', slugUsername('José Ávila') === 'jose-avila');
ok('slug simbol saja -> kosong', slugUsername('!!!') === '');

// --- planGuruSync: username baru dari slug ---
ok('tidak ada guru -> tidak ada rencana', eq(planGuruSync([], []), []));
ok('username dari slug nama',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't2', nama: 'Dua' }], []),
    [{ teacher_id: 't1', username: 'satu', display_name: 'Satu', jenis: 'wali_kelas', kelas: [] },
     { teacher_id: 't2', username: 'dua', display_name: 'Dua', jenis: 'wali_kelas', kelas: [] }]));
ok('nama sama -> akhiran -2',
  eq(planGuruSync([{ id: 't1', nama: 'Agus' }, { id: 't2', nama: 'Agus' }], []).map(p => p.username),
    ['agus', 'agus-2']));
ok('slug bentrok user lain -> akhiran -2',
  eq(planGuruSync([{ id: 't1', nama: 'Agus' }], ['agus']).map(p => p.username), ['agus-2']));
ok('nama simbol -> fallback guru_<id>',
  planGuruSync([{ id: 't9', nama: '!!!' }], [])[0].username === 'guru_t9');

// --- planGuruSync: yang sudah tersinkron dilewati (format lama & baru) ---
ok('akun lama guru_<id> dilewati',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't2', nama: 'Dua' }], ['guru_t1']).map(p => p.username),
    ['dua']));
ok('akun baru via guru_access.teacher_id dilewati',
  eq(planGuruSync([{ id: 't1', nama: 'Satu' }], [{ username: 'satu', guru_access: { teacher_id: 't1' } }]), []));
ok('akun via teachers.user_id dilewati',
  eq(planGuruSync([{ id: 't1', nama: 'Satu', user_id: 'u9' }], [{ id: 'u9', username: 'bebas' }]), []));
ok('duplikat guru tidak dibuat dua kali',
  planGuruSync([{ id: 't1', nama: 'Satu' }, { id: 't1', nama: 'Satu' }], []).length === 1);
ok('guru tanpa id dilewati', eq(planGuruSync([{ nama: 'Tanpa ID' }], []), []));

// --- planGuruSync: jenis & kelas dari data guru ---
ok('jenis guru_mapel dipertahankan',
  planGuruSync([{ id: 't1', nama: 'A', jenis: 'guru_mapel' }], [])[0].jenis === 'guru_mapel');
ok('jenis tak dikenal jatuh ke wali_kelas',
  planGuruSync([{ id: 't1', nama: 'A', jenis: 'aneh' }], [])[0].jenis === 'wali_kelas');
ok('kelas string "1, 3" dipecah',
  eq(planGuruSync([{ id: 't1', nama: 'A', kelas: '1, 3' }], [])[0].kelas, ['1', '3']));
ok('kelas array dinormalkan ke string',
  eq(planGuruSync([{ id: 't1', nama: 'A', kelas: [1, '2'] }], [])[0].kelas, ['1', '2']));

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
