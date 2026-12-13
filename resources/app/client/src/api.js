// ============================================================================
// Lapisan API — SAKELAR DUA MODE (AGENTS.md Fase 2).
//
//   Mode Express (env Supabase KOSONG) : fetch('/api/...') seperti biasa.
//   Mode Supabase (env DIISI)         : diterjemahkan ke query di lib/db.js.
//
// Halaman-halaman TIDAK BERUBAH: mereka tetap memanggil
// apiGet('/api/data') / apiPost('/api/save', ...) — hanya lapisan ini yang
// berganti. Bentuk objek yang dikembalikan disamakan persis oleh lib/db.js.
// ============================================================================
import { supabase, isSupabaseMode } from './lib/supabase.js';
import * as db from './lib/db.js';

// Cache "siapa saya" supaya tidak query `users`+`schools` berulang kali.
let _me = null;
let _mePromise = null;

/** Dipanggil App.jsx setelah boot supaya cache langsung terisi. */
export function cacheMe(me) { _me = me; }

/** Buang cache (dipakai saat logout). */
export function clearMe() { _me = null; _mePromise = null; }

async function me() {
  if (_me) return _me;
  if (!_mePromise) _mePromise = db.sbMe().then(m => { _me = m; return m; });
  const m = await _mePromise;
  if (!m || !m.user) throw new Error('Belum login');
  return m;
}

/** true kalau path ini punya padanan Supabase. */
function isDataPath(path) {
  return /^\/api\/(me|data|save|deadlines|activity|users|sync-guru-accounts|reset-school|guru-login-list|save-profile|generate-guru-link|monitoring\/)/.test(path);
}

const PUBLIC = ['/api/guru-login-list'];

/** Terjemahkan satu request ke Supabase. null = tidak dikenal -> pakai fetch. */
async function sbDispatch(method, path, body) {
  const key = method + ' ' + path;
  const pub = PUBLIC.includes(path);

  switch (key) {
    case 'GET /api/me': return db.sbMe();
    case 'GET /api/guru-login-list': return db.sbGuruLoginList();

    case 'GET /api/data': return db.sbGetSchoolData((await me()).user);
    case 'POST /api/save': return db.sbSaveData(body, (await me()).user);

    case 'GET /api/deadlines': return db.sbDeadlines((await me()).user.school_id);
    case 'POST /api/deadlines':
      return db.sbAddDeadline((await me()).user.school_id, body, (await me()).user.id);
    case 'POST /api/deadlines/delete':
      return db.sbDeleteDeadline((await me()).user.school_id, body && body.id, (await me()).user.id);

    case 'GET /api/activity': return db.sbActivity((await me()).user.school_id, 200);

    case 'GET /api/users': return db.sbUsers((await me()).user.school_id);
    case 'POST /api/users/create':
      return db.sbCreateUser((await me()).user.school_id, body, (await me()).user.id);
    case 'POST /api/users/update':
      return db.sbUpdateUser((await me()).user.school_id, body, (await me()).user.id);
    case 'POST /api/users/delete':
      return db.sbDeleteUser((await me()).user.school_id, body && body.id, (await me()).user.id);

    case 'POST /api/users/delete-permanent': {
      const u = (await me()).user;
      return db.sbHardDeleteUser(u.school_id, body && body.id, u.id);
    }

    case 'POST /api/sync-guru-accounts': {
      const u = (await me()).user;
      return db.sbSyncGuruAccounts(u.school_id, u.id, u.role);
    }

    case 'POST /api/reset-school': {
      const u = (await me()).user;
      return db.sbResetSchool(u.school_id, u.id, u.role, body || {});
    }

    case 'POST /api/generate-guru-link':
      return db.sbGenerateGuruLink((await me()).user.school_id, (await me()).user.id);

    case 'POST /api/save-profile':
      return db.sbSaveProfile((await me()).user.school_id, body, (await me()).user.id);

    case 'GET /api/monitoring/progress':
      return db.sbMonitoringProgress((await me()).user.school_id);
    case 'GET /api/monitoring/sanitization':
      return db.sbMonitoringSanitization((await me()).user.school_id);
    case 'GET /api/monitoring/warning-system':
      return db.sbMonitoringWarning((await me()).user.school_id);

    default:
      void pub;
      return null; // tidak dikenal -> biarkan pemanggil pakai fetch
  }
}

// ---------------------------------------------------------------------------
// Ekspor publik — dipakai semua halaman
// ---------------------------------------------------------------------------
export async function apiGet(path) {
  if (isSupabaseMode && isDataPath(path)) {
    const r = await sbDispatch('GET', path, null);
    if (r !== null) return r;
  }
  const res = await fetch(path);
  if (!res.ok) throw new Error('GET ' + path + ' -> ' + res.status);
  return res.json();
}

export async function apiPost(path, body) {
  if (isSupabaseMode && isDataPath(path)) {
    const r = await sbDispatch('POST', path, body ?? {});
    if (r !== null) return r;
  }
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {})
  });
  if (!res.ok) throw new Error('POST ' + path + ' -> ' + res.status);
  return res.json().catch(() => ({}));
}

// Versi yang MEMPERTAHANKAN pesan error server.
// apiPost() di atas melempar "POST /api/login -> 401" sehingga pesan asli
// ("Username atau password salah") hilang. Untuk login/register, pesan itulah
// yang dibutuhkan user.
export async function apiPostJson(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {})
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  return { ok: res.ok, status: res.status, data };
}

export async function doLogout() {
  clearMe();
  if (isSupabaseMode) {
    // WAJIB signOut Supabase: sesi aplikasi hidup di Supabase Auth, bukan
    // cookie Express. Versi lama hanya memanggil POST /api/logout (Express)
    // yang tidak punya sesi sehingga gagal diam-diam — setelah diarahkan ke
    // /react/, sesi Supabase yang masih hidup membaca user lama dan dashboard
    // terbuka lagi ("tidak bisa keluar"). scope:'local' = jaring pengaman
    // bila panggilan jaringan ke server auth gagal.
    try { await supabase.auth.signOut(); }
    catch (e) { try { await supabase.auth.signOut({ scope: 'local' }); } catch (e2) {} }
  } else {
    try { await apiPost('/api/logout'); } catch (e) {}
  }
  // Kembali ke Landing React (/react/), BUKAN ke app lama di '/':
  // dulu logout mengirim user ke app Express lama sehingga login berikutnya
  // diam-diam menulis ke database lokal (SQLite), bukan Supabase — dan nama
  // profil sekolah yang diedit di sana tidak konsisten dengan app baru.
  window.location.href = '/react/';
}
