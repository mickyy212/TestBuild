// UI test for Star Colonies phases 5-6 (Hub: crate, goals, events, trading, shop, leaders; cheers, flags, hats) on port 8799.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-civ56');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const civ = require('C:/Users/Fekre/aero-chat/civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 'e';
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r, '<<', code.trim().slice(0, 90)); errors.push(r); } return r; });
  const shot = async n => { await wait(800); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const click = sel => js(`const b = [...document.querySelectorAll('button, .tab')].find(x => x.textContent.includes(${JSON.stringify(sel)}) && !x.disabled); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(sel)}; b.click(); await new Promise(r => setTimeout(r, 500));`);

  await fetch('http://127.0.0.1:8799/login', { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw1234', create: true }) });
  civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'desert', name: 'Dunetown' });
  await w.loadURL('http://127.0.0.1:8799/?quiet');
  await wait(400);
  await js(`document.getElementById('modeBtn').click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova, pp = Wd.players.pip;
  Object.assign(pn.res, { metal: 3000, minerals: 3000, food: 3000, energy: 2000, crystal: 80, titanium: 40, science: 300 });
  Object.assign(pp.res, { metal: 3000, food: 3000, crystal: 80 });
  chat._accounts.get('nova').eco.points = 440;
  pn.stats.discoveries = 1;
  civ.api('nova', 'Nova', { type: 'civ.quest', quest: 'explore' }); // pays 10 Bubbles and pushes the balance to the page
  // a public offer and a private one from Pip, plus a Lantern drive
  civ.api('pip', 'Pip', { type: 'civ.tradeoffer', give: { crystal: 20 }, want: { food: 150 }, note: 'Snacks for gems!' });
  civ.api('pip', 'Pip', { type: 'civ.tradeoffer', to: 'Nova', give: { metal: 300 }, want: { energy: 100 } });
  civ._startEvent('drive');
  civ.api('pip', 'Pip', { type: 'civ.eventgive', give: { food: 900 } });
  // let the page catch up on its Bubbles
  await js(`document.querySelector('.float .xbtn') && 0;`);

  await js(`coloniesBtn.click();`);
  await wait(800);
  await click('Hub');
  await shot('1-hub-today');
  await click('Open');
  await wait(400);
  await js(`document.querySelector('.cv-hub .body').scrollTo(0, 99999);`);
  await shot('2-goals');
  await click('Claim');
  await js(`document.querySelector('.cv-hub .body').scrollTo(0, 0);`);
  await js(`const i = document.querySelector('.cv-give input'); i.value = 200; i.dispatchEvent(new Event('input'));`);
  await click('Give to the Lantern');
  await shot('3-after-give');
  await click('Trade');
  await shot('4-trade');
  await click('Accept');
  await wait(400);
  await shot('5-traded');
  await click('🛍️ Shop');
  await js(`await new Promise(r => setTimeout(r, 300)); const b = [...document.querySelectorAll('.cv-grid .item')].find(x => x.textContent.includes('Galaxy Sky')).querySelector('button'); b.click(); await new Promise(r => setTimeout(r, 600));`);
  await js(`const b = [...document.querySelectorAll('.cv-grid .item')].find(x => x.textContent.includes('Party Hats')).querySelector('button'); b.click(); await new Promise(r => setTimeout(r, 600));`);
  await js(`const b = [...document.querySelectorAll('.cv-grid .item')].find(x => x.textContent.includes('Heart Flag')).querySelector('button'); b.click(); await new Promise(r => setTimeout(r, 600));`);
  await shot('6-shop');
  await click('🏆 Galaxy');
  await shot('7-galaxy');
  // decorate the colony
  await click('Colony');
  await wait(500);
  await js(`document.querySelector('.cv-side .body').scrollTo(0, 99999);`);
  await shot('8-looks');
  await js(`const sw = document.querySelector('.cv-sw.galaxy'); sw.click(); await new Promise(r => setTimeout(r, 500));`);
  await js(`const s = [...document.querySelectorAll('.cv-side select')].find(x => x.closest('label') && x.closest('label').textContent.includes('Flag')); s.value = 'heart'; s.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 500));`);
  await js(`const s = [...document.querySelectorAll('.cv-side select')].find(x => x.closest('label') && x.closest('label').textContent.includes('Hats')); s.value = 'party'; s.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 500));`);
  await shot('9-decorated');
  // visit Pip and cheer
  await click('Star Map');
  await wait(400);
  await js(`const n = [...document.querySelectorAll('.cv-pl')].find(x => x.textContent.includes('Pip')); n.click(); await new Promise(r => setTimeout(r, 300));`);
  await click('Visit Pip');
  await wait(400);
  await click('Cheer');
  await shot('10-cheer');
  // mothership
  civ._finishEvent(true);
  civ._startEvent('mothership');
  await click('Hub');
  await click('Today');
  await shot('11-mothership');
  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'no page errors');
  process.exit(0);
});
