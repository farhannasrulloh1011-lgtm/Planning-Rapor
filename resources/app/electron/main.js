const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');

var mainWindow = null;
var server = null;
var SERVER_PORT = 3000;

function startServer() {
  return new Promise(function(resolve, reject) {
    const serverModule = require('../server');
    serverModule.startServer({ port: SERVER_PORT, silent: true }).then(function(result) {
      server = result.server;
      resolve();
    }).catch(reject);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Planning Rapor 26/27',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  mainWindow.setMenu(null);
  mainWindow.loadURL('http://localhost:' + SERVER_PORT);
  mainWindow.on('closed', function() {
    mainWindow = null;
  });
}

app.whenReady().then(function() {
  startServer().then(function() {
    createWindow();
  }).catch(function(err) {
    dialog.showErrorBox('Gagal Memulai Server', err && err.stack ? err.stack : String(err));
    app.quit();
  });
});

app.on('window-all-closed', function() {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', function() {
  if (mainWindow === null) createWindow();
});

app.on('before-quit', function() {
  if (server) {
    server.close();
    server = null;
  }
});
