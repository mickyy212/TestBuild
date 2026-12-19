// Friends list + persistent DM window + file drop, in Electron. Shots: dm-*.png
process.env.PORT = '8802';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-dm');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8802';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8802, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res(null); } }); });
    r.write(d); r.end();
  });
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `dm-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  const ev = http.get({ host: '127.0.0.1', port: 8802, path: '/events?s=' + bolt }, () => {});
  await wait(500);
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(600);
  check(await js(`return !!document.querySelector('#buddies li.freq');`), 'friend request shows in buddy list');
  await shot('1-request');
  await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`);
  await wait(600);
  check(await js(`return [...document.querySelectorAll('#buddies li.friend')].some(li => /Bolt/.test(li.textContent));`), 'Bolt listed under Friends');
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'hey, this DM stays saved' });
  await wait(900);
  check(await js(`return !!document.querySelector('.win.dm') && /stays saved/.test(document.querySelector('.win.dm .imlog').textContent);`), 'incoming DM opens the DM window');
  await js(`const f = document.querySelector('.win.dm form'); f.querySelector('input[type=text]').value = 'nice!'; f.requestSubmit();`);
  await wait(700);
  check(await js(`return /nice!/.test(document.querySelector('.win.dm .imlog').textContent);`), 'reply shows');
  await js(`const dt = new DataTransfer(); dt.items.add(new File(['hello file'], 'notes.txt', { type: 'text/plain' })); document.querySelector('.win.dm').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));`);
  await wait(1200);
  check(await js(`return /notes\\.txt/.test(document.querySelector('.win.dm .dm-file')?.textContent || '');`), 'dropped file appears as a DM');
  await shot('2-dm');
  // close, reopen: history reloads from server
  await js(`document.querySelector('.win.dm .xbtn').click();`);
  await wait(300);
  await js(`[...document.querySelectorAll('#buddies li.friend')].find(li => /Bolt/.test(li.textContent)).click();`);
  await wait(900);
  check(await js(`const t = document.querySelector('.win.dm .imlog').textContent; return /stays saved/.test(t) && /nice!/.test(t) && /notes\\.txt/.test(t);`), 'reopened DM shows saved history');
  await js(`document.querySelector('#buddies li.friend').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 300 }));`);
  await wait(300);
  check(await js(`return /Remove friend/.test(document.body.textContent) && /Open DMs/.test(document.body.textContent);`), 'right-click menu has DM + remove friend');
  await shot('3-menu');
  await js(`document.body.click(); adminBtn.click();`);
  await wait(800);
  check(await js(`return !!document.querySelector('.admin') && /Bolt/.test(document.querySelector('.admin').textContent) && /Movie|Lobby/.test(document.querySelector('.admin').textContent);`), 'admin panel lists rooms + members');
  await shot('4-admin');
  ev.destroy();
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui dm checks passed');
  app.exit(fails ? 1 : 0);
});
