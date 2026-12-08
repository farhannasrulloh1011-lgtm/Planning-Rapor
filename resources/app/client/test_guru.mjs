// Test findGuruForUser (helpers.js): pencocokan akun login ke baris guru,
// termasuk akun ber-username slug hasil sinkron terbaru.
// Jalankan: node test_guru.mjs
import { findGuruForUser } from './src/helpers.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

const guruList = [
  { id: 't1', nama: 'Satu', jenis: 'guru_mapel' },
  { id: 't2', nama: 'Dua', jenis: 'wali_kelas' },
  { id: 't3', nama: 'Tiga', jenis: 'guru_mapel', user_id: 'u3' }
];

// 1) tautan resmi guru_access.teacher_id (akun slug hasil sinkron/aktivasi)
ok('teacher_id -> guru yang benar',
  findGuruForUser(guruList, { id: 'u1', username: 'satu', guru_access: { teacher_id: 't1' } })?.id === 't1');

// guru_access berbentuk string JSON (bentuk Express) juga diterima
ok('teacher_id dari guru_access string',
  findGuruForUser(guruList, { id: 'u1', username: 'satu', guru_access: '{"teacher_id":"t1"}' })?.id === 't1');

// 2) teachers.user_id
ok('user_id pada baris guru',
  findGuruForUser(guruList, { id: 'u3', username: 'bebas', guru_access: {} })?.id === 't3');

// 3) konvensi lama username guru_<id>
ok('username guru_<id> (akun lama)',
  findGuruForUser(guruList, { id: 'u9', username: 'guru_t2', guru_access: {} })?.id === 't2');

// prioritas: teacher_id menang dari username lama yang berbeda
ok('teacher_id didahulukan dari username guru_',
  findGuruForUser(guruList, { id: 'u1', username: 'guru_t2', guru_access: { teacher_id: 't1' } })?.id === 't1');

// tidak cocok -> null (bukan guru maksa cocok)
ok('slug tanpa tautan -> null',
  findGuruForUser(guruList, { id: 'u7', username: 'farhan', guru_access: {} }) === null);
ok('user null -> null', findGuruForUser(guruList, null) === null);
ok('daftar guru kosong -> null', findGuruForUser([], { username: 'guru_t1' }) === null);

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
