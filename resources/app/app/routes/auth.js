const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { dbRun, dbGet, dbAll, persistDb, getDefaultData, addActivityLog, isLoginKeyValid } = require('../db');
const { loginRequired } = require('../middleware');

module.exports = function(app) {
  app.post('/api/login', (req, res) => {
    const { username, password, role } = req.body || {};
    var query = 'SELECT u.*, s.name AS school_name, s.address, s.kepala_sekolah FROM users u JOIN schools s ON u.school_id = s.id WHERE 1=1';
    var params = [];

    if (role === 'guru') {
      query += ' AND u.id = ? AND u.role = ?';
      params.push(username, 'guru');
    } else {
      var uname = (username || '').trim().toLowerCase();
      if (!uname || !password) return res.status(400).json({ error: 'Username dan password harus diisi' });
      query += ' AND u.username = ?';
      params.push(uname);
    }

    var user = dbGet(query, params);
    if (!user) return res.status(401).json({ error: 'Akun tidak ditemukan' });

    if (role !== 'guru') {
      if (!user.password_hash || !bcrypt.compareSync(password, user.password_hash)) {
        return res.status(401).json({ error: 'Username atau password salah' });
      }
    } else if (!user.is_active) {
      return res.status(401).json({ error: 'Akun guru tidak aktif' });
    }

    if (role && user.role !== role) {
      return res.status(401).json({ error: 'Role tidak sesuai' });
    }

    req.session.userId = user.id;
    req.session.schoolId = user.school_id;
    req.session.role = user.role;

    dbRun('UPDATE users SET last_login = ? WHERE id = ?', [new Date().toISOString(), user.id]);
    addActivityLog(user.school_id, user.id, 'login', { role: user.role });

    res.json({
      ok: true,
      user: {
        id: user.id, username: user.username, display_name: user.display_name,
        school_id: user.school_id, role: user.role, guru_access: user.guru_access
      }
    });
  });

  app.post('/api/login/guru', (req, res) => {
    const { userId } = req.body || {};
    if (!userId) return res.status(400).json({ error: 'Pilih guru terlebih dahulu' });

    var user = dbGet('SELECT u.*, s.name AS school_name FROM users u JOIN schools s ON u.school_id = s.id WHERE u.id = ? AND u.role = ? AND u.is_active = 1',
      [userId, 'guru']);
    if (!user) return res.status(401).json({ error: 'Akun guru tidak ditemukan' });

    req.session.userId = user.id;
    req.session.schoolId = user.school_id;
    req.session.role = user.role;

    dbRun('UPDATE users SET last_login = ? WHERE id = ?', [new Date().toISOString(), user.id]);
    addActivityLog(user.school_id, user.id, 'login', { role: 'guru' });

    res.json({
      ok: true,
      user: {
        id: user.id, username: user.username, display_name: user.display_name,
        school_id: user.school_id, role: 'guru', guru_access: user.guru_access
      }
    });
  });

  app.post('/api/guru-login-by-key', (req, res) => {
    const { key, userId } = req.body || {};
    if (!key || !userId) return res.status(400).json({ error: 'Data tidak lengkap' });
    var school = dbGet('SELECT * FROM schools WHERE login_key = ?', [key]);
    if (!school) return res.status(404).json({ error: 'Link tidak valid' });
    if (!isLoginKeyValid(school)) {
      return res.status(403).json({ error: 'Link sudah kedaluwarsa atau sudah dipakai. Minta link baru ke operator.' });
    }
    var user = dbGet('SELECT * FROM users WHERE id = ? AND school_id = ? AND role = ? AND is_active = 1',
      [userId, school.id, 'guru']);
    if (!user) return res.status(401).json({ error: 'Akun guru tidak ditemukan' });
    req.session.userId = user.id;
    req.session.schoolId = user.school_id;
    req.session.role = user.role;
    dbRun('UPDATE users SET last_login = ? WHERE id = ?', [new Date().toISOString(), user.id]);
    dbRun('UPDATE schools SET login_key_used = 1 WHERE id = ?', [school.id]);
    persistDb();
    addActivityLog(user.school_id, user.id, 'login', { role: 'guru', via: 'magic-link' });
    res.json({ ok: true });
  });

  app.post('/api/register', (req, res) => {
    const { username, password, school_name } = req.body || {};
    const uname = (username || '').trim().toLowerCase();
    const pass = password || '';
    const sname = (school_name || '').trim();

    if (!uname || uname.length < 3) return res.status(400).json({ error: 'Username minimal 3 karakter' });
    if (!pass || pass.length < 4) return res.status(400).json({ error: 'Password minimal 4 karakter' });
    if (!sname) return res.status(400).json({ error: 'Nama sekolah harus diisi' });

    const existing = dbGet('SELECT id FROM users WHERE username = ?', [uname]);
    if (existing) return res.status(409).json({ error: 'Username sudah digunakan' });

    const schoolId = crypto.randomUUID().slice(0, 12);
    const userId = crypto.randomUUID().slice(0, 12);
    const pwHash = bcrypt.hashSync(pass, 10);

    dbRun('BEGIN');
    try {
      dbRun('INSERT INTO schools (id, name, app_data) VALUES (?, ?, ?)',
        [schoolId, sname, JSON.stringify(getDefaultData(sname))]);
      dbRun('INSERT INTO users (id, school_id, username, password_hash, display_name, role) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, schoolId, uname, pwHash, uname, 'operator']);
      dbRun('INSERT INTO users (id, school_id, username, password_hash, display_name, role) VALUES (?, ?, ?, ?, ?, ?)',
        [crypto.randomUUID().slice(0, 12), schoolId, 'kepsek', bcrypt.hashSync('kepsek', 10), 'Kepala Sekolah', 'kepsek']);
      dbRun('COMMIT');
      persistDb();
    } catch (err) {
      dbRun('ROLLBACK');
      return res.status(500).json({ error: 'Gagal mendaftar: ' + err.message });
    }

    req.session.userId = userId;
    req.session.schoolId = schoolId;
    req.session.role = 'operator';
    res.status(201).json({ ok: true, message: 'Registrasi berhasil' });
  });

  app.post('/api/logout', (req, res) => {
    if (req.session && req.session.userId && req.session.schoolId) {
      addActivityLog(req.session.schoolId, req.session.userId, 'logout', {});
    }
    req.session.destroy(function() { res.json({ ok: true }); });
  });

  app.get('/api/me', loginRequired, (req, res) => {
    var user = res.locals.user;
    if (!user) return res.status(404).json({ error: 'User not found' });
    var guruAccess = {};
    try { guruAccess = JSON.parse(user.guru_access || '{}'); } catch(e) {}
    res.json({
      user: {
        id: user.id, username: user.username, display_name: user.display_name,
        school_id: user.school_id, role: user.role, guru_access: guruAccess
      },
      school: { id: user.school_id, name: user.school_name, address: user.address, kepala_sekolah: user.kepala_sekolah }
    });
  });
};
