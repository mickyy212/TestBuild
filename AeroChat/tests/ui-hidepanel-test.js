// Colony panel hide: "⟩ Hide" gives the planet the whole window; a bell + hint pills say what needs you; clicking one reopens the panel on that tab; choice survives a reload.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-hidepanel-test.js   Shots: hp-*.png  (W/H/PRE env for other sizes)
process.env.PORT = '8795';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-hidepanel');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const civ = require('C:/Users/Fekre/aero-chat/civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 'hp';
const BASE = 'http://127.0.0.1:8795';

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const state = () => js(`const sc = document.querySelector('.cv-scene'), side = document.querySelector('.cv-side'), ro = document.querySelector('.cv-reopen');
    return { side: !!side, reopen: !!ro, sceneW: sc ? sc.getBoundingClientRect().width : 0, winW: innerWidth, bell: ro ? ro.querySelector('.cnt').textContent : '', needs: ro ? [...ro.querySelectorAll('.cv-need')].map(x => x.textContent) : [], tab: (document.querySelector('.cv-side .tab.on') || {}).textContent || '' };`);

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); try { localStorage.removeItem('cvSideHidden'); } catch {}`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova, home = pn.home, P = Wd.planets[home];
  Object.assign(pn.res, { metal: 9000, minerals: 9000, food: 6000, energy: 6000 });
  civ.api('nova', 'Nova', { type: 'civ.build', planet: home, kind: 'farm' }); P.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; }); civ.api('nova', 'Nova', { type: 'civ.state' });

  await js(`coloniesBtn.click();`);
  await wait(1300);
  let s = await state();
  check(s.side && !s.reopen, 'panel shows by default ' + JSON.stringify(s));
  const wBefore = s.sceneW;
  await js(`document.querySelector('.cv-hidebtn').click(); await new Promise(r => setTimeout(r, 500));`);
  s = await state();
  check(!s.side && s.reopen, 'Hide removes the panel and shows the reopen button');
  check(s.sceneW >= wBefore - 1 && s.sceneW > s.winW * 0.7, `planet fills the window (${Math.round(wBefore)} -> ${Math.round(s.sceneW)} of ${s.winW})`);
  check(s.needs.some(x => x.includes('empty plot')) && s.needs.some(x => x.includes('Builders are free')), 'hint pills list empty plots + free builders ' + JSON.stringify(s.needs));
  check(s.bell === '', 'no bell while nothing is urgent');
  await shot('1-hidden');

  // something needs you: plant + make crops ripe, refresh the colony from the server
  civ.api('nova', 'Nova', { type: 'civ.plant', planet: home, plot: 0, crop: 'carrot' });
  const plot = P.colony.plots.find(p => p.crop); if (plot) plot.ready = Date.now() - 1000;
  await js(`await window.aeroCiv?.refresh?.(); return 1;`);
  await js(`document.querySelector('.cv-nav .btn:nth-child(3)').click(); await new Promise(r => setTimeout(r, 1200));`);
  s = await state();
  check(!s.side && s.reopen, 'stays hidden after reopening the colony screen');
  check(s.bell.includes('1') && s.needs.some(x => x.includes('ready to harvest')), 'bell counts the ripe crop ' + JSON.stringify(s));
  await shot('2-bell');
  await js(`[...document.querySelectorAll('.cv-need')].find(x => x.textContent.includes('harvest')).click(); await new Promise(r => setTimeout(r, 600));`);
  s = await state();
  check(s.side && /Farm/.test(s.tab), 'clicking the pill reopens the panel on the Farm tab ' + s.tab);
  await js(`document.querySelector('.cv-hidebtn').click(); await new Promise(r => setTimeout(r, 300));`);
  await w.loadURL(`${BASE}/?quiet`); await wait(1800);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); coloniesBtn.click(); await new Promise(r => setTimeout(r, 1300));`);
  s = await state();
  check(!s.side && s.reopen, 'hidden choice is remembered after a reload');
  await js(`document.querySelector('.cv-showbtn').click(); await new Promise(r => setTimeout(r, 400));`);
  s = await state();
  check(s.side && !s.reopen, 'Show panel brings it back');
  await shot('3-shown');
  check(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
