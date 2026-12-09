import React, { useEffect, useState, useCallback } from 'react';
import { apiGet, apiPost } from '../api.js';
import { useApp } from '../App.jsx';
import { formatDate, KELAS_LIST } from '../helpers.js';
import { authMode } from '../auth.js';
import { checkReadiness, readinessSummary } from '../lib/readiness.js';
import Modal from '../components/Modal.jsx';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';

// 4 peran di UI (lihat helpers.js ROLES) -> nilai kolom users.role.
// "Guru Mapel" & "Wali Kelas" sama-sama role='guru' di DB; pembedanya
// disimpan di users.guru_access.jenis supaya kontrak 13 halaman tidak rusak.
const UI_ROLE = [
  { id: 'operator',   label: 'Operator',        role: 'operator' },
  { id: 'kepsek',     label: 'Kepala Sekolah',  role: 'kepsek' },
  { id: 'guru_mapel', label: 'Guru Mapel',      role: 'guru', jenis: 'guru_mapel' },
  { id: 'wali_kelas', label: 'Wali Kelas',      role: 'guru', jenis: 'wali_kelas' }
];
const uiRoleLabel = (id) => (UI_ROLE.find(r => r.id === id) || {}).label || id;
const uiToBackend = (id) => UI_ROLE.find(r => r.id === id) || UI_ROLE[0];
const backendToUi = (u, teacherJenis) => {
  if (u.role !== 'guru') return u.role;
  // Jenis guru diambil dari baris teachers yang terhubung bila ada
  // (sumber kebenaran yang sama dengan halaman Data Guru); guru_access
  // hanya cadangan untuk akun yang dibuat manual lewat Tambah User.
  const jenis = teacherJenis || ((u.guru_access || {}).jenis);
  return (jenis === 'guru_mapel') ? 'guru_mapel' : 'wali_kelas';
};
const EMPTY = { username: '', password: '', display_name: '', role: 'operator', kelas: [], jenis: 'wali_kelas' };

function KelasChecks({ value, onChange }) {
  const toggle = (k) => onChange(value.includes(k) ? value.filter(x => x !== k) : [...value, k]);
  return (
    <div className="flex flex-wrap gap-2">
      {KELAS_LIST.map(k => (
        <label key={k} className="inline-flex items-center gap-1 text-sm">
          <input type="checkbox" checked={value.includes(k)} onChange={() => toggle(k)} /> Kelas {k}
        </label>
      ))}
    </div>
  );
}

export default function Pengguna() {
  const { data, user } = useApp();
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  // Hapus permanen: user yang akan dihapus + teks verifikasi ketik username
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteText, setDeleteText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  // ---- PANEL KESIAPAN DATA (informasi progres, BUKAN gerbang) ----
  // Aturannya dihitung checkReadiness() (Sekolah, Rombel, Siswa,
  // Mapping Guru-Mapel), tetapi link guru kini boleh dibuat kapan saja
  // — keputusan pengguna agar aktivasi akun guru tidak menunggu data
  // lengkap. Panel ini tinggal penunjuk progres pengisian data.
  const readiness = checkReadiness(data);

  // Magic link
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState(null);
  const [linkLoading, setLinkLoading] = useState(false);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  // Akun guru terhubung ke baris teachers lewat username 'guru_<id guru>'
  // (konvensi sinkron akun guru). Role/jenis user guru diturunkan dari
  // baris itu supaya label di sini selalu cocok dengan Data Guru.
  const guruList = data?.guru || [];
  const teacherForUser = (u) => {
    if (!u || u.role !== 'guru') return null;
    const uname = String(u.username || '').toLowerCase();
    return guruList.find(g =>
      ('guru_' + g.id).toLowerCase() === uname ||
      ((((u.guru_access || {}).teacher_id) || '') !== '' &&
        String((u.guru_access || {}).teacher_id) === String(g.id)) ||
      g.userId === u.id || g.user_id === u.id) || null;
  };
  const effectiveUiRole = (u) => backendToUi(u, (teacherForUser(u) || {}).jenis);
  const effectiveKelas = (u) => {
    const t = teacherForUser(u);
    if (t && Array.isArray(t.kelas) && t.kelas.length) return t.kelas.map(String);
    if (t && typeof t.kelas === 'string' && t.kelas.trim())
      return t.kelas.split(',').map(s => s.trim()).filter(Boolean);
    return (u.guru_access && u.guru_access.kelas) || [];
  };
  // Username hanya bisa diganti di mode Supabase (handler Express tidak
  // menerima perubahan username); mode Express tetap read-only saat edit.
  const usernameReadOnly = !!editing && (authMode !== 'supabase' || !!editing.auth_uid);

  const refresh = useCallback(async () => {
    setError(false);
    try { setList(await apiGet('/api/users')); }
    catch (e) { setError(true); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // ---- User CRUD ----
  const openAdd = () => { setEditing(null); setForm({ ...EMPTY, kelas: [] }); setOpen(true); };
  const openEdit = (u) => {
    setEditing(u);
    const uiRole = effectiveUiRole(u);
    setForm({
      username: u.username || '', password: '', display_name: u.display_name || '',
      role: uiRole, kelas: effectiveKelas(u),
      jenis: uiRole === 'guru_mapel' ? 'guru_mapel' : 'wali_kelas'
    });
    setOpen(true);
  };

  const simpanBaru = async () => {
    if (!form.username || !form.password) { showToast('Username dan password harus diisi', 'error'); return; }
    const def = uiToBackend(form.role);
    const body = {
      username: form.username.trim(), password: form.password,
      display_name: form.display_name.trim() || form.username.trim(),
      role: def.role
    };
    if (def.role === 'guru') body.guru_access = { kelas: form.kelas, jenis: def.jenis };
    try {
      const res = await apiPost('/api/users/create', body);
      if (res.ok) { setOpen(false); await refresh(); showToast('User ditambahkan'); }
      else showToast(res.error || 'Gagal', 'error');
    } catch (e) { showToast('Gagal menyimpan', 'error'); }
  };

  const simpanEdit = async () => {
    if (!form.username.trim()) { showToast('Username harus diisi', 'error'); return; }
    const body = { id: editing.id, username: form.username.trim().toLowerCase(), display_name: form.display_name.trim() || '' };
    if (form.password) body.password = form.password;
    // Penugasan (wali/mapel) TIDAK dikirim dari sini: sumbernya tabel
    // penugasan yang dikelola di menu Data Guru. Form ini hanya akun.
    try {
      const res = await apiPost('/api/users/update', body);
      if (res.ok) { setOpen(false); await refresh(); showToast('User diperbarui'); }
      else showToast(res.error || 'Gagal', 'error');
    } catch (e) { showToast('Gagal menyimpan', 'error'); }
  };

  const nonaktifkan = async (id) => {
    if (!window.confirm('Nonaktifkan user ini? User tidak bisa login.')) return;
    try {
      const res = await apiPost('/api/users/delete', { id });
      if (res.ok) { await refresh(); showToast('User dinonaktifkan'); }
      else showToast(res.error || 'Gagal', 'error');
    } catch (e) { showToast('Gagal', 'error'); }
  };

  const openHapus = (u) => { setDeleteTarget(u); setDeleteText(''); };
  const hapusPermanen = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      const res = await apiPost('/api/users/delete-permanent', { id: deleteTarget.id });
      if (res.ok) {
        const uname = deleteTarget.username;
        setDeleteTarget(null); setDeleteText('');
        await refresh();
        showToast('Akun ' + uname + ' dihapus permanen');
      } else {
        showToast(res.error || 'Gagal menghapus', 'error');
      }
    } catch (e) {
      showToast('Gagal menghapus' + (e && e.message ? ': ' + e.message : ''), 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const syncGuruAccounts = async () => {
    try { const res = await apiPost('/api/sync-guru-accounts'); showToast('Sinkron selesai: ' + (res.created || 0) + ' akun baru'); await refresh(); }
    catch (e) { showToast('Gagal sinkron' + (e && e.message ? ': ' + e.message : ''), 'error'); }
  };

  // ---- Magic link guru ----
  const generateGuruLink = async () => {
    // Link boleh dibuat kapan saja (keputusan pengguna): panel kesiapan
    // data hanya informasi. Aktivasi akun guru lewat link ini tidak
    // menunggu data Sekolah/Rombel/Siswa/Mapping lengkap.
    setLinkOpen(true); setLink(null); setLinkError(null); setLinkLoading(true);
    try {
      const res = await apiPost('/api/generate-guru-link');
      if (res.ok) setLink(res.link); else setLinkError(res.error || 'Gagal membuat link');
    } catch (e) { setLinkError('Gagal terhubung ke server. Pastikan server berjalan dan Anda sudah login ulang setelah restart.'); }
    finally { setLinkLoading(false); }
  };

  const copyGuruLink = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); showToast('Link disalin ke clipboard'); }
    catch (e) { showToast('Gagal menyalin', 'error'); }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="font-semibold text-slate-800">Manajemen Pengguna</div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={openAdd} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">+ Tambah User</button>
          <button
            onClick={generateGuruLink}
            title={readiness.ready ? 'Buat link masuk/aktivasi guru' : readinessSummary(readiness) + ' Link tetap bisa dibuat untuk aktivasi akun guru.'}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">
            <i className="bx bx-link"></i> Generate Link Guru
          </button>
          <button onClick={syncGuruAccounts} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">Sinkron Akun Guru</button>
        </div>
      </div>

      {/* ---- PANEL KESIAPAN DATA (informasi progres; bukan syarat link) ---- */}
      <div className={'mb-4 rounded-lg border px-3 py-2.5 ' +
        (readiness.ready ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200')}>
        <div className="flex items-center justify-between mb-1.5">
          <span className={'text-xs font-semibold ' + (readiness.ready ? 'text-green-700' : 'text-amber-700')}>
            {readiness.ready ? '✓ Data siap' : 'Kesiapan Data'}
          </span>
          <span className={'text-xs ' + (readiness.ready ? 'text-green-600' : 'text-amber-600')}>
            {readiness.checks.filter(c => c.ok).length}/{readiness.checks.length}
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-1.5">
          Panel ini hanya informasi progres pengisian data — link guru tetap dapat dibuat kapan saja, misalnya untuk aktivasi akun guru sebelum data lengkap.
        </p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {readiness.checks.map(c => (
            <li key={c.key} className="flex items-start gap-1.5 text-xs">
              <span className={c.ok ? 'text-green-600' : 'text-amber-600'}>{c.ok ? '✓' : '○'}</span>
              <span className={c.ok ? 'text-slate-600' : 'text-amber-800'}>
                <strong>{c.label}</strong> — {c.detail}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {list === null && !error && <div className="text-center py-5 text-slate-400">Memuat...</div>}
      {error && <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9888;</div><div>Gagal memuat user.</div></div>}
      {list && list.length === 0 && <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9997;</div><div>Belum ada user selain Anda.</div></div>}
      {list && list.length > 0 && (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2 w-8">No</th><th className="py-2">Username</th><th className="py-2">Nama</th><th className="py-2">Role</th><th className="py-2">Login Terakhir</th><th className="py-2">Status</th><th className="py-2 w-40">Aksi</th>
            </tr></thead>
            <tbody>
              {list.map((u, i) => (
                <tr key={u.id} className="border-b border-slate-100">
                  <td className="py-2 text-center">{i + 1}</td>
                  <td className="py-2">{u.username}</td>
                  <td className="py-2">{u.display_name || ''}</td>
                  <td className="py-2"><span className={'px-2 py-0.5 rounded-full text-xs ' + (u.role === 'kepsek' ? 'bg-blue-100 text-blue-700' : u.role === 'guru' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600')}>{uiRoleLabel(effectiveUiRole(u))}</span></td>
                  <td className="py-2 text-xs text-slate-500">{u.last_login ? formatDate(u.last_login) : '-'}</td>
                  <td className="py-2">{u.is_active ? <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700">Aktif</span> : <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700">Nonaktif</span>}</td>
                  <td className="py-2 space-x-1 whitespace-nowrap">
                    <button onClick={() => openEdit(u)} className="px-2 py-1 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">Edit</button>
                    {!!u.is_active && <button onClick={() => nonaktifkan(u.id)} className="px-2 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600">Nonaktif</button>}
                    {authMode === 'supabase' && !u.auth_uid && String(u.id) !== String((user && user.id) || '') && (
                      <button onClick={() => openHapus(u)} className="px-2 py-1 text-xs rounded-lg bg-red-700 text-white hover:bg-red-800" title="Hapus permanen">Hapus</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Form user */}
      <Modal open={open} title={editing ? 'Edit User' : 'Tambah User'} onClose={() => setOpen(false)}
        footer={<>
          <button onClick={() => setOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Batal</button>
          <button onClick={editing ? simpanEdit : simpanBaru} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700">Simpan</button>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Username</label><input className={inputCls + ' disabled:bg-slate-100'} value={form.username} readOnly={usernameReadOnly} onChange={e => setForm({ ...form, username: e.target.value })} /></div>
          <div><label className={labelCls}>Password</label><input type="password" className={inputCls} placeholder={editing ? '(kosongkan jika tidak diubah)' : 'Min 4 karakter'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
          <div><label className={labelCls}>Nama Tampilan</label><input className={inputCls} value={form.display_name} onChange={e => setForm({ ...form, display_name: e.target.value })} /></div>
          <div><label className={labelCls}>Peran</label>
            {editing ? (
              <input className={inputCls + ' disabled:bg-slate-100'} value={uiRoleLabel(form.role)} readOnly />
            ) : (
              <select className={inputCls} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                {UI_ROLE.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            )}</div>
          {!editing && (form.role === 'guru_mapel' || form.role === 'wali_kelas') && (
            <div className="col-span-2"><label className={labelCls}>Kelas (centang yang diampu)</label><KelasChecks value={form.kelas} onChange={(kelas) => setForm({ ...form, kelas })} /></div>
          )}
          {editing && editing.role === 'guru' && (() => {
            const t = teacherForUser(editing);
            const mapelIds = t ? (t.mapelIds || (t.mapelId ? [t.mapelId] : [])) : [];
            const mapelNama = mapelIds.map(id => ((data?.mapel || []).find(m => m.id === id) || {}).nama || id);
            const kelas = effectiveKelas(editing);
            return (
              <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                <div>
                  Peran: <strong className="text-slate-700">{uiRoleLabel(effectiveUiRole(editing))}</strong>
                  {kelas.length ? <> · Kelas <strong className="text-slate-700">{kelas.join(', ')}</strong></> : null}
                  {mapelNama.length ? <> · Mapel <strong className="text-slate-700">{mapelNama.join(', ')}</strong></> : null}
                </div>
                <div className="mt-1">Penugasan kelas &amp; mapel diatur di menu <strong>Data Guru</strong>, bukan di halaman ini.</div>
              </div>
            );
          })()}
        </div>
        {editing && authMode === 'supabase' && (editing.auth_uid ? (
          <p className="text-xs text-slate-400 mt-2">Username terkunci karena akun ini sudah aktif (login memakai username saat aktivasi). Nama tampilan tetap bisa diubah.</p>
        ) : (
          <p className="text-xs text-slate-400 mt-2">Username bisa diubah — huruf kecil, angka, titik/strip/garis bawah, dan harus unik di sekolah ini.</p>
        ))}
      </Modal>

      {/* Verifikasi hapus permanen */}
      <Modal open={!!deleteTarget} title="Hapus Akun Permanen" onClose={() => { if (!deleteBusy) setDeleteTarget(null); }}
        footer={<>
          <button onClick={() => setDeleteTarget(null)} disabled={deleteBusy} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-60">Batal</button>
          <button onClick={hapusPermanen}
            disabled={deleteBusy || !deleteTarget ||
              deleteText.trim().toLowerCase() !== String(deleteTarget.username || '').toLowerCase()}
            className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
            {deleteBusy ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </>}>
        {deleteTarget && (<>
          <p className="text-sm text-slate-600 mb-3">
            Akun <strong>{deleteTarget.display_name || deleteTarget.username}</strong> (@{deleteTarget.username})
            akan <span className="text-red-600 font-semibold">dihapus permanen</span> dari Manajemen Pengguna.
            Tindakan ini tidak dapat dibatalkan. Data guru, siswa, dan nilai tidak ikut terhapus.
          </p>
          <label className={labelCls}>Ketik username berikut untuk verifikasi: <strong className="text-slate-800">{deleteTarget.username}</strong></label>
          <input className={inputCls} value={deleteText} autoFocus
            onChange={e => setDeleteText(e.target.value)}
            placeholder={deleteTarget.username} />
        </>)}
      </Modal>

      {/* Magic link */}
      <Modal open={linkOpen} title={<span><i className="bx bx-link text-blue-600"></i> Link Masuk Guru</span>} onClose={() => setLinkOpen(false)}
        footer={<>
          <button onClick={() => setLinkOpen(false)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200">Tutup</button>
          <button onClick={copyGuruLink} disabled={!link} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"><i className="bx bx-copy"></i> Salin Link</button>
        </>}>
        <p className="text-sm text-slate-500 mb-3">Bagikan link ini ke guru-guru. Mereka tinggal klik link, pilih nama, dan langsung masuk tanpa password.</p>
        {linkLoading && <div className="text-center py-4 text-slate-400">Membuat link...</div>}
        {linkError && <div className="text-red-500 text-sm">{linkError}</div>}
        {link && <>
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 break-all text-xs font-semibold text-green-800">{link}</div>
          <p className="text-xs text-slate-400 mt-2">Link ini hanya bisa digunakan oleh guru di sekolah ini.</p>
        </>}
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
