// Bubble Pocket and the media player on the page (public/pcextras.js): on by default, switches in Preferences, both layouts, Star Colonies, mute. Bubble Pocket stands in for My Pet, on phones too; the player is not on phones.
// YouTube is a stand-in here, so this doesn't show that real songs play. Port 8878. Shots px-*.png
process.env.PORT = '8878'; process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uipcx'); fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), B = 'http://127.0.0.1:8878', errors = [];
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; }, wait = ms => new Promise(r => setTimeout(r, ms));
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
const YT = `window.YT = { Player: function (el, o) { const s = { st: 2, i: 0, t: 5, list: [o.videoId, ...String(o.playerVars.playlist).split(',')] }; window.ytSim = s; const ch = () => o.events.onStateChange({ data: s.st });
  Object.assign(this, { getPlayerState: () => s.st, playVideo() { s.st = 1; ch(); }, pauseVideo() { s.st = 2; ch(); }, nextVideo() { s.i = (s.i + 1) % s.list.length; s.st = 1; ch(); }, previousVideo() { s.i = Math.max(0, s.i - 1); ch(); },
    seekTo(t) { s.t = t; }, getCurrentTime: () => s.t, getDuration: () => 100, getVideoData: () => ({ title: 'Song ' + s.list[s.i], video_id: s.list[s.i] }), getPlaylist: () => s.list, setVolume(v) { s.vol = v; }, mute() { s.m = 1; }, unMute() { s.m = 0; }, setShuffle() {}, setLoop() {} });
  setTimeout(() => o.events.onReady({}), 20); } }; window.onYouTubeIframeAPIReady();`;
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log() {} });
  const open = async (part, size, ua) => {
    const ses = session.fromPartition(part), got = []; ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    ses.protocol.handle('https', () => new Response(YT, { headers: { 'Content-Type': 'text/javascript' } }));
    ses.webRequest.onBeforeRequest((d, cb) => { got.push(d.url); cb({}); });
    const w = new BrowserWindow({ ...size, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: part } });
    if (ua) w.webContents.setUserAgent(ua);
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (${e.sourceId}:${e.lineNumber})`); });
    const js = c => w.webContents.executeJavaScript(`(async () => { try { ${c} } catch (e) { return 'STEPERR: ' + e.message; } })()`, true).then(r => { if (String(r).startsWith('STEPERR')) console.log(r); return r; });
    const until = async (c, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(`return !!(${c});`) === true) return true; await wait(100); } return false; };
    const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `px-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL(B + '/'); await until(`document.querySelector('.genter')`); await js(`document.querySelector('.genter').click();`); await until(`!document.querySelector('.ph-gate')`); // not ?quiet: that page has no music
    return { w, js, until, shot, got };
  };
  const signUp = (p, n) => p.js(`modeBtn.click(); nameIn.value='${n}'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`).then(() => p.until(`app.classList.contains('on') && document.querySelector('#rooms li')`));
  const closeAll = p => p.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const fits = `(() => { const r = ccPlayer.getBoundingClientRect(), cols = [...document.querySelectorAll('#app > .col')].filter(c => c.offsetWidth).map(c => c.getBoundingClientRect()), m = msgIn.getBoundingClientRect();
    return r.height === 70 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && m.width > 100 && cols.length > 1 && cols.every(c => c.bottom <= r.top + 1 && c.height > 200); })()`;
  const d = await open('pcxa', { width: 1200, height: 800 });
  check(await d.js(`return !document.documentElement.classList.contains('cc-bar') && !document.querySelector('#ccPocket');`), 'sign-on screen: no bar and no Bubble Pocket');
  check(await signUp(d, 'Nova'), 'signs on'); await wait(1200); await closeAll(d);
  check(await d.until(`document.querySelector('.pet-pod #ccPocket') && ccPocket.offsetHeight > 60 && habitat.offsetHeight === 0`), 'Bubble Pocket is on by default, in the pet corner');
  check(await d.until(`document.querySelector('#app > #ccPlayer')`) && await d.until(fits), 'the player bar is on by default and covers nothing');
  check(await d.js(`return getComputedStyle(document.querySelector('.ph-music')).display === 'none';`), 'the bar replaces the music disc'); await d.shot('default');
  // Bubble Pocket: every icon answers, and it knows the real pet
  check(await d.js(`for (const b of ccPocket.querySelectorAll('[data-k]')) { b.click(); await new Promise(r => setTimeout(r, 60)); } ccPocket.querySelector('[data-k=stats]').click(); return ccPocket.querySelector('.cc-menu').childElementCount > 0;`), 'Bubble Pocket: the icons open their screens'); await d.shot('stats');
  // food given there is real: the server's own copy of the pet changes
  const petNow = () => JSON.stringify(chat._accounts.get('nova'));
  const snack = async () => { const was = petNow(); await d.js(`ccPocket.querySelector('[data-k=feed]').click(); await new Promise(r => setTimeout(r, 100)); [...ccPocket.querySelectorAll('.cc-menu button')].find(b => /Snack/.test(b.textContent)).click();`); await wait(700); const a = JSON.parse(was), b = JSON.parse(petNow()); for (const x of [a, b]) delete x.lastSeen; return JSON.stringify(a) !== JSON.stringify(b); };
  await d.js(`ccPocket.querySelector('.cc-menu .back')?.click();`); check(await snack(), 'Bubble Pocket: a snack is real');
  // it stands in for My Pet: the buttons lead here, More opens the old window
  const care = `document.querySelector('.float .care-top')`;
  await d.js(`document.querySelector('.cc-menu .back')?.click(); habitat.click();`); await wait(300);
  check(await d.js(`return ccPocket.classList.contains('look') && !${care};`), 'My Pet leads to Bubble Pocket, not to the old window');
  await d.until(`[...document.querySelectorAll('#petStrip .cp')].some(x => /You/.test(x.textContent))`); await d.js(`ccPocket.classList.remove('look'); [...document.querySelectorAll('#petStrip .cp')].find(x => /You/.test(x.textContent)).click();`); await wait(300);
  check(await d.js(`return ccPocket.classList.contains('look') && !${care};`), 'your own pet in the chat leads there too');
  await wait(2800); await d.js(`window.sent = []; const f = window.fetch; window.fetch = (u, o) => { sent.push(o && o.body); return f(u, o); }; ccPocket.querySelector('canvas').click();`); await wait(500);
  check(await d.js(`return !${care};`), 'a click on the pet pats it and opens no window'); await d.shot('pat');
  await d.js(`ccPocket.querySelector('.cc-more').click();`); check(await d.until(`${care} && [...document.querySelectorAll('.float .btn')].some(b => /Adventure/.test(b.textContent)) && [...document.querySelectorAll('.float .btn')].some(b => /Sticker book/.test(b.textContent))`), 'More opens the rest: adventures and the sticker book'); await d.shot('more'); await closeAll(d);
  // readable: words are real page text of a fair size, menus stay on the screen part and leave both icon rows free
  const clear = `(() => { const m = ccPocket.querySelector('.cc-menu').getBoundingClientRect(), [a, b] = [...ccPocket.querySelectorAll('.cc-icons')].map(x => x.getBoundingClientRect()); return m.height > 40 && m.top >= a.bottom - 1 && m.bottom <= b.top + 1; })()`;
  const big = (sel, px) => `[...ccPocket.querySelectorAll('${sel}')].length > 0 && [...ccPocket.querySelectorAll('${sel}')].every(x => parseFloat(getComputedStyle(x).fontSize) >= ${px} && getComputedStyle(x).color === 'rgb(31, 42, 23)' && x.scrollWidth <= x.clientWidth + 1)`;
  const seen = p => p.js(`return ' ' + JSON.stringify([...ccPocket.querySelectorAll('.cc-menu button')].map(x => [x.textContent, getComputedStyle(x).fontSize, getComputedStyle(x).color, x.scrollWidth, x.clientWidth]));`);
  await wait(2800); await d.js(`ccPocket.querySelector('[data-k=med]').click();`); check(await d.until(`/Not sick/.test(ccPocket.querySelector('.cc-say').textContent)`, 2000) && await d.js(`return ${big('.cc-say span', 15)};`), 'a short message is readable text'); await d.shot('say');
  for (const k of ['feed', 'stats', 'visit']) { await d.js(`ccPocket.querySelector('[data-k=${k}]').click();`); check(await d.js(`return ${clear} && ${big('.cc-menu button', 13)};`), 'readable and clear of the icons: ' + k + await seen(d)); await d.shot('read-' + k); await d.js(`ccPocket.querySelector('.cc-menu .back').click();`); }
  // the player
  check(await d.until(`window.ytSim && ytSim.st === 1 && document.querySelector('.mp-st').textContent === 'Playing' && /^Song /.test(document.querySelector('.mp-ti').textContent)`), 'player: the music that starts after Enter shows as playing, with its title');
  check(await d.js(`return new Set(ytSim.list).size;`) === 16, 'player: 16 different songs');
  check(await d.js(`const a = ytSim.i; document.querySelector('.mp-next').click(); return ytSim.i === a + 1;`), 'player: next song');
  check(await d.js(`const v = document.querySelector('.mp-vol'); v.value = 25; v.dispatchEvent(new Event('input')); return ytSim.vol == 25 && JSON.parse(localStorage.aeroMusic).vol == 25;`), 'player: the volume is used and saved');
  await d.js(`document.querySelector('.mp-pp').click();`); check(await d.until(`ytSim.st === 2`), 'player: pauses');
  // mute
  check(await d.js(`muteBtn.click(); const a = AeroExtrasPC.muted; muteBtn.click(); return a === true && AeroExtrasPC.muted === false;`), 'the chat’s mute button quiets Bubble Pocket');
  // the admin's other layout, dark, and a small window
  await d.js(`AeroDC.set(true);`); await wait(900); check(await d.until(fits), 'new layout: the bar fits'); await d.shot('newlayout'); await d.js(`AeroDC.theme('dark');`); await d.shot('newlayout-dark'); await d.js(`AeroDC.theme('light'); AeroDC.set(false);`);
  d.w.setContentSize(960, 640); await wait(900); check(await d.until(fits.replace('c.height > 200', 'c.height > 80')), 'small window: the bar fits'); await d.shot('small'); d.w.setContentSize(1200, 800); await wait(600);
  // Star Colonies: the disc is back, so music can still be paused there
  await d.js(`coloniesBtn.click();`); check(await d.until(`document.querySelector('#galaxy.on') && !document.documentElement.classList.contains('cc-bar') && document.querySelector('.ph-music').offsetWidth > 0`), 'Star Colonies: the small music disc is there'); await d.shot('colonies');
  d.w.webContents.reload(); await wait(500); check(await d.until(`app.classList.contains('on') && document.querySelector('#ccPlayer') && document.querySelector('#ccPocket')`, 12000), 'both are back after a reload'); await wait(1200); await closeAll(d);
  // the switches: at once, and kept
  await d.js(`prefsBtn.click(); document.querySelector('[data-t=general]').click();`); check(await d.js(`return pocketIn.checked && playerIn.checked;`), 'Preferences has both switches, on'); await d.shot('prefs');
  await d.js(`pocketIn.click(); playerIn.click();`);
  await d.until(`!document.querySelector('#ccPocket')`); await d.js(`habitat.click();`); check(await d.until(care), 'switched off, the pet picture opens My Pet as before'); await closeAll(d); await d.js(`prefsBtn.click(); document.querySelector('[data-t=general]').click();`);
  check(await d.until(`!document.querySelector('#ccPocket') && !document.querySelector('#ccPlayer') && habitat.offsetHeight > 0 && document.querySelector('.ph-music').offsetWidth > 0`), 'off: the usual pet picture and music disc are back'); await closeAll(d); await d.shot('off');
  d.got.length = 0; d.w.webContents.reload(); await wait(500); await d.until(`app.classList.contains('on')`, 12000); await wait(1500);
  check(await d.js(`return !document.querySelector('#ccPocket, #ccPlayer') && habitat.offsetHeight > 0;`) && !d.got.some(u => /pocketpet|mediaplayer|playlist\.js/.test(u)), 'off stays off after a reload, and nothing extra is downloaded'); await closeAll(d);
  await d.js(`prefsBtn.click(); document.querySelector('[data-t=general]').click(); const es = AeroExtrasPC.state.es, add = es.addEventListener.bind(es); window.heard = []; es.addEventListener = (n, h) => { heard.push(n); add(n, h); }; pocketIn.click(); playerIn.click();`);
  check(await d.until(`document.querySelector('.pet-pod #ccPocket') && document.querySelector('#app > #ccPlayer') && ccPocket.offsetHeight > 60`, 15000), 'on again without a reload');
  check(await d.js(`return window.heard.includes('eco');`), 'switched on late, it still follows the real pet');
  check(await snack(), 'switched on late, a snack is still real');
  check(!errors.length, 'computer: no console errors ' + errors.slice(0, 5).join(' | ')); errors.length = 0;
  // a phone
  const p = await open('pcxb', { width: 390, height: 844 }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await p.js(`localStorage.phoneInstallSeen='1';`); check(await signUp(p, 'Bolt'), 'phone: signs on'); await wait(1500); await closeAll(p);
  check(await p.js(`return !document.querySelector('#ccPlayer') && !AeroExtrasPC.has('player');`) && !p.got.some(u => /mediaplayer|playlist\.js/.test(u)), 'phone: the player neither shows nor downloads');
  check(await p.until(`document.querySelector('#ccPocket')`) && await p.js(`habitat.click(); await new Promise(r => setTimeout(r, 300)); const r = ccPocket.getBoundingClientRect(), t = phoneTabs.getBoundingClientRect(); return document.documentElement.dataset.tab === 'rooms' && r.height > 150 && r.left >= 0 && r.right <= innerWidth && r.bottom <= t.top && rooms.offsetHeight >= 100 && !document.querySelector('.float .care-top');`), 'phone: My Pet goes to Bubble Pocket in the Rooms & Pet tab, and it fits');
  check(await p.js(`return [...ccPocket.querySelectorAll('[data-k]')].every(b => b.offsetWidth >= 40 && b.offsetHeight >= 34);`), 'phone: the icons are big enough to tap'); await p.shot('phone-pocket');
  await p.js(`ccPocket.querySelector('[data-k=visit]').click();`); check(await p.js(`return ${clear} && ${big('.cc-menu button', 16)};`), 'phone: the menu is readable and clear of the icons' + await seen(p)); await p.shot('phone-friends'); await p.js(`ccPocket.querySelector('.cc-menu .back').click(); ccPocket.querySelector('[data-k=feed]').click();`); await p.shot('phone-feed'); await p.js(`ccPocket.querySelector('.cc-menu .back').click(); ccPocket.querySelector('.cc-more').click();`);
  check(await p.until(`document.querySelector('.float .care-top')`), 'phone: More opens the rest'); await p.shot('phone-more'); await closeAll(p);
  p.w.setContentSize(320, 568); await wait(600); await p.js(`dispatchEvent(new Event('orientationchange'));`); await wait(600); /* or the page takes the shorter window for an open keyboard and hides the tab bar */ check(await p.js(`const r = ccPocket.getBoundingClientRect(), t = phoneTabs.getBoundingClientRect(); return t.height > 40 && r.height > 120 && r.right <= innerWidth && r.bottom <= t.top && rooms.offsetHeight >= 60;`), 'small phone: it still fits'); await p.shot('phone-small'); p.w.setContentSize(390, 844); await wait(400);
  await p.js(`prefsBtn.click(); document.querySelector('[data-t=general]').click();`); check(await p.js(`return pocketIn.checked && !document.getElementById('playerIn');`), 'phone: a switch for Bubble Pocket only'); await closeAll(p); await p.shot('phone');
  check(!errors.length, 'phone: no console errors ' + errors.slice(0, 5).join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); app.exit(fails ? 1 : 0);
});
