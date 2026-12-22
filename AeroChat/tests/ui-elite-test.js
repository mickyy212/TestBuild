// Month 1, stage 12 on screen: the Elite tab, planning a raid and its odds, the fight, the reports, level II, harvest and collect everywhere,
// the new paint and sky. Rules: civ-elite-test.js.   Shots: el-*.png
process.env.PORT = '8826';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '12';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-elite');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8826', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `el-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const tabs = () => js(`return [...document.querySelectorAll('#galaxy .tabs .tab')].map(x => x.textContent).join('|');`);
  const hubTab = async t => { await click('.cv-nav .btn', 'Hub', 1300); if (t) await click('#galaxy .tabs .tab', t, 1300); };
  const plans = () => js(`return [...document.querySelectorAll('.cv-ego')].map(b => +(b.textContent.match(/(\\d+)% to hold/) || [])[1]);`);
  const ship = (id, cls, hp) => ({ id, cls, name: id, lvl: 1, hp, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  const land = async () => { pn.elite.run.hitAt = Date.now() - 1; civ.tick(); await wait(1600); };

  // ---------- week 1 ----------
  await js(`coloniesBtn.click();`); await wait(1500);
  await hubTab(); check(!/Elite/.test(await tabs()), 'week 1: no Elite tab ' + await tabs());

  // ---------- week 2: the tab ----------
  civ._cfg.eliteBase = 260; // a small test colony with a big fleet: otherwise every chance is 100%
  pn.season.t = Date.now() - 8 * DAY; delete pn.elite; pn.ships = Array.from({ length: 10 }, (_, i) => ship('Guard ' + (i + 1), 'defender', 148)).concat(ship('Zippy', 'interceptor', 100));
  api('state'); pn.elite.list = [{ id: 'e1', faction: 'gremlin', twist: 'jam' }, { id: 'e2', faction: 'blob', twist: 'fronts' }, { id: 'e3', faction: 'crystal', twist: 'fast' }]; pn.elite.n = 8;
  await click('.cv-nav .btn', 'Colony', 1300); await hubTab(); check(/Elite \(3\)/.test(await tabs()), 'week 2: the Elite tab shows the chances');
  await clicks('the Elite tab', '#galaxy .tabs .tab', 'Elite');
  let t = await text('.cv-elite'); check(/You have 3 of 4 chances/.test(t) && /Jammed turrets/.test(t) && /only fight at 25%/.test(t) && /Nothing is stolen/.test(t), 'it explains itself: ' + t.slice(0, 160));
  await shot('1-chances'); await clean('Elite tab, 1280x800');

  // ---------- planning ----------
  await clicks('Plan it', '.cv-elite .acts .btn', 'Plan it', 1500);
  let a = await plans(); check(a.length === 3 && a.every(x => x >= 0), 'three plans, each with its real chance ' + JSON.stringify(a));
  const n = () => js(`return [document.querySelectorAll('.cv-eplan .cv-pick input:checked').length, document.querySelectorAll('.cv-eplan .cv-pick input:disabled').length];`);
  check((await n()).join() === '8,3', 'eight ships picked, the others can’t be added ' + JSON.stringify(await n()));
  await clicks('the first ship away', '.cv-eplan .cv-pick label', 'Guard', 1200); const b = await plans(); check((await n()).join() === '7,0' && b.every((x, i) => x <= a[i]), 'one ship less: the chances follow ' + JSON.stringify(b));
  await clicks('Strongest 8', '.cv-eplan .btn', 'Strongest 8', 1200); check((await n())[0] === 8 && /Zippy/.test(await js(`return document.querySelector('.cv-eplan .cv-pick label').textContent;`)), 'the strongest are picked, best first');
  const c = await plans(); await js(`document.querySelector('.cv-esup[value=ammo]').click();`); await wait(1200); const d = await plans(); check(d[0] >= c[0] && pn.res.metal === 5000, 'ammo helps, and costs nothing until the start ' + JSON.stringify([c, d]));
  await js(`document.querySelector('.cv-eplan').scrollIntoView({ block: 'start' });`); await shot('2-plan'); await clean('planning, 1280x800');
  check(!pn.elite.run && pn.elite.list.length === 3, 'looking uses nothing up');
  await size(900, 640); await clean('planning, 900x640'); await shot('3-small'); await size(1280, 800);

  // ---------- the fight: lost, then won ----------
  await clicks('Fast patrols', '.cv-ego', 'Fast patrols', 1500); check(!!pn.elite.run && pn.elite.run.plan === 'patrol' && pn.res.metal < 5000 && pn.elite.run.win === (await js(`return +document.querySelector('.cv-erun').textContent.match(/(\\d+)% to hold/)[1];`)), 'it runs, at the chance that was shown');
  check((await js(`return [...document.querySelectorAll('.cv-elite .acts .btn')].every(b => b.disabled);`)), 'no second one meanwhile'); await shot('4-running');
  await click('.cv-nav .btn', 'Hangar', 1500); check(/Elite raid at Bubbleton · battle in/.test(await text('.cv-fleet, .cv-hangar')), 'the Hangar says where the ships are'); await hubTab('Elite');
  pn.elite.run.fights = [[1, 999]]; pn.elite.run.win = 40; pn.elite.run.could = { guns: 20, patrol: 40, dig: 66 }; await land();
  t = await text('.cv-hub .cv-rep'); check(/Elite raid lost/.test(t) && /Fast patrols, 40% to hold/.test(t) && /Dig in would have made it 66%/.test(t) && /Nothing was stolen/.test(t), 'a lost one explains itself: ' + t); await shot('5-lost');
  check(/Elite \(2\)/.test(await tabs()), 'one chance less');
  pn.ships.forEach(s => { s.hp = s.cls === 'defender' ? 148 : 100; }); pn.deeds.tough = 2; await click('.cv-nav .btn', 'Colony', 1300); await hubTab('Elite');
  await clicks('Plan it again', '.cv-elite .acts .btn', 'Plan it', 1500); await clicks('Man the guns', '.cv-ego', 'Man the guns', 1500); pn.elite.run.fights = [[999, 1]]; await land();
  t = await text('.cv-hub .cv-rep'); check(/Elite raid won/.test(t) && /🫧 20/.test(t), 'a won one shows the reward ' + t.slice(0, 120));
  check(pn.ranks.captain > 0 && pn.cosmetics.includes('paint:crimson'), 'with 2 tough wins that makes a Captain');
  await clicks('Plan the last one', '.cv-elite .acts .btn', 'Plan it', 1500); check(await has('.cv-elevel'), 'a Captain can choose level II');
  a = await plans(); await js(`const s = document.querySelector('.cv-elevel'); s.value = '2'; s.dispatchEvent(new Event('change'));`); await wait(1300); const e = await plans(); check(e.every((x, i) => x <= a[i]) && e.join() !== a.join() || a.every(x => x === 100 || x === 0), 'level II is harder ' + JSON.stringify([a, e]));
  const inv = civ._spawn(home.id, 'blob'); await click('.cv-nav .btn', 'Colony', 1300); await hubTab('Elite'); check(/Normal raiders are on their way/.test(await text('.cv-elite')) && !(await has('.cv-eplan')), 'a normal raid goes first'); W.invasions = []; void inv;
  await click('#galaxy .tabs .tab', 'Month', 1200); t = await text('.cv-hub'); check(/Week 2: Elite raids/.test(t) && /Still standing/.test(t) && /An answer to everything/.test(t) && /Captain✓/.test(t), 'the Month tab has week 2 and the new rank'); await shot('6-month'); await clean('Month tab with week 2');

  // ---------- the paint, the sky, the button ----------
  await click('.cv-nav .btn', 'Hangar', 1500); await clicks('Crimson', '.cv-shipcard .cv-dot[title=crimson]', '', 1300); check(pn.ships.some(s => s.paint === 'crimson'), 'a ship is painted'); await shot('7-paint');
  pn.cosmetics.push('sky:ion'); home.colony.theme = 'ion'; home.colony.buf = { metal: 40, minerals: 12 }; home.colony.plots = [{ crop: 'carrot', planted: Date.now() - 2 * H, ready: Date.now() - 1 }, { crop: null, planted: 0, ready: 0 }];
  await colonyTab('Overview'); const metal = pn.res.metal; await clicks('Harvest and collect everywhere', '.cv-gather', '', 1200);
  check(pn.res.metal >= metal + 40 && !home.colony.plots[0].crop, 'both in one click'); await js(`document.querySelector('.cv-gather').scrollIntoView({ block: 'center' });`); await shot('8-sky'); await clean('colony with the new button');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
