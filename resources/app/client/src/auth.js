// Lapisan autentikasi — MODE GANDA (AGENTS.md Fase 1).
//
//   Mode Express (env Supabase KOSONG — kondisi sekarang):
//     memakai endpoint lama /api/login, /api/register, /api/guru-login-by-key.
//     Tidak ada perubahan perilaku sama sekali.
//
//   Mode Supabase (env DIISI):
//     login/register lewat Supabase Auth (email sintetis, lihat lib/supabase.js),
//     baris `users`/`schools` diisi lewat RPC app_register() + tabel users.
//
// Kedua mode menghasilkan bentuk objek yang SAMA, sehingga App.jsx dan
// 13 halaman tidak perlu tahu sedang memakai yang mana.
import { apiPost, apiGet, apiPostJson } from './api.js';
import { supabase, isSupabaseMode, synthEmail } from './lib/supabase.js';

/** Bentuk user yang dikonsumsi App.jsx (sama dengan /api/me). */
function shapeUser(u) {
  if (!u) return null;
  return {
    id: u.id, username: u.username, display_name: u.display_name,
    school_id: u.school_id, role: u.role, guru_access: u.guru_access || {}
  };
}

// ---------------------------------------------------------------------------
// MODE EXPRESS
// ---------------------------------------------------------------------------
async function expressLogin(username, password) {
  const { ok, data } = await apiPostJson('/api/login', { username, password });
  if (!ok) throw new Error((data && data.error) || 'Login gagal');
  return data.user || null;
}

async function expressRegister({ username, password, school_name }) {
  const { ok, data } = await apiPostJson('/api/register', { username, password, school_name });
  if (!ok) throw new Error((data && data.error) || 'Pendaftaran gagal');
  return data;
}

async function expressGuruLoginByKey(key, userId) {
  const { ok, data } = await apiPostJson('/api/guru-login-by-key', { key, userId });
  if (!ok) throw new Error((data && data.error) || 'Gagal masuk');
  return data;
}

// ---------------------------------------------------------------------------
// MODE SUPABASE
// ---------------------------------------------------------------------------
async function sbProfile(session) {
  const { data, error } = await supabase
    .from('users')
    .select('id, username, display_name, school_id, role, guru_access, is_active')
    .eq('auth_uid', session.user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Akun belum terdaftar di sekolah mana pun');
  if (data.is_active === false) throw new Error('Akun tidak aktif');
  return shapeUser(data);
}

async function sbLogin(username, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: synthEmail(username), password
  });
  if (error) {
    // Pesan Supabase berbahasa Inggris & sering bocor soal keberadaan akun.
    throw new Error(/invalid login credentials/i.test(error.message)
      ? 'Username atau password salah' : error.message);
  }
  return sbProfile(data.session);
}

async function sbRegister({ username, password, school_name }) {
  const { data, error } = await supabase.auth.signUp({
    email: synthEmail(username), password
  });
  if (error) throw new Error(error.message);
  if (!data.session) {
    throw new Error('Registrasi gagal: sesi tidak terbentuk (cek penonaktifan email confirm)');
  }
  const { error: rpcErr } = await supabase.rpc('app_register', {
    p_username: username, p_display_name: username, p_school_name: school_name
  });
  if (rpcErr) throw new Error(rpcErr.message);
  return sbProfile(data.session);
}

async function sbGuruLoginByKey(key, userId) {
  // CATATAN JUJUR (Fase 1): magic-link guru di Supabase TIDAK BISA diselesaikan
  // murni dari client. Client hanya punya anon key, sedangkan "masuk sebagai
  // guru X tanpa password" menuntut service role / Edge Function.
  //
  // Pilihan yang ada nanti (Fase 2+, butuh keputusan):
  //   (a) Edge Function `guru-login` (service role) -> validasi key, tandai
  //       dipakai, kirim custom token -> client signInWithCustomToken.
  //   (b) Guru diberi password oleh operator -> cukup signInWithPassword.
  //   (c) Pertahankan jalur Express /api/guru-login-by-key untuk link guru.
  //
  // Sementara itu, mode Supabase memakai jalur (c) agar alur link guru
  // tetap berfungsi; RLS tetap yang menentukan akses datanya.
  return expressGuruLoginByKey(key, userId);
}

// ---------------------------------------------------------------------------
// API TERPUBLIK — App.jsx hanya memakai fungsi di bawah ini
// ---------------------------------------------------------------------------

/** true kalau aplikasi sedang memakai Supabase. */
export const authMode = isSupabaseMode ? 'supabase' : 'express';

/** Login operator/kepsek. Mengembalikan objek user, atau null kalau gagal. */
export async function login(username, password) {
  return isSupabaseMode ? sbLogin(username, password) : expressLogin(username, password);
}

/** Daftar sekolah baru (langsung masuk). Melempar Error kalau gagal. */
export async function register(fields) {
  return isSupabaseMode ? sbRegister(fields) : expressRegister(fields);
}

/** Login guru lewat magic link. Melempar Error kalau gagal. */
export async function guruLoginByKey(key, userId) {
  return isSupabaseMode ? sbGuruLoginByKey(key, userId) : expressGuruLoginByKey(key, userId);
}

/**
 * Siapa saya sekarang. Mengembalikan { user, school } atau { user: null }.
 * Dipakai App.jsx saat boot.
 */
export async function fetchMe() {
  if (isSupabaseMode) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return { user: null, school: null };
    let user = null;
    try {
      user = await sbProfile(data.session);
    } catch (e) {
      // Sesi basi / baris users hilang (mis. data di-reset, token kedaluwarsa).
      // Bukannya menampilkan layar error, buang sesi dan kembali ke halaman
      // masuk supaya user bisa daftar/login lagi. Error jaringan tetap
      // dilempar agar tidak salah logout saat koneksi putus sesaat.
      const m = (e && e.message) ? e.message : String(e);
      if (/belum terdaftar|tidak aktif|JWT|expired|invalid|401/i.test(m)) {
        try { await supabase.auth.signOut(); } catch (e2) {}
        return { user: null, school: null };
      }
      throw e;
    }
    const { data: school } = await supabase
      .from('schools').select('id, name, address, kepala_sekolah').eq('id', user.school_id).maybeSingle();
    return { user, school: school || null };
  }
  try {
    const me = await apiGet('/api/me');
    return { user: me.user || null, school: me.school || null };
  } catch (e) {
    // 401 = belum login (kondisi normal, bukan error).
    // Selain itu error sungguhan -> dilempar supaya App menampilkan pesannya,
    // bukan salah tampil "sesi tidak ditemukan".
    if (/-> 401\b/.test(e && e.message ? e.message : '')) return { user: null, school: null };
    throw e;
  }
}

/** Keluar. */
export async function logout() {
  if (isSupabaseMode) { try { await supabase.auth.signOut(); } catch (e) {} }
  else { try { await apiPost('/api/logout'); } catch (e) {} }
  // Ke Landing React — jangan ke app lama ('/'), lihat catatan di api.js.
  window.location.href = '/react/';
}

/** Aktivasi akun guru (mode Supabase): guru membuat password sendiri
 *  sekali lewat link dari operator, lalu akun loginnya terhubung permanen.
 *  Urutan: pastikan akun ada di link & belum aktif (RPC daftar) -> signUp
 *  (Supabase Auth) -> RPC app_claim_guru_account menghubungkan baris
 *  public.users ke akun Auth tersebut. Setelah ini login password biasa
 *  berfungsi untuk akun guru tersebut. */
export async function activateGuruAccount(username, password, key) {
  if (!isSupabaseMode) throw new Error('Aktivasi password hanya tersedia di mode Supabase');
  const uname = String(username || '').trim().toLowerCase();
  if (!uname) throw new Error('Username harus diisi');
  if (!password || password.length < 6) throw new Error('Password minimal 6 karakter');
  if (!key) throw new Error('Link guru tidak valid');

  const { data: list, error: listErr } = await supabase.rpc('app_list_guru_by_key', { p_key: key });
  if (listErr) throw new Error(listErr.message);
  const guru = (list || []).find(g => String(g.username || '').toLowerCase() === uname);
  if (!guru) throw new Error('Akun guru tidak ditemukan untuk link ini, atau link sudah tidak berlaku');
  if (guru.claimed) throw new Error('Akun guru ini sudah diaktifkan. Silakan masuk lewat halaman utama dengan password Anda.');

  let session = null;
  const { data, error } = await supabase.auth.signUp({ email: synthEmail(uname), password });
  if (error) {
    if (/already.*registered|already exists/i.test(error.message)) {
      // Percobaan ulang: akun Auth mungkin sudah terbentuk dari aktivasi
      // sebelumnya yang claim-nya sempat gagal. Masuk dengan password yang
      // sama, lalu claim di bawah akan menghubungkannya (atau mengenali
      // tautan yang sudah ada).
      const signed = await supabase.auth.signInWithPassword({ email: synthEmail(uname), password });
      if (signed.error || !signed.data.session) {
        throw new Error('Akun guru ini sudah diaktifkan. Silakan masuk lewat halaman utama dengan password Anda.');
      }
      session = signed.data.session;
    } else {
      throw new Error(error.message);
    }
  } else {
    if (!data.session) {
      throw new Error('Aktivasi gagal: sesi tidak terbentuk (cek penonaktifan email confirm)');
    }
    session = data.session;
  }
  const { error: rpcErr } = await supabase.rpc('app_claim_guru_account', { p_username: uname, p_key: key });
  if (rpcErr) {
    try { await supabase.auth.signOut(); } catch (e) {}
    throw new Error(rpcErr.message);
  }
  return sbProfile(session);
}

/** List guru aktif — dipakai halaman /guru-masuk/:key. Di mode Supabase
 *  daftar diambil per-link lewat RPC (baris users tidak terbaca anon
 *  karena RLS) dan menyertakan username + status sudah/belum aktif. */
export async function listGuru(key) {
  if (isSupabaseMode) {
    if (key) {
      const { data, error } = await supabase.rpc('app_list_guru_by_key', { p_key: key });
      if (error) throw new Error(error.message);
      return (data || []).map(g => ({ id: g.id, nama: g.nama, username: g.username, claimed: !!g.claimed }));
    }
    const { data, error } = await supabase
      .from('users').select('id, username, display_name, auth_uid')
      .eq('role', 'guru').eq('is_active', true).order('display_name');
    if (error) throw new Error(error.message);
    return (data || []).map(g => ({ id: g.id, nama: g.display_name, username: g.username, claimed: !!g.auth_uid }));
  }
  return apiGet('/api/guru-login-list');
}
