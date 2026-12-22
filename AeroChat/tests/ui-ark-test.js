// Month 1, stage 14 on screen: the Hive Ark card (the shield, strikes, supplies and repairs, sending by themselves), the fall and the signal,
// the monument, the markers on the Star Map, week 4 and Hero in the Month tab, patrol weeks after the month (stage 15), a small window. Rules: civ-ark-test.js.   Shots: ark-*.png
process.env.PORT = '8828';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '15';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-ark');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8828', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `ark-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const text = sel => js(`const n = document.querySelector(${JSON.stringify(sel)}); return n ? n.textContent : '';`);
  const has = sel => js(`return !!document.querySelector(${JSON.stringify(sel)});`);
  const click = async (sel, re = '', settle = 900) => {
    const find = () => js(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => new RegExp(${JSON.stringify(re)}).test(x.textContent)); if (!b) return 'not there';
      if (b.disabled) return 'disabled'; b.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 150)); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const on = document.elementFromPoint(x, y); if (!on || !(b === on || b.contains(on))) return 'covered by ' + (on ? on.className || on.tagName : 'nothing: off screen'); return { x: Math.round(x), y: Math.round(y) };`);
    let at = await find(); for (let i = 0; i < 8 && typeof at === 'string'; i++) { await wait(250); at = await find(); }
    if (typeof at === 'string') return at;
    for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) w.webContents.sendInputEvent({ type, ...at, button: 'left', clickCount: 1 });
    await wait(settle); return '';
  };
  const clicks = async (msg, sel, re, settle) => { const r = await click(sel, re, settle); check(!r, 'click ' + msg + (r && ': ' + r)); return !r; };
  const overlaps = () => js(`const R = [], add = (n, sel) => document.querySelectorAll(sel).forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') R.push([n + (i || ''), r]); });
    add('nav', '#galaxy .gx-bar'); add('resources', '#galaxy .cv-res > *'); add('panel', '#galaxy .cv-side, #galaxy .ph-side, #galaxy .cv-hub, #galaxy .cv-hangar, #galaxy .cv-rpanel, #galaxy .cv-reopen');
    const kind = n => n.replace(/\\d+$/, ''), bad = [];
    for (let i = 0; i < R.length; i++) { const [n, r] = R[i]; if (r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2) bad.push(n + ' leaves the window');
      for (let j = i + 1; j < R.length; j++) { const [m, q] = R[j]; if (kind(n) === kind(m)) continue; const ox = Math.min(r.right, q.right) - Math.max(r.left, q.left), oy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (ox > 2 && oy > 2) bad.push(n + ' over ' + m + ' ' + Math.round(ox) + 'x' + Math.round(oy)); } }
    return bad;`);
  const clean = async msg => { await wait(500); const o = await overlaps(); check(Array.isArray(o) && !o.length, 'nothing overlaps: ' + msg + (o && o.length ? ' ' + JSON.stringify(o) : '')); };
  const size = async (W, Hh) => { w.setContentSize(W, Hh); await wait(700); };
  const until = async f => { for (let i = 0; i < 16; i++) { if (await f()) return true; await wait(250); } return false; };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); localStorage.removeItem('cvSideHidden'); Date.prototype.getHours = () => 12;`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = Date.now() + 99 * H;
  home.colony.buildings = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2], ['farm', 2]].map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: Date.now(), dep: null }));
  Object.assign(home.colony, { t: Date.now(), pop: 40, lastInv: Date.now() }); Object.assign(pn.res, { food: 5000, metal: 30000, minerals: 5000, energy: 5000, money: 30000 });
  const ship = (id, cls) => ({ id, cls, name: id, lvl: 1, hp: 999, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  pn.ships = [ship('Swift', 'interceptor'), ship('Bulwark', 'defender'), ship('Titan', 'cruiser')];
  const hubTab = async t => { await click('.cv-nav .btn', 'Hub', 1300); if (t) await click('#galaxy .tabs .tab', t, 1300); };
  const card = () => text('.cv-ark'), show = async sel => { await js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: 'start' });`); };

  // ---------- before week 4 ----------
  await js(`coloniesBtn.click();`); await wait(1500); await hubTab();
  check(!(await has('.cv-ark')) && !W.ark, 'before week 4: no Ark, no card');

  // ---------- the Ark comes ----------
  civ.api('nova', 'Nova', { type: 'civ.hub' }); pn.season.t = Date.now() - 21 * DAY - H; pn.deeds = { ...pn.deeds }; pn.seen = Date.now(); civ.tick();
  check(W.ark && !W.ark.dead, 'week 4: the Ark comes'); W.ark.hp = 1e6; // tough, so one strike doesn't break it
  await hubTab('Today'); await until(() => has('.cv-ark'));
  const c1 = await card();
  check(/shield 1 of 3/.test(c1) && /about as hard alone as with ten players/.test(c1) && /Fighting, supplies and repairs all count/.test(c1), 'the card says how it works');
  check(/home in 90 minutes/.test(c1) && /once every 8 hours/.test(c1) && /hit this shield ×1\.5/.test(c1), 'what a strike costs, and the right ships');
  check(/Worth \d[\d,]* points/.test(c1) && /Pay 🍎|Pay/.test(c1) && /your next strike hits \+15%/.test(c1) && /come home unhurt/.test(c1), 'what supplies and repairs give and cost');
  check(/50 to 300 Bubbles/.test(c1) && /Hero rank/.test(c1), 'the reward is on the card');
  check(!/null|undefined|NaN/.test(c1), 'no stray words on the card');
  await show('.cv-ark'); await shot('1-card'); await clean('the Ark card');

  // ---------- a strike ----------
  await wait(1000); // the hub redraws once when the Ark comes
  await clicks('Pick ships', '.cv-ark .btn', 'Pick ships', 1200);
  check(await js(`return document.querySelectorAll('.cv-arkstrike label').length === 3;`), 'three fighting ships to pick');
  const d0 = W.ark.dmg;
  await clicks('Strike the Ark', '.cv-ark .btn', 'Strike the Ark', 1500);
  check(W.ark.dmg > d0 && pn.ships.every(s => s.mission && s.mission.type === 'ark'), 'the strike counts, the ships are away ' + (await text('#toasts')) + JSON.stringify(pn.ships.map(s => s.mission && s.mission.type)));
  await until(async () => /No fighting ship is ready/.test(await card()));
  check(/No fighting ship is ready/.test(await card()), 'then no ship is ready');
  await click('.cv-nav .btn', 'Hangar', 1300);
  check(/Striking the Hive Ark/.test(await text('#galaxy')), 'the Hangar says where they are');

  // ---------- supplies, repairs, by themselves ----------
  pn.packs = { rations: 1, parts: 0 }; await hubTab('Today'); await until(() => has('.cv-arksup'));
  await clicks('Send Rations', '.cv-arksup .btn', 'Send .*Rations', 1300);
  check(pn.packs.rations === 0 && W.ark.sh.nova.u === 1, 'a Rations pack goes to the Ark');
  check(await js(`return [...document.querySelectorAll('.cv-arksup .btn')].find(b => /Spare Parts/.test(b.textContent)).disabled;`), 'no Spare Parts: that button is off');
  await clicks('Pay metal', '.cv-arksup .btn', 'Pay', 1300);
  check(W.ark.sh.nova.u + W.ark.sh.nova.r === 2, 'paid in resources instead');
  check(/Waiting for your next strike/.test(await card()), 'it says what waits for the next strike');
  await clicks('send by themselves', '.cv-arkauto input', '', 1200);
  check(pn.arkp.auto === true, 'spare packs go by themselves now');

  // ---------- the map ----------
  await click('.cv-nav .btn', 'Map', 1500);
  check(await has('.cv-arkmark'), 'the Ark is on the Star Map');

  // ---------- the fall ----------
  const A = W.ark; A.shield = A.shields - 1; A.faction = A.factions[A.shield]; A.sh = {}; A.dmg = A.hp - 1;
  civ.api('nova', 'Nova', { type: 'civ.arksend', kind: 'parts', pay: 'res' });
  check(A.dead && W.monument && W.signal, 'the last shield falls');
  Object.assign(pn.res, { metal: 30000, money: 30000 });
  await hubTab('Today'); await until(async () => /is down/.test(await card()));
  check(/The Hive Ark is down!/.test(await card()) && /next Ark comes in/.test(await card()), 'the card says it is down, and when the next one comes');
  check(/past the edge of the galaxy/.test(await text('.cv-signal')), 'the mystery signal');
  const mon = await text('.cv-monument');
  check(/tier 0/.test(mon) && /no power, no resources back/.test(mon) && /Monument Flag/.test(mon), 'the monument says what a gift gives and costs');
  await show('.cv-ark'); await shot('2-fallen'); await clean('the fallen Ark');
  await clicks('Give', '.cv-monument .btn', 'Give', 1300);
  check(W.monument.by.nova === 20000, 'a gift');
  await click('.cv-nav .btn', 'Map', 1500);
  check(await js(`return [...document.querySelectorAll('.cv-arkmark')].some(n => /🏛/.test(n.textContent));`), 'the monument is on the Star Map');

  // ---------- week 4 and Hero ----------
  await hubTab('Month'); const month = await text('#galaxy .cv-hub');
  check(/Into the breach/.test(month) && /Right ships for the job/.test(month) && /All hands/.test(month), 'the Month tab has the goals of week 4');
  check(/Hero/.test(month) && !/null|undefined|NaN/.test(month), 'Hero and its needs'); await shot('3-month');
  // ---------- patrol weeks (stage 15) ----------
  check(/Week 5: Patrol 1/.test(month) && /Opens/.test(month), 'patrol 1 waits after week 4, and says when');
  pn.season.t = Date.now() - 29 * DAY; await hubTab('Today'); await hubTab('Month'); const pat = await text('#galaxy .cv-hub');
  check(/Week 5: Patrol 1/.test(pat) && /On patrol/.test(pat) && /Week 6: Patrol 2/.test(pat) && /🫧 30/.test(pat), 'week 5: three patrol goals, and patrol 2 is next');
  await js(`[...document.querySelectorAll('.cv-month h4')].find(h => /Patrol 1/.test(h.textContent))?.scrollIntoView({ block: 'start' });`); await shot('5-patrol'); await clean('patrol weeks');
  await size(760, 760); await hubTab('Today'); await show('.cv-ark'); await shot('4-small'); await clean('a small window'); await size(1280, 800);
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
