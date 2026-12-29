// Collector's Demise desktop app (Steam): a window onto the live game at collectorsdemise.com.
// Updates published to the site reach players straight away. Without internet it shows an offline screen.
const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');

const HOME = 'https://collectorsdemise.com/';
const ALLOWED = h => h === 'collectorsdemise.com' || h.endsWith('.collectorsdemise.com') || h.endsWith('.supabase.co');
const statePath = () => path.join(app.getPath('userData'), 'window.json');

// Steam's Linux runtime (and the Steam Deck) can't start Chromium's setuid sandbox helper; the app only shows
// the game's own site, so it runs without it there
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');

if (!app.requestSingleInstanceLock()) app.quit();

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(statePath(), 'utf8'));
  } catch {
    return { width: 1280, height: 820 };
  }
}
function saveState(win) {
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(statePath(), JSON.stringify({ ...b, max: win.isMaximized(), full: win.isFullScreen() }));
  } catch {}
}

// Links to anything other than the game (Discord, itch.io, privacy pages elsewhere) open in the normal browser
function openOutside(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') shell.openExternal(url);
  } catch {}
}
const isGame = url => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ALLOWED(u.hostname);
  } catch {
    return false;
  }
};

let win;
function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    x: st.x,
    y: st.y,
    width: st.width || 1280,
    height: st.height || 820,
    minWidth: 380,
    minHeight: 600,
    title: "Collector's Demise",
    backgroundColor: '#0c0714',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: false, spellcheck: false },
  });
  if (st.max) win.maximize();
  if (st.full) win.setFullScreen(true);
  win.once('ready-to-show', () => win.show());
  // on a slow connection, show the (dark) window anyway rather than nothing at all
  setTimeout(() => win && !win.isDestroyed() && !win.isVisible() && win.show(), 2500);

  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file://') || isGame(url)) return;
    e.preventDefault();
    openOutside(url);
  });
  // no internet (or the site is unreachable): show the offline screen, which retries
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'));
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (input.key === 'F5' || ((process.platform === 'darwin' ? input.meta : input.control && !win.webContents.getURL().includes('/grave-six/')) &&
        input.key.toLowerCase() === 'r')) {
      win.webContents.reload();
      e.preventDefault();
    }
  });
  ['resize', 'move', 'close'].forEach(ev => win.on(ev, () => saveState(win)));
  win.loadURL(HOME);
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  // fullscreen, copying text, and holding the mouse in Grave Six; nothing else
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-sanitized-write' || perm === 'fullscreen' || perm === 'pointerLock'));
  session.defaultSession.setUserAgent(session.defaultSession.getUserAgent() + ' CollectorsDemiseDesktop/6.0');
  // macOS needs a menu for copy, paste and quit shortcuts; Windows and Linux get none
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: 'appMenu' },
        { role: 'editMenu' },
        { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }] },
        { role: 'windowMenu' },
      ]),
    );
  } else Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});
app.on('window-all-closed', () => app.quit());
