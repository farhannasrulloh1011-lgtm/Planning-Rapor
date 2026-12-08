import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { doLogout } from '../api.js';
import { roleLabel } from '../helpers.js';

const TITLES = {
  beranda: 'Beranda', siswa: 'Data Siswa', peta_mapel: 'Peta Mapel', guru: 'Data Guru',
  mapel: 'Skema Penilaian', nilai: 'Manajemen Nilai', rekap: 'Data Rekap', monitoring: 'Monitoring',
  sertifikat: 'Sertifikat', deadlines: 'Tenggat Waktu', activity: 'Aktivitas User',
  pengguna: 'Manajemen Pengguna', guru_mapel: 'Input Mapel', guru_nilai: 'Input Nilai',
  update_app: 'Update Aplikasi', apresiasi: 'Menu Apresiasi'
};

// Halaman yang sudah punya versi React. Yang lain masih vanilla (app lama).
const ENABLED = new Set(['beranda', 'activity', 'deadlines', 'guru', 'mapel', 'peta_mapel', 'pengguna', 'guru_mapel', 'siswa', 'monitoring', 'nilai', 'guru_nilai', 'rekap', 'update_app']);

export default function Layout({ children }) {
  const { role, page, navigate, username, displayName, schoolName, data } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isKepsekOps = role === 'kepsek' || role === 'operator';
  const isOps = role === 'operator';
  const isGuru = role === 'guru';

  const siswaCount = data?.siswa?.length || 0;
  const guruCount = data?.guru?.length || 0;
  const mapelCount = data?.mapel?.length || 0;

  const go = (p) => { navigate(p); setSidebarOpen(false); };

  const Item = ({ p, label, icon, badge, show = true }) => show ? (
    <div
      onClick={ENABLED.has(p) ? () => go(p) : undefined}
      className={'flex items-center gap-2 px-3 py-2 rounded-lg select-none ' +
        (page === p ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100') +
        (ENABLED.has(p) ? ' cursor-pointer' : ' opacity-40 cursor-not-allowed')}
      title={ENABLED.has(p) ? undefined : 'Belum dikonversi ke React'}
    >
      <span className="w-5 text-center"><i className={icon}></i></span>
      <span className="flex-1">{label}</span>
      {badge != null && <span className="text-xs bg-slate-200 text-slate-600 rounded-full px-2">{badge}</span>}
    </div>
  ) : null;

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className={'w-64 bg-white border-r border-slate-200 flex flex-col fixed inset-y-0 left-0 z-20 transition-transform ' +
        (sidebarOpen ? 'translate-x-0' : '-translate-x-full') + ' md:translate-x-0 md:static'}>
        <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-200">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">PR</div>
          <div>
            <h1 className="font-bold leading-tight">Planning <span className="text-blue-600">Rapor</span></h1>
            <div className="text-xs text-slate-500">{schoolName}</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-1 text-sm">
          <Item p="beranda" label="Beranda" icon="bx bxs-dashboard" />
          {isKepsekOps && <div className="px-3 pt-3 pb-1 text-xs uppercase text-slate-400">Data Master</div>}
          <Item p="siswa" label="Data Siswa" icon="bx bxs-group" badge={siswaCount} show={isKepsekOps} />
          <Item p="peta_mapel" label="Peta Mapel" icon="bx bx-map" />
          <Item p="guru" label="Data Guru" icon="bx bxs-chalkboard" badge={guruCount} show={isKepsekOps} />
          <Item p="nilai" label="Manajemen Nilai" icon="bx bxs-edit-alt" show={isKepsekOps} />
          <Item p="rekap" label="Data Rekap" icon="bx bxs-server" show={isKepsekOps} />
          <Item p="monitoring" label="Monitoring" icon="bx bxs-line-chart" show={isKepsekOps} />
          <Item p="sertifikat" label="Sertifikat" icon="bx bxs-certification" show={isKepsekOps} />
          {isKepsekOps && <div className="px-3 pt-3 pb-1 text-xs uppercase text-slate-400">Administrasi</div>}
          <Item p="deadlines" label="Tenggat Waktu" icon="bx bxs-calendar-exclamation" show={isKepsekOps} />
          <Item p="activity" label="Aktivitas User" icon="bx bxs-time" show={isKepsekOps} />
          <Item p="pengguna" label="Manajemen Pengguna" icon="bx bxs-user-detail" show={isOps} />
          <Item p="update_app" label="Update App" icon="bx bxs-download" show={isOps} />
          {isGuru && <div className="px-3 pt-3 pb-1 text-xs uppercase text-slate-400">Guru</div>}
          <Item p="guru_mapel" label="Input Mapel" icon="bx bxs-book-open" show={isGuru} />
          <Item p="guru_nilai" label="Input Nilai" icon="bx bxs-edit" show={isGuru} />
          <Item p="mapel" label="Skema Penilaian" icon="bx bxs-bulb" badge={mapelCount} show={isGuru} />
          <Item p="apresiasi" label="Apresiasi" icon="bx bxs-gift" show={isGuru} />
          <div className="my-1 border-t border-slate-200" />
          <div onClick={() => window.location.reload()} className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-slate-600 hover:bg-slate-100">
            <span className="w-5 text-center"><i className="bx bx-refresh"></i></span><span>Refresh</span>
          </div>
        </nav>
        <div className="flex items-center gap-3 px-4 py-3 border-t border-slate-200">
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold">
            {(username || 'O').charAt(0).toUpperCase()}
          </div>
          <div className="leading-tight">
            <div className="text-sm font-medium">{displayName || username}</div>
            <div className="text-xs text-slate-400">{roleLabel(role)}</div>
          </div>
        </div>
      </aside>

      {/* Konten */}
      <div className="flex-1 flex flex-col min-w-0 md:ml-0">
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(o => !o)} className="md:hidden text-xl">&#9776;</button>
            <h2 className="font-semibold">{TITLES[page] || page}</h2>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-xs px-2 py-1 rounded bg-slate-100 text-slate-500">{displayName || username}</span>
            <span className="text-xs px-2 py-1 rounded bg-blue-100 text-blue-700">{role === 'kepsek' ? 'Kepsek' : role === 'guru' ? 'Guru' : 'Operator'}</span>
            <button onClick={() => doLogout()} className="px-3 py-1.5 rounded-lg bg-red-500 text-white hover:bg-red-600">Keluar</button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-auto">{children}</main>
      </div>

      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black/30 z-10 md:hidden" />}
    </div>
  );
}
