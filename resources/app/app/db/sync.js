const { dbRun, dbGet, dbAll } = require('./core');
const { ensureAppData } = require('./helpers');

function rebuildAppData(schoolId) {
  const students = dbAll('SELECT * FROM students WHERE school_id = ? ORDER BY kelas, nama', [schoolId]);
  const teachers = dbAll('SELECT * FROM teachers WHERE school_id = ? ORDER BY nama', [schoolId]);
  const subjects = dbAll('SELECT * FROM subjects WHERE school_id = ? ORDER BY id', [schoolId]);
  const grades = dbAll('SELECT * FROM grades WHERE school_id = ?', [schoolId]);
  const gradeEntries = dbAll('SELECT ge.* FROM grade_entries ge JOIN grades g ON ge.grade_id = g.id WHERE g.school_id = ?', [schoolId]);
  const gradeBackups = dbAll('SELECT geb.* FROM grade_entries_backup geb JOIN grades g ON geb.grade_id = g.id WHERE g.school_id = ?', [schoolId]);
  const ekskul = dbAll('SELECT * FROM extracurriculars WHERE school_id = ? ORDER BY nama', [schoolId]);

  // Build subject guru lookup: mapel_id -> guru_id
  var mapelGuruMap = {};
  subjects.forEach(function(m) {
    mapelGuruMap[m.id] = m.guru_id || '';
  });

  const nilai = { harian: {}, pts: {}, pas: {} };
  grades.forEach(function(g) {
    const key = g.siswa_id + '_' + g.mapel_id;
    const entries = gradeEntries.filter(function(ge) { return ge.grade_id === g.id; });
    const backups = gradeBackups.filter(function(geb) { return geb.grade_id === g.id; });

    entries.sort(function(a, b) { return a.idx - b.idx; });
    backups.sort(function(a, b) { return a.idx - b.idx; });

    // Derive guruId from subjects instead of grades table
    var guruId = mapelGuruMap[g.mapel_id] || '';

    nilai[g.jenis][key] = {
      nilai: entries.map(function(e) { return e.nilai; }),
      nilai_asli: backups.length ? backups.map(function(e) { return e.nilai; }) : [],
      guruId: guruId
    };
  });

  return {
    sekolah: {},
    siswa: students.map(function(s) {
      return {
        id: s.id, nama: s.nama, nis: s.nis, nisn: s.nisn, kelas: s.kelas,
        jk: s.jk, tempatLahir: s.tempat_lahir, tglLahir: s.tgl_lahir,
        agama: s.agama, alamat: s.alamat, ayah: s.ayah, ibu: s.ibu
      };
    }),
    guru: teachers.map(function(t) {
      // Get kelas from junction table
      var kelasRows = dbAll('SELECT kelas FROM teacher_kelas WHERE teacher_id = ?', [t.id]);
      var kelasStr = kelasRows.map(function(r) { return r.kelas; }).join(',');
      return {
        id: t.id, nama: t.nama, nip: t.nip, kelas: kelasStr,
        waliKelas: t.wali_kelas === 1,
        jenis: t.jenis || 'wali_kelas', mapelId: t.mapel_id || '',
        jumlahSiswa: t.jumlah_siswa || 0
      };
    }),
    mapel: subjects.map(function(m) {
      return { id: m.id, nama: m.nama, kkm: m.kkm, kelompok: m.kelompok, guruId: m.guru_id };
    }),
    nilai: nilai,
    ekstrakurikuler: ekskul.map(function(e) { return { nama: e.nama, nilai: e.nilai }; }),
    tahun: '26/27'
  };
}

function getSchoolData(schoolId) {
  const school = dbGet('SELECT * FROM schools WHERE id = ?', [schoolId]);
  if (!school) return null;

  const appData = rebuildAppData(schoolId);
  appData.sekolah = {
    nama: school.name || '',
    npsn: '',
    alamat: school.address || '',
    kepalaSekolah: school.kepala_sekolah || '',
    nip: '',
    operatorNama: '',
    jabatan: 'operator',
    operatorFoto: '',
    logoSekolah: '',
    bobotNilai: { harian: 50, pts: 30, pas: 20 },
    gradeThreshold: { A: 86, B: 70, C: 60 }
  };

  const raw = ensureAppData(school.app_data);
  if (raw && raw.sekolah) {
    Object.keys(raw.sekolah).forEach(function(k) {
      if (k !== 'bobotNilai' && k !== 'gradeThreshold') {
        appData.sekolah[k] = raw.sekolah[k];
      }
    });
    if (raw.sekolah.bobotNilai) appData.sekolah.bobotNilai = raw.sekolah.bobotNilai;
    if (raw.sekolah.gradeThreshold) appData.sekolah.gradeThreshold = raw.sekolah.gradeThreshold;
  }

  if (raw && raw.tahun) appData.tahun = raw.tahun;
  if (raw && raw.ambilKelas) appData.ambilKelas = raw.ambilKelas;

  return appData;
}

function syncAppDataBlob(schoolId) {
  const appData = rebuildAppData(schoolId);
  const existing = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
  if (existing) {
    const raw = ensureAppData(existing.app_data);
    if (raw && raw.sekolah) appData.sekolah = raw.sekolah;
    if (raw && raw.tahun) appData.tahun = raw.tahun;
    if (raw && raw.ambilKelas) appData.ambilKelas = raw.ambilKelas;
  }
  dbRun('UPDATE schools SET app_data = ?, updated_at = ? WHERE id = ?',
    [JSON.stringify(appData), new Date().toISOString(), schoolId]);
}

module.exports = { rebuildAppData, getSchoolData, syncAppDataBlob };
