const { dbRun, dbGet, dbAll, genId } = require('./core');

// ============================
// Grades CRUD
// ============================

function getGrade(schoolId, siswaId, mapelId, jenis) {
  return dbGet('SELECT * FROM grades WHERE school_id = ? AND siswa_id = ? AND mapel_id = ? AND jenis = ?',
    [schoolId, siswaId, mapelId, jenis]);
}

function getOrCreateGrade(schoolId, siswaId, mapelId, jenis) {
  let g = getGrade(schoolId, siswaId, mapelId, jenis);
  if (!g) {
    const id = genId();
    dbRun('INSERT INTO grades (id, school_id, siswa_id, mapel_id, jenis) VALUES (?,?,?,?,?)',
      [id, schoolId, siswaId, mapelId, jenis]);
    g = getGrade(schoolId, siswaId, mapelId, jenis);
  }
  return g;
}

function getGradesBySchool(schoolId) {
  return dbAll('SELECT * FROM grades WHERE school_id = ?', [schoolId]);
}

function getGradesByGuru(schoolId, guruId) {
  return dbAll('SELECT g.* FROM grades g JOIN subjects s ON g.mapel_id = s.id WHERE g.school_id = ? AND s.guru_id = ?',
    [schoolId, guruId]);
}

function deleteGradesByMapel(mapelId) {
  dbRun('DELETE FROM grade_entries WHERE grade_id IN (SELECT id FROM grades WHERE mapel_id = ?)', [mapelId]);
  dbRun('DELETE FROM grade_entries_backup WHERE grade_id IN (SELECT id FROM grades WHERE mapel_id = ?)', [mapelId]);
  dbRun('DELETE FROM grades WHERE mapel_id = ?', [mapelId]);
}

// ============================
// Grade Entries CRUD
// ============================

function getGradeEntries(gradeId) {
  const entries = dbAll('SELECT * FROM grade_entries WHERE grade_id = ? ORDER BY idx', [gradeId]);
  return entries.map(function(e) { return e.nilai; });
}

function setGradeEntries(gradeId, schoolId, values) {
  dbRun('DELETE FROM grade_entries WHERE grade_id = ?', [gradeId]);
  (values || []).forEach(function(v, idx) {
    dbRun('INSERT INTO grade_entries (id, school_id, grade_id, idx, nilai) VALUES (?,?,?,?,?)',
      [genId(), schoolId, gradeId, idx, v]);
  });
}

function getGradeBackup(gradeId) {
  const entries = dbAll('SELECT * FROM grade_entries_backup WHERE grade_id = ? ORDER BY idx', [gradeId]);
  return entries.map(function(e) { return e.nilai; });
}

function setGradeBackup(gradeId, schoolId, values) {
  dbRun('DELETE FROM grade_entries_backup WHERE grade_id = ?', [gradeId]);
  (values || []).forEach(function(v, idx) {
    dbRun('INSERT INTO grade_entries_backup (id, school_id, grade_id, idx, nilai) VALUES (?,?,?,?,?)',
      [genId(), schoolId, gradeId, idx, v]);
  });
}

// ============================
// Extracurriculars CRUD
// ============================

function getExtracurriculars(schoolId) {
  return dbAll('SELECT * FROM extracurriculars WHERE school_id = ? ORDER BY nama', [schoolId]);
}

function createExtracurricular(schoolId, data) {
  const id = genId();
  dbRun('INSERT INTO extracurriculars (id, school_id, nama, nilai) VALUES (?,?,?,?)',
    [id, schoolId, data.nama || '', data.nilai || '']);
  return id;
}

function deleteExtracurricular(id) {
  dbRun('DELETE FROM extracurriculars WHERE id = ?', [id]);
}

module.exports = {
  getGrade, getOrCreateGrade, getGradesBySchool, getGradesByGuru, deleteGradesByMapel,
  getGradeEntries, setGradeEntries, getGradeBackup, setGradeBackup,
  getExtracurriculars, createExtracurricular, deleteExtracurricular
};
