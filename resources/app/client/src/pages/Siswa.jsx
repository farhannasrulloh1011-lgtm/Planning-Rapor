import React, { useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST, ASSESS_TYPES, genId } from '../helpers.js';
import { downloadXlsx, readRows, downloadTemplateSiswa, parseSiswaRows, dafoTitleRows } from '../xlsx.js';
import Modal from '../components/Modal.jsx';
import FloatingKelas from '../components/FloatingKelas.jsx';
import { urutKelas } from '../lib/rombel.js';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const AGAMA = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'];
const CLASS_COLORS2 = ['#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#f97316'];
const EMPTY = { id: '', nama: '', nis: '', nisn: '', kelas: '1', jk: 'L', tempatLahir: '', tglLahir: '', agama: 'Islam', alamat: '', ayah: '', ibu: '' };

function clearNilaiFor(nilai, ids) {
  const out = { ...(nilai || {}) };
  ASSESS_TYPES.forEach(t => {
    if (!out[t]) return;
    out[t] = { ...out[t] };
    Object.keys(out[t]).forEach(k => { ids.forEach(id => { if (k === id || k.startsWith(id + '_')) delete out[t][k]; }); });
  });
  return out;
}

export default function Siswa() {
  const { data, setData, save, username } = useApp();
  const siswa = data?.siswa || [];
  const guru = data?.guru || [];

  const [kw, setKw] = useState('');
  const [kf, setKf] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const filtered = siswa.filter(s => (!kf || s.kelas === kf) && (!kw || (s.nama || '').toLowerCase().includes(kw.toLowerCase())));

  // Semua kelas yang benar-benar ada di data (termasuk nama manual seperti '1A').
  const kelasAda = useMemo(() => urutKelas(siswa.map(s => s.kelas)), [siswa]);
  const kelasOpsi = kelasAda.length ? kelasAda : KELAS_LIST;

  const grouped = useMemo(() => {
    const g = {};
    filtered.forEach(s => { (g[s.kelas] = g[s.kelas] || []).push(s); });
    Object.values(g).forEach(arr => arr.sort((a, b) => (a.nama || '').localeCompare(b.nama || '')));
    return g;
  }, [filtered]);

  const review = useMemo(() => {
    const g = {}; siswa.forEach(s => { (g[s.kelas] = g[s.kelas] || []).push(s); });
    Object.values(g).forEach(arr => arr.sort((a, b) => (a.nama || '').localeCompare(b.nama || '')));
    const guruPerKelas = {}; guru.forEach(x => { if (x.kelas) guruPerKelas[x.kelas] = x; });
    return { g, guruPerKelas };
  }, [siswa, guru]);

  // ---- CRUD ----
  const openAdd = () => { setEditing(null); setForm({ ...EMPTY }); setOpen(true); };
  const openEdit = (s) => { setEditing(s); setForm({ ...EMPTY, ...s }); setOpen(true); };

  const simpan = async () => {
    const n = form.nama.trim();
    if (!n) { showToast('Nama harus diisi', 'error'); return; }
    const o = {
      nama: n, nis: (form.nis || '').trim(), nisn: (form.nisn || '').trim(), kelas: form.kelas, jk: form.jk,
      tempatLahir: (form.tempatLahir || '').trim(), tglLahir: form.tglLahir || '', agama: form.agama,
      alamat: (form.alamat || '').trim(), ayah: (form.ayah || '').trim(), ibu: (form.ibu || '').trim()
    };
    let newSiswa;
    if (editing) newSiswa = siswa.map(s => s.id === editing.id ? { ...s, ...o } : s);
    else newSiswa = [...siswa, { ...o, id: genId() }];
    const next = { ...data, siswa: newSiswa };
    setData(next); if (await save(next)) { setOpen(false); showToast(editing ? 'Siswa diperbarui' : 'Siswa ditambahkan'); }
  };

  const hapusSiswa = async (id) => {
    if (!window.confirm('Yakin hapus siswa ini?')) return;
    const next = { ...data, siswa: siswa.filter(s => s.id !== id), nilai: clearNilaiFor(data.nilai, [id]) };
    setData(next); if (await save(next)) showToast('Siswa dihapus');
  };

  const hapusMassal = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    if (!window.confirm('Hapus ' + ids.length + ' siswa terpilih?')) return;
    const next = { ...data, siswa: siswa.filter(s => !ids.includes(s.id)), nilai: clearNilaiFor(data.nilai, ids) };
    setData(next); if (await save(next)) { setSelected(new Set()); showToast(ids.length + ' siswa dihapus'); }
  };

  const hapusSemua = async () => {
    if (!window.confirm('Hapus SEMUA data siswa? Tindakan ini tidak bisa dibatalkan.')) return;
    const nilai = { ...(data.nilai || {}) }; ASSESS_TYPES.forEach(t => { nilai[t] = {}; });
    const next = { ...data, siswa: [], nilai };
    setData(next); if (await save(next)) showToast('Semua siswa dihapus');
  };

  // ---- XLSX ----
  const downloadTemplate = () => {
    downloadTemplateSiswa(data?.sekolah || {}, username);
    showToast('Template diunduh');
  };

  // Export juga memakai judul DAPODIK + nama kolom sama seperti template,
  // supaya hasil export bisa langsung di-import ulang (roundtrip).
  const exportSiswa = () => {
    downloadXlsx(
      [...dafoTitleRows('Daftar Peserta Didik', data?.sekolah || {}, username),
       ['No', 'Nama', 'Rombel Saat Ini', 'NIPD', 'JK', 'NISN', 'Tempat Lahir',
        'Tanggal Lahir', 'Agama', 'Alamat', 'Data Ayah', 'Data Ibu'],
       ...siswa.map((s, i) => [i + 1, s.nama, 'Kelas ' + (s.kelas || ''), s.nis || '', s.jk || '',
         s.nisn || '', s.tempatLahir || '', s.tglLahir || '', s.agama || '', s.alamat || '',
         s.ayah || '', s.ibu || ''])],
      'Siswa', 'data_siswa.xlsx',
      [{ wch: 5 }, { wch: 26 }, { wch: 16 }, { wch: 16 }, { wch: 6 }, { wch: 16 },
       { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 26 }, { wch: 18 }, { wch: 18 }]);
    showToast('File Excel diunduh');
  };

  const onImportFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const rows = await readRows(f);
      // Deteksi baris header (template lama / gaya DAPODIK 4 baris judul) + mapping kolom per nama.
      const dataRows = parseSiswaRows(rows);
      if (!dataRows.length) {
        showToast(f.name + ': tidak ada baris data (cek baris header / kolom Nama)', 'error');
        return;
      }
      // padanan confirmImport vanilla siswa: hanya tambah BARU (skip nama yang sudah ada)
      let newSiswa = [...siswa]; let count = 0; let skip = 0;
      dataRows.forEach(r => {
        const nama = r.nama;
        if (!nama) return;
        if (newSiswa.find(s => (s.nama || '').toLowerCase() === nama.toLowerCase())) { skip++; return; }
        newSiswa.push({
          id: genId(), nama, nis: r.nis, nisn: r.nisn,
          kelas: r.kelas || '1', jk: r.jk || '',
          tempatLahir: r.tempatLahir || '', tglLahir: r.tglLahir || '',
          agama: r.agama || '', alamat: r.alamat || '', ayah: r.ayah || '', ibu: r.ibu || ''
        });
        count++;
      });
      const next = { ...data, siswa: newSiswa };
      setData(next);
      if (!(await save(next))) return;
      // Kelas di luar KELAS_LIST (SD: 1-6) tetap tersimpan tapi tidak tampil
      // di tabel berkelompok — beri tahu user supaya tidak dianggap hilang.
      const luar = dataRows.filter(r => r.kelas && !KELAS_LIST.includes(r.kelas)).length;
      showToast(count + ' siswa diimport' + (skip ? ' (' + skip + ' nama sudah ada, dilewati)' : '') +
        (luar ? ' — ' + luar + ' berkelas di luar 1-6 (tersimpan, tak tampil di tabel)' : ''));
    } catch (err) { showToast('Gagal import: ' + (err && err.message ? err.message : err), 'error'); }
  };

  // ---- seleksi ----
  const toggle = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAllIn = (list) => setSelected(prev => {
    const n = new Set(prev); const all = list.every(s => n.has(s.id));
    list.forEach(s => { all ? n.delete(s.id) : n.add(s.id); }); return n;
  });
  const toggleCollapse = (k) => setCollapsed(prev => { const n = new Set(prev); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="font-semibold text-slate-800"><i className="bx bxs-group text-blue-600"></i> Data Siswa</div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={openAdd} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700"><i className="bx bx-plus"></i> Tambah</button>
            <button onClick={downloadTemplate} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-download"></i> Template</button>
            <label className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"><i className="bx bx-import"></i> Import
              <input type="file" accept=".xlsx,.csv,.tsv" className="hidden" onChange={onImportFile} /></label>
            <button onClick={exportSiswa} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-export"></i> Export</button>
            <button onClick={hapusSemua} className="px-3 py-1.5 text-sm rounded-lg bg-red-500 text-white hover:bg-red-600"><i className="bx bx-trash"></i> Hapus Semua</button>
            {selected.size > 0 && <button onClick={hapusMassal} className="px-3 py-1.5 text-sm rounded-lg bg-red-500 text-white hover:bg-red-600"><i className="bx bx-x"></i> Hapus Terpilih ({selected.size})</button>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 mb-3">
          <div><label className={labelCls}><i className="bx bx-search"></i> Cari</label><input className={inputCls + ' min-w-[200px]'} placeholder="Cari nama siswa..." value={kw} onChange={e => setKw(e.target.value)} /></div>
          <div><label className={labelCls}>Kelas</label>
            <select className={inputCls + ' w-auto'} value={kf} onChange={e => setKf(e.target.value)}>
              <option value="">Semua Kelas</option>{kelasOpsi.map(k => <option key={k} value={k}>Kelas {k}</option>)}
            </select></div>
        </div>

        {siswa.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9783;</div><div>Belum ada data siswa. Tambahkan atau import dari Excel.</div></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#128269;</div><div>Tidak ada siswa sesuai filter.</div></div>
        ) : (
          <div className="space-y-3">
            {urutKelas(Object.keys(grouped)).map(k => {
              const list = grouped[k];
              const col = collapsed.has(k);
              return (
                <div key={k} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div onClick={() => toggleCollapse(k)} className="flex items-center gap-2 px-3 py-2 bg-slate-50 cursor-pointer select-none">
                    <span className={'text-xs transition ' + (col ? '-rotate-90' : '')}>&#9660;</span>
                    <span className="font-semibold text-sm">Kelas {k}</span>
                    <span className="text-xs text-slate-400">{list.length} siswa</span>
                  </div>
                  {!col && (
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-slate-500 border-b border-slate-200">
                        <th className="w-8 py-2 px-2"><input type="checkbox" checked={list.every(s => selected.has(s.id))} onChange={() => toggleAllIn(list)} /></th>
                        <th className="w-8 py-2">No</th><th className="py-2">Nama</th><th className="py-2">NIS</th><th className="py-2">NISN</th><th className="py-2 text-center">JK</th><th className="py-2 w-24">Aksi</th>
                      </tr></thead>
                      <tbody>
                        {list.map((s, i) => (
                          <tr key={s.id} className="border-b border-slate-100">
                            <td className="px-2"><input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} /></td>
                            <td className="py-2 text-center">{i + 1}</td>
                            <td className="py-2">{s.nama}</td><td className="py-2">{s.nis || '-'}</td><td className="py-2">{s.nisn || '-'}</td><td className="py-2 text-center">{s.jk || '-'}</td>
                            <td className="py-2 space-x-1">
                              <button onClick={() => openEdit(s)} className="px-2 py-1 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">Edit</button>
                              <button onClick={() => hapusSiswa(s.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Hapus</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Review Data Peserta Didik */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-3"><i className="bx bxs-grid text-violet-600"></i> Review Data Peserta Didik</div>
        {siswa.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><i className="bx bxs-group"></i> Belum ada data siswa untuk direview.</div>
        ) : (
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
            {urutKelas(Object.keys(review.g)).map((k, urutanKelas) => {
              const list = review.g[k]; const g = review.guruPerKelas[k]; const ci = urutanKelas;
              return (
                <div key={k} className="rounded-xl p-3 text-white" style={{ background: `linear-gradient(135deg,${CLASS_COLORS2[ci % CLASS_COLORS2.length]},${CLASS_COLORS2[(ci + 1) % CLASS_COLORS2.length]})` }}>
                  <div className="font-bold text-sm"><i className="bx bxs-school"></i> Kelas {k}</div>
                  <div className="text-xs opacity-80">{g ? g.nama : 'Belum ada wali'}{g && g.waliKelas ? ' (Wali)' : ''}</div>
                  <div className="font-semibold my-1">{list.length} Siswa</div>
                  <div className="text-xs space-y-0.5 opacity-90">
                    {list.slice(0, 10).map(s => <div key={s.id}>{s.nama}{s.jk ? ' (' + s.jk + ')' : ''}</div>)}
                    {list.length > 10 && <div className="opacity-70">+{list.length - 10} lainnya...</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* modalSiswa */}
      <Modal open={open} title={editing ? 'Edit Siswa' : 'Tambah Siswa'} onClose={() => setOpen(false)}
        footer={<>
          <button onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={simpan} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Nama *</label><input className={inputCls} value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} /></div>
          <div><label className={labelCls}>NIS</label><input className={inputCls} value={form.nis} onChange={e => setForm({ ...form, nis: e.target.value })} /></div>
          <div><label className={labelCls}>NISN</label><input className={inputCls} value={form.nisn} onChange={e => setForm({ ...form, nisn: e.target.value })} /></div>
          <div><label className={labelCls}>Kelas</label>
            <select className={inputCls} value={form.kelas} onChange={e => setForm({ ...form, kelas: e.target.value })}>{KELAS_LIST.map(k => <option key={k} value={k}>Kelas {k}</option>)}{form.kelas && !KELAS_LIST.includes(form.kelas) && <option value={form.kelas}>{form.kelas}</option>}</select></div>
          <div><label className={labelCls}>JK</label>
            <select className={inputCls} value={form.jk} onChange={e => setForm({ ...form, jk: e.target.value })}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
          <div><label className={labelCls}>Tempat Lahir</label><input className={inputCls} value={form.tempatLahir} onChange={e => setForm({ ...form, tempatLahir: e.target.value })} /></div>
          <div><label className={labelCls}>Tgl Lahir</label><input type="date" className={inputCls} value={form.tglLahir} onChange={e => setForm({ ...form, tglLahir: e.target.value })} /></div>
          <div><label className={labelCls}>Agama</label>
            <select className={inputCls} value={form.agama} onChange={e => setForm({ ...form, agama: e.target.value })}>{AGAMA.map(a => <option key={a} value={a}>{a}</option>)}</select></div>
          <div className="col-span-2"><label className={labelCls}>Alamat</label><textarea className={inputCls} value={form.alamat} onChange={e => setForm({ ...form, alamat: e.target.value })} /></div>
          <div><label className={labelCls}>Ayah</label><input className={inputCls} value={form.ayah} onChange={e => setForm({ ...form, ayah: e.target.value })} /></div>
          <div><label className={labelCls}>Ibu</label><input className={inputCls} value={form.ibu} onChange={e => setForm({ ...form, ibu: e.target.value })} /></div>
        </div>
      </Modal>

      <FloatingKelas siswa={siswa} active={kf} onPick={setKf} />

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
