import React, { useEffect, useState, useCallback } from 'react';
import { apiGet } from '../api.js';

const progressColor = (v) => v >= 90 ? '#16a34a' : v >= 1 ? '#f59e0b' : '#dc2626';

function Bar({ label, val }) {
  return (
    <div className="flex items-center gap-2 text-xs flex-1">
      <span className="w-9 text-slate-500">{label}</span>
      <div className="flex-1 h-2 rounded bg-slate-200 overflow-hidden"><div className="h-full rounded" style={{ width: val + '%', background: progressColor(val) }}></div></div>
      <span className="w-10 text-right text-slate-500">{val}%</span>
    </div>
  );
}

export default function Monitoring() {
  const [d, setD] = useState(null);
  const [error, setError] = useState(false);

  const [ews, setEws] = useState(undefined); // undefined=belum dimuat
  const [ewsError, setEwsError] = useState(false);
  const [ewsLoading, setEwsLoading] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try { setD(await apiGet('/api/monitoring/progress')); }
    catch (e) { setError(true); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const refreshEWS = async () => {
    setEwsLoading(true); setEwsError(false);
    try { setEws(await apiGet('/api/monitoring/warning-system')); }
    catch (e) { setEwsError(true); }
    finally { setEwsLoading(false); }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-slate-800">Dashboard Monitoring Kinerja Guru</div>
          <button onClick={refresh} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">&#8635; Refresh</button>
        </div>

        <div className="flex gap-3 flex-wrap mb-4">
          <div className="flex-1 min-w-[120px] rounded-xl border border-slate-100 bg-blue-50 p-3"><div className="text-2xl font-bold text-blue-600">{d?.totalSiswa || 0}</div><div className="text-xs text-slate-500">Total Siswa</div></div>
          <div className="flex-1 min-w-[120px] rounded-xl border border-slate-100 bg-amber-50 p-3"><div className="text-2xl font-bold text-amber-600">{d?.totalMapel || 0}</div><div className="text-xs text-slate-500">Total Mapel</div></div>
          <div className="flex-1 min-w-[120px] rounded-xl border border-slate-100 bg-emerald-50 p-3"><div className="text-2xl font-bold text-emerald-600">{(d?.guruProgress && d.guruProgress.length) || 0}</div><div className="text-xs text-slate-500">Total Guru</div></div>
        </div>

        {d === null && !error && <div className="text-center py-5 text-slate-400">Memuat...</div>}
        {error && <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9888;</div><div>Gagal memuat data. Coba refresh.</div></div>}
        {d && (!d.guruProgress || d.guruProgress.length === 0) && <div className="text-center py-8 text-slate-400"><div className="text-2xl mb-2">&#9997;</div><div>Belum ada data guru. Tambahkan guru terlebih dahulu.</div></div>}
        {d && d.guruProgress && d.guruProgress.length > 0 && (
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
            {d.guruProgress.map((g, i) => (
              <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="font-medium text-sm mb-2"><strong>{g.nama}</strong></div>
                <div className="space-y-1"><Bar label="PH" val={g.progressPH} /><Bar label="PTS" val={g.progressPTS} /><Bar label="PAS" val={g.progressPAS} /></div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Early Warning System */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-slate-800"><i className="bx bxs-error text-red-500"></i> Early Warning System (Siswa Kritis)</div>
          <button onClick={refreshEWS} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"><i className="bx bx-refresh"></i> Muat</button>
        </div>

        {ews === undefined && !ewsError && (
          <div className="text-center py-8 text-slate-400"><i className="bx bxs-error-alt text-3xl opacity-30"></i><div className="mt-2">Klik "Muat" untuk memeriksa siswa kritis.</div></div>
        )}
        {ewsLoading && <div className="text-center py-5 text-slate-400">Memeriksa data siswa...</div>}
        {ewsError && <div className="text-red-500 text-sm p-3">Gagal memuat data EWS. Coba lagi.</div>}

        {!ewsLoading && ews && (!ews.critical || ews.critical.length === 0) && (
          <div className="text-center py-5 text-slate-400"><i className="bx bxs-check-shield text-green-500 text-2xl"></i><div className="mt-2">Tidak ditemukan siswa kritis. Semua nilai dalam batas wajar.</div></div>
        )}

        {!ewsLoading && ews && ews.critical && ews.critical.length > 0 && (
          <div>
            <div className="text-red-500 text-sm font-semibold mb-2"><i className="bx bxs-error-alt"></i> Terdapat {ews.total} siswa dengan masalah nilai</div>
            {ews.critical.map((c, i) => (
              <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3 mb-2">
                <div className="flex justify-between items-center flex-wrap gap-1 mb-1">
                  <span><strong>{c.siswaNama}</strong> <span className="text-slate-500 text-sm">— Kelas {c.kelas}</span></span>
                  <span className="text-xs text-slate-500">{c.mapelNama} ({c.guruNama})</span>
                </div>
                <div className="flex gap-2 mb-1">
                  <span className={'px-2 py-0.5 rounded text-xs ' + (c.na < c.kkm ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800')}>NA: {c.na}</span>
                  <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">KKM: {c.kkm}</span>
                </div>
                <div>
                  {(c.reasons || []).map((r, j) => {
                    const isDrop = (r || '').includes('turun drastis');
                    return <span key={j} className={'inline-block text-xs px-2 py-0.5 rounded m-0.5 ' + (isDrop ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800')}>{r}</span>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
