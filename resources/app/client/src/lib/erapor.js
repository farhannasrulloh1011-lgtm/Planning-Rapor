// ============================================================================
// Jembatan PLAR <-> e-Rapor (Excel).
//
// e-Rapor tidak punya API publik; jalur resminya untuk nilai adalah IMPORT
// Excel dengan template yang DIUNDUH dari aplikasi e-Rapor itu sendiri
// (menu "Input Nilai Rapor" -> "Import Nilai Rapor" -> "Download Format
// Nilai Kelas ini"). Manual e-Rapor 2025.1 menjelaskan isi template:
//   - kolom identitas siswa (NISN / NIS / Nama)
//   - kolom NILAI rapor (0-100)
//   - kolom TP (Tujuan Pembelajaran) yang diisi T = optimal / R = perlu
//     peningkatan, dipakai e-Rapor untuk menyusun deskripsi otomatis.
//
// Karena template dibuat dinamis per kelas & mapel, PLAR TIDAK menebak
// kolomnya. Alurnya: pengguna mengunduh template asli dari e-Rapor, lalu
// fungsi di bawah mengisi kolom nilai pada template itu berdasarkan posisi
// header yang dikenali (bukan posisi tetap), dan kolom TP dibiarkan agar
// guru mengisi T/R di e-Rapor.
// ============================================================================
import { normHeader, findHeaderRow } from '../xlsx.js';
import { getNilaiAkhir } from '../helpers.js';

/** Nama-nama kolom yang dikenali pada template e-Rapor (bisa beberapa alias). */
export const ERAPOR_SPEC = {
  nisn: ['nisn'],
  nis: ['nis', 'nipd', 'no induk'],
  nama: ['nama', 'nama siswa', 'nama peserta didik', 'nama lengkap'],
  nilai: ['nilai', 'nilai rapor', 'nilai akhir', 'nilai akhir rapor', 'nilai rapor akhir']
};

/** Apakah header ini kolom TP (mis. "TP 1", "TP-2", "Tujuan Pembelajaran 3",
 *  atau header yang memuat kata "TP" sebagai kata utuh)? */
function isTpHeader(h) {
  return /^(tp|tujuan pembelajaran)(\s|[-_.]|\d|$)/.test(h) || /\btp\b/.test(h);
}

/**
 * Kenali baris header & kolom pada template e-Rapor.
 * @returns {{headerRow:number, cols:{nisn?:number,nis?:number,nama?:number,nilai?:number},
 *            nilaiLabel:string, tpColumns:Array<{index:number,label:string}>}}
 */
export function detectTemplateColumns(rows, spec = ERAPOR_SPEC) {
  const aliases = Object.values(spec).flat();
  const headerRow = findHeaderRow(rows || [], aliases);
  if (headerRow < 0) return { headerRow: -1, cols: {}, nilaiLabel: '', tpColumns: [] };

  const raw = rows[headerRow] || [];
  const header = raw.map(normHeader);
  const cols = {};
  Object.keys(spec).forEach((f) => {
    for (const a of spec[f]) {
      const idx = header.indexOf(normHeader(a));
      if (idx >= 0) { cols[f] = idx; break; } // alias pertama yang ketemu menang
    }
  });
  const tpColumns = [];
  header.forEach((h, i) => {
    if (isTpHeader(h)) tpColumns.push({ index: i, label: String(raw[i] || '').trim() });
  });
  return {
    headerRow, cols, tpColumns,
    nilaiLabel: cols.nilai === undefined ? '' : String(raw[cols.nilai] || '').trim()
  };
}

/** Kunci pencocokan teks: huruf kecil, spasi dirapikan. */
const key = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
const digits = (v) => String(v == null ? '' : v).replace(/\D/g, '');

/**
 * Isi template e-Rapor dengan nilai PLAR.
 *
 * @param {Array<Array>} rows   baris template asli (hasil xlsx.readRows)
 * @param {Array<{siswaId:string, nisn?:string, nis?:string, nama?:string, nilai?:number|string}>} values
 * @param {{spec?:object}} [opts]
 * @returns {{rows:Array<Array>, stats:{filled:number, templateRows:number,
 *            notFound:string[], unmatchedStudents:string[],
 *            tpColumns:string[], nilaiLabel:string}}}
 *   `rows` = salinan template dengan kolom nilai terisi (struktur & kolom TP
 *   tidak diubah). `notFound` = siswa template yang tidak punya nilai PLAR;
 *   `unmatchedStudents` = nilai PLAR yang siswanya tidak ada di template.
 */
export function fillRaporTemplate(rows, values, opts = {}) {
  const spec = opts.spec || ERAPOR_SPEC;
  const det = detectTemplateColumns(rows, spec);
  if (det.headerRow < 0 || det.cols.nama === undefined || det.cols.nilai === undefined) {
    throw new Error('Format template e-Rapor tidak dikenali. Unduh ulang format dari e-Rapor (menu Import Nilai Rapor -> Download Format Nilai Kelas ini).');
  }
  const out = (rows || []).map(r => (Array.isArray(r) ? [...r] : []));

  // Lookup siswa PLAR: NISN dulu, lalu NIS, lalu nama (semua dinormalkan).
  const byNisn = new Map(), byNis = new Map(), byNama = new Map();
  (values || []).forEach((v) => {
    if (v.nisn && digits(v.nisn)) byNisn.set(digits(v.nisn), v);
    if (v.nis && digits(v.nis)) byNis.set(digits(v.nis), v);
    if (v.nama) byNama.set(key(v.nama), v);
  });

  const used = new Set();
  const notFound = [];
  let filled = 0, templateRows = 0;

  for (let i = det.headerRow + 1; i < out.length; i++) {
    const r = out[i] || (out[i] = []);
    const nama = det.cols.nama !== undefined ? r[det.cols.nama] : '';
    const nisn = det.cols.nisn !== undefined ? r[det.cols.nisn] : '';
    const nis = det.cols.nis !== undefined ? r[det.cols.nis] : '';
    // Lewati baris kosong / footer: wajib ada identitas siswa.
    if (!key(nama) && !digits(nisn) && !digits(nis)) continue;
    templateRows++;

    const found = (digits(nisn) && byNisn.get(digits(nisn)))
      || (digits(nis) && byNis.get(digits(nis)))
      || (key(nama) && byNama.get(key(nama)))
      || null;

    if (!found) { notFound.push(key(nama) || digits(nisn) || digits(nis)); continue; }
    if (used.has(found)) continue; // siswa dobel di template: isi sekali saja
    used.add(found);
    if (found.nilai !== '' && found.nilai !== null && found.nilai !== undefined) {
      r[det.cols.nilai] = Number(found.nilai);
      filled++;
    }
  }

  const unmatchedStudents = (values || [])
    .filter(v => !used.has(v))
    .map(v => v.nama || v.nisn || v.nis || v.siswaId);

  return {
    rows: out,
    stats: {
      filled, templateRows, notFound, unmatchedStudents,
      tpColumns: det.tpColumns.map(t => t.label),
      nilaiLabel: det.nilaiLabel
    }
  };
}

/**
 * Siapkan nilai per siswa untuk satu kelas & mapel dari data PLAR:
 * nilai akhir (bobot PH/PTS/PAS) yang sudah dihitung aplikasi.
 * Siswa tanpa nilai -> nilai '' (tidak menimpa sel template).
 */
export function raporValuesFor(data, kelas, mapelId) {
  const siswa = (data && data.siswa) || [];
  return siswa
    .filter(s => !kelas || String(s.kelas) === String(kelas))
    .map((s) => {
      const v = mapelId ? getNilaiAkhir(data, s.id, mapelId) : 0;
      return {
        siswaId: s.id,
        nisn: s.nisn || '',
        nis: s.nis || '',
        nama: s.nama || '',
        nilai: v > 0 ? v : ''
      };
    });
}
