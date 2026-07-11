const fs = require('fs');
const path = require('path');
const { getDb, setDb, getDbPath, setDbPath, getSQL, setSQL } = require('./core');

function setSqlJs(sqlJs) {
  setSQL(sqlJs);
}

function initDatabase(dbPath) {
  setDbPath(dbPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const SQL = getSQL();
  if (fs.existsSync(dbPath)) {
    setDb(new SQL.Database(fs.readFileSync(dbPath)));
  } else {
    setDb(new SQL.Database());
  }

  const { createOriginalTables, createNormalizedTables, createMigrationTable } = require('./schema');
  const { migrateSchema } = require('./helpers');
  const { migrateToNormalized, migrateToFullyNormalized } = require('./migration');
  const { persistDb } = require('./core');

  createOriginalTables();
  createNormalizedTables();
  createMigrationTable();
  migrateSchema();
  migrateToNormalized();
  migrateToFullyNormalized();
  persistDb();
}

module.exports = {
  setSqlJs, initDatabase,

  // Core
  ...require('./core'),

  // Helpers
  ...require('./helpers'),

  // Schema
  ...require('./schema'),

  // Migration
  ...require('./migration'),

  // Students
  ...require('./students'),

  // Teachers
  ...require('./teachers'),

  // Subjects
  ...require('./subjects'),

  // Grades + Grade Entries + Extracurriculars
  ...require('./grades'),

  // Sync
  ...require('./sync'),

  // Auth (Users + Activity Log + Deadlines)
  ...require('./auth'),

  // Backup
  ...require('./backup')
};
