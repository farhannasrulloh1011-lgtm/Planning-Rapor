const { dbRun, dbGet, dbAll, genId } = require('./core');

function getSubjects(schoolId) {
  return dbAll('SELECT * FROM subjects WHERE school_id = ? ORDER BY id', [schoolId]);
}

function getSubjectById(id) {
  return dbGet('SELECT * FROM subjects WHERE id = ?', [id]);
}

function createSubject(schoolId, data) {
  const id = genId();
  dbRun('INSERT INTO subjects (id, school_id, nama, kkm, kelompok, guru_id) VALUES (?,?,?,?,?,?)',
    [id, schoolId, data.nama || '', data.kkm || 70, data.kelompok || 'A', data.guruId || '']);
  return id;
}

function updateSubject(id, data) {
  const sets = [];
  const params = [];
  if (data.nama !== undefined) { sets.push('nama = ?'); params.push(data.nama); }
  if (data.kkm !== undefined) { sets.push('kkm = ?'); params.push(data.kkm); }
  if (data.kelompok !== undefined) { sets.push('kelompok = ?'); params.push(data.kelompok); }
  if (data.guruId !== undefined) { sets.push('guru_id = ?'); params.push(data.guruId); }
  if (!sets.length) return;
  sets.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(id);
  dbRun('UPDATE subjects SET ' + sets.join(', ') + ' WHERE id = ?', params);
}

function deleteSubject(id) {
  dbRun('DELETE FROM grade_entries WHERE grade_id IN (SELECT id FROM grades WHERE mapel_id = ?)', [id]);
  dbRun('DELETE FROM grade_entries_backup WHERE grade_id IN (SELECT id FROM grades WHERE mapel_id = ?)', [id]);
  dbRun('DELETE FROM grades WHERE mapel_id = ?', [id]);
  dbRun('DELETE FROM subjects WHERE id = ?', [id]);
}

module.exports = {
  getSubjects, getSubjectById, createSubject, updateSubject, deleteSubject
};
