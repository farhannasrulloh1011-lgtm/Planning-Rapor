import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { apiGet, apiPost } from '../api.js';
import { KELAS_LIST, genId } from '../helpers.js';
import { ringkasPenugasan } from '../lib/penugasan.js';
import { slugUsername } from '../lib/usersync.js';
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

  // ---- Akun login guru (dipisah dari penugasan) ----
  const [users, setUsers] = useState([]);
  const [akunOpen, setAkunOpen] = useState(false);
  const [akunTarget, setAkunTarget] = useState(null);
  const [akunForm, setAkunForm] = useState({ username: '', password: '' });
  const [akunBusy, setAkunBusy] = useState(false);

  const refreshUsers = useCallback(async () => {
    try { setUsers(await apiGet('/api/users')); } catch (e) { setUsers([]); }
  }, []);
  useEffect(() => { refreshUsers(); }, [refreshUsers]);

  // Akun milik seorang guru: lewat teachers.user_id, atau tautan guru_access.
  const akunFor = (g) => {
    if (!g) return null;
    const byId = users.find(u => String(u.id) === String(g.userId || ''));
    if (byId) return byId;
    return users.find(u => String(((u.guru_access || {}).teacher_id) || '') === String(g.id)) || null;
  };

  const openAkun = (g) => {
    setAkunTarget(g);
    setAkunForm({ username: g.userId ? '' : slugUsername(g.nama), password: '' });
    setAkunOpen(true);
  };

  const buatAkun = async () => {
    if (!akunTarget || akunBusy) return;
    const uname = akunForm.username.trim().toLowerCase();
    if (!uname || !akunForm.password) { showToast('Username dan password harus diisi', 'error'); return; }
    setAkunBusy(true);
    try {
      const ringkas = ringkasPenugasan(akunTarget);
      const res = await apiPost('/api/users/create', {
        username: uname, password: akunForm.password,
        display_name: akunTarget.nama, role: 'guru',
        guru_access: {
          teacher_id: akunTarget.id, jenis: akunTarget.jenis,
          kelas: ringkas.wali, mapel_ids: ringkas.mapel
        }
      });
      if (res && res.ok && res.id) {
        // Tautkan akun ke baris guru (teachers.user_id) lewat simpan data guru.
        const nextGuru = guru.map(x => x.id === akunTarget.id ? { ...x, userId: res.id } : x);
        const next = { ...data, guru: nextGuru };
        setData(next);
        await save(next);
        await refreshUsers();
        setAkunOpen(false);
        showToast('Akun guru dibuat: ' + uname);
      } else {
        showToast((res && res.error) || 'Gagal membuat akun', 'error');
      }
    } catch (e) {
      showToast('Gagal membuat akun' + (e && e.message ? ': ' + e.message : ''), 'error');
    } finally {
      setAkunBusy(false);
    }
  };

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
              <th className="py-2 w-8">No</th><th className="py-2">Nama</th><th className="py-2">NIP</th><th className="py-2 text-center">Jenis</th><th className="py-2">Penugasan</th><th className="py-2">Akun</th><th className="py-2 text-center">Jml Siswa</th><th className="py-2 w-44">Aksi</th>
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
                    <td className="py-2">
                      {(() => {
                        const akun = akunFor(g);
                        if (!akun) return <span className="text-xs text-slate-400">Belum ada</span>;
                        return (
                          <span className={'rounded-full px-2 py-0.5 text-xs ' + (akun.auth_uid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}
                            title={akun.auth_uid ? 'Sudah aktif, bisa login' : 'Akun ada, guru belum aktivasi password'}>
                            {akun.username}{akun.auth_uid ? '' : ' · belum aktif'}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        <button onClick={() => openModal(g)} className="px-2 py-1 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">Edit</button>
                        <button onClick={() => openAkun(g)} className="px-2 py-1 text-xs rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">Akun</button>
                        <button onClick={() => hapus(g.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Hapus</button>
                      </div>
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

      {/* Akun login guru: dipisah dari penugasan */}
      <Modal open={akunOpen} title="Akun Guru" onClose={() => { if (!akunBusy) setAkunOpen(false); }}
        footer={(() => {
          const akun = akunTarget ? akunFor(akunTarget) : null;
          return akun ? (
            <button onClick={() => setAkunOpen(false)} className="btn-secondary btn-sm">Tutup</button>
          ) : (<>
            <button onClick={() => setAkunOpen(false)} disabled={akunBusy} className="btn-secondary btn-sm">Batal</button>
            <button onClick={buatAkun} disabled={akunBusy} className="btn-primary btn-sm">{akunBusy ? 'Membuat...' : 'Buat Akun'}</button>
          </>);
        })()}>
        {akunTarget && (() => {
          const akun = akunFor(akunTarget);
          if (akun) {
            return (
              <div className="space-y-2 text-sm">
                <p>Akun untuk <strong>{akunTarget.nama}</strong> sudah ada:</p>
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  Username <strong>@{akun.username}</strong> ·{' '}
                  {akun.auth_uid
                    ? <span className="text-emerald-600">sudah aktif (bisa login)</span>
                    : <span className="text-amber-600">belum aktif (belum membuat password)</span>}
                </p>
                {!akun.auth_uid && (
                  <p className="text-xs text-slate-500">
                    Untuk mengaktifkan, guru membuka link dari menu <strong>Manajemen Pengguna → Generate Link Guru</strong>
                    lalu membuat password sendiri.
                  </p>
                )}
              </div>
            );
          }
          return (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Buat akun login untuk <strong>{akunTarget.nama}</strong>. Penugasan kelas &amp; mapelnya
                (wali/mapel) ikut tersimpan di akun ini.
              </p>
              <div>
                <label className="field-label">Username</label>
                <input className="field" value={akunForm.username}
                  onChange={e => setAkunForm(f => ({ ...f, username: e.target.value }))} />
              </div>
              <div>
                <label className="field-label">Password awal</label>
                <input type="password" className="field" value={akunForm.password}
                  onChange={e => setAkunForm(f => ({ ...f, password: e.target.value }))} />
              </div>
              <p className="text-xs text-slate-400">
                Akun belum bisa dipakai login sampai guru mengaktifkannya lewat link (Generate Link Guru).
              </p>
            </div>
          );
        })()}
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
