// Stage 9 on screen: signals, planning a trip, the choice, joining a friend, the welcome-back card and the new tutorial steps, clicked with the
// real mouse, with overlap scans. Rules: civ-exp-test.js.   Shots: ex-*.png
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-exp-test.js
process.env.PORT = '8824';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '26'; // whatever CFG.lightStage says
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-exp');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8824', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `ex-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const clean = async msg => { await js(`galaxy.scrollTop = 0;`); await wait(500); // click() above scrolls the map screen, which a player can’t
    const o = await overlaps(); check(Array.isArray(o) && !o.length, 'nothing overlaps: ' + msg + (o && o.length ? ' ' + JSON.stringify(o) : '')); };
  const size = async (W, Hh) => { w.setContentSize(W, Hh); await wait(700); };
  const colonyTab = async t => { await click('.cv-nav .btn', 'Colony'); if (t) await click('.cv-side .tabs .tab', t); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); localStorage.removeItem('cvSideHidden'); Date.prototype.getHours = () => 12;`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  civ.api('bolt', 'Bolt', { type: 'civ.found', ptype: 'desert', name: 'Boltburg' });
  const W = civ._world(), pn = W.players.nova, pb = W.players.bolt, home = W.planets[pn.home], CFG = civ._cfg;
  for (const i in W.light.start) W.light.start[i] = Date.now() - 900 * H; pn.protectedUntil = pb.protectedUntil = 0; W.nextEventAt = Date.now() + 99 * H;
  const fill = p => { p.colony.buildings = ['dome', 'farm', 'mine', 'solar', 'storage', 'spaceport', 'oxygen', 'lab', 'turret', 'park'].map((kind, i) => ({ id: 'b' + (i + 1), kind, level: 3, done: null, started: Date.now(), dep: kind === 'mine' ? 0 : null })); p.colony.nextB = 50; p.colony.pop = 30; p.colony.t = Date.now(); };
  fill(home); fill(W.planets[pb.home]);
  Object.assign(pn.res, { metal: 5000, minerals: 5000, food: 5000, energy: 5000, science: 5000, crystal: 500, titanium: 500, quantum: 100, money: 500 });
  // a second colony, for the pet to move to
  const two = Object.values(W.planets).find(p => !p.colony && !p.home); two.explored = true; two.name = 'Second Bubble'; two.colony = JSON.parse(JSON.stringify(home.colony)); two.colony.plots = []; pn.colonies.push(two.id);
  purse.award('nova', 1000);
  const bub = async () => purse.spend('nova', 0);

  const clear = () => js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`);
  const HP = { explorer: 46, defender: 148, interceptor: 100, cargo: 74 };
  const ship = (id, cls, o = {}) => ({ id, cls, name: 'Buddy ' + id, lvl: 1, hp: HP[cls], hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua', ...o });
  const cardAt = n => js(`const b = document.querySelectorAll('.cv-opt')[${n}]; return b ? b.textContent : '';`), pct = s => +(/(\d+)%/.exec(s) || [])[1];
  const bolt = (t, d = {}) => civ.api('bolt', 'Bolt', { type: 'civ.' + t, ...d });
  const arrive = async () => { for (const p of [pn, pb]) for (const s of p.ships) if (s.mission && !s.mission.arrived) s.mission.arrive = Date.now() - 1; for (const x of W.expeditions) if (!x.here) x.arrive = Date.now() - 1; civ.tick(); await wait(1500); };
  civ.api('nova', 'Nova', { type: 'civ.state' });
  const X = W.systems.map(s => s.x), Y = W.systems.map(s => s.y);
  W.signals.length = 0; civ._setRand(() => 0.5);
  const spots = W.systems; // between four systems, where the game puts them too
  const mid = (a, b) => ({ x: Math.round((spots[a].x + spots[b].x) / 2), y: Math.round((spots[a].y + spots[b].y) / 2) });
  W.signals.push({ id: 'gA', kind: 'wreck', lvl: 1, ...mid(0, 4), end: Date.now() + 20 * H, by: {} }, { id: 'gB', kind: 'camp', lvl: 3, ...mid(1, 5), end: Date.now() + 9 * H, by: {} }, { id: 'gC', kind: 'nebula', lvl: 2, ...mid(3, 7), end: Date.now() + 25 * H, by: {} });
  pn.ships = [ship('s1', 'cargo'), ship('s2', 'explorer'), ship('s3', 'interceptor'), ship('s4', 'interceptor')]; pb.ships = [{ ...ship('s1', 'interceptor'), name: 'Zappy', at: pb.home, owner: 'bolt' }];

  // ---------- plan a trip ----------
  await js(`coloniesBtn.click();`); await wait(1500); await clear();
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); await click('.cv-hub .tabs .tab', 'Today');
  check(await js(`return document.querySelectorAll('.cv-exp .cv-row').length === 3 && /Raider Camp ★★★/.test(document.querySelector('.cv-exp').textContent);`), 'the Hub lists the three signals');
  await clean('expedition card'); await js(`document.querySelector('.cv-exp').scrollIntoView({ block: 'start' });`); await shot('1-hub');
  await clicks('Plan a trip', '.cv-exp .cv-row .btn', 'Plan a trip', 1600);
  check(/Drifting Freighter ★/.test(await text('.cv-card .titlebar')) && await js(`return document.querySelectorAll('.cv-card .cv-opt').length === 3 && document.querySelectorAll('.cv-sig').length === 3;`), 'it opens the Star Map at that signal');
  check(isNaN(pct(await cardAt(0))) || !/%$/.test((await text('.cv-opt .top'))), 'no chance before a ship is picked');
  await clicks('the Cargo Ship', '.cv-sigplan label', 'Buddy s1', 250); const c1 = pct(await cardAt(0)); await clicks('the Explorer', '.cv-sigplan label', 'Buddy s2', 250); const promised = pct(await cardAt(0)), p2 = pct(await cardAt(1));
  check(c1 === 94 && promised === 95 && p2 > 75, `the chances follow the ships: ${[c1, promised, p2]}`);
  await clean('signal card'); await shot('2-plan');
  await clicks('a third ship', '.cv-sigplan label', 'Buddy s3', 250); check(await js(`return document.querySelector('.cv-sigplan input[value=s4]').disabled;`), 'a fourth ship is off'); await clicks('untick it', '.cv-sigplan label', 'Buddy s3', 250);
  for (const [a, b] of [[1024, 700], [900, 700]]) { await size(a, b); await clean(`signal card at ${a}x${b}`); } await size(1280, 800);
  await clicks('Start the expedition', '.cv-sigplan .btn', 'Start the expedition', 1600);
  check(pn.ships[0].mission && pn.ships[1].mission && !pn.ships[2].mission, 'two ships are on their way');
  check(/Your ships arrive in/.test(await text('.cv-expbox')), 'the card says when they arrive'); await shot('3-flying');
  await clicks('Hangar', '.cv-nav .btn', 'Hangar', 1200); check(/Flying to the Drifting Freighter · arrives in/.test(await text('.cv-hangar')), 'so does the Hangar');

  // ---------- arrive and choose ----------
  await clear(); await arrive(); check(await js(`return [...document.querySelectorAll('#toasts .toast')].some(t => /reached the Drifting Freighter/.test(t.textContent));`), 'a message says they are there');
  check(/At the Drifting Freighter · waiting for your choice/.test(await text('.cv-hangar')) && await js(`return [...document.querySelectorAll('.cv-nav .btn')].find(b => /Hub/.test(b.textContent)).querySelector('.badge') !== null;`), 'the Hangar and the Hub button say a choice is waiting'); await clear();
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); check(pct(await cardAt(0)) === promised && await js(`const b = [...document.querySelectorAll('.cv-hub .cv-sec')]; return b.findIndex(x => x.classList.contains('cv-exp')) === 1;`), 'the choice is on top in the Hub, with the chance the plan promised'); await js(`document.querySelector('.cv-exp').scrollIntoView({ block: 'start' });`); await shot('4-choose'); await clean('the choice');
  const m0 = pn.res.metal; await clicks('Empty the cargo hold', 'button.cv-opt', 'Empty the cargo hold', 1500);
  check(pn.res.metal === m0 + 140 && /It worked!/.test(await text('.cv-trip')) && /🔩 140/.test(await text('.cv-trip')), 'it worked: ' + (await text('.cv-trip'))); await shot('5-result'); await clicks('Nice!', '.cv-trip .btn', 'Nice', 500);
  check(/Last trip: Drifting Freighter ★/.test(await text('.cv-lasttrip')) && /You’ve been here/.test(await text('.cv-exp')), 'the Hub remembers the trip'); await clear();

  // ---------- together ----------
  bolt('expsend', { signal: 'gB', ships: ['s1'] }); await wait(1300);
  check(/Bolt could use your help/.test(await text('.cv-exp')), 'the Hub says that a friend could use help'); await js(`const r = [...document.querySelectorAll('.cv-exp .cv-row')].find(x => /Raider Camp/.test(x.textContent)); r.querySelector('button').click();`); await wait(1600);
  await clicks('Join Bolt', '.cv-sigplan label', 'Join Bolt', 250); await clicks('an Interceptor', '.cv-sigplan label', 'Buddy s3', 250); const joint = pct(await cardAt(0)); await shot('6-join');
  await clicks('Join', '.cv-sigplan .btn', 'Join Bolt', 1600); check(W.expeditions.length === 1 && W.expeditions[0].crew.nova, 'we are in'); check(/Bolt chooses what to do/.test(await text('.cv-expbox')), 'the card says who chooses');
  await clear(); await arrive(); const said = bolt('state').me.exps[0].options[0].chance; check(said === joint, `the chance together is what the plan said (${joint}%)`);
  civ._setRand(() => 0.99); bolt('expchoose', { exp: W.expeditions[0].id, choice: 'ambush' }); civ._setRand(() => 0.5); await wait(1500);
  check(pn.expTrips[0].hurt.length === 1 && pn.ships[2].hp < 100 && await js(`return [...document.querySelectorAll('#toasts .toast')].some(t => /Ambush them” went wrong. Your ships are damaged/.test(t.textContent));`), 'it goes wrong, and it says what that means'); await clear();
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); check(/went wrong\. Damaged: Buddy s3\. You went with Bolt/.test(await text('.cv-lasttrip')), 'the Hub tells the story: ' + (await text('.cv-lasttrip')));

  // ---------- welcome back ----------
  home.colony.buf = { metal: 120, energy: 60 }; home.colony.plots[0] = { ...home.colony.plots[0], crop: 'corn', planted: Date.now() - 3 * H, ready: Date.now() - 2 * H }; pn.daily = null;
  pn.lastRes = { ...pn.res, metal: pn.res.metal - 250, food: pn.res.food + 80 }; const was = Date.now() - 9 * H; pn.seen = was;
  pn.reports.unshift({ id: 'r1', ts: Date.now() - 4 * H, planet: home.name, planetId: home.id, owner: 'Nova', faction: 'gremlin', won: true, ships: [], helpers: [], loot: {} }); pn.log.unshift({ ts: Date.now() - 3 * H, icon: '🧪', text: 'Research finished: Better Drills! +20% mining.' });
  await clicks('Star Map after 9 hours', '.cv-nav .btn', 'Map', 1800); const rc = await text('.cv-recap');
  check(/You were away 9h/.test(await text('.cv-back-card .titlebar')) && /▲ .*🔩 250/.test(rc) && /▼ .*🥕/.test(rc) && /Rust Reavers were beaten at Bubbleton/.test(rc) && /Research finished: Better Drills\./.test(rc) && /To collect: /.test(rc) && /1 ripe crop/.test(rc) && /daily supply crate/.test(rc) && !/undefined|NaN|\[object/.test(rc), 'the welcome-back card tells it all: ' + (await text('.cv-back-card .titlebar')) + ' ' + rc); await shot('7-welcome');
  await clicks('To my colony', '.cv-recap .btn', 'To my colony', 1600); check(!pn.recap && !(await has('.cv-recap')) && await has('.cv-scene'), 'it closes, and goes there'); await clicks('Hub again', '.cv-nav .btn', 'Hub', 1200); check(!(await has('.cv-recap')), 'and it does not come back');

  // ---------- tutorial ----------
  const tour = async (chapter, name, sh) => {
    await js(`document.querySelector('.cv-tutbtn').click();`); await wait(600); await js(`[...document.querySelectorAll('.cv-tutmenu .cv-row')].find(r => r.textContent.includes('${chapter}')).querySelector('button').click();`); await wait(900);
    const steps = []; for (let i = 0; i < 14; i++) {
      const t = await js(`const b = document.querySelector('.cv-tut'), n = b && b.querySelector('.next'); return n ? b.querySelector('.ch').textContent.split('· ')[1] + ' ' + b.querySelector('.t').textContent + (b.classList.contains('missing') ? ' MISSING' : '') : '';`);
      if (!t) break; steps.push(t); if (t.includes(name)) await shot(sh); await js(`const n = document.querySelector('.cv-tut .next'); if (n) n.click();`); await wait(800); }
    await js(`const x = document.querySelector('.cv-tut .x'); if (x) x.click();`); await wait(300); return steps;
  };
  const hubT = await tour('The Hub', 'Expeditions', '8-tutorial'); check(hubT.some(x => /^5\/\d+ Expeditions 🛰️$/.test(x)), 'the Hub tour explains expeditions ' + JSON.stringify(hubT));
  await click('.cv-nav .btn', 'Map', 1500); const shipT = await tour('Ships & exploring', 'Signals', '9-tutorial'); check(shipT.some(x => /Signals from deep space/.test(x) && !/MISSING/.test(x)), 'the ships tour points at a signal ' + JSON.stringify(shipT));

  // ---------- classic look ----------
  await w.loadURL(`${BASE}/?quiet&classic`); await wait(1800);
  if (await js(`return getComputedStyle(signon).display !== 'none' && !!signonBtn.offsetWidth;`)) { await js(`nameIn.value='Nova'; pwIn.value='bubbles1'; signonBtn.click();`); await wait(1500); }
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); coloniesBtn.click();`); await wait(1600); await click('.cv-nav .btn', 'Map', 1800);
  await js(`[...document.querySelectorAll('.cv-sig')].find(n => /Singing/.test(n.title || n.dataset.tip)).click();`); await wait(600); check(/Follow the song/.test(await text('.cv-sigplan')), 'classic look: the signal opens'); await shot('10-classic'); await clean('classic signal card');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
