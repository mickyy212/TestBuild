// ChrisChat: the phone app at iPhone size (390 x 844, iPhone Safari user agent), in Electron. Shots: phone-*.png
process.env.PORT = '8862';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.env.SHOTS || path.join(__dirname, '..');
const DATA = path.join(__dirname, 'testdata-uiphone');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require(__dirname + '/../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8862';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8862, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res({}); } }); });
    r.write(d); r.end();
  });
}
const get = p => new Promise(res => http.get(BASE + p, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => res({ code: x.statusCode, type: x.headers['content-type'], body: b })); }));
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  // the files a phone needs to install the app
  const man = await get('/manifest.webmanifest');
  let mj = {}; try { mj = JSON.parse(man.body); } catch {}
  check(man.code === 200 && /manifest\+json/.test(man.type) && mj.display === 'standalone' && mj.start_url === '/' && mj.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'), 'manifest is installable');
  const sw = await get('/sw.js');
  check(sw.code === 200 && /javascript/.test(sw.type), 'service worker served');
  for (const n of ['app-180', 'app-192', 'app-512', 'app-mask-512']) check((await get(`/art/${n}.png`)).code === 200, `icon ${n}`);

  const w = new BrowserWindow({ width: 390, height: 844, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setUserAgent(IPHONE);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r); return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `phone-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const vis = sel => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; })()`;

  await w.loadURL(`${BASE}/?quiet`);
  await wait(600);
  await js(`localStorage.removeItem('phoneInstallSeen');`);
  check(await js(`return document.documentElement.classList.contains('phone');`), 'phone layout is on');
  check(await js(`const r = document.querySelector('#signon .win').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth;`), 'sign-on fits the screen');
  await shot('0-signon');
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1800);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await wait(300);
  check(await js(`return ${vis('#phoneTabs')} && document.querySelectorAll('#phoneTabs button').length === 3;`), 'tab bar shows 3 tabs');
  check(await js(`return ${vis('#spList')} && !${vis('#log')} && !${vis('#rooms')} && !${vis('#buddies')} && document.querySelectorAll('#spList .sp-row').length >= 4;`), 'starts on the list of chats');
  check(await js(`const a = spChats.getBoundingClientRect(), t = phoneTabs.getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && a.bottom <= t.top + 1;`), 'the list fits above the tab bar');
  await js(`document.querySelector('[data-chat="r:Lobby"]').click();`); await wait(500);
  check(await js(`return ${vis('#msgIn')} && parseFloat(getComputedStyle(msgIn).fontSize) >= 16;`), 'message box shows, 16px (no iPhone zoom)');
  // (the drifting decoration bubbles may poke past the edge: they're clipped, the page can't scroll)
  check(await js(`return [...document.querySelectorAll('#app > .col, #app > .stack, .sp-page, .sp-head, #phoneTabs, .composer')].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth + 1); }) && getComputedStyle(document.body).overflow === 'hidden';`), 'nothing wider than the screen, page can\'t scroll sideways');
  await wait(2600);
  check(await js(`return ${vis('#phoneInstall')};`), 'iPhone install hint shows');
  await shot('1-chat');
  await js(`document.querySelector('#phoneInstall button[title="Not now"]')?.click();`);
  await js(`document.querySelector('#spHead .sp-back').click(); document.querySelector('#phoneTabs [data-tab=play]').click(); spPocketGo.click();`);
  await wait(300);
  check(await js(`return !${vis('#rooms')} && !${vis('#log')} && ${vis('#ccPocket')};`), 'Bubble Pocket has its page');
  await shot('2-rooms');
  await js(`document.querySelector('#spPocketHead .sp-back').click(); document.querySelector('#phoneTabs [data-tab=chats]').click(); document.querySelector('[data-chat="r:Gaming"]').click();`);
  await wait(900);
  check(await js(`return document.documentElement.dataset.tab === 'chat' && /Gaming/.test(roomTitle.textContent);`), 'picking a room goes to the chat');

  // a friend's DM: a request in the list, then an unread number, and a full-screen chat
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  http.get({ host: '127.0.0.1', port: 8862, path: '/events?s=' + bolt }, () => {});
  await wait(500);
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(600);
  await js(`document.querySelector('#spHead .sp-back').click();`);
  await wait(300);
  check(await js(`return ${vis('#spList .sp-ask')} && /Bolt wants to be friends/.test(spList.innerText) && !${vis('#log')};`), 'the friend request is on top of the list');
  await js(`[...document.querySelectorAll('#spList .sp-ask button')].find(b => b.textContent === 'Accept').click();`);
  await wait(600);
  await shot('3-friends');
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'hi from my phone!' });
  await wait(1200);
  check(await js(`const r = document.querySelector('[data-chat="f:bolt"]'); return !document.querySelector('.win.float.dm') && r === document.querySelector('#spList .sp-row') && /hi from my phone!/.test(r.innerText) && r.querySelector('.n').textContent === '1';`), 'a DM counts in the list, on top, with its words');
  await js(`document.querySelector('[data-chat="f:bolt"]').click();`); await wait(900);
  check(await js(`const d = document.querySelector('.win.float.dm'); if (!d) return false; const r = d.getBoundingClientRect(); return r.left === 0 && r.top === 0 && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight;`), 'DM opens full screen');
  await shot('4-dm');
  await js(`document.querySelector('.win.float.dm .xbtn').click();`);
  await wait(300);
  check(await js(`return !document.querySelector('.win.float.dm');`), '✕ closes it');
  await post('/api', { s: bolt, type: 'room', room: 'Gaming' });
  await wait(400);
  await post('/api', { s: bolt, type: 'say', text: 'anyone here?' });
  await wait(700);
  const d = await js(`return document.querySelector('#phoneTabs [data-tab=chats] .dot.on')?.textContent || 'none';`);
  check(d === '1' && await js(`return /Bolt: anyone here/.test(document.querySelector('[data-chat="r:Gaming"]').innerText);`), 'dot on Chats for a message while away (' + d + ')');

  // Stage 38: Preferences > Sounds has the phone notifications section; on an iPhone in Safari (not on the Home Screen) it says to add it first
  await js(`delete window.PushManager;`); // iPhone Safari tabs have no PushManager (only Home Screen apps do); Electron has one
  await js(`meIcon.click();`); await wait(600);
  await js(`[...document.querySelectorAll('button')].find(b => /Sounds/.test(b.textContent)).click();`); await wait(300);
  check(await js(`return /Phone notifications/.test(document.body.innerText) && /add AeroChat to your Home Screen first/i.test(document.body.innerText);`), 'notifications section: iPhone in Safari is told to add it to the Home Screen');
  const st = await js(`return typeof AeroPush === 'object' ? await AeroPush.status() : 'no AeroPush';`); check(st === 'install', 'AeroPush.status() says install (' + st + ')');
  await shot('5-notifs');
  await js(`document.querySelectorAll('.win.float .xbtn').forEach(b => b.click());`); await wait(300);
  // the visible area shrinks (Android's bars): everything fits it; much smaller (the keyboard): no tab bar
  w.setContentSize(390, 780); await wait(500);
  check(await js(`const t = phoneTabs.getBoundingClientRect(), a = spChats.getBoundingClientRect(); return Math.round(t.bottom) === innerHeight && a.bottom <= t.top + 1 && getComputedStyle(document.documentElement).overflow === 'hidden' && getComputedStyle(document.body).overflow === 'hidden';`), 'fits a shorter screen exactly (tab bar on the bottom edge, page can\'t scroll)');
  await js(`document.querySelector('[data-chat="r:Gaming"]').click();`); await wait(400); w.setContentSize(390, 480); await wait(500);
  check(await js(`const c = document.querySelector('.composer').getBoundingClientRect(); return document.documentElement.classList.contains('kb') && !${vis('#phoneTabs')} && c.bottom <= innerHeight;`), 'keyboard up: tab bar hides, message box stays on screen');
  w.setContentSize(390, 780); await wait(500); await js(`document.querySelector('#spHead .sp-back').click();`); await wait(200);
  check(await js(`return !document.documentElement.classList.contains('kb') && ${vis('#phoneTabs')};`), 'keyboard down: tab bar back');
  // a narrow window on a PC (desktop browser, not Electron) keeps the desktop layout; an Android tablet gets the phone one
  const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  const TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  for (const [ua, size, want, what] of [[PC, [390, 844], false, 'a narrow PC browser window'], [PC, [700, 700], false, 'a small PC browser window'], [TABLET, [700, 1000], true, 'an Android tablet (700 wide)']]) {
    const x = new BrowserWindow({ width: size[0], height: size[1], show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
    x.webContents.setUserAgent(ua);
    await x.loadURL(`${BASE}/?quiet`); await wait(700);
    const got = await x.webContents.executeJavaScript(`[document.documentElement.classList.contains('phone'), !!document.getElementById('phoneTabs')]`);
    check(got[0] === want && got[1] === want, `${what}: ${want ? 'phone' : 'desktop'} layout (${got})`);
    x.destroy();
  }
  check(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
  fs.rmSync(DATA, { recursive: true, force: true });
  app.exit(fails ? 1 : 0);
});
