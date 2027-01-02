// Stage 23 (CFG.stage 24) in the real page with two people: the two mini-games, a race, the room pet in the Lobby, an egg. Port 8839, throwaway data.
process.env.PORT = '8839';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uitogether');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), errors = [], fails = [];
const check = (n, c, x = '') => { if (!c) fails.push(n); console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + JSON.stringify(x)}`); };
const H = P.HOUR, D = 24 * H;
// shorter games and races, so the test doesn't wait; the rules themselves are checked in pet-together-test
Object.assign(P.CFG.bubbles, { sec: 4, n: 6, win: 3, early: 2 }); Object.assign(P.CFG.pattern, { win: 4 }); Object.assign(P.CFG.race, { joinSec: 2.5, runSec: 3 });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  async function open(name, url = '?quiet') {
    const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'tog' + name } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`[${name}] ${e.message} (line ${e.lineNumber})`); });
    const u = { w, name };
    u.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r, '<<', code.trim().slice(0, 90)); return r; });
    u.until = async (code, ms = 5000) => { const t = Date.now(); let r; while (!(r = await u.js(`return (${code});`)) && Date.now() - t < ms) await wait(60); return r; };
    u.shot = async n => { await wait(250); fs.writeFileSync(path.join(OUT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    u.say = t => u.js(`msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`);
    u.shut = () => u.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    u.card = async () => { await u.shut(); await u.until(`document.querySelector('#ccPocket .cc-more')`); await u.js(`document.querySelector('#ccPocket .cc-more').click();`); await u.until(`!!document.querySelector('.care-top')`); await wait(200); };
    u.btn = t => u.js(`const b = [...document.querySelectorAll('.float .btn')].find(x => x.textContent.includes(${JSON.stringify(t)}) && !x.disabled); if (!b) return 'STEPERR: no button'; b.click(); await new Promise(r => setTimeout(r, 300)); return (document.querySelector('.float .care-msg') || {}).textContent || '';`);
    u.text = sel => u.js(`const b = document.querySelector(${JSON.stringify(sel || '.care-top')}); return b ? b.closest('.body').textContent : '';`);
    await w.loadURL('http://127.0.0.1:8839/' + url); await u.until(`!!document.getElementById('modeBtn')`);
    await u.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await u.until(`document.getElementById('app').classList.contains('on') && document.querySelector('#petStrip .cp')`); await wait(500); await u.shut();
    u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life;
    const L = u.life(); L.born -= 12 * D; L.surprise = false; L.last = Date.now();
    return u;
  }
  const a = await open('Asteroia'), b = await open('SkyDreamer', '?quiet&classic');
  a.acc.eco.pet.name = 'Mochi'; b.acc.eco.pet.name = 'Comet'; chat._petMinute(); await wait(300);

  // ----- the room pet -----
  check('the Lobby has its own pet in the strip', await a.until(`!!document.querySelector('#petStrip .room-pet')`) && await b.until(`!!document.querySelector('#petStrip .room-pet')`));
  await a.js(`document.querySelector('#petStrip .room-pet').click();`); await a.until(`!!document.querySelector('.float .scrap')`);
  let m = await a.btn('Feed'); await a.until(`/munches/.test((document.querySelector('.float .care-msg') || {}).textContent)`); m = await a.text('.scrap'); check('anyone can feed it', /munches/.test(m) && /You fed it today/.test(m), m);
  check('the other person sees it eat', await b.until(`document.querySelector('#petStrip .room-pet .cp-act').classList.contains('cp-eat')`, 2000));
  const RS = chat._roomPet(); Object.assign(RS, { sick: true, sickAt: Date.now(), cure: [] });
  await a.shut(); await a.js(`document.querySelector('#petStrip .room-pet').click();`);
  check('it gets sick; only two people came today, so one helper is enough', await a.until(`/Help it feel better \\(0\\/1\\)/.test(document.querySelector('.float .scrap').closest('.body').textContent)`));
  await a.shot('together-1-roompet');
  m = await a.btn('Help it feel better'); check('one helper cures it, and the scrapbook says who', !RS.sick && /well again/.test(m) && /Asteroia made Pebble feel better/.test(await a.text('.scrap')), m);
  check('the other person sees it is well', await b.until(`!/sick/.test(document.querySelector('#petStrip .room-pet').title)`, 3000));
  await a.shut(); await b.shut();

  // ----- the two mini-games -----
  await a.card(); let t = await a.text();
  check('the guessing game is gone, the new games are there', !/Guessing/.test(t) && /Catch the bubbles/.test(t) && /Copy the pattern/.test(t) && /Games and races/.test(t), t);
  const pts = a.acc.eco.points;
  await a.btn('Catch the bubbles'); check('bubbles fall', await a.until(`document.querySelectorAll('.bub').length === 6`));
  await wait(1600); await a.shot('together-2-bubbles');
  await a.js(`document.querySelectorAll('.bub').forEach(b => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));`);
  check('caught ones pop', await a.js(`return document.querySelectorAll('.bub.pop').length;`) === 6 && /Caught 6/.test(await a.text()));
  check('a win, and Bubbles', await a.until(`/You won!/.test((document.querySelector('.float .care-msg') || {}).textContent)`, 9000) && a.acc.eco.points === pts + 3);
  await a.btn('Copy the pattern');
  const ready = n => a.until(`document.querySelectorAll('.pat-pad').length === 4 && !document.querySelector('.pat-pad').disabled && new RegExp('Your turn: ${n} colors').test(document.querySelector('.care-game').textContent)`, 9000);
  for (let round = 0; round < 2; round++) {
    check(`round ${round + 1}: the colors play, then it’s your turn`, await ready(3 + round));
    if (!round) await a.shot('together-3-pattern');
    await a.js(`const pads = document.querySelectorAll('.pat-pad'); for (const c of ${JSON.stringify((a.life().game || {}).seq || [])}) { pads[c].click(); await new Promise(r => setTimeout(r, 120)); }`); await wait(300);
  }
  await ready(5);
  await a.js(`document.querySelectorAll('.pat-pad')[${(((a.life().game || {}).seq || [0])[0] + 1) % 4}].click();`);
  check('copy the pattern: right twice, then a slip, is still a win', await a.until(`/You won!/.test((document.querySelector('.float .care-msg') || {}).textContent)`, 4000) && a.acc.eco.points === pts + 6);
  await a.shut();

  // ----- a race -----
  await a.say('/race'); check('a race starts, and nothing goes into the log', await b.until(`/race is starting/.test(raceBar.textContent)`) && !/race/i.test(await b.js(`return log.textContent;`)));
  await b.js(`[...raceBar.querySelectorAll('button')].find(x => x.textContent === 'Join').click();`);
  check('they run, side by side', await a.until(`raceBar.querySelectorAll('.rb-lane').length === 2`, 5000) && await b.until(`raceBar.querySelectorAll('.rb-lane').length === 2`, 1000));
  await wait(1500); await a.shot('together-4-race');
  check('someone wins', await a.until(`/wins!/.test(raceBar.textContent)`, 6000) && await b.until(`/wins!/.test(raceBar.textContent)`, 1000));

  // ----- an egg -----
  a.life().pals = [{ k: 'skydreamer', g: b.life().gen, n: 9 }]; b.life().pals = [{ k: 'asteroia', g: a.life().gen, n: 9 }];
  await a.card(); await a.shut(); // fresh card data: best friends
  await a.js(`[...document.querySelectorAll('#petStrip .cp')].find(c => /SkyDreamer’s pet/.test(c.title)).click();`);
  check('a best friend’s pet: ask for an egg', await a.until(`[...document.querySelectorAll('.menu button')].some(x => /Ask for an egg with Comet/.test(x.textContent))`));
  await a.js(`[...document.querySelectorAll('.menu button')].find(x => /Ask for an egg/.test(x.textContent)).click();`); await wait(300);
  check('asking alone changes nothing', !(a.life().memorial || []).length && !(b.life().memorial || []).length);
  await b.card(); check('the other owner sees the ask on the card', /could have an egg together/.test(await b.text()));
  await b.js(`[...document.querySelectorAll('.care-new')].find(x => /egg together/.test(x.textContent)).querySelector('.btn.green').click();`); await wait(400);
  check('both said yes: an egg each, and the first pets stay', a.life().memorial.length === 1 && b.life().memorial.length === 1 && a.acc.eco.pet.name === 'Mochi' && b.acc.eco.pet.name === 'Comet');
  await b.card(); t = await b.text(); check('the egg waits on the card, ready to switch', /an egg from Comet and Mochi/.test(t) && /Switch/.test(t), t);
  await b.js(`document.querySelector('.memorial').scrollIntoView();`); await b.shot('together-5-egg');
  check('no null or undefined on the card', !/null|undefined|NaN/.test(t), t);
  check('no console errors', !errors.length, errors); console.log(fails.length ? `${fails.length} FAILURES` : 'ALL PASS'); app.exit(fails.length ? 1 : 0);
});
