// Stage 38 on screen: the crew goal and the first-day path on the Hub's Today page. Rules: civ-together-test.js.   Shots: together-*.png
process.env.PORT = '8894';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_LIGHT_STAGE = '38';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-together');
fs.rmSync(DATA, { recursive: true, force: true });
const civ = require('../civ.js');
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8894', H = 3600000, DAY = 24 * H;

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `together-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' }); civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'ocean', name: 'Pipton' });
  const W = civ._world(), pn = W.players.nova; W.nextEventAt = Date.now() + 99 * H;
  await click('.cv-nav .btn', 'Hub', 1300); if (!await has('.cv-crew')) { await js(`(document.querySelector('#civBtn') || [...document.querySelectorAll('button')].find(b => /Star Colonies/.test(b.textContent + b.title))).click();`); await wait(1500); await click('.cv-nav .btn', 'Hub', 1300); }
  check(/Fill the pantry/.test(await text('.cv-crew')) && /0 \/ 24/.test(await text('.cv-crew')), 'the crew goal is on the Today page: ' + await text('.cv-crew'));
  check(/1 \/ 5/.test(await text('.cv-first')) && !await has('.cv-firstdone'), 'the first-day path: landed, four to go'); await shot('1-hub'); await clean('the Hub with both cards');
  pn.stats.harvests = 5; W.players.pip.stats.harvests = 3; await click('.cv-nav .btn', 'Hub', 1300); check(/8 \/ 24/.test(await text('.cv-crew')) && /Helping: Nova, Pip/.test(await text('.cv-crew')), 'it counts both players');
  await clicks('Show me', '.cv-firstgo', '', 1500); check(await has('.cv-tut'), 'Show me opens the tutorial for the next step'); await js(`document.querySelector('.cv-tut .x').click();`); await wait(400);
  pn.stats.cheers = 1; pn.tech.push('x'); W.planets[pn.home].colony.buildings[0].level = 2; await click('.cv-nav .btn', 'Hub', 1300); pn.tech.length = 0; pn.research = { id: 'x', done: Date.now() + H, started: Date.now() };
  check(await has('.cv-firstdone'), 'all done: the reward is ready'); pn.tech.length = 0; await clicks('Collect', '.cv-firstdone', '', 1300); check(!await has('.cv-first') && !!pn.first38, 'collected, and the path is gone');
  pn.research = null; pn.stats.harvests = 21; await click('.cv-nav .btn', 'Hub', 1300); check(/Done!/.test(await text('.cv-crew')), 'the goal is done'); await shot('2-done');
  await size(760, 760); await click('.cv-nav .btn', 'Hub', 1300); await clean('a small window'); await size(1280, 800);
  check(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  civ.flush(true); app.exit(fails ? 1 : 0);
});
