import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { genId, removeMapelCascade } from '../helpers.js';
import { bolehUbahMapel, guruIdDariUser } from '../lib/mapel.js';
import { downloadTemplateMapel, readRows, parseMapelRows } from '../xlsx.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const KELOMPOK_LABEL = { A: 'Muatan Nasional', B: 'Muatan Lokal', C: 'Peminatan' };

export default function Mapel() {
  const { data, setData, save, role, username, user } = useApp();
  const sekolah = data?.sekolah || {};
  const mapel = data?.mapel || [];
  const guru = data?.guru || [];
  const b = sekolah.bobotNilai || { harian: 50, pts: 30, pas: 20 };
  const gt = sekolah.gradeThreshold || { A: 86, B: 70, C: 60 };

  const [ph, setPh] = useState(String(b.harian));
  const [pts, setPts] = useState(String(b.pts));
  const [pas, setPas] = useState(String(b.pas));
  const [gradeA, setGradeA] = useState(String(gt.A));
  const [gradeB, setGradeB] = useState(String(gt.B));
  const [gradeC, setGradeC] = useState(String(gt.C));
  const [toast, setToast] = useState(null);
  // Hapus mapel: target + teks verifikasi ketik nama mapel
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteText, setDeleteText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };
  const total = (parseInt(ph) || 0) + (parseInt(pts) || 0) + (parseInt(pas) || 0);

  // Kepemilikan mapel: guru hanya boleh mengubah/menghapus mapelnya sendiri.
  const isStaff = role !== 'guru';
  const myGuruId = guruIdDariUser(user);
  const canManage = (m) => bolehUbahMapel(m, myGuruId, isStaff);

  // Import Excel/CSV mapel (padanan confirmImportMapel vanilla)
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
          // Mapel milik guru lain tidak boleh ditimpa.
          if (!canManage(exists)) { skipped++; return; }
          newMapel = newMapel.map(m => m.id === exists.id ? { ...m, kkm, kelompok } : m);
        } else {
          if (role === 'guru' && !myGuruId) { skipped++; return; }
          const item = { id: genId(), nama, kkm, kelompok };
          if (myGuruId) item.guruId = myGuruId;
          newMapel.push(item);
        }
      });
      const next = { ...data, mapel: newMapel };
      setData(next);
      if (await save(next)) {
        showToast(parsed.length - skipped + ' mapel diimport' +
          (skipped ? ' (' + skipped + ' dilewati: milik guru lain)' : ''));
      }
    } catch (err) { showToast('Gagal import', 'error'); }
  };
  const getGuru = (id) => guru.find(g => g.id === id);

  const simpanSkema = async () => {
    const phN = parseInt(ph) || 0, ptsN = parseInt(pts) || 0, pasN = parseInt(pas) || 0;
    if (phN + ptsN + pasN !== 100) { showToast('Total bobot harus 100%', 'error'); return; }
    const A = parseInt(gradeA) || 86, B = parseInt(gradeB) || 70, C = parseInt(gradeC) || 60;
    if (A <= B || B <= C) { showToast('Grade harus A > B > C', 'error'); return; }
    const next = {
      ...data,
      sekolah: { ...sekolah, bobotNilai: { harian: phN, pts: ptsN, pas: pasN }, gradeThreshold: { A, B, C } }
    };
    setData(next); if (await save(next)) showToast('Pengaturan skema penilaian disimpan');
  };

  const jumlahNilaiMapel = (id) =>
    Object.values(data?.nilai || {}).reduce((n, t) =>
      n + Object.keys(t || {}).filter(k => k.endsWith('_' + id)).length, 0);

  const hapusMapel = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    try {
      const next = removeMapelCascade(data, deleteTarget.id);
      setData(next);
      if (await save(next)) {
        const nama = deleteTarget.nama;
        setDeleteTarget(null); setDeleteText('');
        showToast('Mapel "' + nama + '" dihapus');
      }
    } catch (e) {
      showToast('Gagal menghapus mapel' + (e && e.message ? ': ' + e.message : ''), 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-1"><i className="bx bxs-book-open text-blue-600"></i> Skema Penilaian</div>
        <p className="text-sm text-slate-500 mb-3">Atur bobot nilai dan ambang batas grade untuk perhitungan nilai akhir.</p>

        <div className="flex flex-wrap gap-3 mb-2">
          <div><label className={labelCls}>Bobot PH (%)</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={ph} onChange={e => setPh(e.target.value)} /></div>
          <div><label className={labelCls}>Bobot PTS (%)</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={pts} onChange={e => setPts(e.target.value)} /></div>
          <div><label className={labelCls}>Bobot PAS (%)</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={pas} onChange={e => setPas(e.target.value)} /></div>
          <div><label className={labelCls}>Total</label><div className="py-2 font-bold" style={{ color: total === 100 ? '#10b981' : '#ef4444' }}>{total}%</div></div>
        </div>
        <div className="flex flex-wrap gap-3 mb-3">
          <div><label className={labelCls}>Grade A ≥</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={gradeA} onChange={e => setGradeA(e.target.value)} /></div>
          <div><label className={labelCls}>Grade B ≥</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={gradeB} onChange={e => setGradeB(e.target.value)} /></div>
          <div><label className={labelCls}>Grade C ≥</label><input type="number" min="0" max="100" className={inputCls + ' w-20'} value={gradeC} onChange={e => setGradeC(e.target.value)} /></div>
          <div><label className={labelCls}>D</label><div className="py-2 text-sm text-slate-500">&lt; C</div></div>
        </div>
        <button onClick={simpanSkema} className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm">Simpan Pengaturan</button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-slate-800"><i className="bx bxs-book-content text-emerald-600"></i> Daftar Mapel dari Guru</div>
          <div className="flex gap-2">
            <button onClick={() => downloadTemplateMapel('KKM (angka)', sekolah, username)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-download"></i> Template</button>
            <label className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><i className="bx bx-import"></i> Import
              <input type="file" accept=".xlsx,.csv,.tsv" className="hidden" onChange={onImportFile} /></label>
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-2">Download template, isi data mapel di Excel, lalu import.</p>
        {mapel.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9998;</div><div>Belum ada mapel. Guru dapat menambahkan mapel dari halaman dashboard masing-masing.</div></div>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 w-8">No</th><th className="py-2">Mata Pelajaran</th><th className="py-2 w-16 text-center">KKM</th><th className="py-2 w-16 text-center">Kelompok</th><th className="py-2">Guru Pengampu</th><th className="py-2 w-24">Aksi</th>
              </tr></thead>
              <tbody>
                {mapel.map((m, i) => {
                  const g = m.guruId ? getGuru(m.guruId) : null;
                  const klp = m.kelompok || 'A';
                  return (
                    <tr key={m.id} className="border-b border-slate-100">
                      <td className="py-2 text-center">{i + 1}</td>
                      <td className="py-2">{m.nama}</td>
                      <td className="py-2 text-center"><span className={'px-2 py-0.5 rounded-full text-xs ' + (m.kkm >= 70 ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')}>{m.kkm}</span></td>
                      <td className="py-2 text-center"><span className={'px-2 py-0.5 rounded-full text-xs ' + (klp === 'A' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')} title={KELOMPOK_LABEL[klp] || klp}>{klp}</span></td>
                      <td className="py-2">{g ? g.nama : '-'}</td>
                      <td className="py-2">
                        {canManage(m) ? (
                          <button onClick={() => { setDeleteTarget(m); setDeleteText(''); }}
                            className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600" title="Hapus mapel">
                            Hapus
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400" title="Milik guru lain — hanya pemiliknya yang boleh mengubah/menghapus">
                            <i className="bx bx-lock-alt"></i>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Verifikasi hapus mapel */}
      <Modal open={!!deleteTarget} title="Hapus Mata Pelajaran" onClose={() => { if (!deleteBusy) setDeleteTarget(null); }}
        footer={<>
          <button onClick={() => setDeleteTarget(null)} disabled={deleteBusy} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60">Batal</button>
          <button onClick={hapusMapel}
            disabled={deleteBusy || !deleteTarget ||
              deleteText.trim().toLowerCase() !== String(deleteTarget.nama || '').toLowerCase()}
            className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
            {deleteBusy ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </>}>
        {deleteTarget && (<>
          <p className="text-sm text-slate-600 mb-3">
            Mapel <strong>&ldquo;{deleteTarget.nama}&rdquo;</strong> akan
            <span className="text-red-600 font-semibold"> dihapus permanen</span> dari daftar mata pelajaran.
            {jumlahNilaiMapel(deleteTarget.id) > 0 && (
              <> <span className="text-red-600 font-medium">{jumlahNilaiMapel(deleteTarget.id)} entri nilai pada mapel ini (PH/PTS/PAS) ikut terhapus dan tidak dapat dikembalikan.</span></>
            )}
            {' '}Tindakan ini tidak dapat dibatalkan.
          </p>
          <label className={labelCls}>Ketik nama mapel berikut untuk verifikasi: <strong className="text-slate-800">{deleteTarget.nama}</strong></label>
          <input className={inputCls + ' w-full'} value={deleteText} autoFocus
            onChange={e => setDeleteText(e.target.value)}
            placeholder={deleteTarget.nama} />
        </>)}
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
