// UI test: runs the server on 8799 with throwaway data, drives two users through the real page.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const URL = 'http://127.0.0.1:8799/?quiet';
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

function win(x) {
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'p' + x } }); w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') errors.push(`[${x}] ${e.message} (line ${e.lineNumber})`); });
  return w;
}
const js = (w, code) => w.webContents.executeJavaScript(`try { ${code} } catch (e) { "STEPERR: " + e.message }`).then(r => { if (typeof r === "string" && r.startsWith("STEPERR")) console.log(r, "<<", code.trim().slice(0, 90)); return r; });
async function shot(w, name) { await wait(400); fs.writeFileSync(path.join(OUT, name + '.png'), (await w.webContents.capturePage()).toPNG()); }

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const a = win(-3000), b = win(-1500);
  await a.loadURL(URL); await b.loadURL(URL);
  await wait(500);
  await shot(a, 'ui1-signon');
  // create accounts through the form
  for (const [w, n] of [[a, 'Asteroia'], [b, 'SkyDreamer']]) {
    await js(w, `document.getElementById('modeBtn').click();
      document.getElementById('nameIn').value = '${n}';
      document.getElementById('pwIn').value = 'bubbles1';
      document.getElementById('pw2In').value = 'bubbles1';
      document.getElementById('signonBtn').click();`);
    await wait(900);
  }
  // A: add SkyDreamer as buddy (via code path), set mood, formatted message, emoji
  await js(a, `document.getElementById('moodIn').value = 'listening to chillwave 🎧'; document.getElementById('moodIn').dispatchEvent(new Event('change'));`);
  await js(b, `document.querySelector('#fmtBar button[title=Bold]').click(); document.querySelector('#fmtBar select').value='Comic Sans MS'; document.querySelector('#fmtBar select').dispatchEvent(new Event('change'));
    document.getElementById('msgIn').value = 'hiii welcome to AeroChat :D <3'; document.getElementById('sendBtn').click();`);
  await wait(300);
  await js(a, `document.getElementById('msgIn').value = '/me waves from the clouds'; document.getElementById('sendBtn').click();`);
  await wait(200);
  await js(a, `document.getElementById('msgIn').value = '//roll'; document.getElementById('sendBtn').click();`);
  await wait(200);
  await js(a, `document.getElementById('msgIn').value = 'this looks so 2008 O:-) check https://example.com'; document.getElementById('sendBtn').click();`);
  await wait(300);
  // the right-click menu: the old groups (Buddies, Family, Co-Workers) are gone since stage 47
  await js(a, `const li = document.querySelector('#buddies li[data-name="skydreamer"]'); li.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 1000, clientY: 300 }));`);
  await wait(200);
  await shot(a, 'ui2-menu');
  const menuText = await js(a, `window.menuText = document.querySelector('.menu').textContent; AeroDCHooks.closePop(); window.menuText;`);
  if (!/Send friend request/.test(menuText) || /Buddies|Family|Co-Workers/.test(menuText)) { console.log('FAIL the menu still has the old groups, or no friend request: ' + menuText); }
  // B goes away
  await js(b, `document.getElementById('statusSel').value = 'away'; document.getElementById('statusSel').dispatchEvent(new Event('change'));`);
  await wait(400);
  await shot(b, 'ui3-away-dialog');
  await js(b, `[...document.querySelectorAll('.float .btn')].find(x => x.textContent.includes('Away')).click();`);
  await wait(300);
  // A writes B a DM; the away message shows at the top
  { const K = chat._accounts; K.get('skydreamer').freqIn = ['asteroia']; K.get('asteroia').freqOut = ['skydreamer']; await js(b, `window.aeroApi('friend', { action: 'accept', name: 'Asteroia' }); 1`); await wait(500); }
  await js(a, `document.querySelector('#buddies li[data-name="skydreamer"]').click();`);
  await wait(200);
  await js(a, `const f = document.querySelector('.im form'); f.querySelector('input').value = 'you there? :)'; f.requestSubmit();`);
  await wait(500);
  // open emoji picker in room composer
  await js(a, `document.querySelector('#fmtBar button[title=Emoji]').click();`);
  await wait(200);
  await shot(a, 'ui4-main');
  await js(a, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`);
  // Get Info on B and preferences window
  await js(a, `document.querySelector('.dm .im-head .who-text').click();`);
  await wait(500);
  await shot(a, 'ui5-info');
  await js(a, `document.querySelectorAll('.float').forEach(w => w.querySelector('.xbtn').click()); document.getElementById('prefsBtn').click();`);
  await wait(400);
  await shot(a, 'ui6-prefs');
  await js(a, `document.querySelector('.tab[data-t=pounce]').click();`);
  await wait(200);
  await shot(a, 'ui7-pounce');
  await shot(b, 'ui8-b-view');
  const state = await js(a, `({ log: document.getElementById('log').innerText.split('\\n').slice(-5), buddies: document.getElementById('buddies').innerText.replace(/\\n+/g, ' | '), im: [...document.querySelectorAll('.imlog')].map(x => x.innerText) })`);
  console.log(JSON.stringify(state, null, 1));
  console.log('PAGE ERRORS:', errors.length ? errors.join('\n') : 'none');
  app.exit(0);
});
