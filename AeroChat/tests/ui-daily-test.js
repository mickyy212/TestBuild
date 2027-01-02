// Stage 45, "daily chat", on the screen: messages that didn't send, the new-messages line, older messages, video and voice messages, read receipts,
// a group call with cameras, deafen, volume and push to talk, own emoji, the simple view, and the same at phone size. Shots: daily-*.png
process.env.PORT = '8898'; process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow, session, desktopCapturer } = require('electron');
for (const s of ['use-fake-device-for-media-stream', 'use-fake-ui-for-media-stream']) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), OUT = process.env.SHOTS || ROOT, DATA = path.join(__dirname, 'testdata-uidaily');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
fs.writeFileSync(path.join(DATA, 'rooms.json'), JSON.stringify([{ name: 'Lobby', messages: Array.from({ length: 320 }, (_, i) => ({ id: 'l' + i, from: 'Ann', text: 'old number ' + i, ts: Date.now() - 9e6 + i * 1000 })) }]));
const chat = require(path.join(ROOT, 'server.js')), wait = ms => new Promise(r => setTimeout(r, ms)), errors = []; let bad = 0;
const check = (ok, what, x = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok ? '' : '  ' + JSON.stringify(x))); };
const until = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch { /* again */ } await wait(200); } return false; };
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
setTimeout(() => { console.log('CRASH: test took too long'); app.exit(1); }, 200000).unref();
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async (name, phone) => {
    const part = 'daily' + name; session.fromPartition(part).setDisplayMediaRequestHandler(async (_r, cb) => { const src = (await desktopCapturer.getSources({ types: ['screen'] }))[0]; cb(src ? { video: src } : {}); });
    const w = new BrowserWindow({ width: phone ? 390 : 1180, height: phone ? 844 : 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    if (phone) w.webContents.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    w.webContents.on('console-message', e => { if (e.level === 'error' && !/ERR_FAILED|Failed to load resource/.test(e.message)) errors.push(`${name}: ${e.message} (line ${e.lineNumber})`); });
    w.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { bad++; console.log(r); } return r; });
    w.shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `daily-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL('http://127.0.0.1:8898/?quiet'); await wait(500);
    await w.js(`modeBtn.click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`); await wait(1800);
    await w.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`); return w;
  };
  const A = await mk('Ann'), B = await mk('Bob'), C = await mk('Cat', true);
  for (const [w, n] of [[A, 'Bob'], [A, 'Cat'], [B, 'Cat']]) { await w.js(`await aeroApi('friend', { action: 'request', name: '${n}' }); return 1;`); }
  for (const [w, n] of [[B, 'Ann'], [C, 'Ann'], [C, 'Bob']]) { await w.js(`await aeroApi('friend', { action: 'accept', name: '${n}' }); return 1;`); }
  await wait(400); await C.js(`localStorage.setItem('phoneInstallSeen', '1'); const x = document.querySelector('#phoneInstall button'); if (x) x.click(); return 1;`);
  const say = (w, t) => w.js(`msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`), log = (w, re) => until(() => w.js(`return ${re}.test(log.textContent)`));

  // not sent
  await A.js(`window._f = window.fetch; window.fetch = () => Promise.reject(new TypeError('offline')); msgIn.value = 'hold on to me'; sendBtn.click(); return 1;`);
  check(await until(() => A.js(`const n = log.querySelector('.line.unsent'); return !!n && /hold on to me/.test(n.textContent) && /Not sent/.test(n.textContent) && !!n.querySelector('.btn.green')`)), 'a message that didn’t send stays in the chat');
  await A.shot('1-unsent');
  await A.js(`window.fetch = window._f; log.querySelector('.line.unsent .btn.green').click(); return 1;`);
  check(await until(() => A.js(`return !log.querySelector('.line.unsent') && /hold on to me/.test(log.textContent)`)) && await log(B, '/hold on to me/'), 'Try again sends it, once');
  check(await B.js(`return [...log.querySelectorAll('.msg-body')].filter(n => n.textContent === 'hold on to me').length`) === 1, 'no double');

  // older messages, and the new-messages line
  check(await A.js(`return !!log.querySelector('.room-more') && !/old number 5\\b/.test(log.textContent)`), 'a button for older messages');
  for (let i = 0; i < 4; i++) { await A.js(`const b = log.querySelector('.room-more'); if (b) b.click(); return 1;`); await wait(500); }
  check(await A.js(`const L = [...log.querySelectorAll('.msg-body')].map(n => n.textContent).filter(t => /^old number/.test(t)); return L.length === 320 && L[0] === 'old number 0' && L[319] === 'old number 319' && !log.querySelector('.room-more')`), 'older messages load to the first one, in order');
  await B.js(`document.querySelector('#rooms li[data-room="Gaming"]').click(); return 1;`); await wait(500); await say(A, 'while you were out'); await wait(400);
  await B.js(`document.querySelector('#rooms li[data-room="Lobby"]').click(); return 1;`);
  check(await until(() => B.js(`const l = log.querySelector('.new-line'); return !!l && /while you were out/.test(l.nextElementSibling.textContent)`)), 'the line stands above what is new'); await B.shot('2-newline');

  // a video made on the spot, in the room; a voice message in a DM
  await A.js(`const c = document.createElement('canvas'); c.width = 160; c.height = 120; const x = c.getContext('2d'); let n = 0; const t = setInterval(() => { x.fillStyle = 'hsl(' + (n++ * 20) + ' 80% 50%)'; x.fillRect(0, 0, 160, 120); }, 40);
    const r = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), p = []; r.ondataavailable = e => p.push(e.data); r.start(); await new Promise(k => setTimeout(k, 1200)); await new Promise(k => { r.onstop = k; r.stop(); }); clearInterval(t);
    const d = new DataTransfer(); d.items.add(new File(p, 'party.webm', { type: 'video/webm' })); log.closest('.win').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); return 1;`);
  check(await until(() => B.js(`const v = log.querySelector('video.chat-vid'); return !!v && v.videoWidth === 160`)), 'a video shows in the room, ready to play');
  check(await B.js(`const v = log.querySelector('video.chat-vid'); v.muted = true; await v.play(); await new Promise(k => setTimeout(k, 500)); return v.currentTime > 0`), 'and plays'); await B.shot('3-video');
  check(await A.js(`return log.scrollHeight - log.scrollTop - log.clientHeight < 60`), 'the chat stays at its newest line under a video');
  await B.js(`window.aeroOpenDM('Ann'); return 1;`); await A.js(`window.aeroOpenDM('Bob'); return 1;`); await wait(600); await A.js(`document.querySelector('.float.dm .rec-btn').click(); return 1;`); check(await until(() => A.js(`return !!document.querySelector('.float.dm .rec-row')`)), 'recording'); await wait(1700); await A.shot('4-recording');
  await A.js(`document.querySelector('.float.dm .rec-yes').click(); return 1;`); check(await until(() => B.js(`return !!document.querySelector('.float.dm .snd.voice')`)), 'the voice message arrives');
  await B.js(`document.querySelector('.float.dm .snd-play').click(); return 1;`); check(await until(() => B.js(`return parseFloat(document.querySelector('.float.dm .snd-bar i').style.width) > 0`)), 'and plays'); await B.shot('5-voice');
  check(await until(() => A.js(`const n = document.querySelector('.float.dm .dm-seen'); return !!n && /Seen/.test(n.textContent)`)), 'the sender sees that it was read'); await A.shot('6-seen');

  // own emoji
  await A.js(`const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#e33'; x.fillRect(4, 4, 24, 24); const b = await new Promise(k => c.toBlob(k, 'image/png')); const r = await fetch('/emoji?s=' + aeroSess() + '&name=redbox', { method: 'POST', body: b }); return r.status;`);
  await say(A, 'look :redbox: at 12:30:45'); check(await until(() => B.js(`const i = log.querySelector('img.own-emo'); return !!i && i.naturalWidth === 32 && /12:30:45/.test(log.textContent)`)), 'our own emoji shows in a message, a time stays a time');

  // a group call: computer, computer, phone
  const gid = await A.js(`const r = await aeroApi('group', { act: 'create', names: ['Bob', 'Cat'], name: 'Trio' }); return r.body.id;`); await wait(500);
  await A.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); window.aeroOpenDM('${gid}'); return 1;`); await wait(500); await A.shot('7-group'); await A.js(`document.querySelector('.float.dm .grp-call').click(); return 1;`);
  check(await until(() => B.js(`return !!document.querySelector('.gcall .gcall-join')`)) && await until(() => C.js(`return !!document.querySelector('.gcall .gcall-join')`)), 'a group call rings for everybody'); await C.shot('8-phone-ring');
  for (const w of [B, C]) await w.js(`document.querySelector('.gcall .gcall-join').click(); return 1;`); const room = w => w.js(`return JSON.stringify(aeroVoice.room)`).then(JSON.parse);
  check(await until(async () => (await room(A))?.peers === 2 && (await room(B))?.peers === 2 && (await room(C))?.peers === 2), 'all three are linked', [await room(A), await room(B), await room(C)]);
  check(await until(async () => (await Promise.all([A, B, C].map(w => w.js(`return aeroVoice.roomBytesIn()`)))).every(n => n > 1500)), 'sound flows');
  for (const w of [A, C]) check(await w.js(`const b = document.querySelector('.float.dm .grp-call'), r = b.getBoundingClientRect(); return r.width > 20 && (b.dataset.hmLabel || b.textContent).length > 1 && [...document.querySelectorAll('.float.dm .im-tools button')].every(x => x.getBoundingClientRect().right <= innerWidth + 1);`), 'the group’s call button can be read during a call');
  await A.js(`document.querySelector('.vr .vr-cam').click(); return 1;`); check(await until(() => B.js(`const v = document.querySelector('.vr-cams [data-name="ann"] video'); return !!v && v.videoWidth > 0 && await aeroVoice.roomFramesIn() > 3`), 15000), 'the camera shows at the others');
  await B.js(`document.querySelector('.vr .vr-cam').click(); return 1;`); check(await until(() => C.js(`return [...document.querySelectorAll('.vr-cams video')].filter(v => v.videoWidth > 0).length === 2`), 15000), 'two cameras, also on the phone'); await A.shot('9-cams'); await C.shot('10-phone-cams');
  await A.js(`document.querySelector('.vr .vr-share').click(); return 1;`); check(await until(() => B.js(`const b = document.querySelector('.vr .vr-watch'); if (b) b.click(); const v = document.querySelector('.vc-watch video'); return !!v && v.videoWidth > 0`), 15000), 'a shared screen next to the cameras'); await B.shot('11-screen');
  await B.js(`const r = document.querySelector('.vr li[data-name="ann"] .vr-vol'); r.value = 40; r.oninput(); return 1;`); check(await B.js(`return [...document.querySelectorAll('audio.vc-audio')].some(a => Math.abs(a.volume - .4) < .01) && JSON.parse(localStorage.aeroVols).ann === .4`), 'quieter, for me only');
  await B.js(`const r = document.querySelector('.vr li[data-name="ann"] .vr-vol'); r.value = 160; r.oninput(); return 1;`); check(await until(() => B.js(`return JSON.parse(localStorage.aeroVols).ann === 1.6 && [...document.querySelectorAll('audio.vc-audio')].length >= 3`)), 'louder than normal');
  await B.js(`document.querySelector('.vr .vr-deaf').click(); return 1;`); check(await until(() => B.js(`return [...document.querySelectorAll('audio.vc-audio')].every(a => a.muted) && aeroVoice.room.deaf && !aeroVoice.room.open`)) && await until(() => A.js(`return !!document.querySelector('.vr li[data-name="bob"] .tag[title^="Hears nobody"]')`)), 'deafen: hears nobody, is heard by nobody, the others see it');
  await B.js(`document.querySelector('.vr .vr-deaf').click(); return 1;`); check((await room(B)).open, 'and back');
  await B.js(`const c = document.querySelector('.vr-ptt input'); c.checked = true; c.onchange({ target: c }); return 1;`); check(!(await room(B)).open, 'push to talk: closed until the key is held');
  await B.js(`dispatchEvent(new KeyboardEvent('keydown', { code: 'ControlRight', bubbles: true })); return 1;`); check((await room(B)).open, 'held: open'); await B.js(`dispatchEvent(new KeyboardEvent('keyup', { code: 'ControlRight', bubbles: true })); return 1;`); check(!(await room(B)).open, 'let go: closed'); await B.shot('12-ptt');
  for (const w of [A, B, C]) await w.js(`document.querySelector('.vr .vr-leave').click(); return 1;`); check(await until(async () => !(await room(A)) && !(await A.js(`return document.querySelector('.grp-call.live')`))), 'everybody leaves, the button goes quiet');

  // private room menu, preferences, simple view
  await A.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); lockBtn.click(); newRoomIn.value = 'Plans'; newRoom.onsubmit(new Event('submit')); return 1;`); await wait(600); await A.js(`document.querySelector('#rooms li[data-room="Plans"]').oncontextmenu(new MouseEvent('contextmenu', { clientX: 120, clientY: 160 })); return 1;`);
  check(await A.js(`const t = document.body.textContent; return /Who can open this room/.test(t) && /Delete my room/.test(t)`), 'a private room’s menu'); await A.shot('13-roommenu'); await A.js(`document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 1;`);
  await A.js(`prefsBtn.click(); document.querySelector('[data-t="general"]').click(); const c = document.getElementById('simpleIn'); c.click(); return 1;`); check(await A.js(`const gone = s => { const n = document.querySelector(s); return !n || getComputedStyle(n).display === 'none'; }; return document.documentElement.classList.contains('simple') && gone('.pet-pod') && gone('#fmtBar select') && gone('#petStrip') && [log, rooms, people, buddies].every(n => getComputedStyle(n).backgroundImage === 'none') && !gone('#fmtBar .rec-btn')`), 'the simple view'); await A.shot('14-prefs'); await A.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); document.querySelector('#rooms li[data-room="Lobby"]').click(); return 1;`); await wait(500); await A.shot('15-simple');
  await C.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click()); return 1;`); await C.shot('16-phone-room'); await C.js(`window.aeroOpenDM('${gid}'); return 1;`); await C.shot('17-phone-group');
  check(await C.js(`const f = document.querySelector('.float.dm form').getBoundingClientRect(), i = document.querySelector('.float.dm form input[type="text"]').getBoundingClientRect(), s = [...document.querySelectorAll('.float.dm form .btn')].pop().getBoundingClientRect(); return f.right <= innerWidth + 1 && s.right <= innerWidth + 1 && i.width >= 110;`), 'phone: the message box still has room'); check(await C.js(`return [...document.querySelectorAll('.float.dm .im-tools button')].every(b => b.getBoundingClientRect().right <= innerWidth + 1);`), 'phone: the group’s buttons fit');
  check(!errors.length, 'no console errors', errors.slice(0, 6));
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); app.exit(bad ? 1 : 0);
});
