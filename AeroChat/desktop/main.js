// AeroChat desktop app: a window onto the AeroChat server, with a tray icon and notifications.
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, shell, nativeImage, dialog, powerMonitor, desktopCapturer } = require('electron');
const path = require('path');
const { isChat, isWeb, newer } = require('./links');

// The chat server: the host's PC, reachable from anywhere through Tailscale Funnel.
// HOST_IP is the host's Tailscale address, used only to tell whether this PC is the host.
// Can be overridden with AEROCHAT_SERVER.
const HOST_IP = process.env.AEROCHAT_HOST_IP || ''; // set only on a PC that should host
const REMOTE = process.env.AEROCHAT_SERVER || 'https://laptop-4cpp5lrv.tail93f07d.ts.net';
const LOCAL = 'http://127.0.0.1:8790';
let SERVER = REMOTE;

const ICON = path.join(__dirname, 'assets', 'icon.png');
const TRAY_ICON = path.join(__dirname, 'assets', 'tray.png');

// The chat server code ships inside the app; only the host PC runs it.
const SERVER_JS = app.isPackaged
  ? path.join(process.resourcesPath, 'server', 'server.js')
  : path.join(__dirname, '..', 'server.js');

let win = null, tray = null, quitting = false, toldAboutTray = false;
let hostError = false;

// Extras (from ChrisChat): movable windows. The media player and Bubble Pocket come with the page (public/pcextras.js). Every .js file in the mods folder is added to the
// chat page after it loads. They change only this window. The tray menu turns them off and on.
const fs = require('fs');
const MODS = app.isPackaged ? path.join(process.resourcesPath, 'mods') : path.join(__dirname, 'mods');
const SETTINGS = () => path.join(app.getPath('userData'), 'desktop-settings.json');
function readSettings() { try { return JSON.parse(fs.readFileSync(SETTINGS(), 'utf8')) || {}; } catch { return {}; } }
function saveSettings(patch) { try { fs.writeFileSync(SETTINGS(), JSON.stringify({ ...readSettings(), ...patch }, null, 2)); } catch { /* not saved: back on next time */ } }
const extrasOn = () => readSettings().extras !== false;
function addExtras() {
  if (!extrasOn() || !isChat(win.webContents.getURL(), SERVER)) return;
  let files = [];
  try { files = fs.readdirSync(MODS).filter(f => f.endsWith('.js')).sort(); } catch { return; }
  for (const f of files) {
    let code; try { code = fs.readFileSync(path.join(MODS, f), 'utf8'); } catch { continue; }
    win.webContents.executeJavaScript(code).catch(e => console.log(`Extra ${f} failed: ${e.message}`));
  }
}
let update = null; // { version }: a newer app is waiting on the server
let hosting = null; // the running chat server, when this PC is the host

// If this PC owns the host's Tailscale address, run the chat server inside the app.
async function maybeHost() {
  if (hosting || process.env.AEROCHAT_SERVER) return;
  let chat;
  try { chat = require(SERVER_JS); } catch { return; }
  if (!HOST_IP || !chat.tailscaleIPs().includes(HOST_IP)) return;
  let result;
  try { result = await chat.start({ dataDir: app.getPath('userData'), log: () => {} }); }
  catch (e) { // a damaged data file without a good copy: say so instead of starting an empty chat
    if (!hostError) { hostError = true; dialog.showErrorBox('AeroChat can’t host the chat', e.message); }
    return;
  }
  hosting = result;
  SERVER = LOCAL; // talk to our own server directly
  if (result.failed.length) console.log('Chat server already running elsewhere on this PC; using it.');
  updateTray();
  if (win) loadChat();
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', showWindow);
app.setAppUserModelId('com.aerochat.desktop');

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function loadChat() {
  win.loadURL(SERVER).catch(() => {});
}

function createWindow() {
  win = new BrowserWindow({
    width: 1120, height: 740, minWidth: 760, minHeight: 520,
    title: 'AeroChat',
    icon: ICON,
    backgroundColor: '#6cc3f2',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);

  // Voice calls need the microphone; allow it (audio only) for the chat page, nothing else changes.
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb, details) => {
    if (!isChat(details.requestingUrl || _wc.getURL(), SERVER) && !(perm === 'fullscreen')) return cb(false); // embedded pages (YouTube) may only go full screen
    if (perm === 'media') return cb(true); // the microphone, and the camera for video calls
    cb(true);
  });
  // Screen sharing: the page shows its own picker (aero:sources), names the pick (aero:pick), then asks for the screen.
  win.webContents.session.setDisplayMediaRequestHandler(async (_req, cb) => {
    const id = pickedSource; pickedSource = null;
    try {
      const src = id && (await desktopCapturer.getSources({ types: ['screen', 'window'] })).find(x => x.id === id);
      if (src) return cb({ video: src });
    } catch { /* fall through */ }
    cb({});
  });
  win.once('ready-to-show', () => win.show());

  // Server unreachable: show the friendly offline page instead of an error.
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3) return; // -3 = aborted (normal during navigation)
    win.loadFile(path.join(__dirname, 'offline.html'), { query: { server: SERVER } });
  });

  win.webContents.on('dom-ready', addExtras);

  // Links open in the real browser; the window itself never leaves the chat.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWeb(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  const stay = (e, url) => { if (!isChat(url, SERVER)) { e.preventDefault(); if (isWeb(url)) shell.openExternal(url); } }; // offline.html reaches the chat through aero:retry
  win.webContents.on('will-navigate', stay);
  win.webContents.on('will-redirect', (e, url, _inPlace, isMain) => { if (isMain) stay(e, url); });

  win.on('focus', () => win.flashFrame(false));

  // Closing the window keeps AeroChat in the tray, like the classic messengers.
  win.on('close', e => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!toldAboutTray && Notification.isSupported()) {
      toldAboutTray = true;
      new Notification({ title: 'AeroChat is still running', body: 'It’s down in the tray by the clock. Right-click it to quit.', icon: ICON, silent: true }).show();
    }
  });

  loadChat();
}

function updateTray() {
  if (!tray) return;
  const items = [
    { label: 'Open AeroChat', click: showWindow },
    { label: 'Reconnect', click: () => { showWindow(); loadChat(); } },
    { type: 'separator' },
  ];
  if (update) items.push({ label: `Get the new version (${update.version})`, click: getUpdate }, { type: 'separator' });
  items.push({ label: 'Extras: movable windows', type: 'checkbox', checked: extrasOn(), click: m => { saveSettings({ extras: m.checked }); showWindow(); loadChat(); } }, { type: 'separator' });
  if (hosting) items.push({ label: 'Hosting the chat for your friends', enabled: false }, { type: 'separator' });
  items.push({ label: hosting ? 'Quit (closes the chat for everyone)' : 'Quit', click: quitApp });
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

// A newer app on the server? Tell the person once per version and put it in the tray menu. They download and run it themselves:
// the installer isn't signed, so nothing installs without them.
async function checkUpdate() {
  try {
    const r = await fetch(SERVER + '/app/latest.json', { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return;
    const d = await r.json();
    if (!newer(d.version, app.getVersion()) || (update && update.version === d.version)) return;
    update = { version: d.version };
    updateTray();
    if (Notification.isSupported()) {
      const n = new Notification({ title: `AeroChat ${d.version} is out`, body: 'Click to download it, then run it. You stay signed on.', icon: ICON, silent: true });
      n.on('click', getUpdate);
      n.show();
    }
  } catch { /* offline: next time */ }
}
function getUpdate() { shell.openExternal(SERVER + '/app/AeroChat-Setup.exe'); }

function quitApp() {
  if (hosting && hosting.online() > 1) {
    const choice = dialog.showMessageBoxSync({
      type: 'question', buttons: ['Quit', 'Cancel'], defaultId: 1, cancelId: 1,
      title: 'AeroChat', icon: ICON,
      message: `${hosting.online() - 1} other ${hosting.online() === 2 ? 'person is' : 'people are'} still chatting.`,
      detail: 'Quitting closes the chat for everyone.',
    });
    if (choice !== 0) return;
  }
  quitting = true;
  app.quit();
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
  tray.setToolTip('AeroChat');
  updateTray();
  tray.on('click', () => (win.isVisible() && win.isFocused() ? win.hide() : showWindow()));
}

// From the page: something arrived. Flash the taskbar button and, for IMs, pop a notification.
ipcMain.on('aero:notify', (_e, d) => {
  if (!win || (win.isVisible() && win.isFocused())) return;
  win.flashFrame(true);
  if (d && (d.kind === 'im' || d.kind === 'alert') && Notification.isSupported()) {
    const title = d.kind === 'im' ? `IM from ${String(d.from).slice(0, 40)}` : String(d.from).slice(0, 60);
    const n = new Notification({ title, body: String(d.text).slice(0, 200), icon: ICON, silent: true });
    n.on('click', showWindow);
    n.show();
  }
});
ipcMain.on('aero:unread', (_e, count) => {
  if (tray) tray.setToolTip(count > 0 ? `AeroChat (${count} new)` : 'AeroChat');
});
ipcMain.on('aero:retry', loadChat);
let pickedSource = null;
ipcMain.handle('aero:sources', async () => (await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } }))
  .map(x => ({ id: x.id, name: x.name, thumb: x.thumbnail.toDataURL() })));
ipcMain.handle('aero:pick', (_e, id) => { pickedSource = String(id || ''); return true; });
ipcMain.handle('aero:idle', () => powerMonitor.getSystemIdleTime()); // seconds since last keyboard/mouse use anywhere

app.whenReady().then(async () => {
  await maybeHost();
  createWindow();
  createTray();
  // Tailscale may connect after the app starts: keep checking whether we are the host.
  setInterval(maybeHost, 30000);
  if (process.platform === 'win32') { setTimeout(checkUpdate, 20000); setInterval(checkUpdate, 6 * 3600000); }
});
app.on('before-quit', () => { quitting = true; if (hosting) hosting.stop(); });
app.on('window-all-closed', () => {}); // stay in the tray
