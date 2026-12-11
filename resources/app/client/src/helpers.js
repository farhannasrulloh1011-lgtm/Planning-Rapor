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
      operatorNama: operatorNama || '', jabatan: 'operator', operatorFoto: '',
      kehadiran: {}, catatanWali: {}, deskripsiMapel: {},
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
    nilai: { harian: {}, pts: {}, pas: {} }, ekstrakurikuler: [], tahun: '26/27', semester: 'Ganjil'
  };
}

/**
 * Bagian data yang berubah untuk disimpan (dipakai App.save).
 * Halaman mengikuti pola `{ ...data, bagian: nilaiBaru }` sehingga bagian
 * yang tidak disentuh tetap memakai referensi objek yang sama.
 *
 * @returns null bila tidak ada perubahan; objek berisi bagian yang berubah;
 *          atau `next` utuh bila perbandingan referensi tidak aman
 *          (belum ada prev, bukan objek, atau objek yang sama / mutasi).
 */
export function changedSections(prev, next) {
  if (!prev || !next || typeof next !== 'object' || next === prev) return next;
  const changed = {};
  Object.keys(next).forEach((k) => { if (prev[k] !== next[k]) changed[k] = next[k]; });
  return Object.keys(changed).length ? changed : null;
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

/**
 * Temukan baris guru (teachers) milik user yang sedang login.
 * Urutan tautan:
 *   1. users.guru_access.teacher_id (hasil sinkron/aktivasi format baru),
 *   2. teachers.user_id bila tersedia pada baris guru,
 *   3. konvensi lama username 'guru_<id guru>' (akun tersinkron lama).
 * Mengembalikan null bila tidak ada yang cocok. Dipakai halaman guru
 * (Beranda, Input Mapel, Input Nilai) dan filterGuruAccess di lib/db.js
 * agar akun ber-username slug (mis. 'farhan') tetap dikenali.
 */
export function findGuruForUser(guruList, user) {
  if (!user || !Array.isArray(guruList) || !guruList.length) return null;
  let ga = user.guru_access || {};
  if (typeof ga === 'string') { try { ga = JSON.parse(ga); } catch (e) { ga = {}; } }
  if (ga.teacher_id) {
    const g = guruList.find(x => String(x.id) === String(ga.teacher_id));
    if (g) return g;
  }
  if (user.id) {
    const g = guruList.find(x => String(x.userId || x.user_id || '') === String(user.id));
    if (g) return g;
  }
  const uname = String(user.username || '');
  if (uname.startsWith('guru_')) {
    const g = guruList.find(x => String(x.id) === uname.slice(5));
    if (g) return g;
  }
  return null;
}

/** Hapus satu mapel dari data beserta entri nilainya (cascade).
 *  Kunci nilai berbentuk "${siswaId}_${mapelId}", jadi entri yang
 *  berakhiran "_<mapelId>" dibuang dari semua jenis penilaian.
 *  Mengembalikan objek data BARU (data asli tidak diubah). */
export function removeMapelCascade(data, mapelId) {
  const src = data || {};
  const id = String(mapelId || '');
  const nilai = { ...(src.nilai || {}) };
  Object.keys(nilai).forEach((t) => {
    if (!nilai[t]) return;
    nilai[t] = { ...nilai[t] };
    Object.keys(nilai[t]).forEach((k) => {
      if (k.endsWith('_' + id)) delete nilai[t][k];
    });
  });
  return {
    ...src,
    mapel: (src.mapel || []).filter(m => String(m.id) !== id),
    nilai
  };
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
