const { dbRun, dbGet, dbAll, genId } = require('./core');

// ---- Users ----
function getUsersBySchool(schoolId, role) {
  if (role) return dbAll('SELECT * FROM users WHERE school_id = ? AND role = ? AND is_active = 1 ORDER BY display_name', [schoolId, role]);
  return dbAll('SELECT * FROM users WHERE school_id = ? AND is_active = 1 ORDER BY role, display_name', [schoolId]);
}

// ---- Activity Log ----
function addActivityLog(schoolId, userId, action, detail) {
  const id = genId();
  dbRun('INSERT INTO activity_log (id, school_id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, schoolId, userId, action, JSON.stringify(detail || {}), new Date().toISOString()]);
}

function getActivityLog(schoolId, limit) {
  return dbAll('SELECT al.*, u.display_name, u.username, u.role FROM activity_log al JOIN users u ON al.user_id = u.id WHERE al.school_id = ? ORDER BY al.created_at DESC LIMIT ?',
    [schoolId, limit || 100]);
}

// ---- Deadlines ----
function getDeadlines(schoolId) {
  return dbAll('SELECT * FROM deadlines WHERE school_id = ? ORDER BY tenggat ASC', [schoolId]);
}

function addDeadline(schoolId, data) {
  const id = genId();
  dbRun('INSERT INTO deadlines (id, school_id, semester, tahun_ajaran, jenis, mapel_id, kelas, tenggat, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, schoolId, data.semester || '', data.tahun_ajaran || '', data.jenis, data.mapel_id || '', data.kelas || '', data.tenggat, data.created_by || '', new Date().toISOString()]);
  return id;
}

function deleteDeadline(id) {
  dbRun('DELETE FROM deadlines WHERE id = ?', [id]);
}

// ---- Grade Undo ----
function getLastUndoableGradeActivity(schoolId) {
  var sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  return dbGet(
    "SELECT al.*, u.display_name, u.username FROM activity_log al JOIN users u ON al.user_id = u.id WHERE al.school_id = ? AND al.action = 'save_nilai' AND al.created_at >= ? AND (json_extract(al.detail, '$.undone_at') IS NULL) ORDER BY al.created_at DESC LIMIT 1",
    [schoolId, sixHoursAgo]
  );
}

function getGradeUndoHistory(schoolId, limit) {
  var sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  return dbAll(
    "SELECT al.*, u.display_name, u.username, u.role FROM activity_log al JOIN users u ON al.user_id = u.id WHERE al.school_id = ? AND al.action = 'save_nilai' AND al.created_at >= ? ORDER BY al.created_at DESC LIMIT ?",
    [schoolId, sixHoursAgo, limit || 10]
  );
}

function markActivityUndone(activityId) {
  var detail = dbGet('SELECT detail FROM activity_log WHERE id = ?', [activityId]);
  if (!detail) return;
  var d = {};
  try { d = JSON.parse(detail.detail); } catch(e) {}
  d.undone_at = new Date().toISOString();
  dbRun('UPDATE activity_log SET detail = ? WHERE id = ?', [JSON.stringify(d), activityId]);
}

module.exports = {
  getUsersBySchool, addActivityLog, getActivityLog,
  getDeadlines, addDeadline, deleteDeadline,
  getLastUndoableGradeActivity, getGradeUndoHistory, markActivityUndone
};
