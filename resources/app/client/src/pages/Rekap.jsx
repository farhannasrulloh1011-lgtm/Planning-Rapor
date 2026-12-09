import React, { useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST, getRataAkhir, getNilaiAkhir, getGrade, isTuntas } from '../helpers.js';
import { downloadXlsx, readRows } from '../xlsx.js';
import { raporValuesFor, fillRaporTemplate } from '../lib/erapor.js';
import Modal from '../components/Modal.jsx';

const progressColor = (v) => v >= 90 ? '#16a34a' : v >= 1 ? '#f59e0b' : '#dc2626';
const GRADE_BADGE = { A: 'bg-green-100 text-green-700', B: 'bg-blue-100 text-blue-700', C: 'bg-amber-100 text-amber-700', D: 'bg-red-100 text-red-700' };
const splitKelas = (g) => g?.kelas ? g.kelas.split(',').map(x => x.trim()) : [];

export default function Rekap() {
  const { data, setData, save } = useApp();
  const siswa = data?.siswa || [];
  const mapel = data?.mapel || [];
  const guru = data?.guru || [];
  const ambilKelas = data?.ambilKelas || [];

  const [kf, setKf] = useState('');
  const [mi, setMi] = useState('');
  const [toast, setToast] = useState(null);
  const [ambilOpen, setAmbilOpen] = useState(false);
  const [ambilSel, setAmbilSel] = useState(() => ambilKelas);

  // Ekspor ke template e-Rapor (template diunduh dari aplikasi e-Rapor).
  const [ebOpen, setEbOpen] = useState(false);
  const [ebKelas, setEbKelas] = useState('');
  const [ebMapel, setEbMapel] = useState('');
  const [ebFile, setEbFile] = useState(null);
  const [ebStats, setEbStats] = useState(null);
  const [ebBusy, setEbBusy] = useState(false);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  // ---- getFilteredMapels / getMapelsForKelas ----
  const getMapelsForKelas = (kelas) => {
    const guruIds = guru.filter(g => g.kelas && splitKelas(g).includes(kelas)).map(g => g.id);
    return mapel.filter(m => m.guruId && guruIds.includes(m.guruId));
  };
  const getFilteredMapels = (kelasFilter) => {
    if (kelasFilter) return getMapelsForKelas(kelasFilter);
    if (ambilKelas.length) {
      const result = [];
      ambilKelas.forEach(k => getMapelsForKelas(k).forEach(m => { if (!result.some(r => r.id === m.id)) result.push(m); }));
      return result;
    }
    return mapel;
  };

  // rekapKelasChanged: mapel options bergantung kelas
  const mapelOptions = useMemo(() => getFilteredMapels(kf), [kf, mapel, guru, ambilKelas]);

  // ---- renderRekapTable ----
  const cards = useMemo(() => {
    let mapels = getFilteredMapels(kf);
    if (mi) mapels = mapels.filter(m => m.id === mi);
    let gurus = guru;
    if (kf) gurus = gurus.filter(g => g.kelas && splitKelas(g).includes(kf));
    else if (ambilKelas.length) gurus = gurus.filter(g => g.kelas && splitKelas(g).some(x => ambilKelas.includes(x)));

    if (!gurus.length || !mapels.length) return null;

    return gurus.map(g => {
      const kelasArr = splitKelas(g);
      const mySiswa = kelasArr.length ? siswa.filter(s => kelasArr.includes(s.kelas)) : [];
      const myMapels = mapels.filter(m => m.guruId === g.id);
      if (!mySiswa.length || !myMapels.length) return null;

      let totalCell = 0, phFilled = 0, ptsFilled = 0, pasFilled = 0;
      myMapels.forEach(m => mySiswa.forEach(s => {
        totalCell++;
        if (getRataAkhir(data, 'harian', s.id, m.id) > 0) phFilled++;
        if (getRataAkhir(data, 'pts', s.id, m.id) > 0) ptsFilled++;
        if (getRataAkhir(data, 'pas', s.id, m.id) > 0) pasFilled++;
      }));
      const pPH = totalCell ? Math.round(phFilled / totalCell * 100) : 0;
      const pPTS = totalCell ? Math.round(ptsFilled / totalCell * 100) : 0;
      const pPAS = totalCell ? Math.round(pasFilled / totalCell * 100) : 0;

      const mapelRows = myMapels.map(m => {
        const vals = [];
        mySiswa.forEach(s => { const v = getNilaiAkhir(data, s.id, m.id); if (v > 0) vals.push(v); });
        const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
        const tuntas = vals.filter(v => v >= m.kkm).length;
        const pct = vals.length ? Math.round(tuntas / vals.length * 100) : 0;
        const grade = vals.length ? getGrade(data, avg, m.kkm) : '-';
        return { m, avg, grade, pct, hasVals: vals.length > 0 };
      });

      return { g, kelasArr, mySiswa, myMapels, pPH, pPTS, pPAS, mapelRows };
    }).filter(Boolean);
  }, [data, siswa, mapel, guru, ambilKelas, kf, mi]);

  // ---- exportRekap (XLSX) ----
  const exportRekap = () => {
    const headers = ['No', 'Nama', 'Kelas'];
    let mapels = getFilteredMapels(kf);
    if (mi) mapels = mapels.filter(x => x.id === mi);
    mapels.forEach(m => headers.push(m.nama + ' (Akhir)', m.nama + ' (Grade)', m.nama + ' (Status)'));
    let list = [...siswa];
    if (kf) list = list.filter(s => s.kelas === kf);
    list.sort((a, b) => parseInt(a.kelas || 0) - parseInt(b.kelas || 0) || (a.nama || '').localeCompare(b.nama || ''));
    const wsData = [headers];
    list.forEach((s, i) => {
      const row = [i + 1, s.nama, s.kelas || ''];
      mapels.forEach(m => { const na = getNilaiAkhir(data, s.id, m.id); const g = getGrade(data, na, m.kkm); row.push(na > 0 ? na : '', na > 0 ? g : '', na > 0 ? (isTuntas(na, m.kkm) ? 'Tuntas' : 'Tidak') : ''); });
      wsData.push(row);
    });
    downloadXlsx(wsData, 'Rekap Nilai Akhir', 'rekap_nilai_akhir.xlsx'); showToast('File Excel diunduh');
  };

  // ---- Ambil Data ----
  const prosesAmbilData = async () => { const next = { ...data, ambilKelas: ambilSel }; setData(next); if (await save(next)) setAmbilOpen(false); };
  const toggleAmbil = (k) => setAmbilSel(prev => prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]);

  // ---- Ekspor e-Rapor ----
  const openEkspor = () => {
    setEbKelas(kf); setEbMapel(mi);
    setEbFile(null); setEbStats(null);
    setEbOpen(true);
  };

  const prosesEkspor = async () => {
    if (!ebMapel) { showToast('Pilih mata pelajaran dulu', 'error'); return; }
    if (!ebFile) { showToast('Pilih file template e-Rapor (.xlsx) dulu', 'error'); return; }
    setEbBusy(true);
    try {
      const rows = await readRows(ebFile);
      const values = raporValuesFor(data, ebKelas, ebMapel);
      const { rows: out, stats } = fillRaporTemplate(rows, values);
      const m = mapel.find(x => x.id === ebMapel);
      const fname = 'erapor_k' + (ebKelas || 'semua') + '_' +
        String(m?.nama || 'mapel').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase() + '.xlsx';
      downloadXlsx(out, 'Nilai', fname);
      setEbStats(stats);
      showToast('Template e-Rapor terisi & diunduh');
    } catch (e) {
      showToast(e && e.message ? e.message : 'Gagal memproses template', 'error');
    } finally {
      setEbBusy(false);
    }
  };

  const Bar = ({ label, val }) => (
    <div className="flex items-center gap-2 flex-1 min-w-[140px] text-xs"><span className="w-9 text-slate-500">{label}</span>
      <div className="flex-1 h-2 rounded bg-slate-200 overflow-hidden"><div className="h-full rounded" style={{ width: val + '%', background: progressColor(val) }}></div></div>
      <span className="w-10 text-right text-slate-500">{val}%</span></div>
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 print:shadow-none print:border-0">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="font-semibold text-slate-800"><i className="bx bxs-server text-amber-500"></i> Rekap Nilai Akhir</div>
        <div className="flex gap-2 print:hidden">
          <button onClick={exportRekap} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Export Excel</button>
          <button onClick={openEkspor} className="px-3 py-1.5 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-700" title="Isi template import milik e-Rapor dengan nilai PLAR">Ekspor e-Rapor</button>
          <button onClick={() => window.print()} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">Cetak</button>
        </div>
      </div>

      {ambilKelas.length ? (
        <div className="text-sm text-slate-500 py-2"><i className="bx bxs-cloud-download text-blue-600"></i> Data ditampilkan berdasarkan kelas: <strong>{ambilKelas.join(', ')}</strong></div>
      ) : (
        <div className="text-sm text-amber-600 py-2">&#9888; Gunakan menu <strong>Ambil Data</strong> untuk memilih kelas yang akan ditampilkan.</div>
      )}

      <div className="flex flex-wrap gap-2 mb-3 print:hidden">
        <div><label className="block text-xs font-medium text-slate-500 mb-1">Kelas</label>
          <select className="px-2 py-1 rounded border border-slate-200 text-sm" value={kf} onChange={e => { setKf(e.target.value); setMi(''); }}><option value="">Semua</option>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}</select></div>
        <div><label className="block text-xs font-medium text-slate-500 mb-1">Mapel</label>
          <select className="px-2 py-1 rounded border border-slate-200 text-sm" value={mi} onChange={e => setMi(e.target.value)}><option value="">Semua</option>{mapelOptions.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></div>
        <div className="self-end"><button onClick={() => { setAmbilSel(ambilKelas); setAmbilOpen(true); }} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bxs-cloud-download text-blue-600"></i> Ambil Data</button></div>
      </div>

      {!cards || cards.length === 0 ? (
        <div className="text-center py-10 text-slate-400"><i className="bx bxs-data text-4xl opacity-50"></i><div className="mt-2">Data tidak tersedia.</div></div>
      ) : (
        <div className="space-y-4">
          {cards.map(({ g, kelasArr, mySiswa, myMapels, pPH, pPTS, pPAS, mapelRows }) => (
            <div key={g.id} className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 flex justify-between items-center flex-wrap gap-1">
                <span><i className="bx bxs-user text-blue-600"></i> <strong>{g.nama}</strong></span>
                <span className="text-xs text-slate-500">Kelas {kelasArr.join(', ')} · {mySiswa.length} siswa · {myMapels.length} mapel</span>
              </div>
              <div className="p-3">
                <div className="flex gap-3 flex-wrap mb-2"><Bar label="PH" val={pPH} /><Bar label="PTS" val={pPTS} /><Bar label="PAS" val={pPAS} /></div>
                <table className="w-full text-xs"><thead><tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="w-8 py-1">No</th><th className="py-1">Mapel</th><th className="w-12 py-1 text-center">Rata</th><th className="w-12 py-1 text-center">Grade</th><th className="w-14 py-1 text-center">Tuntas</th>
                </tr></thead><tbody>
                  {mapelRows.map(({ m, avg, grade, pct, hasVals }, i) => (
                    <tr key={m.id} className="border-b border-slate-100">
                      <td className="py-1 text-center">{i + 1}</td><td className="py-1">{m.nama}</td><td className="py-1 text-center">{avg || '-'}</td>
                      <td className="py-1 text-center"><span className={'px-1.5 py-0.5 rounded ' + (GRADE_BADGE[grade] || 'bg-slate-100')}>{grade}</span></td>
                      <td className="py-1 text-center">{hasVals ? <span className={'px-1.5 py-0.5 rounded ' + (pct >= 75 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700')}>{pct}%</span> : '-'}</td>
                    </tr>
                  ))}
                </tbody></table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ambil Data */}
      <Modal open={ambilOpen} title="Ambil Data Mapel" onClose={() => setAmbilOpen(false)}
        footer={<>
          <button onClick={() => setAmbilOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={prosesAmbilData} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Proses</button>
        </>}>
        <p className="text-sm text-slate-500 mb-3">Pilih kelas yang akan ditampilkan data rekapnya berdasarkan mapel yang telah diinput guru masing-masing.</p>
        <div className="grid grid-cols-2 gap-1">
          {KELAS_LIST.map(k => <label key={k} className="flex items-center gap-2 p-1.5 cursor-pointer text-sm"><input type="checkbox" checked={ambilSel.includes(k)} onChange={() => toggleAmbil(k)} /> Kelas {k}</label>)}
        </div>
      </Modal>

      {/* Ekspor ke template e-Rapor */}
      <Modal open={ebOpen} title="Ekspor ke Template e-Rapor" onClose={() => setEbOpen(false)}
        footer={<>
          <button onClick={() => setEbOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Tutup</button>
          <button onClick={prosesEkspor} disabled={ebBusy}
            className="px-3 py-1.5 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
            {ebBusy ? 'Memproses...' : 'Proses & Unduh'}
          </button>
        </>}>
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            Cara pakai: di e-Rapor buka <strong>Input Nilai Rapor → Import Nilai Rapor</strong>, pilih kelas &amp; mapel,
            klik <strong>Download Format Nilai Kelas ini</strong>, lalu unggah file itu di sini. PLAR akan mengisi kolom
            nilai dari nilai akhir (bobot PH/PTS/PAS) Anda; kolom TP dibiarkan untuk diisi T/R di e-Rapor.
            Isian PLAR berupa angka biasa (bukan formula) sesuai syarat e-Rapor.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="block text-xs font-medium text-slate-500 mb-1">Kelas</label>
              <select className="w-full px-2 py-1.5 rounded border border-slate-200 text-sm" value={ebKelas} onChange={e => setEbKelas(e.target.value)}>
                <option value="">Semua</option>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}
              </select></div>
            <div><label className="block text-xs font-medium text-slate-500 mb-1">Mata Pelajaran</label>
              <select className="w-full px-2 py-1.5 rounded border border-slate-200 text-sm" value={ebMapel} onChange={e => setEbMapel(e.target.value)}>
                <option value="">- pilih -</option>{mapel.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
              </select></div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">File template e-Rapor (.xlsx)</label>
            <input type="file" accept=".xlsx,.xls" onChange={e => { setEbFile(e.target.files[0] || null); setEbStats(null); }}
              className="block w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200" />
          </div>
          {ebStats && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-slate-700 space-y-1">
              <div><strong>Terisi: {ebStats.filled}</strong> dari {ebStats.templateRows} siswa di template
                {ebStats.nilaiLabel ? <> (kolom <em>{ebStats.nilaiLabel}</em>)</> : null}.</div>
              {ebStats.tpColumns.length > 0 && <div>Kolom TP terdeteksi ({ebStats.tpColumns.join(', ')}) — isi T/R di e-Rapor.</div>}
              {ebStats.notFound.length > 0 && <div className="text-amber-700">Tanpa nilai PLAR di template: {ebStats.notFound.join(', ')}</div>}
              {ebStats.unmatchedStudents.length > 0 && <div className="text-amber-700">Nilai PLAR tak ketemu siswanya di template: {ebStats.unmatchedStudents.join(', ')}</div>}
              <div className="text-slate-500">File hasil unduhan siap diimpor ke e-Rapor.</div>
            </div>
          )}
        </div>
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
