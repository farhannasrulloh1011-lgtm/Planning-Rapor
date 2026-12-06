// Unit test Data Readiness Gate (src/lib/readiness.js).
// Jalankan: node test_readiness.mjs
import { checkReadiness, readinessSummary } from './src/lib/readiness.js';

let pass = 0, fail = 0;
function ok(label, cond, extra = '') {
  if (cond) { pass++; console.log('  OK   ' + label); }
  else { fail++; console.log('  FAIL ' + label + (extra ? '  [' + extra + ']' : '')); }
}

const kosong = { sekolah: { nama: '', alamat: '' }, siswa: [], mapel: [] };

// 1. data kosong -> belum siap, 4 cek gagal
let r = checkReadiness(kosong);
ok('data kosong -> ready=false', r.ready === false);
ok('ada 4 cek', r.checks.length === 4, 'n=' + r.checks.length);
ok('semua cek gagal', r.checks.every(c => !c.ok),
  r.checks.map(c => c.key + '=' + c.ok).join(','));

// 2. hanya sekolah terisi -> tetap belum siap (siswa/rombel/mapel kosong)
r = checkReadiness({ sekolah: { nama: 'SD X', alamat: 'Jl. 1' }, siswa: [], mapel: [] });
ok('hanya sekolah -> ready=false', r.ready === false);
ok('cek sekolah lolos', r.checks.find(c => c.key === 'sekolah').ok);
ok('cek rombel gagal', !r.checks.find(c => c.key === 'rombel').ok);

// 3. sekolah tanpa alamat -> gagal
r = checkReadiness({ sekolah: { nama: 'SD X', alamat: '' }, siswa: [], mapel: [] });
ok('sekolah tanpa alamat -> cek sekolah gagal', !r.checks.find(c => c.key === 'sekolah').ok);

// 4. siswa ada tapi tanpa kelas -> rombel gagal, siswa lolos
r = checkReadiness({
  sekolah: { nama: 'SD X', alamat: 'Jl. 1' },
  siswa: [{ id: 's1', nama: 'A', kelas: '' }],
  mapel: []
});
ok('siswa tanpa kelas -> rombel gagal', !r.checks.find(c => c.key === 'rombel').ok);
ok('siswa tanpa kelas -> cek siswa lolos', r.checks.find(c => c.key === 'siswa').ok);

// 5. rombel dihitung sebagai kelas UNIK
r = checkReadiness({
  sekolah: { nama: 'SD X', alamat: 'Jl. 1' },
  siswa: [{ id: 's1', kelas: '1' }, { id: 's2', kelas: '1' }, { id: 's3', kelas: '2' }],
  mapel: []
});
ok('3 siswa / 2 kelas unik', r.checks.find(c => c.key === 'rombel').detail === '2 kelas (1, 2)',
  r.checks.find(c => c.key === 'rombel').detail);

// 6. mapel sebagian belum ada guru -> mapping gagal
r = checkReadiness({
  sekolah: { nama: 'SD X', alamat: 'Jl. 1' },
  siswa: [{ id: 's1', kelas: '1' }],
  mapel: [{ id: 'm1', guruId: 'g1' }, { id: 'm2', guruId: '' }]
});
ok('1/2 mapel terpetakan -> mapping gagal', !r.checks.find(c => c.key === 'guru_mapel').ok,
  r.checks.find(c => c.key === 'guru_mapel').detail);
ok('detail menyebut sisa yang belum',
  /1 dari 2 mapel belum ada guru/.test(r.checks.find(c => c.key === 'guru_mapel').detail),
  r.checks.find(c => c.key === 'guru_mapel').detail);

// 7. SEMUA lengkap -> siap
const lengkap = {
  sekolah: { nama: 'SD X', alamat: 'Jl. 1' },
  siswa: [{ id: 's1', kelas: '1' }, { id: 's2', kelas: '2' }],
  mapel: [{ id: 'm1', guruId: 'g1' }, { id: 'm2', guruId: 'g2' }]
};
r = checkReadiness(lengkap);
ok('SEMUA lengkap -> ready=true', r.ready === true,
  r.checks.map(c => c.key + '=' + c.ok).join(','));
ok('summary bilang siap', readinessSummary(r) === 'Semua data siap.', readinessSummary(r));

// 8. data null / undefined tidak melempar
r = checkReadiness(null);
ok('data null -> tidak crash, ready=false', r.ready === false && r.checks.length === 4);

// 9. summary menyebut cek yang kurang
r = checkReadiness(kosong);
ok('summary menyebut bagian yang kurang',
  /Lengkapi dulu: Data Sekolah, Rombel, Siswa, Mapping Guru-Mapel/.test(readinessSummary(r)),
  readinessSummary(r));

console.log('\n========================================');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
