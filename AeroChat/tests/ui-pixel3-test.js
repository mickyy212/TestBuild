// Pixel stage 3 check: Star Colonies, the pet + habitat and the pet galaxy draw pixel sprites; ?classic keeps the photo look.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-pixel3-test.js   Shots: px3-*.png
process.env.PORT = '8797';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pixel3');
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'admin.json'), JSON.stringify({ shelf: { galaxy: false } })); // My Galaxy is shelved on live; these tests keep it working for when it comes back
const chat = require('../server.js');
const civ = require('../civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 'px3';

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r, '<<', code.trim().slice(0, 90)); errors.push(r); } return r; });
  const shot = async n => { await wait(900); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const click = sel => js(`const b = [...document.querySelectorAll('button, .tab')].find(x => x.textContent.includes(${JSON.stringify(sel)}) && !x.disabled); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(sel)}; b.click(); await new Promise(r => setTimeout(r, 500));`);
  // every pixel sprite on screen loaded (a missing file has naturalWidth 0)
  const sprites = () => js(`await new Promise(r => setTimeout(r, 400)); const im = [...document.querySelectorAll('img.px-spr')]; return { n: im.length, broken: im.filter(i => !i.complete || !i.naturalWidth).map(i => i.src.split('/').pop()), photos: document.querySelectorAll('#galaxy img[src*="/img/a"]').length };`);

  await fetch('http://127.0.0.1:8797/login', { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw123456', create: true }) });
  civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'desert', name: 'Dunetown' });
  await w.loadURL('http://127.0.0.1:8797/?quiet');
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova, pp = Wd.players.pip, home = pn.home, H = Wd.planets[home];
  Object.assign(pn.res, { metal: 9000, minerals: 9000, food: 6000, energy: 6000, crystal: 300, titanium: 200, quantum: 20, science: 900 });
  pn.tech.push('scanners', 'engines', 'radar', 'soil', 'drills', 'solar', 'deflectors', 'discovery', 'thrusters', 'detect', 'blasters', 'cruiser');
  for (const k of ['spaceport', 'turret', 'farm', 'solar', 'oxygen', 'water', 'flowers', 'storage']) civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: k }), H.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; }), civ.api('nova', 'Nova', { type: 'civ.state' });
  civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: 'mine' }); // left under construction
  for (const cls of ['explorer', 'defender', 'interceptor', 'cargo']) { civ.api('nova', 'Nova', { type: 'civ.shipbuild', planet: home, cls }); pn.yard.done = Date.now() - 1; civ.api('nova', 'Nova', { type: 'civ.state' }); }
  if (pn.ships[1]) pn.ships[1].paint = 'rainbow';
  if (pn.ships[2]) pn.ships[2].paint = 'gold';
  H.colony.pop = 8;
  civ._spawn(pp.home, 'gremlin');

  // 1. colony scene
  await js(`coloniesBtn.click();`);
  await wait(1200);
  const col = await js(`return { px: document.documentElement.classList.contains('px'), sky: !!document.querySelector('.cv-scene .px-sky'), ground: !!document.querySelector('.cv-ground.pxg'),
    blds: document.querySelectorAll('.cv-bld .bub.pxb img').length, build: !!document.querySelector('.cv-bld img[src$="px-b-build.png"]'), colonists: document.querySelectorAll('.cv-colonist img.cv-cn').length,
    pet: !!document.querySelector('.cv-pet canvas.pxpet'), moon: !!document.querySelector('.ph-moon.pxmoon img') };`);
  check(col.px && col.sky && col.ground && col.blds >= 5 && col.colonists >= 5 && col.pet && col.moon, 'colony scene: pixel sky, ground, buildings, scaffold, colonists, pet, moon ' + JSON.stringify(col));
  let sp = await sprites();
  check(sp.n > 10 && !sp.broken.length && sp.photos === 0, 'colony sprites all load, no stock photos ' + JSON.stringify(sp));
  await shot('1-colony');
  await click('Build');
  const bt = await js(`return { rows: document.querySelectorAll('.cv-row .ic img.px-spr').length, grid: document.querySelectorAll('.cv-grid .prev img.px-spr').length, photo: document.querySelectorAll('.ph-bimg').length };`);
  check(bt.rows >= 5 && bt.grid >= 15 && bt.photo === 0, 'build tab uses pixel buildings ' + JSON.stringify(bt));
  sp = await sprites(); check(!sp.broken.length, 'build tab sprites load ' + JSON.stringify(sp.broken));
  await shot('2-build');

  // 2. hangar + map
  await click('Hangar');
  const hg = await js(`return document.querySelectorAll('img.cv-ship').length;`);
  sp = await sprites();
  check(hg >= 7 && !sp.broken.length, `hangar shows pixel ships (${hg}) ` + JSON.stringify(sp.broken));
  await shot('3-hangar');
  await click('Star Map');
  await wait(700);
  const mp = await js(`return { bg: document.getElementById('galaxy').classList.contains('pxbg-space'), planets: document.querySelectorAll('.cv-pl .cvp.pxp img').length, aliens: document.querySelectorAll('.cv-pl .alien img.cv-alien').length, ms: document.querySelectorAll('.ph-ufo-art img[src*="px-ms-"]').length };`);
  sp = await sprites();
  check(mp.bg && mp.planets >= 20 && mp.aliens >= 1 && mp.ms >= 1 && !sp.broken.length, 'star map: space backdrop, pixel planets, alien, mothership ' + JSON.stringify(mp) + JSON.stringify(sp.broken));
  await shot('4-map');

  // 3. own colony under attack: mothership in the sky
  civ._spawn(home, 'robot');
    await click('Colony');
  await wait(900);
  const inv = await js(`return !!document.querySelector('.cv-scene .ph-ufo img[src$="px-ms-robot.png"]');`);
  check(inv, 'invasion mothership over the colony is pixel art');
  await shot('5-colony-invaded');

  // 4. hub shop previews
  await click('Hub');
  await js(`[...document.querySelectorAll('#galaxy .tab, #galaxy button')].find(x => /Shop/.test(x.textContent) && !/Galaxy Shop/.test(x.textContent))?.click(); await new Promise(r => setTimeout(r, 600));`);
  const sh = await js(`return { sky: document.querySelectorAll('.pxsw').length, ships: document.querySelectorAll('img.cv-ship').length, hats: document.querySelectorAll('.cv-hatprev .pxhat').length, flags: document.querySelectorAll('img[src*="px-fl-"]').length };`);
  sp = await sprites();
  check(sh.sky >= 3 && sh.ships >= 3 && sh.hats >= 4 && sh.flags >= 4 && !sp.broken.length, 'galaxy shop previews are pixel art ' + JSON.stringify(sh));
  await shot('6-shop');

  // 5. pet habitat + pet galaxy
  await js(`document.querySelector('.gx-bar .btn.silver')?.click(); await new Promise(r => setTimeout(r, 400)); if (document.getElementById('galaxy').classList.contains('on')) document.querySelector('.gx-bar button:last-child')?.click();`);
  await wait(500);
  const pet = await js(`return { canvas: !!document.querySelector('#habitat canvas.pxpet'), bg: !!document.querySelector('#habitat .hab-bg.pxhab'), vis: getComputedStyle(document.querySelector('#habitat .hab-bg.pxhab') || document.body).display };`);
  check(pet.canvas && pet.bg && pet.vis !== 'none', 'pet is drawn in pixels over a pixel habitat ' + JSON.stringify(pet));
  await shot('7-chat-pet');
  await js(`galaxyBtn.click();`);
  await wait(900);
  const gx = await js(`const g = document.getElementById('galaxy'); return { bg: g.classList.contains('pxbg-space'), sun: !!g.querySelector('img.sunb[src*="px-sun"]') };`);
  check(gx.bg && gx.sun, 'pet galaxy: pixel space + pixel sun ' + JSON.stringify(gx));
  await shot('8-pet-galaxy');

  // 6. pet moods/species render without errors
  const moods = await js(`const out = []; for (const species of ['bubblet', 'cloudlet', 'sproutling', 'starling']) for (const mood of ['happy', 'sad', 'sick', 'sleep', 'naughty', 'egg']) { const c = AeroPxPet.draw({ species, mood, color: 'pink', level: 4, hat: 'crown' }, 60, ['#fff', '#f8c', '#c48']); out.push(c.width === 40 && c.getContext('2d').getImageData(20, 25, 1, 1).data[3] > 0); } return out.every(Boolean) + ':' + out.length;`);
  check(moods === 'true:24', 'every species x mood draws a pet ' + moods);

  // 7. ?classic keeps the photo look
  await w.loadURL('http://127.0.0.1:8797/?quiet&classic');
  await wait(1500);
  await js(`coloniesBtn.click();`);
  await wait(1200);
  const cl = await js(`return { px: document.documentElement.classList.contains('px'), spr: document.querySelectorAll('.px-spr').length, svg: document.querySelectorAll('.cv-colonist svg').length };`);
  check(!cl.px && cl.spr === 0, 'classic mode: no pixel sprites ' + JSON.stringify(cl));

  check(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
