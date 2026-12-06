import React, { useState } from 'react';
import { ROLES, roleById } from '../helpers.js';

/**
 * LANDING PAGE TUNGGAL (AGENTS.md §2.4) — pengganti views/landing.ejs.
 * Satu halaman, satu dropdown pemilihan peran, lalu diteruskan ke
 * Login / Register. Dilayani di /react saat pengguna belum masuk.
 */
export default function Landing({ onPick }) {
  const [roleId, setRoleId] = useState('operator');
  const role = roleById(roleId);

  const lanjut = (e) => {
    e.preventDefault();
    onPick(roleId);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl shadow-lg shadow-blue-200">PR</div>
          <h1 className="text-2xl font-bold text-slate-800">Planning <span className="text-blue-600">Rapor</span></h1>
          <p className="text-sm text-slate-500 mt-1">Aplikasi Manajemen Nilai — Tahun 26/27</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
          <div className="px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800 text-sm">Masuk sebagai</h2>
            <p className="text-xs text-slate-400 mt-0.5">Pilih peran Anda untuk melanjutkan</p>
          </div>

          <form onSubmit={lanjut} className="p-5 space-y-4">
            {/* ---- Dropdown pemilihan peran ---- */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Peran</label>
              <select
                value={roleId}
                onChange={e => setRoleId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 cursor-pointer"
              >
                {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </div>

            {/* ---- Kartu penjelas peran terpilih ---- */}
            <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5">
              <div className="text-sm font-medium text-slate-700">{role.label}</div>
              <div className="text-xs text-slate-500 mt-0.5">{role.desc}</div>
            </div>

            <button type="submit"
              className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition">
              Lanjut
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex-1 h-px bg-slate-200"></span>
              atau
              <span className="flex-1 h-px bg-slate-200"></span>
            </div>

            <button type="button" onClick={() => onPick('register')}
              className="w-full py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition">
              Daftar Sekolah Baru
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          Guru masuk lewat link yang diberikan operator.
        </p>
      </div>
    </div>
  );
}
