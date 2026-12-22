// Stage 25 on screen: selling any amount at the Market, and how long exploring and settling take. Rules: civ-pace-test.js.   Shots: pace-*.png
process.env.PORT = '8847';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '25';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pace');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8847', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `pace-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const text = sel => js(`const n = document.querySelector(${JSON.stringify(sel)}); return n ? n.textContent : '';`);
  const has = sel => js(`return !!document.querySelector(${JSON.stringify(sel)});`);
  const click = async (sel, re = '', settle = 900) => {
    const find = () => js(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => new RegExp(${JSON.stringify(re)}).test(x.textContent)); if (!b) return 'not there';
      if (b.disabled) return 'disabled'; b.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 150)); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const on = document.elementFromPoint(x, y); if (!on || !(b === on || b.contains(on))) return 'covered by ' + (on ? on.className || on.tagName : 'nothing: off screen'); return { x: Math.round(x), y: Math.round(y) };`);
    let at = await find(); for (let i = 0; i < 8 && typeof at === 'string'; i++) { await wait(250); at = await find(); }
    if (typeof at === 'string') return at;
    for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) w.webContents.sendInputEvent({ type, ...at, button: 'left', clickCount: 1 });
    await wait(settle); return '';
  };
  const clicks = async (msg, sel, re, settle) => { const r = await click(sel, re, settle); check(!r, 'click ' + msg + (r && ': ' + r)); return !r; };
  const overlaps = () => js(`const R = [], add = (n, sel) => document.querySelectorAll(sel).forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') R.push([n + (i || ''), r]); });
    add('nav', '#galaxy .gx-bar'); add('resources', '#galaxy .cv-res > *'); add('panel', '#galaxy .cv-side, #galaxy .ph-side, #galaxy .cv-hub, #galaxy .cv-hangar, #galaxy .cv-rpanel, #galaxy .cv-reopen');
    const kind = n => n.replace(/\\d+$/, ''), bad = [];
    for (let i = 0; i < R.length; i++) { const [n, r] = R[i]; if (r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2) bad.push(n + ' leaves the window');
      for (let j = i + 1; j < R.length; j++) { const [m, q] = R[j]; if (kind(n) === kind(m)) continue; const ox = Math.min(r.right, q.right) - Math.max(r.left, q.left), oy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (ox > 2 && oy > 2) bad.push(n + ' over ' + m + ' ' + Math.round(ox) + 'x' + Math.round(oy)); } }
    return bad;`);
  const clean = async msg => { await wait(500); const o = await overlaps(); check(Array.isArray(o) && !o.length, 'nothing overlaps: ' + msg + (o && o.length ? ' ' + JSON.stringify(o) : '')); };
  const size = async (W, Hh) => { w.setContentSize(W, Hh); await wait(700); };
  const until = async f => { for (let i = 0; i < 16; i++) { if (await f()) return true; await wait(250); } return false; };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); localStorage.removeItem('cvSideHidden'); Date.prototype.getHours = () => 12;`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = Date.now() + 99 * H;
  home.colony.buildings = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2], ['farm', 2]].map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: Date.now(), dep: null }));
  Object.assign(home.colony, { t: Date.now(), pop: 40, lastInv: Date.now() }); Object.assign(pn.res, { food: 5000, metal: 30000, minerals: 5000, energy: 5000, money: 30000 });
  const ship = (id, cls) => ({ id, cls, name: id, lvl: 1, hp: 999, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  pn.ships = [ship('Swift', 'interceptor'), ship('Bulwark', 'defender'), ship('Titan', 'cruiser')];
  const hubTab = async t => { await click('.cv-nav .btn', 'Hub', 1300); if (t) await click('#galaxy .tabs .tab', t, 1300); };
  const show = sel => js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: 'start' });`);
  const row = r => text(`.cv-mrow[data-res="${r}"]`);

  pn.ships = [ship('Scout', 'explorer'), ship('Pod', 'colony')]; pn.tech = ['deepspace', 'scanners']; pn.trips = 3; pn.res.money = 90000;
  // ---------- selling ----------
  await js(`coloniesBtn.click();`); await wait(1500); await hubTab('Market');
  const type = n => js(`const i = document.querySelector('.cv-mrow[data-res="metal"] .cv-selln'); i.value = '${n}'; i.dispatchEvent(new Event('input', { bubbles: true }));`), sell = '.cv-mrow[data-res="metal"] .sell';
  await type(100); let a = await text(sell); await type(1000); let b = await text(sell);
  const num = t => +t.replace(/[^\d]/g, ''); check(num(b) === 10 * num(a) && num(a) > 0, `1,000 metal shows 10 times what 100 does: ${a} / ${b}`);
  await type(999999); check(await js(`return document.querySelector('${sell}').disabled;`), 'more than you have: the button is off');
  await type(1234); await js(`document.querySelector('.cv-mrow[data-res="metal"]').scrollIntoView({ block: 'center' });`); await shot('1-market'); await clean('the Market');
  const said = num(await text(sell)), m0 = pn.res.money, r0 = pn.res.metal; await clicks('Sell', sell); await wait(500);
  check(Math.abs(pn.res.money - m0 - said) < 60 && Math.round(r0 - pn.res.metal) === 1234, `pays what the button says: ${said}, got ${pn.res.money - m0}`);
  check(await js(`return document.querySelector('.cv-mrow[data-res="metal"] .cv-selln').value;`) === '1234', 'the typed amount stays after selling');
  // ---------- the Star Map ----------
  const D = p => Math.hypot(p.x - home.x, p.y - home.y), free = Object.values(W.planets).filter(p => !p.explored && !p.colony).sort((x, y) => D(x) - D(y)); free[0].explored = true;
  const mins = t => { const p = k => +((new RegExp('(\\d+)' + k).exec(t) || [])[1] || 0); return p('d') * 1440 + p('h') * 60 + p('m'); };
  const other = civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'crystal', name: 'Orinport' }); check(!other.error, 'a second player');
  const tip = async re => { await js(`const p = [...document.querySelectorAll('.cv-pl')].filter(x => ${re}.test(x.dataset.tip || x.title || '')); p[p.length - 1].click();`); await wait(900); return js(`const n = document.querySelector('.cv-pace'); return n ? n.parentElement.textContent : 'none';`); };
  await click('.cv-nav .btn', 'Map', 1500);
  a = await tip('/^Unexplored/'); check(/Scout · \d+h/.test(a) && /2 at once/.test(a), 'exploring shows hours: ' + a.slice(0, 170)); await shot('2-explore');
  const shown = mins((/Scout · ([\dhdm ]+)/.exec(a) || [])[1] || ''); await js(`[...document.querySelectorAll('button')].find(b => /Explore!/.test(b.textContent)).click();`); await wait(1200);
  const ms = pn.ships[0].mission, took = ms ? (ms.arrive - ms.depart) / 60000 : -1; check(ms && Math.abs(shown - took) <= 1.5, `said ${shown} minutes, takes ${took}`);
  const p2 = free[1]; p2.explored = true; { // with two colonies the next landing takes 12 hours
    const q = free[2]; q.explored = true; pn.colonies.push(q.id); q.colony = JSON.parse(JSON.stringify(home.colony)); }
  await click('.cv-nav .btn', 'Colony', 900); await click('.cv-nav .btn', 'Map', 1500);
  a = await js(`for (const p of document.querySelectorAll('.cv-pl')) { p.click(); await new Promise(r => setTimeout(r, 250)); const n = document.querySelector('.cv-pace'); if (n && /Pod · /.test(n.parentElement.textContent)) return n.parentElement.textContent; } return 'none';`);
  check(/Pod · 12h/.test(a) && /one at a time/.test(a), 'settling shows 12 hours: ' + a.slice(0, 200)); await shot('3-settle');
  await size(900, 640); await click('.cv-nav .btn', 'Hub', 1200); await click('#galaxy .tabs .tab', 'Market', 1000); await js(`document.querySelector('.cv-mrow[data-res="metal"]').scrollIntoView({ block: 'center' });`); await clean('the Market in a small window'); await shot('4-small');
  check(await js(`return [...document.querySelectorAll('.cv-mrow > *')].every(e => e.scrollWidth <= e.clientWidth + 2);`), 'the sell boxes fit their row');
  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
