// The ultralight update, on screen: every new control is CLICKED with the real mouse (a covered button fails), then the sky through the day,
// the classic look, a visitor's view with the action bar, and the news TV. Each view gets an overlap scan. Rules: civ-light-test.js.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-light-test.js   Shots: li-*.png
process.env.PORT = '8807';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '7'; // everything on, whatever CFG.lightStage says. Stage 1 on screen: ui-stage-test.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-light');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8807', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `li-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const W = civ._world(), pn = W.players.nova, pb = W.players.bolt, home = W.planets[pn.home], CFG = civ._cfg;
  for (const i in W.light.start) W.light.start[i] = Date.now() - 900 * H; pn.protectedUntil = pb.protectedUntil = 0; W.nextEventAt = Date.now() + 99 * H;
  const fill = p => { p.colony.buildings = ['dome', 'farm', 'mine', 'solar', 'storage', 'spaceport', 'oxygen', 'lab', 'turret', 'park'].map((kind, i) => ({ id: 'b' + (i + 1), kind, level: 3, done: null, started: Date.now(), dep: kind === 'mine' ? 0 : null })); p.colony.nextB = 50; p.colony.pop = 30; p.colony.t = Date.now(); };
  fill(home); fill(W.planets[pb.home]);
  Object.assign(pn.res, { metal: 5000, minerals: 5000, food: 5000, energy: 5000, science: 5000, crystal: 500, titanium: 500, quantum: 100, money: 500 });
  // a second colony, for the pet to move to
  const two = Object.values(W.planets).find(p => !p.colony && !p.home); two.explored = true; two.name = 'Second Bubble'; two.colony = JSON.parse(JSON.stringify(home.colony)); two.colony.plots = []; pn.colonies.push(two.id);
  purse.award('nova', 1000);
  const bub = async () => purse.spend('nova', 0);

  // ---------- preparations ----------
  await js(`coloniesBtn.click();`); await wait(1500);
  for (const [id, re] of [['evacuate', 'Seal the stores'], ['divert', 'Divert power'], ['shelter', 'Shelter colonists']]) {
    W.invasions = []; await js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`); const inv = civ._spawn(home.id, 'gremlin'); home.colony.buf = { food: 40 };
    const had = pn.res.food;
    await colonyTab('Overview');
    if (id === 'evacuate') { check(await js(`return document.querySelectorAll('button.cv-prep').length;`) === 3, 'a raid offers three preparations'); await clean('raid at 1280x800'); await shot('1-raid');
      check(await js(`const s = document.querySelector('.cv-side').getBoundingClientRect(); const t = [...document.querySelectorAll('#toasts .toast')]; return t.length > 0 && t.every(x => x.getBoundingClientRect().right <= s.left);`), 'pop-up messages stay off the panel'); }
    await clicks(re, 'button.cv-prep', re);
    check(inv.prep === id, `${id} is chosen on the server`);
    check(await js(`return document.querySelectorAll('button.cv-prep').length === 0 && /${re}/.test(document.querySelector('.cv-prep.chosen').textContent);`), `${id}: the choice shows and the others are gone`);
    if (id === 'evacuate') check(pn.res.food >= had + 40, 'sealed stores reached the stockpile');
  }
  await shot('2-prep');

  // ---------- Emergency Shield ----------
  await js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`); // three raids in ten seconds only happen here
  const b0 = await bub();
  await clicks('Emergency Shield', '.cv-preps .btn', 'Emergency Shield');
  check(await js(`return [...document.querySelectorAll('.float')].some(x => /Type YES/.test(x.textContent));`), 'it asks before spending'); await shot('3-shield');
  await clicks('Cancel', '.float .foot .btn', 'Cancel');
  check(W.invasions.some(i => i.planet === home.id && i.status !== 'done') && (await bub()) === b0, 'Cancel spends nothing');
  await click('.cv-preps .btn', 'Emergency Shield'); await js(`document.querySelector('.float .body input').value = 'yes';`);
  await clicks('Raise the shield', '.float .foot .btn', 'Raise');
  check(W.invasions.find(i => i.planet === home.id).cancelled === true, 'the raid is cancelled');
  check((await bub()) === b0 - CFG.shieldBubbles, `it cost ${CFG.shieldBubbles} Bubbles ${b0} -> ${await bub()}`);
  check(!(await has('.cv-inv')) && !(await has('.cv-scene .ph-alert.top')), 'banner and pill are gone');

  // ---------- wilted crop ----------
  home.colony.plots.forEach((p, i) => { if (i < 3) Object.assign(p, { crop: 'carrot', planted: Date.now() - 50 * H, ready: Date.now() - (i ? 1 : 40) * H }); });
  await colonyTab('Farm');
  check(/Wilted · 50% left/.test(await text('.cv-plot.wilted')), 'a wilted crop says what is left'); check(/fresh/.test(await text('.cv-plot.ready')), 'a ripe one says how long it stays fresh'); await shot('4-wilted');
  const harvest = async sel => { const f = pn.res.food; await clicks(sel, sel); return pn.res.food - f; };
  const gFresh = await harvest('.cv-plot.ready'), gWilt = await harvest('.cv-plot.wilted');
  check(gWilt > 0 && gWilt < gFresh * .75, `a wilted harvest gives about half (${gWilt} of ${gFresh})`);

  // ---------- pet ----------
  await colonyTab('Overview');
  check(/Your pet lives here/.test(await text('.cv-side')), 'home shows where the pet lives');
  await click('.cv-nav .btn', 'Map', 1300);
  await js(`const p = [...document.querySelectorAll('.cv-pl')].find(n => n.title.includes('Second Bubble') || n.textContent.includes('Second Bubble') || n.dataset.id === '${two.id}'); if (p) p.click(); await new Promise(r => setTimeout(r, 700));`);
  await click('#galaxy button', 'Open colony|Go to colony|Enter|Visit colony|Manage', 1300);
  if (!/Second Bubble/.test(await text('.cv-scene .title'))) { console.log('     map card: ' + (await text('.cv-card')).slice(0, 300)); }
  await click('.cv-side .tabs .tab', 'Overview');
  await clicks('Move your pet here', '.cv-side button', 'Move your pet here');
  check(pn.petAt === two.id && /Your pet lives here/.test(await text('.cv-side')), 'the pet moved'); await shot('5-pet');

  // ---------- capstone pair ----------
  for (const t of ['deepspace', 'genetic', 'discovery', 'automine', 'drones', 'hydro', 'cargobays', 'fortify']) if (!pn.tech.includes(t)) pn.tech.push(t);
  pn.research = null;
  await clicks('Research', '.cv-nav .btn', 'Research', 1300);
  await clicks('the EMP Grid', '.cv-tech', 'EMP Grid');
  check(/One or the other/.test(await text('.cv-tcard')), 'the card warns about the pair'); check(!/object/.test(await text('.cv-tcard')) && /Needs: .*Fortified Domes/.test(await text('.cv-tcard')), 'and names what it needs'); await shot('6-capstone');
  await clicks('Research on the card', '.cv-tcard .btn', 'Research');
  check(pn.research && pn.research.id === 'emp', 'the research started');
  check(await js(`return [...document.querySelectorAll('.cv-tech.shut')].length >= 1;`), 'its other half is closed');
  const off = await js(`const x = n => { const r = n.getBoundingClientRect(); return r.left + r.width / 2; }, b = document.querySelector('.cv-tech.busy'); return Math.min(...[...document.querySelectorAll('.cv-or')].map(o => Math.abs(x(o) - x(b))));`);
  check(off < 2, 'the research in progress stays in its column (' + off + ' px off)'); await shot('6b-busy');
  await clicks('the closed half', '.cv-tech.shut');
  check(await js(`return ![...document.querySelectorAll('.cv-tcard .btn')].some(b => /Research/.test(b.textContent) && !b.disabled);`), 'the closed half cannot be researched');
  check(/Closed: your scientists are working on EMP Grid/.test(await text('.cv-tcard .cv-hint')), 'and says why: ' + (await text('.cv-tcard .cv-hint')));

  // ---------- project pledge ----------
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200);
  for (const t of ['Today', 'Galaxy']) { if (!(await has('.cv-proj'))) await click('.cv-hub .tabs .tab', t); }
  check(await has('.cv-proj'), 'the galaxy project is in the Hub');
  const m0 = pn.res.metal, b1 = await bub(), g0 = W.project ? W.project.given : 0;
  await js(`const c = document.querySelector('.cv-proj'); [...c.querySelectorAll('label')].forEach(l => { const i = l.querySelector('input'); if (/^🔩/.test(l.textContent)) i.value = 20; if (/^🫧/.test(l.textContent)) i.value = 5; });`);
  await clicks('Give to the project', '.cv-proj .btn', 'Give to the project');
  check(W.project.given > g0 && pn.res.metal <= m0 - 20 && (await bub()) === b1 - 5, `the pledge took 20 Metal and 5 Bubbles, +${W.project.given - g0} points`);
  check((await text('.cv-bub')).includes((b1 - 5).toLocaleString()) || (await text('.cv-bub')).replace(/\D/g, '') === String(b1 - 5), 'the Hub shows the new Bubbles: ' + (await text('.cv-bub')));
  await js(`document.querySelector('.cv-proj').scrollIntoView({ block: 'center' });`); await shot('7-project');

  // ---------- repair with Bubbles ----------
  const ship = id => ({ id, cls: 'defender', name: 'Buddy ' + id, lvl: 1, hp: 60, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  pn.ships = [ship('s1'), ship('s2')];
  await clicks('Hangar', '.cv-nav .btn', 'Hangar', 1200);
  const b2 = await bub();
  await clicks('Repair with Bubbles', '.cv-hangar .btn', 'Repair · 🫧');
  const b3 = await bub();
  check(pn.ships[0].hp > 100 && b3 < b2, `the ship is whole again for ${b2 - b3} Bubbles`);
  purse.spend('nova', b3 - Math.ceil((b2 - b3) * 1.5)); await wait(300); pn.ships = [ship('s1'), ship('s2')]; await click('.cv-nav .btn', 'Hangar', 1200);
  await click('.cv-hangar .btn', 'Repair · 🫧'); await wait(300);
  check(await js(`return [...document.querySelectorAll('.cv-hangar .btn')].filter(b => /Repair · 🫧/.test(b.textContent)).every(b => b.disabled);`), 'the next ship’s button greys out when the Bubbles ran out'); await shot('8-hangar');
  purse.award('nova', 500);

  // ---------- footpaths: people go to the jobs the colony really has ----------
  W.invasions = []; pn.ships = []; home.colony.pop = 30;
  home.colony.buildings[7].done = Date.now() + 3 * H; home.colony.buildings[7].started = Date.now();
  await colonyTab('Overview');
  const folk = () => js(`return [...document.querySelectorAll('.cv-colonist[data-doing]')].map(n => ({ x: parseFloat(n.style.left), y: parseFloat(n.style.top), doing: n.dataset.doing, tip: n.title || n.dataset.tip || '', inside: n.classList.contains('inside') }));`);
  check(await js(`return document.querySelectorAll('.cv-paths path').length === 2;`), 'there are footpaths');
  const f0 = await folk(); await wait(5000); const f1 = await folk();
  check(f1.filter((p, i) => Math.hypot(p.x - f0[i].x, p.y - f0[i].y) > 15).length >= 3, `people walk about (${f1.filter((p, i) => Math.hypot(p.x - f0[i].x, p.y - f0[i].y) > 15).length} of ${f1.length})`);
  check(f1.some(p => /building the lab/.test(p.tip)) && f1.some(p => /works at the farm/.test(p.tip)), 'a builder is at the lab, workers have their own jobs: ' + [...new Set(f1.map(p => p.tip.split(' · ')[1]))].join(', '));
  await shot('13-paths');
  await colonyTab(); const f2 = await folk();
  check(f2.filter((p, i) => Math.hypot(p.x - f1[i].x, p.y - f1[i].y) < 140).length >= f2.length - 1, 'a redraw leaves people where they were');
  civ._spawn(home.id, 'blob'); await colonyTab(); const home3 = f => f.every(p => p.doing === 'shelter' ? p.inside : p.doing === 'work'); let f3 = await folk(); for (let i = 0; i < 40 && !home3(f3); i++) { await wait(1000); f3 = await folk(); } // they walk slower when the PC is busy
  check(f3.length > 5 && home3(f3), 'a raid sends everyone but the gunners home ' + JSON.stringify(f3.map(p => p.doing + (p.inside ? '+in' : '')))); await shot('14-shelter');
  W.invasions = []; home.colony.buildings[7].done = null;

  // ---------- the sky through the day ----------
  for (const [h, n] of [[7, 'morning'], [18, 'dusk'], [23, 'night']]) {
    await js(`Date.prototype.getHours = () => ${h}; Date.prototype.getMinutes = () => 0;`);
    await colonyTab();
    const bg = await js(`const d = document.querySelector('.cv-daylight'), g = document.querySelector('.cv-ground'); return d ? { bg: getComputedStyle(d).backgroundImage, under: !!(d.compareDocumentPosition(g) & 4) } : null;`);
    check(bg && /rgba/.test(bg.bg) && bg.under, `${n} tints the sky, behind the planet`);
    await shot('9-' + n);
  }
  home.colony.theme = 'starry'; await colonyTab(); check(!(await has('.cv-daylight')), 'a bought sky is left alone'); home.colony.theme = 'day';
  await js(`Date.prototype.getHours = () => 12;`);

  // ---------- news TV and raid pill together, at every size ----------
  civ._spawn(home.id, 'robot');
  await colonyTab('Overview');
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: home.id, f: .3, d: 100 });
  await wait(1500);
  check(await has('.cv-tv') && await has('.cv-scene .ph-alert.top'), 'a visitor during a raid: TV and pill both show');
  for (const [a, b] of [[1280, 800], [1600, 900], [1024, 700], [900, 700]]) { await size(a, b); await clean(`TV, pill and action bar at ${a}x${b}`); await shot(`10-tv-${a}`); }
  await size(1280, 800);

  // ---------- visitor's view ----------
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: home.id, leave: true });
  civ._spawn(pb.home, 'blob');
  await click('.cv-nav .btn', 'Map', 1300);
  await js(`const p = [...document.querySelectorAll('.cv-pl')].find(n => (n.dataset.tip || n.title || '').includes('Bolt’s colony')); p.click(); await new Promise(r => setTimeout(r, 700));`);
  await clicks('Visit Bolt', '#galaxy button', 'Visit Bolt', 1600);
  check(await has('.cv-pbar') && !(await has('button.cv-prep')), 'a visitor gets the action bar and no preparations');
  for (const [a, b] of [[1280, 800], [1024, 700], [900, 700]]) { await size(a, b); await clean(`visitor at ${a}x${b}`); await shot(`11-visit-${a}`); }
  await size(1280, 800);

  // the tutorial only teaches what is live
  const lit = {}, marked = () => js(`const h = document.querySelector('.cv-tut-hi').getBoundingClientRect(), y = h.top + h.height / 2; const c = [...document.querySelectorAll('.cv-hub .cv-sec')].find(e => { const r = e.getBoundingClientRect(); return r.top < y && r.bottom > y; }); return c ? (c.classList.contains('cv-proj') ? 'project' : c.querySelector('h4').textContent) : '';`); // which Hub card the outline is on
  const tour = async chapter => {
    await js(`document.querySelector('.cv-tutbtn').click();`); await wait(600);
    await js(`[...document.querySelectorAll('.cv-tutmenu .cv-row')].find(r => r.textContent.includes('${chapter}')).querySelector('button').click();`); await wait(900);
    const steps = [];
    for (let i = 0; i < 12; i++) {
      const t = await js(`const b = document.querySelector('.cv-tut'), n = b && b.querySelector('.next'); return n ? b.querySelector('.ch').textContent.split('· ')[1] + ' ' + b.querySelector('.t').textContent + (b.classList.contains('missing') ? ' MISSING' : '') : '';`);
      if (!t) break;
      steps.push(t); if (/Know your/.test(t)) await shot('13-tutorial'); if (/Fresh is/.test(t)) await shot('14-tutorial-crops'); if (/When storage/.test(t)) await shot('15-tutorial-storage'); if (/Industry has/.test(t)) await shot('16-tutorial-industry'); if (/One or the/.test(t)) await shot('17-tutorial-pairs'); if (/Your pet helps/.test(t)) await shot('18-tutorial-pet'); if (/Emergency Shield/.test(t)) await shot('19-tutorial-shield'); if (/Repair with/.test(t)) await shot('20-tutorial-repair'); if (/Galaxy projects/.test(t)) await shot('21-tutorial-project'); if (/Galaxy (?:events|projects)/.test(t)) lit[t.replace(/^\S+ /, '')] = await marked();
      await js(`const n = document.querySelector('.cv-tut .next'); if (n) n.click();`); await wait(800);
    }
    await js(`const x = document.querySelector('.cv-tut .x'); if (x) x.click();`); await wait(300);
    return steps;
  };
  const steps = await tour('Survival');
  check(steps.length === 9 && /^3\/9 Industry has a price/.test(steps[2]) && /^4\/9 Your pet helps/.test(steps[3]) && /^7\/9 Be there/.test(steps[6]) && /^8\/9 Know your enemy/.test(steps[7]) && /^9\/9 Emergency Shield/.test(steps[8]) && !/MISSING/.test(steps.join()), 'the Survival tour explains industry, the pet, raids, raiders and the shield' + ' ' + JSON.stringify(steps));
  await colonyTab('Farm'); const farm = await tour('Farming'); await colonyTab('Overview'); const coll = await tour('Mining & collecting');
  check(/^5\/5 Fresh is best/.test(farm[farm.length - 1]) && !/MISSING/.test(farm.join()), 'the Farming tour explains wilting ' + JSON.stringify(farm));
  check(coll.some(t => /^3\/5 When storage is full/.test(t)) && !/MISSING/.test(coll.join()), 'the collecting tour explains overflow ' + JSON.stringify(coll));
  await click('.cv-nav .btn', 'Research', 1300); const res = await tour('tech tree');
  check(res.some(t => /^3\/5 One or the other 🔀$/.test(t)), 'the Research tour explains the pairs ' + JSON.stringify(res));
  pn.ships = [ship('s1')]; await click('.cv-nav .btn', 'Hangar', 1200); const ships = await tour('Ships & exploring');
  check(ships.some(t => /^4\/7 Repair with Bubbles 🔧$/.test(t)), 'the ships tour explains repairs with Bubbles ' + JSON.stringify(ships)); pn.ships = [];
  await click('.cv-nav .btn', 'Hub', 1200); const hubT = await tour('The Hub');
  check(hubT.length === 10 && /^4\/11 Galaxy projects 🏗️$/.test(hubT[2]), 'the Hub tour explains the galaxy project ' + JSON.stringify(hubT));
  check(/Galaxy events/.test(lit['Galaxy events 🌟']) && lit['Galaxy projects 🏗️'] === 'project', 'and each of the two steps points at its own card ' + JSON.stringify(lit));
  check(/ship repairs and galaxy projects/.test(await js(`return [...document.querySelectorAll('.cv-res .cv-chip')].map(e => e.title || e.dataset.tip || '').find(t => /Money/.test(t)) || '';`)), 'the Money tip says Bubbles go to projects');

  // ---------- classic look ----------
  await w.loadURL(`${BASE}/?quiet&classic`); await wait(1800);
  if (await js(`return getComputedStyle(signon).display !== 'none' && !!signonBtn.offsetWidth;`)) { await js(`nameIn.value='Nova'; pwIn.value='bubbles1'; signonBtn.click();`); await wait(1500); }
  check(!(await js(`return document.documentElement.classList.contains('px');`)), 'classic look is on');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); Date.prototype.getHours = () => 18; coloniesBtn.click();`); await wait(1600);
  await clean('classic colony with a raid'); await shot('12-classic');
  for (const [a, b] of [[1024, 700]]) { await size(a, b); await clean(`classic at ${a}x${b}`); await shot(`12-classic-${a}`); }
  await size(1280, 800);
  await click('.cv-side .tabs .tab', 'Overview'); await clicks('Divert power in the classic look', 'button.cv-prep', 'Divert power');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
