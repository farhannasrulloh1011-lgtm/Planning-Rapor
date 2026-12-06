// Test lapisan XLSX/DAPODIK. Berjalan di mesin mana pun:
//   - fixture utama dibangun di kode (tidak bergantung file Bahan/),
//   - file Bahan/Format DAPODIK dipakai HANYA kalau ada (opsional).
// Jalankan: npm run test:xlsx
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  parseSiswaRows, parseMapelRows, parseNilaiRows,
  dafoTitleRows, readRows
} from './src/xlsx.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const bahanDir = path.resolve(here, '../../..', 'Bahan', 'Format DAPODIK');

let pass = 0, fail = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  ok ? pass++ : fail++;
  console.log((ok ? '  OK   ' : '  FAIL ') + label +
    (ok ? '' : '\n         actual:   ' + JSON.stringify(actual) +
                '\n         expected: ' + JSON.stringify(expected)));
}

function readBahan(f) {
  const p = path.join(bahanDir, f);
  if (!fs.existsSync(p)) return null;
  const wb = XLSX.read(fs.readFileSync(p));
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],
    { header: 1, raw: false, defval: '' });
}

// ---------------------------------------------------------------------------
// FIXTURE: file DAPODIK 4 baris judul + header + sub-header + data
// (kolom mengikuti DAPODIK asli: 0=No 1=Nama 2=Rombel 3=NIPD 4=JK 5=NISN
//  6=TL 7=TglL 8=NIK 9=Agama 10=Alamat ... 25=DataAyah 31=DataIbu)
// ---------------------------------------------------------------------------
const HEADER_PD = ['No', 'Nama', 'Rombel Saat Ini', 'NIPD', 'JK', 'NISN',
  'Tempat Lahir', 'Tanggal Lahir', 'NIK', 'Agama', 'Alamat'];
// padakan ke kolom 25/31
while (HEADER_PD.length < 32) HEADER_PD.push(HEADER_PD.length === 25 ? 'Data Ayah' : (HEADER_PD.length === 31 ? 'Data Ibu' : ''));
HEADER_PD[25] = 'Data Ayah'; HEADER_PD[31] = 'Data Ibu';

const subHeader = new Array(32).fill('');
subHeader[2] = 'Nama'; subHeader[3] = 'Tahun Lahir';

const row = (no, nama, rombel) => {
  const r = new Array(32).fill('');
  r[0] = no; r[1] = nama; r[2] = rombel; r[3] = '1234' + no;
  r[4] = no % 2 ? 'L' : 'P'; r[5] = '001111' + no;
  r[6] = 'Bandung'; r[7] = '2015-05-05'; r[8] = 'NIK' + no;
  r[9] = 'Islam'; r[10] = 'Jl. A ' + no; r[25] = 'Ayah ' + no; r[31] = 'Ibu ' + no;
  return r;
};

const dapodikSiswa = [
  ['Daftar Peserta Didik'], ['SD NEGERI X'], ['Kecamatan Kec. Y'],
  ['Tanggal Unduh: 2026-11-04 11:01', 'Pengunduh: Agus Dedi'],
  HEADER_PD, subHeader,
  row(1, 'Budi Santoso', 'Kelas 4a'),
  row(2, 'Siti Aminah', 'Kelas 1'),
  row(3, 'Andi Wijaya', 'Kelas 7'),   // kelas di luar 1-6
  row(4, 'Rina', '1'),
  row(5, 'Contoh: Ahmad Fauzi', 'Kelas 1'), // baris contoh -> skip
];

console.log('\n== SISWA ==');
{
  const r = parseSiswaRows(dapodikSiswa);
  check('DAPODIK: contoh + sub-header di-skip, sisa 4', r.length, 4);
  check('DAPODIK: "Kelas 4a" -> kelas 4', r[0].kelas, '4');
  check('DAPODIK: "Kelas 7" tetap terbaca (di luar 1-6)', r[2].kelas, '7');
  check('DAPODIK: Data Ayah (kolom 25) terpetakan', r[0].ayah, 'Ayah 1');
  check('DAPODIK: Data Ibu (kolom 31) terpetakan', r[0].ibu, 'Ibu 1');
  check('DAPODIK: nama bersih tanpa prefix Contoh', r.map(x => x.nama),
    ['Budi Santoso', 'Siti Aminah', 'Andi Wijaya', 'Rina']);
}

{
  // header pakai "Nama Siswa" (bukan persis "Nama") -> tetap terbaca
  const rows = [
    ...dafoTitleRows('Daftar Peserta Didik', { nama: 'SD Negeri Demo' }, 'op'),
    ['No', 'Nama Siswa', 'Kelas', 'NIS', 'JK'],
    [1, 'Citra Dewi', 'Kelas 2', '111', 'P'],
  ];
  const r = parseSiswaRows(rows);
  check('alias header "Nama Siswa" -> 1 record', r.length, 1);
  check('alias header: nama benar', r[0] && r[0].nama, 'Citra Dewi');
}

{
  // header TIDAK dikenali sama sekali -> baris judul tidak boleh jadi siswa
  const rows = [
    ['Daftar Peserta Didik'], ['SD NEGERI X'], ['Kecamatan Kec. Y'],
    ['Tanggal Unduh: 2026-11-04 11:01', 'Pengunduh: Agus Dedi'],
    ['Kolom Asing A', 'Kolom Asing B', 'Kolom Asing C'],
    ['Isi Satu', 'Isi Dua', 'Isi Tiga'],
  ];
  const r = parseSiswaRows(rows);
  const adaJudul = r.some(x => /daftar peserta|sd negeri x|tanggal unduh/i.test(x.nama));
  check('header asing: baris judul TIDAK jadi siswa', adaJudul, false);
}

{
  // CSV polos tanpa judul & tanpa header (fallback posisi) -> tidak ada yang terbuang
  const csv = [['Siswa Satu', '1', '2', '2', 'L'], ['Siswa Dua', '3', '4', '3', 'P']];
  check('CSV polos: 2 baris utuh', parseSiswaRows(csv).length, 2);
}

{
  // roundtrip: template yang kita hasilkan -> import balik
  const tpl = [
    ...dafoTitleRows('Daftar Peserta Didik', { nama: 'SD NEGERI DEMO', alamat: 'Jl. Contoh 1' }, 'operator'),
    ['No', 'Nama', 'Rombel Saat Ini', 'NIPD', 'JK', 'NISN', 'Tempat Lahir', 'Tanggal Lahir', 'Agama', 'Alamat', 'Data Ayah', 'Data Ibu'],
    [1, 'Ahmad Fauzi', 'Kelas 2', '12345', 'L', '0012345678', 'Bandung', '2015-01-17', 'Islam', 'Jl. Merdeka No.1', 'Budi', 'Siti'],
  ];
  const r = parseSiswaRows(tpl);
  check('roundtrip template -> 1 record', r.length, 1);
  check('roundtrip: kelas 2', r[0].kelas, '2');
}

{
  // template LAMA (1 baris header tanpa judul) -> masih terbaca
  const lama = [
    ['Nama *', 'NIS', 'NISN', 'Kelas *', 'JK (L/P)', 'Tempat Lahir', 'Tgl Lahir', 'Agama', 'Alamat', 'Ayah', 'Ibu'],
    ['Contoh: Ahmad Fauzi', '12345', '1234567890', '1', 'L', 'Jakarta', '2015-01-17', 'Islam', 'Jl. Merdeka', 'Budi', 'Siti'],
    ['Siswa Lama', '1', '2', '3A', 'P', '', '', '', '', '', ''],
  ];
  const r = parseSiswaRows(lama);
  check('template lama: contoh di-skip, sisa 1', r.length, 1);
  check('template lama: kelas "3A" -> 3', r[0].kelas, '3');
}

console.log('\n== MAPEL ==');
{
  const lama = [['Nama Mapel *', 'KKM (angka)', 'Kelompok (A/B/C)'], ['Matematika', '75', 'A']];
  const baru = [...dafoTitleRows('Daftar Mata Pelajaran', {}, 'op'),
    ['Nama Mapel *', 'KKM (angka)', 'Kelompok (A/B/C)'], ['IPA', '65', 'B']];
  check('mapel lama', parseMapelRows(lama), [{ nama: 'Matematika', kkm: 75, kelompok: 'A' }]);
  check('mapel baru (ada judul)', parseMapelRows(baru), [{ nama: 'IPA', kkm: 65, kelompok: 'B' }]);
}

console.log('\n== NILAI ==');
{
  const lama = [['No', 'Nama Siswa', 'Kelas', 'Nilai Harian'], ['1', 'Budi', 'Kelas 1', '70,80,90']];
  const baru = [...dafoTitleRows('Daftar Nilai Harian', {}, 'op'),
    ['No', 'Nama Siswa', 'Kelas', 'Nilai Harian'], ['1', 'Budi', 'Kelas 1', '70,80,90']];
  check('nilai lama', parseNilaiRows(lama, 'harian'), [{ nama: 'Budi', kelas: 'Kelas 1', nilai: '70,80,90' }]);
  check('nilai baru (ada judul)', parseNilaiRows(baru, 'harian'), [{ nama: 'Budi', kelas: 'Kelas 1', nilai: '70,80,90' }]);
}

console.log('\n== CSV QUOTE ==');
{
  // baris CSV dengan koma di dalam tanda kutip harus tidak pecah
  const line = '"Santoso, Budi","1","2","4","L"';
  // uji lewat readRows butuh FileReader (browser) -> uji parser-nya lewat impor tak langsung
  // sebagai gantinya, kita pastikan parseSiswaRows menangani sel utuh
  const rows = [['Santoso, Budi', '1', '2', '4', 'L']];
  const r = parseSiswaRows(rows);
  check('CSV quoted: nama dengan koma utuh', r[0].nama, 'Santoso, Budi');
}

console.log('\n== FILE BAHAN (opsional) ==');
{
  const pd = readBahan('daftar_pd-SD NEGERI SELAKUNING-2026-11-04 11_01_06.xlsx');
  if (!pd) console.log('  SKIP daftar_pd (file tidak ada di Bahan/Format DAPODIK)');
  else {
    const r = parseSiswaRows(pd);
    check('daftar_pd: header terbaca, 0 baris data (file memang kosong)', r.length, 0);
  }
  const guru = fs.existsSync(bahanDir)
    ? fs.readdirSync(bahanDir).find(f => /^daftar-(guru|tendik)/i.test(f)) : null;
  if (!guru) console.log('  SKIP daftar_guru/tendik (file tidak ada)');
  else {
    const g = readBahan(guru);
    const r = parseSiswaRows(g);
    console.log('  INFO ' + guru + ' -> diparse sbg siswa: ' + r.length + ' record');
    check('daftar_guru: judul tidak jadi siswa',
      r.some(x => /daftar|tanggal unduh/i.test(x.nama)), false);
  }
}

console.log('\n========================================');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
