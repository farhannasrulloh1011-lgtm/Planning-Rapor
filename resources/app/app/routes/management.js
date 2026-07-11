const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const https = require('https');
const http = require('http');
const {
  dbRun, dbGet, dbAll, persistDb, ensureAppData, addActivityLog, getActivityLog,
  getDeadlines, addDeadline, deleteDeadline, getUsersBySchool, genId,
  getSchoolData, syncAppDataBlob,
  getStudents, getTeachers, getSubjects, getGradesBySchool, getGradeEntries
} = require('../db');
const { loginRequired, requireRole } = require('../middleware');

module.exports = function(app) {
  // ---- Users ----
  app.get('/api/users', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    var list = getUsersBySchool(req.session.schoolId);
    list = list.map(function(u) {
      var ga = {};
      try { ga = JSON.parse(u.guru_access || '{}'); } catch(e) {}
      return {
        id: u.id, username: u.username, display_name: u.display_name,
        role: u.role, is_active: u.is_active, guru_access: ga,
        last_login: u.last_login, created_at: u.created_at
      };
    });
    res.json(list);
  });

  app.post('/api/users/create', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var { username, password, display_name, role, guru_access } = req.body || {};
      if (!username || !password || !role) return res.status(400).json({ error: 'Username, password, dan role harus diisi' });
      var uname = username.trim().toLowerCase();
      var existing = dbGet('SELECT id FROM users WHERE username = ?', [uname]);
      if (existing) return res.status(409).json({ error: 'Username sudah digunakan' });
      var id = genId();
      dbRun('INSERT INTO users (id, school_id, username, password_hash, display_name, role, guru_access) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, req.session.schoolId, uname, bcrypt.hashSync(password, 10), display_name || uname, role, JSON.stringify(guru_access || {})]);
      persistDb();
      addActivityLog(req.session.schoolId, res.locals.user.id, 'create_user', { username: uname, role: role });
      res.json({ ok: true, id: id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/users/update', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var { id, display_name, role, guru_access, is_active, password } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID user diperlukan' });
      var sets = [];
      var params = [];
      if (display_name !== undefined) { sets.push('display_name = ?'); params.push(display_name); }
      if (role !== undefined) { sets.push('role = ?'); params.push(role); }
      if (guru_access !== undefined) { sets.push('guru_access = ?'); params.push(JSON.stringify(guru_access)); }
      if (is_active !== undefined) { sets.push('is_active = ?'); params.push(is_active ? 1 : 0); }
      if (password) { sets.push('password_hash = ?'); params.push(bcrypt.hashSync(password, 10)); }
      if (!sets.length) return res.json({ ok: true });
      params.push(id);
      dbRun('UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?', params);
      persistDb();
      addActivityLog(req.session.schoolId, res.locals.user.id, 'update_user', { id: id });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/users/delete', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID user diperlukan' });
      var target = dbGet('SELECT role FROM users WHERE id = ? AND school_id = ?', [id, req.session.schoolId]);
      if (!target) return res.status(404).json({ error: 'User tidak ditemukan' });
      dbRun('UPDATE users SET is_active = 0 WHERE id = ?', [id]);
      persistDb();
      addActivityLog(req.session.schoolId, res.locals.user.id, 'delete_user', { id: id });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Generate Guru Magic Link ----
  app.post('/api/generate-guru-link', loginRequired, requireRole('operator'), (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var key = crypto.randomUUID().slice(0, 12);
      var now = new Date().toISOString();
      dbRun('UPDATE schools SET login_key = ?, login_key_created_at = ?, login_key_used = 0 WHERE id = ?',
        [key, now, schoolId]);
      persistDb();
      var baseUrl = req.protocol + '://' + req.get('host');
      var link = baseUrl + '/guru-masuk/' + key;
      addActivityLog(schoolId, res.locals.user.id, 'generate_guru_link', {});
      res.json({ ok: true, key: key, link: link });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Deadlines ----
  app.get('/api/deadlines', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    res.json(getDeadlines(req.session.schoolId));
  });

  app.post('/api/deadlines', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var { jenis, mapel_id, kelas, tenggat, semester, tahun_ajaran } = req.body || {};
      if (!jenis || !tenggat) return res.status(400).json({ error: 'Jenis dan tenggat harus diisi' });
      var id = addDeadline(req.session.schoolId, {
        jenis: jenis, mapel_id: mapel_id || '',
        kelas: kelas || '', tenggat: tenggat,
        semester: semester || '1', tahun_ajaran: tahun_ajaran || '26/27',
        created_by: res.locals.user.id
      });
      addActivityLog(req.session.schoolId, res.locals.user.id, 'add_deadline', { jenis: jenis });
      res.json({ ok: true, id: id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/deadlines/delete', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'ID diperlukan' });
      deleteDeadline(id);
      addActivityLog(req.session.schoolId, res.locals.user.id, 'delete_deadline', { id: id });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Activity Log ----
  app.get('/api/activity', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    res.json(getActivityLog(req.session.schoolId, 200));
  });

  // ---- Monitoring: Progress Guru (from normalized tables) ----
  app.get('/api/monitoring/progress', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var siswa = getStudents(schoolId);
      var mapels = getSubjects(schoolId);
      var guruList = getTeachers(schoolId);
      var grades = getGradesBySchool(schoolId);

      // Build nilai lookup from grades + grade_entries
      function getRata(type, siswaId, mapelId) {
        var g = grades.find(function(gr) { return gr.siswa_id === siswaId && gr.mapel_id === mapelId && gr.jenis === type; });
        if (!g) return 0;
        var entries = getGradeEntries(g.id);
        if (!entries.length) return 0;
        var nums = entries.filter(function(v) { return v !== '' && v !== null; }).map(Number);
        if (!nums.length) return 0;
        return Math.round(nums.reduce(function(a, b) { return a + b; }, 0) / nums.length * 10) / 10;
      }

      var guruProgress = guruList.map(function(g) {
        var myMapels, mySiswa;

        if (g.jenis === 'guru_mapel') {
          // Guru Mapel: 1 mapel, semua kelas
          myMapels = mapels.filter(function(m) { return m.id === g.mapel_id; });
          mySiswa = siswa;
        } else {
          // Wali Kelas: semua mapel KECUALI PAIBP(m1) & PJOK(m8), 1 kelas
          var EXCLUDE_IDS = ['m1', 'm8'];
          myMapels = mapels.filter(function(m) { return EXCLUDE_IDS.indexOf(m.id) < 0; });
          var kelasArr = g.kelas ? g.kelas.split(',').map(function(k) { return k.trim(); }) : [];
          mySiswa = kelasArr.length > 0
            ? siswa.filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; })
            : [];
        }

        var totalCell = 0, totalPH = 0, totalPTS = 0, totalPAS = 0;
        myMapels.forEach(function(m) {
          mySiswa.forEach(function(s) {
            totalCell++;
            if (getRata('harian', s.id, m.id) > 0) totalPH++;
            if (getRata('pts', s.id, m.id) > 0) totalPTS++;
            if (getRata('pas', s.id, m.id) > 0) totalPAS++;
          });
        });
        return {
          id: g.id, nama: g.nama, jenis: g.jenis || 'wali_kelas',
          totalSiswa: mySiswa.length,
          totalMapel: myMapels.length,
          progressPH: totalCell > 0 ? Math.round(totalPH / totalCell * 100) : 0,
          progressPTS: totalCell > 0 ? Math.round(totalPTS / totalCell * 100) : 0,
          progressPAS: totalCell > 0 ? Math.round(totalPAS / totalCell * 100) : 0
        };
      });

      res.json({ guruProgress: guruProgress, totalSiswa: siswa.length, totalMapel: mapels.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Monitoring: Sanitization ----
  app.get('/api/monitoring/sanitization', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var ASSESS_LABELS_SRV = { harian: 'Harian', pts: 'PTS', pas: 'PAS' };
      var schoolId = req.session.schoolId;
      var siswa = getStudents(schoolId);
      var mapels = getSubjects(schoolId);
      var guruList = getTeachers(schoolId);
      var grades = getGradesBySchool(schoolId);
      var alerts = [];

      guruList.forEach(function(g) {
        var myMapels, mySiswa;

        if (g.jenis === 'guru_mapel') {
          // Guru Mapel: 1 mapel, semua kelas
          myMapels = mapels.filter(function(m) { return m.id === g.mapel_id; });
          mySiswa = siswa;
        } else {
          // Wali Kelas: semua mapel KECUALI PAIBP(m1) & PJOK(m8), 1 kelas
          var EXCLUDE_IDS = ['m1', 'm8'];
          myMapels = mapels.filter(function(m) { return EXCLUDE_IDS.indexOf(m.id) < 0; });
          var kelasArr = g.kelas ? g.kelas.split(',').map(function(k) { return k.trim(); }) : [];
          mySiswa = kelasArr.length
            ? siswa.filter(function(s) { return kelasArr.indexOf(s.kelas) >= 0; })
            : [];
        }

        myMapels.forEach(function(m) {
          mySiswa.forEach(function(s) {
            ['harian','pts','pas'].forEach(function(t) {
              var gr = grades.find(function(gr) { return gr.siswa_id === s.id && gr.mapel_id === m.id && gr.jenis === t; });
              var hasEntry = false;
              var entryValues = [];

              if (gr) {
                entryValues = getGradeEntries(gr.id);
                hasEntry = entryValues.length > 0;
              }

              if (hasEntry) {
                entryValues.forEach(function(v, idx) {
                  if (typeof v === 'number' && (v > 100 || v < 0)) {
                    alerts.push({
                      guruNama: g.nama, kelas: s.kelas, mapelNama: m.nama,
                      siswaNama: s.nama, jenis: ASSESS_LABELS_SRV[t] || t,
                      type: 'Nilai tidak valid (>100 atau <0)',
                      detail: 'Nilai ke-' + (idx + 1) + ' = ' + v
                    });
                  }
                });
              }

              if (!hasEntry) {
                alerts.push({
                  guruNama: g.nama, kelas: s.kelas, mapelNama: m.nama,
                  siswaNama: s.nama, jenis: ASSESS_LABELS_SRV[t] || t,
                  type: 'Nilai kosong', detail: 'Belum diinput'
                });
              }
            });
          });
        });
      });

      res.json({ alerts: alerts, total: alerts.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Monitoring: Warning System ----
  app.get('/api/monitoring/warning-system', loginRequired, requireRole('operator', 'kepsek'), (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var siswa = getStudents(schoolId);
      var mapels = getSubjects(schoolId);
      var guruList = getTeachers(schoolId);
      var grades = getGradesBySchool(schoolId);

      var raw = dbGet('SELECT app_data FROM schools WHERE id = ?', [schoolId]);
      var appData = ensureAppData(raw.app_data) || {};
      var bobot = (appData.sekolah && appData.sekolah.bobotNilai) || { harian: 50, pts: 30, pas: 20 };
      var critical = [];

      function getRata(type, siswaId, mapelId) {
        var g = grades.find(function(gr) { return gr.siswa_id === siswaId && gr.mapel_id === mapelId && gr.jenis === type; });
        if (!g) return 0;
        var entries = getGradeEntries(g.id);
        if (!entries.length) return 0;
        var nums = entries.filter(function(v) { return v !== '' && v !== null; }).map(Number);
        if (!nums.length) return 0;
        return Math.round(nums.reduce(function(a, b) { return a + b; }, 0) / nums.length * 10) / 10;
      }

      function getNA(siswaId, mapelId) {
        var totalBobot = bobot.harian + bobot.pts + bobot.pas;
        if (totalBobot === 0) totalBobot = 100;
        var h = getRata('harian', siswaId, mapelId);
        var p = getRata('pts', siswaId, mapelId);
        var pa = getRata('pas', siswaId, mapelId);
        var sum = 0, w = 0;
        if (h > 0) { sum += h * (bobot.harian / totalBobot); w++; }
        if (p > 0) { sum += p * (bobot.pts / totalBobot); w++; }
        if (pa > 0) { sum += pa * (bobot.pas / totalBobot); w++; }
        return w > 0 ? Math.round(sum) : 0;
      }

      mapels.forEach(function(m) {
        // Build guru map: kelas → wali kelas, mapel_id → guru mapel
        var guruMap = {};
        var mapelGuruMap = {};
        guruList.forEach(function(g) {
          if (g.jenis === 'guru_mapel' && g.mapel_id) {
            mapelGuruMap[g.mapel_id] = g;
          } else {
            var ka = g.kelas ? g.kelas.split(',').map(function(x) { return x.trim(); }) : [];
            ka.forEach(function(k) { guruMap[k] = g; });
          }
        });

        siswa.forEach(function(s) {
          var na = getNA(s.id, m.id);
          if (na === 0) return;

          var reasons = [];
          if (na < m.kkm) {
            reasons.push('NA (' + na + ') < KKM (' + m.kkm + ')');
          }

          // Check PH drop
          var hGrade = grades.find(function(gr) { return gr.siswa_id === s.id && gr.mapel_id === m.id && gr.jenis === 'harian'; });
          if (hGrade) {
            var hEntries = getGradeEntries(hGrade.id);
            if (hEntries.length >= 2) {
              var ph1 = hEntries[0];
              var ph2 = hEntries[1];
              var drop = ph1 - ph2;
              if (drop > 20) {
                reasons.push('PH turun drastis: PH1=' + ph1 + ' → PH2=' + ph2 + ' (turun ' + drop + ' poin)');
              }
            }
          }

          if (reasons.length) {
            // Find responsible guru: first check guru mapel, then wali kelas
            var responsibleGuru = mapelGuruMap[m.id] || guruMap[s.kelas] || '-';
            critical.push({
              siswaNama: s.nama, kelas: s.kelas, mapelNama: m.nama,
              guruNama: responsibleGuru.nama || responsibleGuru,
              na: na, kkm: m.kkm, reasons: reasons
            });
          }
        });
      });

      res.json({ critical: critical, total: critical.length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ---- Sync to Central Server ----
  app.post('/api/sync', loginRequired, requireRole('operator'), (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var d = getSchoolData(schoolId);
      var schoolRow = dbGet('SELECT name FROM schools WHERE id = ?', [schoolId]);
      var CENTRAL_URL = process.env.CENTRAL_URL || '';
      var SCHOOL_TOKEN = process.env.SCHOOL_TOKEN || '';

      if (!CENTRAL_URL) return res.json({ ok: false, error: 'Server pusat belum dikonfigurasi' });

      var payload = JSON.stringify({
        school_id: schoolId,
        school_name: schoolRow ? schoolRow.name : '',
        token: SCHOOL_TOKEN,
        data: d,
        synced_at: new Date().toISOString()
      });

      var urlObj = new URL(CENTRAL_URL + '/api/receive-sync');
      var mod = urlObj.protocol === 'https:' ? https : http;
      var opts = {
        hostname: urlObj.hostname, port: urlObj.port || 443,
        path: urlObj.pathname, method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
      };
      var syncReq = mod.request(opts, function(syncRes) {
        var body = '';
        syncRes.on('data', function(chunk) { body += chunk; });
        syncRes.on('end', function() {
          try { res.json(JSON.parse(body)); } catch(e) { res.json({ ok: false, error: 'Gagal sync' }); }
        });
      });
      syncReq.on('error', function() { res.json({ ok: false, error: 'Tidak bisa terhubung ke server pusat' }); });
      syncReq.write(payload);
      syncReq.end();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
};
