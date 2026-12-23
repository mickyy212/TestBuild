// Voice calls in DMs, on a phone and a PC, with a fake microphone. Port 8877.
// Usage: AEROCHAT_TEST_SIGNUP=1 SHOTS=<dir> DATA=<dir> desktop/node_modules/electron/dist/electron.exe tests/ui-voice-test.js
process.env.PORT = '8877';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow, session } = require('electron');
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = process.env.DATA || path.join(__dirname, 'testdata-uidmcall');
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let pass = 0, failN = 0;
const check = (ok, what, extra = '') => { ok ? pass++ : failN++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (extra ? '  ' + extra : '')); };
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const mk = async (part, name, phone) => {
    const w = new BrowserWindow({ width: phone ? 390 : 1180, height: phone ? 844 : 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    if (phone) w.webContents.setUserAgent(IPHONE);
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${name}: ${e.message} (line ${e.lineNumber})`); });
    w.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`);
    w.shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL('http://127.0.0.1:8877/?quiet');
    await wait(500);
    await w.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await wait(1800);
    await w.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    return w;
  };
  const A = await mk('va', 'Coralie'), B = await mk('vb', 'Marlowe', true);
  const st = w => w.js(`return JSON.stringify(window.aeroVoice.active)`).then(JSON.parse);
  const click = (w, t) => w.js(`const b = [...document.querySelectorAll('.vc .btn')].find(x => x.textContent.includes(${JSON.stringify(t)})); if (!b) return 'none'; b.click(); return 'ok';`);


  const K = chat._accounts; K.get('coralie').friends = ['marlowe']; K.get('marlowe').friends = ['coralie'];
  for (const w of [A, B]) { await w.js(`location.reload();`).catch(() => {}); await wait(2500); if (!await w.js(`return document.getElementById('app').classList.contains('on')`)) await w.js(`nameIn.value = ${w === A ? "'Coralie'" : "'Marlowe'"}; pwIn.value = 'bubbles12'; signonBtn.click();`); await wait(1800); await w.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); document.querySelector('#phoneInstall button[title="Not now"]')?.click();`); }
  const until = async f => { for (let i = 0; i < 40; i++) { if (await f()) return true; await wait(250); } return false; };
  const live = () => until(async () => (await st(A))?.state === 'live' && (await st(B))?.state === 'live');
  const seen = sel => `(() => { const n = document.querySelector('${sel}'); if (!n) return false; const r = n.getBoundingClientRect(); const e = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (n.contains(e) || e.contains(n)); })()`;
  const lines = w => w.js(`return [...document.querySelectorAll('.dm-call')].map(n => n.textContent).join('|')`);

  // the button in the DM, on the PC; the phone rings full screen
  await A.js(`AeroDCHooks.openDM('Marlowe');`); await wait(700);
  check(await A.js(`return !!document.querySelector('.win.dm .im-tools .vc-call')`), 'a DM with a friend has a call button');
  await A.js(`document.querySelector('.win.dm .vc-call').click();`); check(await until(async () => (await st(B))?.state === 'in'), 'it rings on the phone'); await wait(400);
  check(await B.js(`const r = document.querySelector('.win.vc.full').getBoundingClientRect(); return r.top === 0 && r.height >= 840 && ${seen('.vc .btn.green')} && ${seen('.vc .btn.red')};`), 'phone: the call fills the screen, Answer and Decline can be tapped'); await B.shot('dmcall-ring');
  check(/Ringing/.test(await A.js(`return document.querySelector('.vc-state').textContent`)), 'the caller sees Ringing');
  await click(B, 'Answer'); check(await live(), 'answered: connected'); await wait(1200); await B.shot('dmcall-live');
  check(await B.js(`return window.aeroVoice.bytesIn()`) > 1000 && await A.js(`return window.aeroVoice.bytesIn()`) > 1000, 'sound goes both ways'); check(await B.js(`const a = document.querySelector('audio.vc-audio'); return !!a && !a.paused;`), 'the voice plays');

  check(await B.js(`return ['.vc-name', '.vc-state'].every(q => { const n = document.querySelector('.win.vc ' + q), r = n.getBoundingClientRect(); return r.width > 20 && getComputedStyle(n).color === 'rgb(255, 255, 255)' && getComputedStyle(n.closest('.vc-body')).backgroundColor === 'rgba(0, 0, 0, 0)'; });`), 'phone: name and timer can be read');
  // small, while chatting
  await B.js(`document.querySelector('.vc-mini').click();`); await wait(700);
  const bar = () => B.js(`const p = document.querySelector('.win.vc').getBoundingClientRect(), d = document.querySelector('.win.dm').getBoundingClientRect(), i = document.querySelector('.win.dm form input[type=text]').getBoundingClientRect(); return { h: p.height, under: d.top >= p.bottom - 1, bottom: d.bottom, box: i.bottom <= innerHeight && ${seen('.win.dm form input[type=text]')}, x: ${seen('.win.dm .xbtn')}, end: ${seen('.vc .btn.red')} };`);
  let q = await bar(); check(q.h < 80 && q.under && q.bottom <= 845 && q.box && q.x && q.end, 'phone: made small it is a bar, the chat and its box are free ' + JSON.stringify(q)); await B.shot('dmcall-bar');
  await B.js(`document.querySelector('.win.dm').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));`); q = await bar(); check(q.end, 'tapping the chat doesn’t hide the call any more');
  await B.js(`Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => 480 }); visualViewport.dispatchEvent(new Event('resize'));`); await wait(400); q = await bar(); check(q.under && q.bottom <= 481 && q.box && q.end, 'phone: also with the keyboard up ' + JSON.stringify(q)); await B.shot('dmcall-keyboard');
  await B.js(`delete window.visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); document.querySelector('.win.dm .xbtn').click();`); await wait(300);
  check(await B.js(`const p = document.querySelector('.win.vc').getBoundingClientRect(), c = document.querySelector('#app > .col:nth-child(2)').getBoundingClientRect(), t = phoneTabs.getBoundingClientRect(); return c.top >= p.bottom && c.bottom <= t.top + 1;`), 'phone: the rooms fit under the bar too');
  await B.js(`document.querySelector('.vc .vc-body').click();`); await wait(300); check(await B.js(`return !!document.querySelector('.win.vc.full') && !document.documentElement.classList.contains('incall');`), 'a tap on the bar opens the call again');
  await click(B, 'Hang Up'); check(await until(async () => !(await st(A)) && !(await st(B))), 'hang up ends both sides'); await wait(500);
  check(await B.js(`return !document.documentElement.classList.contains('incall') && !document.querySelector('audio.vc-audio');`), 'nothing of the call is left on the phone'); check(/Voice call · \d+ (sec|min)/.test(await lines(A)), 'the call is in the DM: ' + await lines(A));

  // missed and declined, and calling back from the DM
  await A.js(`window.aeroVoice.start('Marlowe')`); await until(async () => (await st(B))?.state === 'in'); await click(A, 'Cancel'); await wait(900);
  check(/Missed voice call/.test(await lines(B)) && /no answer/.test(await lines(A)), 'missed: both DMs say so'); await B.shot('dmcall-missed');
  await B.js(`[...document.querySelectorAll('.dm-call.missed .btn')].at(-1).click();`); check(await until(async () => (await st(A))?.state === 'in'), 'Call back rings the other one'); await click(A, 'Decline'); await wait(700); check(!(await st(B)) && /declined/.test(await lines(A)), 'declined is in the DM');

  // both at once: one call, one line
  const n0 = chat._dms.get('coralie|marlowe').length; await Promise.all([A.js(`window.aeroVoice.start('Marlowe')`), B.js(`window.aeroVoice.start('Coralie')`)]); check(await live(), 'calling each other at once connects'); await A.js(`window.aeroVoice.end()`); await wait(900); check(chat._dms.get('coralie|marlowe').length === n0 + 1, 'and is one line in the DM');

  // the app is closed: it rings when it is opened in time
  await B.loadURL('about:blank'); await wait(900); await A.js(`window.aeroVoice.start('Marlowe')`); await wait(900); check((await st(A))?.state === 'out' && /Calling/.test(await A.js(`return document.querySelector('.vc-state').textContent`)), 'a friend who isn’t on can be called');
  await B.loadURL('http://127.0.0.1:8877/?quiet'); await wait(1200); if (!await B.js(`return document.getElementById('app').classList.contains('on')`)) await B.js(`nameIn.value = 'Marlowe'; pwIn.value = 'bubbles12'; signonBtn.click();`);
  check(await until(async () => (await st(B))?.state === 'in'), 'opening the app shows the call'); await click(B, 'Answer'); check(await live(), 'and it connects'); await A.js(`window.aeroVoice.end()`); await wait(600);
  await B.loadURL('about:blank'); await wait(900); const n1 = chat._dms.get('coralie|marlowe').length; await A.js(`window.aeroVoice.start('Marlowe')`); await wait(700); await click(A, 'Cancel'); await wait(500); check(chat._dms.get('coralie|marlowe').length === n1 + 1 && chat._dms.get('coralie|marlowe').at(-1).call.missed && K.get('marlowe').dmUnread.coralie > 0, 'never opened: a missed call waits, unread');
  K.get('coralie').friends = []; K.get('marlowe').friends = []; const tok = [...chat._sessions.values()].find(x => x.acc.name === 'Coralie' && x.res).token; check(await fetch('http://127.0.0.1:8877/api', { method: 'POST', body: JSON.stringify({ s: tok, type: 'call', to: 'Marlowe', kind: 'ring', id: 'zz' }) }).then(r => r.status) === 404, 'somebody who isn’t a friend still can’t be called while away');

  console.log(`\n${pass} passed, ${failN} failed`); if (errors.length) console.log('console errors:\n' + errors.join('\n'));
  app.exit(failN ? 1 : 0);
});
