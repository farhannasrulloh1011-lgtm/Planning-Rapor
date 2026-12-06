import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST, genId } from '../helpers.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const EMPTY = { id: '', nama: '', nip: '', kelas: '', jumlahSiswa: '', jenis: 'wali_kelas', mapelId: '' };

export default function Guru() {
  const { data, setData, save } = useApp();
  const guru = data?.guru || [];
  const mapel = data?.mapel || [];
  const getMapel = (id) => mapel.find(m => m.id === id);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null = tambah
  const [form, setForm] = useState(EMPTY);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const openModal = (g) => {
    setEditing(g || null);
    setForm(g ? { id: g.id, nama: g.nama || '', nip: g.nip || '', kelas: g.kelas || '', jumlahSiswa: g.jumlahSiswa || '', jenis: g.jenis || 'wali_kelas', mapelId: g.mapelId || '' } : { ...EMPTY });
    setOpen(true);
  };

  const simpan = async () => {
    const n = (form.nama || '').trim();
    if (!n) { showToast('Nama harus diisi', 'error'); return; }
    const jenis = form.jenis;
    const o = {
      nama: n, nip: (form.nip || '').trim(),
      kelas: jenis === 'wali_kelas' ? form.kelas : '',
      jumlahSiswa: parseInt(form.jumlahSiswa) || 0,
      waliKelas: jenis === 'wali_kelas', jenis,
      mapelId: jenis === 'guru_mapel' ? form.mapelId : ''
    };
    let newGuru;
    if (editing) {
      newGuru = guru.map(g => g.id === editing.id ? { ...g, ...o } : g);
    } else {
      newGuru = [...guru, { ...o, id: genId() }];
    }
    const next = { ...data, guru: newGuru };
    setData(next); if (await save(next)) { setOpen(false); showToast(editing ? 'Guru diperbarui' : 'Guru ditambahkan'); }
  };

  const hapus = async (id) => {
    if (!window.confirm('Yakin hapus guru ini?')) return;
    const next = { ...data, guru: guru.filter(g => g.id !== id) };
    setData(next); if (await save(next)) showToast('Guru dihapus');
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="font-semibold text-slate-800">Data Guru</div>
        <button onClick={() => openModal(null)} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">+ Tambah</button>
      </div>

      {guru.length === 0 ? (
        <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9997;</div><div>Belum ada data guru.</div></div>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2 w-8">No</th><th className="py-2">Nama</th><th className="py-2">NIP</th><th className="py-2 text-center">Jenis</th><th className="py-2">Kelas/Mapel</th><th className="py-2 text-center">Jml Siswa</th><th className="py-2 w-28">Aksi</th>
            </tr></thead>
            <tbody>
              {guru.map((g, i) => {
                const isMapel = g.jenis === 'guru_mapel';
                const m = isMapel ? getMapel(g.mapelId) : null;
                return (
                  <tr key={g.id} className="border-b border-slate-100">
                    <td className="py-2 text-center">{i + 1}</td>
                    <td className="py-2">{g.nama}</td>
                    <td className="py-2">{g.nip || '-'}</td>
                    <td className="py-2 text-center">
                      <span className={'px-2 py-0.5 rounded-full text-xs ' + (isMapel ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700')}>{isMapel ? 'Guru Mapel' : 'Wali Kelas'}</span>
                    </td>
                    <td className="py-2">{isMapel ? (m?.nama || '-') : (g.kelas || '-')}</td>
                    <td className="py-2 text-center">{g.jumlahSiswa || 0}</td>
                    <td className="py-2 space-x-1">
                      <button onClick={() => openModal(g)} className="px-2 py-1 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">Edit</button>
                      <button onClick={() => hapus(g.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Hapus</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title={editing ? 'Edit Guru' : 'Tambah Guru'} onClose={() => setOpen(false)}
        footer={<>
          <button onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpan} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Nama *</label><input className={inputCls} value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} /></div>
          <div><label className={labelCls}>NIP/NUPTK</label><input className={inputCls} value={form.nip} onChange={e => setForm({ ...form, nip: e.target.value })} /></div>
          <div><label className={labelCls}>Jenis Guru</label>
            <select className={inputCls} value={form.jenis} onChange={e => setForm({ ...form, jenis: e.target.value })}>
              <option value="wali_kelas">Wali Kelas</option><option value="guru_mapel">Guru Mapel</option>
            </select></div>
          <div><label className={labelCls}>Jml Siswa</label><input type="number" min="0" className={inputCls} value={form.jumlahSiswa} onChange={e => setForm({ ...form, jumlahSiswa: e.target.value })} /></div>
          {form.jenis === 'wali_kelas' ? (
            <div><label className={labelCls}>Kelas</label>
              <select className={inputCls} value={form.kelas} onChange={e => setForm({ ...form, kelas: e.target.value })}>
                <option value="">-</option>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}
              </select></div>
          ) : (
            <div><label className={labelCls}>Mapel yang Diampu</label>
              <select className={inputCls} value={form.mapelId} onChange={e => setForm({ ...form, mapelId: e.target.value })}>
                <option value="">-</option>{mapel.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
              </select></div>
          )}
        </div>
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
