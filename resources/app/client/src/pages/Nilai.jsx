import React, { useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import {
  KELAS_LIST, ASSESS_TYPES, ASSESS_LABELS, ASSESS_CLASSES,
  getNilai, getRataAkhir, getGrade, isTuntas, getNilaiAkhir
} from '../helpers.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'px-2 py-1 rounded border border-slate-200 text-sm';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const GRADE_BADGE = { A: 'bg-green-100 text-green-700', B: 'bg-blue-100 text-blue-700', C: 'bg-amber-100 text-amber-700', D: 'bg-red-100 text-red-700' };
const TAB_COLOR = { harian: 'blue', pts: 'orange', pas: 'green' };

// salin nilai immutable + pastikan key
function ensure(nilai, type, key) {
  const base = { ...(nilai || {}), [type]: { ...((nilai || {})[type] || {}) } };
  if (!base[type][key]) base[type][key] = { nilai: [], nilai_asli: [], guruId: '' };
  return base;
}

export default function Nilai() {
  const { data, setData, save, role } = useApp();
  const siswa = data?.siswa || [];
  const mapel = data?.mapel || [];
  const guru = data?.guru || [];
  const isKepsekOps = role === 'kepsek' || role === 'operator';

  const [nilaiSub, setNilaiSub] = useState('harian');
  const [kf, setKf] = useState('');
  const [toast, setToast] = useState(null);
  const [collapsed, setCollapsed] = useState(() => new Set());

  // modalInputNilai
  const [modal, setModal] = useState(null); // {type,siswaId,mapelId}
  // batch
  const [batch, setBatch] = useState(null); // {type,kelas,mapelId,guruId,values:{}}

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };
  const type = nilaiSub;
  const label = ASSESS_LABELS[type];
  const key = (s, m) => s + '_' + m;
  const getGuru = (id) => guru.find(g => g.id === id);
  const getSiswa = (id) => siswa.find(s => s.id === id);
  const getMapel = (id) => mapel.find(m => m.id === id);

  const commit = async (nextNilai) => { const next = { ...data, nilai: nextNilai }; setData(next); return await save(next); };

  // ---- entries (renderNilaiTable) ----
  const entries = useMemo(() => {
    const arr = [];
    siswa.forEach(s => {
      if (kf && s.kelas !== kf) return;
      mapel.forEach(m => {
        const n = getNilai(data, type, s.id, m.id);
        const rata = getRataAkhir(data, type, s.id, m.id);
        const guruRef = (n && n.guruId) ? getGuru(n.guruId) : (m.guruId ? getGuru(m.guruId) : null);
        arr.push({ siswa: s, mapel: m, nilai: n, rata, guru: guruRef });
      });
    });
    arr.sort((a, b) => parseInt(a.siswa.kelas || 0) - parseInt(b.siswa.kelas || 0) || (a.siswa.nama || '').localeCompare(b.siswa.nama || ''));
    return arr;
  }, [data, siswa, mapel, type, kf, guru]);

  const groups = useMemo(() => {
    const g = {};
    entries.forEach(e => { const gid = e.guru ? e.guru.id : '__unassigned__'; (g[gid] = g[gid] || { guru: e.guru, entries: [] }).entries.push(e); });
    return Object.keys(g).sort((a, b) => ((g[a].guru?.nama || '').localeCompare(g[b].guru?.nama || ''))).map(gid => ({ gid, ...g[gid] }));
  }, [entries]);

  const Row = ({ e, i }) => {
    const grade = getGrade(data, e.rata, e.mapel.kkm);
    const tuntas = isTuntas(e.rata, e.mapel.kkm);
    const nilaiStr = e.nilai ? e.nilai.nilai.filter(v => v !== '').join(', ') : '';
    return (
      <tr className="border-b border-slate-100">
        <td className="py-1 text-center">{i + 1}</td>
        <td className="py-1">{e.siswa.nama}</td>
        <td className="py-1 text-center">{e.siswa.kelas || '-'}</td>
        <td className="py-1">{e.mapel.nama}</td>
        <td className="py-1 text-xs text-slate-500">{nilaiStr || '-'}</td>
        <td className="py-1 text-center font-bold">{e.rata > 0 ? e.rata : '-'}</td>
        <td className="py-1 text-center">{grade !== '-' ? <span className={'px-1.5 py-0.5 rounded text-xs ' + (GRADE_BADGE[grade] || '')}>{grade}</span> : '-'}</td>
        <td className="py-1 text-center">{tuntas === null ? '-' : tuntas ? <span className="px-1.5 py-0.5 rounded text-xs bg-green-100 text-green-700">Tuntas</span> : <span className="px-1.5 py-0.5 rounded text-xs bg-red-100 text-red-700">Tdk</span>}</td>
        {!isKepsekOps && <td className="py-1 text-center"><button onClick={() => openInput(type, e.siswa.id, e.mapel.id)} className="px-2 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700">Input</button></td>}
      </tr>
    );
  };

  // ---- modalInputNilai ----
  const openInput = (t, siswaId, mapelId) => setModal({ type: t, siswaId, mapelId, guruId: (getNilai(data, t, siswaId, mapelId)?.guruId) || '' });

  const modalCtx = useMemo(() => {
    if (!modal) return null;
    const n = getNilai(data, modal.type, modal.siswaId, modal.mapelId);
    return {
      n, siswa: getSiswa(modal.siswaId), mapel: getMapel(modal.mapelId),
      rata: getRataAkhir(data, modal.type, modal.siswaId, modal.mapelId),
      na: getNilaiAkhir(data, modal.siswaId, modal.mapelId),
      list: n ? [...n.nilai] : []
    };
  }, [modal, data, siswa, mapel]);

  const setNilaiAt = async (idx, raw) => {
    const { type: t, siswaId, mapelId } = modal; const k = key(siswaId, mapelId);
    const nilai = ensure(data.nilai, t, k);
    const list = [...nilai[t][k].nilai];
    list[idx] = raw.trim() ? parseFloat(raw) : '';
    nilai[t][k] = { ...nilai[t][k], nilai: list };
    await commit(nilai);
  };
  const tambahNilaiItem = async () => {
    const { type: t, siswaId, mapelId } = modal; const k = key(siswaId, mapelId);
    const nilai = ensure(data.nilai, t, k);
    nilai[t][k] = { ...nilai[t][k], nilai: [...nilai[t][k].nilai, ''] };
    await commit(nilai);
  };
  const hapusNilaiItem = async (idx) => {
    const { type: t, siswaId, mapelId } = modal; const k = key(siswaId, mapelId);
    const nilai = ensure(data.nilai, t, k);
    nilai[t][k] = { ...nilai[t][k], nilai: nilai[t][k].nilai.filter((_, i) => i !== idx) };
    await commit(nilai);
  };
  const simpanNilaiItem = async () => { if (await commit(data.nilai)) setModal(null); };
  const simpanNilaiItemGuru = async (guruId) => {
    const { type: t, siswaId, mapelId } = modal; const k = key(siswaId, mapelId);
    const nilai = ensure(data.nilai, t, k);
    nilai[t][k] = { ...nilai[t][k], guruId };
    if (await commit(nilai)) setModal(m => ({ ...m, guruId }));
  };

  // ---- tambahNilaiBatch / simpanBatch ----
  const openBatch = () => setBatch({ type, kelas: '1', mapelId: mapel[0]?.id || '', guruId: '', values: {} });
  const batchSiswa = batch ? siswa.filter(s => s.kelas === batch.kelas) : [];
  const batchValFor = (sid) => {
    if (batch.values[sid] !== undefined) return batch.values[sid];
    const n = getNilai(data, batch.type, sid, batch.mapelId);
    return n && n.nilai.length ? n.nilai.join(',') : '';
  };
  const simpanBatch = async () => {
    let nilai = { ...(data.nilai || {}) }; let count = 0;
    batchSiswa.forEach(s => {
      const raw = (batch.values[s.id] !== undefined ? batch.values[s.id] : batchValFor(s.id)).trim();
      if (raw) {
        const nums = raw.split(',').map(x => parseFloat(x.trim())).filter(x => !isNaN(x));
        if (nums.length) {
          const t = batch.type; const k = key(s.id, batch.mapelId);
          nilai = ensure(nilai, t, k);
          nilai[t][k] = { ...nilai[t][k], nilai: nums, guruId: batch.guruId };
          count++;
        }
      }
    });
    if (await commit(nilai)) { setBatch(null); showToast(count + ' data disimpan'); }
  };

  return (
    <div className={ASSESS_CLASSES[type] || ''}>
      {/* sub-tab */}
      <div className="flex gap-1 mb-3 bg-white rounded-lg p-1 shadow-sm">
        {ASSESS_TYPES.map(t => (
          <button key={t} onClick={() => setNilaiSub(t)}
            className={'px-3 py-1.5 text-sm rounded ' + (t === type ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{ASSESS_LABELS[t]}</button>
        ))}
      </div>

      {/* assess-header */}
      <div className="bg-blue-600 text-white rounded-xl p-4 mb-3 flex items-center justify-between">
        <div><h3 className="font-semibold">Nilai {label}</h3><div className="text-sm opacity-80">Kelola nilai {label.toLowerCase()} siswa</div></div>
        {!isKepsekOps && <button onClick={openBatch} className="px-3 py-1.5 text-sm rounded-lg bg-white/20 hover:bg-white/30">Input Cepat</button>}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
        <div className="mb-3"><label className={labelCls}>Kelas</label>
          <select className={inputCls} value={kf} onChange={e => setKf(e.target.value)}><option value="">Semua</option>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}</select></div>

        {entries.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9776;</div><div>Tidak ada data nilai.</div></div>
        ) : isKepsekOps ? (
          <div className="space-y-2">
            {groups.map(grp => {
              const count = grp.entries.length; const withNilai = grp.entries.filter(e => e.rata > 0).length;
              const pct = count ? Math.round(withNilai / count * 100) : 0;
              const pctColor = pct >= 75 ? '#16a34a' : pct >= 1 ? '#f59e0b' : '#dc2626';
              const col = collapsed.has(grp.gid);
              return (
                <div key={grp.gid} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div onClick={() => setCollapsed(prev => { const n = new Set(prev); n.has(grp.gid) ? n.delete(grp.gid) : n.add(grp.gid); return n; })}
                    className="flex items-center gap-2 px-3 py-2 bg-slate-50 cursor-pointer select-none">
                    <span className={'text-xs ' + (col ? '-rotate-90' : '')}>&#9660;</span>
                    <span className="font-semibold text-sm">{grp.guru ? grp.guru.nama : 'Belum ada guru'}</span>
                    <span className="text-xs text-slate-400">{count} entri, <span style={{ color: pctColor }} className="font-semibold">{withNilai} terisi ({pct}%)</span></span>
                  </div>
                  {!col && <table className="w-full text-sm"><thead><tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="w-8 py-1 px-2">No</th><th className="py-1">Nama</th><th className="py-1 text-center">Kls</th><th className="py-1">Mapel</th><th className="py-1 w-32">Nilai</th><th className="py-1 w-12 text-center">Rata</th><th className="py-1 w-14 text-center">Grade</th><th className="py-1 w-16 text-center">Status</th>
                  </tr></thead><tbody>{grp.entries.map((e, i) => <Row key={e.siswa.id + '_' + e.mapel.id} e={e} i={i} />)}</tbody></table>}
                </div>
              );
            })}
          </div>
        ) : (
          <table className="w-full text-sm"><thead><tr className="text-left text-slate-500 border-b border-slate-200">
            <th className="w-8 py-1">No</th><th className="py-1">Nama</th><th className="py-1 text-center">Kls</th><th className="py-1">Mapel</th><th className="py-1 w-32">Nilai</th><th className="py-1 w-12 text-center">Rata</th><th className="py-1 w-14 text-center">Grade</th><th className="py-1 w-16 text-center">Status</th><th className="py-1 w-14 text-center">Aksi</th>
          </tr></thead><tbody>{entries.map((e, i) => <Row key={e.siswa.id + '_' + e.mapel.id} e={e} i={i} />)}</tbody></table>
        )}
      </div>

      {/* modalInputNilai */}
      <Modal open={!!modal} title={modal ? ('Nilai ' + ASSESS_LABELS[modal.type]) : ''} onClose={() => setModal(null)}
        footer={<>
          <button onClick={() => setModal(null)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpanNilaiItem} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        {modalCtx && (
          <div>
            <p className="text-sm text-slate-500 mb-3">
              {modalCtx.siswa?.nama} — {modalCtx.mapel?.nama}
              {modalCtx.rata > 0 && <span className="font-semibold text-slate-800"> | Rata: {modalCtx.rata}</span>}
              {modalCtx.na > 0 && <span className="font-semibold text-green-600"> | Akhir: {modalCtx.na}</span>}
            </p>
            <div className="space-y-1">
              {modalCtx.list.length === 0 ? <p className="text-slate-400 text-sm">Belum ada nilai.</p> : modalCtx.list.map((v, i) => (
                <div key={i} className="flex items-center gap-1">
                  <span className="text-xs text-slate-500 w-14">Nilai {i + 1}</span>
                  <input type="number" min="0" max="100" className={inputCls + ' w-20'} value={v} onChange={e => setNilaiAt(i, e.target.value)} />
                  <button onClick={() => hapusNilaiItem(i)} className="px-1.5 py-1 text-xs rounded bg-red-500 text-white hover:bg-red-600">X</button>
                </div>
              ))}
            </div>
            <button onClick={tambahNilaiItem} className="mt-2 px-2 py-1 text-xs rounded border border-slate-200">+ Tambah Nilai</button>
            <div className="mt-3"><label className={labelCls}>Guru Pengampu</label>
              <select className={inputCls + ' w-full'} value={modal.guruId} onChange={e => simpanNilaiItemGuru(e.target.value)}>
                <option value="">Pilih Guru</option>{guru.map(g => <option key={g.id} value={g.id}>{g.nama}</option>)}
              </select></div>
          </div>
        )}
      </Modal>

      {/* tambahNilaiBatch */}
      <Modal open={!!batch} title={batch ? ('Input Cepat Nilai ' + ASSESS_LABELS[batch.type]) : ''} onClose={() => setBatch(null)}
        footer={<>
          <button onClick={() => setBatch(null)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpanBatch} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan Semua</button>
        </>}>
        {batch && (
          <div>
            <div className="flex flex-wrap gap-2 mb-2">
              <div><label className={labelCls}>Kelas</label><select className={inputCls} value={batch.kelas} onChange={e => setBatch({ ...batch, kelas: e.target.value })}>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}</select></div>
              <div><label className={labelCls}>Mapel</label><select className={inputCls} value={batch.mapelId} onChange={e => setBatch({ ...batch, mapelId: e.target.value })}>{mapel.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></div>
              <div><label className={labelCls}>Guru</label><select className={inputCls} value={batch.guruId} onChange={e => setBatch({ ...batch, guruId: e.target.value })}><option value="">-</option>{guru.map(g => <option key={g.id} value={g.id}>{g.nama}</option>)}</select></div>
            </div>
            <div className="max-h-[360px] overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left text-slate-500 border-b"><th>Siswa</th><th>Nilai (pisahkan koma)</th></tr></thead>
              <tbody>
                {batchSiswa.length === 0 ? <tr><td colSpan={2} className="text-center text-slate-400 py-2">Tidak ada siswa.</td></tr> : batchSiswa.map(s => (
                  <tr key={s.id} className="border-b border-slate-100"><td className="py-1">{s.nama}</td>
                    <td><input className={inputCls + ' w-44'} value={batchValFor(s.id)} placeholder="70,80,90" onChange={e => setBatch({ ...batch, values: { ...batch.values, [s.id]: e.target.value } })} /></td></tr>
                ))}
              </tbody></table></div>
          </div>
        )}
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
