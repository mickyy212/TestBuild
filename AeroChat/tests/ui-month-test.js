// Month 1, stage 11 on screen: the Month tab and claiming, locked and open standing orders, the running order on the raid card, the report card,
// the away window, rank badges. Rules: civ-month-test.js.   Shots: mo-*.png
process.env.PORT = '8825';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '11';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-month');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8825', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `mo-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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

  // ---------- before Rookie ----------
  await js(`coloniesBtn.click();`); await wait(1500);
  await colonyTab('Overview');
  check(/Comes with the rank of Rookie/.test(await text('.cv-orders')) && !(await has('.cv-orders table')), 'standing orders are locked, and the box says how to get them');
  await clicks('See the Month tab', '.cv-orders .btn', 'Month tab', 1300);
  check(/From Rookie to Hero/.test(await text('.cv-month')), 'it opens the Month tab');
  let t = await js(`return [...document.querySelectorAll('.cv-ranks > div')].map(x => x.className + ':' + x.textContent);`);
  check(t.length === 4 && /next:.*Rookie/.test(t[0]) && t.slice(1).every(x => /🔒/.test(x)), 'four ranks, Rookie is next, the others are locked ' + JSON.stringify(t));
  t = await js(`return [...document.querySelectorAll('.cv-month .acts button')].map(b => b.disabled);`);
  check(t.length === 3 && t.every(Boolean), 'three goals, none can be claimed yet');
  await clean('Month tab, 1280x800');

  // ---------- Rookie, a finished goal ----------
  fight('blob', true, true); fight('crystal', true); fight('gremlin', true);
  check(!!pn.ranks.rookie, 'three won raids, one of them prepared: Rookie');
  // the daily gift and the quests have the same badge: take those first, so that only the goal is left
  const api = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }); api('daily'); for (const q of api('hub').hub.quests) api('quest', { quest: q.id, id: q.id });
  const m = api('state').me, hubBadge = () => js(`return [...document.querySelectorAll('.cv-nav .btn')].some(b => /Hub/.test(b.textContent) && b.querySelector('.badge'));`);
  await click('.cv-nav .btn', 'Research', 1300); await click('.cv-nav .btn', 'Colony', 1300);
  check(!m.dailyReady && !m.questsReady && m.seasonReady === 1 && await hubBadge(), 'the Hub button has a badge for the goal ' + JSON.stringify([m.dailyReady, m.questsReady, m.seasonReady]));
  await click('.cv-nav .btn', 'Hub', 1300); await click('#galaxy .tabs .tab, #galaxy .tab', 'Today');
  check(/•/.test(await js(`return [...document.querySelectorAll('#galaxy .tab')].find(b => /Month/.test(b.textContent)).textContent;`)), 'the Month tab has a badge');
  await clicks('the Month tab', '#galaxy .tab', 'Month');
  check(/Rookie✓/.test(await js(`return document.querySelector('.cv-ranks .got').textContent;`)), 'Rookie is ticked');
  await shot('1-month');
  await clicks('Claim', '.cv-month .acts button', 'Claim', 1300);
  check(Object.keys(pn.season.got).join() === 'm1:1:easy' && /Claimed/.test(await text('.cv-month .cv-row.dim .acts')), 'the goal is claimed and stays ticked');
  await click('.cv-nav .btn', 'Colony', 1300); check(!(await hubBadge()), 'the badge on the Hub button is gone too'); await click('.cv-nav .btn', 'Hub', 1300);
  check(!(await js(`return [...document.querySelectorAll('.cv-month .acts button')].some(b => !b.disabled);`)), 'nothing is left to claim');
  check(!/•/.test(await js(`return [...document.querySelectorAll('#galaxy .tab')].find(b => /Month/.test(b.textContent)).textContent;`)), 'and the badge is gone');
  await clean('Month tab after claiming');
  await click('#galaxy .tab', 'Galaxy'); check(await js(`return !!document.querySelector('#galaxy tr.me .cv-rank');`), 'the leaders list shows the rank');
  await click('.cv-nav .btn', 'Map', 1500); check(await js(`return [...document.querySelectorAll('.cv-pl .tag')].some(x => x.querySelector('.cv-rank'));`), 'the Star Map shows the rank');

  // ---------- orders ----------
  await colonyTab('Overview');
  check(await has('.cv-orders table') && (await js(`return document.querySelectorAll('.cv-orders button.cv-prep').length;`)) === 5, 'five orders to choose from, with the table of likely raiders');
  await clicks('Seal the domes', '.cv-orders button.cv-prep', 'Seal the domes', 1300);
  check(home.colony.order === 'domes' && /✓.*Seal the domes/.test(await text('.cv-orders .chosen')), 'the order is given and ticked');
  await js(`document.querySelector('.cv-orders').scrollIntoView({ block: 'start' });`); await shot('2-orders'); await clean('orders box, 1280x800');
  const inv = civ._spawn(home.id, 'blob'); await colonyTab('Farm'); await colonyTab('Overview');
  check(await until(() => has('.cv-running')) && /Standing order running: .*Seal the domes/.test(await text('.cv-running')), 'the raid card shows the running order');
  await js(`document.querySelector('.cv-running').scrollIntoView({ block: 'center' });`); await shot('3-raid');
  await clicks('Shelter colonists instead', 'button.cv-prep[title="One choice per raid"]', 'Shelter', 1300);
  check(inv.prep === 'shelter' && !inv.order && !(await has('.cv-running')) && home.colony.order === 'domes', 'a choice of your own takes its place, the order stays for next time');
  W.invasions = [];

  // ---------- the report card ----------
  delete home.colony.order; fight('mushroom', false); home.colony.pop = 40; home.colony.buildings.forEach(b => { b.level = Math.max(b.level, 2); });
  home.colony.order = 'domes'; fight('blob', true);
  await colonyTab('Log');
  t = await js(`return [...document.querySelectorAll('.cv-chance')].map(x => x.parentElement.textContent);`);
  check(t.length > 1 && t.every(x => /Chance to hold: \d+% at the alarm, \d+% when they came/.test(x)), 'report cards tell the chance to hold');
  check(t.some(x => /Raided.*What would have helped/.test(x)), 'a lost raid says what would have helped');
  check(t.some(x => /Tough win.*Standing order: .*Seal the domes/.test(x)), 'a tough win says so, with the order that ran');

  // ---------- while you were away ----------
  const leave = () => { pn.seen = Date.now() - 5 * H; fight('gremlin', true); pn.seen = Date.now() - 5 * H; };
  check(!(await awayWin()), 'no away window without a missed raid');
  leave(); await click('.cv-nav .btn', 'Map', 1300); await click('.cv-nav .btn', 'Hub', 1300);
  check(await until(awayWin), 'the away window opens');
  t = await text('.cv-away'); check(/While you were away · 5h/.test(t) && /\d raids?: \d held, \d lost/.test(t) && /Held at Bubbleton/.test(t), 'it sums up and shows the reports: ' + t.slice(0, 120)); await shot('4-away');
  check(!(await js(`const t = document.querySelector('.cv-tip'); return !!t && getComputedStyle(t).display !== 'none';`)), 'no help bubble lies on top of it');
  check(await js(`const r = document.querySelector('.cv-away').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;`), 'it fits in the window');
  await clicks('Got it', '.cv-away .btn', 'Got it'); check(!(await awayWin()) && !pn.away, 'Got it closes it, and the server knows');
  await click('.cv-nav .btn', 'Colony', 1300); await click('.cv-nav .btn', 'Hub', 1300); check(!(await awayWin()), 'it does not come back');
  await w.loadURL(`${BASE}/?quiet`); await wait(1500); await js(`if (document.querySelector('#coloniesBtn') && coloniesBtn.offsetParent) coloniesBtn.click();`); await wait(1500);
  check(await has('#galaxy.civ .cv-nav') && !(await awayWin()), 'also not after a reload');
  // the tutorial goes first
  await js(`[...document.querySelectorAll('.cv-nav .btn, #galaxy .btn')].find(b => /📖|Tutorial/.test(b.textContent + b.title)).click();`); await wait(1000);
  await js(`[...document.querySelectorAll('.cv-tutmenu button')].find(b => /Start|Again|Continue|Play/.test(b.textContent)).click();`); await wait(1200);
  check(await has('.cv-tut'), 'a tutorial chapter runs');
  leave(); await js(`document.querySelector('.cv-nav .btn:last-of-type').click();`); await wait(1500);
  await js(`[...document.querySelectorAll('.cv-nav .btn')].find(b => /Hub/.test(b.textContent)).click();`); await wait(1500);
  check(!!pn.away && !(await awayWin()), 'the away window waits while the tutorial runs');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
