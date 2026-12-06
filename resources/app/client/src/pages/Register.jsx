import React, { useState } from 'react';
import { register } from '../auth.js';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';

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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-blue-200">PR</div>
          <h1 className="text-xl font-bold text-slate-800">Daftar <span className="text-blue-600">Sekolah Baru</span></h1>
          <p className="text-sm text-slate-500">Satu akun Operator untuk satu sekolah</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
          <div className="p-5">
            {msg && (
              <div className={'mb-4 px-3 py-2 rounded-lg text-sm ' +
                (msg.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700')}>
                {msg.text}
              </div>
            )}

            <form onSubmit={doRegister} className="space-y-4">
              <div>
                <label className={labelCls}>Nama Sekolah</label>
                <input className={inputCls} value={schoolName} onChange={e => setSchoolName(e.target.value)}
                  placeholder="Contoh: SD Negeri 1" required />
              </div>
              <div>
                <label className={labelCls}>Username</label>
                <input className={inputCls} value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Minimal 3 karakter" required minLength={3} autoComplete="username" />
                <div className="text-xs text-slate-400 mt-1">Digunakan untuk login. Contoh: sdn1_2026</div>
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input type="password" className={inputCls} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Minimal 4 karakter" required minLength={4} autoComplete="new-password" />
              </div>

              <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-700">
                Akun yang dibuat berperan <strong>Operator</strong>. Kepala Sekolah &amp; Guru
                dibuat setelahnya lewat menu <strong>Pengguna</strong>.
              </div>

              <button type="submit" disabled={busy}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60">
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
