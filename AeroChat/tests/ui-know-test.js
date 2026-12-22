// Stage 18 on screen: the counter chart on the standing orders, the scout report in place of exact elite odds, and the main reason on a lost report.
// Rules: civ-know-test.js.   Shots: kn-*.png
process.env.PORT = '8831';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '18';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-know');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8831', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `kn-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const text = sel => js(`const n = document.querySelector(${JSON.stringify(sel)}); return n ? n.textContent : '';`);
  const has = sel => js(`return !!document.querySelector(${JSON.stringify(sel)});`);
  // a real click in the middle of the control. Returns '' or why a player could not click it.
  const click = async (sel, re = '', settle = 900) => {
    const find = () => js(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => new RegExp(${JSON.stringify(re)}).test(x.textContent)); if (!b) return 'not there';
      if (b.disabled) return 'disabled'; b.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 150)); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const on = document.elementFromPoint(x, y); if (!on || !(b === on || b.contains(on))) return 'covered by ' + (on ? on.className || on.tagName : 'nothing: off screen'); return { x: Math.round(x), y: Math.round(y) };`);
    let at = await find(); for (let i = 0; i < 8 && typeof at === 'string'; i++) { await wait(250); at = await find(); } // the screen may be redrawing: 2 s, then it counts
    if (typeof at === 'string') return at;
    for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) w.webContents.sendInputEvent({ type, ...at, button: 'left', clickCount: 1 });
    await wait(settle); return '';
  };
  const clicks = async (msg, sel, re, settle) => { const r = await click(sel, re, settle); check(!r, 'click ' + msg + (r && ': ' + r)); return !r; };
  // things that must never touch each other, or leave the window
  const overlaps = () => js(`const R = [], add = (n, sel) => document.querySelectorAll(sel).forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') R.push([n + (i || ''), r]); });
    add('nav', '#galaxy .gx-bar'); add('resources', '#galaxy .cv-res > *'); add('panel', '#galaxy .cv-side, #galaxy .ph-side, #galaxy .cv-hub, #galaxy .cv-hangar, #galaxy .cv-rpanel, #galaxy .cv-reopen'); add('pill', '.cv-scene .ph-alert.top'); add('tv', '.cv-tv'); add('bar', '.cv-pbar'); add('building', '.cv-scene .cv-bld .bub'); add('sign', '.cv-walk-say.on'); add('title', '.cv-scene .title');
    const kind = n => n.replace(/\\d+$/, ''), bad = [];
    for (let i = 0; i < R.length; i++) { const [n, r] = R[i]; if (r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2) bad.push(n + ' leaves the window');
      for (let j = i + 1; j < R.length; j++) { const [m, q] = R[j]; if (kind(n) === kind(m) && kind(n) !== 'building') continue; if (kind(n) === 'building' && kind(m) === 'sign') continue; const ox = Math.min(r.right, q.right) - Math.max(r.left, q.left), oy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (ox > 2 && oy > 2) bad.push(n + ' over ' + m + ' ' + Math.round(ox) + 'x' + Math.round(oy)); } }
    return bad;`);
  const clean = async msg => { await wait(500); const o = await overlaps(); check(Array.isArray(o) && !o.length, 'nothing overlaps: ' + msg + (o && o.length ? ' ' + JSON.stringify(o) : '')); };
  const size = async (W, Hh) => { w.setContentSize(W, Hh); await wait(700); };
  const colonyTab = async t => { await click('.cv-nav .btn', 'Colony'); if (t) await click('.cv-side .tabs .tab', t); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); localStorage.removeItem('cvSideHidden'); Date.prototype.getHours = () => 12;`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = Date.now() + 99 * H;
  home.colony.buildings = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2], ['farm', 2]].map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: Date.now(), dep: null }));
  Object.assign(home.colony, { t: Date.now(), pop: 40, lastInv: Date.now() }); Object.assign(pn.res, { food: 3000, metal: 5000, minerals: 5000, energy: 5000 });
  // a raid that is over: it goes through the real rules, with the strength set so that it ends the way the test needs
  const fight = (faction, win, prep) => { const i = civ._spawn(home.id, faction); i.open = 40; if (prep) civ.api('nova', 'Nova', { type: 'civ.prep', planet: home.id, prep: 'divert' }); i.strength = win ? 5 : 1e5; i.hitAt = Date.now() - 1; civ.tick(); home.colony.lastInv = Date.now(); };
  const awayWin = () => has('.cv-away'), until = async f => { for (let i = 0; i < 16; i++) { if (await f()) return true; await wait(250); } return false; };


  const api = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), DAY = 24 * H;
  const hubTab = async t => { await click('.cv-nav .btn', 'Hub', 1300); if (t) await click('#galaxy .tabs .tab', t, 1300); };
  const ship = (id, cls, hp) => ({ id, cls, name: id, lvl: 1, hp, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  const land = async () => { pn.elite.run.hitAt = Date.now() - 1; civ.tick(); await wait(1600); };

  // ---------- the counter chart ----------
  await js(`coloniesBtn.click();`); await wait(1500);
  pn.ranks.rookie = Date.now();
  await colonyTab('Farm'); await colonyTab('Overview');
  check(await has('.cv-orders .cv-chart'), 'the orders box has the counter chart');
  let t = await js(`return [...document.querySelectorAll('.cv-chart tr')].slice(1).map(r => r.textContent);`);
  check(t.length >= 3 && t.every(x => /\d+%/.test(x)), 'a row for each likely raider, each with a chance ' + JSON.stringify(t));
  t = await text('.cv-ordnow'); check(/With no order you have about \d+% to hold/.test(t) && /\+90% against the aliens it is made for and nothing against the others/.test(t), 'it says the odds now and how much an order counts: ' + t);
  check(!/\d+% to hold/.test(await js(`return [...document.querySelectorAll('.cv-orders button.cv-prep')].map(b => b.textContent).join('|');`)), 'the order buttons give no exact odds');
  await clicks('Seal the domes', '.cv-orders button.cv-prep', 'Seal the domes', 1300);
  t = await text('.cv-ordnow'); check(home.colony.order === 'domes' && /With .*Seal the domes you have about \d+%/.test(t), 'the line follows the order: ' + t);
  await js(`document.querySelector('.cv-orders').scrollIntoView({ block: 'start' });`); await shot('1-chart'); await clean('orders with the chart, 1280x800');
  await size(900, 640); await clean('orders with the chart, 900x640'); await size(1280, 800);

  // ---------- a lost raid says why ----------
  delete home.colony.order; fight('mushroom', false); home.colony.pop = 40;
  await colonyTab('Log');
  t = await js(`return [...document.querySelectorAll('.cv-reason')].map(x => x.textContent);`);
  check(t.length === 1 && /^👉 Main reason: /.test(t[0]), 'the lost raid has one main reason ' + JSON.stringify(t));
  await js(`const r = document.querySelector('.cv-reason'); if (r) r.scrollIntoView({ block: 'center' });`); await shot('2-reason');
  fight('blob', true); await colonyTab('Overview'); await colonyTab('Log');
  check((await js(`return document.querySelectorAll('.cv-reason').length;`)) === 1, 'a won raid has none');

  // ---------- the scout report ----------
  civ._cfg.eliteBase = 260;
  pn.season.t = Date.now() - 8 * DAY; delete pn.elite; pn.ships = Array.from({ length: 10 }, (_, i) => ship('Guard ' + (i + 1), 'defender', 148)).concat(ship('Zippy', 'interceptor', 100));
  api('state'); pn.elite.list = [{ id: 'e1', faction: 'gremlin', twist: 'jam' }, { id: 'e2', faction: 'blob', twist: 'fronts' }]; pn.elite.n = 8;
  await click('.cv-nav .btn', 'Colony', 1300); await hubTab('Elite');
  check(/scout/i.test(await text('.cv-elite')), 'the Elite tab talks about the scout');
  await clicks('Plan it', '.cv-elite .acts .btn', 'Plan it', 1500);
  t = await text('.cv-scout'); check(/Scout report: Looks (easy|even|tough)/.test(t), 'a scout report in place of odds: ' + t);
  t = await js(`return [...document.querySelectorAll('.cv-ego')].map(b => b.textContent);`);
  check(t.length === 3 && t.every(x => !/\d+% to hold/.test(x)), 'three plans, none with exact odds ' + JSON.stringify(t));
  await js(`document.querySelector('.cv-eplan').scrollIntoView({ block: 'start' });`); await shot('3-scout'); await clean('the scout report, 1280x800');
  await size(900, 640); await clean('the scout report, 900x640'); await size(1280, 800);
  await clicks('Fast patrols', '.cv-ego', 'Fast patrols', 1500);
  check(!!pn.elite.run && !!pn.elite.run.rating, 'it runs, with the scout rating kept on the raid');
  t = await text('.cv-erun'); check(/The scout said: (easy|even|tough)/.test(t) && !/% to hold/.test(t), 'the running card keeps the odds hidden: ' + t);

  // ---------- a lost elite raid says why, and the next chance waits ----------
  const t0 = pn.elite.t; pn.elite.run.fights = [[1, 999]]; await land();
  t = await text('.cv-hub .cv-rep');
  check(/Elite raid lost/.test(t) && /👉 Main reason: /.test(t) && /The scout said: /.test(t) && /Every plan: /.test(t), 'a lost elite raid gives its reason and every plan: ' + t.slice(0, 300));
  check(/Your next chance came 18 hours later/.test(t) && pn.elite.t > t0, 'and says the next chance waits ' + JSON.stringify([t0, pn.elite.t]));
  await shot('4-elite-lost'); await clean('a lost elite report');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
