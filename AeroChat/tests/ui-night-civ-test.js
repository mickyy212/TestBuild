// Star Colonies at night (after stage 47), on a computer. Port 8923. Shots: nightciv-*.png
//   every menu, every tab and the windows over them: each word against the colour that is really behind it, and no bright window left. By day nothing changes.
process.env.PORT = '8923'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uinightciv'); fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), civ = require('../civ.js'), BASE = 'http://127.0.0.1:8923', wait = ms => new Promise(r => setTimeout(r, ms)), errors = [], H = 36e5; let bad = 0;
const check = (ok, what, x = '') => { if (ok !== true) bad++; console.log((ok === true ? 'PASS ' : 'FAIL ') + what + (ok === true ? '' : '  ' + JSON.stringify(ok) + ' ' + JSON.stringify(x))); };
const until = async (f, ms = 6000) => { const t = Date.now(); let r; while (Date.now() - t < ms) { r = await f(); if (r === true) return true; await wait(150); } return r; };
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); }); setTimeout(() => { console.log('CRASH: test took too long'); app.exit(1); }, 220000).unref();

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 1000, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'nightciv' } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (${e.sourceId}:${e.lineNumber})`); });
  const js = c => w.webContents.executeJavaScript(`(async () => { try { ${c} } catch (e) { return 'STEPERR: ' + e.message; } })()`), is = c => until(() => js(`return !!(${c});`));
  const shot = async n => { await wait(450); const p = await w.webContents.capturePage(); fs.writeFileSync(path.join(OUT, `nightciv-${n}.png`), p.toPNG()); return p; };
  const clear = () => js(`document.querySelectorAll('.float .xbtn, .cv-tutmenu .xbtn').forEach(b => b.click()); document.querySelectorAll('.toast').forEach(t => t.remove());`);
  // click the first one that is there, can be used and says re
  const hit = (sel, re = '') => until(() => js(`const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => new RegExp(${JSON.stringify(re)}).test(x.textContent) && !x.disabled && x.offsetWidth); if (!b) return 'not there'; b.scrollIntoView({ block: 'center' }); b.click(); return true;`), 4000);
  const nav = async l => { check(await hit('.cv-nav .btn', l), 'menu ' + l); check(await is(`document.querySelector('.cv-nav .btn.on')?.textContent.includes('${l}')`), l + ' is open'); await wait(600); await clear(); };
  const tab = async t => { check(await hit('#galaxy .tabs .tab', t), 'tab ' + t); await wait(300); };
  // the names on the map and in the colony's own picture lie on a scene and have an outline: day and night the same
  const { look, bright } = require('./night-look.js')({ shot, js, check, windows: '.float, .cv-tutmenu, .cv-tut, #galaxy .win, #galaxy .gx-bar', skip: q => q.scene });

  // ---------- a later game: buildings, ships, two fought raids and one on its way, a friend's colony ----------
  await w.loadURL(BASE + '/?quiet'); await wait(500);
  await js(`modeBtn.click(); nameIn.value = 'Nova'; pwIn.value = 'bubbles12'; pw2In.value = 'bubbles12'; signonBtn.click();`); check(await is(`app.classList.contains('on')`), 'signs on'); await wait(900); await clear();
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' }); civ.api('mina', 'Mina', { type: 'civ.found', ptype: 'desert', name: 'Minaburg' });
  const W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = Date.now() + 99 * H;
  const ship = (id, cls, hp) => ({ id, cls, name: id, lvl: 1, hp, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  const build = () => { home.colony.buildings = [['dome', 5], ['solar', 5], ['farm', 3], ['mine', 3], ['lab', 2], ['spaceport', 3], ['turret', 2], ['shield', 2]].map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: Date.now(), dep: null })); pn.ships = [ship('Guard', 'defender', 148), ship('Scout', 'explorer', 46), ship('Zippy', 'interceptor', 20)]; };
  build(); Object.assign(home.colony, { pop: 30, lastInv: Date.now() }); Object.assign(pn.res, { food: 9000, metal: 50000, minerals: 50000, energy: 5000, crystal: 5000, titanium: 5000, science: 5000, money: 90000 });
  if (pn.season) pn.season.t = Date.now() - 24 * 24 * H; civ.api('nova', 'Nova', { type: 'civ.state' });
  for (const [f, win] of [['blob', true], ['gremlin', false]]) { const i = civ._spawn(home.id, f); i.open = 40; i.strength = win ? 5 : 1e5; i.hitAt = Date.now() - 1; civ.tick(); home.colony.lastInv = Date.now(); }
  build(); Object.assign(pn.res, { metal: 50000, minerals: 50000, energy: 5000, money: 90000 }); civ._spawn(home.id, 'gremlin');

  // ---------- by day ----------
  const on = `document.documentElement.classList.contains('night')`;
  await js(`coloniesBtn.click();`); check(await is(`document.querySelector('#galaxy.on .cv-side')`), 'Star Colonies opens'); await wait(600); await clear();
  const body = `getComputedStyle(document.querySelector('.cv-side .body')).backgroundColor`, dayBody = await js(`return ${body};`), filter = await js(`return getComputedStyle(document.querySelector('.cv-ground')).filter;`);
  check(await js(`return !${on} && !document.querySelector('link[href="/night.css"]');`), 'by day it stays light, without night.css');
  await js(`AeroNight.theme('dark');`); check(await until(async () => await js(`return ${on};`) === true && await js(`return ${body};`) !== dayBody), 'Dark turns the open game dark at once');
  check(await js(`return getComputedStyle(document.querySelector('.cv-ground')).filter;`) === filter, 'the world keeps its own colour');
  await js(`AeroNight.theme('light');`); check(await until(async () => await js(`return !${on} && ${body};`) === dayBody), 'Light: as it was');
  await js(`AeroNight.theme('dark');`); await is(on); await wait(300);

  // ---------- every menu and tab ----------
  for (const l of ['Star Map', 'Colony', 'Research', 'Hangar', 'Logistics', 'Hub', 'President']) {
    await nav(l); const n = l.replace(' ', ''), T = await js(`return [...document.querySelectorAll('#galaxy .tabs .tab:not(.cv-hidebtn)')].map(x => x.textContent.replace(/[^a-z]/gi, ''));`);
    if (!T.length) { await look(n); continue; }
    for (let i = 0; i < T.length; i++) {
      await js(`[...document.querySelectorAll('#galaxy .tabs .tab:not(.cv-hidebtn)')][${i}]?.click();`); await wait(300); await look(`${n}-${T[i]}`);
      if (await js(`const b = [...document.querySelectorAll('.cv-side .body, .cv-hub .body')].find(x => x.scrollHeight > x.clientHeight + 60); if (!b) return false; b.scrollTop = b.clientHeight - 60; return true;`) === true) await look(`${n}-${T[i]}-2`);
    }
  }

  // ---------- the windows over them ----------
  const open = async (n, sel, re) => { check(await hit(sel, re), 'opens: ' + n); await wait(400); await look('w-' + n); };
  await nav('Colony'); await tab('People'); await open('citizen', '#galaxy .cv-side .body a, #galaxy .cv-side .cv-row', 'Lark|\\d'); await clear();
  await tab('Overview'); await open('role', '#galaxy button', 'Choose a role');
  W.invasions = [];
  await nav('Research'); await open('tech', '.cv-tech.avail', '');
  await nav('Hub'); await tab('Today'); await open('trip', '#galaxy button', 'Plan a trip');
  await nav('Hub'); await tab('Elite'); await open('elite', '#galaxy button', 'Plan it');
  await open('tutmenu', '#galaxy .gx-bar button', 'Tutorial'); await open('tutstep', '.cv-tutmenu button', 'Start'); await js(`document.querySelector('.cv-tut .x')?.click();`); await clear();
  await nav('Star Map'); await js(`[...document.querySelectorAll('.cv-pl')].find(x => /Minaburg/.test(x.textContent))?.click();`); await wait(400); await look('w-friendcard'); await open('visit', '#galaxy button', 'Visit');
  check(!bright.length, 'no window is still bright', bright);

  check(await hit('#galaxy .gx-bar button', 'Back to Chat'), 'back to the chat'); check(await is(`!document.querySelector('#galaxy.on') && ${on}`), 'and the chat is dark');
  check(!errors.length, 'no console errors', errors.slice(0, 5)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); app.exit(bad ? 1 : 0);
});
