const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const {
  dbRun, dbGet, dbAll, persistDb, ensureAppData, addActivityLog, getDefaultData, genId,
  getSchoolData, syncAppDataBlob,
  getStudents, createStudent, updateStudent, deleteStudent, deleteAllStudents,
  getTeachers, createTeacher, updateTeacher, deleteTeacher,
  getSubjects, createSubject, updateSubject, deleteSubject,
  getGrade, getOrCreateGrade, getGradesBySchool, getGradeEntries, setGradeEntries, getGradeBackup, setGradeBackup,
  getExtracurriculars, createExtracurricular
} = require('../db');
const { loginRequired, requireRole } = require('../middleware');

const imageUpload = multer({
  dest: path.join(__dirname, '../../public/uploads'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: function(req, file, cb) {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Hanya file gambar yang diizinkan'));
  }
});

module.exports = function(app) {

  // ==============================
  // GET /api/data — Ambil semua data sekolah (from normalized tables)
  // ==============================
  app.get('/api/data', loginRequired, (req, res) => {
    try {
      var d = getSchoolData(req.session.schoolId);
      if (!d) return res.json(getDefaultData());

      // Guru access filter
      if (req.session.role === 'guru') {
        var user = res.locals.user;
        var ga = {};
        try { ga = JSON.parse(user.guru_access || '{}'); } catch(e) {}
        var guruId = (user.username || '').replace('guru_', '');
        var guruData = (d.guru || []).find(function(g) { return g.id === guruId; });
        
        if (guruData && guruData.jenis === 'guru_mapel') {
          // Guru Mapel: lihat semua siswa (input nilai untuk semua kelas)
          // Tidak filter siswa
        } else {
          // Wali Kelas: filter by kelas
          var kelasArr = (ga.kelas || []).map(String);
          if (!kelasArr.length && guruData && guruData.kelas) {
            kelasArr = guruData.kelas.split(',').map(function(k) { return k.trim(); });
          }
          if (kelasArr.length) {
            var allowedSiswaIds = (d.siswa || []).filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; }).map(function(s) { return s.id; });
            d.siswa = (d.siswa || []).filter(function(s) { return allowedSiswaIds.indexOf(s.id) >= 0; });
            ['harian','pts','pas'].forEach(function(t) {
              if (d.nilai && d.nilai[t]) {
                var filtered = {};
                Object.keys(d.nilai[t]).forEach(function(key) {
                  var parts = key.split('_');
                  if (allowedSiswaIds.indexOf(parts[0]) >= 0) filtered[key] = d.nilai[t][key];
                });
                d.nilai[t] = filtered;
              }
            });
          }
        }
      }

      res.json(d);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // POST /api/save — Simpan data (write to normalized tables + sync blob)
  // ==============================
  app.post('/api/save', loginRequired, (req, res) => {
    try {
      var body = req.body;
      if (!body) return res.status(400).json({ error: 'Invalid data' });
      var now = new Date().toISOString();
      var schoolId = req.session.schoolId;

      if (req.session.role === 'guru') {
        // Guru hanya bisa update nilai, mapel, dan profil
        var existing = getSchoolData(schoolId);
        if (body.nilai) {
          saveNilaiToTables(schoolId, body.nilai, res.locals.user.id);
        }
        if (body.mapel) {
          saveMapelToTables(schoolId, body.mapel);
        }
        if (body.sekolah) {
          var raw = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
          var schoolData = ensureAppData(raw.app_data) || {};
          schoolData.sekolah = schoolData.sekolah || {};
          if (body.sekolah.operatorNama) schoolData.sekolah.operatorNama = body.sekolah.operatorNama;
          if (body.sekolah.operatorFoto !== undefined) schoolData.sekolah.operatorFoto = body.sekolah.operatorFoto;
          if (body.sekolah.bobotNilai) schoolData.sekolah.bobotNilai = body.sekolah.bobotNilai;
          if (body.sekolah.gradeThreshold) schoolData.sekolah.gradeThreshold = body.sekolah.gradeThreshold;
          dbRun('UPDATE schools SET app_data = ?, updated_at = ? WHERE id = ?',
            [JSON.stringify(schoolData), now, schoolId]);
        }
      } else {
        // Operator/Kepsek: save everything to normalized tables
        if (body.siswa) saveSiswaToTables(schoolId, body.siswa);
        if (body.guru) saveGuruToTables(schoolId, body.guru);
        if (body.mapel) saveMapelToTables(schoolId, body.mapel);
        if (body.nilai) saveNilaiToTables(schoolId, body.nilai, res.locals.user.id);
        if (body.ekstrakurikuler) saveEkskulToTables(schoolId, body.ekstrakurikuler);

        // Update sekolah settings in app_data blob
        if (body.sekolah || body.tahun || body.ambilKelas) {
          var raw = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
          var schoolData = ensureAppData(raw.app_data) || {};
          if (body.sekolah) schoolData.sekolah = body.sekolah;
          if (body.tahun) schoolData.tahun = body.tahun;
          if (body.ambilKelas) schoolData.ambilKelas = body.ambilKelas;
          dbRun('UPDATE schools SET app_data = ?, updated_at = ? WHERE id = ?',
            [JSON.stringify(schoolData), now, schoolId]);
        }
      }

      persistDb();
      res.json({ ok: true, updated_at: now });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // POST /api/save-profile
  // ==============================
  app.post('/api/save-profile', loginRequired, (req, res) => {
    try {
      var user = res.locals.user;
      var { nama, npsn, alamat, kecamatan, kepalaSekolah, nip, operatorNama, jabatan, logoSekolah } = req.body || {};
      var schoolId = req.session.schoolId;

      // Update schools table
      dbRun('UPDATE schools SET name = ?, address = ?, kepala_sekolah = ?, updated_at = ? WHERE id = ?',
        [nama || '', alamat || '', kepalaSekolah || '', new Date().toISOString(), schoolId]);

      // Update app_data blob for extra fields
      var raw = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
      var schoolData = ensureAppData(raw.app_data) || {};
      schoolData.sekolah = schoolData.sekolah || {};
      if (nama !== undefined) schoolData.sekolah.nama = nama;
      if (npsn !== undefined) schoolData.sekolah.npsn = npsn;
      if (alamat !== undefined) schoolData.sekolah.alamat = alamat;
      // kecamatan: dipakai baris judul ekspor DAPODIK (lihat AGENTS.md Fase 3)
      if (kecamatan !== undefined) schoolData.sekolah.kecamatan = kecamatan;
      if (kepalaSekolah !== undefined) schoolData.sekolah.kepalaSekolah = kepalaSekolah;
      if (nip !== undefined) schoolData.sekolah.nip = nip;
      if (operatorNama !== undefined) schoolData.sekolah.operatorNama = operatorNama;
      if (jabatan !== undefined) schoolData.sekolah.jabatan = jabatan;
      if (logoSekolah !== undefined) schoolData.sekolah.logoSekolah = logoSekolah;
      dbRun('UPDATE schools SET app_data = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(schoolData), new Date().toISOString(), schoolId]);

      if (operatorNama && operatorNama.trim()) {
        dbRun('UPDATE users SET display_name = ? WHERE id = ?',
          [operatorNama.trim(), user.id]);
      }

      persistDb();
      addActivityLog(schoolId, user.id, 'update_profile', {});
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // POST /api/upload-foto
  // ==============================
  app.post('/api/upload-foto', loginRequired, (req, res) => {
    try {
      var user = res.locals.user;
      var { foto } = req.body || {};
      var schoolId = req.session.schoolId;
      var raw = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
      var schoolData = ensureAppData(raw.app_data) || {};
      schoolData.sekolah = schoolData.sekolah || {};
      schoolData.sekolah.operatorFoto = foto || '';
      dbRun('UPDATE schools SET app_data = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(schoolData), new Date().toISOString(), schoolId]);
      persistDb();
      addActivityLog(schoolId, user.id, 'upload_foto', {});
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // POST /api/upload-image — Upload gambar ke disk untuk certificate designer
  // ==============================
  app.post('/api/upload-image', loginRequired, imageUpload.single('file'), (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Tidak ada file' });
      var allowedExts = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' };
      var ext = allowedExts[req.file.mimetype] || '.jpg';
      var newName = Date.now() + '_' + crypto.randomBytes(4).toString('hex') + ext;
      var oldPath = req.file.path;
      var newPath = path.join(__dirname, '../../public/uploads', newName);
      fs.renameSync(oldPath, newPath);
      addActivityLog(req.session.schoolId, res.locals.user.id, 'upload_image', { file: newName });
      res.json({ ok: true, url: '/public/uploads/' + newName });
    } catch (err) {
      console.error('upload-image error:', err);
      if (req.file && req.file.path) {
        try { fs.unlinkSync(req.file.path); } catch(e) {}
      }
      res.status(500).json({ error: 'Gagal upload gambar' });
    }
  });

  // ==============================
  // POST /api/sync-guru-accounts
  // ==============================
  app.post('/api/sync-guru-accounts', loginRequired, requireRole('operator'), (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var guruList = getTeachers(schoolId);
      var created = 0;
      guruList.forEach(function(g) {
        var uname = 'guru_' + g.id;
        var existing = dbGet('SELECT id FROM users WHERE username = ?', [uname]);
        if (!existing) {
          var uid = genId();
          dbRun('INSERT INTO users (id, school_id, username, password_hash, display_name, role, guru_access) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [uid, schoolId, uname, null, g.nama, 'guru', JSON.stringify({ mapel_ids: [], kelas: [] })]);
          created++;
        }
      });
      persistDb();
      res.json({ ok: true, created: created });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // GET /api/guru/mapel-access
  // ==============================
  app.get('/api/guru/mapel-access', loginRequired, requireRole('guru'), (req, res) => {
    var user = res.locals.user;
    var ga = {};
    try { ga = JSON.parse(user.guru_access || '{}'); } catch(e) {}
    res.json(ga);
  });

  // ==============================
  // GET /api/guru-login-list — Read-only, list existing guru users
  // ==============================
  app.get('/api/guru-login-list', (req, res) => {
    try {
      var schoolId = null;
      var schools = dbAll('SELECT id FROM schools LIMIT 1');
      if (schools && schools.length) schoolId = schools[0].id;
      if (!schoolId) return res.json([]);

      var gurus = dbAll('SELECT id, display_name FROM users WHERE school_id = ? AND role = ? AND is_active = 1 ORDER BY display_name', [schoolId, 'guru']);
      res.json(gurus.map(function(g) { return { id: g.id, nama: g.display_name }; }));
    } catch (err) {
      console.error('guru-login-list error:', err);
      res.json([]);
    }
  });

  // ==============================
  // Helper: Save siswa to normalized tables
  // ==============================
  function saveSiswaToTables(schoolId, siswaArr) {
    var existing = getStudents(schoolId);
    var existingMap = {};
    existing.forEach(function(s) { existingMap[s.id] = s; });

    var incomingIds = siswaArr.map(function(s) { return s.id; }).filter(Boolean);

    // Delete removed
    existing.forEach(function(s) {
      if (incomingIds.indexOf(s.id) < 0) deleteStudent(s.id);
    });

    // Upsert
    siswaArr.forEach(function(s) {
      if (s.id && existingMap[s.id]) {
        updateStudent(s.id, s);
      } else {
        var newId = s.id || genId();
        s.id = newId;
        createStudent(schoolId, s);
      }
    });
  }

  // ==============================
  // Helper: Save guru to normalized tables
  // ==============================
  function saveGuruToTables(schoolId, guruArr) {
    var existing = getTeachers(schoolId);
    var existingMap = {};
    existing.forEach(function(g) { existingMap[g.id] = g; });

    var incomingIds = guruArr.map(function(g) { return g.id; }).filter(Boolean);

    existing.forEach(function(g) {
      if (incomingIds.indexOf(g.id) < 0) deleteTeacher(g.id);
    });

    guruArr.forEach(function(g) {
      if (g.id && existingMap[g.id]) {
        updateTeacher(g.id, g);
      } else {
        var newId = g.id || genId();
        g.id = newId;
        createTeacher(schoolId, g);
      }
    });
  }

  // ==============================
  // Helper: Save mapel to normalized tables
  // ==============================
  function saveMapelToTables(schoolId, mapelArr) {
    var existing = getSubjects(schoolId);
    var existingMap = {};
    existing.forEach(function(m) { existingMap[m.id] = m; });

    var incomingIds = mapelArr.map(function(m) { return m.id; }).filter(Boolean);

    existing.forEach(function(m) {
      if (incomingIds.indexOf(m.id) < 0) deleteSubject(m.id);
    });

    mapelArr.forEach(function(m) {
      if (m.id && existingMap[m.id]) {
        updateSubject(m.id, m);
      } else {
        var newId = m.id || genId();
        m.id = newId;
        createSubject(schoolId, m);
      }
    });
  }

  // ==============================
  // Helper: Save nilai to normalized tables
  // ==============================
  function saveNilaiToTables(schoolId, nilai, userId) {
    var gradeLogDetails = [];
    ['harian', 'pts', 'pas'].forEach(function(jenis) {
      var map = nilai[jenis] || {};
      Object.keys(map).forEach(function(key) {
        var parts = key.split('_');
        var siswaId = parts[0];
        var mapelId = parts.slice(1).join('_');
        var entry = map[key];

        var grade = getOrCreateGrade(schoolId, siswaId, mapelId, jenis);

        var previousValues = getGradeEntries(grade.id);
        var newValues = entry.nilai || [];

        gradeLogDetails.push({
          grade_id: grade.id,
          siswa_id: siswaId,
          mapel_id: mapelId,
          jenis: jenis,
          previous_values: previousValues,
          new_values: newValues
        });

        setGradeEntries(grade.id, schoolId, newValues);
        if (entry.nilai_asli) {
          setGradeBackup(grade.id, schoolId, entry.nilai_asli);
        }
      });
    });

    if (userId && gradeLogDetails.length) {
      addActivityLog(schoolId, userId, 'save_nilai', { grades: gradeLogDetails });
    }
  }

  // ==============================
  // Helper: Save ekstrakurikuler to normalized tables
  // ==============================
  function saveEkskulToTables(schoolId, ekskulArr) {
    dbRun('DELETE FROM extracurriculars WHERE school_id = ?', [schoolId]);
    (ekskulArr || []).forEach(function(e) {
      createExtracurricular(schoolId, e);
    });
  }
};
