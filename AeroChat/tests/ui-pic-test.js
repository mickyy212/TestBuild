// ChrisChat: pictures in the room (paste) and in a DM (📎), shown in the chat, full view on click, in Electron. Shots: pic-*.png
process.env.PORT = '8861';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.env.SHOTS || path.join(__dirname, '..');
const DATA = path.join(__dirname, 'testdata-uipic');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require(__dirname + '/../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8861';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8861, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res({}); } }); });
    r.write(d); r.end();
  });
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r); return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `pic-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  // a test picture drawn in the page: a sky gradient with a sun
  const makePic = `const cv = document.createElement('canvas'); cv.width = 600; cv.height = 400; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#2a9be0'); gr.addColorStop(1, '#bff0ff'); g.fillStyle = gr; g.fillRect(0, 0, 600, 400);
    g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(450, 110, 60, 0, 7); g.fill(); g.fillStyle = '#3fae4a'; g.fillRect(0, 320, 600, 80);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const file = new File([blob], 'sunny.png', { type: 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file);`;

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  check(await js(`return !![...document.querySelectorAll('#fmtBar .fbtn')].find(b => b.textContent === '🖼');`), 'room has a 🖼 picture button');

  // room: paste a picture into the message box
  await js(`${makePic} msgIn.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));`);
  await wait(1500);
  check(await js(`const i = document.querySelector('#log .line img.chat-pic'); return !!i && i.complete && i.naturalWidth === 600;`), 'pasted picture shows in the room');
  check(await js(`const i = document.querySelector('#log .line img.chat-pic'); return i.getBoundingClientRect().width <= 281 && i.getBoundingClientRect().height <= 221;`), 'shown small in the chat (at most 280 x 220)');
  check(await js(`return msgIn.value === '';`), 'nothing typed into the box');
  await shot('1-room');
  await js(`document.querySelector('#log img.chat-pic').click();`);
  await wait(500);
  check(await js(`const i = document.querySelector('.pic-view img'); return !!i && i.naturalWidth === 600;`), 'click opens the full view');
  await shot('2-view');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));`);
  await wait(200);
  check(await js(`return !document.querySelector('.pic-view');`), 'Escape closes it');

  // DM: a friend, then a picture through the 📎 button
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  http.get({ host: '127.0.0.1', port: 8861, path: '/events?s=' + bolt }, () => {});
  await wait(500);
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(600);
  await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`);
  await wait(600);
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'send me the view!' });
  await js(`aeroOpenDM('Bolt');`); await wait(1200);
  const dmSel = `[...document.querySelectorAll('.dm, .dc-dmpart')].find(x => x.querySelector('input[type=file]'))`;
  check(await js(`return !!${dmSel};`), 'DM is open');
  await js(`${makePic} const f = ${dmSel}.querySelector('input[type=file]'); f.files = dt.files; f.dispatchEvent(new Event('change'));`);
  await wait(1500);
  check(await js(`const i = ${dmSel}.querySelector('img.chat-pic'); return !!i && i.complete && i.naturalWidth === 600;`), 'DM picture shows in the chat, not as a 📎 file');
  check(await js(`return !${dmSel}.querySelector('.dm-file');`), 'no file chip for the picture');
  await shot('3-dm');

  check(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
  fs.rmSync(DATA, { recursive: true, force: true });
  app.exit(fails ? 1 : 0);
});
