// AeroChat desktop app: a window onto the AeroChat server, with a tray icon and notifications.
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, shell, nativeImage, dialog, powerMonitor, desktopCapturer } = require('electron');
const path = require('path');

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
let hosting = null; // the running chat server, when this PC is the host

// If this PC owns the host's Tailscale address, run the chat server inside the app.
async function maybeHost() {
  if (hosting || process.env.AEROCHAT_SERVER) return;
  let chat;
  try { chat = require(SERVER_JS); } catch { return; }
  if (!HOST_IP || !chat.tailscaleIPs().includes(HOST_IP)) return;
  const result = await chat.start({ dataDir: app.getPath('userData'), log: () => {} });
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
    if (perm === 'media') return cb(!(details.mediaTypes || []).includes('video'));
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

  // Links open in the real browser; the window itself never leaves the chat.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(SERVER) && !url.startsWith('file:')) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); }
  });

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
  if (hosting) items.push({ label: 'Hosting the chat for your friends', enabled: false }, { type: 'separator' });
  items.push({ label: hosting ? 'Quit (closes the chat for everyone)' : 'Quit', click: quitApp });
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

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
});
app.on('before-quit', () => { quitting = true; if (hosting) hosting.stop(); });
app.on('window-all-closed', () => {}); // stay in the tray
