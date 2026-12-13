// ============================================================================
// Lapisan data Supabase — menerjemahkan kontrak `/api/*` ke query PostgreSQL.
//
// Dipakai HANYA saat isSupabaseMode === true (lihat lib/supabase.js).
// Saat mode Express, api.js tetap memakai fetch seperti biasa.
//
// PRINSIP (AGENTS.md §2.2): bentuk objek yang dikembalikan DIJAGA PERSIS
// sama dengan backend Express, supaya 13 halaman React tidak perlu berubah:
//   GET  /api/data  -> { sekolah, siswa, guru, mapel, nilai, ekstrakurikuler, tahun }
//   POST /api/save  -> { ok, updated_at }
//   GET  /api/deadlines, /api/activity, /api/users, /api/monitoring/*, ...
//
// Semua query menyaring `school_id` secara EKSPLISIT selain mengandalkan RLS,
// supaya tetap benar walau RLS belum aktif — dan supaya salah konfigurasi
// terdeteksi sebagai "0 baris" yang jelas, bukan bocor data lintas sekolah.
//
// 9 tabel yang disentuh: schools, students, teachers, teacher_kelas, subjects,
// grades, grade_entries, deadlines, activity_log (+ grade_entries_backup,
// extracurriculars, users sebagai pelengkap).
// ============================================================================
import { supabase } from './supabase.js';
import { genId, defaultData, findGuruForUser } from '../helpers.js';
import { planGuruSync } from './usersync.js';
import { guruFromTeachers, assignmentsFromGuru, guruAccessFromAssignments, gabungMapelGuru } from './penugasan.js';
import { rencanaSimpanMapel, guruIdDariUser } from './mapel.js';
import { patchResetSekolah } from './reset.js';

const ASSESS = ['harian', 'pts', 'pas'];
const CHUNK = 500; // batas baris per request Supabase/PostgREST

/** Error yang mudah dipahami user, termasuk deteksi skema belum dipasang. */
function fail(error, ctx) {
  const msg = (error && error.message) || String(error);
  if (/does not exist|schema cache|Could not find the table/i.test(msg)) {
    throw new Error('Tabel Supabase belum ada — jalankan supabase/schema.sql di SQL Editor dulu.');
  }
  throw new Error(ctx + ': ' + msg);
}

/** Select satu tabel, terfilter sekolah. */
async function rows(table, cols, schoolId) {
  let q = supabase.from(table).select(cols || '*');
  if (schoolId) q = q.eq('school_id', schoolId);
  const { data, error } = await q;
  if (error) fail(error, table);
  return data || [];
}

/** true bila error berarti tabel belum dibuat (fitur opsional belum dipasang). */
function isMissingTable(error) {
  const msg = (error && error.message) || '';
  return /does not exist|schema cache|Could not find the table/i.test(msg);
}

/** Seperti rows(), tetapi mengembalikan null bila tabel belum ada di Supabase
 *  (mis. SQL `penugasan` belum dijalankan). Error lain tetap dilempar. */
async function rowsOptional(table, cols, schoolId) {
  let q = supabase.from(table).select(cols || '*');
  if (schoolId) q = q.eq('school_id', schoolId);
  const { data, error } = await q;
  if (error) {
    if (isMissingTable(error)) return null;
    fail(error, table);
  }
  return data || [];
}

/** Insert/upsert per-chunk (PostgREST membatasi ukuran body). */
async function upsert(table, chunkRows) {
  for (let i = 0; i < chunkRows.length; i += CHUNK) {
    const part = chunkRows.slice(i, i + CHUNK);
    const { error } = await supabase.from(table).upsert(part, { onConflict: 'id' });
    if (error) fail(error, 'simpan ' + table);
  }
}

async function del(table, ids) {
  if (!ids || !ids.length) return;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { error } = await supabase.from(table).delete().in('id', ids.slice(i, i + CHUNK));
    if (error) fail(error, 'hapus ' + table);
  }
}

// ===========================================================================
// ME  (GET /api/me)
// ===========================================================================
export async function sbMe() {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth || !auth.session) return { user: null, school: null };

  const { data: u, error } = await supabase
    .from('users')
    .select('id, username, display_name, school_id, role, guru_access, is_active')
    .eq('auth_uid', auth.session.user.id)
    .maybeSingle();
  if (error) fail(error, 'users');
  if (!u) return { user: null, school: null, registered: false };
  if (u.is_active === false) throw new Error('Akun tidak aktif');

  const { data: s, error: sErr } = await supabase
    .from('schools').select('id, name, address, kepala_sekolah').eq('id', u.school_id).maybeSingle();
  if (sErr) fail(sErr, 'schools');

  const user = shapeUser(u);
  // Hak akses guru diturunkan dari PENUGASAN (bukan dari JSON yang boleh
  // basi): wali kelas = kelas yang dibina, guru mapel = mapel yang diampu.
  // Fallback ke guru_access tersimpan bila tabel penugasan belum dipasang.
  if (user && user.role === 'guru') {
    const teacherId = (user.guru_access || {}).teacher_id;
    if (teacherId) {
      const asg = await rowsOptional('penugasan', '*', u.school_id);
      const dariPenugasan = asg ? guruAccessFromAssignments(asg, teacherId) : null;
      if (dariPenugasan) user.guru_access = { ...user.guru_access, ...dariPenugasan };
    }
  }

  return { user, school: s || null };
}

export function shapeUser(u) {
  if (!u) return null;
  let ga = u.guru_access || {};
  if (typeof ga === 'string') { try { ga = JSON.parse(ga); } catch (e) { ga = {}; } }
  return {
    id: u.id, username: u.username, display_name: u.display_name,
    school_id: u.school_id, role: u.role, guru_access: ga
  };
}

// ===========================================================================
// GET /api/data  — baca seluruh tabel lalu susun jadi kontrak lama
// ===========================================================================
export async function sbGetSchoolData(user) {
  const schoolId = user.school_id;

  const [schoolR, siswaR, guruR, mapelR, ekskulR, gradeR, entR, bakR] = await Promise.all([
    supabase.from('schools').select('name, address, kepala_sekolah, app_data').eq('id', schoolId).maybeSingle(),
    rows('students', '*', schoolId),
    rows('teachers', '*', schoolId),
    rows('subjects', '*', schoolId),
    rows('extracurriculars', '*', schoolId),
    rows('grades', '*', schoolId),
    rows('grade_entries', '*', schoolId),
    rows('grade_entries_backup', '*', schoolId)
  ]);
  if (schoolR.error) fail(schoolR.error, 'schools');

  const school = schoolR.data || {};
  const appData = school.app_data || {};
  const rawSekolah = appData.sekolah || {};

  // --- teacher_kelas (tabel turunan, tanpa school_id) -> filter by teacher id
  const guruIds = guruR.map(t => t.id);
  let kelasRows = [];
  if (guruIds.length) {
    const { data, error } = await supabase
      .from('teacher_kelas').select('teacher_id, kelas').in('teacher_id', guruIds);
    if (error) fail(error, 'teacher_kelas');
    kelasRows = data || [];
  }
  const kelasByTeacher = {};
  kelasRows.forEach(r => {
    (kelasByTeacher[r.teacher_id] = kelasByTeacher[r.teacher_id] || []).push(r.kelas);
  });

  // Penugasan (wali/mapel) sebagai sumber utama; null bila SQL-nya belum
  // dipasang -> tetap memakai kolom teachers/teacher_kelas seperti dulu.
  const penugasanR = await rowsOptional('penugasan', '*', schoolId);

  // --- nilai: 1 baris per (siswa, mapel, jenis) -> key "${siswaId}_${mapelId}"
  const mapelGuruMap = {};
  mapelR.forEach(m => { mapelGuruMap[m.id] = m.guru_id || ''; });

  const entByGrade = {}, bakByGrade = {};
  entR.forEach(e => { (entByGrade[e.grade_id] = entByGrade[e.grade_id] || []).push(e); });
  bakR.forEach(e => { (bakByGrade[e.grade_id] = bakByGrade[e.grade_id] || []).push(e); });

  const nilai = { harian: {}, pts: {}, pas: {} };
  gradeR.forEach(g => {
    const key = g.siswa_id + '_' + g.mapel_id;
    const ent = (entByGrade[g.id] || []).slice().sort((a, b) => a.idx - b.idx);
    const bak = (bakByGrade[g.id] || []).slice().sort((a, b) => a.idx - b.idx);
    if (!nilai[g.jenis]) nilai[g.jenis] = {};
    nilai[g.jenis][key] = {
      nilai: ent.map(e => e.nilai),
      nilai_asli: bak.length ? bak.map(e => e.nilai) : [],
      guruId: mapelGuruMap[g.mapel_id] || ''
    };
  });

  const d = {
    sekolah: buildSekolah(school, rawSekolah),
    siswa: siswaR.map(s => ({
      id: s.id, nama: s.nama, nis: s.nis, nisn: s.nisn, kelas: s.kelas,
      jk: s.jk, tempatLahir: s.tempat_lahir, tglLahir: s.tgl_lahir,
      agama: s.agama, alamat: s.alamat, ayah: s.ayah, ibu: s.ibu
    })),
    guru: guruFromTeachers(guruR, penugasanR, kelasByTeacher),
    mapel: mapelR.map(m => ({ id: m.id, nama: m.nama, kkm: m.kkm, kelompok: m.kelompok, guruId: m.guru_id })),
    nilai,
    ekstrakurikuler: ekskulR.map(e => ({ nama: e.nama, nilai: e.nilai })),
    tahun: appData.tahun || '26/27',
    semester: appData.semester || rawSekolah.semester || 'Ganjil'
  };
  if (appData.ambilKelas) d.ambilKelas = appData.ambilKelas;

  // Mapel yang diinput guru sendiri (subjects.guru_id) digabung ke guru yang
  // sama, supaya langsung terbaca dashboard admin/wali dan Peta Mapel.
  d.guru = gabungMapelGuru(d.guru, d.mapel);

  return filterGuruAccess(d, user);
}

/** Padanan defaultData() + overlay kolom schools + overlay app_data.sekolah. */
function buildSekolah(school, raw) {
  const base = defaultData(school.name || '', '').sekolah;
  const out = {
    ...base,
    nama: school.name || '',
    alamat: school.address || '',
    kepalaSekolah: school.kepala_sekolah || '',
    logoSekolah: '', kecamatan: ''
  };
  // Overlay app_data.sekolah (kecuali bobotNilai/gradeThreshold yang ditangani khusus)
  Object.keys(raw || {}).forEach(k => {
    if (k !== 'bobotNilai' && k !== 'gradeThreshold') out[k] = raw[k];
  });
  if (raw && raw.bobotNilai) out.bobotNilai = raw.bobotNilai;
  if (raw && raw.gradeThreshold) out.gradeThreshold = raw.gradeThreshold;
  return out;
}

/** Filter siswa/nilai untuk role guru (persis /api/data di Express). */
function filterGuruAccess(d, user) {
  if (user.role !== 'guru') return d;

  const ga = user.guru_access || {};
  const guruData = findGuruForUser(d.guru || [], user)
    || (d.guru || []).find(g => g.id === (user.username || '').replace('guru_', ''));

  // Guru Mapel: lihat semua siswa
  if (guruData && guruData.jenis === 'guru_mapel') return d;

  // Wali Kelas: filter per kelas
  let kelasArr = (ga.kelas || []).map(String);
  if (!kelasArr.length && guruData && guruData.kelas) {
    kelasArr = guruData.kelas.split(',').map(k => k.trim());
  }
  if (kelasArr.length) {
    const allowed = d.siswa.filter(s => kelasArr.indexOf(s.kelas) >= 0).map(s => s.id);
    d.siswa = d.siswa.filter(s => allowed.indexOf(s.id) >= 0);
    ASSESS.forEach(t => {
      if (!d.nilai[t]) return;
      const f = {};
      Object.keys(d.nilai[t]).forEach(key => {
        if (allowed.indexOf(key.split('_')[0]) >= 0) f[key] = d.nilai[t][key];
      });
      d.nilai[t] = f;
    });
  }
  return d;
}

// ===========================================================================
// POST /api/save  — tulis balik ke tabel (semantik diff sama dgn Express)
// ===========================================================================
export async function sbSaveData(payload, user) {
  const schoolId = user.school_id;
  const now = new Date().toISOString();

  if (user.role === 'guru') {
    // Guru hanya boleh ubah nilai, mapel, dan profil (paritas Express)
    if (payload.nilai) await saveNilai(schoolId, payload.nilai, user.id);
    if (payload.mapel) await saveMapel(schoolId, payload.mapel, user);
    if (payload.sekolah) await saveSekolahPartial(schoolId, payload.sekolah, { operatorNama: 1, operatorFoto: 1, bobotNilai: 1, gradeThreshold: 1, petaMapel: 1, kehadiran: 1, catatanWali: 1, deskripsiMapel: 1 });
  } else {
    if (payload.siswa) await saveSiswa(schoolId, payload.siswa);
    if (payload.guru) await saveGuru(schoolId, payload.guru);
    if (payload.mapel) await saveMapel(schoolId, payload.mapel, user);
    if (payload.nilai) await saveNilai(schoolId, payload.nilai, user.id);
    if (payload.ekstrakurikuler) await saveEkskul(schoolId, payload.ekstrakurikuler);
    if (payload.sekolah || payload.tahun || payload.semester || payload.ambilKelas) {
      await saveAppData(schoolId, payload);
    }
  }
  return { ok: true, updated_at: now };
}

async function saveSiswa(schoolId, arr) {
  const existing = await rows('students', 'id', schoolId);
  const incoming = arr.map(s => s.id).filter(Boolean);
  await del('students', existing.filter(s => !incoming.includes(s.id)).map(s => s.id));

  await upsert('students', arr.map(s => ({
    id: s.id || genId(), school_id: schoolId,
    nama: s.nama || '', nis: s.nis || '', nisn: s.nisn || '', kelas: s.kelas || '',
    jk: s.jk || '', tempat_lahir: s.tempatLahir || '', tgl_lahir: s.tglLahir || '',
    agama: s.agama || '', alamat: s.alamat || '', ayah: s.ayah || '', ibu: s.ibu || ''
  })));
}

async function saveGuru(schoolId, arr) {
  const existing = await rows('teachers', 'id', schoolId);
  const incoming = arr.map(g => g.id).filter(Boolean);
  await del('teachers', existing.filter(g => !incoming.includes(g.id)).map(g => g.id));

  // id dijamin dulu supaya baris teacher_kelas menunjuk ke id yang benar
  const withIds = arr.map(g => ({ ...g, id: g.id || genId() }));

  await upsert('teachers', withIds.map(g => ({
    id: g.id, school_id: schoolId,
    user_id: g.userId || null,
    nama: g.nama || '', nip: g.nip || '',
    wali_kelas: !!g.waliKelas,
    jenis: g.jenis || 'wali_kelas',
    mapel_id: g.mapelId || '',
    jumlah_siswa: parseInt(g.jumlahSiswa, 10) || 0
  })));

  // teacher_kelas: hapus lalu pasang ulang (turunan dari teachers)
  const ids = withIds.map(g => g.id);
  if (ids.length) {
    const { error } = await supabase.from('teacher_kelas').delete().in('teacher_id', ids);
    if (error) fail(error, 'teacher_kelas');
  }
  const tk = [];
  withIds.forEach(g => {
    String(g.kelas || '').split(',').map(k => k.trim()).filter(Boolean)
      .forEach(k => tk.push({ id: genId(), teacher_id: g.id, kelas: k }));
  });
  if (tk.length) {
    const { error } = await supabase.from('teacher_kelas').upsert(tk, { onConflict: 'id' });
    if (error) fail(error, 'teacher_kelas');
  }

  // Penugasan (wali/mapel) ditulis ulang dari bentuk guru yang sama.
  // Dilewati bila tabel penugasan belum dipasang di database.
  if (ids.length) {
    const asg = assignmentsFromGuru(withIds);
    const { error: delErr } = await supabase.from('penugasan').delete().in('teacher_id', ids);
    if (delErr && !isMissingTable(delErr)) fail(delErr, 'penugasan');
    if (!delErr && asg.length) {
      const { error: insErr } = await supabase.from('penugasan').insert(
        asg.map(a => ({ id: genId(), school_id: schoolId, ...a })));
      if (insErr) fail(insErr, 'penugasan');
    }
  }
}

async function saveMapel(schoolId, arr, user) {
  const isStaff = !user || user.role !== 'guru';
  const guruId = isStaff ? '' : guruIdDariUser(user);
  const existing = await rows('subjects', 'id, guru_id', schoolId);
  const withIds = (arr || []).map(m => ({ ...m, id: m.id || genId() }));

  // Aturan kepemilikan: guru hanya menulis/menghapus mapelnya sendiri;
  // mapel guru lain tidak pernah ditimpa. Staf tetap mengelola semua.
  const { upsert: akanDitulis, hapus } = rencanaSimpanMapel({
    existing: existing.map(m => ({ id: m.id, guruId: m.guru_id || '' })),
    incoming: withIds, guruId, isStaff
  });

  await del('subjects', hapus);
  await upsert('subjects', akanDitulis.map(m => ({
    id: m.id, school_id: schoolId,
    nama: m.nama || '', kkm: parseInt(m.kkm, 10) || 70,
    kelompok: m.kelompok || 'A', guru_id: m.guruId || ''
  })));
}

async function saveEkskul(schoolId, arr) {
  // Express: replace-all (DELETE semua lalu insert ulang)
  const { error } = await supabase.from('extracurriculars').delete().eq('school_id', schoolId);
  if (error) fail(error, 'extracurriculars');
  const mapped = (arr || []).map(e => ({
    id: genId(), school_id: schoolId, nama: e.nama || '', nilai: e.nilai || ''
  }));
  if (mapped.length) await upsert('extracurriculars', mapped);
}

async function saveNilai(schoolId, nilai, userId) {
  const existing = await rows('grades', '*', schoolId);
  const byKey = {};
  existing.forEach(g => { byKey[g.siswa_id + '_' + g.mapel_id + '_' + g.jenis] = g; });

  const newGrades = [];
  const work = []; // { gradeId, siswaId, mapelId, jenis, entry }

  ASSESS.forEach(jenis => {
    const map = nilai[jenis] || {};
    Object.keys(map).forEach(key => {
      const parts = key.split('_');
      const siswaId = parts[0];
      const mapelId = parts.slice(1).join('_');
      const entry = map[key] || {};
      const found = byKey[siswaId + '_' + mapelId + '_' + jenis];
      if (found) {
        work.push({ gradeId: found.id, siswaId, mapelId, jenis, entry });
      } else {
        const id = genId();
        byKey[siswaId + '_' + mapelId + '_' + jenis] = { id };
        newGrades.push({ id, school_id: schoolId, siswa_id: siswaId, mapel_id: mapelId, jenis });
        work.push({ gradeId: id, siswaId, mapelId, jenis, entry });
      }
    });
  });

  if (newGrades.length) await upsert('grades', newGrades);

  // Tulis ulang entries per grade: hapus lalu insert (idx = urutan array)
  for (const w of work) {
    const vals = (w.entry.nilai || []);
    const { error: dErr } = await supabase.from('grade_entries').delete().eq('grade_id', w.gradeId);
    if (dErr) fail(dErr, 'grade_entries');
    if (vals.length) {
      const { error } = await supabase.from('grade_entries').upsert(
        vals.map((v, i) => ({ id: genId(), school_id: schoolId, grade_id: w.gradeId, idx: i, nilai: v === '' || v === null ? null : Number(v) })),
        { onConflict: 'id' });
      if (error) fail(error, 'grade_entries');
    }

    if (w.entry.nilai_asli) {
      const bak = w.entry.nilai_asli;
      const { error: bErr } = await supabase.from('grade_entries_backup').delete().eq('grade_id', w.gradeId);
      if (bErr) fail(bErr, 'grade_entries_backup');
      if (bak.length) {
        const { error } = await supabase.from('grade_entries_backup').upsert(
          bak.map((v, i) => ({ id: genId(), school_id: schoolId, grade_id: w.gradeId, idx: i, nilai: v === '' || v === null ? null : Number(v) })),
          { onConflict: 'id' });
        if (error) fail(error, 'grade_entries_backup');
      }
    }
  }

  if (userId && work.length) {
    await logActivity(schoolId, userId, 'save_nilai', { count: work.length });
  }
}

/** Update app_data blob (sekolah/tahun/ambilKelas) + kolom schools. */
async function saveAppData(schoolId, payload) {
  const { data: school, error } = await supabase
    .from('schools').select('app_data').eq('id', schoolId).maybeSingle();
  if (error) fail(error, 'schools');
  const appData = (school && school.app_data) || {};
  if (payload.sekolah) appData.sekolah = payload.sekolah;
  if (payload.tahun) appData.tahun = payload.tahun;
  if (payload.semester) appData.semester = payload.semester;
  if (payload.ambilKelas) appData.ambilKelas = payload.ambilKelas;

  const { error: uErr } = await supabase.from('schools')
    .update({ app_data: appData, updated_at: new Date().toISOString() }).eq('id', schoolId);
  if (uErr) fail(uErr, 'schools');
}

/** Guru: hanya field tertentu yang boleh diubah (paritas Express). */
async function saveSekolahPartial(schoolId, sekolah, allowed) {
  const { data: school, error } = await supabase
    .from('schools').select('app_data').eq('id', schoolId).maybeSingle();
  if (error) fail(error, 'schools');
  const appData = (school && school.app_data) || {};
  const cur = appData.sekolah || {};
  Object.keys(allowed).forEach(k => { if (sekolah[k] !== undefined) cur[k] = sekolah[k]; });
  appData.sekolah = cur;
  const { error: uErr } = await supabase.from('schools')
    .update({ app_data: appData, updated_at: new Date().toISOString() }).eq('id', schoolId);
  if (uErr) fail(uErr, 'schools');
}

// ===========================================================================
// DEADLINES
// ===========================================================================
export async function sbDeadlines(schoolId) {
  const { data, error } = await supabase.from('deadlines')
    .select('*').eq('school_id', schoolId).order('tenggat', { ascending: true });
  if (error) fail(error, 'deadlines');
  return data || [];
}

export async function sbAddDeadline(schoolId, body, userId) {
  const { jenis, mapel_id, kelas, tenggat, semester, tahun_ajaran } = body || {};
  if (!jenis || !tenggat) throw new Error('Jenis dan tenggat harus diisi');
  const id = genId();
  const { error } = await supabase.from('deadlines').insert({
    id, school_id: schoolId, jenis, mapel_id: mapel_id || '', kelas: kelas || '',
    tenggat, semester: semester || '1', tahun_ajaran: tahun_ajaran || '26/27',
    created_by: userId || ''
  });
  if (error) fail(error, 'deadlines');
  await logActivity(schoolId, userId, 'add_deadline', { jenis });
  return { ok: true, id };
}

export async function sbDeleteDeadline(schoolId, id, userId) {
  if (!id) throw new Error('ID diperlukan');
  const { error } = await supabase.from('deadlines').delete().eq('id', id);
  if (error) fail(error, 'deadlines');
  await logActivity(schoolId, userId, 'delete_deadline', { id });
  return { ok: true };
}

// ===========================================================================
// ACTIVITY LOG
// ===========================================================================
export async function sbActivity(schoolId, limit) {
  const { data, error } = await supabase.from('activity_log')
    .select('*, users(display_name, username, role)')
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false })
    .limit(limit || 100);
  if (error) fail(error, 'activity_log');
  // Bentuk persis JOIN Express: field user menempel rata di objek
  return (data || []).map(r => {
    const u = r.users || {};
    const { users, ...rest } = r;
    return { ...rest, display_name: u.display_name, username: u.username, role: u.role };
  });
}

export async function logActivity(schoolId, userId, action, detail) {
  const { error } = await supabase.from('activity_log').insert({
    id: genId(), school_id: schoolId, user_id: userId || null,
    action, detail: detail || {}
  });
  if (error) fail(error, 'activity_log');
}

// ===========================================================================
// USERS
// ===========================================================================
export async function sbUsers(schoolId) {
  const { data, error } = await supabase.from('users')
    .select('id, username, display_name, role, is_active, guru_access, last_login, created_at, auth_uid')
    .eq('school_id', schoolId).order('role').order('display_name');
  if (error) fail(error, 'users');
  return (data || []).map(u => {
    let ga = u.guru_access || {};
    if (typeof ga === 'string') { try { ga = JSON.parse(ga); } catch (e) { ga = {}; } }
    return { ...u, guru_access: ga };
  });
}

/**
 * Buat user baru. Catatan jujur: password disimpan di Supabase Auth
 * (auth.users) — di sini hanya baris `users` yang ditulis, dan itu butuh
 * signUp terpisah. Lihat auth.js sbRegisterUser().
 */
export async function sbCreateUser(schoolId, body, actorId) {
  const { username, password, display_name, role, guru_access } = body || {};
  if (!username || !password || !role) throw new Error('Username, password, dan role harus diisi');
  const uname = username.trim().toLowerCase();

  const { data: dup } = await supabase.from('users')
    .select('id').eq('school_id', schoolId).eq('username', uname).maybeSingle();
  if (dup) throw new Error('Username sudah digunakan');

  const id = genId();
  const { error } = await supabase.from('users').insert({
    id, school_id: schoolId, username: uname, display_name: display_name || uname,
    role, guru_access: guru_access || {}, password_hash: password,
    is_active: true
  });
  if (error) fail(error, 'users');
  await logActivity(schoolId, actorId, 'create_user', { username: uname, role });
  return { ok: true, id };
}

export async function sbUpdateUser(schoolId, body, actorId) {
  const { id, username, display_name, role, guru_access, is_active } = body || {};
  if (!id) throw new Error('ID user diperlukan');
  const patch = {};
  if (username !== undefined) {
    const uname = String(username || '').trim().toLowerCase();
    if (!uname) throw new Error('Username harus diisi');
    if (!/^[a-z0-9._-]+$/.test(uname)) {
      throw new Error('Username hanya boleh huruf kecil, angka, titik, strip, atau garis bawah');
    }
    const { data: cur, error: curErr } = await supabase.from('users')
      .select('id, username, auth_uid').eq('id', id).eq('school_id', schoolId).maybeSingle();
    if (curErr) fail(curErr, 'users');
    if (!cur) throw new Error('User tidak ditemukan');
    const curUname = String(cur.username || '').toLowerCase();
    // Akun yang sudah aktif login memakai email sintetis dari username saat
    // aktivasi. Mengganti username di public.users saja akan membuat login
    // berikutnya gagal ("Username atau password salah"), jadi kunci di sini.
    if (cur.auth_uid && uname !== curUname) {
      throw new Error('Username akun yang sudah aktif tidak dapat diubah. Ubah Nama Tampilan saja, atau nonaktifkan akun ini.');
    }
    if (uname !== curUname) {
      const { data: dup, error: dupErr } = await supabase.from('users')
        .select('id').eq('school_id', schoolId).eq('username', uname).maybeSingle();
      if (dupErr) fail(dupErr, 'users');
      if (dup && String(dup.id) !== String(id)) throw new Error('Username sudah digunakan');
      patch.username = uname;
    }
  }
  if (display_name !== undefined) patch.display_name = display_name;
  if (role !== undefined) patch.role = role;
  if (guru_access !== undefined) patch.guru_access = guru_access;
  if (is_active !== undefined) patch.is_active = !!is_active;
  if (Object.keys(patch).length) {
    const { error } = await supabase.from('users').update(patch)
      .eq('id', id).eq('school_id', schoolId);
    if (error) fail(error, 'users');
  }
  await logActivity(schoolId, actorId, 'update_user',
    patch.username ? { id, username: patch.username } : { id });
  return { ok: true };
}

export async function sbDeleteUser(schoolId, id, actorId) {
  if (!id) throw new Error('ID user diperlukan');
  const { error } = await supabase.from('users')
    .update({ is_active: false }).eq('id', id).eq('school_id', schoolId);
  if (error) fail(error, 'users');
  await logActivity(schoolId, actorId, 'delete_user', { id });
  return { ok: true };
}

/**
 * Hapus akun PERMANEN (POST /api/users/delete-permanent) — beda dari
 * sbDeleteUser di atas yang hanya menonaktifkan (is_active=false).
 * Baris users benar-benar dihapus; baris teachers tidak ikut terhapus
 * (teachers.user_id menjadi NULL lewat FK ON DELETE SET NULL).
 * Pengaman: tidak boleh menghapus akun sendiri, tidak boleh menghapus
 * satu-satunya Operator aktif, dan tidak boleh menghapus akun yang sudah
 * aktif (auth_uid terisi) — menghapus barisnya saja akan meninggalkan akun
 * Supabase Auth yatim yang memakai email sintetis username yang sama.
 * Untuk akun aktif gunakan Nonaktif (sbDeleteUser).
 */
export async function sbHardDeleteUser(schoolId, id, actorId) {
  if (!id) throw new Error('ID user diperlukan');
  if (String(actorId) === String(id)) throw new Error('Tidak dapat menghapus akun yang sedang digunakan');
  const { data: target, error: tErr } = await supabase.from('users')
    .select('id, username, display_name, role, auth_uid')
    .eq('id', id).eq('school_id', schoolId).maybeSingle();
  if (tErr) fail(tErr, 'users');
  if (!target) throw new Error('User tidak ditemukan');
  if (target.auth_uid) {
    throw new Error('Akun ini sudah aktif dan tertaut ke login Supabase, jadi tidak dapat dihapus permanen dari sini. Gunakan Nonaktif untuk menonaktifkan akun.');
  }
  if (target.role === 'operator') {
    const { data: ops, error: oErr } = await supabase.from('users')
      .select('id').eq('school_id', schoolId).eq('role', 'operator').eq('is_active', true);
    if (oErr) fail(oErr, 'users');
    if ((ops || []).length <= 1) throw new Error('Tidak dapat menghapus satu-satunya akun Operator');
  }
  const { error } = await supabase.from('users').delete().eq('id', id).eq('school_id', schoolId);
  if (error) fail(error, 'users');
  await logActivity(schoolId, actorId, 'delete_user_permanent', { id, username: target.username });
  return { ok: true };
}

/**
 * Reset data sekolah ke kondisi awal tanpa instal ulang (khusus Operator).
 *
 * Menghapus data akademik: nilai (entri/backup/grade), rombel guru,
 * penugasan, guru, mapel, siswa, ekstrakurikuler, dan tenggat. Akun login
 * TIDAK dihapus supaya operator tetap bisa masuk (auth.users hanya bisa
 * dihapus lewat hak istimewa server); opsi deactivateUsers menonaktifkan
 * akun lain. app_data dirapikan lewat patchResetSekolah(). Aktivitas reset
 * dicatat di activity_log.
 */
export async function sbResetSchool(schoolId, actorId, actorRole, opsi = {}) {
  const { includeProfile = false, deactivateUsers = false } = opsi || {};
  if (actorRole !== 'operator') throw new Error('Hanya Operator yang boleh mereset data sekolah');

  const hapus = async (table) => {
    const { error } = await supabase.from(table).delete().eq('school_id', schoolId);
    if (error) fail(error, 'reset ' + table);
  };

  // 1. nilai: entri dulu, baru grade
  await hapus('grade_entries_backup');
  await hapus('grade_entries');
  await hapus('grades');

  // 2. rombel guru (tabel turunan tanpa school_id) + penugasan
  const guruIds = (await rows('teachers', 'id', schoolId)).map(t => t.id);
  if (guruIds.length) {
    const { error } = await supabase.from('teacher_kelas').delete().in('teacher_id', guruIds);
    if (error) fail(error, 'reset teacher_kelas');
  }
  await hapus('penugasan');

  // 3. data master
  for (const t of ['teachers', 'subjects', 'students', 'extracurriculars', 'deadlines']) {
    await hapus(t);
  }

  // 4. schools: profil/pengaturan + kunci link guru
  const { data: sch, error: sErr } = await supabase
    .from('schools').select('app_data').eq('id', schoolId).maybeSingle();
  if (sErr) fail(sErr, 'schools');
  const patch = {
    ...patchResetSekolah({ appData: sch && sch.app_data, includeProfile }),
    login_key: null, login_key_created_at: '', login_key_used: false, login_key_expires: null
  };
  if (includeProfile) {
    Object.assign(patch, { address: '', kepala_sekolah: '', npsn: '', kecamatan: '', operator_nama: '', logo_url: '' });
  }
  const { error: uErr } = await supabase.from('schools').update(patch).eq('id', schoolId);
  if (uErr) fail(uErr, 'schools');

  // 5. opsi: nonaktifkan akun lain (akun operator tetap aktif)
  if (deactivateUsers) {
    const { error } = await supabase.from('users').update({ is_active: false })
      .eq('school_id', schoolId).neq('id', actorId);
    if (error) fail(error, 'users');
  }

  await logActivity(schoolId, actorId, 'reset_sekolah', { includeProfile, deactivateUsers });
  return { ok: true };
}

/**
 * Sinkron akun guru (POST /api/sync-guru-accounts) — padanan handler
 * Express: setiap guru yang belum punya akun dibuatkan akun guru.
 * Username-nya dari slug nama guru (mudah diingat, akhiran -2/-3 bila
 * bentrok; lihat lib/usersync.js), dan guru_access ikut membawa jenis,
 * kelas, dan teacher_id dari baris teachers — supaya label role di
 * Manajemen Pengguna cocok dengan Data Guru dan hubungan akun↔guru
 * tidak putus bila username diganti manual lewat Edit User.
 * Akun sinkron format lama ('guru_<id guru>') tetap dikenali sebagai
 * sudah tersinkron dan tidak dibuatkan duplikat.
 *
 * CATATAN JUJUR: sama seperti sbCreateUser di atas, ini hanya menulis
 * baris `users` (belum baris auth.users) — login guru mode Supabase tetap
 * menunggu keputusan Edge Function/Fase 4. Yang diperbaiki di sini adalah
 * tombolnya tidak lagi jatuh ke server Express tanpa sesi.
 */
export async function sbSyncGuruAccounts(schoolId, actorId, actorRole) {
  if (actorRole && actorRole !== 'operator') {
    throw new Error('Hanya Operator yang boleh sinkronisasi akun guru');
  }
  const teachers = await rows('teachers', 'id, nama, jenis, user_id', schoolId);
  if (teachers.length) {
    // kelas per guru ada di tabel turunan teacher_kelas
    const { data: tk, error: tkErr } = await supabase.from('teacher_kelas')
      .select('teacher_id, kelas').in('teacher_id', teachers.map(t => t.id));
    if (tkErr) fail(tkErr, 'teacher_kelas');
    const kelasByTeacher = {};
    (tk || []).forEach(r => { (kelasByTeacher[r.teacher_id] = kelasByTeacher[r.teacher_id] || []).push(r.kelas); });
    teachers.forEach(t => { t.kelas = kelasByTeacher[t.id] || []; });
  }
  const { data: existing, error } = await supabase.from('users')
    .select('id, username, guru_access').eq('school_id', schoolId);
  if (error) fail(error, 'users');

  const plan = planGuruSync(teachers, existing || []);
  if (plan.length) {
    const { error: insErr } = await supabase.from('users').insert(plan.map(p => ({
      id: genId(), school_id: schoolId, username: p.username,
      password_hash: null, display_name: p.display_name,
      role: 'guru', guru_access: { mapel_ids: [], kelas: p.kelas, jenis: p.jenis, teacher_id: p.teacher_id }, is_active: true
    })));
    if (insErr) fail(insErr, 'users sync');
    await logActivity(schoolId, actorId, 'sync_guru_accounts', { created: plan.length });
  }
  return { ok: true, created: plan.length };
}

// ===========================================================================
// MAGIC LINK GURU
// ===========================================================================
export async function sbGenerateGuruLink(schoolId, actorId) {
  const key = genId();
  const now = new Date().toISOString();
  const { error } = await supabase.from('schools').update({
    login_key: key, login_key_created_at: now, login_key_used: false
  }).eq('id', schoolId);
  if (error) fail(error, 'schools');
  await logActivity(schoolId, actorId, 'generate_guru_link', {});
  // Mode Supabase: arahkan ke halaman React (validasi key via RPC di
  // halaman), BUKAN /guru-masuk/<key> — rute lama itu divalidasi server
  // Express ke database SQLite sehingga link ini akan selalu 404.
  return { ok: true, key, link: window.location.origin + '/react/?guru-masuk=' + encodeURIComponent(key) };
}

export async function sbGuruLoginList() {
  const { data, error } = await supabase.from('users')
    .select('id, display_name').eq('role', 'guru').eq('is_active', true)
    .order('display_name');
  if (error) fail(error, 'users');
  return (data || []).map(g => ({ id: g.id, nama: g.display_name }));
}

// ===========================================================================
// SAVE-PROFILE  (POST /api/save-profile)
// ===========================================================================
export async function sbSaveProfile(schoolId, body, userId) {
  const { nama, npsn, alamat, kecamatan, kepalaSekolah, operatorNama, jabatan,
    logoSekolah, operatorFoto } = body || {};

  const { data: school, error } = await supabase.from('schools')
    .select('app_data').eq('id', schoolId).maybeSingle();
  if (error) fail(error, 'schools');
  const appData = (school && school.app_data) || {};
  const s = appData.sekolah || {};
  if (nama !== undefined) s.nama = nama;
  if (npsn !== undefined) s.npsn = npsn;
  if (alamat !== undefined) s.alamat = alamat;
  if (kecamatan !== undefined) s.kecamatan = kecamatan;
  if (kepalaSekolah !== undefined) s.kepalaSekolah = kepalaSekolah;
  if (operatorNama !== undefined) s.operatorNama = operatorNama;
  if (jabatan !== undefined) s.jabatan = jabatan;
  if (logoSekolah !== undefined) s.logoSekolah = logoSekolah;
  if (operatorFoto !== undefined) s.operatorFoto = operatorFoto;
  appData.sekolah = s;

  const patch = {
    app_data: appData, updated_at: new Date().toISOString(),
    name: nama || '', address: alamat || '', kepala_sekolah: kepalaSekolah || ''
  };
  const { error: uErr } = await supabase.from('schools').update(patch).eq('id', schoolId);
  if (uErr) fail(uErr, 'schools');

  if (operatorNama && operatorNama.trim()) {
    const { error: uu } = await supabase.from('users')
      .update({ display_name: operatorNama.trim() }).eq('id', userId);
    if (uu) fail(uu, 'users');
  }
  await logActivity(schoolId, userId, 'update_profile', {});
  return { ok: true };
}

// ===========================================================================
// MONITORING — dihitung di client dari tabel yang sama ( Express menghitung
// di server ). Hasilnya identik karena logika disalin apa adanya.
// ===========================================================================
function rataOf(entries) {
  const nums = entries.filter(v => v !== '' && v !== null && v !== undefined).map(Number);
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length * 10) / 10;
}

async function monitoringBase(schoolId) {
  const [siswa, mapel, guru, gradeR, entR, schoolR] = await Promise.all([
    rows('students', '*', schoolId),
    rows('subjects', '*', schoolId),
    rows('teachers', '*', schoolId),
    rows('grades', '*', schoolId),
    rows('grade_entries', '*', schoolId),
    supabase.from('schools').select('app_data').eq('id', schoolId).maybeSingle()
  ]);
  if (schoolR.error) fail(schoolR.error, 'schools');

  const entByGrade = {};
  entR.forEach(e => { (entByGrade[e.grade_id] = entByGrade[e.grade_id] || []).push(e); });
  const entVals = {};
  Object.keys(entByGrade).forEach(k => {
    entVals[k] = entByGrade[k].slice().sort((a, b) => a.idx - b.idx).map(e => e.nilai);
  });

  const kelasR = guru.length
    ? await supabase.from('teacher_kelas').select('teacher_id, kelas').in('teacher_id', guru.map(g => g.id))
    : { data: [], error: null };
  if (kelasR.error) fail(kelasR.error, 'teacher_kelas');
  const kelasBy = {};
  (kelasR.data || []).forEach(r => { (kelasBy[r.teacher_id] = kelasBy[r.teacher_id] || []).push(r.kelas); });

  // Sumber penugasan yang sama dengan halaman Data Guru (bila SQL-nya ada).
  const penugasanR = await rowsOptional('penugasan', '*', schoolId);
  const gurus = gabungMapelGuru(guruFromTeachers(guru, penugasanR, kelasBy), mapel);

  const rata = (type, siswaId, mapelId) => {
    const g = gradeR.find(x => x.siswa_id === siswaId && x.mapel_id === mapelId && x.jenis === type);
    if (!g) return 0;
    return rataOf(entVals[g.id] || []);
  };

  return { siswa, mapel, guru: gurus, gradeR, entVals, rata, appData: (schoolR.data && schoolR.data.app_data) || {} };
}

/** Cakupan guru mapel vs wali kelas (dipakai progress & sanitization). */
function scopeOf(g, siswa, mapel) {
  if (g.jenis === 'guru_mapel') {
    const ids = Array.isArray(g.mapelIds) ? g.mapelIds : [];
    return {
      myMapel: mapel.filter(m => ids.includes(m.id) || m.id === g.mapel_id || m.guru_id === g.id),
      mySiswa: siswa
    };
  }
  const EXCLUDE = ['m1', 'm8'];
  const myMapel = mapel.filter(m => EXCLUDE.indexOf(m.id) < 0);
  const kelasArr = g.kelas ? g.kelas.split(',').map(k => k.trim()) : [];
  const mySiswa = kelasArr.length ? siswa.filter(s => kelasArr.indexOf(s.kelas) >= 0) : [];
  return { myMapel, mySiswa };
}

export async function sbMonitoringProgress(schoolId) {
  const b = await monitoringBase(schoolId);
  const guruProgress = b.guru.map(g => {
    const { myMapel, mySiswa } = scopeOf(g, b.siswa, b.mapel);
    let totalCell = 0, ph = 0, pts = 0, pas = 0;
    myMapel.forEach(m => mySiswa.forEach(s => {
      totalCell++;
      if (b.rata('harian', s.id, m.id) > 0) ph++;
      if (b.rata('pts', s.id, m.id) > 0) pts++;
      if (b.rata('pas', s.id, m.id) > 0) pas++;
    }));
    const pct = n => totalCell > 0 ? Math.round(n / totalCell * 100) : 0;
    return {
      id: g.id, nama: g.nama, jenis: g.jenis,
      totalSiswa: mySiswa.length, totalMapel: myMapel.length,
      progressPH: pct(ph), progressPTS: pct(pts), progressPAS: pct(pas)
    };
  });
  return { guruProgress, totalSiswa: b.siswa.length, totalMapel: b.mapel.length };
}

export async function sbMonitoringSanitization(schoolId) {
  const b = await monitoringBase(schoolId);
  const LABEL = { harian: 'Harian', pts: 'PTS', pas: 'PAS' };
  const alerts = [];
  b.guru.forEach(g => {
    const { myMapel, mySiswa } = scopeOf(g, b.siswa, b.mapel);
    myMapel.forEach(m => mySiswa.forEach(s => {
      ASSESS.forEach(t => {
        const gr = b.gradeR.find(x => x.siswa_id === s.id && x.mapel_id === m.id && x.jenis === t);
        const vals = gr ? (b.entVals[gr.id] || []) : [];
        const has = vals.length > 0;
        const base = { guruNama: g.nama, kelas: s.kelas, mapelNama: m.nama, siswaNama: s.nama, jenis: LABEL[t] };
        if (has) {
          vals.forEach((v, i) => {
            if (typeof v === 'number' && (v > 100 || v < 0)) {
              alerts.push({ ...base, type: 'Nilai tidak valid (>100 atau <0)', detail: 'Nilai ke-' + (i + 1) + ' = ' + v });
            }
          });
        } else {
          alerts.push({ ...base, type: 'Nilai kosong', detail: 'Belum diinput' });
        }
      });
    }));
  });
  return { alerts, total: alerts.length };
}

export async function sbMonitoringWarning(schoolId) {
  const b = await monitoringBase(schoolId);
  const bobot = (b.appData.sekolah && b.appData.sekolah.bobotNilai) || { harian: 50, pts: 30, pas: 20 };
  const critical = [];

  const getNA = (siswaId, mapelId) => {
    const totalBobot = (bobot.harian + bobot.pts + bobot.pas) || 100;
    let sum = 0, w = 0;
    [['harian', bobot.harian], ['pts', bobot.pts], ['pas', bobot.pas]].forEach(([t, bob]) => {
      const r = b.rata(t, siswaId, mapelId);
      if (r > 0) { sum += r * (bob / totalBobot); w++; }
    });
    return w > 0 ? Math.round(sum) : 0;
  };

  b.mapel.forEach(m => {
    const guruMap = {}, mapelGuruMap = {};
    b.guru.forEach(g => {
      if (g.jenis === 'guru_mapel' && g.mapel_id) mapelGuruMap[g.mapel_id] = g;
      else (g.kelas ? g.kelas.split(',').map(x => x.trim()) : []).forEach(k => { guruMap[k] = g; });
    });

    b.siswa.forEach(s => {
      const na = getNA(s.id, m.id);
      if (na === 0) return;
      const reasons = [];
      if (na < m.kkm) reasons.push('NA (' + na + ') < KKM (' + m.kkm + ')');

      const hGrade = b.gradeR.find(x => x.siswa_id === s.id && x.mapel_id === m.id && x.jenis === 'harian');
      if (hGrade) {
        const h = b.entVals[hGrade.id] || [];
        if (h.length >= 2) {
          const drop = h[0] - h[1];
          if (drop > 20) reasons.push('PH turun drastis: PH1=' + h[0] + ' → PH2=' + h[1] + ' (turun ' + drop + ' poin)');
        }
      }

      if (reasons.length) {
        const rg = mapelGuruMap[m.id] || guruMap[s.kelas] || '-';
        critical.push({
          siswaNama: s.nama, kelas: s.kelas, mapelNama: m.nama,
          guruNama: (rg && rg.nama) || rg, na, kkm: m.kkm, reasons
        });
      }
    });
  });
  return { critical, total: critical.length };
}
