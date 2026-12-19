// UI test for Star Colonies phases 3-4 (research, hangar, map missions, aliens) on port 8799 with throwaway data.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-civ34');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const civ = require('C:/Users/Fekre/aero-chat/civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 'd';
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r, '<<', code.trim().slice(0, 90)); errors.push(r); } return r; });
  const shot = async n => { await wait(800); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const click = sel => js(`const b = [...document.querySelectorAll('button, .tab')].find(x => x.textContent.includes(${JSON.stringify(sel)}) && !x.disabled); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(sel)}; b.click(); await new Promise(r => setTimeout(r, 450));`);

  // server-side setup: Nova with a colony, a spaceport, some tech and ships; Pip with a colony under attack
  await fetch('http://127.0.0.1:8799/login', { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw1234', create: true }) });
  civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'desert', name: 'Dunetown' });
  await w.loadURL('http://127.0.0.1:8799/?quiet');
  await wait(400);
  await js(`document.getElementById('modeBtn').click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova, pp = Wd.players.pip;
  const home = pn.home, H = Wd.planets[home];
  Object.assign(pn.res, { metal: 6000, minerals: 6000, food: 4000, energy: 4000, crystal: 300, titanium: 200, quantum: 20, science: 900 });
  pn.tech.push('scanners', 'engines', 'radar', 'soil', 'drills', 'solar', 'deflectors', 'discovery', 'thrusters', 'detect');
  civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: 'spaceport' });
  civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: 'turret' });
  H.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; });
  for (const cls of ['explorer', 'defender', 'colony', 'cargo']) { civ.api('nova', 'Nova', { type: 'civ.shipbuild', planet: home, cls }); pn.yard.done = Date.now() - 1; civ.api('nova', 'Nova', { type: 'civ.state' }); }
  pn.ships[1].paint = 'pink'; pn.ships[1].hp = 80;
  pn.trophies = { blob: 1 };
  pn.reports.unshift({ id: 'r1', ts: Date.now() - 3600000, faction: 'blob', planet: 'Bubbleton', owner: 'Nova', won: true, strength: 30, alienRoll: 28, base: 23, shipPower: 31, defRoll: 55, ships: [{ name: 'Guardian', owner: 'Nova', dmg: 40 }], helpers: [], loot: { food: 120, metal: 60 }, bubbles: 16, trophy: true, lost: {} });
  // an explorer in flight so the map shows traffic
  const target = Object.values(Wd.planets).filter(p => !p.explored).sort((a, b) => Math.hypot(a.x - H.x, a.y - H.y) - Math.hypot(b.x - H.x, b.y - H.y))[0];
  civ.api('nova', 'Nova', { type: 'civ.send', ship: pn.ships[0].id, mission: 'explore', planet: target.id });
  const m = pn.ships[0].mission, span = m.arrive - m.depart; m.depart = Date.now() - span * 0.5; m.arrive = Date.now() + span * 0.5; m.leave = m.arrive; m.back = m.arrive + span;
  // research in progress
  civ.api('nova', 'Nova', { type: 'civ.research', tech: 'hydro' });
  // an invasion on Pip's colony
  civ._spawn(pp.home, 'mushroom');

  await js(`coloniesBtn.click();`);
  await wait(800);
  await shot('1-colony-defense');
  await click('Log');
  await shot('2-reports');
  await click('Build');
  await js(`document.querySelector('.cv-side .body')?.scrollTo(0, 9999);`);
  await shot('3-build-trophies');
  await click('Research');
  await shot('4-research');
  await js(`[...document.querySelectorAll('.cv-tech.avail')][0].click(); await new Promise(r => setTimeout(r, 300));`);
  await shot('5-research-card');
  await click('Hangar');
  await shot('6-hangar');
  await click('Star Map');
  await wait(400);
  await shot('7-map-traffic');
  await js(`const n = [...document.querySelectorAll('.cv-pl')].find(x => x.classList.contains('invaded')); n.click(); await new Promise(r => setTimeout(r, 300));`);
  await shot('8-map-defend');
  await click('Send help');
  await wait(500);
  await shot('9-help-sent');
  await js(`const n = [...document.querySelectorAll('.cv-pl')].find(x => !x.classList.contains('mine') && !x.querySelector('.tag') && x.title.startsWith('Unexplored')); n.click(); await new Promise(r => setTimeout(r, 300));`);
  await shot('10-map-explore');
  // own colony under attack
  civ._spawn(home, 'crystal');
  await click('Colony');
  await wait(600);
  await shot('11-own-invasion');
  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'no page errors');
  process.exit(0);
});
