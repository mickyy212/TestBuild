// President dress-up (Star Colonies stage B): nav button opens the screen, free parts change the preview, locked pieces can be tried on and bought with Money, Save keeps it, president stands in the colony (also for visitors).
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-pres-test.js   Shots: pr-*.png
process.env.PORT = '8795';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pres');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const civ = require('C:/Users/Fekre/aero-chat/civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8795';

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, `pr-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const sleep = `await new Promise(r => setTimeout(r, 900));`;
  const st = () => js(`const big = document.querySelector('.cv-pres .pr-stage .pres-spr');
    return { open: !!document.querySelector('.cv-pres'), prev: big ? big.dataset.pres : '', bg: big ? big.style.backgroundImage.length : 0,
      buy: [...document.querySelectorAll('.cv-pres .pr-buy .btn')].map(b => b.textContent + (b.disabled ? ' [off]' : '')), money: (document.querySelector('.cv-pres .cv-bub') || {}).textContent || '',
      tabs: [...document.querySelectorAll('.cv-pres .tabs .tab')].map(b => b.textContent) };`);

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  check(await js(`return typeof AeroPres === 'object' && typeof AeroPres.node === 'function';`), 'pres.js loaded on the page');
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const Wd = civ._world(), pn = Wd.players.nova;
  pn.res.money = 100;

  await js(`coloniesBtn.click();`);
  await wait(1300);
  check(await js(`return !!document.querySelector('.cv-scene .cv-walker .pres-spr');`), 'president stands in the colony');
  await shot('1-colony');
  check(await js(`const b = [...document.querySelectorAll('.cv-nav .btn')].find(x => x.textContent.includes('President')); if (!b) return false; b.click(); ${sleep} return true;`), 'President nav button');
  let s = await st();
  check(s.open && s.bg > 100 && s.tabs.length === 4, 'dress-up screen opens with a drawn preview ' + JSON.stringify(s.tabs));
  const p0 = s.prev;
  check(s.buy.some(x => x.includes('Save') && x.includes('[off]')), 'Save is off before any change');
  await shot('2-screen');

  // free change: a skin swatch
  const newSkin = (pn.pres.skin + 1) % 6;
  await js(`document.querySelectorAll('.cv-pres .pr-sw')[0].querySelectorAll('button')[${newSkin}].click(); ${sleep}`);
  s = await st();
  check(s.prev !== p0 && s.buy.some(x => x.includes('Save') && !x.includes('[off]')), 'free change redraws the preview and turns Save on');
  await js(`[...document.querySelectorAll('.cv-pres .pr-buy .btn')].find(b => b.textContent.includes('Save')).click(); ${sleep}`);
  check(pn.pres.skin === newSkin, 'Save stores the change on the server');

  // locked hat: try on, too dear, then buy
  await js(`[...document.querySelectorAll('.cv-pres .tabs .tab')].find(b => b.textContent.includes('Hat')).click(); ${sleep}`);
  const locks = await js(`return document.querySelectorAll('.cv-pres .pr-opts button.lock').length;`);
  check(locks >= 5, 'paid hats show a lock + price (' + locks + ')');
  await js(`document.querySelectorAll('.cv-pres .pr-opts button')[4].click(); ${sleep}`);
  s = await st();
  check(s.buy.some(x => x.includes('Crown') && x.includes('[off]')) && s.buy.some(x => x.includes('Save') && x.includes('[off]')), 'crown tried on: Buy off (too dear), Save off ' + JSON.stringify(s.buy));
  await js(`document.querySelectorAll('.cv-pres .pr-opts button')[2].click(); ${sleep}`);
  s = await st();
  check(s.buy.some(x => x.includes('Top hat') && x.includes('40') && !x.includes('[off]')), 'top hat tried on: Buy 🪙 40 on');
  await shot('3-tryon');
  await js(`[...document.querySelectorAll('.cv-pres .pr-buy .btn')].find(b => b.textContent.includes('Top hat')).click(); ${sleep}`);
  s = await st();
  check(pn.pres.hat === 2 && pn.pres.owned.includes('hat:2') && pn.res.money === 60, 'top hat bought: worn, owned, 40 Money spent');
  check(s.money.includes('60') && !s.buy.some(x => x.includes('Buy')), 'screen shows 60 Money and no Buy button left ' + JSON.stringify(s));
  await shot('4-bought');

  // outfit tab + extras draw too
  for (const t of ['Outfit', 'Extras', 'Look']) {
    await js(`[...document.querySelectorAll('.cv-pres .tabs .tab')].find(b => b.textContent.includes('${t}')).click(); ${sleep}`);
    check(await js(`return document.querySelectorAll('.cv-pres .pr-opts button img').length > 3;`), t + ' tab shows choices');
  }

  // back in the colony the new hat shows; a visitor sees it too
  await js(`[...document.querySelectorAll('.cv-nav .btn')].find(x => x.textContent.includes('Colony')).click(); ${sleep}`);
  check(await js(`const p = document.querySelector('.cv-scene .cv-walker .pres-spr'); return p && p.dataset.pres.split('.')[5] === '2';`), 'colony president wears the new hat');
  check(await js(`document.querySelector('.cv-scene .cv-walker').click(); ${sleep} return !!document.querySelector('.cv-pres');`), 'clicking the colony president opens the dress-up screen');
  civ.api('bolt', 'Bolt', { type: 'civ.state' });
  const view = civ.api('bolt', 'Bolt', { type: 'civ.colony', planet: pn.home });
  check(view.colony && view.colony.ownerPres.hat === 2, 'visitors get the owner president');

  check(errors.length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  app.exit(fails ? 1 : 0);
});
