import React, { useState } from 'react';
import { useApp } from '../App.jsx';
import { apiPost } from '../api.js';
import { ringkasReset } from '../lib/reset.js';

/**
 * RESET PLAR — mengosongkan data sekolah agar mulai dari nol tanpa
 * instal ulang. Khusus Operator. Berlapis pengaman: ringkasan data
 * yang akan hilang, opsi cakupan, dan wajib mengetik RESET.
 *
 * Catatan jujur: akun login tidak ikut dihapus (akun Supabase Auth
 * hanya bisa dihapus lewat hak istimewa server), sehingga operator
 * tetap bisa masuk. Opsi 'nonaktifkan akun lain' tersedia.
 */
export default function ResetApp() {
  const { data, role } = useApp();
  const [includeProfile, setIncludeProfile] = useState(false);
  const [deactivateUsers, setDeactivateUsers] = useState(false);
  const [teks, setTeks] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const boleh = role === 'operator';
  const konfirmasi = teks.trim().toUpperCase() === 'RESET';
  const ringkasan = ringkasReset(data);

  const jalankan = async () => {
    if (!boleh || !konfirmasi || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiPost('/api/reset-school', { includeProfile, deactivateUsers });
      setMsg({ type: 'success', text: 'Reset selesai. Aplikasi akan dimuat ulang...' });
      setTimeout(() => window.location.reload(), 1400);
    } catch (e) {
      setMsg({ type: 'error', text: 'Gagal reset: ' + (e && e.message ? e.message : e) });
      setBusy(false);
    }
  };

  if (!boleh) {
    return (
      <div className="app-card p-6 text-center">
        <div className="mb-2 text-4xl text-amber-400"><i className="bx bx-lock-alt"></i></div>
        <div className="font-bold text-white">Khusus Operator</div>
        <p className="mt-1 text-sm text-slate-400">Menu Reset PLAR hanya dapat dibuka oleh akun Operator.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="app-card border-red-400/20 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-2xl text-red-300 ring-1 ring-red-400/25">
            <i className="bx bx-reset"></i>
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-white">Reset PLAR</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Mengosongkan data sekolah agar bisa mulai dari nol <strong className="text-slate-200">tanpa instal ulang</strong>.
              Tindakan ini <strong className="text-red-300">permanen</strong> dan tidak bisa dibatalkan.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ringkasan.map(r => (
            <div key={r.label} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
              <div className="text-xl font-extrabold text-white">{r.jumlah}</div>
              <div className="text-[11px] font-medium text-slate-400">{r.label}</div>
            </div>
          ))}
        </div>

        <ul className="mt-4 space-y-1.5 text-sm text-slate-400">
          {[
            'Seluruh siswa, guru, mapel, penugasan wali/mapel, dan rombel guru',
            'Seluruh nilai, deskripsi rapor, kehadiran, dan catatan wali',
            'Ekstrakurikuler dan tenggat waktu',
            'Link akses guru (link lama otomatis tidak berlaku)'
          ].map(t => (
            <li key={t} className="flex items-start gap-2">
              <i className="bx bx-trash mt-0.5 shrink-0 text-red-400/80"></i><span>{t}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-300">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-500" checked={includeProfile}
              onChange={e => setIncludeProfile(e.target.checked)} />
            <span>Kosongkan juga profil &amp; pengaturan sekolah
              <span className="block text-xs text-slate-500">Nama sekolah tetap. Alamat, kepala sekolah, NPSN, bobot nilai, dan Peta Mapel dikembalikan ke default.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-300">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-500" checked={deactivateUsers}
              onChange={e => setDeactivateUsers(e.target.checked)} />
            <span>Nonaktifkan akun guru/kepsek lain
              <span className="block text-xs text-slate-500">Akun login tetap ada tetapi tidak bisa dipakai sampai diaktifkan lagi dari Manajemen Pengguna. Akun Operator Anda tetap aktif.</span>
            </span>
          </label>
        </div>

        {msg && (
          <div className={'mt-4 ' + (msg.type === 'error' ? 'alert-error' : 'alert-success')} role="alert">{msg.text}</div>
        )}

        <div className="mt-5">
          <label className="field-label">Ketik <strong className="text-red-300">RESET</strong> untuk mengonfirmasi</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="field flex-1" value={teks} placeholder="RESET" disabled={busy}
              onChange={e => setTeks(e.target.value)} />
            <button type="button" onClick={jalankan} disabled={!konfirmasi || busy}
              className="btn-danger shrink-0">
              <i className="bx bx-reset leading-none"></i> {busy ? 'Mereset...' : 'Reset Sekolah Sekarang'}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Data dikosongkan langsung di sekolah Anda. Setelah selesai halaman akan dimuat ulang otomatis.
          </p>
        </div>
      </div>
    </div>
  );
}
