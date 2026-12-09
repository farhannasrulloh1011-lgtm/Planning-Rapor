import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST, genId } from '../helpers.js';
import { ringkasPenugasan } from '../lib/penugasan.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const EMPTY = { id: '', nama: '', nip: '', kelas: '', kelasMode: 'dapodik', jumlahSiswa: '', jenis: 'wali_kelas', mapelId: '', mapelIds: [] };

export default function Guru() {
  const { data, setData, save, saveError } = useApp();
  const guru = data?.guru || [];
  const mapel = data?.mapel || [];
  const siswa = data?.siswa || [];
  const getMapel = (id) => mapel.find(m => m.id === id);

  // Rombel yang benar-benar ada di data siswa (hasil sinkron/impor Dapodik).
  const rombelOptions = useMemo(() => {
    const unik = [...new Set(siswa.map(s => String(s.kelas || '').trim()).filter(Boolean))];
    return unik.sort((a, b) => (parseInt(a, 10) - parseInt(b, 10)) || a.localeCompare(b));
  }, [siswa]);
  const dapodikOptions = rombelOptions.length ? rombelOptions : KELAS_LIST;
  const modeForKelas = (value) => {
    const v = String(value || '').trim();
    if (!v) return 'dapodik';
    return dapodikOptions.includes(v) ? 'dapodik' : 'manual';
  };
  const setKelasMode = (mode) => setForm(f => ({
    ...f,
    kelasMode: mode,
    kelas: mode === 'dapodik'
      ? (dapodikOptions.includes(String(f.kelas || '').trim()) ? f.kelas : (dapodikOptions[0] || ''))
      : f.kelas
  }));

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null = tambah
  const [form, setForm] = useState(EMPTY);
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedName, setSavedName] = useState('');
  const savedTimer = useRef(null);

  useEffect(() => () => { if (savedTimer.current) clearTimeout(savedTimer.current); }, []);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const openModal = (g) => {
    setEditing(g || null);
    setForm(g ? { id: g.id, nama: g.nama || '', nip: g.nip || '', kelas: g.kelas || '', kelasMode: modeForKelas(g.kelas), jumlahSiswa: g.jumlahSiswa || '', jenis: g.jenis || 'wali_kelas', mapelId: g.mapelId || '', mapelIds: g.mapelIds || (g.mapelId ? [g.mapelId] : []) } : { ...EMPTY });
    setOpen(true);
  };

  const simpan = async () => {
    if (saving) return;
    const n = (form.nama || '').trim();
    if (!n) { showToast('Nama harus diisi', 'error'); return; }
    const jenis = form.jenis;
    const mapelIds = [...new Set((form.mapelIds || []).map(String).filter(Boolean))];
    const o = {
      nama: n, nip: (form.nip || '').trim(),
      kelas: jenis === 'wali_kelas' ? String(form.kelas || '').trim() : '',
      jumlahSiswa: parseInt(form.jumlahSiswa) || 0,
      waliKelas: jenis === 'wali_kelas', jenis,
      mapelId: mapelIds[0] || '',
      mapelIds
    };
    let newGuru;
    if (editing) {
      newGuru = guru.map(g => g.id === editing.id ? { ...g, ...o } : g);
    } else {
      newGuru = [...guru, { ...o, id: genId() }];
    }
    const next = { ...data, guru: newGuru };
    setSaving(true);
    try {
      setData(next);
      if (await save(next)) {
        // Form tertutup otomatis, lalu pop-up sukses tampil singkat.
        setOpen(false);
        setSavedName(n);
        setSavedOpen(true);
        if (savedTimer.current) clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(() => setSavedOpen(false), 2500);
      }
    } finally {
      setSaving(false);
    }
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
              <th className="py-2 w-8">No</th><th className="py-2">Nama</th><th className="py-2">NIP</th><th className="py-2 text-center">Jenis</th><th className="py-2">Penugasan</th><th className="py-2 text-center">Jml Siswa</th><th className="py-2 w-28">Aksi</th>
            </tr></thead>
            <tbody>
              {guru.map((g, i) => {
                const isMapel = g.jenis === 'guru_mapel';
                const ringkas = ringkasPenugasan(g);
                return (
                  <tr key={g.id} className="border-b border-slate-100">
                    <td className="py-2 text-center">{i + 1}</td>
                    <td className="py-2">{g.nama}</td>
                    <td className="py-2">{g.nip || '-'}</td>
                    <td className="py-2 text-center">
                      <span className={'px-2 py-0.5 rounded-full text-xs ' + (isMapel ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700')}>{isMapel ? 'Guru Mapel' : 'Wali Kelas'}</span>
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        {ringkas.wali.map(k => (
                          <span key={'w' + k} className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">Wali {k}</span>
                        ))}
                        {ringkas.mapel.map(id => (
                          <span key={'m' + id} className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
                            {getMapel(id)?.nama || id}
                          </span>
                        ))}
                        {!ringkas.wali.length && !ringkas.mapel.length && <span className="text-slate-400">-</span>}
                      </div>
                    </td>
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
          <button onClick={() => setOpen(false)} disabled={saving} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 disabled:opacity-60">Batal</button>
          <button onClick={simpan} disabled={saving} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60">{saving ? 'Menyimpan...' : 'Simpan'}</button>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          {saveError && (
            <div className="col-span-2 alert-error" role="alert">
              <strong>Gagal menyimpan:</strong> {saveError}
            </div>
          )}
          <div><label className={labelCls}>Nama *</label><input className={inputCls} value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} /></div>
          <div><label className={labelCls}>NIP/NUPTK</label><input className={inputCls} value={form.nip} onChange={e => setForm({ ...form, nip: e.target.value })} /></div>
          <div><label className={labelCls}>Jenis Guru</label>
            <select className={inputCls} value={form.jenis} onChange={e => setForm({ ...form, jenis: e.target.value })}>
              <option value="wali_kelas">Wali Kelas</option><option value="guru_mapel">Guru Mapel</option>
            </select></div>
          <div><label className={labelCls}>Jml Siswa</label><input type="number" min="0" className={inputCls} value={form.jumlahSiswa} onChange={e => setForm({ ...form, jumlahSiswa: e.target.value })} /></div>
          {form.jenis === 'wali_kelas' && (
            <div className="col-span-2"><label className={labelCls}>Kelas</label>
              <div className="mb-2 flex gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1" role="group" aria-label="Sumber kelas wali">
                <button type="button" onClick={() => setKelasMode('dapodik')} aria-pressed={form.kelasMode === 'dapodik'}
                  className={'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ' +
                    (form.kelasMode === 'dapodik' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900')}>
                  <i className="bx bx-check-circle leading-none"></i> Sesuai Dapodik
                </button>
                <button type="button" onClick={() => setKelasMode('manual')} aria-pressed={form.kelasMode === 'manual'}
                  className={'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ' +
                    (form.kelasMode === 'manual' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900')}>
                  <i className="bx bx-edit leading-none"></i> Input Manual
                </button>
              </div>
              {form.kelasMode === 'manual' ? (
                <input className={inputCls} value={form.kelas} placeholder="Nama rombel, contoh: 1A"
                  onChange={e => setForm({ ...form, kelas: e.target.value })} />
              ) : (
                <>
                  <select className={inputCls} value={form.kelas} onChange={e => setForm({ ...form, kelas: e.target.value })}>
                    <option value="">-</option>
                    {dapodikOptions.map(k => <option key={k} value={k}>Kelas {k}</option>)}
                    {form.kelas && !dapodikOptions.includes(String(form.kelas).trim()) && <option value={form.kelas}>{form.kelas}</option>}
                  </select>
                  {!rombelOptions.length && (
                    <p className="mt-1 text-xs text-slate-400">Belum ada rombel dari data siswa; ditampilkan kelas 1–6.</p>
                  )}
                </>
              )}
            </div>
          )}
          <div className="col-span-2">
            <label className={labelCls}>Mapel yang Diampu (boleh lebih dari satu)</label>
            {mapel.length ? (
              <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white/60 px-3 py-2.5">
                {mapel.map(m => (
                  <label key={m.id} className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={(form.mapelIds || []).includes(m.id)}
                      onChange={(e) => setForm(f => {
                        const cur = new Set(f.mapelIds || []);
                        e.target.checked ? cur.add(m.id) : cur.delete(m.id);
                        return { ...f, mapelIds: [...cur] };
                      })}
                    />
                    {m.nama}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Belum ada mapel. Tambahkan di menu Input Mapel / Skema Penilaian.</p>
            )}
          </div>
        </div>
      </Modal>

      {/* Pop-up sukses: muncul setelah form tertutup, lalu auto-close. */}
      <Modal open={savedOpen} title="Data Tersimpan" onClose={() => setSavedOpen(false)}
        footer={<>
          <button onClick={() => setSavedOpen(false)} className="btn-primary btn-sm">Tutup</button>
        </>}>
        <div className="py-2 text-center">
          <div className="mb-2 text-5xl leading-none text-emerald-500"><i className="bx bxs-check-circle"></i></div>
          <p className="font-bold text-slate-800">Data Tersimpan</p>
          <p className="mt-1 text-sm text-slate-500">
            {savedName ? <><strong className="text-slate-700">{savedName}</strong> berhasil disimpan.</> : 'Data guru berhasil disimpan.'}
          </p>
        </div>
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
