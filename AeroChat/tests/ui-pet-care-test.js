// The pet's card and the pets in the chat (stage 22), in the real page with two people. Port 8834, throwaway data.
process.env.AEROCHAT_PET_STAGE = '23'; // these check stage 22 and 22b as they were; stage 23 has its own test
process.env.PORT = '8834';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uipet');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), errors = [], fails = [];
const check = (n, c, x = '') => { if (!c) fails.push(n); console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + JSON.stringify(x)}`); };
const H = P.HOUR;
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  async function open(name, url = '?quiet') {
    const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'pet' + name } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`[${name}] ${e.message} (line ${e.lineNumber})`); });
    const u = { w, name };
    u.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r, '<<', code.trim().slice(0, 90)); return r; });
    u.until = async (code, ms = 5000) => { const t = Date.now(); let r; while (!(r = await u.js(`return (${code});`)) && Date.now() - t < ms) await wait(60); return r; };
    u.shot = async n => { await wait(250); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    u.say = t => u.js(`msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`);
    u.shut = () => u.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    u.card = async () => { await u.shut(); await u.until(`document.querySelector('#ccPocket .cc-more')`); await u.js(`document.querySelector('#ccPocket .cc-more').click();`); await u.until(`!!document.querySelector('.care-top')`); await wait(200); };
    u.btn = t => u.js(`const b = [...document.querySelectorAll('.float .btn')].find(x => x.textContent.includes(${JSON.stringify(t)})); if (!b) return 'STEPERR: no button'; b.click(); await new Promise(r => setTimeout(r, 300)); return (document.querySelector('.care-msg') || {}).textContent || '';`);
    u.text = () => u.js(`return document.querySelector('.care-top') ? document.querySelector('.care-top').closest('.body').textContent : '';`);
    await w.loadURL('http://127.0.0.1:8834/' + url); await u.until(`!!document.getElementById('modeBtn')`);
    await u.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await u.until(`document.getElementById('app').classList.contains('on') && document.querySelector('#petStrip .cp')`); await wait(500); await u.shut();
    u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life; u.s = [...chat._sessions.values()].find(s => s.key === name.toLowerCase());
    return u;
  }
  const a = await open('Asteroia');
  a.life().born = Date.now(); await a.card(); let t = await a.text(); check('the egg card', /hatches in/.test(t), t);
  let L = a.life(); L.born -= 30 * H; L.food = 40; L.fun = 60; L.poops = 1; L.poopAt = Date.now(); L.energy = 90; L.nextPoop = Date.now() + 9 * H;
  await a.card(); t = await a.text();
  check('the surprise: a personality', /Surprise!/.test(t) && /still a secret/.test(t)); check('no chores left', !/Scold|Lights|Daycare|Weight|Discipline|mistakes|Health/.test(t));
  await a.shot('pet-1-card'); await a.btn('Aww!'); check('shown once', !L.surprise && !/Surprise!/.test(await a.text()));
  const fav = P.CATALOG.foods[L.tastes.fav[0]]; let m = await a.btn(fav.name); check('a favorite is found and noted', /LOVES/.test(m) && (await a.text()).includes('Favorite foods: ' + fav.name), m);
  m = await a.btn(P.CATALOG.toys[L.tastes.toy].name); check('its favorite toy too', /favorite toy/.test(m), m);
  m = await a.btn('Clean'); check('clean', /All clean/.test(m)); await a.btn('Guessing'); for (let i = 0; i < 5; i++) m = await a.btn(i % 2 ? 'Right' : 'Left'); check('the guessing game ends', /\/5/.test(m), m);
  L.sick = 1; L.sickAt = Date.now(); await a.card(); m = await a.btn('Medicine'); check('one dose', /better/.test(m) && !L.sick, m);
  L.asleep = true; L.upUntil = 0; await a.js(`return 1`); const oldNight = L.energy; L.energy = 20; await a.card(); t = await a.text(); if (L.asleep) { m = await a.btn('Wake'); check('wake up', /waves/.test(m), m); } L.energy = oldNight;

  // ----- the strip -----
  await a.shut(); const b = await open('SkyDreamer', '?quiet&classic'); L = b.life(); L.born -= 30 * H; L.surprise = false; b.acc.eco.pet.species = 'starling'; b.acc.eco.pet.color = 'sunset';
  await b.js(`petName.click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('.float input').value = 'Comet'; [...document.querySelectorAll('.float .btn')].find(x => x.textContent === 'OK').click();`);
  const at = (n, sel = '') => `document.querySelector('#petStrip .cp[title*="${n}"]${sel}')`;
  check('both pets sit above the message box', await a.until(`document.querySelectorAll('#petStrip .cp').length === 2 && !!${at('Comet')}`));
  check('the strip is between the log and the box', await a.js(`const r = id => document.getElementById(id).getBoundingClientRect(); return r('log').bottom <= r('petStrip').top + 1 && r('petStrip').bottom <= r('typing').top + 1 && r('petStrip').height > 50;`));
  await b.js(`msgIn.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));`);
  check('hops while its owner types', await a.until(`!!${at('Comet', ' .cp-hop')}`) && await b.js(`return !!${at('Comet', ' .cp-hop')};`));
  await b.say('/me dances under the stars'); check('/me dances: it dances', await a.until(`!!${at('Comet', ' .cp-dance')}`)); await wait(300); await a.shot('pet-2-dance');
  let seen = ''; for (let i = 0; i < 24 && !(seen.includes('cheer') && seen.includes('hide')); i++) { await b.say('//roll -dice1 -sides99'); await wait(350); seen += await a.js(`const c = ${at('Comet', ' .cp-act')}; return c ? c.className + ' ' : '';`); if (i % 7 === 6) await wait(3500); }
  check('cheers on a high roll, hides on a low one', seen.includes('cheer') && seen.includes('hide'), seen);
  // pat and snack by clicking a friend's pet
  const click = async label => { await a.js(`${at('Comet')}.click();`); await wait(150); return a.js(`const i = [...document.querySelectorAll('.menu button')].find(x => x.textContent.includes(${JSON.stringify(label)})); if (!i) return 'STEPERR: no menu item'; i.click();`); };
  await click('Pat Comet'); check('a pat: the owner sees who', await b.until(`(${at('Comet', ' .cp-say')} || {}).textContent === '💖 Asteroia'`));
  const lines = await b.js(`return document.querySelectorAll('#log .line').length;`);
  await click('a snack'); check('a snack from a friend', await b.until(`/from Asteroia/.test((${at('Comet', ' .cp-say')} || {}).textContent)`)); await b.shot('pet-3-snack-classic');
  await click('a snack'); check('one a day', await a.until(`/already gave Comet a snack/.test(document.body.textContent)`)); check('nothing in the message log', await b.js(`return document.querySelectorAll('#log .line').length;`) === lines);
  await b.card(); t = await b.text(); check('the card lists visitors', /Visitors: Asteroia threw/.test(t), t.slice(-200)); await b.shot('pet-4-card-classic'); await b.shut();
  // away, and the one note a day
  await b.js(`statusSel.value = 'away'; statusSel.dispatchEvent(new Event('change'));`); await wait(300); await b.js(`const x = [...document.querySelectorAll('.float .btn')].find(x => /away/i.test(x.textContent)); if (x) x.click();`);
  check('naps when its owner is away', await a.until(`/napping/.test((${at('Comet')} || {}).title) && !!${at('Comet', ' .cp-z')}`)); await b.shut();
  a.life().sick = 0; a.life().food = a.life().fun = 90; chat._petMinute(); check('one friendly note', await a.until(`/found something to show you/.test(document.body.textContent)`));
  await a.card(); await a.btn('Look'); check('and it shows you', !a.life().show);
  // the off switch, kept
  await a.shut(); await a.js(`prefsBtn.click(); [...document.querySelectorAll('.float .tab')].find(x => x.dataset.t === 'general').click(); petsInChatIn.click();`);
  check('off switch', await a.js(`return petStrip.style.display === 'none' && !document.querySelector('#petStrip .cp');`)); await wait(800); check('and it is saved', a.acc.settings.prefs.petsInChat === false);
  await a.js(`petsInChatIn.click();`); check('back on', await a.js(`return document.querySelectorAll('#petStrip .cp').length;`) === 2); await a.shut();
  // a crowd: only eight, always your own
  const http = require('http');
  const post = (p, body) => new Promise(res => { const q = http.request({ host: '127.0.0.1', port: 8834, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d ? JSON.parse(d) : null)); }); q.end(JSON.stringify(body)); });
  const crowd = []; for (let i = 0; i < 9; i++) { const s = (await post('/login', { name: 'Guest' + 'ABCDEFGHI'[i], password: 'pw1234', create: true })).session; http.get({ host: '127.0.0.1', port: 8834, path: '/events?s=' + s }, r => r.resume()); await wait(60); crowd.push(s); }
  for (const s of crowd) { await post('/api', { s, type: 'say', text: 'hi' }); await wait(20); }
  check('eight at most, yours included', await a.until(`document.querySelectorAll('#petStrip .cp').length === 8 && !!document.querySelector('#petStrip .cp[title*="your pet"]') && !${at('Comet')}`)); await wait(900); await a.shot('pet-5-crowd');
  check('nothing runs over the side', await a.js(`const s = petStrip.getBoundingClientRect(); return [...document.querySelectorAll('#petStrip .cp')].every(c => c.getBoundingClientRect().right <= s.right + 1);`));
  // a pet that died under the old rules
  L = a.life(); L.dead = { at: Date.now() - 50 * H, cause: 'hunger' }; await a.card(); await a.shot('pet-6-back'); m = await a.btn('Bring'); check('it comes home', /back from the Star Garden/.test(m) && !a.life().dead, m);
  t = await a.text(); check('no null or undefined on the card', !/null|undefined|NaN/.test(t), t);
  check('no console errors', !errors.length, errors); console.log(fails.length ? `${fails.length} FAILURES` : 'ALL PASS'); app.exit(fails.length ? 1 : 0);
});
