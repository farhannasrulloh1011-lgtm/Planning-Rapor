import React, { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST } from '../helpers.js';
import {
  faseOfKelas, faseLabel, normalizePeta, toggleMapel, setKelasMapel,
  countMapel, samePeta
} from '../lib/peta.js';

/**
 * PETA MAPEL — pemetaan mata pelajaran per kelas.
 *
 * Tiap kelas bisa mengajarkan mapel yang berbeda (mengikuti Fase A/B/C),
 * jadi halaman ini adalah matriks Kelas × Mapel: baris = kelas, kolom =
 * mata pelajaran dari data master mapel, sel = centang bila diajarkan.
 *
 * Terbuka untuk SEMUA peran: guru/wali kelas mengisi peta kelasnya masing-
 * masing. Hasil disimpan sebagai `sekolah.petaMapel` ({ kelas: [mapelId] })
 * — pola penyimpanan yang sama dengan field `kecamatan` di profil sekolah,
 * sehingga ikut tersimpan oleh alur save() yang sudah ada.
 */
export default function PetaMapel() {
  const { data, setData, save } = useApp();
  const mapel = data?.mapel || [];
  const mapelIds = mapel.map(m => m.id);

  const saved = normalizePeta(data?.sekolah?.petaMapel, KELAS_LIST, mapelIds, mapelIds);
  const savedKey = JSON.stringify(saved);

  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // Sinkronkan draft dari data tersimpan setiap kali data berubah dari luar
  // (mis. setelah Simpan berhasil). Perubahan draft lokal tidak terpengaruh
  // karena savedKey hanya berubah saat data tersimpan berubah.
  useEffect(() => { setDraft(normalizePeta(data?.sekolah?.petaMapel, KELAS_LIST, mapelIds, mapelIds)); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savedKey]);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const dirty = !samePeta(draft, saved, KELAS_LIST);

  const centang = (kelas, mapelId) => setDraft(d => toggleMapel(d, kelas, mapelId));
  const semua = (kelas) => setDraft(d => setKelasMapel(d, kelas, mapelIds));
  const kosongkan = (kelas) => setDraft(d => setKelasMapel(d, kelas, []));

  const simpan = async () => {
    const bersih = normalizePeta(draft, KELAS_LIST, mapelIds, mapelIds);
    setBusy(true);
    const next = { ...data, sekolah: { ...(data?.sekolah || {}), petaMapel: bersih } };
    setData(next);
    if (await save(next)) { setDraft(bersih); showToast('Peta mapel disimpan'); }
    setBusy(false);
  };

  if (!mapel.length) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-1"><i className="bx bx-map text-blue-600"></i> Peta Mapel</div>
        <div className="text-center py-8 text-slate-400">
          <div className="text-2xl mb-2">&#128218;</div>
          <div>Belum ada mata pelajaran.</div>
          <div className="text-sm mt-1">Tambahkan dulu daftar mapelnya, guru dapat menambahkannya lewat menu Input Mapel / Skema Penilaian.</div>
        </div>
      </div>
    );
  }

  let faseTerakhir = '';
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="font-semibold text-slate-800"><i className="bx bx-map text-blue-600"></i> Peta Mapel</div>
            <p className="text-sm text-slate-500 mt-1 max-w-xl">
              Centang mata pelajaran yang diajarkan di tiap kelas. Pengelompokan mengikuti fase:
              <strong> A</strong> (kelas 1–2), <strong> B</strong> (kelas 3–4), <strong> C</strong> (kelas 5–6).
              Semua peran dapat mengisi — guru/wali kelas mengisi peta kelasnya masing-masing.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {dirty && <span className="text-xs text-amber-600 font-medium">Belum disimpan</span>}
            <button onClick={simpan} disabled={!dirty || busy}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed">
              {busy ? 'Menyimpan...' : 'Simpan Peta'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-200 text-left text-slate-500">
                <th className="py-2 px-2 text-xs font-medium min-w-[130px]">Kelas</th>
                <th className="py-2 px-1 text-xs font-medium min-w-[70px]">Fase</th>
                {mapel.map(m => (
                  <th key={m.id} title={m.nama}
                    className="py-2 px-1 text-center text-xs font-medium text-slate-500 min-w-[92px] max-w-[120px] leading-tight">
                    {m.nama}
                  </th>
                ))}
                <th className="py-2 px-2 text-center text-xs font-medium min-w-[64px]">Jml</th>
                <th className="py-2 px-2 text-xs font-medium min-w-[130px]">Aksi Baris</th>
              </tr>
            </thead>
            <tbody>
              {KELAS_LIST.map((kelas) => {
                const fase = faseOfKelas(kelas);
                const gantiFase = fase && fase !== faseTerakhir;
                faseTerakhir = fase;
                const n = countMapel(draft, kelas);
                return (
                  <React.Fragment key={kelas}>
                    {gantiFase && (
                      <tr className="bg-blue-50">
                        <td colSpan={mapel.length + 4} className="px-2 py-1.5 text-xs font-semibold text-blue-700">
                          {faseLabel(kelas)} — Kelas {KELAS_LIST.filter(k => faseOfKelas(k) === fase).join(' & ')}
                        </td>
                      </tr>
                    )}
                    <tr className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-2 px-2 font-semibold text-slate-800 whitespace-nowrap">Kelas {kelas}</td>
                      <td className="py-2 px-1 text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-600">{faseLabel(kelas)}</span>
                      </td>
                      {mapel.map(m => (
                        <td key={m.id} className="py-2 px-1 text-center">
                          <input
                            type="checkbox"
                            className="w-4 h-4 accent-blue-600 cursor-pointer"
                            checked={(draft[kelas] || []).indexOf(m.id) >= 0}
                            onChange={() => centang(kelas, m.id)}
                            aria-label={'Kelas ' + kelas + ' - ' + m.nama}
                          />
                        </td>
                      ))}
                      <td className="py-2 px-2 text-center">
                        <span className={'px-2 py-0.5 rounded-full text-xs font-medium ' +
                          (n ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400')}>{n}</span>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <button onClick={() => semua(kelas)} className="text-xs text-blue-600 hover:underline mr-2">Semua</button>
                        <button onClick={() => kosongkan(kelas)} className="text-xs text-red-500 hover:underline">Kosongkan</button>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-400 mt-3">
          Perubahan baru tersimpan setelah menekan &ldquo;Simpan Peta&rdquo;. Kolom mapel mengikuti daftar di menu Skema Penilaian / Input Mapel.
        </p>
      </div>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
