// Padanan helper vanilla (public/js/helpers.js + data.js), versi ES module.
export const KELAS_LIST = ['1', '2', '3', '4', '5', '6'];
export const ASSESS_TYPES = ['harian', 'pts', 'pas'];
export const ASSESS_LABELS = { harian: 'Harian', pts: 'PTS', pas: 'PAS' };

export function avg(arr) {
  if (!arr || !arr.length) return 0;
  const nums = arr.filter(v => v !== '' && v !== null && v !== undefined).map(Number);
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function defaultData(schoolName = 'SD NEGERI', operatorNama = '') {
  return {
    sekolah: {
      nama: schoolName || 'SD NEGERI', npsn: '', alamat: '', kepalaSekolah: '', nip: '',
      operatorNama: operatorNama || '', jabatan: 'operator', operatorFoto: '', petaMapel: {},
      bobotNilai: { harian: 50, pts: 30, pas: 20 }, gradeThreshold: { A: 86, B: 70, C: 60 }
    },
    siswa: [], guru: [],
    mapel: [
      { id: 'm1', nama: 'Pend. Agama & Budi Pekerti', kkm: 70, kelompok: 'A' },
      { id: 'm2', nama: 'PPKn', kkm: 70, kelompok: 'A' },
      { id: 'm3', nama: 'Bahasa Indonesia', kkm: 70, kelompok: 'A' },
      { id: 'm4', nama: 'Matematika', kkm: 70, kelompok: 'A' },
      { id: 'm5', nama: 'IPA', kkm: 65, kelompok: 'A' },
      { id: 'm6', nama: 'IPS', kkm: 65, kelompok: 'A' },
      { id: 'm7', nama: 'SBdP', kkm: 65, kelompok: 'B' },
      { id: 'm8', nama: 'PJOK', kkm: 65, kelompok: 'B' }
    ],
    nilai: { harian: {}, pts: {}, pas: {} }, ekstrakurikuler: [], tahun: '26/27'
  };
}

export const roleLabel = (role) =>
  role === 'kepsek' ? 'Kepala Sekolah' : role === 'guru' ? 'Guru' : 'Operator';

// ---------------------------------------------------------------------------
// 4 PERAN DI LANDING PAGE (AGENTS.md §2.4).
//
// Backend (kolom users.role) tetap punya NILAI: operator | kepsek | guru —
// karena 13 halaman React sudah mengecek `role === 'guru'` dst. Perbedaan
// "Guru Mapel" vs "Wali Kelas" disimpan di users.guru_access.jenis,
// sehingga kontrak lama tidak rusak.
// ---------------------------------------------------------------------------
export const ROLES = [
  { id: 'operator',   label: 'Operator',        role: 'operator', jenis: '',
    desc: 'Kelola data sekolah, siswa, guru & rapor' },
  { id: 'kepsek',     label: 'Kepala Sekolah',  role: 'kepsek',   jenis: '',
    desc: 'Pantau kinerja guru & progres penilaian' },
  { id: 'guru_mapel', label: 'Guru Mapel',      role: 'guru',     jenis: 'guru_mapel',
    desc: 'Input nilai mata pelajaran yang diampu' },
  { id: 'wali_kelas', label: 'Wali Kelas',      role: 'guru',     jenis: 'wali_kelas',
    desc: 'Input nilai seluruh mapel kelas bimbingan' }
];

export const roleById = (id) => ROLES.find(r => r.id === id) || ROLES[0];

export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Padanan getRataAkhir/getNilai dari vanilla data.js
export function getNilai(data, type, siswaId, mapelId) {
  const t = (data?.nilai || {})[type] || {};
  return t[siswaId + '_' + mapelId] || null;
}
export function getRataAkhir(data, type, siswaId, mapelId) {
  const n = getNilai(data, type, siswaId, mapelId);
  if (!n) return 0;
  return Math.round(avg(n.nilai) * 10) / 10;
}

export const ASSESS_CLASSES = { harian: 'theme-harian', pts: 'theme-pts', pas: 'theme-pas' };

export function getGrade(data, nilai, kkm) {
  if (nilai === 0 || nilai === null || nilai === undefined || isNaN(nilai)) return '-';
  const gt = (data?.sekolah && data.sekolah.gradeThreshold) || { A: 86, B: 70, C: 60 };
  const k = kkm || 70;
  if (nilai >= gt.A) return 'A';
  if (nilai >= (gt.B || k)) return 'B';
  if (nilai >= (gt.C || k - 10)) return 'C';
  return 'D';
}
export function isTuntas(nilai, kkm) {
  if (nilai === 0 || nilai === null || nilai === undefined || isNaN(nilai)) return null;
  return nilai >= (kkm || 70);
}
export function getNilaiAkhir(data, siswaId, mapelId) {
  const bobot = (data?.sekolah?.bobotNilai) || { harian: 50, pts: 30, pas: 20 };
  let totalBobot = bobot.harian + bobot.pts + bobot.pas;
  if (totalBobot === 0) totalBobot = 100;
  const h = getRataAkhir(data, 'harian', siswaId, mapelId);
  const p = getRataAkhir(data, 'pts', siswaId, mapelId);
  const pa = getRataAkhir(data, 'pas', siswaId, mapelId);
  let sum = 0, w = 0;
  if (h > 0) { sum += h * (bobot.harian / totalBobot); w++; }
  if (p > 0) { sum += p * (bobot.pts / totalBobot); w++; }
  if (pa > 0) { sum += pa * (bobot.pas / totalBobot); w++; }
  return w > 0 ? Math.round(sum) : 0;
}

export function hasRemedial(data, type, siswaId, mapelId) {
  const n = getNilai(data, type, siswaId, mapelId);
  return !!(n && n.nilai_asli && n.nilai_asli.length > 0);
}
export function getNilaiAkhirSimulasi(data, siswaId, mapelId, simBobot) {
  const bobot = simBobot || { harian: 50, pts: 30, pas: 20 };
  let totalBobot = bobot.harian + bobot.pts + bobot.pas;
  if (totalBobot === 0) totalBobot = 100;
  const h = getRataAkhir(data, 'harian', siswaId, mapelId);
  const p = getRataAkhir(data, 'pts', siswaId, mapelId);
  const pa = getRataAkhir(data, 'pas', siswaId, mapelId);
  let sum = 0, w = 0;
  if (h > 0) { sum += h * (bobot.harian / totalBobot); w++; }
  if (p > 0) { sum += p * (bobot.pts / totalBobot); w++; }
  if (pa > 0) { sum += pa * (bobot.pas / totalBobot); w++; }
  return w > 0 ? Math.round(sum) : 0;
}
