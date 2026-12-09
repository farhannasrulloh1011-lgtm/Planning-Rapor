import React, { useState } from 'react';
import { login } from '../auth.js';
import { roleById, roleLabel } from '../helpers.js';

/**
 * Cek apakah akun cocok dengan peran yang dipilih di landing page.
 * Mengembalikan pesan galat, atau null kalau cocok.
 *
 * Aturan:
 *  - users.role (operator|kepsek|guru) harus cocok — ini dipakai 13 halaman.
 *  - Guru Mapel vs Wali Kelas dibedakan lewat users.guru_access.jenis.
 *    Kalau jenis belum pernah diisi, tetap diterima (akun lama).
 */
export function validateRole(user, roleDef) {
  if (user.role !== roleDef.role) {
    return 'Akun ini terdaftar sebagai ' + roleLabel(user.role) + ', bukan ' + roleDef.label + '.';
  }
  if (roleDef.role === 'guru' && roleDef.jenis) {
    const jenis = (user.guru_access || {}).jenis;
    if (jenis && jenis !== roleDef.jenis) {
      return 'Akun ini terdaftar sebagai ' + roleLabel(jenis) + ', bukan ' + roleDef.label + '.';
    }
  }
  return null;
}

/**
 * HALAMAN MASUK — pengganti views/login.ejs, kini sadar-peran.
 * Dipanggil App.jsx saat pengguna belum masuk (mode Express maupun Supabase).
 */
export default function Login({ roleId = 'operator', onBack, onGoRegister }) {
  const role = roleById(roleId);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const doLogin = async (e) => {
    e.preventDefault();
    setMsg(null); setBusy(true);
    try {
      const user = await login(username.trim(), password);
      if (!user) throw new Error('Login gagal');

      const salah = validateRole(user, role);
      if (salah) { setMsg({ type: 'error', text: salah }); setBusy(false); return; }

      window.location.href = '/react/';
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Tidak bisa terhubung ke server' });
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
          <h1 className="text-xl font-extrabold text-white">Masuk sebagai <span className="bg-gradient-to-r from-brand-300 to-violet-300 bg-clip-text text-transparent">{role.label}</span></h1>
          <p className="text-sm text-slate-400">{role.desc}</p>
        </div>

        <div className="glass-light rounded-[24px] overflow-hidden">
          <div className="p-5">
            {msg && (
              <div className={'mb-4 ' +
                (msg.type === 'error' ? 'alert-error' : 'alert-success')} role="alert">
                {msg.text}
              </div>
            )}

            <form onSubmit={doLogin} className="space-y-4">
              <div>
                <label className="field-label">Username</label>
                <input className="field" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Masukkan username" required autoComplete="username" />
              </div>
              <div>
                <label className="field-label">Password</label>
                <input type="password" className="field" value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukkan password" required autoComplete="current-password" />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Memproses...' : 'Masuk'}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-400 my-4">
              <span className="flex-1 h-px bg-slate-200"></span> atau
              <span className="flex-1 h-px bg-slate-200"></span>
            </div>

            <button onClick={onGoRegister} className="btn-secondary w-full">
              Daftar Sekolah Baru
            </button>
          </div>

          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50">
            <button onClick={onBack} className="text-xs text-slate-500 hover:text-slate-700">
              &larr; Ganti peran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
