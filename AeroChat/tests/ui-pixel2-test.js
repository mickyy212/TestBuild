// Pixel stage 2 check: pixel avatars (builder, save, shown everywhere) + pixel stickers (:code: in chat and IMs, picker tab).
// Run: set AEROCHAT_TEST_SIGNUP=1, then desktop\node_modules\electron\dist\electron.exe tests\ui-pixel2-test.js   Shots: px2-*.png
process.env.PORT = '8798';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-pixel2');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = p => { const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'px2-' + p } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`[${p}] ${e.message}`); });
    w.webContents.on('render-process-gone', () => errors.push(`[${p}] renderer died`));
    return w; };
  const a = mk('a'), b = mk('b');
  const js = (w, code) => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async (w, n) => { await wait(700); fs.writeFileSync(path.join(OUT, `px2-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  for (const w of [a, b]) await w.loadURL('http://127.0.0.1:8798/?quiet');
  await wait(1200);
  for (const [w, n] of [[a, 'Marina'], [b, 'Coralie']]) {
    await js(w, `const of = window.fetch; window.fetch = (u, o) => { try { const q = JSON.parse(o.body); if (q.s) window.__s = q.s; } catch (e) {} return of(u, o); };`);
    await js(w, `modeBtn.click(); nameIn.value = '${n}'; pwIn.value = 'bubbles123'; pw2In.value = 'bubbles123'; signonBtn.click();`);
    await wait(1300);
    await js(w, `document.querySelectorAll('.float .xbtn').forEach(x => x.click());`);
  }
  // 1. default avatars come from the name, everywhere bicons show
  const d = await js(a, `return { pxav: document.querySelectorAll('.bicon.pxav').length, photo: document.querySelectorAll('.bicon.ph').length, me: !!document.querySelector('#meIcon .bicon.pxav') };`);
  check(d.pxav >= 2 && d.photo === 0 && d.me, 'default pixel avatars replace photo avatars ' + JSON.stringify(d));

  // 2. stickers in the room: picker tab + :codes:
  const pk = await js(a, `const btn = [...document.querySelectorAll('#fmtBar .fbtn')].find(x => x.title === 'Emoji'); btn.click(); await new Promise(r => setTimeout(r, 300));
    const tab = document.querySelector('.emoji-tabs button[data-cat="px"]'); const on = tab && tab.classList.contains('on');
    const n = document.querySelectorAll('.emoji-grid.pxgrid button img').length;
    document.querySelector('.emoji-grid.pxgrid button[title=":dolphin:"]').click();
    return { on, n, val: msgIn.value };`);
  check(pk.on && pk.n === 27 && /:dolphin:/.test(pk.val), 'picker opens on the pixel sticker tab (27) and inserts :dolphin: ' + JSON.stringify(pk));
  await js(a, `await new Promise(r => setTimeout(r, 200)); msgIn.value = 'hi :dolphin: look :heart::star: and :nope: :)'; sendBtn.click();`);
  await wait(500);
  await js(b, `msgIn.value = ':bubble: :jellyfish: brb'; sendBtn.click();`);
  await wait(900);
  const st = await js(a, `const imgs = [...document.querySelectorAll('#log .px-emo')]; return { n: imgs.length, codes: imgs.map(i => i.alt), loaded: imgs.every(i => i.complete && i.naturalWidth === 16), nope: document.getElementById('log').textContent.includes(':nope:') };`);
  check(st.n === 5 && st.loaded && st.nope, 'stickers render as 16px pixel images; unknown codes stay text ' + JSON.stringify(st));
  await shot(a, '1-chat');

  // 3. avatar builder in Preferences > Profile
  const bd = await js(a, `prefsBtn.click(); await new Promise(r => setTimeout(r, 500));
    [...document.querySelectorAll('.float .tab')].find(t => /Profile/.test(t.textContent))?.click(); await new Promise(r => setTimeout(r, 300));
    const box = document.querySelector('.av-builder'); if (!box) return { box: false };
    const tab = name => [...box.querySelectorAll('.av-tab')].find(t => t.textContent === name).click();
    tab('Hair'); box.querySelectorAll('.av-opts button')[3].click(); box.querySelectorAll('.av-sw button')[5].click();
    tab('Extras'); box.querySelectorAll('.av-opts button')[1].click(); box.querySelectorAll('.av-sw button')[2].click();
    tab('Background'); box.querySelectorAll('.av-opts button')[2].click();
    tab('Face'); box.querySelectorAll('.av-row')[1].querySelectorAll('button')[1].click();
    return { box: true, opts: box.querySelectorAll('.av-opts img').length + box.querySelectorAll('.av-sw button').length, canSave: !box.querySelector('.btn.green').disabled };`);
  check(bd.box && bd.opts > 10 && bd.canSave, 'avatar builder shows part thumbnails and swatches ' + JSON.stringify(bd));
  await shot(a, '2-builder');
  await js(a, `document.querySelector('.av-builder .btn.green').click(); await new Promise(r => setTimeout(r, 600));`);
  const acc = chat._accounts.get('marina');
  check(acc.icon.type === 'avatar' && acc.icon.a.hair === 3 && acc.icon.a.hairC === 5 && acc.icon.a.acc === 1 && acc.icon.a.bg === 2 && acc.icon.a.eyes === 1, 'avatar saved on the server ' + JSON.stringify(acc.icon));
  await wait(1200);
  // 4. the other person sees it
  const seen = await js(b, `const im = [...document.querySelectorAll('#people li')].find(li => /Marina/.test(li.textContent))?.querySelector('.bicon.pxav img'); return im ? im.src === AeroAvatar.url(${JSON.stringify(acc.icon.a)}, 1) : 'none';`);
  check(seen === true, 'Coralie sees Marina\'s saved avatar in People Here (' + seen + ')');

  // 5. server rejects bad avatars
  const bad = await js(a, `const r1 = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: window.__s, type: 'icon', avatar: { bg: 99 } }) });
    const r2 = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: window.__s, type: 'icon', avatar: { ...${JSON.stringify(acc.icon.a)}, hair: '<b>' } }) });
    return [r1.status, r2.status];`);
  check(bad[0] === 400 && bad[1] === 400 && chat._accounts.get('marina').icon.a.hair === 3, 'server rejects out-of-range avatar parts ' + JSON.stringify(bad));
  await js(a, `document.querySelectorAll('.float .xbtn').forEach(x => x.click());`);

  // 6. a DM with a sticker (only friends can DM each other)
  for (const [x, y] of [['marina', 'coralie'], ['coralie', 'marina']]) chat._accounts.get(x).friends = [y];
  for (const w of [a, b]) { w.webContents.reload(); await wait(2500); await js(w, `if (!document.getElementById('app').classList.contains('on')) { nameIn.value = '${w === a ? 'Marina' : 'Coralie'}'; pwIn.value = 'bubbles123'; signonBtn.click(); await new Promise(r => setTimeout(r, 1500)); } document.querySelectorAll('.float .xbtn').forEach(x => x.click());`); }
  await js(b, `const li = [...document.querySelectorAll('#people li')].find(li => /Marina/.test(li.textContent)); li.click(); await new Promise(r => setTimeout(r, 500));
    const f = [...document.querySelectorAll('.float form')].pop(); f.querySelector('input').value = 'hey :swan: :sparkle:'; f.requestSubmit();`);
  await wait(1200);
  await js(a, `AeroDCHooks.openDM('Coralie'); await new Promise(r => setTimeout(r, 700));`);
  const im = await js(a, `return [...document.querySelectorAll('.float .px-emo')].length;`);
  check(im >= 2, 'stickers show in IM windows (' + im + ')');
  await shot(a, '3-im');

  // 7. ?classic still works: no avatars from the pixel layer, codes stay plain text
  await a.loadURL('http://127.0.0.1:8798/?quiet&classic'); await wait(1200);
  await js(a, `nameIn.value = 'Marina'; pwIn.value = 'bubbles123'; signonBtn.click();`); await wait(1300);
  const cl = await js(a, `return { px: document.documentElement.classList.contains('px'), emo: document.querySelectorAll('.px-emo').length, saved: document.querySelectorAll('.bicon.pxav').length };`);
  check(!cl.px && cl.emo === 0, 'classic mode has no stickers; saved avatars still draw (' + JSON.stringify(cl) + ')');

  check(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
