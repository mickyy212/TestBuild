// Stage 17 on screen: the Exchange tab (start a business, tickers with sparklines, buy and sell, the colony ticker, rumours, the paper,
// a rescue, a price war with backing and the rally game), a small window. Rules: civ-exchange-test.js.   Shots: exchange-*.png
process.env.PORT = '8830';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '17';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-exchange');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8830', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `exchange-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const show = sel => js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: 'start' });`);
  const E = civ._exch(); E.warNext = 999;
  pn.res.money = 300000; pn.res.metal = 100000;
  civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'crystal', name: 'Orinport' }); const po = W.players.orin; Object.assign(po.res, { money: 1e6, metal: 1e6 });
  for (const [n, k] of [['Orin Labs', 'lab'], ['Orin Post', 'post']]) civ.api('orin', 'Orin', { type: 'civ.bizstart', planet: po.home, name: n, kind: k });
  const orinLabs = Object.values(E.biz).find(b => b.name === 'Orin Labs');
  orinLabs.hist = [100, 102, 99, 104, 107, 103, 108]; orinLabs.price = 108;

  // ---------- the tab ----------
  await js(`coloniesBtn.click();`); await wait(1500); await hubTab('Exchange');
  const top = await text('.cv-exch');
  check(/Galaxy Exchange/.test(top) && /sell them back at 97%/.test(top) && /Nothing here touches fleets or defenses/.test(top), 'the Exchange says how it works');
  check(/Orin Labs/.test(await text('.cv-tickers')) && /ORIN/.test(await text('.cv-tickers')) && await has('.cv-spark'), 'tickers with their symbols and price lines, and the colony ticker');
  const st = await text('.cv-bizstart');
  check(/Costs/.test(st) && /pays you/.test(st) && /goes bust/.test(st), 'starting a business says what it costs and gives');
  await shot('1-exchange'); await clean('the Exchange');
  await js(`const i = document.querySelector('.cv-bizname'); i.value = 'Rusty Comet';`);
  await clicks('Open it', '.cv-bizstart .btn', 'Open it', 1500);
  check(Object.values(E.biz).some(b => b.name === 'Rusty Comet' && b.owner === 'nova'), 'a business opened from the screen');
  check(/RUST/.test(await text('.cv-tickers')) && /yours/.test(await text('.cv-tickers')), 'it shows up as yours');
  const m0 = pn.res.money;
  await clicks('Buy Orin Labs', `.cv-tick[data-biz="${orinLabs.id}"] .buy`, 'Buy', 1300);
  check((pn.ex.held[orinLabs.id] || 0) === 10 && pn.res.money < m0, 'buying 10 shares');
  await clicks('Sell Orin Labs', `.cv-tick[data-biz="${orinLabs.id}"] .sell`, 'Sell', 1300);
  check((pn.ex.held[orinLabs.id] || 0) === 0, 'selling them');
  // ---------- rumours and the paper ----------
  await clicks('Listen in', '.cv-talk', 'Listen', 1300);
  check(/Orin|Rusty|bright|grim/.test(await text('.cv-rum')), 'a rumour');
  await clicks('the paper', '.cv-paperbtn', 'Ledger', 1300);
  check(/The Orbit Ledger, day/.test(await text('.cv-paper')), 'the paper');
  // ---------- a bust and a rescue ----------
  const post = Object.values(E.biz).find(b => b.name === 'Orin Post'); post.broke = { day: E.day, rescue: null }; await hubTab('Today'); await hubTab('Exchange');
  check(/BUST/.test(await text(`.cv-tick[data-biz="${post.id}"]`)), 'a bust business shows it');
  await clicks('Rescue', `.cv-tick[data-biz="${post.id}"] .btn`, 'Rescue', 1300);
  check(post.broke.rescue && post.broke.rescue.by === 'nova' && /sent help/.test(await text(`.cv-tick[data-biz="${post.id}"]`)), 'a rescue');
  // ---------- a price war ----------
  civ.api('nova', 'Nova', { type: 'civ.bizstart', planet: home.id, name: 'Second Wind', kind: 'yard' });
  E.warNext = E.day + 1; civ._exSettle(); await hubTab('Today'); await hubTab('Exchange');
  check(!!E.war && /Price war/.test(await text('.cv-war')), 'the price war box');
  await clicks('Back', '.cv-war .btn', 'Back Bubbleton', 1300);
  check(E.war.back.nova === home.id, 'backing a side');
  await show('.cv-war'); await shot('2-war'); await clean('the price war');
  await clicks('Rally', '.cv-rallybtn', 'Rally', 800);
  check(await has('.cv-rally'), 'the rally game opens');
  await shot('3-rally');
  for (const k of ['Left', 'Up', 'Down', 'Right']) { w.webContents.sendInputEvent({ type: 'keyDown', keyCode: k }); await wait(300); }
  await until(async () => !(await has('.cv-rally'))); await wait(18000);
  check(!(await has('.cv-rally')) && 'nova' in E.war.rally, 'after 15 seconds the score counts for your side');
  check(/rallied the crowd today/.test(await text('.cv-war')), 'once a day');
  await size(760, 760); await hubTab('Exchange'); await shot('4-small'); await clean('a small window'); await size(1280, 800);
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
