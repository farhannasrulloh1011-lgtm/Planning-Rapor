import React, { useEffect, useState } from 'react';
import { listGuru, guruLoginByKey } from '../auth.js';

/**
 * Halaman magic-link guru — pengganti views/guru_masuk.ejs.
 * Dibuka dari URL /guru-masuk/:key (divalidasi server sebelum HTML dikirim).
 * Tugas halaman ini hanya: tampilkan daftar guru, lalu masuk saat dipilih.
 */
export default function GuruMasuk({ pageKey }) {
  const [gurus, setGurus] = useState(null); // null = masih memuat
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await listGuru();
        if (alive) setGurus(Array.isArray(list) ? list : []);
      } catch (e) {
        if (alive) { setGurus([]); setErr(e.message || 'Gagal memuat daftar guru'); }
      }
    })();
    return () => { alive = false; };
  }, []);

  const pick = async (g) => {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      await guruLoginByKey(pageKey, g.id);
      window.location.href = '/react/';
    } catch (e) {
      setErr(e.message || 'Gagal masuk');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-emerald-200">PR</div>
          <h1 className="text-xl font-bold text-slate-800">Masuk sebagai <span className="text-emerald-600">Guru</span></h1>
          <p className="text-sm text-slate-500">Pilih akun Anda untuk melanjutkan</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-5">
          {err && (
            <div className="mb-4 px-3 py-2 rounded-lg text-sm bg-red-50 text-red-700">{err}</div>
          )}

          {gurus === null ? (
            <div className="py-6 text-center text-sm text-slate-400">Memuat daftar guru...</div>
          ) : gurus.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Belum ada akun guru. Minta operator membuat akun & link baru.
            </div>
          ) : (
            <div className="space-y-2">
              {gurus.map(g => (
                <button key={g.id} onClick={() => pick(g)} disabled={busy}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border border-slate-200 text-left hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-60 transition">
                  <span className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center text-sm font-semibold flex-shrink-0">
                    {(g.nama || '?').charAt(0).toUpperCase()}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-slate-700 truncate">{g.nama}</span>
                    <span className="block text-xs text-slate-400">Guru</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="text-center text-xs text-slate-400 mt-4">
            {busy ? 'Memproses...' : 'Link hanya berlaku 24 jam sekali pakai.'}
          </div>
        </div>
      </div>
    </div>
  );
}
