import React, { useEffect, useState } from 'react';
import { listGuru, guruLoginByKey, activateGuruAccount, authMode } from '../auth.js';

const inputCls = 'w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';

/**
 * Halaman magic-link guru — pengganti views/guru_masuk.ejs.
 * Dibuka dari URL /guru-masuk/:key.
 *
 * Mode Express : perilaku lama — klik nama langsung masuk tanpa password
 *                (sesi Express lewat /api/guru-login-by-key).
 * Mode Supabase: AKTIVASI akun — guru memilih namanya lalu membuat
 *                password sendiri sekali (lihat activateGuruAccount);
 *                setelah itu login password biasa berfungsi. Akun yang
 *                sudah aktif ditandai dan diarahkan ke halaman login utama.
 */
export default function GuruMasuk({ pageKey }) {
  const isSb = authMode === 'supabase';
  const [gurus, setGurus] = useState(null); // null = masih memuat
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await listGuru(pageKey);
        if (alive) setGurus(Array.isArray(list) ? list : []);
      } catch (e) {
        if (alive) { setGurus([]); setErr(e.message || 'Gagal memuat daftar guru'); }
      }
    })();
    return () => { alive = false; };
  }, [pageKey]);

  const pick = async (g) => {
    if (busy) return;
    if (isSb) {
      if (g.claimed) {
        setErr('Akun ' + (g.nama || g.username) + ' sudah diaktifkan. Silakan masuk lewat halaman utama dengan username & password Anda.');
        return;
      }
      setPicked(g);
      setPassword(''); setConfirmPw(''); setErr(null);
      return;
    }
    setBusy(true); setErr(null);
    try {
      await guruLoginByKey(pageKey, g.id);
      window.location.href = '/react/';
    } catch (e) {
      setErr(e.message || 'Gagal masuk');
      setBusy(false);
    }
  };

  const aktivasi = async (e) => {
    e.preventDefault();
    if (!picked || busy) return;
    if (password.length < 6) { setErr('Password minimal 6 karakter'); return; }
    if (password !== confirmPw) { setErr('Konfirmasi password tidak sama'); return; }
    setBusy(true); setErr(null);
    try {
      await activateGuruAccount(picked.username, password, pageKey);
      window.location.href = '/react/';
    } catch (err2) {
      setErr(err2.message || 'Aktivasi gagal');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-emerald-200">PR</div>
          <h1 className="text-xl font-bold text-slate-800">Masuk sebagai <span className="text-emerald-600">Guru</span></h1>
          <p className="text-sm text-slate-500 mt-1">
            {isSb ? 'Pilih nama Anda, buat password sekali, lalu langsung masuk.' : 'Pilih akun Anda untuk melanjutkan'}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-5">
          {err && (
            <div className="mb-4 px-3 py-2 rounded-lg text-sm bg-red-50 text-red-700">{err}</div>
          )}

          {picked && isSb ? (
            <form onSubmit={aktivasi}>
              <p className="text-sm text-slate-600 mb-1">
                Akun: <strong>{picked.nama || picked.username}</strong> (@{picked.username})
              </p>
              <p className="text-xs text-slate-400 mb-4">
                Buat password Anda sendiri. Setelah tersimpan, akun ini bisa masuk lewat halaman utama
                (pilih peran Guru Mapel / Wali Kelas) dengan username &amp; password ini.
              </p>
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Password Baru (min. 6 karakter)</label>
                  <input type="password" required minLength={6} autoComplete="new-password"
                    className={inputCls} value={password} onChange={e => setPassword(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Ulangi Password</label>
                  <input type="password" required minLength={6} autoComplete="new-password"
                    className={inputCls} value={confirmPw} onChange={e => setConfirmPw(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button type="button" disabled={busy} onClick={() => { setPicked(null); setErr(null); }}
                  className="px-4 py-2.5 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60">
                  &larr; Kembali
                </button>
                <button type="submit" disabled={busy}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
                  {busy ? 'Mengaktifkan...' : 'Buat Password & Masuk'}
                </button>
              </div>
            </form>
          ) : gurus === null ? (
            <div className="py-6 text-center text-slate-400">Memuat daftar guru...</div>
          ) : gurus.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Belum ada akun guru. Minta operator membuat akun &amp; link baru.
            </div>
          ) : (
            <div className="space-y-2">
              {gurus.map(g => (
                <button key={g.id} onClick={() => pick(g)} disabled={busy || (isSb && g.claimed)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border border-slate-200 text-left hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-60 transition">
                  <span className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center text-sm font-semibold flex-shrink-0">
                    {(g.nama || '?').charAt(0).toUpperCase()}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-slate-700 truncate">{g.nama}</span>
                    <span className="block text-xs text-slate-400">Guru</span>
                  </span>
                  {isSb && (g.claimed
                    ? <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700 whitespace-nowrap">Sudah aktif</span>
                    : <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 whitespace-nowrap">Belum aktif</span>)}
                </button>
              ))}
            </div>
          )}

          <div className="text-center text-xs text-slate-400 mt-4">
            {busy ? 'Memproses...' : isSb
              ? 'Link berlaku 24 jam. Minta link baru ke operator bila sudah kedaluwarsa.'
              : 'Link hanya berlaku 24 jam sekali pakai.'}
          </div>
        </div>
      </div>
    </div>
  );
}
