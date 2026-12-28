// Pixel stage 5 check: common Star Colonies emoji show as pixel icons (px-ic) in pixel mode; text stays the same; ?classic untouched.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-pixel5-test.js   Shots: px5-*.png
process.env.PORT = '8796';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pixel5');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const { ICON_MAP } = require('../tools/pixel-icons.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 'px5';
const BASE = 'http://127.0.0.1:8796';

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });

  // 1. every icon file is served
  const names = [...new Set(Object.values(ICON_MAP))];
  const codes = await Promise.all(names.map(n => fetch(`${BASE}/art/px-ic-${n}.png`).then(r => r.status + (r.headers.get('content-type') || ''))));
  const bad = names.filter((n, i) => !codes[i].startsWith('200image/png'));
  check(names.length >= 70 && !bad.length, `${names.length} icon files serve as PNG ` + JSON.stringify(bad));
  const pxjs = await (await fetch(`${BASE}/pixel.js`)).text();
  const mapOk = Object.entries(ICON_MAP).every(([e, n]) => pxjs.includes(`'${e}': '${n}'`));
  check(mapOk, 'pixel.js icon map matches tools/pixel-icons.js');

  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r, '<<', code.trim().slice(0, 90)); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const click = sel => js(`const b = [...document.querySelectorAll('button, .tab')].find(x => x.textContent.includes(${JSON.stringify(sel)}) && !x.disabled); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(sel)}; b.click(); await new Promise(r => setTimeout(r, 600));`);
  // icons on screen, icons whose image fails, mapped emoji still left as plain text, emoji kept in textContent
  const scan = () => js(`await new Promise(r => setTimeout(r, 300));
    const ic = [...document.querySelectorAll('#galaxy .px-ic')];
    const urls = [...new Set(ic.map(s => s.style.backgroundImage.slice(5, -2)))];
    const broken = (await Promise.all(urls.map(u => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth ? null : u); i.onerror = () => r(u); i.src = u; })))).filter(Boolean);
    const keys = Object.keys(AeroPixel.ICONS), left = [];
    const tw = document.createTreeWalker(document.getElementById('galaxy'), NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) { const t = tw.currentNode, p = t.parentElement; if (p.closest('option, select, textarea, input, .px-ic')) continue; for (const k of keys) if (t.data.includes(k) && !t.data.includes(k + '\\u200D')) left.push(k); }
    const glyph = ic.length ? getComputedStyle(ic[0]).color : '';
    return { n: ic.length, kinds: urls.length, broken, left: [...new Set(left)], hidden: glyph === 'rgba(0, 0, 0, 0)', text: document.getElementById('galaxy').textContent.includes('🥕') };`);

  await fetch(`${BASE}/login`, { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw123456', create: true }) });
  civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'desert', name: 'Dunetown' });
  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova, pp = Wd.players.pip, home = pn.home, H = Wd.planets[home];
  Object.assign(pn.res, { metal: 9000, minerals: 9000, food: 6000, energy: 6000, crystal: 300, titanium: 200, quantum: 20, science: 900 });
  pn.tech.push('scanners', 'engines', 'radar', 'soil', 'drills', 'solar', 'thrusters', 'detect', 'blasters');
  for (const k of ['spaceport', 'turret', 'farm', 'solar']) civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: k }), H.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; }), civ.api('nova', 'Nova', { type: 'civ.state' });
  civ.api('nova', 'Nova', { type: 'civ.shipbuild', planet: home, cls: 'defender' }); pn.yard.done = Date.now() - 1; civ.api('nova', 'Nova', { type: 'civ.state' });
  civ._spawn(pp.home, 'gremlin');

  // 2. colony: resource chips + nav show pixel icons
  await js(`coloniesBtn.click();`);
  await wait(1300);
  let s = await scan();
  const chips = await js(`return document.querySelectorAll('#galaxy .px-ic').length && [...document.querySelectorAll('#galaxy .px-ic')].filter(x => /carrot|bolt|nut/.test(x.style.backgroundImage)).length;`);
  check(s.n >= 10 && chips >= 3 && !s.broken.length && s.hidden, 'colony: resource chips + buttons use pixel icons ' + JSON.stringify({ ...s, chips }));
  check(!s.left.length, 'colony: no common emoji left as plain text ' + JSON.stringify(s.left));
  check(s.text, 'emoji text is kept in textContent (copy/search/tests unchanged)');
  await shot('1-colony');
  await click('Build');
  s = await scan(); check(s.n >= 10 && !s.broken.length && !s.left.length, 'build tab ' + JSON.stringify(s));
  await shot('2-build');

  // 3. research, hangar, star map
  for (const [tab, n] of [['Research', 3], ['Hangar', 4], ['Star Map', 5]]) {
    await click(tab); await wait(400);
    s = await scan(); check(s.n >= 5 && !s.broken.length && !s.left.length, tab + ' ' + JSON.stringify(s));
    await shot(n + '-' + tab.toLowerCase().replace(' ', ''));
  }
  // a planet card with an alien raid (banner + mission picker; its <select> options stay text)
  await js(`const pl = [...document.querySelectorAll('.cv-pl')].find(p => p.querySelector('.alien')); pl && pl.click(); await new Promise(r => setTimeout(r, 700));`);
  s = await scan();
  const opt = await js(`return [...document.querySelectorAll('#galaxy option')].filter(o => o.querySelector('.px-ic')).length;`);
  check(!s.broken.length && !s.left.length && opt === 0, 'raided planet card: icons swapped, <option> text left alone ' + JSON.stringify({ ...s, opt }));
  await shot('6-raid-card');

  // 4. hub tabs
  await click('Hub');
  s = await scan(); check(s.n >= 5 && !s.broken.length && !s.left.length, 'hub today ' + JSON.stringify(s));
  await shot('7-hub');
  for (const t of ['Trade', 'Shop', 'Galaxy']) {
    await js(`[...document.querySelectorAll('#galaxy .tab')].find(x => x.textContent.includes(${JSON.stringify(t)}))?.click(); await new Promise(r => setTimeout(r, 500));`);
    s = await scan(); check(!s.broken.length && !s.left.length, 'hub ' + t + ' ' + JSON.stringify(s));
  }
  await shot('8-hub-galaxy');

  // 5. live updates: text changed after render is swapped too
  const live = await js(`const d = document.createElement('div'); d.className = 'cv-live-test'; d.textContent = '🚀 go 🛡️ ok'; document.getElementById('galaxy').appendChild(d);
    await new Promise(r => setTimeout(r, 200)); const a = d.querySelectorAll('.px-ic').length; d.textContent = '🏆 won'; await new Promise(r => setTimeout(r, 200));
    const b = d.querySelectorAll('.px-ic').length, t = d.textContent; d.remove(); return a + ',' + b + ',' + t;`);
  check(live === '2,1,🏆 won', 'new and changed text is swapped, text kept ' + live);

  // 6. chat has pixel emoji too (since 2026-12-23), but from the shared sheets: the Star Colonies files stay in the game
  await js(`document.querySelector('#galaxy .gx-bar .btn.silver, #galaxy .xbtn')?.click(); await new Promise(r => setTimeout(r, 400));`);
  const outside = await js(`return [...document.querySelectorAll('.px-ic')].filter(x => !x.closest('#galaxy, .cv-tip, .cv-tut, .cv-tutmenu, .cv-float, .ph-float') && /px-ic-/.test(x.style.backgroundImage)).length;`);
  check(outside === 0, 'no Star Colonies icon files outside the game ' + outside);

  // 7. ?classic: no swap
  await w.loadURL(`${BASE}/?quiet&classic`);
  await wait(1500);
  await js(`coloniesBtn.click();`);
  await wait(1200);
  const cl = await js(`return { px: document.documentElement.classList.contains('px'), ic: document.querySelectorAll('.px-ic').length, carrot: document.getElementById('galaxy').textContent.includes('🥕') };`);
  check(!cl.px && cl.ic === 0 && cl.carrot, 'classic mode: plain emoji ' + JSON.stringify(cl));

  check(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
