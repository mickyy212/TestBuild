// Stage 20 on screen: the living market (planet cards, buying a business or a whole planet, sell orders, business levels, news with times),
// goods prices that move, expedition prices, Money in upgrades, a small window. Rules: civ-live-test.js.   Shots: live-*.png
process.env.PORT = '8833';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '20';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-live');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8833', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `live-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  pn.res.money = 900000; pn.res.metal = 100000;
  civ.tick(); for (let i = 0; i < 70; i++) civ._mkStep(); // a week and a half of market days, so there are charts and news
  E.mk.d -= 70; for (const c of Object.values(E.mk.c)) { c.since -= 70; c.calm -= 70; c.lastR -= 70; if (c.ral) c.ral.end -= 70; } for (const q of E.mk.Q) q.d -= 70; for (const f of E.feed) if (f.at) f.at -= 70 * 4 * H;
  // ---------- the board ----------
  await js(`coloniesBtn.click();`); await wait(1500); await hubTab('Exchange');
  check(/living market/.test(await text('.cv-exch')) && /Every trade moves the price/.test(await text('.cv-exch')), 'the Exchange says how it works');
  check(await js(`return document.querySelectorAll('.cv-city').length;`) === 3 && /Haven Port/.test(await text('.cv-city')) && await has('.cv-city.open svg.big'), 'three trading planets, the first one open with its chart');
  await shot('1-market'); await clean('the market');
  const m0 = pn.res.money;
  await clicks('Buy a business', '.cv-tick[data-biz="port10"] .buy', 'Buy', 1300);
  check(pn.ex.held.port10 === 10 && pn.res.money < m0, 'buying 10 shares of one business');
  await clicks('Buy the planet', '.cv-tick[data-col="port1"] .buy', 'Buy', 1300);
  check(pn.ex.cs.port1 === 10, 'buying the whole planet');
  await clicks('Set a sell order', '.cv-tick[data-biz="port10"] .stop', 'Set', 1300);
  check(pn.ex.stop && pn.ex.stop.port10 > 0 && /Sells all at/.test(await text('.cv-tick[data-biz="port10"]')), 'a sell order');
  await show('.cv-tick[data-col="port1"]'); await shot('2-holding'); await clean('with shares');
  await clicks('Sell max', '.cv-tick[data-biz="port10"] .sellall', 'Sell max', 1300);
  check(!pn.ex.held.port10 && !pn.ex.stop.port10, 'selling all of it');
  await clicks('the next planet', '.cv-city[data-city="port3"] .hd', '', 900);
  check(await has('.cv-city[data-city="port3"].open') && !(await has('.cv-city[data-city="port1"].open')), 'one planet open at a time');
  await show('.cv-city[data-city="port3"]'); await shot('3-frontier');
  // ---------- my own business ----------
  await js(`const i = document.querySelector('.cv-bizname'); i.value = 'Rusty Comet'; document.querySelector('.cv-takeover').value = 'port32';`);
  await clicks('Take over', '.cv-bizstart .btn', 'Take over', 1500);
  const rc = Object.values(E.biz).find(b => b.name === 'Rusty Comet'); check(!!rc, 'a business of my own');
  await clicks('its planet', `.cv-city[data-city="${home.id}"] .hd`, '', 900);
  await clicks('Level 2', `.cv-tick[data-biz="${rc.id}"] .grow`, 'Level 2', 1300);
  check(rc.lvl === 2 && /level 2/.test(await text(`.cv-tick[data-biz="${rc.id}"]`)) && /pays you/.test(await text(`.cv-tick[data-biz="${rc.id}"]`)), 'its next level');
  await show(`.cv-city[data-city="${home.id}"]`); await shot('4-mine');
  await clicks('Listen in', '.cv-talk', 'Listen', 1300); check((await text('.cv-rum')).length > 20, 'a rumour');
  check(/ago|Just now/.test(await text('.cv-feed')), 'news says how long ago'); await show('.cv-bar2'); await shot('5-news');
  const words = await text('#galaxy .cv-hub'); check(!/undefined|NaN|null|\[object/.test(words), 'no broken words ' + ((words.match(/.{20}(undefined|NaN|null|\[object).{20}/) || [''])[0]));
  // ---------- goods ----------
  await hubTab('Market'); check(/Crystal/.test(await text('.cv-mkt')) && /usual price/.test(await text('.cv-mkt')), 'goods at their usual price, with crystal');
  await clicks('Buy science', '.cv-mrow[data-res="science"] .buy', 'Buy', 1300);
  check(/\+3\.0%/.test(await text('.cv-mrow[data-res="science"]')), 'a lot lifts its price: ' + await text('.cv-mrow[data-res="science"]')); await shot('6-goods'); await clean('the goods market');
  // ---------- business deals: every AI business taken, so offers and bidding wars ----------
  civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'crystal', name: 'Orinport' }); for (const b of Object.values(E.biz)) if (!b.owner) b.owner = 'orin';
  await hubTab('Exchange'); await clicks('a trading planet', '.cv-city[data-city="port1"] .hd', '', 900);
  check(/3×/.test(await text('.cv-bizstart')) && /Bidding war/.test(await text('.cv-tick[data-biz="port10"] .deal')), 'all taken: 3x to open, deals on other players’ businesses');
  await clicks('Make an offer', '.cv-tick[data-biz="port10"] .offer', 'offer', 1300);
  check(Object.values(E.offers || {}).some(o => o.biz === 'port10' && o.from === 'nova') && /Your offer/.test(await text('.cv-deals')), 'an offer shows under Business deals');
  await show('.cv-deals'); await shot('5b-deals'); await clean('business deals');
  // ---------- expeditions ----------
  pn.ships.push(ship('Seeker', 'explorer')); pn.trips = 3; civ.api('nova', 'Nova', { type: 'civ.state' });
  await click('.cv-nav .btn', 'Map', 1800); const near = Object.values(W.planets).filter(p => !p.explored && !p.colony).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0];
  await js(`const t = [...document.querySelectorAll('.cv-pl')].find(x => x.dataset.id === ${JSON.stringify('%ID%')}) || document.querySelector('.cv-pl'); t && t.click();`.replace('%ID%', near.id)); await wait(900);
  const found = await until(async () => { if (await has('.cv-fare')) return true; await js(`const L = [...document.querySelectorAll('.cv-pl')]; window.__i = (window.__i || 0) + 1; const t = L[window.__i % L.length]; (t.querySelector('.tag') || t).click();`); return false; });
  check(found && /Costs/.test(await text('.cv-fare')), 'an exploring trip shows its price: ' + await text('.cv-fare')); await shot('7-trip');
  await size(760, 760); await hubTab('Exchange'); await shot('8-small'); await clean('a small window'); await size(1280, 800);
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
