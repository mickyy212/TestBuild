// Renders the art library gallery on /design.html: counts art, checks no fallback fired and no
// duplicate gradient ids, then screenshots the gallery (desktop + mobile).
process.env.PORT = '8797';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || path.join(__dirname, '..');
const DATA = path.join(__dirname, '..', 'uidata-art');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require(path.join(__dirname, '..', 'server.js'));
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const errs = [];
  for (const [w, name] of [[1280, 'art-desktop'], [390, 'art-mobile']]) {
    const win = new BrowserWindow({ width: w, height: 900, show: false, webPreferences: { offscreen: true } });
    win.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') errs.push(e.message); });
    await win.loadURL('http://127.0.0.1:8797/design.html');
    await new Promise(r => setTimeout(r, 800));
    const info = await win.webContents.executeJavaScript(`(() => {
      const sec = document.getElementById('art'), svgs = [...sec.querySelectorAll('svg.art')];
      const ids = [...document.querySelectorAll('[id]')].map(e => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
      const empty = svgs.filter(s => { const b = s.getBBox(); return !(b.width > 0 && b.height > 0); }).map(s => s.getAttribute('aria-label'));
      const broken = [...sec.querySelectorAll('[fill^="url(#"],[stroke^="url(#"],[filter^="url(#"],[clip-path^="url(#"]')].flatMap(e => ['fill','stroke','filter','clip-path'].map(a => (e.getAttribute(a) || '').match(/^url\\(#(.+)\\)$/)).filter(Boolean).map(m => m[1])).filter(id => !document.getElementById(id));
      const r = sec.getBoundingClientRect();
      return { svgs: svgs.length, fallbacks: sec.querySelectorAll('.art-fb').length, dupIds: [...new Set(dup)].slice(0, 5), empty, broken: [...new Set(broken)].slice(0, 8), top: Math.round(r.top + scrollY), height: Math.round(r.height) };
    })()`);
    console.log(name, JSON.stringify(info));
    win.setContentSize(w, Math.min(info.height + 40, 16000));
    await win.webContents.executeJavaScript(`document.getElementById('art').scrollIntoView()`);
    await new Promise(r => setTimeout(r, 900));
    fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG());
  }
  console.log('PAGE ERRORS/WARNINGS:', errs.length ? errs : 'none');
  app.quit(); process.exit(0);
});
