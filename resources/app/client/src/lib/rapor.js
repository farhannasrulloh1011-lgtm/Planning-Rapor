// Logika murni halaman Rapor Siswa (fitur adaptasi e-Rapor).
//
// Data kelengkapan disimpan di dalam objek `sekolah` (pola yang sama dengan
// field `kecamatan`/`petaMapel`):
//   sekolah.kehadiran    = { [siswaId]: { sakit, izin, alpa } }
//   sekolah.catatanWali  = { [siswaId]: "catatan wali kelas" }
// Semester aktif disimpan sebagai field aplikasi `semester` ('Ganjil' |
// 'Genap') dan dicerminkan ke sekolah.semester untuk label cetakan.
// Fungsi di sini murni (tanpa React/Supabase) supaya bisa diuji langsung.
import { buildPetaMapel } from './peta.js';
import { getNilaiAkhir, getGrade } from '../helpers.js';

export const SEMESTER_LIST = ['Ganjil', 'Genap'];

// Scope sementara: hanya Semester 1 (Ganjil) sampai arsip nilai per semester
// dikerjakan. Pilihan Genap ditahan agar tidak menampilkan nilai yang sama
// seolah-olah sudah terpisah.
export const SEMESTER_DIDUKUNG = ['Ganjil'];

/** Normalisasi semester ke scope yang didukung ('Ganjil' bila di luar). */
export function semesterDalamScope(semester) {
  const s = String(semester || '');
  return SEMESTER_DIDUKUNG.includes(s) ? s : SEMESTER_DIDUKUNG[0];
}

/** Label panjang untuk tampilan, mis. 'Semester 1 (Ganjil)'. */
export function semesterLabel(semester) {
  return semesterDalamScope(semester) === 'Ganjil' ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)';
}

const namaDepan = (nama) => String(nama || '').trim().split(/\s+/).filter(Boolean)[0] || 'Ananda';

/** Mapel yang tampil di rapor satu kelas: hasil Peta Mapel bila ada
 *  pemetaan, selain itu semua mapel master (fallback seperti e-Rapor). */
export function mapelUntukKelas(data, kelas, kelasList = []) {
  const semua = (data && data.mapel) || [];
  if (!kelas) return semua;
  const card = buildPetaMapel(data, kelasList.length ? kelasList : [kelas])
    .find(c => String(c.kelas) === String(kelas));
  return card && card.mapels && card.mapels.length ? card.mapels : semua;
}

/** Baris rapor satu siswa untuk satu kelas (nilai akhir + predikat + status). */
export function barisRapor(data, siswa, kelas, kelasList = []) {
  const mapels = mapelUntukKelas(data, kelas, kelasList);
  return mapels.map((m) => {
    const kkm = m.kkm ?? 70;
    const na = siswa ? getNilaiAkhir(data, siswa.id, m.id) : 0;
    const tersimpan = siswa ? deskripsiMapelTersimpan(data, siswa.id, m.id) : '';
    return {
      mapel: m,
      nilaiAkhir: na,
      predikat: na > 0 ? getGrade(data, na, kkm) : '-',
      status: na > 0 ? (na >= kkm ? 'Tuntas' : 'Belum Tuntas') : 'Belum ada nilai',
      deskripsi: tersimpan || deskripsiOtomatis(siswa, m, na),
      deskripsiTersimpan: tersimpan,
      deskripsiOtomatis: deskripsiOtomatis(siswa, m, na)
    };
  });
}

/** Kunci penyimpanan deskripsi: satu deskripsi per siswa per mapel. */
export function kunciDeskripsi(siswaId, mapelId) {
  return String(siswaId || '') + '_' + String(mapelId || '');
}

/** Deskripsi manual yang tersimpan ('' bila belum diedit). */
export function deskripsiMapelTersimpan(data, siswaId, mapelId) {
  const map = (data && data.sekolah && data.sekolah.deskripsiMapel) || {};
  return String(map[kunciDeskripsi(siswaId, mapelId)] || '');
}

/**
 * Kembalikan objek data BARU dengan deskripsi manual satu siswa+mapel.
 * Teks kosong menghapus simpanan (kembali ke deskripsi otomatis).
 * Data asli tidak diubah.
 */
export function simpanDeskripsiMapel(data, siswaId, mapelId, teks) {
  const src = data || {};
  const sekolah = src.sekolah || {};
  const map = { ...(sekolah.deskripsiMapel || {}) };
  const k = kunciDeskripsi(siswaId, mapelId);
  const isi = String(teks == null ? '' : teks).trim();
  if (isi) map[k] = isi; else delete map[k];
  return { ...src, sekolah: { ...sekolah, deskripsiMapel: map } };
}

/**
 * Deskripsi capaian otomatis per mapel dari nilai akhir vs KKM.
 * Ini draf narasi untuk wali kelas — bukan penetapan resmi; wali kelas bisa
 * mengeditnya lewat halaman Rapor (simpanDeskripsiMapel).
 */
export function deskripsiOtomatis(siswa, mapel, nilaiAkhir) {
  const nama = namaDepan(siswa && siswa.nama);
  const mapelNama = (mapel && mapel.nama) || 'mata pelajaran ini';
  const kkm = (mapel && mapel.kkm != null) ? mapel.kkm : 70;
  const na = Number(nilaiAkhir) || 0;
  if (na <= 0) {
    return `${nama} belum memiliki nilai pada ${mapelNama} untuk periode ini.`;
  }
  if (na >= kkm) {
    return `${nama} telah mencapai ketuntasan pada ${mapelNama} dengan nilai ${na} (KKM ${kkm}), menunjukkan penguasaan materi yang baik.`;
  }
  return `${nama} masih perlu pendampingan pada ${mapelNama}: nilai ${na} berada di bawah KKM ${kkm} dan memerlukan penguatan lanjutan.`;
}

const angkaTakNegatif = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Normalkan satu catatan kehadiran mentah menjadi {sakit, izin, alpa}. */
export function normalisasiKehadiran(raw) {
  const r = raw || {};
  return {
    sakit: angkaTakNegatif(r.sakit),
    izin: angkaTakNegatif(r.izin),
    alpa: angkaTakNegatif(r.alpa)
  };
}

/** Kehadiran satu siswa dari data aplikasi (aman bila belum pernah diisi). */
export function kehadiranSiswa(data, siswaId) {
  const map = (data && data.sekolah && data.sekolah.kehadiran) || {};
  return normalisasiKehadiran(map[siswaId]);
}

/** Catatan wali satu siswa ('' bila belum ada). */
export function catatanWaliSiswa(data, siswaId) {
  const map = (data && data.sekolah && data.sekolah.catatanWali) || {};
  return String(map[siswaId] || '');
}

/**
 * Kembalikan objek data BARU dengan kehadiran + catatan wali satu siswa
 * tersimpan di sekolah.kehadiran / sekolah.catatanWali.
 * Data asli tidak diubah. Semester tidak disentuh di sini.
 */
export function simpanKelengkapan(data, siswaId, { kehadiran, catatan } = {}) {
  const src = data || {};
  const sekolah = src.sekolah || {};
  const id = String(siswaId || '');
  if (!id) return { ...src };
  return {
    ...src,
    sekolah: {
      ...sekolah,
      kehadiran: { ...(sekolah.kehadiran || {}), [id]: normalisasiKehadiran(kehadiran) },
      catatanWali: { ...(sekolah.catatanWali || {}), [id]: String(catatan ?? '').trim() }
    }
  };
}

/** Rata-rata nilai akhir satu siswa atas daftar baris rapornya (0 bila kosong). */
export function rataRapor(rows) {
  const vals = (rows || []).map(r => Number(r.nilaiAkhir) || 0).filter(v => v > 0);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
}
