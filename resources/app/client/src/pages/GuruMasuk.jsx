import React, { useEffect, useState } from 'react';
import { listGuru, guruLoginByKey, activateGuruAccount, authMode } from '../auth.js';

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070709] p-4 text-slate-100">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="animate-float-slow absolute -left-28 -top-28 h-96 w-96 rounded-full bg-emerald-600/30 blur-3xl" />
        <div className="animate-float-slow-reverse absolute -bottom-36 -right-24 h-[26rem] w-[26rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-[size:54px_54px] [mask-image:radial-gradient(ellipse_65%_60%_at_50%_45%,black,transparent)]" />
      </div>
      <div className="animate-rise relative z-10 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-500 text-white flex items-center justify-center font-extrabold text-lg shadow-lg shadow-emerald-600/25">PR</div>
          <h1 className="text-xl font-extrabold text-white">Masuk sebagai <span className="bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">Guru</span></h1>
          <p className="text-sm text-slate-400 mt-1">
            {isSb ? 'Pilih nama Anda, buat password sekali, lalu langsung masuk.' : 'Pilih akun Anda untuk melanjutkan'}
          </p>
        </div>

        <div className="glass-light rounded-[24px] p-5">
          {err && (
            <div className="alert-error mb-4" role="alert">{err}</div>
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
                  <label className="field-label">Password Baru (min. 6 karakter)</label>
                  <input type="password" required minLength={6} autoComplete="new-password"
                    className="field" value={password} onChange={e => setPassword(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">Ulangi Password</label>
                  <input type="password" required minLength={6} autoComplete="new-password"
                    className="field" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button type="button" disabled={busy} onClick={() => { setPicked(null); setErr(null); }}
                  className="btn-secondary">
                  &larr; Kembali
                </button>
                <button type="submit" disabled={busy} className="btn-success flex-1">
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
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-px hover:border-emerald-300 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 disabled:translate-y-0 disabled:opacity-60">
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
