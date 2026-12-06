import React, { useState } from 'react';
import { apiGet } from '../api.js';

const APP_VERSION = '1.0.0';

export default function UpdateApp() {
  const [checking, setChecking] = useState(false);
  const [lastCheck, setLastCheck] = useState('');
  const [result, setResult] = useState(null); // {kind:'available'|'latest'|'error', ...}
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const checkForUpdates = async () => {
    setChecking(true); setResult(null);
    try {
      // CATATAN: endpoint `/api/update/check` TIDAK ada di backend (app.use('/api',404)).
      // Vanilla membaca d.update_available (undefined -> 'sudah terbaru'). Saya jaga perilaku ini.
      let d = {};
      try { d = await apiGet('/api/update/check'); } catch (e) { d = {}; } // apiGet throws on 404 -> treat as {}
      setLastCheck('Terakhir diperiksa: ' + new Date().toLocaleString('id-ID'));
      if (d && d.update_available) {
        setResult({ kind: 'available', latest_version: d.latest_version, description: d.description || 'Update terbaru tersedia.' });
      } else {
        setResult({ kind: 'latest' });
      }
    } catch (e) {
      setResult({ kind: 'error' });
    } finally { setChecking(false); }
  };

  const downloadUpdate = () => showToast('Mengunduh update... fitur ini akan segera tersedia', 'info');

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-1"><i className="bx bxs-download text-blue-600"></i> Update Aplikasi</div>
        <p className="text-sm text-slate-500 mb-3">Periksa dan unduh versi terbaru Planning Rapor.</p>
        <div className="text-center py-4">
          <div className="text-3xl mb-2 text-blue-600"><i className="bx bx-cloud-download"></i></div>
          <div className="text-sm text-slate-600 mb-1">Versi saat ini: <strong>v{APP_VERSION}</strong></div>
          <div className="text-xs text-slate-400 mb-3">{lastCheck}</div>
          <button onClick={checkForUpdates} disabled={checking} className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"><i className="bx bx-refresh"></i> {checking ? 'Memeriksa...' : 'Periksa Update'}</button>
        </div>

        {result?.kind === 'available' && (
          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2"><i className="bx bxs-check-circle text-green-600 text-lg"></i><strong className="text-green-600">Update tersedia: v{result.latest_version}</strong></div>
            <p className="text-sm text-slate-600 mb-2">{result.description}</p>
            <button onClick={downloadUpdate} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm"><i className="bx bx-download"></i> Unduh Update</button>
          </div>
        )}
        {result?.kind === 'latest' && (
          <div className="mt-3 p-3 bg-sky-50 border border-sky-200 rounded-lg text-center"><i className="bx bxs-check-circle text-blue-600 text-xl"></i><div className="text-sm text-slate-600 mt-1">Aplikasi sudah versi terbaru.</div></div>
        )}
        {result?.kind === 'error' && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-center"><i className="bx bxs-error text-red-500 text-xl"></i><div className="text-sm text-red-500 mt-1">Gagal terhubung ke server update. Coba lagi nanti.</div></div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="font-semibold text-slate-800 mb-2"><i className="bx bxs-info-circle text-emerald-600"></i> Informasi Versi</div>
        <table className="w-full text-sm"><tbody>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500 w-36">Nama Aplikasi</td><td className="font-semibold">Planning Rapor 26/27</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Versi</td><td className="font-semibold">v{APP_VERSION}</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Tahun Ajaran</td><td className="font-semibold">2026/2027</td></tr>
          <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-500">Database</td><td className="font-semibold">SQLite (sql.js WebAssembly)</td></tr>
          <tr><td className="py-1.5 text-slate-500">Platform</td><td className="font-semibold">Electron Desktop</td></tr>
        </tbody></table>
      </div>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : toast.type === 'info' ? 'bg-blue-600' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
