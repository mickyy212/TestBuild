// DMs on a phone by touch: a tap on a message opens its menu (react, reply), holding a picture or file too, and files with long names keep View and Save inside the bubble. Port 8921. Shots: dmtouch-*.png
// An iPhone sends no hover events we can count on, so nothing here sends any.
process.env.PORT = '8921'; process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uidmtouch'); fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), BASE = 'http://127.0.0.1:8921', wait = ms => new Promise(r => setTimeout(r, ms)), errors = []; let bad = 0;
const check = (ok, what, x = '') => { if (ok !== true) bad++; console.log((ok === true ? 'PASS ' : 'FAIL ') + what + (ok === true ? '' : '  ' + JSON.stringify(ok) + ' ' + JSON.stringify(x))); };
const until = async (f, ms = 6000) => { const t = Date.now(); let r; while (Date.now() - t < ms) { r = await f(); if (r === true) return true; await wait(150); } return r; };
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); }); setTimeout(() => { console.log('CRASH: test took too long'); app.exit(1); }, 150000).unref();
const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.text()).then(x => x ? JSON.parse(x) : {});
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 390, height: 844, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'dmtouch' } });
  w.webContents.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (${e.sourceId}:${e.lineNumber})`); });
  const js = c => w.webContents.executeJavaScript(`(async () => { try { ${c} } catch (e) { return 'STEPERR: ' + e.message; } })()`), is = c => until(() => js(`return !!(${c});`));
  const shot = async n => { await wait(450); fs.writeFileSync(path.join(OUT, `dmtouch-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const both = async n => { await shot(n); await js(`document.documentElement.classList.replace('sp-dark', 'sp-light');`); await shot(n + '-light'); await js(`document.documentElement.classList.replace('sp-light', 'sp-dark');`); };
  const mina = (await post('/login', { name: 'Mina', password: 'bubbles12', create: true })).session; require('http').get(BASE + '/events?s=' + mina, r => r.resume());
  const as = b => post('/api', { s: mina, ...b });
  await w.loadURL(BASE + '/?quiet'); await wait(500);
  await js(`localStorage.phoneInstallSeen = '1'; modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`); check(await is(`app.classList.contains('on') && document.querySelector('#spList .sp-row')`), 'signs on'); await wait(900);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await js(`await aeroApi('friend', { action: 'request', name: 'Mina' });`); await as({ type: 'friend', action: 'accept', name: 'Nova' });
  await as({ type: 'dm', to: 'Nova', text: 'Want to see the new film?' });
  const nova = [...chat._sessions.entries()].find(([, s]) => s.key === 'nova' && s.res)[0];
  const file = (s, to, name) => fetch(`${BASE}/dmfile?s=${s}&to=${to}&name=${encodeURIComponent(name)}`, { method: 'POST', body: Buffer.alloc(1234567, 65) });
  const LONG = 'Screen_Recording_of_the_whole_evening_2027-01-01_final_version_2';
  await file(mina, 'Nova', 'notes.txt'); await file(mina, 'Nova', LONG + '.zip'); await file(nova, 'Mina', LONG + '.pdf');
  await fetch(`${BASE}/pic?s=${mina}&to=Nova&w=200&h=150`, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: fs.readFileSync(path.join(__dirname, '../public/art/px-e-dolphin.png')) });
  check(await is(`/Photo/.test(document.querySelector('[data-chat="f:mina"]')?.innerText || '')`), 'Mina is in the list, with the picture as the newest');
  check(await js(`document.querySelector('[data-chat="f:mina"]').click(); return true;`), 'a tap on the row'); check(await is(`document.querySelectorAll('.win.dm .dm-file').length === 3 && document.querySelector('.win.dm .chat-pic')`), 'the DM opens with three files and a picture'); await wait(400);

  // Save and View
  const inside = `[...document.querySelectorAll('.win.dm .dm-file')].map(f => { const b = f.closest('.line').getBoundingClientRect(), L = [...f.querySelectorAll('b, .sz, .btn')], R = L.map(n => n.getBoundingClientRect()); return [b.right <= innerWidth && b.left >= 0, R.every(r => r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom), R.every((r, i) => R.every((q, k) => k <= i || r.right <= q.left + 1 || q.right <= r.left + 1 || r.bottom <= q.top + 1 || q.bottom <= r.top + 1)), L.filter(n => n.matches('.btn')).every(n => n.offsetHeight >= 36 && n.offsetHeight <= 44 && n.scrollWidth <= n.clientWidth + 1)].join(); }).join(' ')`;
  const good = 'true,true,true,true true,true,true,true true,true,true,true';
  check(await js(`return ${inside};`) === good, 'files: name, size, View and Save sit in the bubble and do not overlap', await js(`return ${inside};`)); await both('1-files');
  await js(`document.querySelector('.win.dm .chat-pic').click();`); check(await is(`document.querySelector('.pic-view')`), 'a tap on a picture still opens it'); await shot('2-picture'); await js(`[...document.querySelectorAll('.pic-view .btn')].at(-1).click();`);

  // react by touch
  const line = t => `[...document.querySelectorAll('.win.dm .line')].find(l => l.innerText.includes(${JSON.stringify(t)}))`;
  const tap = e => js(`const n = ${e}; if (!n) return 'nothing to tap'; n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); n.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })); n.click();`);
  const film = line('new film'), tool = t => `document.querySelector('.msg-tools [title^="${t}"]')`;
  await tap(`${film}?.querySelector('.msg-body')`); check(await is(`${tool('React')} && ${tool('Reply')}`), 'a tap on a message opens its menu');
  check(await js(`const r = document.querySelector('.msg-tools').getBoundingClientRect(), b = document.querySelector('.msg-tools button').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.msg-tools') !== null;`), 'on top of the chat and on the screen'); await both('3-menu');
  await tap(tool('React')); check(await is(`document.querySelector('.emoji-pop') && document.querySelector('.emoji-pop').getBoundingClientRect().bottom >= innerHeight - 2 && !document.querySelector('.msg-tools')`), 'React opens the emoji at the bottom, and the menu goes'); await shot('4-emoji');
  await tap(`document.querySelector('.emoji-pop .emoji-grid button')`); check(await is(`${film}?.querySelector('.msg-react.on') && !document.querySelector('.emoji-pop')`), 'the reaction is on the message'); await both('5-reacted');
  await tap(`${film}?.querySelector('.msg-react')`); check(await is(`${film} && !${film}.querySelector('.msg-react')`), 'a tap on it takes it away'); check(await js(`return !document.querySelector('.msg-tools');`), 'and opens no menu');
  await tap(`${film}?.querySelector('.msg-body')`); await is(tool('React')); await tap(`${film}?.querySelector('.msg-body')`); check(await js(`return !document.querySelector('.msg-tools');`), 'a second tap closes the menu');
  await tap(`${film}?.querySelector('.msg-body')`); await is(tool('React')); await tap(`document.querySelector('.win.dm .imlog')`); check(await js(`return !document.querySelector('.msg-tools');`), 'so does a tap next to it');
  await tap(`${film}?.querySelector('.msg-body')`); await is(tool('Reply')); await tap(tool('Reply')); check(await is(`/Mina/.test(document.querySelector('.win.dm .reply-bar').innerText) && !document.querySelector('.msg-tools')`), 'Reply works'); await js(`document.querySelector('.win.dm .reply-bar button').click();`);
  // hold a picture or a file
  const hold = e => js(`const n = ${e}; if (!n) return 'nothing to hold'; const r = n.getBoundingClientRect(), t = new Touch({ identifier: 1, target: n, clientX: r.x + 8, clientY: r.y + 8 }), o = { bubbles: true, cancelable: true, changedTouches: [t] }; n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); n.dispatchEvent(new TouchEvent('touchstart', { ...o, touches: [t] })); await new Promise(r => setTimeout(r, 750)); return n.dispatchEvent(new TouchEvent('touchend', { ...o, touches: [] }));`);
  check(await hold(`document.querySelector('.win.dm .chat-pic')`) === false, 'letting go after holding a picture is not a tap'); check(await is(`${tool('React')} && !document.querySelector('.pic-view')`), 'holding a picture opens the menu'); await shot('6-hold');
  await tap(tool('React')); await is(`document.querySelector('.emoji-pop')`); await tap(`document.querySelector('.emoji-pop .emoji-grid button')`); check(await is(`document.querySelector('.win.dm .chat-pic')?.closest('.line').querySelector('.msg-react.on')`), 'and a picture gets its reaction');
  await hold(`document.querySelector('.win.dm .dm-file b')`); check(await is(tool('React')), 'holding a file opens the menu'); await tap(`document.querySelector('.win.dm .imlog')`);
  await tap(`document.querySelector('.win.dm .dm-file b')`); check(await is(tool('React')), 'a tap on a file’s name too'); await tap(`document.querySelector('.win.dm .imlog')`);
  // a small phone
  w.setContentSize(320, 568); await wait(500); await js(`dispatchEvent(new Event('orientationchange'));`); await wait(500); check(await js(`return ${inside};`) === good, 'files on a small phone', await js(`return ${inside};`)); await shot('7-small');
  check(!errors.length, 'no console errors', errors.slice(0, 5)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); app.exit(bad ? 1 : 0);
});
