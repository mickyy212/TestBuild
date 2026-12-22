// Visit a friend's colony (Star Colonies stage C): your president walks where you click and with the arrow keys, reads building signs,
// colonists wave, walking up to the owner's president shakes hands (Money tip); talk / flirt / slap; the OWNER sees visitors live + the news TV.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-visit-test.js   Shots: vi-*.png
process.env.PORT = '8794';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-visit');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8794';

process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `vi-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const key = async (k, ms) => { w.webContents.sendInputEvent({ type: 'keyDown', keyCode: k }); await wait(ms); w.webContents.sendInputEvent({ type: 'keyUp', keyCode: k }); await wait(200); };
  const pos = () => js(`const n = document.querySelector('.cv-walker'); return n ? { x: parseFloat(n.style.left), y: parseFloat(n.style.top), say: n.querySelector('.cv-walk-say').className.includes('on') ? n.querySelector('.cv-walk-say').textContent : '' } : null;`);

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  civ.api('bolt', 'Bolt', { type: 'civ.found', ptype: 'desert', name: 'Boltburg' });
  const Wd = civ._world(), friendHome = Wd.players.bolt.home, pn = Wd.players.nova, pb = Wd.players.bolt;
  pn.pres.hat = 2; // a top hat, so the walker is easy to spot

  // own colony: no walker, no TV
  await js(`coloniesBtn.click();`);
  await wait(1300);
  check(await js(`return !!document.querySelector('.cv-scene .cv-walker .pres-spr') && !document.querySelector('.cv-scene .cv-pres-in') && !document.querySelector('.cv-tv');`), 'own colony: you walk your own president, no TV');

  // friend's colony
  const bMoney0 = pb.res.money;
  const visit = `const nav = [...document.querySelectorAll('.cv-nav .btn')].find(x => /Map/.test(x.textContent)); if (!nav) return 'nomap'; nav.click(); await new Promise(r => setTimeout(r, 1200));
    const pl = [...document.querySelectorAll('.cv-pl')].find(n => (n.dataset.tip || n.title || '').includes('Bolt’s colony')); if (!pl) return 'noplanet'; pl.click(); await new Promise(r => setTimeout(r, 600));
    const b = [...document.querySelectorAll('button')].find(x => /Visit Bolt/.test(x.textContent)); if (!b) return 'nobutton'; b.click(); await new Promise(r => setTimeout(r, 1500)); return 'ok';`;
  const opened = await js(visit);
  check(opened === 'ok', 'opened the friend colony ' + opened);
  check(await js(`return !!document.querySelector('.cv-scene .cv-walker .pres-spr');`), 'your president walks in');
  check(await js(`return !!document.querySelector('.cv-scene .cv-pres-in');`), 'the host president is still there');
  check(await js(`return !document.querySelector('.cv-tv') && !document.querySelector('.cv-wander');`), 'visitor gets no news TV and no aliens');
  check(await js(`return !!document.querySelector('.cv-pbar') && /Handshake/.test(document.querySelector('.cv-pbar').textContent) && !/Talk/.test(document.querySelector('.cv-pbar').textContent);`), 'handshake / flirt / slap bar for the visitor, no Talk button');
  check(pb.res.money === bMoney0 + civ._cfg.visit.hostMoney, 'host got the tourist tip');
  await shot('1-arrive');

  // click to walk: aim at the first building
  const p0 = await pos();
  const bx = await js(`const sc = document.querySelector('.cv-scene'), b = sc.querySelector('.cv-bld'), r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom + 30 };`);
  w.webContents.sendInputEvent({ type: 'mouseDown', x: Math.round(bx.x), y: Math.round(bx.y), button: 'left', clickCount: 1 });
  w.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(bx.x), y: Math.round(bx.y), button: 'left', clickCount: 1 });
  await wait(300);
  check(await js(`return document.querySelector('.cv-walker .pres-spr').dataset.mode || document.querySelector('.cv-walker .pres-spr').className;`) !== '', 'walking animation plays');
  await wait(3500);
  const p1 = await pos();
  check(p1 && Math.abs(p1.x - p0.x) > 40, `click moved the president ${JSON.stringify(p0)} -> ${JSON.stringify(p1)}`);
  check(p1 && p1.say.length > 3, 'building sign pops up: ' + (p1 && p1.say));
  await shot('2-building');

  const nMoney0 = pn.res.money; // before walking about: the owner's president is close enough to meet on the way
  // arrow keys
  await key('Right', 900);
  const p2 = await pos();
  check(p2.x > p1.x + 20, `right arrow walks right ${p1.x} -> ${p2.x}`);
  await key('Left', 600);
  const p3 = await pos();
  check(p3.x < p2.x - 10, `left arrow walks left ${p2.x} -> ${p3.x}`);
  check(await js(`return document.querySelector('.cv-walker .body').style.transform.includes('-1');`), 'president faces left after walking left');

  // talk: a bubble over your own president
  await js(`const i = document.querySelector('.cv-psay'); i.value = 'Hello Boltburg!'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise(r => setTimeout(r, 700)); return true;`);
  check(await js(`const b = document.querySelector('.cv-walker:not(.cv-guest) .cv-pbub'); return b && b.textContent;`) === 'Hello Boltburg!', 'Enter shows a speech bubble');
  // walk up to the owner's president: handshake + Money
  const pr = await js(`const r = document.querySelector('.cv-pres-in').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 4 };`);
  w.webContents.sendInputEvent({ type: 'mouseDown', x: Math.round(pr.x + 20), y: Math.round(pr.y), button: 'left', clickCount: 1 });
  w.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(pr.x + 20), y: Math.round(pr.y), button: 'left', clickCount: 1 });
  await wait(4000);
  check(pn.res.money === nMoney0, `walking up alone pays nothing ${nMoney0} -> ${pn.res.money}`);
  await js(`document.querySelector('.cv-shake').click(); await new Promise(r => setTimeout(r, 1200)); return true;`);
  check(pn.res.money >= nMoney0 + civ._cfg.visit.greetMin, `Handshake button paid Money ${nMoney0} -> ${pn.res.money}`);
  check(await js(`return document.querySelector('.cv-shake').style.display === 'none';`), 'Handshake button gone after use');
  check(await js(`return /Hello, President Bolt/.test(document.querySelector('.cv-walk-say').textContent);`), 'says hello to the owner');
  check(await js(`return /Bolt/.test(document.querySelector('.cv-pbar .aim').textContent);`), 'buttons aim at the owner president');
  await js(`[...document.querySelectorAll('.cv-pbar button')].find(b => /Slap/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 300)); return true;`);
  check(await js(`return document.querySelector('.cv-pres-in').classList.contains('slapped') && /SLAP/.test(document.querySelector('.cv-pres-in').textContent);`), 'slap hits the owner president');
  await shot('3-slap');
  await wait(900);
  await js(`[...document.querySelectorAll('.cv-pbar button')].find(b => /Flirt/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 500)); return true;`);
  check(await js(`return /💗/.test(document.querySelector('.cv-pres-in').textContent);`), 'flirt sends hearts');
  // a redraw keeps the walker in place and does not ask for a new encounter
  const p4 = await pos();
  check(await js(visit) === 'ok', 'reopened via the map');
  const p5 = await pos();
  check(p5 && Math.abs(p5.x - p4.x) < 5, 'walker keeps its place on redraw');
  await shot('4-after');

  // typing in a text box does not move the president
  await js(`const i = document.createElement('input'); i.id = 'tmpin'; document.body.appendChild(i); i.focus(); return true;`);
  const p6 = await pos();
  await key('Left', 500);
  const p7 = await pos();
  check(Math.abs(p7.x - p6.x) < 2, 'arrow keys in a text box are left alone');
  await js(`document.getElementById('tmpin').remove(); return true;`);

  // the friend can see you: the server knows where your president is
  let bv = civ.api('bolt', 'Bolt', { type: 'civ.colony', planet: friendHome });
  const nw = (bv.colony.walkers || []).find(x => x.id === 'nova');
  check(nw && Math.abs(nw.f - (await pos()).x / (await js(`return document.querySelector('.cv-scene').geo.area;`))) < .02, 'owner sees your president at your spot ' + JSON.stringify(nw));
  // the friend walks around their own colony too: you see them move, and only once
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: friendHome, f: .6, d: 120 });
  await wait(1500);
  check(await js(`const g = document.querySelector('.cv-guest'); return !!g && /Bolt/.test(g.textContent) && document.querySelector('.cv-pres-in').style.display === 'none';`), 'host walking shows as one moving president (standing one hidden)');
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: friendHome, leave: true });
  await wait(800);
  check(await js(`return !document.querySelector('.cv-guest') && document.querySelector('.cv-pres-in').style.display !== 'none';`), 'host stops walking: stands again');
  // leaving the colony (back to your own) takes you off their colony
  await js(`[...document.querySelectorAll('.cv-nav .btn')].find(x => /Colony/.test(x.textContent)).click(); await new Promise(r => setTimeout(r, 1200)); return true;`);
  bv = civ.api('bolt', 'Bolt', { type: 'civ.colony', planet: friendHome });
  check(!(bv.colony.walkers || []).some(x => x.id === 'nova'), 'leaving removes your president there');
  // now Bolt visits Nova: Nova's own colony shows Bolt walking, live
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: pn.home, f: .2, d: 100 });
  await wait(800);
  const g1 = await js(`const n = document.querySelector('.cv-guest'); return n ? { x: parseFloat(n.style.left), who: n.textContent } : null;`);
  check(g1 && /Bolt/.test(g1.who), 'a visitor appears on your colony live ' + JSON.stringify(g1));
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: pn.home, f: .5, d: 100 });
  await wait(2500);
  const g2 = await js(`const n = document.querySelector('.cv-guest'); return n ? parseFloat(n.style.left) : null;`);
  check(g1 && g2 > g1.x + 50, `the visitor walks over ${g1 && g1.x} -> ${g2}`);
  await shot('5-guest');
  check(await js(`return !!document.querySelector('.cv-tv') && /BREAKING: President Bolt/.test(document.querySelector('.cv-tv').textContent);`), 'the OWNER gets the Breaking News TV');
  civ.api('bolt', 'Bolt', { type: 'civ.emote', planet: pn.home, kind: 'slap', to: 'nova' });
  await wait(300);
  check(await js(`return document.querySelector('.cv-scene .cv-walker:not(.cv-guest)').classList.contains('slapped');`), 'owner sees the visitor slap their president');
  check(await js(`for (let i = 0; i < 100; i++) { if (/Diplomatic incident/.test(document.querySelector('.cv-tv').textContent)) return true; await new Promise(r => setTimeout(r, 100)); } return false;`), 'news covers the slap'); // headlines take turns, 4.5 s each
  check(await js(`return /Bolt/.test(document.querySelector('.cv-pbar .aim').textContent) && document.querySelector('.cv-pbar').style.display !== 'none';`), 'owner bar aims at the visitor');
  const okBack = await js(`[...document.querySelectorAll('.cv-pbar button')].find(b => /Flirt/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 500)); return /💗/.test(document.querySelector('.cv-guest').textContent);`);
  check(okBack, 'owner can flirt back at the visitor');
  await shot('6-owner');
  civ.api('bolt', 'Bolt', { type: 'civ.walk', planet: pn.home, leave: true });
  await wait(800);
  check(await js(`return !document.querySelector('.cv-guest');`), 'the visitor disappears when they leave');
  check(await js(`return document.querySelector('.cv-pbar').style.display === 'none';`), 'owner bar hides when nobody visits');
  check(civ.api('nova', 'Nova', { type: 'civ.walk', planet: pn.home, f: .5 }).ok === true, 'you can walk your own colony');
  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
