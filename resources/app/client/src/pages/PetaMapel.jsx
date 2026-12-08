import React, { useMemo } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST } from '../helpers.js';
import { buildPetaMapel } from '../lib/peta.js';

/**
 * PETA MAPEL — tampilan card per kelas tentang mapel yang dimiliki kelas.
 *
 * Halaman ini DISPLAY-ONLY dan tidak punya data sendiri: isinya diturunkan
 * dari entry "Input Mapel" (guru memasukkan mapel yang diampunya) dan
 * Data Guru (kelas wali / mapel guru mapel). Perubahan dilakukan lewat
 * menu Input Mapel (guru) dan Data Guru (operator/kepsek), bukan di sini.
 * Logika penurunan ada di lib/peta.js (buildPetaMapel).
 */
export default function PetaMapel() {
  const { data } = useApp();
  const mapel = data?.mapel || [];
  const peta = useMemo(() => buildPetaMapel(data, KELAS_LIST), [data]);

  const fases = ['A', 'B', 'C'].filter(f => peta.some(c => c.fase === f));
  const lainnya = peta.filter(c => !c.fase);

  const CardKelas = ({ c }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 flex flex-col">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold text-slate-800">Kelas {c.kelas}</h3>
        <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700">{c.fase ? 'Fase ' + c.fase : '-'}</span>
      </div>
      {c.waliNama
        ? <p className="text-xs text-slate-500 mb-2">Wali Kelas: <span className="font-medium text-slate-700">{c.waliNama}</span></p>
        : <p className="text-xs text-slate-400 mb-2">Wali kelas belum ditetapkan</p>}
      <div className="text-xs text-slate-400 mb-2">{c.mapels.length} mapel</div>
      {c.mapels.length === 0 ? (
        <div className="text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg px-3 py-4 text-center">
          Belum ada mapel terpetakan di kelas ini.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {c.mapels.map(m => (
            <li key={m.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-800 truncate">{m.nama}</span>
                {m.guruNama && <span className="block text-xs text-slate-400 truncate">{m.guruNama}</span>}
              </span>
              <span className={'px-2 py-0.5 rounded-full text-xs flex-shrink-0 ' +
                ((m.kelompok || 'A') === 'A' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')}
                title={'KKM ' + (m.kkm ?? '-')}>
                {m.kelompok || 'A'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (!mapel.length) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-1"><i className="bx bx-map text-blue-600"></i> Peta Mapel</div>
        <div className="text-center py-8 text-slate-400">
          <div className="text-2xl mb-2">&#128218;</div>
          <div>Belum ada data mapel dari Input Mapel.</div>
          <div className="text-sm mt-1">Guru dapat menambahkan mapel yang diampu lewat menu Input Mapel.</div>
        </div>
      </div>
    );
  }

  const GrupFase = ({ fase, cards }) => (
    <section>
      <h2 className="font-semibold text-slate-800 mb-3">
        Fase {fase} <span className="text-sm font-normal text-slate-400">— Kelas {cards.map(c => c.kelas).join(' & ')}</span>
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map(c => <CardKelas key={c.kelas} c={c} />)}
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800"><i className="bx bx-map text-blue-600"></i> Peta Mapel</div>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Pemetaan mata pelajaran per kelas, diturunkan dari entry <strong>Input Mapel</strong> guru dan Data Guru.
          Halaman ini hanya menampilkan hasilnya — perubahan dilakukan lewat menu Input Mapel / Data Guru.
        </p>
      </div>

      {fases.map(f => <GrupFase key={f} fase={f} cards={peta.filter(c => c.fase === f)} />)}
      {lainnya.length > 0 && (
        <section>
          <h2 className="font-semibold text-slate-800 mb-3">Kelas Lainnya</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {lainnya.map(c => <CardKelas key={c.kelas} c={c} />)}
          </div>
        </section>
      )}
    </div>
  );
}
