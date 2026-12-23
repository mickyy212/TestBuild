// Stage 37 on screen, on a phone and in a PC window: 100 shares, buying, buying back, and a CEO offering shares for a resource. Rules: civ-shares-test.js. Port 8876.
process.env.PORT = '8876'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'boss';
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uishares'); fs.rmSync(DATA, { recursive: true, force: true });
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
const civ = require('../civ.js'); const chat = require('../server.js'), B = 'http://127.0.0.1:8876', errors = [];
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
    const shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `shares-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
    await w.loadURL(B + '/?quiet'); await until(`document.getElementById('signonBtn')`);
    return { w, js, until, shot };
  };
  const signUp = (p, n) => p.js(`modeBtn.click(); nameIn.value='${n}'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`).then(() => p.until(`app.classList.contains('on') && document.querySelector('#rooms li')`));
  const closeAll = p => p.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const p = await open('p41', { width: 392, height: 850 }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148');
  await p.js(`localStorage.phoneInstallSeen = '1'; localStorage.pushAsked = '1';`);
  check(await signUp(p, 'Nova'), 'phone signs on'); await wait(1200); await closeAll(p);
  // an iPhone's keyboard: the page keeps its size, only the visible part gets smaller and slides down
  const keyboard = (h, top) => p.js(`const v = visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => ${h} }); Object.defineProperty(v, 'offsetTop', { configurable: true, get: () => ${top} }); v.dispatchEvent(new Event('resize'));`);
  const lines = (log, box, sel) => p.js(`const top = visualViewport.offsetTop, end = top + visualViewport.height, L = document.querySelector('${log}').getBoundingClientRect(), b = document.querySelector('${box}').getBoundingClientRect(), all = [...document.querySelectorAll('${log} ${sel}')];
    const seen = all.filter(x => { const r = x.getBoundingClientRect(); return r.top >= Math.max(top, L.top) - 1 && r.bottom <= Math.min(end, L.bottom) + 1; });
    return { n: seen.length, last: seen.at(-1) === all.at(-1), box: b.top >= top && b.bottom <= end + 1 };`);
  const H = 3600000, lush = ['dome', 'solar', 'market', 'lab', 'spaceport', 'oxygen', 'water', 'climate', 'farm', 'park'];
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' }); civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'ocean', name: 'Orinport' });
  const W = civ._world(), E = civ._exch(), P = W.players; W.nextEventAt = Date.now() + 99 * H; E.warNext = 999; for (const i in W.light.start) W.light.start[i] = Date.now() - 900 * H;
  for (const k of ['nova', 'orin']) { const c = W.planets[P[k].home].colony; c.buildings = lush.map((kind, i) => ({ id: 'q' + i, kind, level: 5, done: null, started: Date.now(), dep: null })); c.pop = 60; c.t = c.lastInv = Date.now(); Object.assign(P[k].res, { money: 300000, metal: 1e5, titanium: 9000, science: 1e5, crystal: 9000 }); }
  civ.tick(); const ai = () => Object.values(E.biz).find(b => !b.owner).id, start = (k, n, name) => civ.api(k, n, { type: 'civ.bizstart', planet: P[k].home, name, kind: 'lab', target: ai() });
  start('nova', 'Nova', 'Nova Labs'); start('orin', 'Orin', 'Orin Labs'); const by = n => Object.values(E.biz).find(b => b.name === n), nl = by('Nova Labs'), ol = by('Orin Labs'); check(!!nl && !!ol, 'two player businesses');
  civ.api('orin', 'Orin', { type: 'civ.extrade', biz: nl.id, n: 12 }); civ.api('orin', 'Orin', { type: 'civ.extrade', biz: ol.id, n: 10 });
  const sh = (k, b) => ((P[k].ex || {}).held[b.id] || 0) / 10, ship = (k, id) => P[k].ships.push({ id, cls: 'tourist', name: id, lvl: 1, hp: 999, hpT: Date.now(), at: P[k].home, owner: k, mission: null, paint: 'aqua' }); ship('nova', 'Liner'); ship('orin', 'OLiner');
  civ.api('orin', 'Orin', { type: 'civ.bizceo', biz: ol.id, ship: 'OLiner', planet: P.nova.home, kind: 'swap', shares: 4, res: 'titanium', amt: 300 }); { const s = P.orin.ships.find(x => x.id === 'OLiner'); s.mission.arrive = Date.now() - 1; Object.values(E.pitch)[0].opens = Date.now() - 1; civ.tick(); }
  await p.js(`localStorage.cvTips = 'off'; coloniesBtn.click();`); await p.until(`document.getElementById('ciHub')`); await p.js(`ciHub.click();`); await p.until(`document.querySelector('.cv-hub')`);
  const tab = t => p.js(`[...document.querySelectorAll('.cv-hub > .tabs .tab')].find(b => b.textContent.includes('${t}')).click();`), row = b => `.cv-tick[data-biz="${b.id}"]`;
  const wide = () => p.js(`return [...document.querySelectorAll('.cv-hub .btn, .cv-hub input, .cv-hub select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.tabs, table') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className + ':' + e.textContent.slice(0, 20)).join(' | ');`);
  const see = (sel, n) => p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'start' });`).then(() => p.shot(n));
  await tab('Exchange'); check(await p.until(`document.querySelector('${row(nl)}')`), 'the Exchange opens'); await p.js(`document.querySelectorAll('.cv-tutmenu .xbtn').forEach(b => b.click());`);
  let t = await p.js(`return document.querySelector('${row(nl)}').innerText;`); check(/88 of 100 shares left/.test(t) && /each pays 🪙 80 a day/.test(t.replace(/\s+/g, ' ')) || /88 of 100 shares left/.test(t) && /80 a day/.test(t), 'my business shows its shares: ' + t.replace(/\s+/g, ' ').slice(0, 220)); check(!/undefined|NaN|null/.test(await p.js(`return document.querySelector('.cv-hub').innerText;`)), 'no broken texts');
  check(await p.js(`const r = document.querySelector('${row(nl)}'), k = r.querySelector('.cv-ceokind'), o = v => k.querySelector('option[value=' + v + ']'); r.querySelector('.cv-ceosend').open = true; k.value = 'new'; k.dispatchEvent(new Event('change')); return o('swap').disabled && /you hold none/.test(o('swap').textContent) && !o('new').disabled && r.querySelector('.cv-swapn').max === '88' && r.querySelector('.cv-swapform').offsetWidth > 0;`), 'without shares of my own, I can offer the 88 unsold ones'); check(!await wide(), 'the form fits'); await see(row(nl) + ' .cv-ceosend', 'phone-unsold');
  await p.js(`const r = document.querySelector('${row(nl)}'), q = r.querySelector('.act .cv-qty'); q.value = 20; [...r.querySelectorAll('.act .btn')].find(b => b.textContent === 'Buy').click();`); await wait(1000); check(sh('nova', nl) === 20, 'buying 20 of my own shares'); check(!await wide(), 'phone: it fits ' + await wide()); check(await p.js(`const b = document.querySelector('.cv-bback .btn').getBoundingClientRect(), h = document.querySelector('.cv-holders').getBoundingClientRect(); return b.width > 30 && b.right <= h.right;`), 'phone: the buy-back button is on screen'); await see(row(nl), 'phone-row');
  await p.js(`const c = document.querySelector('.cv-holders .cv-bback'), q = c.querySelector('input'); q.value = 2; q.dispatchEvent(new Event('input')); c.querySelector('.btn').click();`); await wait(1000); check(sh('nova', nl) === 22 && sh('orin', nl) === 10, 'buying 2 back from Orin');
  await p.js(`const f = document.querySelector('.cv-ceo .cv-deal[data-biz]'), k = f.querySelector('.cv-ceokind'); k.value = 'swap'; k.dispatchEvent(new Event('change')); f.querySelector('.cv-swapn').value = 3; f.querySelector('.cv-swapamt').value = 250; f.querySelector('.cv-swapres').value = 'crystal';`); check(!await wide(), 'phone: the CEO form fits ' + await wide()); await see('.cv-ceo', 'phone-ceo');
  await p.js(`[...document.querySelectorAll('.cv-ceo .btn')].find(b => /Send the CEO/.test(b.textContent)).click();`); await wait(1000); const q = Object.values(E.pitch).find(x => x.owner === 'nova'); check(q && q.swap.n === 3 && q.swap.res === 'crystal' && q.swap.amt === 250, 'the CEO leaves with the offer');
  t = await p.js(`return document.querySelector('${row(nl)}').innerText;`); check(/Recall the offer/.test(t) && /3 shares/.test(t), 'my offer shows under my business, with Recall'); await see(row(nl), 'phone-recall');
  await p.js(`document.querySelector('${row(nl)} .recall').click();`); await wait(1000); check(q.done === 'recalled' && !await p.js(`return !!document.querySelector('.recall');`), 'the offer is recalled'); t = await p.js(`return document.querySelector('${row(nl)} .cv-homeward').innerText;`); check(/flying home and (lands in|is about)/.test(t) && /called the offer back/.test(t), 'it says when the CEO lands: ' + t); await see(row(nl) + ' .cv-homeward', 'phone-homeward');
  t = await p.js(`return document.querySelector('${row(ol)} .cv-offer').innerText;`); check(/4 of their own shares/.test(t) && /Take it/.test(t) && /Decline/.test(t), 'an offer for me shows under its business: ' + t.slice(0, 120)); check(!await wide(), 'and it fits'); await see(row(ol) + ' .cv-offer', 'phone-offer-row');
  await p.js(`[...document.querySelectorAll('.cv-ceo .btn')].find(b => /Go and see/.test(b.textContent)).click();`); check(await p.until(`document.querySelector('.cv-ceo-pop .cv-swap')`), 'an offer opens on the phone'); await p.shot('phone-offer');
  await p.js(`document.querySelector('.cv-ceo-pop .yes').click();`); await wait(1000); check(sh('nova', ol) === 4 && !await p.js(`return !!document.querySelector('.cv-ceo-pop');`), 'and can be taken: 4 shares for Titanium');
  const d = await open('p37d', { width: 1280, height: 800 }); await d.js(`modeBtn.click;nameIn.value='Nova'; pwIn.value='bubbles1'; signonBtn.click();`); await d.until(`app.classList.contains('on') && document.querySelector('#rooms li')`); await wait(1000); await closeAll(d);
  nl.moves = [{ f: 1.06 ** (1 / 18), left: 18, n: 20, size: 1 }]; await d.js(`localStorage.cvTips = 'off'; coloniesBtn.click();`); await d.until(`document.querySelector('.cv-nav .btn')`); await d.js(`[...document.querySelectorAll('.cv-nav .btn')].find(b => b.textContent.includes('Hub')).click();`); await d.until(`document.querySelector('.cv-hub .tab')`); await d.js(`[...document.querySelectorAll('.cv-hub .tab')].find(b => b.textContent.includes('Exchange')).click();`);
  check(await d.until(`document.querySelector('${row(nl)}')`) && /rises about 6% over 3 days/.test(await d.js(`return document.querySelector('${row(nl)}').innerText;`)), 'PC: it says where the price is going'); await d.js(`document.querySelectorAll('.cv-tutmenu .xbtn').forEach(b => b.click()); document.querySelector('.cv-players').scrollIntoView();`); await d.shot('pc');
  check(!errors.length, 'no console errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); app.exit(fails ? 1 : 0);
});
