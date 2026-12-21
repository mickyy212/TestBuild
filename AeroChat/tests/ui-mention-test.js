// Stage 2 @mentions in the page: highlight, @ name list, mention toast + room badge, per-room notify menu. Shots: mention-*.png
process.env.PORT = '8810';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-mention');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8810';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8810, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res(null); } }); });
    r.write(d); r.end();
  });
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `mention-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const room = await js(`return document.getElementById('roomTitle').textContent.replace('🔒 ', '');`);
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  const ev = http.get({ host: '127.0.0.1', port: 8810, path: '/events?s=' + bolt }, () => {});
  await wait(400);
  await post('/api', { s: bolt, type: 'room', room });
  await post('/api', { s: bolt, type: 'say', text: 'hey @nova look at this' });
  await wait(700);
  const line = `[...document.querySelectorAll('#log .line')].find(l => /look at this/.test(l.textContent))`;
  check(await js(`const l = ${line}; return !!l && l.classList.contains('mention-me') && !!l.querySelector('.at-name.me');`), 'message that mentions me is highlighted, @name drawn as a chip');
  // @ list
  await js(`const t = msgIn; t.focus(); t.value = 'hi @Bo'; t.selectionStart = t.selectionEnd = t.value.length; t.dispatchEvent(new Event('input'));`);
  await wait(200);
  check(await js(`const p = document.querySelector('.at-pop'); return !!p && /Bolt/.test(p.textContent) && /room/.test(p.textContent);`), '@ opens a name list (admin also sees @room)');
  await shot('1-list');
  await js(`msgIn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
  await wait(200);
  check(await js(`return msgIn.value === 'hi @Bolt ' && !document.querySelector('.at-pop');`), 'Enter picks the name (does not send)');
  await js(`msgIn.value = '';`);
  // mention from another room
  await post('/api', { s: bolt, type: 'room', room: 'Side' });
  await wait(300);
  await post('/api', { s: bolt, type: 'say', text: '@Nova come to Side' });
  await wait(700);
  check(await js(`return [...document.querySelectorAll('.toast')].some(t => /Bolt mentioned you in Side/.test(t.textContent));`), 'mention in another room shows a toast');
  check(await js(`const li = document.querySelector('#rooms li[data-room="Side"]'); const b = li && li.querySelector('.mention-n'); return !!b && b.textContent === '@1';`), 'room list shows the mention count');
  await shot('2-badge');
  // notify menu
  await js(`document.querySelector('#rooms li[data-room="Side"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 300 }));`);
  await wait(200);
  check(await js(`const m = document.querySelector('.menu.pop'); return !!m && /All messages/.test(m.textContent) && /Only @mentions/.test(m.textContent) && /Nothing/.test(m.textContent) && /Delete room/.test(m.textContent);`), 'right-click a room: notify choices (+ admin items for admin)');
  await shot('3-menu');
  await js(`[...document.querySelectorAll('.menu.pop button')].find(b => /Nothing/.test(b.textContent)).click();`);
  await wait(200);
  check(await js(`const li = document.querySelector('#rooms li[data-room="Side"]'); return /🔕/.test(li.textContent) && !li.querySelector('.mention-n');`), '"Nothing" hides the badge and marks the room');
  await js(`document.querySelector('#rooms li[data-room="Side"]').click();`);
  await wait(700);
  check(await js(`return !document.querySelector('#rooms li[data-room="Side"] .mention-n');`), 'opening the room clears the count');
  ev.destroy();
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui mention checks passed');
  app.exit(fails ? 1 : 0);
});
