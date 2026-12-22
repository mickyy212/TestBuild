// Stage 19 on screen: time to recover after a heavy loss (colony screen and report), Hired guards on the raid card, and the standing purchase
// of guards in the standing orders box. Rules: civ-safety-test.js.   Shots: sf-*.png
process.env.PORT = '8832';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '19';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-safety');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8832', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `sf-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  pn.res.money = 1e7;

  // ---------- the standing purchase, in the standing orders box ----------
  await js(`coloniesBtn.click();`); await wait(1500);
  pn.ranks.rookie = Date.now();
  await colonyTab('Farm'); await colonyTab('Overview');
  let t = await text('.cv-guardauto');
  check(/Hired guards while you’re away: off/.test(t) && /\+12% colony defense/.test(t) && /at most 2 times a day/.test(t), 'the orders box offers guards while away, off: ' + t);
  await clicks('turn the guards on', '.cv-guardauto', 'off', 1300);
  t = await text('.cv-guardauto'); check(home.colony.guards === true && /: on/.test(t), 'one click turns them on: ' + t);
  await js(`document.querySelector('.cv-guardauto').scrollIntoView({ block: 'center' });`); await shot('1-orders'); await clean('the orders box with guards, 1280x800');
  await size(900, 640); await clean('the orders box with guards, 900x640'); await size(1280, 800);

  // ---------- a lost raid: the guards came, and time to recover ----------
  fight('mushroom', false); home.colony.pop = 40;
  const rp = pn.reports[0]; check(!rp.won && rp.calm === 20 && rp.guardsAuto > 0, 'the lost raid had guards and gives 20 hours ' + JSON.stringify([rp.won, rp.calm, rp.guardsAuto]));
  await colonyTab('Log');
  t = await text('.cv-calmrep'); check(/gets 20 hours to recover: no new raid there until then/.test(t), 'the report says the colony has time to recover: ' + t);
  t = await text('.cv-gauto'); check(/Hired guards came by your standing purchase for 🪙/.test(t), 'and that the guards came by the standing purchase: ' + t);
  await js(`const r = document.querySelector('.cv-calmrep'); if (r) r.scrollIntoView({ block: 'center' });`); await shot('2-report');
  await colonyTab('Overview');
  t = await text('.cv-calm'); check(/Time to recover after a heavy loss: no raids here for/.test(t), 'the colony screen shows it: ' + t);
  await js(`document.querySelector('.cv-calm').scrollIntoView({ block: 'center' });`); await shot('3-calm'); await clean('time to recover on the colony screen');

  // ---------- Hired guards by hand on the raid card ----------
  delete home.colony.calmTo; home.colony.lastInv = 0; const inv = civ._spawn(home.id, 'gremlin'); inv.hitAt = Date.now() + 30 * 60000;
  await colonyTab('Farm'); await colonyTab('Overview'); await until(() => has('.cv-guards'));
  t = await text('button.cv-guards'); check(/⚔️ Hired guards · 🪙/.test(t) && /\+12% colony defense for this raid, paid in Money/.test(t) && /% to hold/.test(t), 'the raid card offers guards for Money: ' + t);
  const m0 = pn.res.money; await clicks('Hired guards', 'button.cv-guards', 'Hired guards', 1300);
  check(inv.sup && inv.sup.guards && pn.res.money < m0, 'bought: the raid has them and the Money is paid');
  check(await has('div.cv-guards.chosen'), 'the card shows them as bought');
  await js(`document.querySelector('.cv-guards').scrollIntoView({ block: 'center' });`); await shot('4-card'); await clean('the raid card with guards');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
