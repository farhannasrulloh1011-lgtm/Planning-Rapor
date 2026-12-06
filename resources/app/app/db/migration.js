const { dbRun, dbGet, dbAll, genId, persistDb } = require('./core');
const { ensureAppData } = require('./helpers');
const { isNormalized, markNormalized, isFullyNormalized, markFullyNormalized } = require('./schema');

function migrateToNormalized() {
  if (isNormalized()) return;

  const schools = dbAll('SELECT id, app_data FROM schools');
  schools.forEach(function(school) {
    const data = ensureAppData(school.app_data);
    if (!data) return;
    const sid = school.id;

    (data.siswa || []).forEach(function(s) {
      dbRun('INSERT OR IGNORE INTO students (id, school_id, nama, nis, nisn, kelas, jk, tempat_lahir, tgl_lahir, agama, alamat, ayah, ibu) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [s.id, sid, s.nama || '', s.nis || '', s.nisn || '', s.kelas || '', s.jk || '', s.tempatLahir || '', s.tglLahir || '', s.agama || '', s.alamat || '', s.ayah || '', s.ibu || '']);
    });

    (data.guru || []).forEach(function(g) {
      dbRun('INSERT OR IGNORE INTO teachers (id, school_id, nama, nip, wali_kelas, jenis, mapel_id, jumlah_siswa) VALUES (?,?,?,?,?,?,?,?)',
        [g.id, sid, g.nama || '', g.nip || '', g.waliKelas ? 1 : 0, g.jenis || 'wali_kelas', g.mapelId || '', parseInt(g.jumlahSiswa) || 0]);

      if (g.kelas) {
        var kelasArr = String(g.kelas).split(',').map(function(k) { return k.trim(); }).filter(Boolean);
        kelasArr.forEach(function(k) {
          dbRun('INSERT OR IGNORE INTO teacher_kelas (id, teacher_id, kelas) VALUES (?,?,?)',
            [genId(), g.id, k]);
        });
      }
    });

    (data.mapel || []).forEach(function(m) {
      dbRun('INSERT OR IGNORE INTO subjects (id, school_id, nama, kkm, kelompok, guru_id) VALUES (?,?,?,?,?,?)',
        [m.id, sid, m.nama || '', m.kkm || 70, m.kelompok || 'A', m.guruId || '']);
    });

    ['harian', 'pts', 'pas'].forEach(function(jenis) {
      const nilaiMap = (data.nilai && data.nilai[jenis]) || {};
      Object.keys(nilaiMap).forEach(function(key) {
        const entry = nilaiMap[key];
        const parts = key.split('_');
        const siswaId = parts[0];
        const mapelId = parts.slice(1).join('_');
        const gradeId = genId();

        dbRun('INSERT OR IGNORE INTO grades (id, school_id, siswa_id, mapel_id, jenis) VALUES (?,?,?,?,?)',
          [gradeId, sid, siswaId, mapelId, jenis]);

        (entry.nilai || []).forEach(function(v, idx) {
          dbRun('INSERT INTO grade_entries (id, school_id, grade_id, idx, nilai) VALUES (?,?,?,?,?)',
            [genId(), sid, gradeId, idx, v]);
        });

        if (entry.nilai_asli && entry.nilai_asli.length) {
          entry.nilai_asli.forEach(function(v, idx) {
            dbRun('INSERT INTO grade_entries_backup (id, school_id, grade_id, idx, nilai) VALUES (?,?,?,?,?)',
              [genId(), sid, gradeId, idx, v]);
          });
        }
      });
    });

    (data.ekstrakurikuler || []).forEach(function(e) {
      dbRun('INSERT OR IGNORE INTO extracurriculars (id, school_id, nama, nilai) VALUES (?,?,?,?)',
        [genId(), sid, e.nama || '', e.nilai || '']);
    });
  });

  markNormalized();
  persistDb();
}

function migrateToFullyNormalized() {
  if (isFullyNormalized()) return;

  var schools = dbAll('SELECT id FROM schools');
  schools.forEach(function(school) {
    var sid = school.id;

    // 1. Migrate teachers kelas to junction table (from existing teachers table)
    var teachers = dbAll('SELECT id, kelas FROM teachers WHERE school_id = ?', [sid]);
    teachers.forEach(function(t) {
      if (t.kelas) {
        var kelasArr = String(t.kelas).split(',').map(function(k) { return k.trim(); }).filter(Boolean);
        kelasArr.forEach(function(k) {
          dbRun('INSERT OR IGNORE INTO teacher_kelas (id, teacher_id, kelas) VALUES (?,?,?)',
            [genId(), t.id, k]);
        });
      }
    });

    // 2. Remove grades.guru_id column (SQLite < 3.35 doesn't support DROP COLUMN)
    //    We'll just ignore it - the column stays but is unused
    //    The app now derives guru from subjects.guru_id instead

    // 3. Remove teachers.jumlah_siswa column
    //    Same as above - column stays but is unused
    //    The app now computes this on demand
  });

  markFullyNormalized();
  persistDb();
}

module.exports = { migrateToNormalized, migrateToFullyNormalized };
