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
    icon: path.join(__dirname, 'web', 'icon.png'),
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  // In dev, web files live in ../ ; in the packaged app they are in ./web
  const fs = require('fs');
  const packagedIndex = path.join(__dirname, 'web', 'index.html');
  const devIndex = path.join(__dirname, '..', 'index.html');
  win.loadFile(fs.existsSync(packagedIndex) ? packagedIndex : devIndex);
  win.setMenuBarVisibility(false);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
