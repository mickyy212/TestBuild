// PDF viewer in DM windows (pdf.js from public/art/pdfjs-*.png), in Electron. Shots: pdf-*.png
process.env.PORT = '8806';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pdf');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8806';
function req(p, body, type = 'application/json') {
  return new Promise(res => {
    const d = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8806, method: 'POST', path: p, headers: { 'Content-Type': type, 'Content-Length': Buffer.byteLength(d), Origin: BASE } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res(b); } }); });
    r.write(d); r.end();
  });
}
// a tiny two-page PDF with correct xref offsets
function makePdf() {
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R >>',
    null,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 6 0 R >>',
    null,
  ];
  const box = c => `${c} rg 20 20 260 160 re f`;
  [[3, box('1 0 0')], [5, box('0 0 1')]].forEach(([i, s]) => { objs[i] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`; });
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 900, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `pdf-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const bolt = (await req('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  const ev = http.get({ host: '127.0.0.1', port: 8806, path: '/events?s=' + bolt }, () => {});
  await wait(500);
  await req('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(600);
  await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`);
  await wait(600);
  const up = await req(`/dmfile?s=${bolt}&to=Nova&name=report.pdf`, makePdf(), 'application/octet-stream');
  check(up && up.ok !== false && !up.error, 'Bolt sends report.pdf ' + JSON.stringify(up).slice(0, 80));
  await req(`/dmfile?s=${bolt}&to=Nova&name=notes.txt`, 'plain text', 'application/octet-stream');
  await js(`aeroOpenDM('Bolt');`); await wait(1200);
  check(await js(`return [...document.querySelectorAll('.win.dm .dm-file')].some(d => /report\\.pdf/.test(d.textContent) && [...d.querySelectorAll('button')].some(b => b.textContent === 'View'));`), 'PDF row has a View button');
  check(await js(`return [...document.querySelectorAll('.win.dm .dm-file')].filter(d => /notes\\.txt/.test(d.textContent)).every(d => ![...d.querySelectorAll('button')].some(b => b.textContent === 'View'));`), 'non-PDF row has no View button');
  await js(`[...document.querySelectorAll('.win.dm .dm-file button')].find(b => b.textContent === 'View').click();`);
  await wait(3000);
  check(await js(`return document.querySelectorAll('.win.pdf .pdfv canvas').length;`) === 2, 'viewer shows 2 pages');
  check(await js(`return /2 pages/.test(document.querySelector('.win.pdf .pdfbar').textContent);`), 'page count shown');
  const px = await js(`const c = document.querySelector('.win.pdf canvas'); const d = c.getContext('2d').getImageData(Math.floor(c.width/2), Math.floor(c.height/2), 1, 1).data; return [d[0], d[1], d[2]].join(',');`);
  check(/^2[0-5]\d,0,0$/.test(px), 'page 1 is drawn (red box) ' + px);
  const w1 = await js(`return document.querySelector('.win.pdf canvas').offsetWidth;`);
  await js(`[...document.querySelectorAll('.win.pdf .pdfbar button')].find(b => b.textContent === '+').click();`);
  await wait(1500);
  check(await js(`return document.querySelector('.win.pdf canvas').offsetWidth;`) > w1, 'zoom in makes pages bigger');
  await shot('1-viewer');
  ev.destroy();
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui pdf checks passed');
  app.exit(fails ? 1 : 0);
});
