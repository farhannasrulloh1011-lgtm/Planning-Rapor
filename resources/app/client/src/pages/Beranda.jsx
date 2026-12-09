import React, { useEffect, useState, useCallback } from 'react';
import { useApp } from '../App.jsx';
import { apiGet } from '../api.js';
import { KELAS_LIST, ASSESS_TYPES, findGuruForUser } from '../helpers.js';
import ProfilSekolahModal from '../components/ProfilSekolahModal.jsx';

const progressColor = (v, threshold = 75) => v >= threshold ? '#10b981' : v >= 1 ? '#f59e0b' : '#ef4444';

function Monitoring({ data }) {
  if (!data) return <div className="text-center py-4 text-slate-400">Memuat progress guru...</div>;
  if (!data.guruProgress || !data.guruProgress.length) {
    return <div className="text-center py-8 text-slate-400"><i className="bx bxs-chalkboard"></i> Belum ada data guru. Tambahkan guru terlebih dahulu.</div>;
  }
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
      {data.guruProgress.map((g, i) => (
        <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="font-medium text-sm mb-2"><i className="bx bxs-user text-blue-600"></i> {g.nama}</div>
          {[['PH', g.progressPH], ['PTS', g.progressPTS], ['PAS', g.progressPAS]].map(([label, val]) => (
            <div key={label} className="flex items-center gap-2 text-xs mb-1">
              <span className="w-8 text-slate-500">{label}</span>
              <div className="flex-1 h-2 rounded bg-slate-200 overflow-hidden">
                <div className="h-full rounded" style={{ width: val + '%', background: progressColor(val) }}></div>
              </div>
              <span className="w-10 text-right text-slate-500">{val}%</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Sanitizer() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null); // null = belum dipindai
  const [error, setError] = useState(false);

  const pindai = async () => {
    setScanning(true); setError(false); setResult(null);
    try { setResult(await apiGet('/api/monitoring/sanitization')); }
    catch (e) { setError(true); }
    finally { setScanning(false); }
  };

  return (
    <div className="app-card p-5">
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold text-slate-800"><i className="bx bxs-shield text-amber-500"></i> Data Sanitizer</div>
        <button onClick={pindai} disabled={scanning} className="btn-secondary btn-sm border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100">
          <i className="bx bx-search-alt"></i> {scanning ? 'Memindai...' : 'Pindai Data'}
        </button>
      </div>
      <p className="text-sm text-slate-500 mb-2">Memindai nilai tidak valid (&gt;100 / &lt;0) dan cell kosong sebelum ekspor.</p>
      {error && <div className="text-red-500 text-sm mt-2">Gagal memindai data. Coba lagi.</div>}
      {result && (!result.alerts || result.alerts.length === 0) && (
        <div className="text-center py-5 text-slate-400"><i className="bx bxs-check-circle text-green-500"></i> Tidak ditemukan masalah. Semua data valid.</div>
      )}
      {result && result.alerts && result.alerts.length > 0 && (
        <div className="mt-3">
          <div className="text-red-500 text-sm font-semibold mb-2"><i className="bx bxs-error-alt"></i> Ditemukan {result.total} peringatan</div>
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="w-8 py-1">No</th><th className="py-1">Guru</th><th className="py-1">Kelas</th><th className="py-1">Mapel</th><th className="py-1">Siswa</th><th className="py-1">Jenis</th><th className="py-1">Masalah</th>
              </tr></thead>
              <tbody>
                {result.alerts.map((a, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="text-center py-1">{i + 1}</td><td className="py-1">{a.guruNama}</td><td className="py-1">{a.kelas}</td>
                    <td className="py-1">{a.mapelNama}</td><td className="py-1">{a.siswaNama}</td><td className="py-1">{a.jenis}</td>
                    <td className="py-1 font-semibold" style={{ color: (a.type || '').includes('tidak valid') ? '#ef4444' : '#f59e0b' }}>{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Beranda() {
  const { data, role, username, displayName, guruAccess, schoolName, user } = useApp();
  const [monitoring, setMonitoring] = useState(null);
  const [editProfil, setEditProfil] = useState(false);

  const isKepsekOps = role === 'kepsek' || role === 'operator';
  const isOps = role === 'operator';
  const isGuru = role === 'guru';

  const s = data?.sekolah || {};
  const siswa = data?.siswa || [];
  const guru = data?.guru || [];
  const mapel = data?.mapel || [];

  const refreshMonitoring = useCallback(async () => {
    try { setMonitoring(await apiGet('/api/monitoring/progress')); } catch (e) { setMonitoring({ guruProgress: [] }); }
  }, []);

  useEffect(() => { if (isKepsekOps) refreshMonitoring(); }, [isKepsekOps, refreshMonitoring]);

  // ---- Turunan sesuai logic vanilla renderBeranda ----
  const currentGuru = findGuruForUser(guru, user);
  const getMapel = (id) => mapel.find(m => m.id === id);

  let filteredSiswa = siswa;
  let filteredKelas = [];
  if (isGuru) {
    if (currentGuru && currentGuru.jenis === 'guru_mapel') {
      filteredKelas = KELAS_LIST;
    } else {
      let guruKelas = (guruAccess && guruAccess.kelas) || [];
      if (!guruKelas.length && currentGuru && currentGuru.kelas) {
        guruKelas = currentGuru.kelas.split(',').map(k => k.trim());
      }
      filteredKelas = guruKelas;
      if (guruKelas.length) filteredSiswa = siswa.filter(st => guruKelas.includes(st.kelas));
    }
  }

  const perKelas = {};
  filteredSiswa.forEach(st => { perKelas[st.kelas] = (perKelas[st.kelas] || 0) + 1; });
  const kelasStats = (isGuru ? filteredKelas : KELAS_LIST).map(k => ({ kelas: k, count: perKelas[k] || 0 }));
  const maxC = Math.max(...kelasStats.map(k => k.count), 1);

  let totalNilai = 0;
  ASSESS_TYPES.forEach(t => { totalNilai += Object.keys((data?.nilai || {})[t] || {}).length; });

  let jabat;
  if (isGuru) {
    if (currentGuru && currentGuru.jenis === 'guru_mapel') {
      const m = getMapel(currentGuru.mapelId);
      jabat = 'Guru Mapel — ' + (m ? m.nama : '-');
    } else {
      const gk = (guruAccess && guruAccess.kelas) || [];
      jabat = gk.length ? 'Guru Kelas ' + gk.join(', ') : 'Guru';
    }
  } else jabat = role === 'kepsek' ? 'Kepala Sekolah' : 'Operator';

  const userNama = (s.operatorNama && s.operatorNama !== username) ? s.operatorNama : (displayName || username);
  const foto = s.operatorFoto;
  const tingkatKelas = KELAS_LIST.filter(k => perKelas[k]).length;

  const stats = [
    { n: filteredSiswa.length, label: 'Siswa', c: 'border-blue-100 bg-blue-50 text-blue-700' },
    { n: guru.length, label: 'Guru', c: 'border-amber-100 bg-amber-50 text-amber-700' },
    { n: mapel.length, label: 'Mapel', c: 'border-emerald-100 bg-emerald-50 text-emerald-700' },
    { n: totalNilai, label: 'Entri Nilai', c: 'border-violet-100 bg-violet-50 text-violet-700' },
    { n: tingkatKelas, label: 'Tingkat Kelas', c: 'border-pink-100 bg-pink-50 text-pink-700' }
  ];

  return (
    <div className="space-y-5">
      {/* Profil */}
      <div className="app-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-600 to-brand-500 text-xl font-extrabold text-white ring-4 ring-brand-50">
          {foto ? <img src={foto} alt="Foto" className="w-full h-full object-cover" /> : (username || 'O').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-extrabold leading-tight text-slate-900">{s.nama || schoolName}</h3>
          {s.npsn && <p className="text-xs text-slate-400">NPSN: {s.npsn}</p>}
          <p className="text-sm mt-1"><strong>{userNama}</strong> — {jabat}</p>
          {s.alamat && <p className="text-xs text-slate-400 mt-0.5">{s.alamat}{s.kecamatan ? ' — Kec. ' + s.kecamatan : ''}</p>}
        </div>
        {/* Hanya operator/kepsek: tombol ini membuka field profil SEKOLAH
            (nama, alamat, nama operator, jabatan) yang BERSAMA untuk semua
            user — dulu guru ikut bisa mengubahnya sehingga nama operator di
            kartu profil ikut berganti. */}
        {isKepsekOps && (
          <button onClick={() => setEditProfil(true)}
            className="btn-secondary btn-sm shrink-0">
            <i className="bx bx-edit leading-none"></i> Edit Profil
          </button>
        )}
      </div>

      <ProfilSekolahModal open={editProfil} onClose={() => setEditProfil(false)} />

      {/* Stat */}
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
        {stats.map((st, i) => (
          <div key={i} className="app-card p-4 transition duration-150 hover:-translate-y-0.5 hover:shadow-md">
            <div className={'mb-2 inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ' + st.c}>{st.label}</div>
            <div className="text-[28px] font-extrabold leading-none text-slate-900">{st.n}</div>
          </div>
        ))}
      </div>

      {/* Distribusi */}
      <div className="app-card overflow-hidden p-5">
        <div className="font-semibold text-slate-800 mb-4"><i className="bx bxs-bar-chart-alt-2 text-blue-600"></i> Distribusi Siswa per Kelas</div>
        <div className="flex h-40 items-end gap-2 sm:gap-3">
          {kelasStats.map((k, i) => {
            const h = k.count > 0 ? Math.max(20, k.count / maxC * 120) : 4;
            return (
              <div key={k.kelas} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-xs text-slate-500">{k.count}</div>
                <div className="w-full max-w-10 rounded-t-xl transition-all duration-300" style={{ height: h + 'px', background: k.count > 0 ? 'linear-gradient(180deg,#3b82f6,#2563eb)' : '#e2e8f0' }}></div>
                <div className="text-xs text-slate-500">Kelas {k.kelas}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monitoring */}
      {isKepsekOps && (
        <div className="app-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="font-semibold text-slate-800"><i className="bx bxs-line-chart text-blue-600"></i> Monitoring Progress Guru</div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> PH</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> PTS</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500"></span> PAS</span>
              <button onClick={refreshMonitoring} aria-label="Muat ulang monitoring" title="Muat ulang" className="icon-btn h-8 w-8"><i className="bx bx-refresh leading-none"></i></button>
            </div>
          </div>
          <Monitoring data={monitoring} />
        </div>
      )}

      {isOps && <Sanitizer />}
    </div>
  );
}
