const {
  dbRun, dbGet, persistDb, addActivityLog,
  getLastUndoableGradeActivity, getGradeUndoHistory, markActivityUndone,
  getGrade, getGradeEntries, setGradeEntries
} = require('../db');
const { loginRequired } = require('../middleware');

module.exports = function(app) {

  // ==============================
  // GET /api/grades/undo-history
  // ==============================
  app.get('/api/grades/undo-history', loginRequired, (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var history = getGradeUndoHistory(schoolId, 10);
      var parsed = history.map(function(h) {
        var detail = {};
        try { detail = JSON.parse(h.detail); } catch(e) {}
        return {
          id: h.id,
          user: h.display_name || h.username,
          user_role: h.role,
          created_at: h.created_at,
          undone_at: detail.undone_at || null,
          grades_count: (detail.grades || []).length,
          grades_summary: (detail.grades || []).map(function(g) {
            return { siswa_id: g.siswa_id, mapel_id: g.mapel_id, jenis: g.jenis };
          })
        };
      });
      res.json({ history: parsed });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==============================
  // POST /api/grades/undo
  // ==============================
  app.post('/api/grades/undo', loginRequired, (req, res) => {
    try {
      var schoolId = req.session.schoolId;
      var userId = res.locals.user.id;

      var activity = getLastUndoableGradeActivity(schoolId);
      if (!activity) {
        return res.status(404).json({ ok: false, error: 'Tidak ada aksi yang bisa di-undo (sudah lebih dari 6 jam atau tidak ada perubahan nilai)' });
      }

      var detail = {};
      try { detail = JSON.parse(activity.detail); } catch(e) {}
      var grades = detail.grades || [];

      if (!grades.length) {
        return res.status(400).json({ ok: false, error: 'Data aksi tidak valid' });
      }

      var restored = [];
      grades.forEach(function(g) {
        var previousValues = g.previous_values || [];
        if (previousValues.length && g.grade_id) {
          setGradeEntries(g.grade_id, schoolId, previousValues);
          restored.push({
            grade_id: g.grade_id,
            siswa_id: g.siswa_id,
            mapel_id: g.mapel_id,
            jenis: g.jenis,
            restored_values: previousValues
          });
        }
      });

      markActivityUndone(activity.id);

      addActivityLog(schoolId, userId, 'undo_nilai', {
        restored_from: activity.id,
        restored_by: res.locals.user.username,
        grades: restored
      });

      persistDb();

      var remaining = getLastUndoableGradeActivity(schoolId);
      res.json({
        ok: true,
        restored: restored,
        remaining_undos: remaining ? 1 : 0,
        message: 'Berhasil memulihkan ' + restored.length + ' data nilai'
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });
};
