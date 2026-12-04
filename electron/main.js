// Rock's Phone — Electron desktop wrapper (Windows / Linux / Mac)
// Loads the local shop app (index.html) in a desktop window. No server needed.
// Run:  cd electron && npm install && npm start
// Build a Windows installer (unsigned, unless you add a code-signing cert):
//   npm run build:win   -> dist/ (a .exe setup, unsigned)
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800,
    title: "Rock's Phone — إدارة المحل",
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  win.setMenuBarVisibility(false);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
