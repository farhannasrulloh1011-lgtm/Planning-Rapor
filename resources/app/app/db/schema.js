const { dbRun, dbGet, dbAll } = require('./core');

function createOriginalTables() {
  const { getDb } = require('./core');
  const db = getDb();

  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');

  db.run(`CREATE TABLE IF NOT EXISTS schools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    address TEXT DEFAULT '',
    kepala_sekolah TEXT DEFAULT '',
    login_key TEXT DEFAULT '',
    login_key_created_at TEXT DEFAULT '',
    login_key_used INTEGER DEFAULT 0,
    app_data TEXT DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    display_name TEXT DEFAULT '',
    role TEXT DEFAULT 'operator' CHECK(role IN ('operator', 'guru', 'kepsek')),
    guru_access TEXT DEFAULT '{}',
    last_login TEXT,
    last_activity TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run('CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)');
  db.run('CREATE INDEX IF NOT EXISTS idx_users_role ON users(school_id, role)');

  db.run(`CREATE TABLE IF NOT EXISTS deadlines (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    semester TEXT DEFAULT '',
    tahun_ajaran TEXT DEFAULT '',
    jenis TEXT NOT NULL,
    mapel_id TEXT DEFAULT '',
    kelas TEXT DEFAULT '',
    tenggat TEXT NOT NULL,
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run('CREATE INDEX IF NOT EXISTS idx_deadlines_school ON deadlines(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_activity_school ON activity_log(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_log(school_id, action)');
}

function createNormalizedTables() {
  const { getDb } = require('./core');
  const db = getDb();

  db.run(`CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    nama TEXT NOT NULL DEFAULT '',
    nis TEXT DEFAULT '',
    nisn TEXT DEFAULT '',
    kelas TEXT DEFAULT '',
    jk TEXT DEFAULT '' CHECK(jk IN ('L', 'P', '')),
    tempat_lahir TEXT DEFAULT '',
    tgl_lahir TEXT DEFAULT '',
    agama TEXT DEFAULT '',
    alamat TEXT DEFAULT '',
    ayah TEXT DEFAULT '',
    ibu TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_students_kelas ON students(school_id, kelas)');
  db.run('CREATE INDEX IF NOT EXISTS idx_students_nis ON students(school_id, nis)');
  db.run('CREATE INDEX IF NOT EXISTS idx_students_nisn ON students(school_id, nisn)');

  db.run(`CREATE TABLE IF NOT EXISTS teachers (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    nama TEXT NOT NULL DEFAULT '',
    nip TEXT DEFAULT '',
    wali_kelas INTEGER DEFAULT 0,
    jenis TEXT DEFAULT 'wali_kelas' CHECK(jenis IN ('wali_kelas', 'guru_mapel')),
    mapel_id TEXT DEFAULT '',
    jumlah_siswa INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_teachers_school ON teachers(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_teachers_jenis ON teachers(school_id, jenis)');

  db.run(`CREATE TABLE IF NOT EXISTS teacher_kelas (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    kelas TEXT NOT NULL,
    UNIQUE(teacher_id, kelas)
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_teacher_kelas_teacher ON teacher_kelas(teacher_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_teacher_kelas_kelas ON teacher_kelas(kelas)');

  db.run(`CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    nama TEXT NOT NULL DEFAULT '',
    kkm INTEGER DEFAULT 70,
    kelompok TEXT DEFAULT 'A' CHECK(kelompok IN ('A', 'B', 'C')),
    guru_id TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_subjects_school ON subjects(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_subjects_guru ON subjects(school_id, guru_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_subjects_kelompok ON subjects(school_id, kelompok)');

  db.run(`CREATE TABLE IF NOT EXISTS grades (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    siswa_id TEXT NOT NULL,
    mapel_id TEXT NOT NULL,
    jenis TEXT NOT NULL CHECK(jenis IN ('harian', 'pts', 'pas')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(school_id, siswa_id, mapel_id, jenis)
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_grades_school ON grades(school_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_grades_siswa ON grades(school_id, siswa_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_grades_mapel ON grades(school_id, mapel_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_grades_jenis ON grades(school_id, jenis)');

  db.run(`CREATE TABLE IF NOT EXISTS grade_entries (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    grade_id TEXT NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL DEFAULT 0,
    nilai REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_grade_entries_grade ON grade_entries(grade_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_grade_entries_school ON grade_entries(school_id)');

  db.run(`CREATE TABLE IF NOT EXISTS grade_entries_backup (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    grade_id TEXT NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL DEFAULT 0,
    nilai REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_grade_entries_bak_grade ON grade_entries_backup(grade_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_grade_entries_bak_school ON grade_entries_backup(school_id)');

  db.run(`CREATE TABLE IF NOT EXISTS extracurriculars (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    nama TEXT NOT NULL DEFAULT '',
    nilai TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_extracurriculars_school ON extracurriculars(school_id)');
}

function createMigrationTable() {
  const { getDb } = require('./core');
  const db = getDb();

  db.run(`CREATE TABLE IF NOT EXISTS _migration (
    key TEXT PRIMARY KEY,
    value TEXT,
    migrated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
}

function isNormalized() {
  const row = dbGet("SELECT value FROM _migration WHERE key = 'normalized'");
  return row && row.value === 'true';
}

function markNormalized() {
  dbRun("INSERT OR REPLACE INTO _migration (key, value, migrated_at) VALUES ('normalized', 'true', ?)",
    [new Date().toISOString()]);
}

function isFullyNormalized() {
  const row = dbGet("SELECT value FROM _migration WHERE key = 'fully_normalized'");
  return row && row.value === 'true';
}

function markFullyNormalized() {
  dbRun("INSERT OR REPLACE INTO _migration (key, value, migrated_at) VALUES ('fully_normalized', 'true', ?)",
    [new Date().toISOString()]);
}

module.exports = {
  createOriginalTables, createNormalizedTables, createMigrationTable,
  isNormalized, markNormalized, isFullyNormalized, markFullyNormalized
};
