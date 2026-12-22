// Month 1, stage 13 on screen: the role box and its forecast, choosing and changing a role, the raid card with packs, the report, week 3 in the Month tab,
// Commander's looks, a small window. Rules: civ-role-test.js.   Shots: ro-*.png
process.env.PORT = '8827';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '13';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-role');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
let purse = null; const init = civ.init; civ.init = o => { purse = o; return init(o); }; // the server's own Bubbles purse, to fill it
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8827', H = 3600000;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `ro-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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

  const role = () => text('.cv-role'), show = async () => { await js(`document.querySelector('.cv-role').scrollIntoView({ block: 'start' });`); };
  const waitFor = (sel, re) => until(async () => new RegExp(re).test(await text(sel)));

  // ---------- before week 3 ----------
  await js(`coloniesBtn.click();`); await wait(1500); await colonyTab('Overview');
  check(/Opens in week 3/.test(await role()), 'before week 3: a locked box that says when');
  pn.season.t = Date.now() - 15 * DAY; pn.deeds = { prepared: 1, tough: 0 }; pn.ranks = { rookie: 1 }; home.colony.order = 'guns'; home.colony.founded = Date.now() - 15 * DAY;

  // ---------- choosing ----------
  await colonyTab('Overview'); await waitFor('.cv-role', 'All-round');
  check(/All-round/.test(await role()) && !(await has('.cv-look')), 'week 3: all-round, and no look yet');
  await clicks('Choose a role', '.cv-role .btn', 'Choose a role', 1300);
  check(!/null|undefined|NaN/.test(await role()), 'no stray words in the box');
  const cards = await js(`return [...document.querySelectorAll('.cv-rolelist .cv-prep')].map(b => b.textContent);`);
  check(cards.length === 4 && cards.every(t => /about \d+% to hold/.test(t)), 'four choices, each with its chance to hold');
  check(/\+25% harvests/.test(cards[1]) && /-25% from mines/.test(cards[1]) && /Gloom Swarm and Blight Spores hit 25% harder/.test(cards[1]) && /Rations/.test(cards[1]), 'the farm says what it gives, costs and risks: ' + cards[1]);
  check(/free and starts at once/.test(await role()) && /don’t count in elite raids/.test(await role()), 'the price, and that elite raids don’t count');
  await show(); await shot('1-choose'); await clean('the choices');
  await clicks('Factory', '.cv-rolelist .cv-prep', 'Factory', 1400); await waitFor('.cv-role', 'Factory');
  check(home.colony.role && home.colony.role.id === 'factory' && /Rust Reavers and Null Legion hit 25% harder here/.test(await role()), 'it is a Factory, and its danger stays on screen');
  check(await js(`const n = [...document.querySelectorAll('.cv-look img')]; return n.length === 1 && n.every(x => x.complete && x.naturalWidth === 32);`), 'the colony looks like one');
  await show(); await shot('2-factory'); await clean('a factory');
  await clicks('Change the role', '.cv-role .btn', 'Change the role', 1300);
  check(/next role can be chosen in/.test(await role()) && await js(`return document.querySelector('[data-role=farm]').disabled && !document.querySelector('[data-role=none]').disabled;`), 'not again within 2 days, but all-round always works');

  // ---------- a raid with packs ----------
  pn.packs = { rations: 1, parts: 2 }; home.colony.lastInv = Date.now(); W.invasions = []; const inv = civ._spawn(home.id, 'gremlin');
  await colonyTab('Overview'); await waitFor('.cv-inv', 'Rust Reavers');
  check(/Factory: these aliens hit it 25% harder/.test(await text('.cv-rolewhy')), 'the raid card says that it is the weak spot');
  check(await js(`return [...document.querySelectorAll('.cv-prep.pack')].length === 2 && document.querySelector('.cv-prep.pack').disabled;`), 'both packs are offered, Rations only with ships');
  await clicks('Spare Parts', '.cv-prep.pack', 'Spare Parts', 1300); check(inv.packs && inv.packs.parts === 1 && pn.packs.parts === 1, 'one is used');
  await shot('3-raid'); await clean('the raid card');
  inv.strength = 1e5; inv.hitAt = Date.now() - 1; civ.tick(); await wait(1600); await colonyTab('Log'); await wait(500);
  const rep = await js(`return document.body.textContent;`); check(/Colony role: 🏭 Factory, and these aliens hit it 25% harder/.test(rep) && /Used: Spare Parts/.test(rep), 'the report explains it');
  await js(`document.querySelectorAll('.float .xbtn, .modal .xbtn').forEach(b => b.click());`); await wait(400); await js(`document.querySelector('.cv-battle .btn, .cv-report .btn')?.click();`); await wait(400);

  // ---------- changing later ----------
  home.colony.role.t -= 3 * DAY; Object.assign(pn.res, { metal: 5000, minerals: 5000 }); home.colony.buildings[0].level = 5; W.invasions = []; W.nest = null;
  await hubTab('Month'); const month = await text('#galaxy .cv-hub');
  check(/Week 3: Colony roles/.test(month) && /A job to do/.test(month) && /Master of all trades/.test(month), 'the Month tab has the goals of week 3'); await shot('4-month');
  await colonyTab('Overview'); await clicks('Change the role', '.cv-role .btn', 'Change the role', 1300); check(/A change costs/.test(await role()) && /takes 12 hours/.test(await role()), 'the price of a change');
  await clicks('Fortress', '.cv-rolelist .cv-prep', 'Fortress', 1400); await waitFor('.cv-role', 'until the change is done');
  check(/All-round until the change is done/.test(await role()) && !(await has('.cv-look')), 'on its way: all-round for 12 hours');
  home.colony.role.from = Date.now() - 1; civ.tick(); await colonyTab('Overview'); await waitFor('.cv-role', 'colony defense');
  check(await has('.cv-look[data-look=fortress]'), 'then it is a fortress');

  // ---------- Commander ----------
  pn.ranks = { rookie: 1, captain: 1, commander: Date.now() }; pn.cosmetics.push('sky:forge', 'flag:guild'); home.colony.theme = 'forge'; home.colony.flag = 'guild';
  await hubTab(); await colonyTab('Overview'); await until(() => has('.cv-looksel')); await js(`const s = document.querySelector('.cv-looksel'); s.value = 'farm'; s.dispatchEvent(new Event('change'));`); await wait(1300);
  check(await has('.cv-look[data-look=farm]') && home.colony.look === 'farm', 'a Commander picks any look'); await shot('5-commander'); await clean('Commander');
  await size(760, 760); await show(); await shot('6-small'); await size(1280, 800);
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
