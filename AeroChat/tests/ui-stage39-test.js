// Stage 39 on screen: page without inline script, Star Colonies loads on demand, unread rooms, events, account, reset code, admin cards; on a phone: check-in and voice panel. Port 8869. Shots s39-*.png
process.env.PORT = '8869'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'nova';
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-ui39'); fs.rmSync(DATA, { recursive: true, force: true });
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
const chat = require('../server.js'), B = 'http://127.0.0.1:8869', errors = [];
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; }, wait = ms => new Promise(r => setTimeout(r, ms));
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
const post = async (p, b) => { const r = await fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return r.status === 204 ? {} : r.json(); };
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log() {} });
  const open = async (part, size, ua) => {
    const ses = session.fromPartition(part); ses.setPermissionRequestHandler((_w, _p, cb) => cb(true));
    const w = new BrowserWindow({ ...size, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    if (ua) w.webContents.setUserAgent(ua);
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (${e.sourceId}:${e.lineNumber})`); });
    const js = c => w.webContents.executeJavaScript(`(async () => { try { ${c} } catch (e) { return 'STEPERR: ' + e.message; } })()`, true).then(r => { if (String(r).startsWith('STEPERR')) console.log(r); return r; });
    const until = async (c, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(`return !!(${c});`) === true) return true; await wait(100); } return false; };
    const shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `s39-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL(B + '/?quiet'); await until(`document.getElementById('signonBtn')`);
    return { w, js, until, shot };
  };
  const signUp = (p, n) => p.js(`modeBtn.click(); nameIn.value='${n}'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`).then(() => p.until(`app.classList.contains('on') && document.querySelector('#rooms li')`));
  const closeAll = p => p.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const d = await open('p39a', { width: 1200, height: 800 });
  check(await signUp(d, 'Nova'), 'signs on'); await wait(1200); await closeAll(d);
  check(await d.js(`return !window.AeroCiv && !document.querySelector('script[src="/civ-ui.js"]');`), 'Star Colonies isn’t loaded yet');
  // unread
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session; http.get(`${B}/events?s=${bolt}`, r => r.resume()); await wait(300);
  await post('/api', { s: bolt, type: 'room', room: 'Gaming' }); await post('/api', { s: bolt, type: 'say', text: 'anyone?' }); await post('/api', { s: bolt, type: 'say', text: 'hello' });
  check(await d.until(`document.querySelector('#rooms li[data-room="Gaming"] .unread-n')?.textContent === '2'`), 'room list shows 2 unread');
  check(await d.js(`return getComputedStyle(document.querySelector('.unread-n')).backgroundColor === 'rgb(27, 143, 214)';`), 'the unread badge stands out from the head count');
  // admin: event + reset code
  await d.js(`adminBtn.click();`); check(await d.until(`document.getElementById('nightAdd')`), 'admin window has event nights'); await d.shot('admin');
  await d.js(`nightTitle.value='Movie night'; nightRoom.value='Gaming'; nightAdd.click();`);
  check(await d.until(`/Movie night/.test(nightBar.innerText) && nightBar.offsetHeight > 0`), 'the event shows above the chat');
  await d.js(`[...document.querySelectorAll('.admin button')].find(b => b.textContent === 'Reset code').click();`);
  await d.until(`[...document.querySelectorAll('.float input')].some(i => /^AERO-/.test(i.value))`);
  const code = await d.js(`return [...document.querySelectorAll('.float input')].find(i => /^AERO-/.test(i.value)).value;`); check(/^AERO-\w{4}-\w{4}$/.test(code), 'reset code shown to the admin');
  await closeAll(d); await d.shot('chat');
  // account
  await d.js(`prefsBtn.click();`); await d.js(`document.querySelector('[data-t=account]').click();`); await d.shot('account');
  await d.js(`pwOld.value='bubbles1'; pwNew.value='bubbles2'; pwNew2.value='bubbles2'; pwGo.click();`);
  check(await d.until(`/Password changed/.test(toasts.innerText) && app.classList.contains('on')`), 'password changed, still signed on'); await closeAll(d);
  await d.js(`window.oldPage = 1;`); d.w.webContents.reload(); await wait(300);
  check(await d.until(`!window.oldPage && document.getElementById('app') && app.classList.contains('on')`), 'automatic sign-on works after the change'); await wait(1200); await closeAll(d);
  // Star Colonies on demand
  await d.js(`coloniesBtn.click();`); check(await d.until(`window.AeroCiv && galaxy.classList.contains('civ')`), 'one click loads and opens Star Colonies'); await wait(500);
  // the phone, signing on with the reset code
  const p = await open('p39b', { width: 390, height: 844 }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await p.js(`localStorage.phoneInstallSeen='1'; resetBtn.click(); nameIn.value='Bolt'; pwIn.value='bubbles3'; pw2In.value='bubbles3'; resetIn.value='${code}';`); await p.shot('reset');
  await p.js(`signonBtn.click();`); check(await p.until(`app.classList.contains('on')`), 'phone: signs on with the reset code and a new password'); await wait(1300); await closeAll(p);
  const civ = (t, x = {}) => post('/api', { s: [...chat._sessions.values()].find(s => s.key === 'bolt' && s.res).token, type: 'civ.' + t, ...x });
  await p.js(`document.querySelector('#phoneTabs [data-tab=play]').click(); spStars.click();`); check(await p.until(`/don’t have a colony/.test(document.querySelector('.checkin')?.innerText || '')`), 'phone: check-in without a colony says what to do'); await closeAll(p);
  const f = await civ('found', { ptype: 'terran', name: 'Boltia' }); if (f.error) { const st = await civ('state', { static: true }); const t = Object.keys(st.static.PTYPES).find(k => st.static.PTYPES[k].home); console.log((await civ('found', { ptype: t, name: 'Boltia' })).error || 'founded ' + t); }
  await p.js(`coloniesBtn.click();`); check(await p.until(`/Boltia/.test(document.querySelector('.checkin')?.innerText || '') && document.getElementById('ciAll')`), 'phone: check-in shows the colony');
  check(await p.js(`return ciAll.offsetHeight >= 44 && ciHub.offsetHeight >= 44 && ciDef.offsetHeight >= 44;`), 'phone: buttons are thumb-sized'); await p.shot('checkin');
  check(await p.js(`return !window.AeroCiv && [...document.querySelectorAll('.checkin .card, .checkin .btn')].every(e => e.getBoundingClientRect().right <= innerWidth);`), 'phone: fits, without loading the big game');
  await p.js(`ciAll.click();`); check(await p.until(`/You got|Nothing to collect/.test(toasts.innerText)`), 'phone: collect everything answers'); await closeAll(p);
  // voice
  await p.js(`document.querySelector('[data-chat="r:' + AeroDCHooks.S.room + '"]').click(); document.querySelector('#spHead .call').click();`); check(await p.until(`document.querySelector('.float.vr .vr-leave')`), 'phone: voice room opens'); await wait(400);
  check(await p.js(`const v = document.querySelector('.float.vr').getBoundingClientRect(), b = [...document.querySelectorAll('.float.vr .vc-r')]; return Math.round(v.height) === innerHeight && b.map(x => x.innerText.trim()).join() === 'Mute,Camera,Speaker,Leave' && b.every(x => x.getBoundingClientRect().right <= innerWidth && x.querySelector('i').offsetWidth >= 54);`), 'phone: a call fills the screen, with four big buttons'); await p.shot('voice-full');
  await p.js(`document.querySelector('.float.vr .vc-mini').click();`); await wait(400);
  check(await p.js(`const v = document.querySelector('.float.vr').getBoundingClientRect(), t = { top: innerHeight }, l = log.getBoundingClientRect(); const m = msgIn.getBoundingClientRect(); return v.top === 0 && v.height < 90 && l.top >= v.bottom && l.height > 200 && m.bottom <= t.top + 1 && v.left >= 0 && v.right <= innerWidth && [...document.querySelectorAll('.float.vr .btn')].every(b => b.getBoundingClientRect().right <= innerWidth);`), 'phone: made small it is a bar at the top, the chat stays readable under it'); await p.shot('voice');
  await p.js(`document.querySelector('.vr-leave').click();`);
  check(!errors.length, 'no console errors ' + errors.slice(0, 5).join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); app.exit(fails ? 1 : 0);
});
