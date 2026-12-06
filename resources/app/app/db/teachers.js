const { dbRun, dbGet, dbAll, genId } = require('./core');

function getTeachers(schoolId) {
  var teachers = dbAll('SELECT * FROM teachers WHERE school_id = ? ORDER BY nama', [schoolId]);
  teachers.forEach(function(t) {
    var kelasRows = dbAll('SELECT kelas FROM teacher_kelas WHERE teacher_id = ?', [t.id]);
    t.kelas = kelasRows.map(function(r) { return r.kelas; }).join(',');
  });
  return teachers;
}

function getTeacherById(id) {
  var t = dbGet('SELECT * FROM teachers WHERE id = ?', [id]);
  if (t) {
    var kelasRows = dbAll('SELECT kelas FROM teacher_kelas WHERE teacher_id = ?', [id]);
    t.kelas = kelasRows.map(function(r) { return r.kelas; }).join(',');
  }
  return t;
}

function createTeacher(schoolId, data) {
  const id = data.id || genId();
  dbRun('INSERT INTO teachers (id, school_id, nama, nip, wali_kelas, jenis, mapel_id, jumlah_siswa) VALUES (?,?,?,?,?,?,?,?)',
    [id, schoolId, data.nama || '', data.nip || '', data.waliKelas ? 1 : 0, data.jenis || 'wali_kelas', data.mapelId || '', parseInt(data.jumlahSiswa) || 0]);
  if (data.kelas) {
    var kelasArr = String(data.kelas).split(',').map(function(k) { return k.trim(); }).filter(Boolean);
    kelasArr.forEach(function(k) {
      dbRun('INSERT OR IGNORE INTO teacher_kelas (id, teacher_id, kelas) VALUES (?,?,?)',
        [genId(), id, k]);
    });
  }
  return id;
}

function updateTeacher(id, data) {
  const sets = [];
  const params = [];
  if (data.nama !== undefined) { sets.push('nama = ?'); params.push(data.nama); }
  if (data.nip !== undefined) { sets.push('nip = ?'); params.push(data.nip); }
  if (data.waliKelas !== undefined) { sets.push('wali_kelas = ?'); params.push(data.waliKelas ? 1 : 0); }
  if (data.jenis !== undefined) { sets.push('jenis = ?'); params.push(data.jenis); }
  if (data.mapelId !== undefined) { sets.push('mapel_id = ?'); params.push(data.mapelId); }
  if (data.jumlahSiswa !== undefined) { sets.push('jumlah_siswa = ?'); params.push(parseInt(data.jumlahSiswa) || 0); }
  if (!sets.length) return;
  sets.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(id);
  dbRun('UPDATE teachers SET ' + sets.join(', ') + ' WHERE id = ?', params);

  if (data.kelas !== undefined) {
    dbRun('DELETE FROM teacher_kelas WHERE teacher_id = ?', [id]);
    var kelasArr = String(data.kelas).split(',').map(function(k) { return k.trim(); }).filter(Boolean);
    kelasArr.forEach(function(k) {
      dbRun('INSERT OR IGNORE INTO teacher_kelas (id, teacher_id, kelas) VALUES (?,?,?)',
        [genId(), id, k]);
    });
  }
}

function deleteTeacher(id) {
  dbRun('DELETE FROM teacher_kelas WHERE teacher_id = ?', [id]);
  dbRun('DELETE FROM teachers WHERE id = ?', [id]);
}

module.exports = {
  getTeachers, getTeacherById, createTeacher, updateTeacher, deleteTeacher
};
