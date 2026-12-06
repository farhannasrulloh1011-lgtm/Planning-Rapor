const { dbRun, dbGet, dbAll, genId } = require('./core');

function getStudents(schoolId, filters) {
  let sql = 'SELECT * FROM students WHERE school_id = ?';
  const params = [schoolId];
  if (filters && filters.kelas) {
    sql += ' AND kelas = ?';
    params.push(filters.kelas);
  }
  sql += ' ORDER BY kelas, nama';
  return dbAll(sql, params);
}

function getStudentById(id) {
  return dbGet('SELECT * FROM students WHERE id = ?', [id]);
}

function createStudent(schoolId, data) {
  const id = data.id || genId();
  dbRun('INSERT INTO students (id, school_id, nama, nis, nisn, kelas, jk, tempat_lahir, tgl_lahir, agama, alamat, ayah, ibu) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    [id, schoolId, data.nama || '', data.nis || '', data.nisn || '', data.kelas || '', data.jk || '', data.tempatLahir || '', data.tglLahir || '', data.agama || '', data.alamat || '', data.ayah || '', data.ibu || '']);
  return id;
}

function updateStudent(id, data) {
  const sets = [];
  const params = [];
  const fields = { nama: 'nama', nis: 'nis', nisn: 'nisn', kelas: 'kelas', jk: 'jk', tempatLahir: 'tempat_lahir', tglLahir: 'tgl_lahir', agama: 'agama', alamat: 'alamat', ayah: 'ayah', ibu: 'ibu' };
  Object.keys(fields).forEach(function(key) {
    if (data[key] !== undefined) {
      sets.push(fields[key] + ' = ?');
      params.push(data[key]);
    }
  });
  if (!sets.length) return;
  sets.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(id);
  dbRun('UPDATE students SET ' + sets.join(', ') + ' WHERE id = ?', params);
}

function deleteStudent(id) {
  dbRun('DELETE FROM grade_entries WHERE grade_id IN (SELECT id FROM grades WHERE siswa_id = ?)', [id]);
  dbRun('DELETE FROM grade_entries_backup WHERE grade_id IN (SELECT id FROM grades WHERE siswa_id = ?)', [id]);
  dbRun('DELETE FROM grades WHERE siswa_id = ?', [id]);
  dbRun('DELETE FROM students WHERE id = ?', [id]);
}

function deleteAllStudents(schoolId) {
  dbRun('DELETE FROM grade_entries WHERE school_id = ?', [schoolId]);
  dbRun('DELETE FROM grade_entries_backup WHERE school_id = ?', [schoolId]);
  dbRun('DELETE FROM grades WHERE school_id = ?', [schoolId]);
  dbRun('DELETE FROM students WHERE school_id = ?', [schoolId]);
}

module.exports = {
  getStudents, getStudentById, createStudent, updateStudent,
  deleteStudent, deleteAllStudents
};
