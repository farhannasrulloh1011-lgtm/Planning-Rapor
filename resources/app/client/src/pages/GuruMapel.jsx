import React, { useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { genId, getRataAkhir, findGuruForUser } from '../helpers.js';
import { bolehUbahMapel } from '../lib/mapel.js';
import { downloadTemplateMapel, readRows, parseMapelRows } from '../xlsx.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const EXCLUDE_IDS = ['m1', 'm8']; // Wali Kelas: semua mapel KECUALI PAIBP(m1) & PJOK(m8)
const progressColor = (v) => v >= 90 ? '#16a34a' : v >= 1 ? '#f59e0b' : '#dc2626';

export default function GuruMapel() {
  const { data, setData, save, username, navigate, user } = useApp();
  const guru = data?.guru || [];
  const mapel = data?.mapel || [];
  const siswa = data?.siswa || [];

  const [toast, setToast] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nama: '', kkm: '70', kelompok: 'A' });
  const [synced, setSynced] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const currentGuru = findGuruForUser(guru, user);
  const guruId = currentGuru ? String(currentGuru.id) : (username || '').replace('guru_', '');
  const isGuruMapel = currentGuru && currentGuru.jenis === 'guru_mapel';

  // Import Excel/CSV mapel (padanan confirmImportMapel vanilla guru-mapel.js)
  const onImportFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const rows = await readRows(f);
      const parsed = parseMapelRows(rows);
      if (!parsed.length) { showToast('Tidak ada data mapel valid', 'error'); return; }
      let skipped = 0;
      let newMapel = [...mapel];
      parsed.forEach(({ nama, kkm, kelompok }) => {
        const exists = newMapel.find(m => (m.nama || '').toLowerCase() === nama.toLowerCase());
        if (exists) {
          // Jangan menimpa mapel milik guru lain.
          if (!bolehUbahMapel(exists, guruId, false)) { skipped++; return; }
          newMapel = newMapel.map(m => m.id === exists.id ? { ...m, kkm, kelompok } : m);
        } else {
          if (!guruId) { skipped++; return; }
          newMapel.push({ id: genId(), nama, kkm, kelompok, guruId });
        }
      });
      const next = { ...data, mapel: newMapel };
      setData(next);
      if (await save(next)) showToast((parsed.length - skipped) + ' mapel diimport' +
        (skipped ? ' (' + skipped + ' dilewati: milik guru lain)' : ''));
    } catch (err) { showToast('Gagal import', 'error'); }
  };

  // ---- Progress kinerja (renderGuruProgress) ----
  const progress = useMemo(() => {
    let myMapels, mySiswa;
    if (isGuruMapel) { myMapels = mapel.filter(m => m.id === currentGuru.mapelId || m.guruId === guruId); mySiswa = siswa; }
    else {
      myMapels = mapel.filter(m => !EXCLUDE_IDS.includes(m.id));
      const kelasArr = currentGuru?.kelas ? currentGuru.kelas.split(',').map(k => k.trim()) : [];
      mySiswa = kelasArr.length ? siswa.filter(s => kelasArr.includes(s.kelas)) : [];
    }
    let totalCell = 0, phFilled = 0, ptsFilled = 0, pasFilled = 0;
    myMapels.forEach(m => mySiswa.forEach(s => {
      totalCell++;
      if (getRataAkhir(data, 'harian', s.id, m.id) > 0) phFilled++;
      if (getRataAkhir(data, 'pts', s.id, m.id) > 0) ptsFilled++;
      if (getRataAkhir(data, 'pas', s.id, m.id) > 0) pasFilled++;
    }));
    const totalEntries = phFilled + ptsFilled + pasFilled;
    const totalPossible = totalCell * 3;
    return {
      mySiswaCount: mySiswa.length, myMapelsCount: myMapels.length,
      totalEntries, totalPossible, overallPct: totalPossible ? Math.round(totalEntries / totalPossible * 100) : 0,
      pPH: totalCell ? Math.round(phFilled / totalCell * 100) : 0,
      pPTS: totalCell ? Math.round(ptsFilled / totalCell * 100) : 0,
      pPAS: totalCell ? Math.round(pasFilled / totalCell * 100) : 0
    };
  }, [data, mapel, siswa, currentGuru, isGuruMapel]);

  // ---- Mapel table (renderGuruMapelTable) ----
  const list = useMemo(() => {
    if (isGuruMapel) return mapel.filter(m => m.id === currentGuru.mapelId || m.guruId === guruId);
    return mapel.filter(m => m.guruId === guruId);
  }, [mapel, isGuruMapel, currentGuru, guruId]);

  // ---- modalMapel / simpanMapel / hapusMapel ----
  const openAdd = () => { setEditing(null); setForm({ nama: '', kkm: '70', kelompok: 'A' }); setOpen(true); };
  const openEdit = (m) => { setEditing(m); setForm({ nama: m.nama || '', kkm: String(m.kkm ?? 70), kelompok: m.kelompok || 'A' }); setOpen(true); };

  const simpanMapel = async () => {
    const n = form.nama.trim();
    const k = parseInt(form.kkm);
    if (!n) { showToast('Nama mapel harus diisi', 'error'); return; }
    if (isNaN(k) || k < 0 || k > 100) { showToast('KKM harus 0-100', 'error'); return; }
    const klp = form.kelompok || 'A';
    let newMapel;
    if (editing) newMapel = mapel.map(m => m.id === editing.id ? { ...m, nama: n, kkm: k, kelompok: klp } : m);
    else {
      const mapelData = { id: genId(), nama: n, kkm: k, kelompok: klp };
      mapelData.guruId = guruId; // guru
      newMapel = [...mapel, mapelData];
    }
    const next = { ...data, mapel: newMapel };
    setData(next); if (await save(next)) { setOpen(false); showToast(editing ? 'Mapel diperbarui' : 'Mapel ditambahkan'); }
  };

  const hapusMapel = async (id) => {
    const m = mapel.find(x => x.id === id);
    if (!window.confirm('Hapus mapel "' + (m?.nama || '') + '"?')) return;
    // cascade: hapus entri nilai yang mengarah ke mapel ini
    const nilai = { ...(data.nilai || {}) };
    ['harian', 'pts', 'pas'].forEach(t => {
      if (!nilai[t]) return;
      nilai[t] = { ...nilai[t] };
      Object.keys(nilai[t]).forEach(k => { if (k.endsWith('_' + id)) delete nilai[t][k]; });
    });
    const next = { ...data, mapel: mapel.filter(x => x.id !== id), nilai };
    setData(next); if (await save(next)) showToast('Mapel dihapus');
  };

  const syncGuruMapel = async () => {
    if (!(await save(data))) return;
    setSynced(new Date().toLocaleTimeString('id-ID'));
    showToast('Data mapel tersinkron');
    navigate('beranda');
  };

  const Bar = ({ label, val }) => (
    <div className="flex items-center gap-2 flex-1 min-w-[120px]">
      <span className="w-10 text-xs text-slate-500">{label}</span>
      <div className="flex-1 h-2 rounded bg-slate-200 overflow-hidden"><div className="h-full rounded" style={{ width: val + '%', background: progressColor(val) }}></div></div>
      <span className="w-10 text-right text-xs text-slate-500">{val}%</span>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Progress kinerja */}
      {currentGuru && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="font-semibold text-slate-800 mb-3"><i className="bx bxs-line-chart text-blue-600"></i> Progress Kinerja Anda</div>
          <div className="flex flex-wrap gap-3 mb-3 text-sm text-slate-500">
            <span><strong className="text-slate-700">{progress.mySiswaCount}</strong> Siswa</span>
            <span><strong className="text-slate-700">{progress.myMapelsCount}</strong> Mapel</span>
            <span><strong className="text-slate-700">{progress.totalEntries} / {progress.totalPossible}</strong> Entri Nilai ({progress.overallPct}%)</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Bar label="PH" val={progress.pPH} /><Bar label="PTS" val={progress.pPTS} /><Bar label="PAS" val={progress.pPAS} />
          </div>
        </div>
      )}

      {/* Data mata pelajaran */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="font-semibold text-slate-800"><i className="bx bxs-book-open text-blue-600"></i> Data Mata Pelajaran</div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={openAdd} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">+ Tambah</button>
            <button onClick={() => downloadTemplateMapel('KKM', data?.sekolah || {}, username)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-download"></i> Template</button>
            <label className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><i className="bx bx-import"></i> Import
              <input type="file" accept=".xlsx,.csv,.tsv" className="hidden" onChange={onImportFile} /></label>
            <button onClick={syncGuruMapel} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-refresh"></i> Sync</button>
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-2">Kelola mata pelajaran yang Anda ampu. Download template, isi, lalu import. Setelah selesai, klik Sync agar terlihat di monitoring Operator/Kepsek. <span className="text-amber-600">(Excel belum dikonversi.)</span></p>

        {list.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9998;</div><div>Anda belum menambahkan mapel. Klik "+ Tambah Mapel" untuk mulai.</div></div>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 w-8">No</th><th className="py-2">Mata Pelajaran</th><th className="py-2 w-16 text-center">KKM</th><th className="py-2 w-16 text-center">Kelompok</th><th className="py-2 w-24">Aksi</th>
              </tr></thead>
              <tbody>
                {list.map((m, i) => (
                  <tr key={m.id} className="border-b border-slate-100">
                    <td className="py-2 text-center">{i + 1}</td>
                    <td className="py-2">{m.nama}</td>
                    <td className="py-2 text-center"><span className={'px-2 py-0.5 rounded-full text-xs ' + (m.kkm >= 70 ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')}>{m.kkm}</span></td>
                    <td className="py-2 text-center"><span className={'px-2 py-0.5 rounded-full text-xs ' + ((m.kelompok || 'A') === 'A' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')}>{m.kelompok || 'A'}</span></td>
                    <td className="py-2 space-x-1">
                      <button onClick={() => openEdit(m)} className="px-2 py-1 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">Edit</button>
                      <button onClick={() => hapusMapel(m.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="text-xs text-slate-400 mt-2 text-right">{synced ? 'Tersinkron ' + synced : ''}</div>
      </div>

      {/* modalMapel */}
      <Modal open={open} title={editing ? 'Edit Mapel' : 'Tambah Mapel'} onClose={() => setOpen(false)}
        footer={<>
          <button onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpanMapel} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[180px]"><label className={labelCls}>Nama Mapel</label><input className={inputCls + ' w-full'} value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} /></div>
          <div><label className={labelCls}>KKM</label><input type="number" min="0" max="100" className={inputCls + ' w-24'} value={form.kkm} onChange={e => setForm({ ...form, kkm: e.target.value })} /></div>
          <div><label className={labelCls}>Kelompok</label>
            <select className={inputCls} value={form.kelompok} onChange={e => setForm({ ...form, kelompok: e.target.value })}>
              <option value="A">Muatan Nasional</option><option value="B">Muatan Lokal</option><option value="C">Peminatan</option>
            </select></div>
        </div>
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
