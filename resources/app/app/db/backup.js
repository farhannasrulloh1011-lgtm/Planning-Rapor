const fs = require('fs');
const path = require('path');

const MAX_BACKUPS = 5;

function backupDatabase(dbPath) {
  if (!dbPath || !fs.existsSync(dbPath)) return;

  var backupDir = path.join(path.dirname(dbPath), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  var now = new Date();
  var timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0')
  ].join('-');
  var fileName = 'backup-' + timestamp + '.db';
  var backupPath = path.join(backupDir, fileName);

  fs.copyFileSync(dbPath, backupPath);
  cleanupOldBackups(backupDir, MAX_BACKUPS);
}

function cleanupOldBackups(backupDir, maxKeep) {
  if (!fs.existsSync(backupDir)) return;

  var files = fs.readdirSync(backupDir)
    .filter(function(f) { return f.startsWith('backup-') && f.endsWith('.db'); })
    .map(function(f) {
      var fullPath = path.join(backupDir, f);
      return { name: f, path: fullPath, mtime: fs.statSync(fullPath).mtimeMs };
    })
    .sort(function(a, b) { return b.mtime - a.mtime; });

  while (files.length > maxKeep) {
    var oldest = files.pop();
    try { fs.unlinkSync(oldest.path); } catch(e) {}
  }
}

module.exports = { backupDatabase, cleanupOldBackups };
