// Stage 10 on screen: supply orders, helping a friend, the museum, a find from an expedition, feasts, seeds and the new tutorial steps, clicked with
// the real mouse, with overlap scans. Rules: civ-orders-test.js.   Shots: od-*.png
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-orders-test.js
process.env.PORT = '8825';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '26'; // whatever CFG.lightStage says
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-orders');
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
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `od-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const near = (a, b) => Math.abs(a - b) <= 2;
  const bub = async () => purse.spend('nova', 0);

  const clear = () => js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`);
  const HP = { explorer: 46, defender: 148, interceptor: 100, cargo: 74 };
  const ship = (id, cls, o = {}) => ({ id, cls, name: 'Buddy ' + id, lvl: 1, hp: HP[cls], hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua', ...o });
  const order = (id, need, o = {}) => ({ id, who: 'Mo Bubbles', from: 'Bubbleton', icon: '🎂', text: 'We’re throwing a birthday party. Half the colony is coming!', need, got: {}, by: {}, paid: {}, end: Date.now() + 20 * H, ...o });
  civ.api('nova', 'Nova', { type: 'civ.state' }); civ.api('bolt', 'Bolt', { type: 'civ.state' });
  pn.orders.list = [order('oA', { food: 120, metal: 80 }), order('oB', { energy: 60, minerals: 50, science: 40 }, { icon: '🔭', who: 'Ada Starling' })]; pb.orders.list = [order('oC', { food: 90, energy: 70 }, { from: 'Boltburg', who: 'Zip Cogs' })]; pb.seen = Date.now();
  const SETS = civ._sets; W.museum = { finds: {}, done: { vault: Date.now() } }; for (const f of SETS.vault.finds) W.museum.finds[f.id] = { by: ['Nova', 'Bolt'], ts: Date.now() }; W.museum.finds.mug = { by: ['Bolt'], ts: Date.now() };
  const toasts = re => js(`return [...document.querySelectorAll('#toasts .toast')].some(t => ${re}.test(t.textContent));`);

  // ---------- orders ----------
  await js(`coloniesBtn.click();`); await wait(1500); await clear();
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); await click('.cv-hub .tabs .tab', 'Today');
  const oc = await text('.cv-supply'); check(/Mo Bubbles, Bubbleton/.test(oc) && /Ada Starling/.test(oc) && /Zip Cogs, Boltburg \(Bolt\)/.test(oc) && /3 of 3 left today/.test(oc) && !/undefined|NaN|\[object/.test(oc), 'the Hub lists two orders and a friend’s: ' + oc);
  await js(`document.querySelector('.cv-supply').scrollIntoView({ block: 'start' });`); await shot('1-orders'); await clean('orders');
  const f0 = pn.res.food, $0 = pn.res.money; await clicks('Give Food', '.cv-order[data-order=oA] .btn.tiny', 'Give 120', 1200); check(near(pn.res.food, f0 - 120) && pn.res.money > $0 + 50 && /120 \/ 120/.test(await text('.cv-order[data-order=oA]')), 'one good at a time'); check(await toasts('/Delivered! You got 🪙/'), 'and it says what you got'); await clear();
  await clicks('the rest', '.cv-order[data-order=oA] .ft .btn', 'Give what I have', 1300); check(pn.orders.list.length === 1 && await toasts('/Order complete! Mo Bubbles says thank you/') && !(await has('.cv-order[data-order=oA]')), 'the order is full, and gone'); await clear();
  await clicks('Help out', '.cv-order[data-order=oC] .btn', 'Help out', 1300); check(!pb.orders.list.length && /All done|Ada Starling/.test(await text('.cv-supply')), 'a friend is helped');
  pb.orders.list = [order('oD', { food: 90 })]; civ.api('bolt', 'Bolt', { type: 'civ.orderfill', order: 'oB', give: { energy: 60 } }); await wait(1400); check(/60 \/ 60/.test(await text('.cv-order[data-order=oB]')) && /Bolt helped/.test(await text('.cv-order[data-order=oB]')), 'when a friend helps, the card follows by itself'); await clear();
  for (const [a, b] of [[1024, 700], [900, 700]]) { await size(a, b); await clean(`orders at ${a}x${b}`); } await size(1280, 800);

  // ---------- museum ----------
  await clicks('Museum', '.cv-hub .tabs .tab', 'Museum', 700); const mu = await text('.cv-hub .body');
  check(/5 of 24/.test(mu) && /Old Machines · 4 of 4✅ Mines dig 4% faster/.test(mu) && /Found by Nova, Bolt/.test(mu) && /Look for a Drifting Freighter/.test(mu) && !/undefined|NaN|\[object/.test(mu) && await js(`return document.querySelectorAll('.cv-mset').length === 6 && document.querySelectorAll('.cv-mset.done').length === 1;`), 'six sets, one full'); await shot('2-museum'); await clean('museum');
  for (const [a, b] of [[900, 700]]) { await size(a, b); await clean(`museum at ${a}x${b}`); } await size(1280, 800);
  await click('.cv-hub .tabs .tab', 'Shop', 700); check(/Museum Night Sky/.test(await text('.cv-hub .body')) && /Museum reward/.test(await text('.cv-hub .body')), 'the shop says how to get the sky');

  // ---------- a find ----------
  W.signals.length = 0; civ._setRand(() => 0.1); const S = W.systems; W.signals.push({ id: 'gA', kind: 'wreck', lvl: 3, x: Math.round((S[0].x + S[4].x) / 2), y: Math.round((S[0].y + S[4].y) / 2), end: Date.now() + 20 * H, by: {} }, ...['camp', 'nebula'].map((kind, i) => ({ id: 'g' + i, kind, lvl: 1, x: Math.round((S[1 + i].x + S[5 + i].x) / 2), y: Math.round((S[1 + i].y + S[5 + i].y) / 2), end: Date.now() + 20 * H, by: {} })));
  pn.ships = [ship('s1', 'explorer'), ship('s2', 'explorer'), ship('s3', 'explorer')];
  await click('.cv-hub .tabs .tab', 'Today', 700); await clicks('Hub again', '.cv-nav .btn', 'Hub', 1200); await js(`[...document.querySelectorAll('.cv-exp .cv-row')].find(x => /Drifting/.test(x.textContent)).querySelector('button').click();`); await wait(1600);
  check(/Lost Cargo: 1 of 4 in the museum\. .*every time/.test(await text('.cv-sigfind')), 'the plan says what there is to find: ' + (await text('.cv-sigfind'))); await clean('signal card');
  civ.api('nova', 'Nova', { type: 'civ.expsend', signal: 'gA', ships: ['s1', 's2', 's3'] }); for (const s of pn.ships) s.mission.arrive = Date.now() - 1; W.expeditions[0].arrive = Date.now() - 1; civ.tick(); await wait(1200);
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); await clicks('Search the bridge', 'button.cv-opt', 'Search the bridge', 1500); check(/For the museum: 🔔 A Ship’s Bell \(Lost Cargo\)/.test(await text('.cv-foundit')), 'a find: ' + (await text('.cv-foundit'))); await shot('3-find'); await clicks('Nice!', '.cv-trip .btn', 'Nice', 500); civ._setRand(() => 0.5); await clear();

  // ---------- food ----------
  pn.res.food = 3000; home.colony.feast = 0; await colonyTab('Overview'); check(/\+15% production.*They eat \d+/.test(await text('.cv-meals')), 'meals: ' + (await text('.cv-meals')));
  await clicks('Throw a feast', '.cv-feast .btn', 'Throw a feast', 1000); check(home.colony.feast > Date.now() && /Feast! \+15% production for another (8h 0m|7h)/.test(await text('.cv-feast')), 'a feast: ' + (await text('.cv-feast'))); await clean('feast');
  pn.res.food = 0; home.colony.hungry = 0.5; await click('.cv-nav .btn', 'Map', 900); await colonyTab('Overview'); check(/No Food! Colonists can go 2 hours without it, and they start to starve in 1h \d+m/.test(await text('.cv-meals')), 'hungry: ' + (await text('.cv-meals')));
  home.colony.hungry = 3; await click('.cv-nav .btn', 'Map', 900); await colonyTab('Overview'); check(/Starving!.*about 5%/.test(await text('.cv-meals')), 'starving: ' + (await text('.cv-meals'))); await js(`document.querySelector('.cv-meals').scrollIntoView({ block: 'center' });`); await shot('7-starving'); await clean('starving'); pn.res.food = 3000; home.colony.hungry = 0;
  await colonyTab('Farm'); const fm = await text('.cv-side'); check(/Quick and free/.test(fm) && /Galaxy Corn/.test(fm) && /A little Science/.test(fm), 'every seed with its job (Moonberries stay: they make Science)'); await js(`const n = [...document.querySelectorAll('.cv-side .pane-title')].find(x => x.textContent === 'Seeds'); if (n) n.scrollIntoView();`); await shot('4-seeds');
  pn.cosmetics.push('sky:museum', 'flag:museum'); home.colony.theme = 'museum'; home.colony.flag = 'museum'; await click('.cv-nav .btn', 'Map', 1200); await colonyTab('Overview'); check(await js(`const i = document.querySelector('.px-sky'); return !!i && /px-sky-museum/.test(i.src) && i.naturalWidth > 0;`), 'the Museum Night sky'); await shot('5-sky');

  // ---------- tutorial ----------
  const tour = async (chapter, name, sh) => {
    await js(`document.querySelector('.cv-tutbtn').click();`); await wait(600); await js(`[...document.querySelectorAll('.cv-tutmenu .cv-row')].find(r => r.textContent.includes('${chapter}')).querySelector('button').click();`); await wait(900);
    const steps = []; for (let i = 0; i < 30; i++) {
      const t = await js(`const b = document.querySelector('.cv-tut'), n = b && b.querySelector('.next'); return n ? b.querySelector('.ch').textContent.split('· ')[1] + ' ' + b.querySelector('.t').textContent + (b.classList.contains('missing') ? ' MISSING' : '') : '';`);
      if (!t) break; steps.push(t); if (t.includes(name)) await shot(sh); await js(`const n = document.querySelector('.cv-tut .next'); if (n) n.click();`); await wait(800); }
    await js(`const x = document.querySelector('.cv-tut .x'); if (x) x.click();`); await wait(300); return steps;
  };
  await click('.cv-nav .btn', 'Hub', 1200); await click('.cv-hub .tabs .tab', 'Today', 700); const hubT = await tour('The Hub', 'Supply orders', '6-tutorial'); check(hubT.some(x => /Supply orders/.test(x) && !/MISSING/.test(x)) && hubT.some(x => /Discovery museum/.test(x) && !/MISSING/.test(x)), 'the Hub tour explains both ' + JSON.stringify(hubT));

  // ---------- classic look ----------
  await w.loadURL(`${BASE}/?quiet&classic`); await wait(1800);
  if (await js(`return getComputedStyle(signon).display !== 'none' && !!signonBtn.offsetWidth;`)) { await js(`nameIn.value='Nova'; pwIn.value='bubbles1'; signonBtn.click();`); await wait(1500); }
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); coloniesBtn.click();`); await wait(1600); await click('.cv-nav .btn', 'Hub', 1500); await click('.cv-hub .tabs .tab', 'Museum', 700); check(await js(`return document.querySelectorAll('.cv-mset').length === 6;`), 'classic look: the museum opens'); await clean('classic museum'); await click('.cv-hub .tabs .tab', 'Today', 700); await clean('classic orders');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
