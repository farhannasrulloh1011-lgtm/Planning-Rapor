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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070709] p-4 text-slate-100">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="animate-float-slow absolute -left-28 -top-28 h-96 w-96 rounded-full bg-brand-600/35 blur-3xl" />
        <div className="animate-float-slow-reverse absolute -bottom-36 -right-24 h-[26rem] w-[26rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-[size:54px_54px] [mask-image:radial-gradient(ellipse_65%_60%_at_50%_45%,black,transparent)]" />
      </div>
      <div className="animate-rise relative z-10 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 text-white flex items-center justify-center font-extrabold text-xl shadow-lg shadow-brand-600/25">PR</div>
          <h1 className="text-2xl font-extrabold text-white">Planning <span className="bg-gradient-to-r from-brand-300 to-violet-300 bg-clip-text text-transparent">Rapor</span></h1>
          <p className="text-sm text-slate-400 mt-1">Aplikasi Manajemen Nilai — Tahun 26/27</p>
        </div>

        <div className="glass-light rounded-[24px] overflow-hidden">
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
                className="field cursor-pointer"
              >
                {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </div>

            {/* ---- Kartu penjelas peran terpilih ---- */}
            <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5">
              <div className="text-sm font-medium text-slate-700">{role.label}</div>
              <div className="text-xs text-slate-500 mt-0.5">{role.desc}</div>
            </div>

            <button type="submit" className="btn-primary w-full">
              Lanjut
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex-1 h-px bg-slate-200"></span>
              atau
              <span className="flex-1 h-px bg-slate-200"></span>
            </div>

            <button type="button" onClick={() => onPick('register')}
              className="btn-secondary w-full">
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
