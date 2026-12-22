// Stage 36 on screen: "Your shareholders" under the owner's business on the Exchange (empty text, rows biggest first, tier, total).
// Privacy and numbers: civ-holders-test.js.   Shots: holders-*.png
process.env.PORT = '8851';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '36';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-holders');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8851', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `holders-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  pn.res.money = 900000;
  civ.tick();
  const ai = Object.values(E.biz).find(b => !b.owner).id;
  civ.api('nova', 'Nova', { type: 'civ.bizstart', planet: home.id, name: 'Nova Labs', kind: 'lab', target: ai });
  const nl = Object.values(E.biz).find(b => b.name === 'Nova Labs'); check(!!nl, 'Nova owns a business');
  const box = () => text(`.cv-tick[data-biz="${nl.id}"] .cv-holders`);
  // ---------- nobody holds shares yet ----------
  await js(`coloniesBtn.click();`); await wait(1500); await hubTab('Exchange');
  await click(`.cv-city[data-city="${home.id}"]:not(.open) .hd`, '', 900);
  check(/Your shareholders/.test(await box()) && (await box()).includes('Nobody holds shares in this business yet. When other players buy shares, you will see them here.'), 'the empty list says nobody holds shares yet');
  // ---------- Stage 43: player businesses first, highlighted ----------
  const order = await js(`const P = document.querySelector('.cv-players'), t = [...document.querySelectorAll('.cv-tickers > *')]; return { first: t[0] === P, mine: P.querySelector('.cv-tick').dataset.biz, ai: [...P.querySelectorAll('.cv-tick')].filter(x => !x.classList.contains('player')).length, twice: document.querySelectorAll('.cv-tick[data-biz="${nl.id}"]').length, gold: getComputedStyle(P).borderTopWidth };`);
  check(order.first && order.mine === nl.id && !order.ai && order.twice === 1 && order.gold === '3px', 'player businesses on top, in gold, listed once ' + JSON.stringify(order));
  { const o = Object.values(E.biz).find(b => !b.owner), was = o.owner; W.players.orin || civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'ocean', name: 'Orinport' }); o.owner = 'orin'; await hubTab('Exchange');
    const l = await js(`return [...document.querySelectorAll('.cv-players .cv-tick')].map(x => x.querySelector('.cv-owner').textContent);`); check(l.length === 2 && /Yours/.test(l[0]) && /Orin/.test(l[1]), 'mine first, then other players: ' + l.join()); await show('.cv-players'); await shot('0-players'); o.owner = was; await hubTab('Exchange'); }
  // ---------- two shareholders ----------
  for (const [k, n, worth] of [['orin', 'Orin', 12000], ['vex', 'Vex', 60000]]) {
    civ.api(k, n, { type: 'civ.found', ptype: 'ocean', name: n + 'port' }); civ.api(k, n, { type: 'civ.hub' });
    W.players[k].ex.held[nl.id] = Math.round(worth / nl.price);
  }
  await hubTab('Exchange');
  if (!(await has(`.cv-city[data-city="${home.id}"].open`))) await click(`.cv-city[data-city="${home.id}"] .hd`, '', 900);
  const rows = await js(`return [...document.querySelectorAll('.cv-tick[data-biz="${nl.id}"] .cv-holders tr.hold')].map(r => [...r.children].map(c => c.textContent));`);
  check(Array.isArray(rows) && rows.length === 2 && rows[0][0] === 'Vex' && rows[1][0] === 'Orin', 'one row per shareholder, biggest stake first: ' + JSON.stringify(rows));
  check(rows && rows[0][3] === 'Co-owner' && rows[1][3] === 'Backer' && /🪙/.test(rows[0][2]) && /%$/.test(rows[0][4]), 'each row has the worth, the tier and the part of the perk');
  check(/Total: 2 players/.test(await box()), 'a total line at the bottom');
  await show(`.cv-tick[data-biz="${nl.id}"] .cv-holders`); await shot('1-list');
  await clean('the shareholders list');
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
