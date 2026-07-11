const createPageRoutes = require('./index');
const createAuthRoutes = require('./auth');
const createDataRoutes = require('./data');
const createManagementRoutes = require('./management');
const createUndoRoutes = require('./undo');

function createRouter(app) {
  createAuthRoutes(app);
  createDataRoutes(app);
  createManagementRoutes(app);
  createUndoRoutes(app);
  createPageRoutes(app);
}

module.exports = { createRouter };
