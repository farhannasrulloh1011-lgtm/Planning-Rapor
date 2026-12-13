import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../App.jsx';
import { KELAS_LIST, findGuruForUser } from '../helpers.js';
import {
  barisRapor, kehadiranSiswa, catatanWaliSiswa,
  simpanKelengkapan, rataRapor, simpanDeskripsiMapel,
  semesterDalamScope, semesterLabel, SEMESTER_DIDUKUNG
} from '../lib/rapor.js';
import Modal from '../components/Modal.jsx';

/**
 * RAPOR SISWA — adaptasi fitur e-Rapor ke PLAR.
 *
 * Satu halaman untuk dua pekerjaan:
 *  1. Kelengkapan rapor (layar): semester aktif, kehadiran (sakit/izin/alpa),
 *     dan catatan wali kelas — disimpan di sekolah.kehadiran/catatanWali.
 *     Boleh diisi operator/kepsek dan wali kelas.
 *  2. Lembar rapor (kertas): kop sekolah, identitas, tabel nilai akhir per
 *     mapel dengan KKM/predikat/status, deskripsi otomatis, kehadiran,
 *     ekstrakurikuler, catatan wali, dan tanda tangan — siap cetak (PDF).
 *
 * Nilai yang ditampilkan adalah nilai akhir berbobot (PH/PTS/PAS) yang sama
 * dengan halaman Rekap. Mapel per kelas mengikuti Peta Mapel bila ada.
 */
export default function Rapor() {
  const { data, setData, save, role, user } = useApp();
  const sekolah = data?.sekolah || {};
  const siswa = data?.siswa || [];
  const guru = data?.guru || [];
  const ekstrakurikuler = data?.ekstrakurikuler || [];

  const isKepsekOps = role === 'operator' || role === 'kepsek';
  const currentGuru = findGuruForUser(guru, user);
  const canEdit = isKepsekOps || (currentGuru && currentGuru.jenis === 'wali_kelas');

  const kelasOptions = useMemo(() => {
    const ada = [...new Set(siswa.map(s => String(s.kelas || '').trim()).filter(Boolean))]
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    return ada.length ? ada : KELAS_LIST;
  }, [siswa]);

  const [kelasSel, setKelasSel] = useState('');
  const [siswaSel, setSiswaSel] = useState('');
  const [semesterSel, setSemesterSel] = useState(semesterDalamScope(data?.semester || sekolah.semester));
  const [hadir, setHadir] = useState({ sakit: 0, izin: 0, alpa: 0 });
  const [catatan, setCatatan] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  // Edit deskripsi per mapel (padanan e-Rapor "Lihat dan Edit Deskripsi").
  const [editDesk, setEditDesk] = useState(null);
  const [deskText, setDeskText] = useState('');
  const [deskBusy, setDeskBusy] = useState(false);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 2500); };

  const kelas = kelasSel && kelasOptions.includes(kelasSel) ? kelasSel : (kelasOptions[0] || '1');
  const studentsInKelas = useMemo(
    () => siswa.filter(s => String(s.kelas) === String(kelas)),
    [siswa, kelas]
  );
  const selected = studentsInKelas.find(s => s.id === siswaSel) || studentsInKelas[0] || null;

  const rows = useMemo(
    () => (selected ? barisRapor(data, selected, kelas, KELAS_LIST) : []),
    [data, selected, kelas]
  );
  const rata = rataRapor(rows);

  const waliKelas = guru.find(g => {
    const ks = Array.isArray(g.kelas) ? g.kelas.map(String) : String(g.kelas || '').split(',').map(x => x.trim());
    return (g.jenis === 'wali_kelas' || g.waliKelas === true) && ks.includes(String(kelas));
  }) || null;

  // Sinkronkan isian kelengkapan setiap kali siswa terpilih berubah.
  useEffect(() => {
    if (!selected) return;
    setHadir(kehadiranSiswa(data, selected.id));
    setCatatan(catatanWaliSiswa(data, selected.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected && selected.id]);

  const simpan = async () => {
    if (!selected || busy) return;
    setBusy(true);
    let next = simpanKelengkapan(data, selected.id, { kehadiran: hadir, catatan });
    if (isKepsekOps) {
      next = { ...next, semester: semesterSel, sekolah: { ...next.sekolah, semester: semesterSel } };
    }
    setData(next);
    if (await save(next)) showToast('Kelengkapan rapor disimpan');
    setBusy(false);
  };

  const openEditDesk = (row) => { setEditDesk(row); setDeskText(row.deskripsiTersimpan || ''); };
  const simpanDesk = async () => {
    if (!editDesk || !selected || deskBusy) return;
    setDeskBusy(true);
    const next = simpanDeskripsiMapel(data, selected.id, editDesk.mapel.id, deskText);
    setData(next);
    if (await save(next)) {
      setEditDesk(null);
      showToast(deskText.trim() ? 'Deskripsi disimpan' : 'Deskripsi kembali otomatis');
    }
    setDeskBusy(false);
  };

  if (!siswa.length) {
    return (
      <div className="app-card p-6 text-center">
        <div className="mb-2 text-3xl text-brand-300"><i className="bx bxs-file-doc"></i></div>
        <div className="font-bold text-white">Belum ada data siswa</div>
        <p className="mt-1 text-sm text-slate-400">Tambahkan siswa dulu lewat menu Data Siswa, lalu rapornya bisa dibuat di sini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ---------- Panel pengisian (layar saja) ---------- */}
      <div className="app-card p-5 print:hidden">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white"><i className="bx bxs-file-doc text-brand-300"></i> Rapor Siswa</h2>
            <p className="mt-0.5 text-sm text-slate-400">
              Lengkapi kehadiran &amp; catatan wali, lalu cetak lembar rapor di bawah.
              Semester di sini adalah label periode aktif pada lembar rapor; nilai belum dipisah per semester.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={simpan} disabled={busy || !canEdit} className="btn-primary btn-sm">
              <i className="bx bx-save leading-none"></i> {busy ? 'Menyimpan...' : 'Simpan Kelengkapan'}
            </button>
            <button type="button" onClick={() => window.print()} className="btn-secondary btn-sm">
              <i className="bx bx-printer leading-none"></i> Cetak Rapor
            </button>
          </div>
        </div>

        {!canEdit && (
          <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Kelengkapan rapor hanya dapat diubah oleh Operator, Kepala Sekolah, atau Wali Kelas.
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="field-label">Semester (label rapor)</label>
            <select className="field" value={semesterSel} disabled={!isKepsekOps || SEMESTER_DIDUKUNG.length <= 1}
              onChange={e => setSemesterSel(semesterDalamScope(e.target.value))}>
              {SEMESTER_DIDUKUNG.map(s => <option key={s} value={s}>{semesterLabel(s)}</option>)}
            </select>
            <p className="mt-1 text-[11px] leading-tight text-slate-400">Sementara dibatasi Semester 1 (Ganjil); pemisahan nilai Ganjil/Genap menyusul.</p>
          </div>
          <div>
            <label className="field-label">Kelas</label>
            <select className="field" value={kelas} onChange={e => { setKelasSel(e.target.value); setSiswaSel(''); }}>
              {kelasOptions.map(k => <option key={k} value={k}>Kelas {k}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Siswa</label>
            <select className="field" value={selected ? selected.id : ''} onChange={e => setSiswaSel(e.target.value)}>
              {studentsInKelas.map(s => <option key={s.id} value={s.id}>{s.nama}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {['sakit', 'izin', 'alpa'].map((fieldName) => (
            <div key={fieldName}>
              <label className="field-label">Tidak Hadir: {fieldName.charAt(0).toUpperCase() + fieldName.slice(1)} (hari)</label>
              <input type="number" min="0" className="field" disabled={!canEdit}
                value={hadir[fieldName]}
                onChange={e => setHadir(h => ({ ...h, [fieldName]: e.target.value }))} />
            </div>
          ))}
        </div>

        <div className="mt-3">
          <label className="field-label">Catatan Wali Kelas</label>
          <textarea className="field" rows={3} disabled={!canEdit} value={catatan}
            onChange={e => setCatatan(e.target.value)}
            placeholder="Contoh: Ananda menunjukkan perkembangan yang baik dalam membaca dan berhitung." />
        </div>
      </div>

      {/* ---------- Lembar rapor (kertas) ---------- */}
      {selected && (
        <div className="rapor-paper mx-auto w-full max-w-[840px] bg-white p-6 text-slate-800 shadow-pop sm:p-10 print:p-0 print:shadow-none">
          {/* Kop sekolah */}
          <div className="text-center">
            <div className="text-lg font-extrabold uppercase tracking-wide text-slate-900 sm:text-xl">
              {sekolah.nama || 'SD NEGERI'}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              {[sekolah.alamat, sekolah.kecamatan ? 'Kecamatan ' + sekolah.kecamatan : ''].filter(Boolean).join(' — ') || 'Sekolah Dasar'}
              {sekolah.npsn ? ` · NPSN ${sekolah.npsn}` : ''}
            </div>
            <div className="mt-3 border-b-4 border-double border-slate-800" />
          </div>

          <h3 className="mt-5 text-center text-base font-extrabold uppercase tracking-wide text-slate-900">
            Laporan Hasil Belajar Siswa
          </h3>
          <p className="mt-1 text-center text-sm text-slate-600">
            {semesterLabel(semesterSel)} · Tahun Pelajaran {data?.tahun || '26/27'}
          </p>

          {/* Identitas */}
          <div className="mt-5 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            <div className="flex gap-2"><span className="w-24 shrink-0 text-slate-500">Nama</span><span className="font-semibold text-slate-900">: {selected.nama}</span></div>
            <div className="flex gap-2"><span className="w-24 shrink-0 text-slate-500">NIS / NISN</span><span>: {[selected.nis, selected.nisn].filter(Boolean).join(' / ') || '-'}</span></div>
            <div className="flex gap-2"><span className="w-24 shrink-0 text-slate-500">Kelas</span><span>: {selected.kelas}</span></div>
            <div className="flex gap-2"><span className="w-24 shrink-0 text-slate-500">Wali Kelas</span><span>: {waliKelas ? waliKelas.nama : '-'}</span></div>
          </div>

          {/* Nilai */}
          <div className="mt-5 overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-700">
                  <th className="border border-slate-300 px-2 py-1.5 text-center">No</th>
                  <th className="border border-slate-300 px-2 py-1.5">Mata Pelajaran</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">Nilai</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">KKM</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">Predikat</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">Status</th>
                  <th className="border border-slate-300 px-2 py-1.5">Deskripsi Capaian</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.mapel.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{i + 1}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-medium">{r.mapel.nama}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{r.nilaiAkhir > 0 ? r.nilaiAkhir : '-'}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{r.mapel.kkm ?? 70}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{r.predikat}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{r.status}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-xs leading-relaxed text-slate-700">
                      <div className="flex items-start gap-1">
                        <span className="flex-1">{r.deskripsi}</span>
                        {canEdit && (
                          <button type="button" onClick={() => openEditDesk(r)} title="Edit deskripsi"
                            className="print:hidden shrink-0 text-slate-400 transition hover:text-blue-600">
                            <i className="bx bx-edit-alt text-sm leading-none"></i>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold">
                  <td className="border border-slate-300 px-2 py-1.5 text-right" colSpan={2}>Rata-rata</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{rata || '-'}</td>
                  <td className="border border-slate-300 px-2 py-1.5" colSpan={4} />
                </tr>
              </tbody>
            </table>
          </div>

          {/* Kehadiran + ekstrakurikuler */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-sm font-bold text-slate-900">Kehadiran</div>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg border border-slate-300 px-2 py-2"><div className="text-lg font-extrabold">{hadir.sakit || 0}</div><div className="text-xs text-slate-500">Sakit</div></div>
                <div className="rounded-lg border border-slate-300 px-2 py-2"><div className="text-lg font-extrabold">{hadir.izin || 0}</div><div className="text-xs text-slate-500">Izin</div></div>
                <div className="rounded-lg border border-slate-300 px-2 py-2"><div className="text-lg font-extrabold">{hadir.alpa || 0}</div><div className="text-xs text-slate-500">Tanpa Keterangan</div></div>
              </div>
            </div>
            <div>
              <div className="mb-1 text-sm font-bold text-slate-900">Ekstrakurikuler</div>
              {ekstrakurikuler.length ? (
                <ul className="space-y-1 text-sm">
                  {ekstrakurikuler.map((e, i) => (
                    <li key={i} className="flex justify-between gap-3 border-b border-slate-200 pb-1">
                      <span>{e.nama}</span><span className="font-medium">{e.nilai || '-'}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">Belum ada data ekstrakurikuler.</p>}
            </div>
          </div>

          {/* Catatan wali */}
          <div className="mt-5">
            <div className="mb-1 text-sm font-bold text-slate-900">Catatan Wali Kelas</div>
            <p className="min-h-[3.5rem] rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-700">
              {catatan.trim() || '—'}
            </p>
          </div>

          {/* Tanda tangan */}
          <div className="mt-8 grid grid-cols-2 gap-6 text-center text-sm">
            <div>
              <p>Mengetahui,</p>
              <p className="font-medium">Kepala Sekolah</p>
              <div className="h-16" />
              <p className="font-bold underline underline-offset-4">{sekolah.kepalaSekolah || '…………………'}</p>
              {sekolah.nip && <p className="mt-0.5 text-xs text-slate-500">NIP. {sekolah.nip}</p>}
            </div>
            <div>
              <p>Wali Kelas {kelas}</p>
              <div className="h-16" />
              <p className="font-bold underline underline-offset-4">{waliKelas ? waliKelas.nama : '…………………'}</p>
              {waliKelas && waliKelas.nip && <p className="mt-0.5 text-xs text-slate-500">NIP. {waliKelas.nip}</p>}
            </div>
          </div>
        </div>
      )}

      <Modal open={!!editDesk} title={'Edit Deskripsi' + (editDesk ? ' · ' + editDesk.mapel.nama : '')}
        onClose={() => { if (!deskBusy) setEditDesk(null); }}
        footer={<>
          <button onClick={() => setDeskText('')} disabled={deskBusy} className="btn-secondary btn-sm">
            Kosongkan (otomatis)
          </button>
          <button onClick={simpanDesk} disabled={deskBusy} className="btn-primary btn-sm">
            {deskBusy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </>}>
        {editDesk && (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              <strong className="text-slate-600">Draf otomatis:</strong> {editDesk.deskripsiOtomatis}
            </div>
            <div>
              <label className="field-label">Deskripsi capaian (kosongkan untuk memakai draf otomatis)</label>
              <textarea className="field" rows={5} value={deskText} onChange={e => setDeskText(e.target.value)}
                placeholder={editDesk.deskripsiOtomatis} />
            </div>
          </div>
        )}
      </Modal>

      {toast && <div className={'fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow text-sm text-white print:hidden ' + (toast.type === 'error' ? 'bg-red-500' : 'bg-green-600')}>{toast.msg}</div>}
    </div>
  );
}
