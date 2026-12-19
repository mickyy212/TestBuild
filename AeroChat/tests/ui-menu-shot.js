// Stage 5 check: the Enter gate (parallax world menu) and the music player.
// Runs the server on 8799 with throwaway data. Screenshots land in aero-chat/ as s5-*.png.
process.env.PORT = '8799';
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-menu');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const W = +process.env.W || 1280, H = +process.env.H || 800, PRE = process.env.PRE || 's5';
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true, partition: 'menu', backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message } })()`);
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  await w.loadURL('http://127.0.0.1:8799/');
  await wait(1500);
  const g = await js(`return { gate: !!document.querySelector('.ph-gate'), enter: !!document.querySelector('.ph-gate .genter'), layers: document.querySelectorAll('.ph-gate .gl').length, music: !!document.querySelector('.ph-music') };`);
  check(g.gate && g.enter && g.layers === 4 && g.music, 'gate with 4 parallax layers + music pill ' + JSON.stringify(g));
  await js(`document.querySelector('.ph-gate').dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 150 }));`);
  await shot('1-gate');
  await js(`document.querySelector('.ph-gate .genter').click();`);
  await wait(9000);
  const m = await js(`return { gone: !document.querySelector('.ph-gate'), st: window.AeroMusic.state(), frame: !!document.querySelector('.ph-music iframe'), label: document.querySelector('.ph-music .mlbl').textContent };`);
  check(m.gone, 'gate closes after Enter');
  check(m.frame || !!m.st.failed, 'YouTube player made (or a clear message) ' + JSON.stringify(m));
  await js(`document.querySelector('.ph-music').classList.add('open');`);
  await shot('2-signon-music');
  // settings are kept: pause, reload, check
  await js(`window.AeroMusic.pause();`);
  const saved = await js(`return JSON.parse(localStorage.aeroMusic).on;`);
  check(saved === false, 'music setting saved (paused)');
  await w.loadURL('http://127.0.0.1:8799/?quiet');
  await wait(800);
  const q = await js(`return { gate: !!document.querySelector('.ph-gate'), music: !!document.querySelector('.ph-music') };`);
  check(!q.gate && !q.music, '?quiet skips gate and music (tests)');
  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'PAGE ERRORS: none');
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  app.exit(fails ? 1 : 0);
});
