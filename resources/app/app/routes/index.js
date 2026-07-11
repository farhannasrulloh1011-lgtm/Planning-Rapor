const { dbGet, dbAll, ensureAppData, getDefaultData, getSchoolData, isLoginKeyValid } = require('../db');

module.exports = function(app) {
  app.get('/', (req, res) => {
    if (req.session && req.session.userId) {
      var user = res.locals.user;
      if (!user) return res.redirect('/');

      var schoolData = getSchoolData(user.school_id);
      if (!schoolData) {
        schoolData = getDefaultData();
      }

      var appDataJSON = JSON.stringify(schoolData).replace(/<\//g, '<\\/');

      var ga = {};
      try { ga = JSON.parse(user.guru_access || '{}'); } catch(e) {}
      return res.render('index', {
        appData: appDataJSON,
        schoolId: user.school_id,
        schoolName: schoolData.sekolah.nama || user.school_name || '',
        username: user.username,
        role: user.role || 'operator',
        displayName: user.display_name || user.username,
        guruAccess: JSON.stringify(ga)
      });
    }

    var hasSchools = dbGet('SELECT COUNT(*) AS c FROM schools');
    res.render('landing', { hasSchools: hasSchools && hasSchools.c > 0 });
  });

  app.get('/register', (req, res) => {
    if (req.session && req.session.userId) return res.redirect('/');
    res.render('register');
  });

  app.get('/guru-masuk/:key', (req, res) => {
    var school = dbGet('SELECT * FROM schools WHERE login_key = ?', [req.params.key]);
    if (!school) return res.status(404).send('Link tidak valid');
    if (!isLoginKeyValid(school)) {
      return res.status(403).send('Link sudah kedaluwarsa atau sudah dipakai. Minta link baru ke operator.');
    }
    var gurus = dbAll('SELECT id, display_name FROM users WHERE school_id = ? AND role = ? AND is_active = 1 ORDER BY display_name',
      [school.id, 'guru']);
    res.render('guru_masuk', { schoolName: school.name, gurus: gurus, key: req.params.key });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan' });
  });
};
