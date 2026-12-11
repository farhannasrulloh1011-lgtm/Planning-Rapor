import React, { useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import {
  KELAS_LIST, ASSESS_LABELS, getNilai, getRataAkhir, getGrade, getNilaiAkhirSimulasi, hasRemedial, findGuruForUser
} from '../helpers.js';
import { downloadXlsx, readRows, downloadTemplateNilai, parseNilaiRows } from '../xlsx.js';

const inputCls = 'px-2 py-1 rounded border border-slate-200 text-sm';
const labelCls = 'block text-xs font-medium text-slate-500 mb-1';
const EXCLUDE_IDS = ['m1', 'm8'];
const key = (s, m) => s + '_' + m;
function ensure(nilai, type, k) {
  const base = { ...(nilai || {}), [type]: { ...((nilai || {})[type] || {}) } };
  if (!base[type][k]) base[type][k] = { nilai: [], nilai_asli: [], guruId: '' };
  return base;
}
const parseNums = (v) => (v || '').trim() ? v.trim().split(',').map(x => parseFloat(x.trim())).filter(x => !isNaN(x)) : [];

export default function GuruNilai() {
  const { data, setData, save, username, guruAccess, navigate, user } = useApp();
  const siswa = data?.siswa || [];
  const mapel = data?.mapel || [];
  const guru = data?.guru || [];
  const sekolah = data?.sekolah || {};

  const currentGuru = findGuruForUser(guru, user);
  const guruId = currentGuru ? String(currentGuru.id) : (username || '').replace('guru_', '');
  const isGuruMapel = currentGuru && currentGuru.jenis === 'guru_mapel';

  const guruKelasArr = useMemo(() => {
    if (isGuruMapel) return KELAS_LIST;
    let arr = (guruAccess && guruAccess.kelas) || [];
    if (!arr.length && currentGuru?.kelas) arr = currentGuru.kelas.split(',').map(k => k.trim());
    return arr;
  }, [isGuruMapel, guruAccess, currentGuru]);

  const availableMapel = useMemo(() => {
    if (isGuruMapel) return mapel.filter(m => m.id === currentGuru.mapelId || m.guruId === guruId);
    return mapel.filter(m => !EXCLUDE_IDS.includes(m.id));
  }, [isGuruMapel, mapel, currentGuru]);

  const b0 = sekolah.bobotNilai || { harian: 50, pts: 30, pas: 20 };
  const [kelasFilter, setKelasFilter] = useState(() => guruKelasArr[0] || '');
  const [mapelFilter, setMapelFilter] = useState('');
  const [jenisFilter, setJenisFilter] = useState('harian');
  const [simAktif, setSimAktif] = useState(false);
  const [simBobot, setSimBobot] = useState({ harian: b0.harian, pts: b0.pts, pas: b0.pas });
  const [selected, setSelected] = useState(() => new Set());
  const [dropdown, setDropdown] = useState(false);
  const [edits, setEdits] = useState({}); // key -> raw string (input)
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };
  const getMapel = (id) => mapel.find(m => m.id === id);
  const commit = async (nextNilai) => { const next = { ...data, nilai: nextNilai }; setData(next); return await save(next); };

  const kf = kelasFilter, mf = mapelFilter, jf = jenisFilter;
  const siswaList = siswa.filter(s => s.kelas === kf);
  const mapelSel = getMapel(mf);

  // ---- simpanGuruNilai + remedial ----
  const simpanGuruNilai = async (siswaId, mapelId, jenis, rawStr) => {
    const nums = parseNums(rawStr);
    const k = key(siswaId, mapelId);
    let nilai = ensure(data.nilai, jenis, k);
    let n = { ...nilai[jenis][k] };
    if (n.nilai.length > 0 && !n.nilai_asli) n.nilai_asli = [];
    if (n.nilai.length > 0 && n.nilai_asli.length === 0) {
      const changed = nums.length !== n.nilai.length || nums.some((v, idx) => v !== n.nilai[idx]);
      if (changed) { n.nilai_asli = [...n.nilai]; showToast('Nilai asli disimpan (remedial tercatat)', 'info'); }
    }
    n.nilai = nums;
    nilai[jenis][k] = n;
    if (await commit(nilai)) showToast('Nilai disimpan');
  };

  const currentRaw = (sid) => {
    const k = key(sid, mf);
    const ek = jf + '|' + k;
    if (edits[ek] !== undefined) return edits[ek];
    const n = getNilai(data, jf, sid, mf);
    return n && n.nilai.length ? n.nilai.join(', ') : '';
  };

  const hapusNilaiTerpilih = async () => {
    const ids = [...selected];
    if (!ids.length) { showToast('Pilih siswa terlebih dahulu', 'error'); return; }
    if (!window.confirm('Hapus nilai ' + ids.length + ' siswa terpilih?')) return;
    let nilai = { ...(data.nilai || {}) }; nilai[jf] = { ...(nilai[jf] || {}) };
    ids.forEach(sid => { const k = key(sid, mf); if (nilai[jf][k]) nilai[jf][k] = { ...nilai[jf][k], nilai: [] }; });
    if (await commit(nilai)) { setSelected(new Set()); showToast('Nilai dihapus'); }
  };

  // ---- XLSX ----
  const guruDownloadTemplate = () => {
    const list = siswa.filter(s => s.kelas === kf);
    const nilaiLabel = 'Nilai ' + (ASSESS_LABELS[jf] || jf);
    const rows = list.map((s, i) => [i + 1, s.nama, 'Kelas ' + s.kelas, '']);
    downloadTemplateNilai('template_nilai_' + jf + '.xlsx',
      'Daftar Nilai ' + (ASSESS_LABELS[jf] || jf) + ' — ' + (mapelSel ? mapelSel.nama : ''),
      sekolah, username, ['No', 'Nama Siswa', 'Kelas', nilaiLabel], rows);
    showToast('Template diunduh');
  };
  const guruDownloadNilai = () => {
    const list = siswa.filter(s => s.kelas === kf);
    const rows = [['No', 'Nama', 'Kelas', 'Nilai ' + (ASSESS_LABELS[jf] || jf), 'Rata-rata', 'Grade']];
    list.forEach((s, i) => {
      const rata = getRataAkhir(data, jf, s.id, mf); const n = getNilai(data, jf, s.id, mf);
      const nilaiStr = n && n.nilai.length ? n.nilai.join(', ') : '';
      const grade = getGrade(data, rata, mapelSel ? mapelSel.kkm : 70);
      rows.push([i + 1, s.nama, 'Kelas ' + s.kelas, nilaiStr, rata > 0 ? rata : '', rata > 0 ? grade : '']);
    });
    downloadXlsx(rows, 'Nilai', 'nilai_' + jf + '_kelas' + kf + '.xlsx'); showToast('Nilai diunduh');
  };
  const guruImportNilai = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const rows = await readRows(f);
      // Deteksi baris header (template lama / gaya DAPODIK 4 baris judul) + mapping kolom per nama.
      const dataRows = parseNilaiRows(rows, jf);
      let nilai = { ...(data.nilai || {}) }; nilai[jf] = { ...(nilai[jf] || {}) }; let count = 0;
      dataRows.forEach(c => {
        const nama = c.nama; const nilaiVal = c.nilai;
        if (!nama || !nilaiVal) return;
        const s = siswa.find(x => (x.nama || '').toLowerCase() === nama.toLowerCase() && x.kelas === kf);
        if (s) { const nums = parseNums(nilaiVal); if (nums.length) { const k = key(s.id, mf); nilai[jf][k] = { ...(nilai[jf][k] || { nilai: [], nilai_asli: [], guruId: '' }), nilai: nums }; count++; } }
      });
      if (!dataRows.length) {
        showToast('Tidak ada data nilai (cek baris header / kolom Nama Siswa)', 'error');
        return;
      }
      if (count && !(await commit(nilai))) return;
      showToast(count + ' nilai diimport' + (count < dataRows.length ? ' (' + (dataRows.length - count) + ' baris tak cocok/di-skip)' : ''));
    } catch (err) { showToast('Gagal import', 'error'); }
  };

  // ---- simulasi ----
  const toggleSimulasi = () => setSimAktif(v => !v);
  const resetSimBobot = () => setSimBobot({ harian: b0.harian, pts: b0.pts, pas: b0.pas });

  const toggleSel = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSelected(prev => { const n = new Set(prev); const all = siswaList.every(s => n.has(s.id)); siswaList.forEach(s => { all ? n.delete(s.id) : n.add(s.id); }); return n; });

  const ready = kf && mf;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="font-semibold text-slate-800"><i className="bx bxs-edit text-blue-600"></i> Input Nilai</div>
        <div className="flex gap-2">
          <button onClick={toggleSimulasi} className={'px-3 py-1.5 text-sm rounded-lg border ' + (simAktif ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 hover:bg-slate-50')} title="Simulasi Bobot NA"><i className="bx bx-calculator"></i> Simulasi</button>
          <div className="relative">
            <button onClick={() => setDropdown(o => !o)} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700"><i className="bx bx-menu"></i> Aksi</button>
            {dropdown && (
              <div className="absolute right-0 mt-1 w-56 bg-white rounded-lg shadow-lg border border-slate-200 z-20 text-sm">
                <div onClick={() => { setDropdown(false); guruDownloadTemplate(); }} className="px-3 py-2 hover:bg-slate-50 cursor-pointer"><i className="bx bx-download text-blue-600"></i> Download Template Nilai</div>
                <label className="px-3 py-2 hover:bg-slate-50 cursor-pointer block"><i className="bx bx-import text-green-600"></i> Import Nilai<input type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => { setDropdown(false); guruImportNilai(e); }} /></label>
                <div onClick={() => { setDropdown(false); guruDownloadNilai(); }} className="px-3 py-2 hover:bg-slate-50 cursor-pointer"><i className="bx bx-export text-amber-500"></i> Download Nilai</div>
                <div onClick={() => { setDropdown(false); hapusNilaiTerpilih(); }} className="px-3 py-2 hover:bg-slate-50 cursor-pointer"><i className="bx bx-trash text-red-500"></i> Hapus Nilai (Terpilih)</div>
                <div onClick={() => { setDropdown(false); document.getElementById('guruNilaiTableWrap')?.scrollIntoView({ behavior: 'smooth' }); }} className="px-3 py-2 hover:bg-slate-50 cursor-pointer"><i className="bx bx-pencil text-violet-500"></i> Input Manual</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        <div><label className={labelCls}>Kelas</label><select className={inputCls} value={kf} onChange={e => setKelasFilter(e.target.value)}>{guruKelasArr.map(k => <option key={k} value={k}>Kelas {k}</option>)}</select></div>
        <div><label className={labelCls}>Mapel</label><select className={inputCls} value={mf} onChange={e => setMapelFilter(e.target.value)}><option value="">Pilih Mapel</option>{availableMapel.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></div>
        <div><label className={labelCls}>Jenis</label><select className={inputCls} value={jf} onChange={e => setJenisFilter(e.target.value)}><option value="harian">Harian</option><option value="pts">PTS</option><option value="pas">PAS</option></select></div>
      </div>

      {!isGuruMapel && !guruKelasArr.length && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-700">
          <strong>Daftar peserta didik belum bisa tampil.</strong> Akun Anda belum punya penugasan kelas sebagai wali kelas.
          {currentGuru
            ? ' Minta Operator menetapkan kelas Anda di menu Data Guru.'
            : ' Akun ini juga belum tertaut ke Data Guru — minta Operator menautkannya lewat tombol Akun di Data Guru.'}
        </div>
      )}

      {/* Simulasi bobot */}
      {simAktif && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 mb-3">
          <div className="font-semibold text-sm mb-2"><i className="bx bx-calculator text-blue-600"></i> Simulasi Bobot Nilai Akhir</div>
          <div className="flex flex-wrap gap-3">
            {[['harian', 'PH'], ['pts', 'PTS'], ['pas', 'PAS']].map(([j, lab]) => (
              <div key={j} className="flex-1 min-w-[120px]"><label className="text-xs text-slate-500">{lab} <span className="font-semibold">{simBobot[j]}</span>%</label>
                <input type="range" min="0" max="100" value={simBobot[j]} onChange={e => setSimBobot({ ...simBobot, [j]: parseInt(e.target.value) || 0 })} className="w-full" /></div>
            ))}
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
            <span>Total bobot: <strong>{simBobot.harian + simBobot.pts + simBobot.pas}</strong>%</span>
            <button onClick={resetSimBobot} className="px-2 py-1 rounded border border-slate-200 bg-white">Reset</button>
          </div>
        </div>
      )}

      <div id="guruNilaiTableWrap">
        {!ready ? (
          <div className="text-center py-8 text-slate-400"><i className="bx bxs-select-multiple text-2xl"></i><div className="mt-1">Pilih kelas, mapel, dan jenis nilai untuk mulai input.</div></div>
        ) : siswaList.length === 0 ? (
          <div className="text-center py-8 text-slate-400"><i className="bx bxs-group text-2xl"></i><div className="mt-1">Tidak ada siswa di kelas ini.</div></div>
        ) : (
          <div>
            <p className="text-sm text-slate-500 mb-2">Kelas {kf} — {mapelSel ? mapelSel.nama : ''} — {jf.charAt(0).toUpperCase() + jf.slice(1)}</p>
            <div className="max-h-[400px] overflow-auto"><table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="w-8 py-1"><input type="checkbox" checked={siswaList.every(s => selected.has(s.id))} onChange={toggleAll} /></th>
                <th className="w-8 py-1">No</th><th className="py-1">Nama</th><th className="py-1">Nilai</th><th className="py-1 text-center">Rata-rata</th>
                {simAktif && <th className="py-1 w-16 text-center">Sim. NA</th>}
                <th className="py-1 w-10 text-center">Rem</th><th className="py-1 w-16 text-center">Aksi</th>
              </tr></thead>
              <tbody>
                {siswaList.map((s, i) => {
                  const k = key(s.id, mf); const rata = getRataAkhir(data, jf, s.id, mf); const rem = hasRemedial(data, jf, s.id, mf);
                  const simNa = simAktif ? getNilaiAkhirSimulasi(data, s.id, mf, simBobot) : 0;
                  const ek = jf + '|' + k;
                  return (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td><input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleSel(s.id)} /></td>
                      <td className="py-1 text-center">{i + 1}</td>
                      <td className="py-1">{s.nama}</td>
                      <td><input className={inputCls + ' w-44'} value={currentRaw(s.id)} placeholder="70,80,90" onChange={e => setEdits({ ...edits, [ek]: e.target.value })} /></td>
                      <td className="py-1 text-center font-bold">{rata > 0 ? rata : '-'}</td>
                      {simAktif && <td className="py-1 text-center font-semibold" style={{ color: simNa > 0 ? '#2563eb' : '#94a3b8' }}>{simNa > 0 ? simNa : '-'}</td>}
                      <td className="py-1 text-center">{rem ? <span className="px-1.5 py-0.5 rounded text-xs bg-amber-100 text-amber-800" title="Pernah diremedial">R</span> : <span className="text-slate-200">-</span>}</td>
                      <td className="py-1 text-center"><button onClick={() => simpanGuruNilai(s.id, mf, jf, currentRaw(s.id))} className="px-2 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700">Simpan</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
        )}
      </div>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white ' + (toast.type === 'error' ? 'bg-red-500' : toast.type === 'info' ? 'bg-blue-600' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
