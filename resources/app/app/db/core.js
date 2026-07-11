const fs = require('fs');
const crypto = require('crypto');
const { backupDatabase } = require('./backup');

let db = null;
let DB_PATH = null;
let SQL = null;

function dbRun(sql, params) {
  if (params && params.length) db.run(sql, params);
  else db.run(sql);
}

function dbGet(sql, params) {
  const stmt = db.prepare(sql);
  if (params) stmt.bind(params);
  const has = stmt.step();
  const row = has ? stmt.getAsObject() : undefined;
  stmt.free();
  return row;
}

function dbAll(sql, params) {
  const stmt = db.prepare(sql);
  if (params) stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function persistDb() {
  if (!db || !DB_PATH) return;
  const data = db.export();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, Buffer.from(data));
  fs.renameSync(tmp, DB_PATH);
  try { backupDatabase(DB_PATH); } catch(e) {}
}

function genId() {
  return crypto.randomUUID().slice(0, 12);
}

function getDb() { return db; }
function setDb(val) { db = val; }
function getDbPath() { return DB_PATH; }
function setDbPath(val) { DB_PATH = val; }
function getSQL() { return SQL; }
function setSQL(val) { SQL = val; }

module.exports = {
  dbRun, dbGet, dbAll, persistDb, genId,
  getDb, setDb, getDbPath, setDbPath, getSQL, setSQL
};
