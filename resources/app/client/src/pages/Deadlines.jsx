import React, { useEffect, useState, useCallback } from 'react';
import { useApp } from '../App.jsx';
import { apiGet, apiPost } from '../api.js';
import { formatDate, KELAS_LIST } from '../helpers.js';
import Modal from '../components/Modal.jsx';

const JENIS = ['PH', 'PTS', 'PAS'];
const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';

export default function Deadlines() {
  const { data } = useApp();
  const mapel = data?.mapel || [];
  const tahun = data?.tahun || '26/27';
  const getMapel = (id) => mapel.find(m => m.id === id);

  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ jenis: 'PH', tenggat: '', mapel_id: '', kelas: '' });

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const refresh = useCallback(async () => {
    setError(false);
    try { setList(await apiGet('/api/deadlines')); }
    catch (e) { setError(true); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const openModal = () => { setForm({ jenis: 'PH', tenggat: '', mapel_id: '', kelas: '' }); setOpen(true); };

  const simpan = async () => {
    if (!form.tenggat) { showToast('Pilih tanggal tenggat', 'error'); return; }
    try {
      const res = await apiPost('/api/deadlines', {
        jenis: form.jenis, mapel_id: form.mapel_id, kelas: form.kelas,
        tenggat: form.tenggat, semester: '1', tahun_ajaran: tahun
      });
      if (res.ok) { setOpen(false); await refresh(); showToast('Deadline ditambahkan'); }
      else showToast(res.error || 'Gagal', 'error');
    } catch (e) { showToast('Gagal menyimpan', 'error'); }
  };

  const hapus = async (id) => {
    if (!window.confirm('Hapus deadline ini?')) return;
    try { await apiPost('/api/deadlines/delete', { id }); await refresh(); showToast('Deadline dihapus'); }
    catch (e) { showToast('Gagal menghapus', 'error'); }
  };

  const now = new Date();

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="font-semibold text-slate-800"><i className="bx bxs-calendar-exclamation text-amber-500"></i> Tenggat Waktu Penilaian</div>
        <button onClick={openModal} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">+ Tambah Deadline</button>
      </div>

      {list === null && !error && <div className="text-center py-5 text-slate-400">Memuat...</div>}
      {error && <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9888;</div><div>Gagal memuat deadline.</div></div>}
      {list && list.length === 0 && (
        <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9200;</div><div>Belum ada deadline. Klik "+ Tambah Deadline" untuk menetapkan tenggat waktu penilaian.</div></div>
      )}
      {list && list.length > 0 && (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2">Jenis</th><th className="py-2">Mapel</th><th className="py-2">Kelas</th><th className="py-2">Tenggat</th><th className="py-2">Semester</th><th className="py-2">Sisa Hari</th><th className="py-2 w-20">Aksi</th>
            </tr></thead>
            <tbody>
              {list.map(d => {
                const tgl = new Date(d.tenggat);
                const diff = Math.ceil((tgl - now) / (1000 * 60 * 60 * 24));
                const cls = diff < 0 ? 'bg-red-100 text-red-700' : diff <= 3 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700';
                const statusText = diff < 0 ? 'Terlambat ' + Math.abs(diff) + ' hari' : diff + ' hari lagi';
                const mapelNama = d.mapel_id ? (getMapel(d.mapel_id)?.nama || d.mapel_id) : 'Semua Mapel';
                return (
                  <tr key={d.id} className="border-b border-slate-100">
                    <td className="py-2">{d.jenis || '-'}</td>
                    <td className="py-2">{mapelNama}</td>
                    <td className="py-2">{d.kelas ? 'Kelas ' + d.kelas : 'Semua Kelas'}</td>
                    <td className="py-2">{formatDate(d.tenggat)}</td>
                    <td className="py-2">{d.semester || '-'}</td>
                    <td className="py-2"><span className={'px-2 py-0.5 rounded-full text-xs ' + cls}>{statusText}</span></td>
                    <td className="py-2"><button onClick={() => hapus(d.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Hapus</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="Tambah Deadline" onClose={() => setOpen(false)}
        footer={<>
          <button onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpan} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Jenis</label>
            <select className={inputCls} value={form.jenis} onChange={e => setForm({ ...form, jenis: e.target.value })}>
              {JENIS.map(j => <option key={j} value={j}>{j}</option>)}
            </select></div>
          <div><label className={labelCls}>Tenggat</label>
            <input type="date" className={inputCls} value={form.tenggat} onChange={e => setForm({ ...form, tenggat: e.target.value })} /></div>
          <div><label className={labelCls}>Mapel</label>
            <select className={inputCls} value={form.mapel_id} onChange={e => setForm({ ...form, mapel_id: e.target.value })}>
              <option value="">Semua Mapel</option>
              {mapel.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
            </select></div>
          <div><label className={labelCls}>Kelas</label>
            <select className={inputCls} value={form.kelas} onChange={e => setForm({ ...form, kelas: e.target.value })}>
              <option value="">Semua Kelas</option>
              {KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}
            </select></div>
        </div>
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
