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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 text-white flex items-center justify-center font-extrabold text-lg shadow-lg shadow-brand-600/25">PR</div>
          <h1 className="text-xl font-bold text-slate-800">Masuk sebagai <span className="text-blue-600">{role.label}</span></h1>
          <p className="text-sm text-slate-500">{role.desc}</p>
        </div>

        <div className="bg-white rounded-[24px] shadow-xl shadow-slate-900/5 border border-slate-200/80 overflow-hidden">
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
