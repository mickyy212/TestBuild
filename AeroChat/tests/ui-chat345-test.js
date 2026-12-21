// Stages 3-5 in the page: code/spoilers, pins, search, link cards, polls, group DMs. Shots: c345-*.png (port 8812)
process.env.PORT = '8812';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
process.env.AEROCHAT_TEST_PREVIEW_LOCAL = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-chat345');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8812';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8812, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res(null); } }); });
    r.write(d); r.end();
  });
}
// a page for the link card: a 2x2 PNG picture
const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000002000000020802000000fdd49a730000001649444154789c63f8cfc0f01f0418181818fe03000f0f02fe3c0c9a190000000049454e44ae426082', 'hex');
const page = http.createServer((q, s) => {
  if (q.url === '/page') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end('<title>x</title><meta property="og:title" content="Sky Lagoon Guide"><meta property="og:description" content="Everything about the lagoon."><meta property="og:image" content="/pic.png">'); }
  if (q.url === '/pic.png') { s.writeHead(200, { 'Content-Type': 'image/png' }); return s.end(PNG); }
  s.writeHead(404); s.end();
});
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await new Promise(r => page.listen(8818, '127.0.0.1', r));
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error' && !/preview-img|404/.test(e.message)) errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `c345-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const room = await js(`return document.getElementById('roomTitle').textContent.replace('🔒 ', '');`);
  const mk = async n => (await post('/login', { name: n, password: 'bubbles1', create: true })).session;
  const bolt = await mk('Bolt'), cleo = await mk('Cleo');
  const evs = [bolt, cleo].map(s => http.get({ host: '127.0.0.1', port: 8812, path: '/events?s=' + s }, () => {}));
  await wait(400);
  await post('/api', { s: bolt, type: 'room', room });
  // Stage 3 text extras
  await post('/api', { s: bolt, type: 'say', text: 'cat art:\n```\n /\\_/\\\n( o.o )\n```\nsecret: ||the cake is blue|| and `npm test`' });
  await wait(800);
  const bl = `[...document.querySelectorAll('#log .line')].find(l => /cat art/.test(l.textContent))`;
  check(await js(`const c = ${bl}.querySelector('.msg-code'); return !!c && c.textContent === ' /\\\\_/\\\\\\n( o.o )';`), 'code block keeps spacing and lines');
  check(await js(`return !!${bl}.querySelector('.msg-ic') && ${bl}.querySelector('.msg-ic').textContent === 'npm test';`), 'inline code');
  check(await js(`const s = ${bl}.querySelector('.spoiler'); return !!s && !s.classList.contains('shown') && getComputedStyle(s.firstChild).visibility === 'hidden';`), 'spoiler starts hidden');
  await shot('1-text');
  await js(`${bl}.querySelector('.spoiler').click();`);
  check(await js(`return ${bl}.querySelector('.spoiler').classList.contains('shown');`), 'click shows the spoiler');
  // pins (Nova is admin, so can pin)
  await js(`const n = ${bl}; n.dispatchEvent(new MouseEvent('mouseenter')); await new Promise(r => setTimeout(r, 100)); document.querySelector('.msg-tools button[title^="Pin ("]').click();`);
  await wait(700);
  check(await js(`return !!${bl}.querySelector('.pin-mark') && (document.getElementById('pinN').textContent.trim() === '1' || document.getElementById('pinBtn').dataset.hmLabel === 'Pins (1)');`), 'pinned: mark + count on the pin button');
  await js(`document.getElementById('pinBtn').click();`);
  await wait(300);
  check(await js(`return document.querySelectorAll('.pins-pop .pin-item').length === 1;`), 'pin list shows it');
  await shot('2-pins');
  await js(`document.querySelector('.pins-pop .pin-item').click();`);
  // search
  await post('/api', { s: bolt, type: 'say', text: 'the lagoon is warm today' });
  await post('/api', { s: bolt, type: 'say', text: 'lagoon trip tomorrow? http://127.0.0.1:8818/page' });
  await wait(1500);
  check(await js(`const l = [...document.querySelectorAll('#log .line')].find(l => /lagoon trip/.test(l.textContent)); const c = l && l.querySelector('.link-card'); return !!c && c.style.display !== 'none' && /Sky Lagoon Guide/.test(c.textContent) && !!c.querySelector('img');`), 'link card with title + picture');
  check(await js(`const i = document.querySelector('.link-card img'); return i.complete && i.naturalWidth === 2;`), 'card picture loaded through the proxy');
  await shot('3-link');
  await js(`document.getElementById('searchBtn').click(); await new Promise(r => setTimeout(r, 200)); const i = document.querySelector('.search-win input'); i.value = 'lagoon'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
  await wait(700);
  check(await js(`return document.querySelectorAll('.search-win .sr-item').length === 2 && document.querySelectorAll('.search-win mark').length >= 2;`), 'search finds 2 with highlights');
  await shot('4-search');
  await js(`document.querySelector('.search-win .xbtn').click();`);
  // poll
  await js(`msgIn.value = '/poll Snack? | Chips | Fruit | Cake'; sendBtn.click();`);
  await wait(700);
  const pl = `[...document.querySelectorAll('#log .line')].find(l => l.querySelector('.poll'))`;
  check(await js(`return ${pl}.querySelectorAll('.poll-opt').length === 3;`), 'poll shows 3 options');
  await js(`${pl}.querySelectorAll('.poll-opt')[1].click();`);
  await wait(500);
  const pid = await js(`return ${pl}.dataset.id;`);
  await post('/api', { s: bolt, type: 'msgact', act: 'vote', id: pid, opt: 1 });
  await wait(600);
  check(await js(`const o = ${pl}.querySelectorAll('.poll-opt')[1]; return o.classList.contains('mine') && /2 · 100%/.test(o.textContent);`), 'votes update live with bars');
  await shot('5-poll');
  // group DMs
  for (const s of [bolt, cleo]) await post('/api', { s, type: 'friend', action: 'request', name: 'Nova' });
  await wait(600);
  for (let i = 0; i < 2; i++) { await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`); await wait(500); }
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Cleo' });
  await post('/api', { s: cleo, type: 'friend', action: 'accept', name: 'Bolt' });
  await wait(600);
  await js(`document.getElementById('newGroupBtn').click(); await new Promise(r => setTimeout(r, 200)); document.querySelectorAll('.gpick input').forEach(i => i.checked = true); [...document.querySelectorAll('.float .foot button')].find(b => b.textContent === 'Start Group').click();`);
  await wait(1000);
  check(await js(`return !!document.querySelector('.win.dm .grp-ic') && /Bolt, Cleo/.test(document.querySelector('.win.dm .im-head').textContent);`), 'group window opens');
  check(await js(`return !!document.querySelector('#buddies li.grp');`), 'group shows in the buddy list');
  const gid = await js(`return document.querySelector('#buddies li.grp').dataset.group;`);
  await post('/api', { s: bolt, type: 'dm', to: gid, text: 'hey group! ||boo||' });
  await post('/api', { s: cleo, type: 'poll', with: gid, text: 'Movie night? | Friday | Saturday' });
  await wait(900);
  check(await js(`const ls = [...document.querySelectorAll('.win.dm .imlog .line')]; return ls.some(l => /hey group/.test(l.textContent)) && ls.some(l => l.querySelector('.poll'));`), 'group message + poll arrive');
  await js(`const f = document.querySelector('.win.dm form'); f.querySelector('input[type=text]').value = 'hi both'; f.requestSubmit();`);
  await wait(700);
  check(await js(`return [...document.querySelectorAll('.win.dm .imlog .line')].some(l => /hi both/.test(l.textContent));`), 'I can post in the group');
  await shot('6-group');
  evs.forEach(e => e.destroy());
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui chat345 checks passed');
  page.close();
  app.exit(fails ? 1 : 0);
});
