// Stage 24 on screen: damage and repairs, comfort, land, deep research, the Alien Forge, warships, and where Money works best on the Exchange.
// Rules: civ-choices-test.js.   Shots: ch-*.png
process.env.PORT = '8843';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '24';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-choices');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8843', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `ch-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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

  const api = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
  civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'ocean', name: 'Orinport' });
  const TECH = api('state', { static: true }).static.TECH;
  Object.assign(pn.res, { money: 1e7, metal: 1e6, minerals: 1e6, energy: 1e6, food: 20000, crystal: 1e5, titanium: 1e4, quantum: 5000, alientech: 500, science: 1e6 });
  pn.tech = Object.keys(TECH).filter(id => !TECH[id].alt && TECH[id].t < 5).concat('orbital', 'emp');
  const set = list => { home.colony.buildings = list.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: Date.now(), dep: kind === 'mine' ? 0 : null })); };
  set([['dome', 5], ['solar', 5], ['solar', 5], ['farm', 5], ['storage', 5], ['oxygen', 5], ['climate', 5], ['water', 3], ['park', 5], ['lab', 3], ['mine', 4], ['market', 4], ['spaceport', 3], ['turret', 3]]); home.colony.pop = 60; home.colony.t = Date.now();

  // ---------- a damaged colony ----------
  home.colony.fix = { until: Date.now() + 9 * H, from: Date.now(), cost: { minerals: 4000, energy: 4000, money: 1600 } };
  await js(`coloniesBtn.click();`); await wait(1500);
  await colonyTab('Overview');
  let t = await text('.cv-fix'); check(/Damaged after a raid/.test(t) && /50%/.test(t) && /4,?000/.test(t), 'the colony says what is wrong and what repairs cost: ' + t);
  await clean('damaged colony'); await shot('1-damaged');
  await clicks('repair it', '.cv-fix .btn', 'Repair it now', 1300);
  for (let i = 0; i < 20 && (home.colony.fix || await has('.cv-fix')); i++) await wait(250); // a slow machine gets 5 s more
  check(!home.colony.fix && !(await has('.cv-fix')), 'the box goes away after the repairs');
  t = await text('.cv-comfort'); check(/Comfort \d+: \d+ extra building spot/.test(t), 'comfort is explained: ' + t);

  // ---------- land and Orbital Assembly ----------
  await colonyTab('Build'); t = await text('.cv-land'); check(/Buy land/.test(t) && /0 of 15/.test(t), 'land for sale: ' + t);
  check(await has('.cv-auto input:checked'), 'Orbital Assembly is on'); await shot('2-build');
  await clicks('buy land', '.cv-land .btn', 'Buy', 1300); check(home.colony.land === 1 && /1 of 15/.test(await text('.cv-land')), 'one spot more');

  // ---------- research ----------
  await clicks('open research', '.cv-nav .btn', 'Research', 1500);
  t = await js(`return [...document.querySelectorAll('.cv-deep .cv-row')].map(r => r.textContent).join('|');`); check(t.split('|').length === 6 && /Opens with the last research of Exploration/.test(t), 'six lines, some still shut: ' + t.slice(0, 300));
  t = await js(`return [...document.querySelectorAll('.cv-alien .cv-row')].map(r => r.textContent).join('|');`); check(t.split('|').length === 3 && /Military/.test(t) && /Business/.test(t) && /Industry/.test(t), 'three Alien upgrades: ' + t.slice(0, 300));
  await clicks('buy an Alien upgrade', '[data-alien=war] .btn', 'Level 1', 1200); check(/level 1 of 3/.test(await text('[data-alien=war]')) && /1 of 3/.test(await text('.cv-alien h4')), 'it is there for good: ' + await text('.cv-alien h4'));
  await js(`document.querySelector('.cv-alien').scrollIntoView({ block: 'start' });`); await shot('3-alien');
  await js(`document.querySelector('.cv-deep').scrollIntoView({ block: 'end' });`); await shot('3-research');
  await clicks('start a deep level', '[data-deep=clocks] .btn', 'Level 1', 1300); check(pn.research && pn.research.id === 'deep:clocks' && /Researching Quantum Clocks/.test(await text('.cv-rhead')), 'it is running: ' + await text('.cv-rhead'));
  await clicks('cancel it', '.cv-rhead .btn', 'Cancel', 1000); check(!pn.research, 'and can be stopped');

  // ---------- hangar ----------
  await clicks('open the hangar', '.cv-nav .btn', 'Hangar', 1500);
  t = await js(`return document.querySelector('#galaxy').textContent;`); check(['Flame Corvette', 'Lance Frigate', 'Shield Tender'].every(x => t.includes(x)), 'three new warships');
  await js(`const r = [...document.querySelectorAll('#galaxy .cv-row')].find(x => /Flame Corvette/.test(x.textContent)); if (r) r.scrollIntoView({ block: 'start' });`); await shot('4-hangar');
  const art = await js(`const bad = []; for (const c of ['burner', 'lancer', 'tender']) { const r = await fetch('/art/px-sh-' + c + '-aqua.png'); if (!r.ok) bad.push(c); } return bad.join();`); check(art === '', 'their pictures load ' + art);

  // ---------- market and Exchange ----------
  await clicks('open the Hub', '.cv-nav .btn', 'Hub', 1500);
  const tabs = await js(`return [...document.querySelectorAll('.cv-hub .tabs .tab, .cv-hub .tab')].map(x => x.textContent).join('|');`);
  await clicks('the Market tab', '.cv-hub .tab', 'Market', 1300); t = await text('.cv-forge'); check(/Alien Forge/.test(t), 'the forge is at the Market: ' + t + ' tabs ' + tabs); await js(`const f = document.querySelector('.cv-forge'); if (f) f.scrollIntoView({ block: 'center' });`); await shot('5-market');
  const ti = pn.res.titanium; await clicks('melt', '.cv-forge .btn', 'Melt', 1200); check(pn.res.titanium > ti, 'Titanium comes out');
  await clicks('the Exchange tab', '.cv-hub .tab', 'Exchange', 1500); t = await text('.cv-perks'); check(/Your own businesses earn the most/.test(t) && /No perks yet/.test(t), 'where Money works: ' + t);
  t = await text('.cv-kindinfo'); check(/Cantina/.test(t) && /perk/.test(t), 'what a kind is good for: ' + t); await js(`document.querySelector('.cv-bizstart').scrollIntoView({ block: 'center' });`); await shot('6-exchange');
  const E = civ._exch(), tgt = Object.values(E.biz).find(b => !b.owner); api('bizstart', { planet: home.id, name: 'Nova Labs', kind: 'lab', target: tgt.id }); const z = Object.values(E.biz).find(b => b.name === 'Nova Labs'); z.lvl = 3;
  await clicks('away', '.cv-nav .btn', 'Hangar', 1000); await clicks('back to the Hub', '.cv-nav .btn', 'Hub', 1500); await clicks('the Exchange again', '.cv-hub .tab', 'Exchange', 1500);
  await js(`const h = document.querySelector('[data-city="${home.id}"]:not(.open) .hd'); if (h) h.click();`); await wait(900);
  t = await text('.cv-need'); check(/Level 4 needs backers/.test(t), 'level 4 asks for backers: ' + t); check(/off all research/.test(await text('.cv-perks')), 'your perk is listed'); await js(`const h = document.querySelector('.cv-need'); if (h) h.scrollIntoView({ block: 'center' });`); await shot('7-business');
  t = await js(`const m = document.querySelector('#galaxy').textContent.match(/.{20}(undefined|NaN|\\[object).{20}/); return m ? m[0] : '';`); check(t === '', 'no broken words ' + t);

  check(!errors.length, 'no console errors ' + errors.join(' | ').slice(0, 400));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
