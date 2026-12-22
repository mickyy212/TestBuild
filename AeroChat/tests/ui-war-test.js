// Stage 8, the war economy, on screen: the odds and the risk on the raid card, raid supplies, meals, a nest struck and its wreck salvaged from the Hub,
// every control clicked with the real mouse, overlap scans, and the new tutorial steps. Rules: civ-war-test.js.   Shots: wa-*.png
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-war-test.js
process.env.PORT = '8800';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '8'; // whatever CFG.lightStage says
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-war');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8800', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `wa-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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

  // ---------- the raid card ----------
  const clear = () => js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`);
  const ship = (id, cls, o = {}) => ({ id, cls, name: 'Buddy ' + id, lvl: 1, hp: 90, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua', ...o });
  await js(`coloniesBtn.click();`); await wait(1500); await clear();
  let inv = civ._spawn(home.id, 'crystal'); civ.api('nova', 'Nova', { type: 'civ.state' }); inv.strength = Math.round(civ._defense(inv).total * 1.02);
  await colonyTab('Overview');
  const odds = await text('.cv-odds'); check(/Chance to hold: \d+% \(both waves\)\. Another \d+% to stop only one/.test(odds), 'the card shows the odds: ' + odds);
  const risk = await text('.cv-risk'); check(/lose at most: .*🪨.*(colonists|grown-ups).*building levels/.test(risk) && !/undefined|NaN/.test(risk), 'and the most it can cost: ' + risk);
  check(await js(`return [...document.querySelectorAll('button.cv-prep:not(.sup)')].every(b => /→ \\d+% to hold/.test(b.textContent));`), 'each preparation shows its odds');
  check(await js(`const b = [...document.querySelectorAll('button.sup')].find(x => /Hull plating/.test(x.textContent)); return b.disabled && /No fighting ships here/.test(b.textContent);`), 'Hull plating is off without ships');
  await clean('raid card at 1280x800'); await js(`document.querySelector('.cv-odds').scrollIntoView({ block: 'start' });`); await shot('1-raid');
  const pct = s => +/(\d+)%/.exec(s)[1], m0 = pn.res.metal, promised = pct((await js(`return [...document.querySelectorAll('button.sup')][0].textContent.split('→')[1];`)));
  await clicks('Turret ammo', 'button.sup', 'Turret ammo');
  check(inv.sup && inv.sup.ammo && pn.res.metal < m0 && await js(`return /Turret ammo/.test(document.querySelector('.cv-prep.chosen.sup').textContent);`), 'ammo is bought and marked');
  check(pct(await text('.cv-odds')) === promised, `the chance became what the button said (${promised}%)`);
  pn.ships = [ship('s1', 'defender')]; await colonyTab('Overview'); await clicks('Hull plating', 'button.sup', 'Hull plating'); check(inv.sup.plating === 1, 'plating is bought');
  await clicks('Divert power still works', 'button.cv-prep', 'Divert power'); check(inv.prep === 'divert', 'and the preparation is separate'); await shot('2-supplied');
  for (const [a, b] of [[1024, 700], [900, 700]]) { await size(a, b); await clean(`raid card at ${a}x${b}`); } await size(1280, 800);

  // ---------- meals ----------
  check(/Well fed: \+15% production, and colonists move in 25% faster\. They eat [\d.]+ Food an hour/.test(await text('.cv-meals')), 'meals: ' + (await text('.cv-meals')));
  const food = pn.res.food; pn.res.food = 20; await colonyTab('Overview'); check(/No meals right now.*Nobody starves/.test(await text('.cv-meals')), 'no food: it says so kindly'); pn.res.food = food;
  await js(`document.querySelector('.cv-meals').scrollIntoView({ block: 'center' });`); await shot('3-meals');

  // ---------- the food limit ----------
  const said = re => js(`return [...document.querySelectorAll('#toasts .toast')].some(t => ${re}.test(t.textContent));`), ripe = () => { home.colony.plots = [0, 1, 2].map(() => ({ crop: 'wheat', planted: Date.now() - 3 * H, ready: Date.now() - 1000 })); };
  const cap = civ.api('nova', 'Nova', { type: 'civ.state' }).me.foodCap; check(cap === 12000, 'two colonies with level 3 storage: room for 12000 Food (' + cap + ')');
  ripe(); await colonyTab('Farm'); check(/Food store: \d+ of 12\.0k\. .*Resource Storage/.test(await text('.cv-foodcap')), 'the Farm tab shows the food store: ' + (await text('.cv-foodcap')));
  const f8 = pn.res.food; pn.res.food = cap - 10; await colonyTab('Farm'); await clear(); await clicks('Harvest all', '.cv-side .btn', 'Harvest all', 600);
  check(pn.res.food <= cap && pn.res.food > cap - 1 && await said('/food store is full, so \\d+ Food didn’t fit/'), 'a full store says what did not fit');
  check(/food store is full/.test(await text('.cv-foodcap.cv-warn')), 'the Farm tab warns: ' + (await text('.cv-foodcap'))); check(/full/.test(await text('.cv-res .cv-chip.full')), 'the resource bar marks it: ' + (await text('.cv-res .cv-chip.full')));
  await clean('a full food store'); await shot('3b-foodfull'); pn.res.food = f8; home.colony.plots = []; await clear();

  // ---------- the daily project limit ----------
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); await click('.cv-hub .tabs .tab', 'Today');
  check(/You can give 2500 more points today/.test(await text('.cv-proj .cv-daily')), 'the project card shows today’s limit: ' + (await text('.cv-proj .cv-daily')));
  check(await js(`const l = [...document.querySelectorAll('.cv-proj label')].find(x => /Food/.test(x.title || x.dataset.tip || '')); return !!l && /×0\.25/.test(l.textContent);`), 'Food counts ×0.25 there');
  const m8 = pn.res.metal; pn.res.metal = 4000; await click('.cv-hub .tabs .tab', 'Today'); await js(`const i = [...document.querySelectorAll('.cv-proj label')].find(x => /Metal/.test(x.title || x.dataset.tip || '')).querySelector('input'); i.max = 99999; i.value = 3000;`);
  await clicks('Give too much', '.cv-proj .btn', 'Give to the project'); check(pn.res.metal === 1500 && await said('/fit in today’s limit.*You kept the rest/'), 'a trimmed gift says so');
  check(/You’ve given all 2500 points for today/.test(await text('.cv-proj .cv-warn')) && !(await js(`return !!document.querySelector('.cv-proj input');`)) && !/null|undefined|NaN/.test(await text('.cv-proj')), 'a used-up day says so and hides the form: ' + (await text('.cv-proj')));
  await js(`document.querySelector('.cv-proj').scrollIntoView({ block: 'center' });`); await shot('3c-projectfull'); delete pn.pledged; pn.res.metal = m8; await clear(); await colonyTab('Overview');

  // ---------- report, nest ----------
  let k = 0; const rolls = [1, 0, 0, 1]; civ._setRand(() => (k < 4 ? rolls[k++] : 0.5)); inv.strength = civ._defense(inv).total; inv.hitAt = Date.now() - 1; civ.tick(); civ._setRand(null);
  await wait(1500); const rep = pn.reports[0]; check(rep.partial, 'one of two waves was held');
  check(await js(`return [...document.querySelectorAll('#toasts .toast')].some(t => /gave away their nest/.test(t.textContent));`), 'a message says the nest is in the open'); await clear();
  await click('.cv-side .tabs .tab', 'Log'); const rt = await text('.cv-rep'); check(/Held 1 of 2 waves/.test(rt) && /losses were halved/.test(rt) && /Turret ammo/.test(rt) && !/undefined|NaN/.test(rt), 'the report tells it: ' + rt.slice(0, 260)); await shot('4-report');
  const n = W.nest; n.hp = 30; pn.ships = [ship('s1', 'defender', { hp: 148 }), ship('s2', 'cargo', { hp: 50 }), ship('s3', 'interceptor', { hp: 100 })];
  await clicks('Hub', '.cv-nav .btn', 'Hub', 1200); await click('.cv-hub .tabs .tab', 'Today');
  check(/Shard Hive nest found!/.test(await text('.cv-nest')) && await js(`return document.querySelectorAll('.cv-nest label').length === 2;`), 'the nest is in the Hub with the two fighting ships');
  await clean('nest card'); await js(`document.querySelector('.cv-nest').scrollIntoView({ block: 'start' });`); await shot('5-nest');
  await clicks('both ships', '.cv-nest label', 'Buddy s1', 200); await clicks('the second', '.cv-nest label', 'Buddy s3', 200);
  await clicks('Strike the nest', '.cv-nest .btn', 'Strike the nest'); check(pn.ships[0].mission && pn.ships[2].mission && !pn.ships[1].mission, 'both are on their way');
  check(/2 of your ships are on the way/.test(await text('.cv-nest')), 'the card says so');
  await clicks('Hangar', '.cv-nav .btn', 'Hangar', 1200); check(/Flying to the raider nest/.test(await text('.cv-hangar')), 'the Hangar shows where they go'); await shot('6-hangar');
  await click('.cv-nav .btn', 'Map', 1500); check(await js(`const a = document.querySelector('.cv-pl .alien.nest svg, .cv-pl .alien.nest img'); return !!a && a.getBoundingClientRect().width > 5;`), 'the Star Map marks the nest'); await shot('7-map');
  for (const s of pn.ships) if (s.mission) { s.mission.arrive = Date.now() - 1; s.mission.back = Date.now() + 60000; }
  civ.tick(); check(n.dead && n.wreck.metal > 0, 'the nest is destroyed'); await wait(1200); await clear();
  await clicks('Hub again', '.cv-nav .btn', 'Hub', 1200); check(/Wreck of the Shard Hive nest/.test(await text('.cv-nest')) && await js(`return document.querySelectorAll('.cv-nest label').length === 1;`), 'now the wreck, with the Cargo Ship'); await js(`document.querySelector('.cv-nest').scrollIntoView({ block: 'start' });`); await shot('8-wreck');
  await clicks('the Cargo Ship', '.cv-nest label', 'Buddy s2', 200); await clicks('Salvage', '.cv-nest .btn', 'Salvage the wreck'); check(pn.ships[1].mission && pn.ships[1].mission.type === 'salvage', 'it is on its way');
  const t0 = pn.res.titanium; pn.ships[1].mission.arrive = Date.now() - 1; civ.tick(); await wait(1200); check(pn.res.titanium > t0 && /Left to salvage: nothing/.test(await text('.cv-nest')), 'and brings it home');

  // the tutorial only teaches what is live
  const lit = {}, marked = () => js(`const h = document.querySelector('.cv-tut-hi').getBoundingClientRect(), y = h.top + h.height / 2; const c = [...document.querySelectorAll('.cv-hub .cv-sec')].find(e => { const r = e.getBoundingClientRect(); return r.top < y && r.bottom > y; }); return c ? (c.classList.contains('cv-nest') ? 'nest' : c.classList.contains('cv-proj') ? 'project' : c.querySelector('h4').textContent) : '';`); // which Hub card the outline is on
  const tour = async chapter => {
    await js(`document.querySelector('.cv-tutbtn').click();`); await wait(600);
    await js(`[...document.querySelectorAll('.cv-tutmenu .cv-row')].find(r => r.textContent.includes('${chapter}')).querySelector('button').click();`); await wait(900);
    const steps = [];
    for (let i = 0; i < 12; i++) {
      const t = await js(`const b = document.querySelector('.cv-tut'), n = b && b.querySelector('.next'); return n ? b.querySelector('.ch').textContent.split('· ')[1] + ' ' + b.querySelector('.t').textContent + (b.classList.contains('missing') ? ' MISSING' : '') : '';`);
      if (!t) break;
      steps.push(t); if (/Know your odds/.test(t)) await shot('9-tutorial-odds'); if (/Raider nests/.test(t)) { await shot('10-tutorial-nest'); lit.nest = await marked(); }
      await js(`const n = document.querySelector('.cv-tut .next'); if (n) n.click();`); await wait(800);
    }
    await js(`const x = document.querySelector('.cv-tut .x'); if (x) x.click();`); await wait(300);
    return steps;
  };
  const surv = await (async () => { await clear(); W.invasions = []; civ._spawn(home.id, 'gremlin'); await colonyTab('Overview'); return tour('Survival'); })();
  check(surv.length === 11 && surv.some(x => /^6\/11 Dinner time/.test(x)) && surv.some(x => /^10\/11 Know your odds/.test(x)) && !/MISSING/.test(surv.join()), 'the Survival tour explains meals and odds ' + JSON.stringify(surv));
  await click('.cv-nav .btn', 'Hub', 1200); const hubT = await tour('The Hub');
  check(hubT.some(x => /^4\/12 Raider nests/.test(x)) && lit.nest === 'nest', 'the Hub tour points at the nest ' + JSON.stringify([lit, hubT]));

  // ---------- classic look ----------
  await w.loadURL(`${BASE}/?quiet&classic`); await wait(1800);
  if (await js(`return getComputedStyle(signon).display !== 'none' && !!signonBtn.offsetWidth;`)) { await js(`nameIn.value='Nova'; pwIn.value='bubbles1'; signonBtn.click();`); await wait(1500); }
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); coloniesBtn.click();`); await wait(1600);
  await click('.cv-side .tabs .tab', 'Overview'); await clean('classic raid card'); await shot('11-classic'); await clicks('Turret ammo in the classic look', 'button.sup', 'Turret ammo');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
