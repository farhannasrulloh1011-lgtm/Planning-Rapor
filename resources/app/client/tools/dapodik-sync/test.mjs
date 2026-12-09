// Test logika murni konektor Dapodik (lib.mjs) dengan data tiruan.
// Jalankan: node tools/dapodik-sync/test.mjs
import {
  toArray, pick, kelasDariRombel, rombelKelasMap, mapSiswa, mapGuru, guruJenis,
  toCsv, SISWA_HEADERS, siswaCsvRows
} from './lib.mjs';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- toArray: toleran berbagai bentuk respons ---
ok('toArray array', eq(toArray([1, 2]), [1, 2]));
ok('toArray {data}', eq(toArray({ data: [3] }), [3]));
ok('toArray {rows}', eq(toArray({ rows: [4] }), [4]));
ok('toArray kunci lain', eq(toArray({ getSiswa: [5] }), [5]));
ok('toArray null', eq(toArray(null), []));

// --- pick: field alternatif ---
ok('pick field utama', pick({ nipd: '1001', nis: '9' }, ['nipd', 'nis']) === '1001');
ok('pick melewati kosong', pick({ nipd: '', nis: '9' }, ['nipd', 'nis']) === '9');
ok('pick default', pick({}, ['a', 'b'], '-') === '-');

// --- rombel -> kelas ---
ok('kelas dari tingkat', kelasDariRombel({ tingkat_pendidikan_id: 4 }) === '4');
ok('kelas dari nama', kelasDariRombel({ nama: 'Kelas 5A' }) === '5');
ok('tingkat diutamakan', kelasDariRombel({ tingkat_pendidikan_id: 2, nama: 'Kelas 5A' }) === '2');
const kmap = rombelKelasMap([{ rombongan_belajar_id: 'r1', tingkat_pendidikan_id: 1 }, { rombongan_belajar_id: 'r2', nama: 'Kelas 3B' }]);
ok('peta rombel', kmap.get('r1') === '1' && kmap.get('r2') === '3');

// --- siswa ---
const pd = {
  peserta_didik_id: 'p1', nama: 'Ahmad Fauzi', nipd: '1001', nisn: '1111111111',
  jenis_kelamin: 'L', tempat_lahir: 'Bandung', tanggal_lahir: '2015-01-02',
  agama_id_str: 'Islam', alamat_jalan: 'Jl. Contoh 1', nama_ayah: 'Ayah A', nama_ibu: 'Ibu A',
  rombongan_belajar_id: 'r1'
};
const s = mapSiswa(pd, kmap);
ok('siswa: nama/nis/nisn', s.nama === 'Ahmad Fauzi' && s.nis === '1001' && s.nisn === '1111111111');
ok('siswa: kelas dari rombel', s.kelas === '1');
ok('siswa: jk & agama', s.jk === 'L' && s.agama === 'Islam');
ok('siswa: orang tua', s.ayah === 'Ayah A' && s.ibu === 'Ibu A');
ok('siswa: id dapodik', s.dapodikId === 'p1');
ok('siswa: field alternatif',
  mapSiswa({ nm_siswa: 'Budi', nis: '2', rombongan_belajar_id: 'r2' }, kmap).nama === 'Budi' &&
  mapSiswa({ nm_siswa: 'Budi', nis: '2', rombongan_belajar_id: 'r2' }, kmap).kelas === '3');

// --- guru ---
ok('jenis guru: Guru Kelas -> wali_kelas', guruJenis('Guru Kelas') === 'wali_kelas');
ok('jenis guru: Guru Mapel -> guru_mapel', guruJenis('Guru Mata Pelajaran') === 'guru_mapel');
const g = mapGuru({ ptk_id: 't1', nama: 'Siti Guru', nip: '1987', jenis_ptk_id_str: 'Guru Kelas' });
ok('guru: nama/nip/jenis', g.nama === 'Siti Guru' && g.nip === '1987' && g.jenis === 'wali_kelas');
ok('guru: nuptk alternatif', mapGuru({ nama: 'X', nuptk: 'N9' }).nip === 'N9');

// --- CSV ---
const csv = toCsv(['A', 'B'], [{ A: 'x,y', B: 'kata "ku"', C: 'lain' }, { A: 'baris\nbaru', B: '' }]);
ok('csv: header', csv.split('\r\n')[0] === 'A,B');
ok('csv: kutip koma', csv.split('\r\n')[1] === '"x,y","kata ""ku"""');
ok('csv: kutip baris baru', csv.split('\r\n')[2] === '"baris\nbaru",');
ok('csv: kolom sesuai header (C dibuang)', !csv.includes('lain'));

const rowsCsv = siswaCsvRows([s]);
ok('csv siswa: header PLAR', eq(Object.keys(rowsCsv[0]), SISWA_HEADERS));
ok('csv siswa: nilai terisi', rowsCsv[0]['Nama'] === 'Ahmad Fauzi' && rowsCsv[0]['Rombel Saat Ini'] === '1');

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
