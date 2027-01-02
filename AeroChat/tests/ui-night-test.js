// Night mode and the one Buddy List (stage 47), on a computer. Port 8922. Shots: night-*.png
//   1 the list: who is here on top, everybody once, the old buddy groups gone   2 the switch: the setting, 9 PM and 10 AM, Star Colonies, phones
//   3 every window at night: each visible word against the colour that is really behind it, taken from a picture of the screen
process.env.PORT = '8922'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const C = require('../public/night.js');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uinight'); fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), BASE = 'http://127.0.0.1:8922', wait = ms => new Promise(r => setTimeout(r, ms)), errors = []; let bad = 0;
const check = (ok, what, x = '') => { if (ok !== true) bad++; console.log((ok === true ? 'PASS ' : 'FAIL ') + what + (ok === true ? '' : '  ' + JSON.stringify(ok) + ' ' + JSON.stringify(x))); };
const until = async (f, ms = 6000) => { const t = Date.now(); let r; while (Date.now() - t < ms) { r = await f(); if (r === true) return true; await wait(150); } return r; };
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); }); setTimeout(() => { console.log('CRASH: test took too long'); app.exit(1); }, 200000).unref();
const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.text()).then(x => x ? JSON.parse(x) : {});

// runs in the page: every visible piece of text, with its place and colour
const WORDS = `const out = [], seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) {
    const t = n.data.trim(), e = n.parentElement; if (!/[\\p{L}\\p{N}]/u.test(t) || !e || e.closest('script, style, option, #ccPocket, .px-ic, .hab-bg')) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getClientRects()[0]; if (!r || r.width < 4 || r.height < 6 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) continue;
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!at || !(at === e || e.contains(at) || at.contains(e))) continue;
    const s = getComputedStyle(e); let op = 1, hide = false; for (let p = e; p; p = p.parentElement) { const q = getComputedStyle(p); op *= +q.opacity; if (q.visibility === 'hidden') hide = true; } if (hide || op < .1 || parseFloat(s.fontSize) < 6) continue;
    const col = s.webkitTextFillColor || s.color; if (/, 0\\)$/.test(col)) continue;
    out.push({ t: t.slice(0, 40), c: col, op, size: parseFloat(s.fontSize), bold: +s.fontWeight >= 700, off: !!e.closest(':disabled'), r: [r.left, r.top, r.width, r.height], who: (e.id ? '#' + e.id : '') + '.' + String(e.className.baseVal ?? e.className).slice(0, 40) + ' in ' + (e.closest('.float')?.dataset.win || e.closest('[id]')?.id || '') });
  } return out;`;

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'night' } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (${e.sourceId}:${e.lineNumber})`); });
  const js = c => w.webContents.executeJavaScript(`(async () => { try { ${c} } catch (e) { return 'STEPERR: ' + e.message; } })()`), is = c => until(() => js(`return !!(${c});`));
  const shot = async n => { await wait(500); const p = await w.webContents.capturePage(); fs.writeFileSync(path.join(OUT, `night-${n}.png`), p.toPNG()); return p; };
  const closeAll = () => js(`AeroDCHooks.closePop(); document.querySelectorAll('.float .xbtn').forEach(b => b.click()); document.querySelectorAll('.toast').forEach(t => t.remove());`);

  // ---------- people: Mina (friend, in the room), Bolt (in the room), Theo (friend, in Gaming), Kelpie (in Gaming), Oldie (saved in the old Buddies, offline) ----------
  const S = {}; for (const n of ['Mina', 'Bolt', 'Theo', 'Kelpie', 'Oldie']) S[n] = (await post('/login', { name: n, password: 'bubbles12', create: true })).session;
  for (const n of ['Mina', 'Bolt', 'Theo', 'Kelpie']) require('http').get(BASE + '/events?s=' + S[n], r => r.resume());
  const as = (n, b) => post('/api', { s: S[n], ...b }); await wait(300); for (const n of ['Theo', 'Kelpie']) await as(n, { type: 'room', room: 'Gaming' });
  await w.loadURL(BASE + '/?quiet'); await wait(500);
  await js(`modeBtn.click(); nameIn.value = 'Nova'; pwIn.value = 'bubbles12'; pw2In.value = 'bubbles12'; signonBtn.click();`); check(await is(`app.classList.contains('on') && document.querySelector('#buddies .here-h')`), 'signs on'); await wait(900); await closeAll();
  for (const n of ['Mina', 'Theo']) { await js(`await aeroApi('friend', { action: 'request', name: '${n}' });`); await as(n, { type: 'friend', action: 'accept', name: 'Nova' }); }
  await js(`AeroDCHooks.S.settings.groups = [{ name: 'Buddies', members: ['Oldie', 'Bolt'], open: true }, { name: 'Family', members: [], open: true }]; Object.assign(AeroDCHooks.S.settings, { everyoneOpen: true, offlineOpen: true, friendsOpen: true }); await aeroApi('settings', { settings: AeroDCHooks.S.settings }); AeroDCHooks.renderPeople(AeroDCHooks.S.peopleList);`);
  const list = () => js(`return [...document.querySelectorAll('#buddies > li')].map(l => l.classList.contains('group-h') ? '# ' + l.textContent.replace(/[^\\w ()\\/]/g, '').trim() : l.dataset.name || l.textContent.trim());`);
  const want = ['# Here in Lobby (3)', 'nova', 'bolt', 'mina', '# Friends (2/2)', 'theo', '# Everyone Online (1)', 'kelpie', '# Offline (1)', 'oldie'];
  check(await until(async () => JSON.stringify(await list()) === JSON.stringify(want), 8000), 'who is here on top, then Friends, Everyone Online and Offline, and everybody once', await list());
  check(await js(`return [...document.querySelectorAll('#buddies .fr-heart')].map(h => h.closest('li').dataset.name).join() === 'mina';`), 'a heart on the friend in the room only');
  check(await js(`return getComputedStyle(document.querySelector('.people-win')).display === 'none' && document.querySelectorAll('#people li').length === 3;`), 'the old People Here box is hidden');
  const menuOf = n => js(`document.querySelector('#buddies li[data-name="${n}"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 900, clientY: 200 })); await new Promise(r => setTimeout(r, 200)); return document.querySelector('.menu').textContent;`);
  check(!/Family|Buddies|Co-Workers|Remove from my/.test(await menuOf('mina')), 'no old groups in the menu of a friend'); check(/Remove from my Buddy List/.test(await menuOf('oldie')), 'somebody saved long ago can be taken off');
  await js(`[...document.querySelectorAll('.menu button')].find(b => /Remove from my Buddy List/.test(b.textContent)).click();`);
  check(await until(async () => !(await list()).some(x => /Offline|oldie/.test(x))), 'then the name is gone, and so is the empty Offline part', await list());
  await js(`document.querySelector('#buddies .here-h').click();`); check(await until(async () => (await list())[1] === '# Friends (2/2)'), 'the top part folds', await list()); await js(`document.querySelector('#buddies .here-h').click();`);
  await as('Bolt', { type: 'room', room: 'Gaming' }); check(await until(async () => { const l = await list(); return l[0] === '# Here in Lobby (2)' && l.filter(x => x === 'bolt').length === 1 && l.indexOf('bolt') > l.indexOf('# Everyone Online (2)'); }), 'somebody who leaves the room moves down', await list());
  await js(`addBuddyBtn.click();`); check(await is(`/friend request/.test(document.querySelector('.float:last-of-type')?.textContent || '')`), 'the + asks for a friend'); await closeAll();

  // ---------- the switch ----------
  const on = `document.documentElement.classList.contains('night')`, dark = `(getComputedStyle(document.querySelector('#rooms')).backgroundColor === 'rgb(20, 32, 63)')`;
  check(await js(`return !${on} && !document.querySelector('link[href="/night.css"]') && getComputedStyle(document.querySelector('#rooms')).backgroundColor === 'rgb(255, 255, 255)';`), 'by day nothing changes, and night.css is not fetched');
  await closeAll(); await shot('00-day');
  await js(`prefsBtn.click(); themeSel.value = 'dark'; themeSel.onchange();`); check(await is(`${on} && ${dark}`), 'Dark in the preferences: night at once'); await js(`themeSel.value = 'light'; themeSel.onchange();`); check(await is(`!${on} && !${dark}`), 'Light: day', await js(`return [document.documentElement.className, getComputedStyle(document.querySelector('#rooms')).backgroundColor, themeSel.value];`));
  await js(`themeSel.value = 'auto'; themeSel.onchange();`); await wait(900);
  await w.loadURL(BASE + '/?quiet&auto'); check(await is(`app.classList.contains('on')`), 'signed on again'); await wait(600);
  for (const [t, n] of [['2027-01-15T01:59:30Z', false], ['2027-01-15T02:00:10Z', true], ['2027-01-15T14:59:30Z', true], ['2027-01-15T15:00:10Z', false], ['2027-07-15T00:59:30Z', false], ['2027-07-15T01:00:10Z', true], ['2027-07-15T14:00:10Z', false]])
    check(await js(`window.RealDate ||= Date; const R = window.RealDate; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super('${t}'); } }; document.dispatchEvent(new Event('visibilitychange')); const r = ${on}; window.Date = R; return r === ${n};`), `Auto at ${t}: ${n ? 'night' : 'day'}`);
  await js(`AeroNight.theme('dark');`); check(await is(on), 'dark again');
  check(await js(`const g = document.getElementById('galaxy'); g.classList.add('on'); await new Promise(r => setTimeout(r, 60)); const a = ${on}; g.classList.remove('on'); await new Promise(r => setTimeout(r, 60)); return !a && ${on};`), 'Star Colonies keeps its own look');
  for (const c of ['phone', 'dc']) check(await js(`const h = document.documentElement; h.classList.add('${c}'); await new Promise(r => setTimeout(r, 60)); const a = ${on}; h.classList.remove('${c}'); await new Promise(r => setTimeout(r, 60)); return !a && ${on};`), c === 'phone' ? 'not on phones' : 'not in the admin’s layout');
  await js(`AeroDCHooks.S.settings.prefs.theme = 'dark'; await aeroApi('settings', { settings: AeroDCHooks.S.settings });`);

  // ---------- at night ----------
  await w.loadURL(BASE + '/?quiet'); check(await js(`return ${on} && [...document.styleSheets].some(s => /night\\.css/.test(s.href));`), 'the page starts dark'); check(await is(`app.classList.contains('on')`), 'and signs on'); await wait(900); await closeAll();
  const bright = [];
  async function look(name) {
    const p = await shot(name), { width: W, height: H } = p.getSize(), px = p.toBitmap(), real = Math.round(Math.sqrt(px.length / 4 / (W * H))) || 1, RW = W * real, words = await js(WORDS);
    if (!Array.isArray(words)) return check(words, name + ': could not read the words');
    const at = (x, y) => { const i = (Math.round(y * real) * RW + Math.round(x * real)) * 4; return [px[i + 2], px[i + 1], px[i]]; };
    const poor = [];
    for (const q of words) {
      const [x, y, ww, h] = q.r, n = new Map(); // the colour most of its box has: the ground
      for (let j = 1; j < h - 1; j++) for (let i = 0; i < ww; i++) { const c = at(Math.min(W - 1, x + i), Math.min(H - 1, y + j)); if (c[0] === undefined) continue; const k = c.map(v => v >> 3).join(); const o = n.get(k); if (o) o[0]++; else n.set(k, [1, c]); }
      const g = [...n.values()].sort((a, b) => b[0] - a[0])[0]; if (!g) continue;
      const c = C.parse(q.c); if (!c) continue; const a = c[3] * q.op, k = C.contrast(c.slice(0, 3).map((v, i) => v * a + g[1][i] * (1 - a)), g[1]);
      const need = q.off || q.op < 1 || q.size >= 24 || (q.bold && q.size >= 18.6) ? 3 : 4.5; if (k < need) poor.push(`${k.toFixed(1)} "${q.t}" ${q.c} on ${g[1].join()} ${q.who}`);
    }
    check(!poor.length, `${name}: all ${words.length} words can be read`, poor.slice(0, 12));
    // no big white patch left behind
    const wins = await js(`return [...document.querySelectorAll('.float, #app > .col.win, #app > .stack > .win')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.win || e.querySelector('.titlebar')?.textContent.trim().slice(0, 20), Math.max(0, r.left), Math.max(0, r.top), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)]; });`);
    for (const [n, l, t, r, b] of wins) { let s = 0, f = 0; for (let y = t; y < b; y += 3) for (let x = l; x < r; x += 3) { const c = at(Math.min(W - 1, x), Math.min(H - 1, y)); s++; if (c[0] > 190 && c[1] > 190 && c[2] > 190) f++; } if (f / s > .12) bright.push(`${name}/${n} ${Math.round(f / s * 100)}%`); }
  }
  await as('Mina', { type: 'say', text: 'good evening everyone', style: { color: '#101010', bg: '#fff6a8', size: 'm', font: 'Segoe UI' } }); await as('Mina', { type: 'say', text: 'dark blue words', style: { color: '#000080', size: 'm', font: 'Segoe UI' } });
  await as('Mina', { type: 'poll', text: 'Movie? | Yes | No' }); await js(`msgIn.value = 'hi @Mina, see https://example.com :)'; sendBtn.click();`); await as('Mina', { type: 'dm', to: 'Nova', text: 'are you there?' }); await wait(900);
  await look('01-main');
  await closeAll(); await js(`document.querySelector('#fmtBar button[title=Emoji]').click();`); await look('02-emoji'); await menuOf('mina'); await look('03-menu'); await closeAll();
  await js(`prefsBtn.click();`); await wait(400); for (const t of ['profile', 'away', 'sounds', 'pounce', 'privacy', 'general', 'account']) { await js(`document.querySelector('.tab[data-t=${t}]').click();`); await look('04-prefs-' + t); } await closeAll();
  const K = 'AeroDCHooks'; let i = 5;
  for (const [n, open] of [['info', `${K}.openInfo('Mina')`], ['directory', `${K}.openDirectory()`], ['friendinvite', `${K}.openFriendInvite()`], ['invite', `${K}.openInvite()`], ['search', `${K}.openSearch()`], ['newgroup', `${K}.newGroup()`], ['addfriend', `${K}.addFriendAsk()`], ['admin', `adminBtn.click()`], ['petshop', `${K}.openShop('pet')`], ['pet', `${K}.openCare()`], ['requests', `${K}.joinRoom('Requests')`], ['whatsnew', `${K}.showWhatsNew([{ id: 'x', at: Date.now(), icon: '🌙', title: 'Night', points: ['One', 'Two'] }])`], ['dm', `${K}.writeDM('Mina')`]]) {
    await js(`${open}; return 1;`); check(await is(`document.querySelector('.float')`), `${n} opens`); await wait(500); await look(String(i++).padStart(2, '0') + '-' + n); await closeAll();
  }
  await js(`${K}.writeDM('Mina');`); await wait(300); await js(`const f = document.querySelector('.win.dm form'), t = f.querySelector('input[type=text]'); t.value = 'yes, hello'; f.requestSubmit();`); await wait(600); await look('20-dm-sent'); await closeAll();
  await js(`AeroDCHooks.toast('Something happened.'); AeroDCHooks.toast('Something went wrong.', { err: true });`); await look('21-toasts'); await closeAll();
  check(!bright.length, 'no window is still bright', bright);
  await js(`signOffBtn.click();`); await wait(900); await js(`document.querySelectorAll('.float .btn').forEach(b => /Sign Off|Yes|OK/i.test(b.textContent) && b.click());`); if (await is(`getComputedStyle(signon).display !== 'none' && signon.offsetWidth`) === true) await look('22-signon');
  await w.loadURL(BASE + '/?quiet&day'); await wait(400); check(await js(`return !${on};`), '?day wins over the setting');
  check(!errors.length, 'no console errors', errors.slice(0, 5)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); app.exit(bad ? 1 : 0);
});
