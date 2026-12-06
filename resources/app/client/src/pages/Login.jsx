import React, { useState } from 'react';
import { login } from '../auth.js';
import { roleById, roleLabel } from '../helpers.js';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';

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
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-blue-200">PR</div>
          <h1 className="text-xl font-bold text-slate-800">Masuk sebagai <span className="text-blue-600">{role.label}</span></h1>
          <p className="text-sm text-slate-500">{role.desc}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
          <div className="p-5">
            {msg && (
              <div className={'mb-4 px-3 py-2 rounded-lg text-sm ' +
                (msg.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700')}>
                {msg.text}
              </div>
            )}

            <form onSubmit={doLogin} className="space-y-4">
              <div>
                <label className={labelCls}>Username</label>
                <input className={inputCls} value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Masukkan username" required autoComplete="username" />
              </div>
              <div>
                <label className={labelCls}>Password</label>
                <input type="password" className={inputCls} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukkan password" required autoComplete="current-password" />
              </div>
              <button type="submit" disabled={busy}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60">
                {busy ? 'Memproses...' : 'Masuk'}
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-400 my-4">
              <span className="flex-1 h-px bg-slate-200"></span> atau
              <span className="flex-1 h-px bg-slate-200"></span>
            </div>

            <button onClick={onGoRegister}
              className="w-full py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">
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
