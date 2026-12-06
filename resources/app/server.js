const express = require('express');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');

const { setSqlJs, initDatabase } = require('./app/db');
const { loadUser, errorHandler } = require('./app/middleware');
const { createRouter } = require('./app/routes/createRouter');

async function startServer(options = {}) {
  const dbPath = options.dbPath || path.join(__dirname, 'instance', 'database.db');
  const port = options.port || 0;
  const silent = options.silent || false;

  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs({
    locateFile: function(file) { return path.join(__dirname, 'node_modules/sql.js/dist', file); }
  });
  setSqlJs(SQL);
  initDatabase(dbPath);

  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  app.use('/public', express.static(path.join(__dirname, 'public')));
  app.use('/public/js/XLSX', express.static(path.join(__dirname, 'node_modules/xlsx/dist')));
  app.use(express.json({ limit: '10mb' }));
  app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax'
    }
  }));

  app.use(loadUser);
  createRouter(app);

  // === Migrasi React + Tailwind (sisi baru, paralel; app vanilla tetap di '/') ===
  // Sajikan hasil build Vite client/. Jalankan `npm run build` di resources/app/client.
  //
  // CATATAN (Fase 2): `/react` kini TERBUKA tanpa sesi Express.
  // Halaman auth React (Landing -> pilih peran -> Login/Register) yang
  // menentukan akses, bukan middleware ini — karena login bisa lewat
  // Supabase Auth yang tidak tahu sesi Express. App vanilla di '/' tidak
  // tersentuh; gerbangnya tetap `loginRequired` di route masing-masing.
  var clientDist = path.join(__dirname, 'client', 'dist');
  app.use('/react', express.static(clientDist));
  app.get('/react/*', function(req, res) { res.sendFile(path.join(clientDist, 'index.html')); });

  app.use(errorHandler);

  return new Promise(function(resolve, reject) {
    const server = app.listen(port, '0.0.0.0', function() {
      const actualPort = server.address().port;
      if (!silent) {
        console.log('='.repeat(50));
        console.log('  Planning Rapor 26/27 — Server');
        console.log('='.repeat(50));
        console.log('  Buka http://localhost:' + actualPort + ' di browser');
        console.log();
      }
      if (process.send) process.send('server-started');
      resolve({ app: app, db: null, server: server, port: actualPort });
    });
    server.on('error', reject);
  });
}

if (require.main === module) {
  var PORT = parseInt(process.env.PORT, 10) || 5000;
  startServer({ port: PORT }).catch(function(err) {
    console.error('Gagal memulai server:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
