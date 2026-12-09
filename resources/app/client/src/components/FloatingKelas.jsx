import React, { useState } from 'react';
import { kelompokkanSiswa, tanpaKelas } from '../lib/rombel.js';

/**
 * Panel plotting kelas melayang untuk halaman Data Siswa.
 *
 * Menampilkan sebaran peserta didik per kelas (plotting) dalam panel kaca
 * gelap yang bisa dilipat dan dipakai sebagai filter cepat. Nama kelas di
 * header bisa diklik untuk memfilter tabel, daftar nama tampil di bawahnya.
 * Disembunyikan saat mencetak.
 */
export default function FloatingKelas({ siswa = [], active = '', onPick }) {
  const [open, setOpen] = useState(true);
  const [lipatKelas, setLipatKelas] = useState(() => new Set());

  const grup = kelompokkanSiswa(siswa);
  const tanpa = tanpaKelas(siswa);
  const total = (siswa || []).length;

  const toggleKelas = (k) => setLipatKelas(prev => {
    const n = new Set(prev); n.has(k) ? n.delete(k) : n.add(k); return n;
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-brand-500 text-white shadow-lg shadow-brand-600/40 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 print:hidden"
        aria-label="Buka plotting kelas"
        title="Plotting kelas"
      >
        <i className="bx bxs-grid-alt text-2xl leading-none"></i>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex max-h-[62vh] w-[min(92vw,300px)] flex-col rounded-2xl border border-white/10 bg-[#0a0a10]/92 text-slate-200 shadow-pop backdrop-blur-md print:hidden">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <i className="bx bxs-grid-alt mr-1"></i> Plotting Kelas
          <span className="ml-1 normal-case tracking-normal text-slate-500">({total} siswa)</span>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Lipat plotting kelas"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white">
          <i className="bx bx-minus leading-none"></i>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <button type="button" onClick={() => onPick && onPick('')}
          className={'mb-1 flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ' +
            (!active ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10')}>
          <span>Semua kelas</span><span className="opacity-70">{total}</span>
        </button>

        {grup.map(g => {
          const lipat = lipatKelas.has(g.kelas);
          const aktif = String(active) === String(g.kelas);
          return (
            <div key={g.kelas} className="mt-0.5">
              <div className={'flex items-center gap-1 rounded-lg px-1 transition ' + (aktif ? 'bg-white/10' : 'hover:bg-white/5')}>
                <button type="button" onClick={() => toggleKelas(g.kelas)} aria-expanded={!lipat}
                  aria-label={'Lipat daftar kelas ' + g.kelas}
                  className="flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center text-slate-500 hover:text-white">
                  <i className={'bx text-sm leading-none ' + (lipat ? 'bx-chevron-right' : 'bx-chevron-down')}></i>
                </button>
                <button type="button" onClick={() => onPick && onPick(aktif ? '' : g.kelas)}
                  className={'flex flex-1 cursor-pointer items-center justify-between gap-2 py-1.5 text-left text-xs font-semibold ' +
                    (aktif ? 'text-white' : 'text-slate-300')}>
                  <span>Kelas {g.kelas}</span>
                  <span className={'rounded-full px-1.5 py-0.5 text-[10px] font-bold ' +
                    (aktif ? 'bg-gradient-to-r from-brand-500 to-brand-400 text-white' : 'bg-white/10 text-slate-400')}>
                    {g.siswa.length}
                  </span>
                </button>
              </div>
              {!lipat && (
                <ul className="mb-1 ml-6 space-y-0.5 border-l border-white/10 pl-2">
                  {g.siswa.map(s => (
                    <li key={s.id} className="truncate py-0.5 text-[11px] leading-tight text-slate-400" title={s.nama}>
                      {s.nama} {s.jk ? <span className="text-slate-600">({s.jk})</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}

        {tanpa.length > 0 && (
          <div className="mt-1 border-t border-white/10 pt-1">
            <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-amber-200">
              <span>Tanpa kelas</span><span className="opacity-70">{tanpa.length}</span>
            </div>
            <ul className="ml-4 space-y-0.5 border-l border-amber-300/20 pl-2">
              {tanpa.map(s => (
                <li key={s.id} className="truncate py-0.5 text-[11px] leading-tight text-amber-100/70" title={s.nama}>{s.nama}</li>
              ))}
            </ul>
          </div>
        )}

        {!grup.length && !tanpa.length && (
          <div className="px-2 py-6 text-center text-xs text-slate-500">Belum ada siswa.</div>
        )}
      </div>

      <div className="border-t border-white/10 px-3 py-2 text-[10px] text-slate-500">
        Klik nama kelas untuk memfilter tabel.
      </div>
    </div>
  );
}
