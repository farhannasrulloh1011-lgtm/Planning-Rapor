const { dbRun, dbGet, dbAll } = require('./core');

function ensureAppData(raw) {
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function getDefaultData(schoolName) {
  return {
    sekolah: { nama: schoolName || 'SD NEGERI', npsn: '', alamat: '', kepalaSekolah: '', nip: '', operatorNama: '', jabatan: 'operator', operatorFoto: '', bobotNilai: { harian: 50, pts: 30, pas: 20 } },
    siswa: [], guru: [],
    mapel: [
      { id: 'm1', nama: 'Pend. Agama & Budi Pekerti', kkm: 70, kelompok: 'A' },
      { id: 'm2', nama: 'PPKn', kkm: 70, kelompok: 'A' },
      { id: 'm3', nama: 'Bahasa Indonesia', kkm: 70, kelompok: 'A' },
      { id: 'm4', nama: 'Matematika', kkm: 70, kelompok: 'A' },
      { id: 'm5', nama: 'IPA', kkm: 65, kelompok: 'A' },
      { id: 'm6', nama: 'IPS', kkm: 65, kelompok: 'A' },
      { id: 'm7', nama: 'SBdP', kkm: 65, kelompok: 'B' },
      { id: 'm8', nama: 'PJOK', kkm: 65, kelompok: 'B' }
    ],
    nilai: { harian: {}, pts: {}, pas: {} },
    ekstrakurikuler: [],
    tahun: '26/27'
  };
}

function migrateSchema() {
  var cols = dbAll("PRAGMA table_info('users')");
  var colNames = cols.map(function(r) { return r.name; });

  var schoolCols = dbAll("PRAGMA table_info('schools')");
  var schoolColNames = schoolCols.map(function(r) { return r.name; });
  if (!schoolColNames.includes('login_key')) dbRun("ALTER TABLE schools ADD COLUMN login_key TEXT DEFAULT ''");
  if (!schoolColNames.includes('login_key_created_at')) dbRun("ALTER TABLE schools ADD COLUMN login_key_created_at TEXT DEFAULT ''");
  if (!schoolColNames.includes('login_key_used')) dbRun("ALTER TABLE schools ADD COLUMN login_key_used INTEGER DEFAULT 0");

  if (!colNames.includes('role')) dbRun("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'operator'");
  if (!colNames.includes('guru_access')) dbRun("ALTER TABLE users ADD COLUMN guru_access TEXT DEFAULT '{}'");
  if (!colNames.includes('last_login')) dbRun("ALTER TABLE users ADD COLUMN last_login TEXT");
  if (!colNames.includes('last_activity')) dbRun("ALTER TABLE users ADD COLUMN last_activity TEXT");
  if (!colNames.includes('is_active')) dbRun("ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1");
  if (!colNames.includes('password_hash')) dbRun("ALTER TABLE users ADD COLUMN password_hash TEXT");

  var teacherCols = dbAll("PRAGMA table_info('teachers')");
  var teacherColNames = teacherCols.map(function(r) { return r.name; });
  if (!teacherColNames.includes('jenis')) dbRun("ALTER TABLE teachers ADD COLUMN jenis TEXT DEFAULT 'wali_kelas'");
  if (!teacherColNames.includes('mapel_id')) dbRun("ALTER TABLE teachers ADD COLUMN mapel_id TEXT DEFAULT ''");
  if (!teacherColNames.includes('jumlah_siswa')) dbRun("ALTER TABLE teachers ADD COLUMN jumlah_siswa INTEGER DEFAULT 0");
}

function isLoginKeyValid(school) {
  if (!school || !school.login_key) return false;
  if (school.login_key_used) return false;
  if (!school.login_key_created_at) return false;
  var created = new Date(school.login_key_created_at);
  var now = new Date();
  var hours = (now - created) / (1000 * 60 * 60);
  if (hours > 24) return false;
  return true;
}

module.exports = { ensureAppData, getDefaultData, migrateSchema, isLoginKeyValid };
