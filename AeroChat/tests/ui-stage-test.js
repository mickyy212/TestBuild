// Stage 1 of the ultralight update, on screen: only the look is new. Every screen is opened during a raid, with wilted-age crops, a full store and
// a damaged ship, and nothing from a later stage may show. Each view gets an overlap scan. Rules: civ-stage-test.js. Everything on: ui-light-test.js.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-stage-test.js   Shots: st-*.png
process.env.PORT = '8811';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-stage');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8811', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `st-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  civ.api('bolt', 'Bolt', { type: 'civ.found', ptype: 'desert', name: 'Boltburg' });
  const W = civ._world(), pn = W.players.nova, pb = W.players.bolt, home = W.planets[pn.home];
  pn.protectedUntil = pb.protectedUntil = 0; W.nextEventAt = Date.now() + 99 * H;
  const fill = p => { p.colony.buildings = ['dome', 'farm', 'mine', 'solar', 'storage', 'spaceport', 'oxygen', 'lab', 'turret', 'park'].map((kind, i) => ({ id: 'b' + (i + 1), kind, level: 3, done: null, started: Date.now(), dep: kind === 'mine' ? 0 : null })); p.colony.nextB = 50; p.colony.pop = 30; p.colony.t = Date.now(); };
  fill(home); fill(W.planets[pb.home]);
  Object.assign(pn.res, { metal: 5000, minerals: 5000, food: 5000, energy: 5000, science: 5000, crystal: 500, titanium: 500, quantum: 100, money: 500 });
  // a second colony, for the pet to move to
  const two = Object.values(W.planets).find(p => !p.colony && !p.home); two.explored = true; two.name = 'Second Bubble'; two.colony = JSON.parse(JSON.stringify(home.colony)); two.colony.plots = []; pn.colonies.push(two.id);
  purse.award('nova', 1000);

  // words and controls that belong to stage 2 and later
  const LATER = 'button.cv-prep, .cv-preps, .cv-hint, .cv-alertok, .cv-plot.wilted, .cv-tech.shut, .cv-or, .cv-proj';
  const WORDS = /Garrison|Seal the stores|Divert power|Shelter colonists|Emergency Shield|Wilted|wilt|fresh for|\d fresh|reaches your stockpile|One or the other|EMP|Clean Extraction|Swarm Doctrine|Orbital Assembly|Perennial|Long-Range Survey|Industry|Your pet (?:lives|moved|raises|helps)|Move your pet|Galaxy project|galaxy project|Repair · 🫧|Next time:|undefined|NaN|\[object/;
  const plain = async msg => { const t = await js(`const G = document.getElementById('galaxy'); return { el: [...G.querySelectorAll(${JSON.stringify(LATER)})].map(e => e.className), tx: G.innerText + ' ' + [...G.querySelectorAll('[title]')].map(e => e.title).join(' ') };`); const m = (t.tx || '').match(WORDS); check(!t.el.length && !m, `${msg}: nothing from a later stage` + (t.el.length ? ' ' + t.el[0] : '') + (m ? ` "${t.tx.slice(Math.max(0, m.index - 40), m.index + 60)}"` : '')); };

  await js(`coloniesBtn.click();`); await wait(1500);
  await colonyTab('Overview'); await plain('calm colony'); await clean('calm colony at 1280x800'); await shot('1-colony');

  // the look: footpaths, named colonists, clock sky
  check(await js(`return document.querySelectorAll('.cv-paths path').length === 2;`), 'there are footpaths');
  check(await js(`const c = [...document.querySelectorAll('.cv-colonist.named')]; return c.length > 5 && c.every(n => /^\\w+ \\w+ · /.test(n.title || n.dataset.tip || ''));`), 'colonists have names and something to do');
  check(await has('.cv-daylight'), 'the sky follows the clock');
  check(await has('.cv-scene .cv-pet'), 'your pet is on this colony');

  // a raid
  civ._spawn(home.id, 'robot'); home.colony.buf = { metal: 1e6 };
  await colonyTab('Overview'); await wait(900);
  check(await has('.cv-inv') && await has('.cv-scene .ph-alert.top'), 'a raid shows its banner and pill');
  check(/going to waste/.test(await text('.cv-side')), 'a full store says what it always said');
  await plain('raid'); await clean('raid at 1280x800'); await shot('2-raid');
  for (const [a, b] of [[1600, 900], [1024, 700], [900, 700]]) { await size(a, b); await clean(`raid at ${a}x${b}`); await shot(`2-raid-${a}`); }
  await size(1280, 800);
  for (const t of ['Build', 'Farm', 'Mine']) {
    if (t === 'Farm') home.colony.plots.forEach((p, i) => { if (i < 3) Object.assign(p, { crop: 'carrot', planted: Date.now() - 50 * H, ready: Date.now() - 40 * H }); });
    await colonyTab(t); await plain(t + ' tab'); if (t === 'Farm') { check(/✨ Ready!/.test(await text('.cv-plot.ready')), 'a crop that has been ripe for days is simply ready'); await shot('3-farm'); }
  }

  // the other screens
  pn.tech.push('deepspace', 'fortify', 'automine');
  await clicks('Research', '.cv-nav .btn', 'Research', 1300); await plain('Research');
  check(await js(`return document.querySelectorAll('.cv-tech').length;`) === 30, 'the tree has the 30 researches it always had'); await shot('4-research');
  await clicks('a tier 5 research', '.cv-tech', 'Deterrence Grid'); await plain('research card');
  pn.ships = [{ id: 's1', cls: 'defender', name: 'Buddy', lvl: 1, hp: 60, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' }];
  await clicks('Hangar', '.cv-nav .btn', 'Hangar', 1200); await plain('Hangar');
  check(await js(`return [...document.querySelectorAll('.cv-hangar .btn')].filter(b => /Repair/.test(b.textContent)).length;`) === 2, 'repairs cost Metal or Money'); await clean('hangar'); await shot('5-hangar');
  // a slow PC restyles the chips late: the bar then wraps to more rows long after the panel was placed
  const rows = () => js(`return new Set([...document.querySelectorAll('#galaxy .cv-res > *')].map(e => Math.round(e.getBoundingClientRect().top))).size;`);
  const r0 = await rows(); await js(`document.querySelectorAll('#galaxy .cv-res > *').forEach(e => { e.style.paddingRight = '60px'; });`); await wait(300);
  check(await rows() > r0, `the resource bar wraps to more rows (${r0} -> ${await rows()})`); await clean('hangar, after the resource bar grew late');
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200);
  for (const t of await js(`return [...document.querySelectorAll('.cv-hub .tabs .tab')].map(x => x.textContent);`)) { await click('.cv-hub .tabs .tab', t.replace(/[^\w ]/g, '').trim()); await plain('Hub ' + t.trim()); if (/Today/.test(t)) await shot('6-hub'); }

  // a lost raid
  const inv = W.invasions.find(i => i.planet === home.id); inv.strength = 9000; inv.hitAt = Date.now() - 1; civ.api('nova', 'Nova', { type: 'civ.state' });
  await colonyTab('Overview'); await plain('after a lost raid');
  await click('.cv-nav .btn', 'Map', 1300); await plain('Star Map'); await clean('map'); await shot('7-map');
  await colonyTab('Overview');
  for (const [h, n] of [[18, 'dusk'], [23, 'night']]) { await js(`Date.prototype.getHours = () => ${h}; Date.prototype.getMinutes = () => 0;`); await colonyTab(); await shot('8-' + n); }

  // the tutorial only teaches what is live
  const tour = async chapter => {
    await js(`document.querySelector('.cv-tutbtn').click();`); await wait(600);
    await js(`[...document.querySelectorAll('.cv-tutmenu .cv-row')].find(r => r.textContent.includes('${chapter}')).querySelector('button').click();`); await wait(900);
    const steps = [];
    for (let i = 0; i < 12; i++) {
      const t = await js(`const b = document.querySelector('.cv-tut'), n = b && b.querySelector('.next'); return n ? b.querySelector('.ch').textContent.split('· ')[1] + ' ' + b.querySelector('.t').textContent + (b.classList.contains('missing') ? ' MISSING' : '') : '';`);
      if (!t) break;
      steps.push(t);
      await js(`const n = document.querySelector('.cv-tut .next'); if (n) n.click();`); await wait(800);
    }
    await js(`const x = document.querySelector('.cv-tut .x'); if (x) x.click();`); await wait(300);
    return steps;
  };
  const steps = await tour('Survival');
  check(steps.length === 4 && /^4\/4/.test(steps[3]) && !/Be there|Know your|Industry has|Your pet|Emergency|MISSING/.test(steps.join()), 'the Survival tour says nothing about later rules' + ' ' + JSON.stringify(steps));
  for (const [ch, tab] of [['Farming', 'Farm'], ['Mining & collecting', 'Overview']]) { await colonyTab(tab); const s = await tour(ch); check(/^4\/4/.test(s[s.length - 1]) && !/Fresh is|When storage|MISSING/.test(s.join()), `…nor does ${ch} ` + JSON.stringify(s)); }
  await click('.cv-nav .btn', 'Research', 1300); const res = await tour('tech tree'); check(/^4\/4/.test(res[res.length - 1]) && !/One or the/.test(res.join()), '…nor does Research ' + JSON.stringify(res));
  await click('.cv-nav .btn', 'Hangar', 1200); const ships = await tour('Ships & exploring'); check(/^6\/6/.test(ships[ships.length - 1]) && !/Bubbles/.test(ships.join()), '…nor does Ships & exploring ' + JSON.stringify(ships));
  await click('.cv-nav .btn', 'Hub', 1200); const hubT = await tour('The Hub'); check(hubT.length === 9 && /^10\/10/.test(hubT[8]) && !/project/i.test(hubT.join()), '…nor does The Hub ' + JSON.stringify(hubT));

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
