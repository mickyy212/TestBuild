// Pet care window, driven offscreen. Usage: SHOTS=<dir> DATA=<dir> desktop/node_modules/.bin/electron tests/ui-pet-care-test.js
// UI test for the virtual pet on port 8799 with throwaway data. Run with Electron.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS, DATA = process.env.DATA;
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r, '<<', code.trim().slice(0, 90)); return r; });
  const shot = async n => { await wait(700); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
  const life = () => chat._accounts.get('asteroia').eco.pet.life;
  const refresh = () => js(`await new Promise(r => { const b = [...document.querySelectorAll('.float')].find(x => x.textContent.includes('My Pet')); r(); }); return 1;`);
  const view = async () => { await js(`[...document.querySelectorAll('.float')].filter(x => x.textContent.includes('My Pet')).forEach(x => x.querySelector('.xbtn').click()); habitat.click();`); await wait(700); };
  const btn = t => js(`const b = [...document.querySelectorAll('.care-btns .btn, .care-game .btn, .float .btn')].find(x => x.textContent.includes(${JSON.stringify(t)})); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(t)}; b.click(); await new Promise(r => setTimeout(r, 350)); return document.querySelector('.care-msg') ? document.querySelector('.care-msg').textContent : '';`);
  await w.loadURL('http://127.0.0.1:8799/?quiet');
  await wait(500);
  await js(`document.getElementById('modeBtn').click(); nameIn.value='Asteroia'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
  await wait(1800);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  console.log('new account pet stage:', chat._accounts.get('asteroia').eco.pet.life ? 'has life' : 'NO LIFE');
  await js(`habitat.click();`); await wait(500);
  await shot('c1-egg');
  // hatch: pretend it was born 3 hours ago at a daytime hour
  const L = life(); const now = Date.now(); L.born = now - 3 * 3600000; L.last = now; L.asleep = false; L.lights = true;
  await view(); await shot('c2-baby');
  console.log('meal:', await btn('Meal'));
  console.log('meal again:', await btn('Meal'));
  console.log('snack:', await btn('Snack'));
  await btn('Play');
  for (let i = 0; i < 5; i++) { const m = await btn(i % 2 ? 'Right' : 'Left'); if (i === 2) await shot('c3-game'); if (i === 4) console.log('game end:', m); }
  // mess + sickness + misbehaving (make it a child so it can misbehave)
  L.poops = 3; L.sick = 2; L.food = 18; L.fun = 20; L.born = Date.now() - 30 * 3600000; L.misbehave = Date.now();
  await view(); await shot('c4-sick-mess');
  console.log('clean:', await btn('Clean'));
  console.log('medicine:', await btn('Medicine'));
  console.log('medicine:', await btn('Medicine'));
  console.log('scold:', await btn('Scold'));
  // night: asleep with lights on, then off
  L.asleep = true; L.lights = true; L.sleptAt = Date.now();
  await view(); await shot('c5-asleep-lights');
  console.log('lights:', await btn('Lights off'));
  await shot('c6-lights-off');
  L.asleep = false; L.lights = true;
  await view();
  // daycare
  chat._accounts.get('asteroia').eco.points = 500;
  console.log('daycare:', await btn('Daycare'));
  await shot('c7-daycare');
  console.log('pickup:', await btn('Pick up'));
  // death and new egg
  life().health = 0.1; life().sick = 1; life().food = 0; life().last = Date.now() - 20 * 60000;
  await view(); await shot('c8-gone');
  console.log('hatch:', await btn('Hatch'));
  await view(); await shot('c9-new-egg');
  // get info as seen by others
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); msgIn.value = '/info Asteroia'; msgIn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`); await wait(1000); await shot('c10-info');
  // shop no longer has Grow
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); petShopBtn.click();`); await wait(500);
  console.log('shop tabs:', await js(`return [...document.querySelectorAll('.tab')].map(t => t.textContent).join(' | ');`));
  console.log('ERRORS:', errors.length ? errors : 'none');
  app.exit(0);
});
