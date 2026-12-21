// Screenshots /design.html and checks the static route (incl. a path trick).
process.env.PORT = '8798';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.argv[2] || path.join(__dirname, '..');
const DATA = path.join(__dirname, '..', 'uidata-design');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require(path.join(__dirname, '..', 'server.js'));
const get = p => new Promise(r => http.get('http://127.0.0.1:8798' + p, res => { res.resume(); r(res.statusCode + ' ' + (res.headers['content-type'] || '')); }));
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  for (const p of ['/aero.css', '/design.html', '/art.js', '/art/..%2Fserver.js', '/art/x.svg', '/public/aero.css']) console.log(p, '->', await get(p));
  const errs = [];
  for (const [w, h, name] of [[1280, 2600, 'design-desktop'], [390, 3600, 'design-mobile']]) {
    const win = new BrowserWindow({ width: w, height: h, show: false, webPreferences: { offscreen: true } });
    win.webContents.on('console-message', e => { if (e.level === 'error') errs.push(e.message); });
    await win.loadURL('http://127.0.0.1:8798/design.html');
    await new Promise(r => setTimeout(r, 1200));
    fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG());
  }
  console.log('PAGE ERRORS:', errs.length ? errs : 'none');
  app.quit(); process.exit(0);
});
