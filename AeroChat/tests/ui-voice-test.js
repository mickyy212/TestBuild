// Voice calls between two people, driven offscreen with a fake microphone.
// Usage: AEROCHAT_TEST_SIGNUP=1 SHOTS=<dir> DATA=<dir> desktop/node_modules/electron/dist/electron.exe tests/ui-voice-test.js
process.env.PORT = '8799';
const { app, BrowserWindow, session } = require('electron');
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = process.env.DATA || path.join(__dirname, 'testdata-uivoice');
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let pass = 0, failN = 0;
const check = (ok, what, extra = '') => { ok ? pass++ : failN++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (extra ? '  ' + extra : '')); };
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async (part, name) => {
    const w = new BrowserWindow({ width: 1180, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${name}: ${e.message} (line ${e.lineNumber})`); });
    w.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`);
    w.shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL('http://127.0.0.1:8799/?quiet');
    await wait(500);
    await w.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await wait(1800);
    await w.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    return w;
  };
  const A = await mk('va', 'Coralie'), B = await mk('vb', 'Marlowe');
  const st = w => w.js(`return JSON.stringify(window.aeroVoice.active)`).then(JSON.parse);
  const click = (w, t) => w.js(`const b = [...document.querySelectorAll('.vc .btn')].find(x => x.textContent.includes(${JSON.stringify(t)})); if (!b) return 'none'; b.click(); return 'ok';`);

  // 1. call, answer, talk, mute, hang up
  await A.js(`window.aeroVoice.start('Marlowe')`);
  await wait(1200);
  check((await st(A))?.state === 'out', 'caller sees Calling…');
  check((await st(B))?.state === 'in', 'callee is ringing');
  check(await B.js(`return !!document.querySelector('.im-tools .vc-call')`), 'IM window has a call button');
  await A.shot('v1-calling'); await B.shot('v2-ringing');
  check(await click(B, 'Answer') === 'ok', 'answer button');
  let ok = false;
  for (let i = 0; i < 30 && !ok; i++) { await wait(300); ok = (await st(A))?.state === 'live' && (await st(B))?.state === 'live'; }
  check(ok, 'both sides connected (live)');
  await wait(1500);
  const bA = await A.js(`return window.aeroVoice.bytesIn()`), bB = await B.js(`return window.aeroVoice.bytesIn()`);
  check(bA > 1000 && bB > 1000, 'audio flows both ways', `${bA} / ${bB} bytes`);
  const bars = await B.js(`return [...document.querySelectorAll('.vc-bars i')].map(i => i.style.height).join(',')`);
  console.log('     meter:', bars);
  await click(A, 'Mute');
  check((await st(A))?.muted === true, 'mute works');
  await A.shot('v3-live-muted'); await B.shot('v4-live');
  await click(A, 'Hang Up');
  await wait(800);
  check(!(await st(A)) && !(await st(B)), 'hang up ends both sides');
  check(/Call ended/.test(await B.js(`return [...document.querySelectorAll('.imlog .note')].map(n => n.textContent).join('|')`)), 'IM log shows Call ended');
  await B.shot('v5-ended');

  // 2. decline
  await B.js(`window.aeroVoice.start('Coralie')`);
  await wait(1000);
  check((await st(A))?.state === 'in', 'second call rings');
  await click(A, 'Decline');
  await wait(700);
  check(!(await st(A)) && !(await st(B)), 'decline ends both sides');

  // 3. caller cancels before answer -> callee sees missed call
  await A.js(`window.aeroVoice.start('Marlowe')`);
  await wait(1000);
  await click(A, 'Cancel');
  await wait(700);
  check(!(await st(B)), 'cancel stops the ringing');
  check(/Missed call/.test(await B.js(`return [...document.querySelectorAll('.imlog .note')].map(n => n.textContent).join('|')`)), 'callee log shows missed call');

  // 4. both call at once -> one call, connected
  await Promise.all([A.js(`window.aeroVoice.start('Marlowe')`), B.js(`window.aeroVoice.start('Coralie')`)]);
  ok = false;
  for (let i = 0; i < 30 && !ok; i++) { await wait(300); ok = (await st(A))?.state === 'live' && (await st(B))?.state === 'live'; }
  check(ok, 'calling each other at once still connects');
  await A.js(`window.aeroVoice.end()`); await wait(700);
  check(!(await st(A)) && !(await st(B)), 'ended');

  // 5. server rules
  const tok = [...chat._sessions.values()].find(x => x.acc.name === 'Coralie').token;
  const post = body => fetch('http://127.0.0.1:8799/api', { method: 'POST', body: JSON.stringify({ s: tok, type: 'call', ...body }) }).then(r => r.status);
  check(await post({ to: 'Nobody', kind: 'ring', id: 'x' }) === 404, 'call to someone offline is refused');
  check(await post({ to: 'Marlowe', kind: 'evil', id: 'x' }) === 400, 'unknown call step is refused');
  check(await post({ to: 'Marlowe', kind: 'offer', id: 'x', data: { sdp: 'x'.repeat(30000) } }) === 400, 'oversized call data is refused');
  check(await post({ to: 'Coralie', kind: 'ring', id: 'x' }) === 404, 'cannot call yourself');
  await B.js(`return 1`);
  let codes = [];
  for (let i = 0; i < 7; i++) { codes.push(await post({ to: 'Marlowe', kind: 'ring', id: 'r' + i })); await post({ to: 'Marlowe', kind: 'hangup', id: 'r' + i }); }
  check(codes.includes(429), 'too many rings get slowed down', codes.join(','));

  console.log(`\n${pass} passed, ${failN} failed`);
  if (errors.length) console.log('console errors:\n' + errors.join('\n'));
  app.exit(failN ? 1 : 0);
});
