import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { apiPost } from '../api.js';
import Modal from './Modal.jsx';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const JABATAN = ['operator', 'kepala sekolah', 'guru kelas', 'guru mapel'];

/**
 * Edit Profil / Pengaturan — pengganti modalProfilSekolah() di
 * public/js/pages/profile.js.
 *
 * Dua langkah penyimpanan (persis perilaku app lama):
 *   1. save(next)        -> seluruh objek data ke /api/save (optimistik + rollback)
 *   2. /api/save-profile -> kolom `schools` (name/address/kepala_sekolah) +
 *                           app_data.sekolah, plus update display_name user.
 *
 * Ditambah field `kecamatan` (diminta AGENTS.md Fase 3) — dipakai baris judul
 * ekspor DAPODIK (client/src/xlsx.js) sebagai pengganti fallback `alamat`.
 */
export default function ProfilSekolahModal({ open, onClose }) {
  const { data, save, notify, username, role } = useApp();
  const s = data?.sekolah || {};
  // Perisai (defense-in-depth): field di bawah menulis objek profil SEKOLAH
  // yang dibaca semua user. Peran guru hanya boleh melihat, bukan mengubah —
  // kalau tidak, nama operator/jabatan di kartu profil bisa tertimpa oleh guru.
  const bolehUbah = role === 'operator' || role === 'kepsek';

  const [nama, setNama] = useState(s.nama || '');
  const [npsn, setNpsn] = useState(s.npsn || '');
  const [alamat, setAlamat] = useState(s.alamat || '');
  const [kecamatan, setKecamatan] = useState(s.kecamatan || '');
  const [operatorNama, setOperatorNama] = useState(s.operatorNama || '');
  const [jabatan, setJabatan] = useState(s.jabatan || 'operator');
  const [foto, setFoto] = useState(s.operatorFoto || '');
  const [logo, setLogo] = useState(s.logoSekolah || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  // Reset form tiap modal dibuka (state di atas hanya inisialisasi sekali).
  React.useEffect(() => {
    if (!open) return;
    setNama(s.nama || ''); setNpsn(s.npsn || ''); setAlamat(s.alamat || '');
    setKecamatan(s.kecamatan || ''); setOperatorNama(s.operatorNama || '');
    setJabatan(s.jabatan || 'operator'); setFoto(s.operatorFoto || '');
    setLogo(s.logoSekolah || ''); setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const bacaFile = (file, cb, maxMb) => {
    if (!file) return;
    if (maxMb && file.size > maxMb * 1024 * 1024) {
      setMsg({ type: 'error', text: 'Ukuran maksimal ' + maxMb + 'MB' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => cb(e.target.result);
    reader.readAsDataURL(file);
  };

  const simpan = async () => {
    if (!bolehUbah) return; // perisai: guru tidak boleh menyimpan profil sekolah
    setBusy(true); setMsg(null);
    const form = { nama: nama.trim(), npsn: npsn.trim(), alamat: alamat.trim(),
      kecamatan: kecamatan.trim(), operatorNama: operatorNama.trim(), jabatan,
      logoSekolah: logo || '', operatorFoto: foto || '' };
    const next = { ...data, sekolah: { ...s, ...form } };

    // 1. seluruh objek data (sudah menampilkan toast error global bila gagal)
    if (!(await save(next))) { setBusy(false); return; }

    // 2. sinkronkan kolom tabel `schools` + display_name user
    try {
      await apiPost('/api/save-profile', form);
    } catch (e) {
      setMsg({ type: 'error', text: 'Data tersimpan, tapi kolom sekolah gagal disinkronkan. Coba lagi.' });
      setBusy(false);
      return;
    }
    setBusy(false);
    notify('Profil diperbarui', 'success');
    onClose();
  };

  return (
    <Modal open={open} title="Profil / Pengaturan" onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
            {bolehUbah ? 'Batal' : 'Tutup'}
          </button>
          {bolehUbah && (
            <button onClick={simpan} disabled={busy}
              className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60">
              {busy ? 'Menyimpan...' : 'Simpan'}
            </button>
          )}
        </>
      }>
      {msg && (
        <div className={'mb-4 px-3 py-2 rounded-lg text-sm ' +
          (msg.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700')}>{msg.text}</div>
      )}
      {!bolehUbah && (
        <div className="mb-4 px-3 py-2 rounded-lg text-sm bg-amber-50 text-amber-700">
          Profil sekolah hanya dapat diubah oleh Operator atau Kepala Sekolah.
        </div>
      )}

      {/* Foto user */}
      <div className="mb-4">
        <label className={labelCls}>Foto User</label>
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0">
            {foto ? <img src={foto} alt="Foto" className="w-full h-full object-cover" />
              : <span className="text-slate-400 text-xl">{(username || 'O').charAt(0).toUpperCase()}</span>}
          </div>
          <label className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
            Ganti Foto
            <input type="file" accept="image/*" className="hidden" disabled={!bolehUbah}
              onChange={e => bacaFile(e.target.files[0], v => { setFoto(v); setMsg(null); })} />
          </label>
          {foto && <button onClick={() => setFoto('')} className="text-xs text-red-500 hover:underline">Hapus</button>}
        </div>
      </div>

      {/* Logo sekolah */}
      <div className="mb-4">
        <label className={labelCls}>Logo Sekolah (PNG/SVG, maks 2MB)</label>
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0">
            {logo ? <img src={logo} alt="Logo" className="w-full h-full object-contain" />
              : <span className="text-slate-400 text-xl">&#127979;</span>}
          </div>
          <label className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
            {logo ? 'Ganti' : 'Unggah'} Logo
            <input type="file" accept=".png,.svg,image/*" className="hidden" disabled={!bolehUbah}
              onChange={e => bacaFile(e.target.files[0], v => { setLogo(v); setMsg(null); }, 2)} />
          </label>
          {logo && <button onClick={() => setLogo('')} className="text-xs text-red-500 hover:underline">Hapus</button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className={labelCls}>Nama Sekolah</label>
          <input className={inputCls} value={nama} disabled={!bolehUbah} onChange={e => setNama(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>NPSN</label>
          <input className={inputCls} value={npsn} disabled={!bolehUbah} onChange={e => setNpsn(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Kecamatan</label>
          <input className={inputCls} value={kecamatan} disabled={!bolehUbah} onChange={e => setKecamatan(e.target.value)}
            placeholder="Contoh: Cisarua" />
        </div>
        <div className="col-span-2">
          <label className={labelCls}>Alamat Sekolah</label>
          <input className={inputCls} value={alamat} disabled={!bolehUbah} onChange={e => setAlamat(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Nama User Aplikasi</label>
          <input className={inputCls} value={operatorNama} disabled={!bolehUbah} onChange={e => setOperatorNama(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Jabatan</label>
          <select className={inputCls} value={jabatan} disabled={!bolehUbah} onChange={e => setJabatan(e.target.value)}>
            {JABATAN.map(j => <option key={j} value={j}>{j.charAt(0).toUpperCase() + j.slice(1)}</option>)}
          </select>
        </div>
      </div>
    </Modal>
  );
}
