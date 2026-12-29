// Stage 3 visual check: sign-on scene, chatroom, pet homes, shop boutique + My Stuff, profile, toasts.
// Runs the server on 8799 with throwaway data. Screenshots land in aero-chat/ as s3-*.png.
// Phone size: set W=420 H=860 PRE=s3m.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-skin');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const URL = 'http://127.0.0.1:8799/?quiet';
const W = +process.env.W || 1280, H = +process.env.H || 800, PRE = process.env.PRE || 's3';
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };

function win(x) {
  const w = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'skin' + x } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') errors.push(`[${x}] ${e.message} (line ${e.lineNumber})`); });
  return w;
}
const js = (w, code) => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return "STEPERR: " + e.message } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); fails++; } return r; });
async function shot(w, name) { await wait(500); fs.writeFileSync(path.join(OUT, `${PRE}-${name}.png`), (await w.webContents.capturePage()).toPNG()); }
const API = (n, type, data = {}) => `fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: ${n}, type: '${type}', ...${JSON.stringify(data)} }) }).then(r => r.json())`;

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const a = win(1), b = win(2);
  await a.loadURL(URL); await b.loadURL(URL);
  await wait(700);
  const scene = await js(a, `return { art: !!window.AeroArt, scene: document.querySelectorAll('#signonScene svg').length, logo: document.querySelectorAll('#signon .logo svg').length, fb: document.querySelectorAll('.art-fb').length };`);
  check(scene.art && scene.scene === 1 && scene.logo === 1 && scene.fb === 0, 'sign-on scene + planet logo drawn ' + JSON.stringify(scene));
  await shot(a, '1-signon');

  for (const [w, n] of [[a, 'Marina'], [b, 'Coralie']]) {
    await js(w, `document.getElementById('modeBtn').click();
      document.getElementById('nameIn').value = '${n}';
      document.getElementById('pwIn').value = 'bubbles1';
      document.getElementById('pw2In').value = 'bubbles1';
      document.getElementById('signonBtn').click();`);
    await wait(1100);
  }
  // close any welcome/daily windows so the chat is visible
  const closeAll = `document.querySelectorAll('.float .xbtn').forEach(x => x.click());`;
  await js(a, closeAll); await js(b, closeAll);
  for (const [w, t] of [[b, 'hiii welcome to the lobby :D'], [a, 'hey Coralie! love the new look ✨'], [b, '/roll'], [a, 'want to see my pet?'], [b, 'yes!! 🐢']]) {
    await js(w, `document.getElementById('msgIn').value = ${JSON.stringify(t)}; document.getElementById('sendBtn').click();`);
    await wait(350);
  }
  await wait(500);
  const lines = await js(a, `return { mine: document.querySelectorAll('#log .line.mine').length, all: document.querySelectorAll('#log .line').length };`);
  check(lines.mine >= 2, 'own lines marked .mine ' + JSON.stringify(lines));
  await shot(a, '2-chat');

  // pet homes: give Marina Bubbles through the server's test hook if there is one, else use what she has
  const sess = `JSON.parse(localStorage.aeroSession || 'null') || (window.__S && __S.session)`;
  const pet = await js(a, `const hab = document.getElementById('habitat'); return { bg: hab.querySelectorAll('.hab-bg svg, .hab-bg.pxhab').length, home: hab.className };`);
  check(pet.bg === 1, 'pet home has an art backdrop ' + JSON.stringify(pet));

  // shop: open, check tabs and the boutique sign, buy the cheapest pet item we can afford
  await js(a, `document.getElementById('petShopBtn').click();`);
  await wait(400);
  const shop = await js(a, `const w = document.querySelector('.float[data-zone=shop]'); return { zone: !!w, sign: w && w.querySelector('.shop-sign').textContent, tabs: w && [...w.querySelectorAll('.tab')].map(t => t.textContent) };`);
  check(shop.zone && shop.sign === 'Bubble Boutique' && shop.tabs.includes('🎒 My Stuff'), 'shop boutique + My Stuff tab ' + JSON.stringify(shop));
  await shot(a, '3-shop');
  await js(a, `[...document.querySelectorAll('.float[data-zone=shop] .tab')].find(t => t.textContent.includes('Accessories')).click();`);
  await wait(250);
  await js(a, `const b = [...document.querySelectorAll('.float[data-zone=shop] .item .btn')].find(x => !x.disabled && /Buy/.test(x.textContent)); if (b) b.click();`);
  await wait(700);
  await js(a, `[...document.querySelectorAll('.float[data-zone=shop] .tab')].find(t => t.textContent.includes('My Stuff')).click();`);
  await wait(300);
  const inv = await js(a, `const w = document.querySelector('.float[data-zone=shop]'); return { items: w.querySelectorAll('.item').length, heads: [...w.querySelectorAll('.inv-h')].map(h => h.textContent), empty: !!w.querySelector('.inv-empty') };`);
  check(inv.items > 0 || inv.empty, 'My Stuff lists owned items or the empty note ' + JSON.stringify(inv));
  await shot(a, '4-mystuff');
  await js(a, `[...document.querySelectorAll('.float[data-zone=shop] .tab')].find(t => t.textContent.includes('Homes')).click();`);
  await shot(a, '5-homes');
  await js(a, closeAll);

  // profile (buddy info) for Coralie, through the /info command
  await js(a, `document.getElementById('msgIn').value = '/info Coralie'; document.getElementById('sendBtn').click();`);
  await wait(800);
  const info = await js(a, `const w = [...document.querySelectorAll('.float')].find(f => f.textContent.includes('Buddy Info')); return w ? { banner: w.querySelectorAll('.info-banner svg').length, chip: !!w.querySelector('.online-chip') } : null;`);
  check(info && info.banner === 1 && info.chip, 'profile banner + online chip ' + JSON.stringify(info));

  // toasts: an ok one (buy), an error one (/info for nobody), both through the real code paths
  await js(a, `document.getElementById('petShopBtn').click();`);
  await wait(300);
  await js(a, `[...document.querySelectorAll('.float[data-zone=shop] .tab')].find(t => t.textContent.includes('Colors')).click();`);
  await wait(200);
  await js(a, `const b = [...document.querySelectorAll('.float[data-zone=shop] .item .btn')].find(x => !x.disabled && /Buy/.test(x.textContent)); if (b) b.click();`);
  await wait(500);
  await js(a, `document.querySelector('.float[data-zone=shop] .xbtn').click(); document.getElementById('msgIn').value = '/info NobodyAtAll'; document.getElementById('sendBtn').click();`);
  await wait(600);
  const toasts = await js(a, `return [...document.querySelectorAll('#toasts .toast')].map(t => t.className.replace('toast ', '') + (t.querySelector('.t-orb') && t.querySelector('.t-time i') ? '' : ' (missing parts)'));`);
  check(toasts.some(t => t === 'err') && !toasts.some(t => /missing/.test(t)), 'toasts with orb + time bar ' + JSON.stringify(toasts));
  await shot(a, '6-info-toasts');

  const fb = await js(a, `return document.querySelectorAll('.art-fb').length;`);
  check(fb === 0, 'no art fallbacks on the page (' + fb + ')');
  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'PAGE ERRORS: none');
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await chat.stop?.();
  app.exit(fails || errors.length ? 1 : 0);
});
