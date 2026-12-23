// Stage 6: voice rooms (3 people, mesh) + screen sharing in voice rooms and 1-to-1 calls. Fake mic + fake screen.
// Run: node tests/run.js voiceroom   (shots vr-*.png in the aero-chat folder)
process.env.PORT = '8813';
process.env.AEROCHAT_ADMIN = 'coralie';
const { app, BrowserWindow, session, desktopCapturer } = require('electron');
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = process.env.SHOTS || ROOT, DATA = process.env.DATA || path.join(ROOT, 'uidata-voiceroom');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require(path.join(ROOT, 'server.js'));
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let pass = 0, failN = 0;
const check = (ok, what, extra = '') => { ok ? pass++ : failN++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (extra ? '  ' + extra : '')); };
const until = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch { /* retry */ } await wait(250); } return false; };
setTimeout(() => { console.log('CRASH: test took too long'); app.exit(1); }, 170000).unref();

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async (part, name) => {
    session.fromPartition(part).setDisplayMediaRequestHandler(async (_r, cb) => {
      const src = (await desktopCapturer.getSources({ types: ['screen'] }))[0];
      cb(src ? { video: src } : {});
    });
    const w = new BrowserWindow({ width: 1180, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${name}: ${e.message} (line ${e.lineNumber})`); });
    w.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`);
    w.shot = async n => { await wait(400); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL('http://127.0.0.1:8813/?quiet');
    await wait(500);
    await w.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await wait(1800);
    await w.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    return w;
  };
  const A = await mk('vra', 'Coralie'), B = await mk('vrb', 'Marlowe'), C = await mk('vrc', 'Tamsin');
  const room = w => w.js(`return JSON.stringify(window.aeroVoice.room)`).then(JSON.parse);
  const vbtn = (w, cls) => w.js(`const b = document.querySelector('.vr .${cls}'); if (!b) return 'none'; b.click(); return 'ok';`);
  const tok = n => [...chat._sessions.values()].find(x => x.acc.name === n).token;
  const post = (n, body) => fetch('http://127.0.0.1:8813/api', { method: 'POST', body: JSON.stringify({ s: tok(n), ...body }) }).then(r => r.status);

  // 0. Stage 7: the admin makes Tamsin a Mod -> coloured tag in everyone's people list and on her chat lines
  check(await post('Coralie', { type: 'admin', action: 'mod', name: 'Tamsin' }) === 200, 'admin makes Tamsin a Mod');
  check(await until(() => B.js(`return !!document.querySelector('#people li[data-name="tamsin"] .role-chip.rc-mod') && !!document.querySelector('#people li[data-name="coralie"] .role-chip.rc-admin')`)), 'people list shows MOD / ADMIN tags');
  await C.js(`msgIn.value = 'hello from a mod'; document.getElementById('sendBtn').click()`);
  check(await until(() => B.js(`return [...document.querySelectorAll('#log .who.role-mod')].some(w => /Tamsin/.test(w.textContent))`)), 'mod’s chat line has the mod colour + tag');
  await B.shot('vr-0-roles');
  // 1. join from the 🎧 titlebar button
  const lobby = await A.js(`return document.getElementById('roomTitle').textContent`);
  await A.js(`document.getElementById('voiceBtn').click()`);
  check(await until(async () => (await room(A))?.room === lobby), 'A joins the room’s voice', lobby);
  check(await until(() => B.js(`return document.getElementById('voiceN').textContent.trim() === '1'`)), 'B sees 1 in voice on the button');
  check(await until(() => B.js(`return !!document.querySelector('#rooms .voice-n')`)), 'room list shows 🎧 count');
  await B.js(`document.getElementById('voiceBtn').click()`);
  await C.js(`document.getElementById('voiceBtn').click()`);
  check(await until(async () => (await room(A))?.peers === 2 && (await room(B))?.peers === 2 && (await room(C))?.peers === 2), 'everyone links to everyone (2 peers each)');
  await wait(2500);
  const bytes = await Promise.all([A, B, C].map(w => w.js(`return window.aeroVoice.roomBytesIn()`)));
  check(bytes.every(b => b > 1500), 'sound flows to all three', bytes.join(' / '));
  check(await B.js(`return document.querySelectorAll('.vr .vr-list li').length`) === 3, 'voice window lists 3 people');
  check(await until(() => B.js(`return document.querySelectorAll('.vr .vr-list li.talk').length >= 1`), 6000), 'talking lights up (fake mic beeps)');
  await B.shot('vr-1-room');

  // 2. mute shows for others
  await vbtn(A, 'vr-mute');
  check(await until(() => B.js(`return /🔇/.test(document.querySelector('.vr .vr-list li[data-name="coralie"]').textContent)`)), 'A’s mute shows on B');

  // 3. screen share in the voice room
  await vbtn(A, 'vr-share');
  check(await until(async () => (await room(A))?.screen === true), 'A is sharing');
  check(await until(() => B.js(`return !!document.querySelector('.vr .vr-watch')`)), 'B gets a Watch button');
  await B.js(`document.querySelector('.vr .vr-watch').click()`);
  check(await until(() => B.js(`const v = document.querySelector('.vc-watch video'); return !!v && v.videoWidth > 0`), 12000), 'B sees A’s screen (video frames arrive)');
  await B.shot('vr-2-screen');
  await vbtn(A, 'vr-share');
  check(await until(() => B.js(`return !document.querySelector('.vc-watch')`)), 'stopping the share closes the viewer');

  // 4. moving to another text room keeps you in voice; leave works
  check(await post('Marlowe', { type: 'room', room: 'Elsewhere' }) < 300, 'B moves to another text room');
  await wait(600);
  check((await room(B))?.room === lobby, 'B is still in voice after moving');
  await vbtn(C, 'vr-leave');
  check(await until(async () => !(await room(C)) && (await room(A))?.peers === 1 && (await room(B))?.peers === 1), 'C leaves; the others drop C');

  // 5. server rules
  check(await post('Tamsin', { type: 'voice', kind: 'join', room: 'Elsewhere' }) === 404, 'can’t join voice of a room you’re not in');
  check(await post('Tamsin', { type: 'voice', kind: 'sig', to: 'Coralie', data: { x: 1 } }) === 409, 'signals need you in voice');
  check(await post('Tamsin', { type: 'voice', kind: 'state', muted: true }) === 409, 'state needs you in voice');
  check(await post('Coralie', { type: 'voice', kind: 'sig', to: 'Tamsin', data: { x: 1 } }) === 404, 'signals only go to people in the same voice room');
  check(await post('Coralie', { type: 'voice', kind: 'sig', to: 'Marlowe', data: { x: 'y'.repeat(30000) } }) === 400, 'oversized voice data refused');
  check(await post('Coralie', { type: 'voice', kind: 'boo' }) === 400, 'unknown voice step refused');

  for (const n of ['coralie', 'marlowe', 'pearl', 'dune']) { const x = chat._accounts.get(n); if (x) x.friends = [...chat._accounts.keys()].filter(k => k !== n); }
  // 6. a voice room makes you busy for 1-to-1 calls; then a call with screen share
  await vbtn(A, 'vr-leave');
  check(await until(async () => !(await room(A))), 'A leaves voice');
  await A.js(`window.aeroVoice.start('Tamsin')`);
  check(await until(() => C.js(`return window.aeroVoice.active && window.aeroVoice.active.state === 'in'`)), 'call rings');
  await C.js(`[...document.querySelectorAll('.vc .vc-r')].find(x => x.textContent.includes('Answer')).click()`);
  check(await until(async () => (await A.js(`return window.aeroVoice.active && window.aeroVoice.active.state`)) === 'live'), 'call is live');
  await A.js(`document.querySelector('.vc .vc-share').click()`);
  check(await until(() => C.js(`const v = document.querySelector('.vc-watch video'); return !!v && v.videoWidth > 0`), 12000), 'screen share works in a 1-to-1 call');
  await C.shot('vr-3-call-screen');
  await A.js(`window.aeroVoice.end()`);
  check(await until(() => C.js(`return !window.aeroVoice.active && !document.querySelector('.vc-watch')`)), 'hang up closes the viewer');

  // 7. signing off frees the voice seat
  await B.js(`document.getElementById('signOffBtn').click()`);
  check(await until(() => chat._sessions && ![...chat._sessions.values()].some(x => x.voice)), 'signing off leaves voice');

  console.log(`\n${pass} passed, ${failN} failed`);
  check(!errors.length, 'no console errors', errors.slice(0, 5).join(' | '));
  app.exit(failN ? 1 : 0);
});
