// Test jembatan e-Rapor (lib/erapor.js) + logika nilai yang dipakai.
// Jalankan: node test_erapor.mjs
import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { detectTemplateColumns, fillRaporTemplate, raporValuesFor } from './src/lib/erapor.js';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------------------
// Template tiruan berbentuk seperti e-Rapor: judul di atas, header, isi, footer
// ---------------------------------------------------------------------------
const template = [
  ['FORMAT NILAI KELAS 1'],
  ['SD NEGERI 1 CONTOH'],
  [],
  ['NO', 'NISN', 'NIS', 'NAMA', 'NILAI', 'TP 1', 'TP 2'],
  [1, '111', 'A1', 'Ahmad', '', '', ''],
  [2, 222, 'A2', 'Budi', '', '', ''],
  [3, '', 'A3', 'Citra', '', '', ''],
  [4, '444', 'A4', 'Dewi', '', '', ''],
  [],
  ['Tanda tangan Kepala Sekolah']
];

const values = [
  { siswaId: 's1', nisn: '111', nis: 'A1', nama: 'Ahmad', nilai: 88 },
  { siswaId: 's2', nisn: '222', nis: 'A2', nama: 'Budi', nilai: '90' },
  { siswaId: 's3', nisn: '', nis: 'A3', nama: 'citra ', nilai: 77 },
  { siswaId: 's4', nisn: '999', nis: 'A9', nama: 'Eko', nilai: 66 }
];

// --- deteksi kolom ---
const det = detectTemplateColumns(template);
ok('header row ditemukan (baris 3)', det.headerRow === 3);
ok('kolom nisn/nama/nilai dikenali',
  det.cols.nisn === 1 && det.cols.nama === 3 && det.cols.nilai === 4);
ok('kolom TP terdeteksi 2', det.tpColumns.length === 2 && det.tpColumns[0].label === 'TP 1');
ok('label kolom nilai terbaca', det.nilaiLabel === 'NILAI');
ok('template tak dikenal -> header -1', detectTemplateColumns([['aku', 'kamu']]).headerRow === -1);

// --- isi template ---
const { rows, stats } = fillRaporTemplate(template, values);
ok('Ahmad terisi by NISN', rows[4][4] === 88);
ok('Budi terisi by NISN numerik (dijadikan angka)', rows[5][4] === 90);
ok('Citra terisi by NAMA (fallback)', rows[6][4] === 77);
ok('Dewi (tak ada di PLAR) tidak terisi', rows[7][4] === '');
ok('kolom TP tidak diubah', rows[4][5] === '' && rows[4][6] === '');
ok('baris footer tidak dianggap siswa', stats.templateRows === 4);
ok('statistik terisi = 3', stats.filled === 3);
ok('Dewi dilaporkan notFound', stats.notFound.includes('dewi'));
ok('Eko dilaporkan unmatchedStudents', stats.unmatchedStudents.includes('Eko'));
ok('template asli tidak berubah (immutabel)', template[4][4] === '');

// --- siswa dengan nilai kosong tidak menimpa ---
const kosong = fillRaporTemplate(template,
  [{ siswaId: 's4', nisn: '444', nama: 'Dewi', nilai: '' }]);
ok('nilai kosong tidak menimpa sel', kosong.rows[7][4] === '' && kosong.stats.filled === 0);

// --- template tidak dikenali -> error jelas ---
let err = null;
try { fillRaporTemplate([['bukan', 'template']], values); } catch (e) { err = e; }
ok('template salah memberi pesan jelas',
  err && /Format template e-Rapor tidak dikenali/.test(err.message));

// ---------------------------------------------------------------------------
// raporValuesFor: nilai akhir dari bobot PH/PTS/PAS
// ---------------------------------------------------------------------------
const data = {
  sekolah: { bobotNilai: { harian: 50, pts: 30, pas: 20 } },
  mapel: [{ id: 'm4', nama: 'Matematika' }],
  siswa: [
    { id: 's1', nama: 'Ahmad', kelas: '1', nisn: '111', nis: 'A1' },
    { id: 's2', nama: 'Budi', kelas: '2', nisn: '222', nis: 'A2' }
  ],
  nilai: {
    harian: { 's1_m4': { nilai: [80, 90] } },
    pts: { 's1_m4': { nilai: [100] } },
    pas: { 's1_m4': { nilai: [70] } }
  }
};
const kelas1 = raporValuesFor(data, '1', 'm4');
ok('filter kelas: hanya Ahmad', kelas1.length === 1 && kelas1[0].nama === 'Ahmad');
ok('nilai akhir dihitung bobot (85*0.5 + 100*0.3 + 70*0.2 = 87)', kelas1[0].nilai === 87);
const kelas2 = raporValuesFor(data, '2', 'm4');
ok('siswa tanpa nilai -> nilai kosong', kelas2[0].nilai === '');
ok('tanpa filter kelas -> semua siswa', raporValuesFor(data, '', 'm4').length === 2);

// --- ujung ke ujung: PLAR -> template e-Rapor ---
const { rows: akhir, stats: st2 } = fillRaporTemplate(template, raporValuesFor(data, '1', 'm4'));
ok('e2e: nilai Ahmad masuk ke template', akhir[4][4] === 87 && st2.filled === 1);

// ---------------------------------------------------------------------------
// TEMPLATE ASLI e-Rapor 2025.1 (testdata/template_nilai_erapor.xlsx,
// diunduh langsung dari aplikasi e-Rapor lokal; berisi siswa contoh fiktif).
// Kolom: NO, NILRPT..., NISN, NAMA SISWA, NILAI RAPOR, kolom TP, TR/OP/NILAI.
// ---------------------------------------------------------------------------
const wbAsli = XLSX.read(fs.readFileSync(new URL('./testdata/template_nilai_erapor.xlsx', import.meta.url)), { type: 'buffer' });
const rowsAsli = XLSX.utils.sheet_to_json(wbAsli.Sheets[wbAsli.SheetNames[0]], { header: 1 });
const dataAsli = {
  sekolah: { bobotNilai: { harian: 50, pts: 30, pas: 20 } },
  siswa: [
    { id: 's1', nama: 'Ahmad Fauzi', kelas: '1', nisn: '1111111111', nis: '1001' },
    { id: 's2', nama: 'Budi Santoso', kelas: '1', nisn: '2222222222', nis: '1002' },
    { id: 's3', nama: 'Citra Dewi', kelas: '1', nisn: '3333333333', nis: '1003' }
  ],
  nilai: {
    harian: { 's1_m4': { nilai: [80, 90] }, 's2_m4': { nilai: [70] } },
    pts: { 's1_m4': { nilai: [100] }, 's2_m4': { nilai: [60] } },
    pas: { 's1_m4': { nilai: [70] }, 's2_m4': { nilai: [50] } }
  }
};
const asli = fillRaporTemplate(rowsAsli, raporValuesFor(dataAsli, '1', 'm4'));
ok('template ASLI: kolom dikenali sebagai NILAI RAPOR', asli.stats.nilaiLabel === 'NILAI RAPOR');
ok('template ASLI: 2 siswa terisi dari 3', asli.stats.filled === 2 && asli.stats.templateRows === 3);
ok('template ASLI: Ahmad = 87', asli.rows[6][6] === 87);
ok('template ASLI: Budi = 63', asli.rows[7][6] === 63);
ok('template ASLI: Citra tetap kosong', asli.rows[8][6] == null);
ok('template ASLI: keterangan TP tidak diubah', asli.rows[4][7] === rowsAsli[4][7]);

console.log('PASS:', pass, ' FAIL:', fail);
process.exit(fail ? 1 : 0);
