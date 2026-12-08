// Test removeMapelCascade (helpers.js): hapus mapel + entri nilainya.
// Jalankan: node test_mapel.mjs
import { removeMapelCascade } from './src/helpers.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

const data = {
  mapel: [
    { id: 'm1', nama: 'Pend. Agama & Budi Pekerti' },
    { id: 'x9', nama: 'Pendidikan Agama Islam' },
    { id: 'm4', nama: 'Matematika' }
  ],
  nilai: {
    harian: {
      's1_m1': { nilai: [90] }, 's1_x9': { nilai: [80] }, 's1_m4': { nilai: [70] },
      's2_x9': { nilai: [75], nilai_asli: [60] }
    },
    pts: { 's1_x9': { nilai: [85] } },
    pas: {}
  },
  siswa: [{ id: 's1' }]
};

const next = removeMapelCascade(data, 'x9');
ok('mapel terhapus dari daftar', next.mapel.map(m => m.id).join(',') === 'm1,m4');
ok('entri nilai mapel itu hilang di harian', !('s1_x9' in next.nilai.harian) && !('s2_x9' in next.nilai.harian));
ok('entri nilai mapel itu hilang di pts', !('s1_x9' in next.nilai.pts));
ok('mapel lain tidak tersentuh',
  ('s1_m1' in next.nilai.harian) && ('s1_m4' in next.nilai.harian));
ok('data asli tidak berubah',
  data.mapel.length === 3 && ('s1_x9' in data.nilai.harian));

const same = removeMapelCascade(data, 'tidakada');
ok('id tak dikenal: daftar mapel utuh', same.mapel.length === 3);
ok('id tak dikenal: nilai utuh', Object.keys(same.nilai.harian).length === 4);

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
