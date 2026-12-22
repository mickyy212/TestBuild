// Galaxy 2.0 on screen: the admin's button, its window that asks twice, the reset, Bubbles back to the start, pet and shop kept. Rules: civ-galaxy2-test.js.   Shots: g2-*.png
process.env.PORT = '8823';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-galaxy2');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8823', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `g2-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const until = async f => { for (let i = 0; i < 16; i++) { if (await f()) return true; await wait(250); } return false; };
  const colonyTab = async t => { await click('.cv-nav .btn', 'Colony'); if (t) await click('.cv-side .tabs .tab', t); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); localStorage.removeItem('cvSideHidden'); Date.prototype.getHours = () => 12;`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  civ.api('bolt', 'Bolt', { type: 'civ.found', ptype: 'desert', name: 'Boltburg' });
  const W0 = civ._world(); W0.nextEventAt = Date.now() + 99 * H;
  W0.players.nova.tech = ['scanners'];
  purse.award('nova', 400);
  await wait(800);
  const eco = async () => { const e = chat._accounts.get('nova').eco; return { p: e.points, pet: e.pet.name, owned: e.owned.length }; };
  const before = await eco();
  check(before.p >= 500, 'Nova has 500+ Bubbles before: ' + before.p);
  check(!civ.api('bolt', 'Bolt', { type: 'civ.state' }).me.admin, 'Bolt is not told about the button');
  await js(`coloniesBtn.click();`); await wait(1500);
  await click('.cv-nav .btn', 'Colony', 1300);
  check(await has('.cv-g2btn'), 'the admin sees the Galaxy 2.0 button'); await clean('colony with the button, 1280x800'); await shot('1-button');
  for (const [a, b] of [[1024, 700], [1150, 760]]) { await size(a, b); await colonyTab(); await clean(`with the button at ${a}x${b}`); }
  await size(1280, 800);
  await clicks('Galaxy 2.0', '.cv-g2btn', 'Galaxy 2.0');
  const win = await text('.cv-g2'); check(/every player/.test(win) && /Bubbles/.test(win) && /Nothing is refunded/.test(win) && /Pets/.test(win), 'the window explains it: ' + win.slice(0, 200));
  check(!(await js(`return getComputedStyle(document.querySelector('.cv-g2go')).display !== 'none';`)), 'the reset button is hidden until asked a second time'); await shot('2-window');
  check(civ._world().players.nova.home, 'nothing reset yet');
  await clicks('Reset Star Colonies…', '.cv-g2 .btn', 'Reset Star Colonies');
  await clicks('Yes, reset it for everyone', '.cv-g2go', 'Yes, reset', 2000);
  const W = civ._world();
  check(W !== W0 && !!W.galaxy2 && !W.players.bolt && !W.players.nova.home && Object.values(W.planets).every(x => !x.colony), 'the galaxy is new and empty');
  check(fs.readdirSync(DATA).some(f => f.startsWith('world-before-galaxy2-')) && fs.readdirSync(DATA).some(f => f.startsWith('accounts-before-galaxy2-')), 'world and accounts were backed up');
  await wait(800);
  const after = await eco();
  check(after.p === 100, 'Nova’s Bubbles are back to a new player’s: ' + after.p);
  check(after.pet === before.pet && after.owned === before.owned, 'pet and shop items are kept: ' + JSON.stringify([before, after]));
  check(!(await has('.cv-g2')), 'the window closed');
  check(await until(() => has('.cv-homes')), 'the admin lands on the start screen: pick a home world'); await shot('3-after');
  check(/Galaxy 2\.0 has begun/.test(await text('#toasts')), 'a message says to pick a new home world');
  check(!!civ.api('nova', 'Nova', { type: 'civ.galaxy2', confirm: 'RESET', seed: 1 }).error, 'an old confirm does not reset again');
  const f = civ.api('bolt', 'Bolt', { type: 'civ.found', ptype: 'desert', name: 'Boltburg' });
  check(!f.error && civ._world().players.bolt.home, 'players can found a colony again');
  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
