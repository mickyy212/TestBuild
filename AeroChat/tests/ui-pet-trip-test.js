// Adventures, the sticker book, pet friends and the adult forms (stage 22b), in the real page with two people. Port 8836, throwaway data.
process.env.AEROCHAT_PET_STAGE = '23'; // these check stage 22 and 22b as they were; stage 23 has its own test
process.env.PORT = '8836';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uitrip');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), errors = [], fails = [];
const check = (n, c, x = '') => { if (!c) fails.push(n); console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + JSON.stringify(x)}`); };
const H = P.HOUR;
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  async function open(name, url = '?quiet') {
    const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'trip' + name } });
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
    await w.loadURL('http://127.0.0.1:8836/' + url); await u.until(`!!document.getElementById('modeBtn')`);
    await u.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await u.until(`document.getElementById('app').classList.contains('on') && document.querySelector('#petStrip .cp')`); await wait(500); await u.shut();
    u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life; u.s = [...chat._sessions.values()].find(s => s.key === name.toLowerCase());
    return u;
  }
  const a = await open('Asteroia'), b = await open('SkyDreamer', '?quiet&classic'), D = 24 * H; let t, m, L = a.life(), M = b.life();
  for (const [l, age] of [[L, 30], [M, 300]]) { l.born -= age * H; l.surprise = false; l.nextPoop = Date.now() + 9 * H; l.food = 60; l.fun = 70; l.energy = 95; }
  a.acc.eco.pet.name = 'Mochi'; Object.assign(b.acc.eco.pet, { name: 'Comet', species: 'starling', color: 'gold' });
  Object.assign(M, { look: 'explorer', canGrow: false, bond: 16, stats: { speed: 6, brains: 1, charm: 0, strength: 1.5 } }); chat._petMinute();
  const http = require('http'), post = (u, data) => new Promise(res => { const id = [...chat._sessions.entries()].find(([, s]) => s === u.s)[0], q = http.request({ host: '127.0.0.1', port: 8836, path: '/api', method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => { r.resume(); r.on('end', () => res(r.statusCode)); }); q.end(JSON.stringify({ s: id, ...data })); });
  check('they are friends', await post(a, { type: 'friend', action: 'request', name: 'SkyDreamer' }) === 200 && await post(b, { type: 'friend', action: 'accept', name: 'Asteroia' }) === 200); await wait(300);
  const at = (n, sel = '') => `document.querySelector('#petStrip .cp[title*="${n}"]${sel}')`, ask = async (u, n, label) => { await u.js(`${at(n)}.click();`); await wait(150); return u.js(`const i = [...document.querySelectorAll('.menu button')].find(x => x.textContent.includes(${JSON.stringify(label)})); if (!i) return 'none'; i.click(); return 'ok';`); };

  await a.card(); t = await a.text(); check('the card has stats, an adventure button and the book', /Adventure/.test(t) && /Sticker book 0\/40/.test(t) && /Speed/.test(t) && /Friendship: level/.test(t) && /Growing toward/.test(t), t.slice(0, 300)); await a.shot('trip-1-card');
  m = await a.btn(P.CATALOG.foods[L.tastes.hate === 'soup' ? 'berries' : 'soup'].name); check('food raises a stat', /brains/.test(m) && L.stats.brains > 0, m);
  // ask along, say yes
  await a.shut(); check('ask in the menu', await ask(a, 'Comet', 'along on adventures') === 'ok'); await b.card(); t = await b.text(); check('the question is on the friend’s card', /May Comet travel with Mochi/.test(t), t.slice(0, 200)); await b.btn('Yes'); check('yes', P.mayJoin(a.acc.eco.pet, 'skydreamer'));
  check('the form is on the card', /Explorer/.test(await b.text()) && /show(s)? off/.test(await b.text())); await b.shot('trip-2-explorer-classic');
  // plan and go
  await a.card(); await a.btn('Adventure'); await a.btn('Space'); await a.btn('8 hours'); await a.btn('Comet'); await a.shot('trip-3-plan'); m = await a.btn('Send'); check('off together', /is off/.test(m) && L.trip && L.trip.h === 8 && L.trip.place === 'space' && M.trip, m);
  t = await a.text(); check('the card says when it’s back', /Back in (7h 5\dm|8h 0m)/.test(t) && /with Comet/.test(t) && !/Guessing/.test(t), t); await a.shot('trip-4-away');
  check('the strip shows two empty spots', await b.until(`document.querySelectorAll('#petStrip .cp-gone').length === 2`)); check('no pat in the menu', /none/.test(await ask(b, 'Mochi', 'Pat Mochi'))); await b.js(`document.body.click();`);
  for (const l of [L, M]) { l.trip.from -= 8 * H; l.trip.until -= 8 * H; } chat._petMinute();
  check('back in the strip', await a.until(`!document.querySelector('#petStrip .cp-gone')`)); check('it waits on the card', await a.until(`/is back from/.test(document.querySelector('.care-top').closest('.body').textContent)`));
  L.back.find = { kind: 'sticker', key: 'ringed' }; m = await a.btn('Unpack'); t = await a.text(); check('story and find', /New sticker: Ringed planet/.test(m) && await a.js(`return !!document.querySelector('.care-story .big');`) && /Comet/.test(t), m); await a.shot('trip-5-found');
  // the book
  a.acc.eco.pet.book.push('shell', 'crab', 'owl', 'pizza', 'unicorn', 'moon', 'goat'); a.acc.eco.pet.crumbs = 5; await a.btn('Sticker book'); check('the book: 8 of 40, missing ones can be picked', await a.js(`return document.querySelectorAll('.book-st').length === 40 && document.querySelectorAll('.book-st.no.can').length === 32;`)); await a.shot('trip-6-book');
  await a.js(`document.querySelector('.book-st.no.can').click();`); check('five crumbs take one', await a.until(`document.querySelectorAll('.book-st:not(.no)').length === 9 && !document.querySelector('.book-st.can')`) && a.acc.eco.pet.crumbs === 0); await a.btn('Back'); check('back to the card', /Guessing/.test(await a.text()));
  // an adult from before grows
  Object.assign(L, { born: Date.now() - 20 * D, look: '', canGrow: true, keepForm: true, form: 'scruffy', bond: 9 }); L.stats = { speed: 0, brains: 5, charm: 0, strength: 0 }; L.did.trip = 0; L.did.play = 5; await a.card(); await a.btn('Grow into'); t = await a.text(); check('it says what it would become', /Gamer/.test(t)); await a.btn('Yes, become'); check('it grew', L.look === 'gamer' && /Gamer/.test(await a.text())); await a.shut();
  // tricks and best friends
  L.pals = [{ k: 'skydreamer', g: M.gen, n: 9, day: '', trip: '' }]; M.pals = [{ k: 'asteroia', g: L.gen, n: 9, day: '', trip: '' }]; L.sick = M.sick = 0; chat._petMinute(); await wait(200);
  await b.say('/me spins around'); check('friendship unlocks a spin', await a.until(`!!${at('Comet', ' .cp-spin')}`)); await a.say('/me spins'); await wait(300); check('not yet for a level 3 that isn’t there', P.bondLevel(L.bond) >= 3 ? true : !(await a.js(`return !!${at('Mochi', ' .cp-spin')};`)));
  await wait(1900); await b.say('/me shows off'); check('the form’s own trick', await a.until(`!!${at('Comet', ' .cp-bit')}`)); await wait(250); await a.shot('trip-7-trick'); await b.shot('trip-8-classic');
  check('each form has its habit', await a.js(`return getComputedStyle(document.querySelector('#petStrip .pet-anim.f-gamer > *')).animationName;`) === 'idGamer');
  await a.card(); t = await a.text(); check('no null or undefined on the card', !/null|undefined|NaN|\[object/.test(t), t); await a.shot('trip-9-card');
  check('nothing sticks out of the card', await a.js(`const w = document.querySelector('.care-top').closest('.body'); return w.scrollWidth <= w.clientWidth + 1;`));
  check('no console errors', !errors.length, errors); console.log(fails.length ? `${fails.length} FAILURES` : 'ALL PASS'); app.exit(fails.length ? 1 : 0);
});
