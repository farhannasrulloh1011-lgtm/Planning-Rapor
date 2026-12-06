// Lapisan XLSX tipis (padanan pemakaian vanilla XLSX.*). Lokal, tanpa CDN.
import * as XLSX from 'xlsx';

export function downloadXlsx(rows, sheetName, filename, cols) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  if (cols) ws['!cols'] = cols;
  XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Sheet1');
  XLSX.writeFile(wb, filename);
}

export function readRows(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        let rows;
        if (/\.xlsx?$/i.test(file.name)) {
          const wb = XLSX.read(ev.target.result, { type: 'array' });
          rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        } else {
          rows = ev.target.result.split('\n').filter(l => l.trim()).map(line =>
            line.includes('\t') ? line.split('\t').map(s => s.trim()) : splitCsvLine(line));
        }
        resolve(rows);
      } catch (e) { reject(e); }
    };
    r.onerror = reject;
    if (/\.xlsx?$/i.test(file.name)) r.readAsArrayBuffer(file);
    else r.readAsText(file);
  });
}

// ---------------------------------------------------------------------------
// Format DAPODIK (contoh di Bahan/Format DAPODIK):
//   baris 0: judul ("Daftar Peserta Didik")
//   baris 1: nama sekolah
//   baris 2: kecamatan
//   baris 3: "Tanggal Unduh: ..." | "Pengunduh: ..."
//   baris 4: header kolom
//   baris 5: sub-header (group: Data Ayah / Data Ibu / Data Wali)
//   baris 6+: data
// ---------------------------------------------------------------------------

export function normHeader(v) {
  return String(v == null ? '' : v)
    .replace(/\r?\n/g, ' ')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// 4 baris judul gaya DAPODIK.
export function dafoTitleRows(judul, sekolah = {}, pengunduh = '') {
  const s = sekolah || {};
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const ts = now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate()) +
    ' ' + p(now.getHours()) + ':' + p(now.getMinutes());
  const kec = s.kecamatan ? 'Kecamatan ' + s.kecamatan : (s.alamat || '');
  return [
    [judul || ''],
    [s.nama || 'SD NEGERI'],
    [kec],
    ['Tanggal Unduh: ' + ts, 'Pengunduh: ' + (pengunduh || s.operatorNama || '')],
  ];
}

// Cari baris header (bukan posisi tetap): minimal 2 nama kolom yang dikenali cocok.
export function findHeaderRow(rows, aliases, maxScan = 40) {
  const exp = aliases.map(normHeader).filter(Boolean);
  const limit = Math.min(rows.length, maxScan);
  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] || []).map(normHeader);
    let hits = 0;
    for (const a of exp) if (cells.includes(a)) { hits++; if (hits >= 2) break; }
    if (hits >= 2) return i;
  }
  return -1;
}

/**
 * Parse baris berdasarkan NAMA kolom (bukan index), sehingga file template
 * lama (1 baris header), template DAPODIK (4 baris judul), dan export
 * DAPODIK asli tetap terbaca.
 * spec: { field: [alias1, alias2, ...] }
 * return { headerRow, map, records }
 */
export function parseByHeader(rows, spec) {
  const fields = Object.keys(spec);
  const aliases = [];
  fields.forEach(f => spec[f].forEach(a => aliases.push(a)));
  const hi = findHeaderRow(rows, aliases);
  if (hi < 0) return { headerRow: -1, map: {}, records: [] };
  const header = (rows[hi] || []).map(normHeader);
  const map = {};
  fields.forEach((f) => {
    for (const a of spec[f]) {
      const idx = header.indexOf(normHeader(a));
      if (idx >= 0) { map[f] = idx; break; } // alias pertama yang ketemu menang
    }
  });
  const records = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const rec = { _row: i };
    let any = false;
    fields.forEach((f) => {
      const v = map[f] === undefined ? '' : r[map[f]];
      const s = v == null ? '' : String(v).trim();
      rec[f] = s;
      if (s) any = true;
    });
    if (any) records.push(rec);
  }
  return { headerRow: hi, map, records };
}

// Split 1 baris CSV dengan dukungan quote ("koma, di dalam tanda kutip").
function splitCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

// Angka pertama dari string kelas ("Kelas 4a" -> "4", "1" -> "1"); "" kalau tak ada.
export function kelasFromValue(v) {
  const m = String(v || '').match(/\d+/);
  return m ? String(parseInt(m[0], 10)) : '';
}

// ---------------------------------------------------------------------------
// SISWA
// ---------------------------------------------------------------------------
export const SISWA_SPEC = {
  nama: ['nama', 'nama siswa', 'nama lengkap'],
  nis: ['nipd', 'nis'],
  nisn: ['nisn'],
  kelas: ['rombel saat ini', 'kelas'],
  jk: ['jk', 'jk (l/p)'],
  tempatLahir: ['tempat lahir'],
  tglLahir: ['tanggal lahir', 'tgl lahir'],
  agama: ['agama'],
  alamat: ['alamat'],
  ayah: ['data ayah', 'ayah'],
  ibu: ['data ibu', 'ibu'],
};

// Template siswa bergaya DAPODIK (4 baris judul + header + 1 baris contoh).
export function downloadTemplateSiswa(sekolah = {}, pengunduh = '') {
  const title = dafoTitleRows('Daftar Peserta Didik', sekolah, pengunduh);
  const header = ['No', 'Nama', 'Rombel Saat Ini', 'NIPD', 'JK', 'NISN', 'Tempat Lahir',
    'Tanggal Lahir', 'Agama', 'Alamat', 'Data Ayah', 'Data Ibu'];
  const contoh = [1, 'Contoh: Ahmad Fauzi', 'Kelas 1', '12345', 'L', '0012345678',
    'Bandung', '2015-01-17', 'Islam', 'Jl. Merdeka No.1', 'Budi', 'Siti'];
  downloadXlsx([...title, header, contoh], 'Template Siswa', 'template_siswa.xlsx',
    [{ wch: 5 }, { wch: 26 }, { wch: 16 }, { wch: 16 }, { wch: 6 }, { wch: 16 },
     { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 26 }, { wch: 18 }, { wch: 18 }]);
}

/**
 * Hasil import siswa: array {nama,nis,nisn,kelas,jk,tempatLahir,tglLahir,agama,alamat,ayah,ibu}
 * tanpa baris judul/sub-header dan tanpa baris contoh.
 */
// Fallback kalau baris header tak dikenali (mis. CSV tanpa header sama sekali):
// parse posisi seperti app lama, TAPI baris 0 hanya dibuang kalau memang
// kelihatan seperti header (minimal 1 sel = nama kolom yang dikenali).
function looksLikeHeader(row, spec) {
  if (!row) return false;
  const cells = row.map(normHeader);
  const aliases = [];
  Object.keys(spec).forEach(f => spec[f].forEach(a => aliases.push(normHeader(a))));
  return cells.some(c => c && aliases.includes(c));
}

// Blok judul DAPODIK di awal file: kalau ditemukan "Tanggal Unduh:" di 6 baris
// pertama, buang semua baris sampai dan termasuk baris itu. Sinyal positif —
// CSV polos tidak pernah mengandung teks itu, jadi data biasa tidak ikut terbuang.
function skipDapodikTitle(rows) {
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    if ((rows[i] || []).some(c => /tanggal unduh/i.test(String(c == null ? '' : c)))) {
      return rows.slice(i + 1);
    }
  }
  return rows;
}

function parseSiswaByPosition(rows, spec) {
  const afterTitle = skipDapodikTitle(rows);
  const body = looksLikeHeader(afterTitle[0], spec) ? afterTitle.slice(1) : afterTitle;
  return body
    .filter(c => c.length >= 1 && String(c[0] || '').trim().length > 0)
    .map(c => ({
      nama: String(c[0] || '').trim(), nis: String(c[1] || '').trim(),
      nisn: String(c[2] || '').trim(), kelas: kelasFromValue(c[3]) || '1',
      jk: String(c[4] || '').trim(), tempatLahir: String(c[5] || '').trim(),
      tglLahir: String(c[6] || '').trim(), agama: String(c[7] || '').trim(),
      alamat: String(c[8] || '').trim(), ayah: String(c[9] || '').trim(),
      ibu: String(c[10] || '').trim(),
    }));
}

export function parseSiswaRows(rows) {
  const { headerRow, records } = parseByHeader(rows, SISWA_SPEC);
  if (headerRow < 0) return parseSiswaByPosition(rows, SISWA_SPEC);
  const namaHeaders = SISWA_SPEC.nama.map(normHeader);
  return records
    .filter(r => r.nama && !namaHeaders.includes(normHeader(r.nama)) && !/^contoh\s*:/.test(normHeader(r.nama)))
    .map(r => ({
      nama: r.nama, nis: r.nis, nisn: r.nisn,
      kelas: kelasFromValue(r.kelas) || '1',
      jk: r.jk.toUpperCase().indexOf('P') === 0 ? 'P' : (r.jk ? r.jk.charAt(0).toUpperCase() : ''),
      tempatLahir: r.tempatLahir, tglLahir: r.tglLahir, agama: r.agama,
      alamat: r.alamat, ayah: r.ayah, ibu: r.ibu,
    }));
}

// ---------------------------------------------------------------------------
// MAPEL
// ---------------------------------------------------------------------------
const MAPEL_SPEC = {
  nama: ['nama mapel', 'nama'],
  kkm: ['kkm', 'kkm (angka)'],
  kelompok: ['kelompok', 'kelompok (a/b/c)'],
};

// Template mapel (2 varian seperti vanilla mapel.js / guru-mapel.js) + judul DAPODIK.
export function downloadTemplateMapel(kkmLabel = 'KKM (angka)', sekolah = {}, pengunduh = '') {
  const title = dafoTitleRows('Daftar Mata Pelajaran', sekolah, pengunduh);
  downloadXlsx(
    [...title,
     ['Nama Mapel *', kkmLabel, 'Kelompok (A/B/C)'],
     ['Bahasa Indonesia', '70', 'A'], ['Matematika', '75', 'A'], ['PJOK', '65', 'B']],
    'Template Mapel', 'template_mapel.xlsx', [{ wch: 25 }, { wch: 12 }, { wch: 18 }]);
}

// Normalisasi baris import -> {nama, kkm, kelompok}
export function parseMapelRows(rows) {
  const { headerRow, records } = parseByHeader(rows, MAPEL_SPEC);
  if (headerRow < 0) {
    // Fallback posisi; baris judul DAPODIK & baris 0 (header) dibuang dulu.
    const afterTitle = skipDapodikTitle(rows);
    const body = looksLikeHeader(afterTitle[0], MAPEL_SPEC) ? afterTitle.slice(1) : afterTitle;
    return body
      .filter(c => c.length >= 1 && String(c[0] || '').trim().length > 0)
      .map(c => ({
        nama: String(c[0] || '').trim(), kkm: parseInt(c[1]) || 70,
        kelompok: normaliseKelompok(c[2]),
      }));
  }
  return records
    .filter(r => r.nama && normHeader(r.nama) !== 'nama mapel' && normHeader(r.nama) !== 'nama')
    .map(r => ({ nama: r.nama, kkm: parseInt(r.kkm) || 70, kelompok: normaliseKelompok(r.kelompok) }));
}

function normaliseKelompok(v) {
  let klp = String(v || 'A').trim().toUpperCase();
  if (klp !== 'A' && klp !== 'B' && klp !== 'C') klp = 'A';
  return klp;
}

// ---------------------------------------------------------------------------
// NILAI (guru input)
// ---------------------------------------------------------------------------
export function downloadTemplateNilai(filename, title, sekolah = {}, pengunduh = '', header, rows) {
  const t = dafoTitleRows(title, sekolah, pengunduh);
  downloadXlsx([...t, header, ...rows], 'Template Nilai', filename,
    [{ wch: 5 }, { wch: 28 }, { wch: 12 }, { wch: 22 }]);
}

// rows berupa array of array; header: ['No','Nama Siswa','Kelas','Nilai Harian']
export function parseNilaiRows(rows, nilaiAlias) {
  const spec = {
    no: ['no'],
    nama: ['nama siswa', 'nama'],
    kelas: ['kelas'],
    nilai: ['nilai'].concat(nilaiAlias ? ['nilai ' + nilaiAlias] : []),
  };
  const { headerRow, records } = parseByHeader(rows, spec);
  if (headerRow < 0) {
    const afterTitle = skipDapodikTitle(rows);
    const body = looksLikeHeader(afterTitle[0], spec) ? afterTitle.slice(1) : afterTitle;
    return body
      .filter(c => c.length >= 2 && String(c[1] || '').trim())
      .map(c => ({ nama: String(c[1] || '').trim(), nilai: String(c[3] != null ? c[3] : '').trim() }));
  }
  return records
    .filter(r => r.nama && normHeader(r.nama) !== 'nama' && normHeader(r.nama) !== 'nama siswa')
    .map(r => ({ nama: r.nama, kelas: r.kelas, nilai: r.nilai }));
}
