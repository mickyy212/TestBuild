// Stage 33: the admin's layout switch on the real page. Classic by default, the new layout for everyone after two clicks,
// Light and Dark, the rail, Home, and back to the Aero Classic Layout with every part in its old place. Shots: lay-*.png
process.env.PORT = '8849';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-layout');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8849';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8849, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res({}); } }); });
    r.write(d); r.end();
  });
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `lay-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const until = async (code, ms = 4000) => { for (let t = 0; t < ms; t += 100) { if (await js(code)) return true; await wait(100); } return false; };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await until(`return document.getElementById('app').classList.contains('on')`);
  await wait(800);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  const ev = http.get({ host: '127.0.0.1', port: 8849, path: '/events?s=' + bolt }, () => {});
  await wait(600);
  await post('/api', { s: bolt, type: 'say', text: 'first line from Bolt' });
  await post('/api', { s: bolt, type: 'say', text: 'second line from Bolt' });
  await until(`return /second line/.test(document.getElementById('log').textContent)`);

  check(await js(`return !document.documentElement.classList.contains('dc') && !document.getElementById('dcRail');`), 'starts on the Aero Classic Layout');
  await shot('1-classic');

  // the admin turns the new layout on: two clicks
  await js(`adminBtn.click();`);
  await until(`return !!document.getElementById('adminLayoutBtn')`);
  check(await js(`return /Aero Classic Layout/.test(document.getElementById('adminLayout').textContent);`), 'admin panel shows the Aero Classic Layout is on');
  await js(`adminNewsBtn.click();`);
  await until(`return [...document.querySelectorAll('.win')].some(w => /All feature notices/.test(w.textContent))`);
  check(await js(`const w = [...document.querySelectorAll('.win')].find(w => /All feature notices/.test(w.textContent)); return w.querySelectorAll('h4').length >= 3 && /Backing other players/.test(w.textContent) && /opens faster/.test(w.textContent);`), 'admin: Show all feature notices lists every note');
  await js(`[...document.querySelectorAll('.win')].find(w => /All feature notices/.test(w.textContent)).querySelector('.btn.green').click();`);
  await js(`adminLayoutBtn.click();`);
  check(await js(`return !document.documentElement.classList.contains('dc') && /again/.test(adminLayoutBtn.textContent);`), 'first click only asks to click again');
  await js(`adminLayoutBtn.click();`);
  check(await until(`return document.documentElement.classList.contains('dc') && !!document.getElementById('dcRail')`), 'second click turns on the new layout');
  check(await until(`return [...document.querySelectorAll('.float')].some(f => /new layout/.test(f.textContent))`), 'What’s new explains the new layout');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  check(await js(`return getComputedStyle(document.getElementById('app')).gridTemplateColumns.split(' ').length === 4;`), 'four columns: rail, rooms, chat, members');
  check(await js(`const c = document.querySelector('#app > .col:nth-child(2)'); return c.contains(document.querySelector('.me-panel')) && document.querySelector('.me-panel').contains(prefsBtn) && document.querySelector('.me-panel').contains(adminBtn);`), 'me-panel with Preferences and Admin sits at the bottom of the left column');
  check(await js(`const l = [...document.querySelectorAll('#log .line.dc-msg')]; return l.length >= 2 && l[l.length - 1].classList.contains('dc-cont') && !l[l.length - 2].classList.contains('dc-cont');`), 'messages are plates and one person’s lines run together');
  await post('/api', { s: bolt, type: 'say', text: 'third line while the layout is on' });
  check(await until(`const l = document.querySelector('#log .line:last-child'); return l && /third line/.test(l.textContent) && l.classList.contains('dc-cont')`), 'new messages get the new look too');

  // channel categories: folding groups of rooms, set up by the admin
  const order = `return [...document.querySelectorAll('#rooms > li')].map(li => li.dataset.cat ? '[' + li.textContent.replace('▼', '').trim() + ']' : li.dataset.room || '').join(',')`;
  check(/\[Text rooms\],Lobby.*\[Star Colonies\],Galaxy News,\[Help\],Requests/.test(await js(order)), 'rooms sit in the default categories: ' + await js(order));
  await js(`document.querySelector('#rooms li[data-cat="c1"]').click();`);
  check(await js(`return !document.querySelector('#rooms li[data-room="Sky Lounge"]') && !!document.querySelector('#rooms li[data-room="Lobby"]') && document.querySelector('#rooms li[data-cat="c1"]').classList.contains('closed');`), 'folding a category hides its rooms but keeps the room you are in');
  await js(`document.querySelector('#rooms li[data-cat="c1"]').click();`);
  check(await js(`return !!document.querySelector('#rooms li[data-room="Sky Lounge"]');`), 'unfolding shows them again');
  await js(`adminBtn.click();`);
  await until(`return !!document.getElementById('catNameIn')`);
  await js(`catNameIn.value = 'Hangout'; catAddBtn.click();`);
  await until(`return !!document.querySelector('#rooms li.dc-cat') && /Hangout/.test(document.getElementById('rooms').textContent) && !!document.querySelector('select[data-catroom="Music"] option[value="c4"]')`);
  await js(`const sel = document.querySelector('select[data-catroom="Music"]'); sel.value = 'c4'; sel.dispatchEvent(new Event('change'));`);
  check(await until(`return /\[Hangout\],Music/.test((() => { ${order} })())`, 8000), 'the admin adds a category and puts a room in it');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await shot('2-categories');

  // threads: start one from a message, it opens beside the chat in place of the member list
  const pid = await js(`const l = [...document.querySelectorAll('#log .line.dc-msg')].find(x => /first line from Bolt/.test(x.textContent)); l.dispatchEvent(new MouseEvent('mouseenter')); return l.dataset.id;`);
  check(await until(`return !![...document.querySelectorAll('.msg-tools button')].find(b => /^Thread/.test(b.title))`), 'hovering a message offers Thread');
  await js(`[...document.querySelectorAll('.msg-tools button')].find(b => /^Thread/.test(b.title)).click();`);
  check(await until(`const t = document.getElementById('dcThread'); return t && t.offsetWidth > 100 && /first line from Bolt/.test(t.textContent) && /No replies yet/.test(t.textContent)`), 'the thread opens in a side panel with the message');
  check(await js(`return getComputedStyle(document.querySelector('#app > .stack > .win:first-child')).display === 'none';`), 'the member list makes way for the thread');
  await js(`dcThreadIn.value = 'a reply in the thread'; dcThreadIn.form.requestSubmit();`);
  check(await until(`return /a reply in the thread/.test(document.querySelector('#dcThread .dc-thlog').textContent) && !/No replies yet/.test(document.querySelector('#dcThread .dc-thlog').textContent)`), 'replying in the thread works');
  check(await until(`const t = document.querySelector('#log .line[data-id="${pid}"] .dc-th'); return t && /1 reply/.test(t.textContent) && t.offsetHeight > 0`), 'the message shows 1 reply under it');
  await post('/api', { s: bolt, type: 'thread', action: 'say', id: pid, text: 'Bolt answers in the thread' });
  check(await until(`return /Bolt answers in the thread/.test(document.querySelector('#dcThread .dc-thlog').textContent)`), 'other people’s replies arrive live');
  await shot('2c-thread');
  await js(`dcThreadClose.click();`);
  check(await js(`return !document.getElementById('dcThread') && getComputedStyle(document.querySelector('#app > .stack > .win:first-child')).display !== 'none';`), 'closing the thread brings the member list back');
  check(await until(`const t = document.querySelector('#log .line[data-id="${pid}"] .dc-th'); return t && /2 replies/.test(t.textContent)`), 'the count goes up to 2 replies');
  await js(`document.querySelector('#log .line[data-id="${pid}"] .dc-th').click();`);
  check(await until(`const l = document.querySelector('#dcThread .dc-thlog'); return l && /a reply in the thread/.test(l.textContent) && /Bolt answers/.test(l.textContent)`), '"2 replies" reopens the thread with both replies');
  await js(`dcThreadClose.click();`);

  // status and profiles: members grouped by role, the status dot on the picture, the mood under the name, a card on click
  await post('/api', { s: bolt, type: 'status', status: 'available', away: '', mood: 'Playing Star Colonies' });
  check(await until(`return /Playing Star Colonies/.test(document.querySelector('#people li[data-name="bolt"]')?.textContent || '')`), 'the mood shows under the name');
  check(await js(`const h = [...document.querySelectorAll('#people > li.dc-cat')].map(x => x.textContent); return h.some(t => /^Admin — 1/.test(t)) && h.some(t => /^Online — 1/.test(t));`), 'members are grouped: Admin, then Online');
  check(await js(`const d = document.querySelector('#people li[data-name="bolt"] > .st'); return getComputedStyle(d).position === 'absolute' && d.classList.contains('available');`), 'the status dot sits on the picture');
  await post('/api', { s: bolt, type: 'status', status: 'away', away: 'Back soon', mood: 'Playing Star Colonies' });
  check(await until(`return document.querySelector('#people li[data-name="bolt"] > .st')?.classList.contains('away')`), 'the dot changes when the status does');
  await post('/api', { s: bolt, type: 'status', status: 'available', away: '', mood: 'Playing Star Colonies' });
  const ims0 = await js(`return document.querySelectorAll('.float.im').length;`);
  await js(`document.querySelector('#people li[data-name="bolt"] .nm').click();`);
  check(await until(`const c = document.getElementById('dcCard'); return c && c.offsetHeight > 150 && /Bolt/.test(c.textContent) && /Playing Star Colonies/.test(c.textContent) && /Member since/.test(c.textContent)`), 'clicking a member opens their profile card');
  check(await js(`return document.querySelectorAll('.float.im').length === ${ims0} && ![...document.querySelectorAll('#dcCard button')].some(b => b.textContent === 'Message');`), 'the card opens, no window; Message waits until you are friends');
  await shot('2d-card');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`);
  check(await js(`return !document.getElementById('dcCard');`), 'Escape closes the card');
  await js(`[...document.querySelectorAll('#log .line[data-from="Bolt"] .who')][0].click();`);
  check(await until(`return /Bolt/.test(document.getElementById('dcCard')?.textContent || '')`), 'clicking a name in the chat opens the card too');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`);

  // Light and Dark from Preferences
  await js(`prefsBtn.click();`);
  await until(`return !!document.querySelector('[data-t="general"]')`);
  await js(`document.querySelector('[data-t="general"]').click(); themeSel.value = 'dark'; themeSel.dispatchEvent(new Event('change'));`);
  check(await js(`return document.documentElement.classList.contains('dcdark');`), 'Dark turns the layout dark');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await shot('2b-dark');
  await js(`prefsBtn.click();`);
  await until(`return !!document.getElementById('themeSel')`);
  await js(`document.querySelector('[data-t="general"]').click(); themeSel.value = 'light'; themeSel.dispatchEvent(new Event('change'));`);
  check(await js(`return !document.documentElement.classList.contains('dcdark');`), 'Light turns it light');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await shot('3-light');
  check(await js(`return AeroDC.isNight(new Date(2026, 0, 1, 20)) && AeroDC.isNight(new Date(2026, 0, 1, 6)) && !AeroDC.isNight(new Date(2026, 0, 1, 12));`), 'Auto is dark from 7 PM to 7 AM');

  // Home: Friends shows the Direct Messages list on the left and the Friends page (Buddy List) in the middle
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(300);
  await until(`return !!document.querySelector('#buddies li.freq button')`);
  await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`);
  await wait(400);
  await js(`dcFriends.click();`);
  check(await js(`return document.querySelector('#app > .col:nth-child(3)').contains(document.getElementById('buddies')) && document.documentElement.classList.contains('dc-home') && getComputedStyle(document.getElementById('log')).display === 'none';`), 'Friends opens Home with the Buddy List in the middle');
  check(await until(`return !!document.querySelector('#dcDms li[data-dm="Bolt"]')`), 'the Direct Messages list on the left has Bolt');
  check(await js(`return getComputedStyle(document.getElementById('rooms')).display === 'none' && dcAt.textContent === 'Friends';`), 'the room list makes way for the DM list');
  await shot('4-home');
  await js(`dcRooms.click();`);
  check(await js(`return !document.querySelector('#app > .col:nth-child(3)').contains(document.getElementById('buddies')) && !document.documentElement.classList.contains('dc-home') && !document.getElementById('dcDms') && getComputedStyle(document.getElementById('log')).display !== 'none';`), 'AeroChat goes back to the rooms with every part in place');

  // a DM while you are in a room: no window pops up, the DM list counts it
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'psst, a DM for you' });
  await wait(700);
  check(await js(`return !document.querySelector('.win.dm') && !document.querySelector('.float.dm');`), 'a new DM does not pop up a window in the new layout');
  await js(`dcFriends.click();`);
  check(await until(`const b = document.querySelector('#dcDms li[data-dm="Bolt"] .dc-badge'); return b && b.textContent === '1'`), 'the DM list shows 1 new message from Bolt');
  await js(`document.querySelector('#dcDms li[data-dm="Bolt"]').click();`);
  check(await until(`const l = document.querySelector('#app > .col:nth-child(3) .dc-dmpart.imlog'); return l && /psst, a DM for you/.test(l.textContent)`), 'the DM fills the middle like a room');
  check(await js(`return dcAt.textContent === '@ Bolt' && getComputedStyle(document.querySelector('.float.dm')).display === 'none' && !document.querySelector('#dcDms li[data-dm="Bolt"] .dc-badge');`), 'the title says @ Bolt, the window stays hidden and the count is gone');
  check(await until(`const p = document.getElementById('dcProf'); return p && p.offsetWidth > 100 && p.offsetHeight > 100 && /Bolt/.test(p.textContent) && /Member since/.test(p.textContent) && getComputedStyle(document.querySelector('#app > .stack > .win:first-child')).display === 'none'`), 'Bolt’s profile is on the right');
  await js(`const f = document.querySelector('#app > .col:nth-child(3) form.dc-dmpart'); f.querySelector('input[type=text]').value = 'got it, thanks'; f.requestSubmit();`);
  check(await until(`return /got it, thanks/.test(document.querySelector('.dc-dmpart.imlog').textContent)`), 'replying from the middle works');
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'one more' });
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'and another' });
  check(await until(`const l = [...document.querySelectorAll('.dc-dmpart.imlog .line.dc-msg')]; return l.length >= 4 && /and another/.test(l[l.length - 1].textContent) && l[l.length - 1].classList.contains('dc-cont')`), 'DMs are plates and one person’s lines run together');
  check(await js(`const p = document.querySelector('.dc-dmpart.imlog .line.dc-msg:not(.dc-cont) .dm-pic'); return !!p && getComputedStyle(p).display !== 'none';`), 'DM lines show the sender’s picture');
  await shot('5-dm');
  check(await js(`const h = document.querySelector('.dc-dmpart.im-head'), t = [...h.querySelectorAll('.im-tools button')]; return h.offsetHeight > 30 && t.map(b => b.title).join() === 'Video call,Voice call,More' && t.every(b => b.offsetWidth > 20) && !/\\bTC\\b/.test(document.body.innerText);`), 'the DM has the video and voice call buttons at the top');
  await js(`document.querySelectorAll('.float.im .xbtn').forEach(b => b.click());`);
  await js(`dcRooms.click();`);
  check(await js(`return !document.querySelector('.float.dm') && !document.getElementById('dcProf') && !document.querySelector('.dc-dmpart') && getComputedStyle(document.querySelector('#app > .stack > .win:first-child')).display !== 'none';`), 'leaving the DM puts the room and the member list back');
  await js(`document.querySelector('#people li[data-name="bolt"] .nm').click();`);
  await until(`return !!document.getElementById('dcCard')`);
  await js(`[...document.querySelectorAll('#dcCard button')].find(b => b.textContent === 'Message').click();`);
  check(await until(`return document.documentElement.classList.contains('dc-dmview') && dcAt.textContent === '@ Bolt' && !document.getElementById('dcCard')`), 'a friend’s card has Message, which opens the DM');
  await js(`dcRooms.click();`);
  await js(`dcShop.click();`);
  check(await until(`return document.querySelectorAll('.float').length > 0`), 'Pet Shop button opens its window');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);

  // back to the Aero Classic Layout: every part in its old place
  await js(`adminBtn.click();`);
  await until(`return !!document.getElementById('adminLayoutBtn') && /new layout\\./.test(document.getElementById('adminLayout').textContent)`);
  await js(`adminLayoutBtn.click(); adminLayoutBtn.click();`);
  check(await until(`return !document.documentElement.classList.contains('dc') && !document.getElementById('dcRail')`), 'switching back restores the Aero Classic Layout');
  check(await js(`const stack = document.querySelector('#app > .stack'); return stack.contains(document.querySelector('.me-panel')) && document.getElementById('buddies').parentNode.querySelector('.titlebar').contains(prefsBtn) && !document.documentElement.classList.contains('dcdark');`), 'me-panel and buttons are back in the Buddy List');
  check(await js(`return document.querySelector('#app > .col .titlebar .grow').textContent === 'Chat Rooms' && /People Here/.test(document.querySelector('#app > .stack .titlebar').textContent) && !document.querySelector('#log .dc-msg') && !document.querySelector('#rooms .dc-cat') && !!document.querySelector('#rooms li[data-room="Music"]') && !document.getElementById('dcThread') && [...document.querySelectorAll('#log .dc-th')].every(t => t.offsetHeight === 0) && !document.querySelector('#people .dc-cat');`), 'titles, rooms and messages are back to the old look');
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await shot('6-classic-again');
  ev.destroy();
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui layout checks passed');
  app.exit(fails ? 1 : 0);
});
