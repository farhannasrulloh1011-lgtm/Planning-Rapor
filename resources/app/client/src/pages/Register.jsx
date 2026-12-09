import React, { useState } from 'react';
import { register } from '../auth.js';

/**
 * HALAMAN DAFTAR — pengganti views/register.ejs.
 * Mendaftarkan SATU sekolah baru + akun Operator (peran yang masuk).
 * Peran lain (Kepala Sekolah, Guru Mapel, Wali Kelas) dibuat oleh Operator
 * lewat halaman Pengguna, karena butuh data sekolah yang sudah ada.
 */
export default function Register({ onBack, onGoLogin }) {
  const [schoolName, setSchoolName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const doRegister = async (e) => {
    e.preventDefault();
    setMsg(null); setBusy(true);
    try {
      await register({ username: username.trim(), password, school_name: schoolName.trim() });
      setMsg({ type: 'success', text: 'Pendaftaran berhasil! Menyiapkan aplikasi...' });
      setTimeout(() => { window.location.href = '/react/'; }, 800);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Pendaftaran gagal' });
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070709] p-4 text-slate-100">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="animate-float-slow absolute -left-28 -top-28 h-96 w-96 rounded-full bg-brand-600/35 blur-3xl" />
        <div className="animate-float-slow-reverse absolute -bottom-36 -right-24 h-[26rem] w-[26rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-[size:54px_54px] [mask-image:radial-gradient(ellipse_65%_60%_at_50%_45%,black,transparent)]" />
      </div>
      <div className="animate-rise relative z-10 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 text-white flex items-center justify-center font-extrabold text-lg shadow-lg shadow-brand-600/25">PR</div>
          <h1 className="text-xl font-extrabold text-white">Daftar <span className="bg-gradient-to-r from-brand-300 to-violet-300 bg-clip-text text-transparent">Sekolah Baru</span></h1>
          <p className="text-sm text-slate-400">Satu akun Operator untuk satu sekolah</p>
        </div>

        <div className="glass-light rounded-[24px] overflow-hidden">
          <div className="p-5">
            {msg && (
              <div className={'mb-4 ' +
                (msg.type === 'error' ? 'alert-error' : 'alert-success')} role="alert">
                {msg.text}
              </div>
            )}

            <form onSubmit={doRegister} className="space-y-4">
              <div>
                <label className="field-label">Nama Sekolah</label>
                <input className="field" value={schoolName} onChange={e => setSchoolName(e.target.value)}
                  placeholder="Contoh: SD Negeri 1" required />
              </div>
              <div>
                <label className="field-label">Username</label>
                <input className="field" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Minimal 3 karakter" required minLength={3} autoComplete="username" />
                <div className="text-xs text-slate-400 mt-1">Digunakan untuk login. Contoh: sdn1_2026</div>
              </div>
              <div>
                <label className="field-label">Password</label>
                <input type="password" className="field" value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Minimal 4 karakter" required minLength={4} autoComplete="new-password" />
              </div>

              <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-700">
                Akun yang dibuat berperan <strong>Operator</strong>. Kepala Sekolah &amp; Guru
                dibuat setelahnya lewat menu <strong>Pengguna</strong>.
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Mendaftarkan...' : 'Daftar'}
              </button>
            </form>
          </div>

          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
            <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-700">
              &larr; Halaman awal
            </button>
            <button onClick={onGoLogin} className="text-xs text-blue-600 hover:underline">
              Sudah punya akun? Masuk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
