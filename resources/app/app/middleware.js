const { dbGet } = require('./db');

function loginRequired(req, res, next) {
  if (!req.session || !req.session.userId) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Login required' });
    return res.redirect('/');
  }
  next();
}

function requireRole() {
  var roles = Array.from(arguments);
  return function(req, res, next) {
    if (!req.session || !req.session.userId) {
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Login required' });
      return res.redirect('/');
    }
    var user = res.locals.user;
    if (!user) return res.status(403).json({ error: 'User not found' });
    var match = roles.some(function(r) { return user.role === r; });
    if (!match) return res.status(403).json({ error: 'Akses ditolak' });
    next();
  };
}

function loadUser(req, res, next) {
  res.locals.user = null;
  if (req.session && req.session.userId) {
    const user = dbGet(
      'SELECT u.*, s.name AS school_name, s.address, s.kepala_sekolah FROM users u JOIN schools s ON u.school_id = s.id WHERE u.id = ?',
      [req.session.userId]
    );
    if (user) {
      res.locals.user = user;
      res.locals.schoolName = user.school_name;
      res.locals.username = user.username;
      res.locals.role = user.role;
      res.locals.guruAccess = user.guru_access;
      req.session.role = user.role;
    }
  }
  next();
}

function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.stack || err.message || err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
  res.status(500).send('Terjadi kesalahan server');
}

module.exports = { loginRequired, requireRole, loadUser, errorHandler };
