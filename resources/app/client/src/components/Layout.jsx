import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { doLogout } from '../api.js';
import { roleLabel } from '../helpers.js';

const TITLES = {
  beranda: 'Beranda', siswa: 'Data Siswa', peta_mapel: 'Peta Mapel', cetak_rapor: 'Rapor Siswa', guru: 'Data Guru',
  mapel: 'Skema Penilaian', nilai: 'Manajemen Nilai', rekap: 'Data Rekap', monitoring: 'Monitoring',
  sertifikat: 'Sertifikat', deadlines: 'Tenggat Waktu', activity: 'Aktivitas User',
  pengguna: 'Manajemen Pengguna', guru_mapel: 'Input Mapel', guru_nilai: 'Input Nilai',
  update_app: 'Update Aplikasi', apresiasi: 'Menu Apresiasi'
};

// Halaman yang sudah punya versi React. Yang lain masih vanilla (app lama).
const ENABLED = new Set(['beranda', 'activity', 'deadlines', 'guru', 'mapel', 'peta_mapel', 'cetak_rapor', 'pengguna', 'guru_mapel', 'siswa', 'monitoring', 'nilai', 'guru_nilai', 'rekap', 'update_app']);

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

  const Item = ({ p, label, icon, badge, show = true }) => {
    if (!show) return null;
    const active = page === p;
    const enabled = ENABLED.has(p);
    return (
      <button
        type="button"
        disabled={!enabled}
        onClick={enabled ? () => go(p) : undefined}
        aria-current={active ? 'page' : undefined}
        title={enabled ? undefined : 'Belum dikonversi ke React'}
        className={
          'group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl px-3 py-2.5 text-left text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 ' +
          (active
            ? 'border border-white/15 bg-white/10 font-semibold text-white shadow-[inset_0_1px_0_0_rgb(255_255_255/0.12),0_10px_24px_-12px_rgb(62_82_245/0.65)] backdrop-blur-xl before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-gradient-to-b before:from-brand-400 before:to-violet-300'
            : enabled
              ? 'border border-transparent text-slate-400 hover:translate-x-0.5 hover:border-white/10 hover:bg-white/5 hover:text-white'
              : 'cursor-not-allowed border border-transparent text-slate-600 opacity-55')
        }
      >
        <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base leading-none transition duration-200 group-hover:scale-110 ' +
          (active
            ? 'bg-gradient-to-br from-brand-600 to-violet-500 text-white shadow-md shadow-brand-600/40'
            : 'bg-white/5 text-slate-400 group-hover:bg-white/10 group-hover:text-brand-200')}>
          <i className={icon}></i>
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge != null && (
          <span className={'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold leading-tight ' +
            (active ? 'bg-gradient-to-r from-brand-500 to-violet-500 text-white' : 'border border-white/10 bg-white/5 text-slate-400')}>
            {badge}
          </span>
        )}
      </button>
    );
  };

  const SectionLabel = ({ children: label }) => (
    <div className="px-3 pb-1.5 pt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
      {label}
    </div>
  );

  return (
    <div className="relative isolate flex min-h-screen overflow-x-clip bg-[#070709] font-sans text-slate-100">
      {/* Latar premium: glow brand yang bergerak sangat pelan (dimatikan saat print/reduced-motion). */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden print:hidden" aria-hidden="true">
        <div className="animate-float-slow absolute -left-28 -top-32 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="animate-float-slow-reverse absolute -right-32 top-1/4 h-[28rem] w-[28rem] rounded-full bg-violet-600/12 blur-3xl" />
        <div className="animate-float-slow absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-violet-600/10 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.022)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.022)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]" />
        <div className="conic-halo animate-spin-slower absolute -top-80 left-1/2 -ml-[360px] h-[720px] w-[720px] rounded-full opacity-25 blur-2xl" />
      </div>

      {/* Sidebar: drawer kaca gelap di tablet/HP, menempel tetap di desktop. */}
      <aside className={
        'glass-dark fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[86vw] flex-col transition-transform duration-300 ease-out print:hidden lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:shrink-0 lg:translate-x-0 ' +
        (sidebarOpen ? 'translate-x-0' : '-translate-x-full')
      }>
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 via-brand-500 to-violet-400 font-extrabold tracking-tight text-white shadow-lg shadow-brand-600/40 ring-1 ring-white/25">
            PR
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-extrabold leading-tight text-white">
              Planning <span className="bg-gradient-to-r from-brand-300 to-violet-300 bg-clip-text text-transparent">Rapor</span>
            </h1>
            <div className="truncate text-xs text-slate-400" title={schoolName || ''}>
              {schoolName || 'Tahun Ajaran 26/27'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="icon-btn ml-auto shrink-0 border-white/10 bg-white/5 text-slate-300 shadow-none hover:bg-white/10 hover:text-white lg:hidden">
            <i className="bx bx-x text-xl leading-none"></i>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Navigasi utama">
          <Item p="beranda" label="Beranda" icon="bx bxs-dashboard" />
          {isKepsekOps && <SectionLabel>Data Master</SectionLabel>}
          <Item p="siswa" label="Data Siswa" icon="bx bxs-group" badge={siswaCount} show={isKepsekOps} />
          <Item p="peta_mapel" label="Peta Mapel" icon="bx bx-map" />
          <Item p="cetak_rapor" label="Rapor Siswa" icon="bx bxs-file-doc" />
          <Item p="guru" label="Data Guru" icon="bx bxs-chalkboard" badge={guruCount} show={isKepsekOps} />
          <Item p="nilai" label="Manajemen Nilai" icon="bx bxs-edit-alt" show={isKepsekOps} />
          <Item p="rekap" label="Data Rekap" icon="bx bxs-server" show={isKepsekOps} />
          <Item p="monitoring" label="Monitoring" icon="bx bxs-line-chart" show={isKepsekOps} />
          <Item p="sertifikat" label="Sertifikat" icon="bx bxs-certification" show={isKepsekOps} />
          {isKepsekOps && <SectionLabel>Administrasi</SectionLabel>}
          <Item p="deadlines" label="Tenggat Waktu" icon="bx bxs-calendar-exclamation" show={isKepsekOps} />
          <Item p="activity" label="Aktivitas User" icon="bx bxs-time" show={isKepsekOps} />
          <Item p="pengguna" label="Manajemen Pengguna" icon="bx bxs-user-detail" show={isOps} />
          <Item p="update_app" label="Update App" icon="bx bxs-download" show={isOps} />
          {isGuru && <SectionLabel>Guru</SectionLabel>}
          <Item p="guru_mapel" label="Input Mapel" icon="bx bxs-book-open" show={isGuru} />
          <Item p="guru_nilai" label="Input Nilai" icon="bx bxs-edit" show={isGuru} />
          <Item p="mapel" label="Skema Penilaian" icon="bx bxs-bulb" badge={mapelCount} show={isGuru} />
          <Item p="apresiasi" label="Apresiasi" icon="bx bxs-gift" show={isGuru} />

          <div className="my-3 border-t border-white/10" />
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-slate-400 transition-all duration-200 hover:translate-x-0.5 hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/5 text-base leading-none text-slate-400 transition group-hover:bg-white/10 group-hover:text-brand-200">
              <i className="bx bx-refresh"></i>
            </span>
            <span className="flex-1">Refresh</span>
          </button>
        </nav>

        {/* Identitas pengguna di kartu kaca bawah sidebar. */}
        <div className="p-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.08)] backdrop-blur-xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-violet-500 font-bold text-white shadow-md shadow-brand-600/40 ring-1 ring-white/25">
              {(username || 'O').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{displayName || username}</div>
              <div className="truncate text-xs text-slate-400">{roleLabel(role)}</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Konten */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="glass-dark sticky top-0 z-20 border-x-0 border-t-0 print:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(o => !o)}
                aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={sidebarOpen}
                className="icon-btn shrink-0 border-white/10 bg-white/5 text-slate-200 shadow-none hover:bg-white/10 hover:text-white lg:hidden">
                <i className={sidebarOpen ? 'bx bx-x text-xl leading-none' : 'bx bx-menu text-xl leading-none'}></i>
              </button>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold leading-tight text-white sm:text-lg">
                  {TITLES[page] || page}
                </h2>
                <p className="hidden truncate text-xs text-slate-400 sm:block">
                  {schoolName || roleLabel(role)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-brand-100 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.12)] backdrop-blur-xl md:inline-flex">
                <i className="bx bx-shield-quarter leading-none"></i>
                {role === 'kepsek' ? 'Kepala Sekolah' : role === 'guru' ? 'Guru' : 'Operator'}
              </span>
              <button
                type="button"
                onClick={() => doLogout()}
                title="Keluar dari aplikasi"
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 shadow-sm backdrop-blur-xl transition hover:bg-red-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/50">
                <i className="bx bx-log-out leading-none"></i>
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="app-content mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <div key={page} className="animate-rise">
            {children}
          </div>
        </main>
      </div>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#070709]/60 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
