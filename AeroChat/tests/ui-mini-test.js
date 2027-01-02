// Stage 41 on an iPhone-sized screen: the keyboard never hides the newest messages; Star Colonies as Home, Hub and Defense menus. Port 8875.
process.env.PORT = '8875'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'boss';
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uimini'); fs.rmSync(DATA, { recursive: true, force: true });
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
const civ = require('../civ.js'); const chat = require('../server.js'), B = 'http://127.0.0.1:8875', errors = [];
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
    const shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `s41-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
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
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session; http.get(`${B}/events?s=${bolt}`, r => r.resume()); await wait(300);
  const say = (t, d) => post('/api', { s: bolt, type: t, ...d });
  await say('friend', { action: 'request', name: 'Nova' }); await p.until(`[...document.querySelectorAll('#buddies .freq button')].length`); await p.js(`document.querySelector('#buddies .freq button').click();`); await wait(400);
  for (let i = 1; i <= 18; i++) { await say('dm', { to: 'Nova', text: 'message ' + i + (i % 4 ? '' : ', a longer one that needs a second line on a small screen') }); await wait(i % 6 ? 60 : 5200); }
  await p.js(`document.querySelector('[data-chat="f:bolt"]').click();`); await p.until(`document.querySelectorAll('.float.dm .imlog .line').length >= 18`); await wait(500);
  check(await p.js(`const l = document.querySelector('.float.dm .imlog'), i = document.querySelector('.float.dm form input[type=text]'); i.focus(); return l.querySelectorAll('.line').length === 18 && document.activeElement === i;`), '18 messages, typing'); await keyboard(470, 90); await wait(900);
  let r = await lines('.float.dm .imlog', '.float.dm form', '.line'); check(r.last && r.n >= 5 && r.box, 'DM with the keyboard open: newest message, at least 5, and the message box ' + JSON.stringify(r)); await p.shot('dm-kb');
  await say('dm', { to: 'Nova', text: 'one more' }); await wait(700); r = await lines('.float.dm .imlog', '.float.dm form', '.line'); check(r.last && r.box, 'a new message shows while typing');
  await p.js(`const l = document.querySelector('.float.dm .imlog'); l.scrollTop = 0; await new Promise(r => setTimeout(r, 200)); visualViewport.dispatchEvent(new Event('scroll'));`); await wait(300);
  check(await p.js(`return document.querySelector('.float.dm .imlog').scrollTop < 50;`), 'you can still scroll up while typing');
  await keyboard(850, 0); await p.js(`document.activeElement.blur();`); await wait(500);
  check(await p.js(`return !document.documentElement.classList.contains('kb') && document.querySelector('.float.dm .im-head').offsetHeight > 0 && document.querySelector('.float.dm').getBoundingClientRect().top === 0;`), 'keyboard closed: everything is back'); await closeAll(p);
  for (let i = 1; i <= 12; i++) { await say('say', { text: 'room line ' + i }); await wait(i % 6 ? 60 : 5200); }
  await p.js(`document.querySelector('[data-chat="r:Lobby"]').click();`); await wait(600); await p.js(`msgIn.focus();`); await keyboard(470, 90); await wait(900); r = await lines('#log', '.composer', '.line'); check(r.last && r.n >= 5 && r.box, 'room chat with the keyboard open ' + JSON.stringify(r)); await p.shot('room-kb');
  await p.js(`document.activeElement.blur();`); await keyboard(850, 0); await wait(400);
  // Star Colonies
  const fits = () => p.js(`const bad = [...document.querySelectorAll('#galaxy .btn, #galaxy .cv-prep, #galaxy .cv-sec, .checkin .btn, .checkin .card')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.tabs, .cv-res, table') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className + ':' + e.textContent.slice(0, 30)); return bad.join(' | ');`);
  // nothing in the resource row, the Hub tabs or a card may stick out of its box or the screen
  const inside = () => p.js(`const bad = []; for (const [box, sel] of [['#galaxy', '.cv-res .cv-chip, .cv-hub > .tabs .tab'], ['.cv-hub .cv-sec, .cv-hub .cv-order', '.btn, input, select']]) document.querySelectorAll(box).forEach(b => { const q = b.getBoundingClientRect(); b.querySelectorAll(sel).forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.left < q.left - 1 || r.right > Math.min(q.right, innerWidth) + 1)) bad.push(e.textContent.slice(0, 20) || e.tagName); }); }); return bad.join(' | ');`);
  const scenery = () => p.js(`return !!document.querySelector('.cv-scene, .cv-map, .cv-pl');`);
  await p.js(`coloniesBtn.click();`); check(await p.until(`document.getElementById('ciFound')`), 'no colony yet: pick a home world');
  await p.js(`ciFound.click();`); check(await p.until(`document.querySelector('.cv-found')`), 'the home worlds open'); await p.shot('found'); check(!await fits(), 'home worlds fit ' + await fits());
  await p.js(`document.querySelector('.cv-back').click();`);
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const W = civ._world(), pn = W.players.nova, home = W.planets[pn.home], H = 3600000;
  for (const i in W.light.start) W.light.start[i] = Date.now() - 900 * H; pn.protectedUntil = 0; W.nextEventAt = Date.now() + 99 * H;
  home.colony.buildings = ['dome', 'farm', 'mine', 'solar', 'storage', 'spaceport', 'oxygen', 'lab', 'turret', 'park'].map((kind, i) => ({ id: 'b' + (i + 1), kind, level: 3, done: null, started: Date.now(), dep: kind === 'mine' ? 0 : null })); home.colony.nextB = 50; home.colony.pop = 30; home.colony.t = Date.now();
  home.colony.buildings[0].done = Date.now() + 65 * 60000;
  Object.assign(pn.res, { metal: 5000, minerals: 5000, food: 5000, energy: 5000, science: 5000, crystal: 500, titanium: 500, quantum: 100, money: 5000 });
  const E = civ._exch(); E.warNext = 999; pn.res.money = 900000; civ.tick(); const open3 = home.colony.buildings; home.colony.buildings = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2], ['farm', 2]].map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: Date.now(), dep: null }));
  civ.api('nova', 'Nova', { type: 'civ.bizstart', planet: home.id, name: 'Nova Labs', kind: 'lab', target: Object.values(E.biz).find(b => !b.owner).id }); home.colony.buildings = open3; pn.res.money = 5000; check(Object.values(E.biz).some(b => b.owner === 'nova'), 'Nova runs a business');
  pn.ships.push({ id: 'z1', cls: 'defender', name: 'Buddy', lvl: 1, hp: 40, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  const inv = civ._spawn(home.id, 'crystal'); civ.api('nova', 'Nova', { type: 'civ.state' }); inv.strength = Math.round(civ._defense(inv).total * 1.02);
  await p.js(`coloniesBtn.click();`); check(await p.until(`document.querySelector('.ci-timer.red b')`), 'check-in: the raid has a timer');
  const t1 = await p.js(`return document.querySelector('.ci-timers').innerText;`); await wait(1500); const t2 = await p.js(`return document.querySelector('.ci-timers').innerText;`);
  check(/Raid on Bubbleton/.test(t1) && /Dome.*on Bubbleton/.test(t1) && t1 !== t2, 'the timers count down: ' + t1.replace(/\n/g, ' ')); check(!await fits(), 'check-in fits ' + await fits()); await p.shot('home');
  await p.js(`document.querySelector('.ci-raid .btn').click();`); check(await p.until(`document.querySelector('.cv-mini .cv-inv')`), 'Defend opens Defense with the raid'); await wait(600);
  check(await p.js(`const n = document.querySelector('#galaxy .gx-bar').getBoundingClientRect(); return [...document.querySelectorAll('#toasts .toast')].every(t => t.getBoundingClientRect().top > n.bottom);`), 'notifications don’t cover the menu'); await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`);
  check(!await scenery(), 'no planet, no star map'); check(!await fits(), 'Defense fits ' + await fits()); await p.shot('defense');
  check(await p.js(`const g = document.querySelector('.cv-mini').getBoundingClientRect(), n = document.querySelector('#galaxy .gx-bar').getBoundingClientRect(); return n.top >= 0 && n.bottom <= g.top && g.bottom <= innerHeight && document.querySelectorAll('.cv-nav .btn').length === 11;`), 'the eleven menus on top, the page under it');
  const choice = `[...document.querySelectorAll('.cv-mini button.cv-prep:not(.sup):not(.pack)')].find(b => !b.disabled)`; const name = await p.js(`const b = ${choice}; b.click(); return b.querySelector('b').textContent;`);
  check(await p.until(`[...document.querySelectorAll('.cv-mini .cv-prep.chosen b')].some(b => b.textContent === ${JSON.stringify(name)})`) && inv.prep, 'a defense choice works: ' + name);
  await p.js(`[...document.querySelectorAll('.cv-mini .cv-row .btn')].find(b => /Repair/.test(b.textContent)).click();`); await wait(700); check(pn.ships.find(s => s.id === 'z1').hp > 40, 'a ship can be repaired here');
  await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); document.querySelector('.cv-mini .body').scrollTop = 600;`); await p.shot('defense2');
  await p.js(`document.querySelectorAll('.cv-nav .btn')[1].click();`); check(await p.until(`document.querySelector('.cv-hub')`), 'Hub opens'); await wait(500); await p.shot('hub');
  for (const n of await p.js(`return document.querySelectorAll('.cv-hub .tabs .tab').length;`).then(n => [...Array(n).keys()])) { const t = await p.js(`const b = document.querySelectorAll('.cv-hub .tabs .tab')[${n}]; b.click(); return b.textContent;`); await wait(350); const bad = await fits() + await inside(); await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`); await p.shot('hub' + n); check(!bad && !await scenery(), 'Hub ' + t + ' fits ' + bad); }
  // Stage 43: the Hangar: build a ship and send ships around, without a map
  const openTab = async (n, sel) => { await p.js(`[...document.querySelectorAll('.cv-nav .btn')].find(b => b.textContent.includes('${n}')).click();`); const ok = await p.until(`document.querySelector('${sel}')`); await wait(400); return ok; };
  const send = async (id, kind, to) => { const got = await p.js(`const s = [...document.querySelectorAll('.cv-hangar-mini .cv-sendbox select')].find(x => x.getAttribute('aria-label') === 'Send ${id} to'); if (!s) return 'no list'; const o = [...s.options].find(o => o.value.startsWith('${kind}:' + ${JSON.stringify(to || '')})); if (!o) return 'no place: ' + [...s.options].map(o => o.text).join(); s.value = o.value; s.dispatchEvent(new Event('change')); return o.value;`); await wait(200); await p.shot('send-' + kind); const bad = await fits(); check(!bad, 'the send box fits ' + bad); await p.js(`document.querySelector('.cv-sendgo').click();`); await wait(900); return got; };
  const ship2 = (id, cls) => ({ id, cls, name: id, lvl: 1, hp: 999, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' });
  civ.api('orin', 'Orin', { type: 'civ.found', ptype: 'ocean', name: 'Orinport' }); const orin = W.players.orin.home;
  pn.ships.push(ship2('Scout', 'explorer'), ship2('Guard', 'interceptor')); Object.assign(pn.res, { metal: 50000, minerals: 50000, energy: 5000, crystal: 5000, titanium: 5000, money: 50000 });
  check(await openTab('Hangar', '.cv-hangar-mini .cv-shipcard') && !await scenery(), 'the Hangar opens, no map'); let bad2 = await fits() + await inside(); check(!bad2, 'my ships fit ' + bad2); await p.shot('hangar');
  let v = await send('Scout', 'explore'); const scout = pn.ships.find(s => s.id === 'Scout'); check(scout.mission && 'explore:' + scout.mission.to === v, 'an Explorer flies to a planet from the list: ' + v);
  v = await send('Guard', 'station', orin); const guard = pn.ships.find(s => s.id === 'Guard'); check(guard.mission && guard.mission.to === orin, 'a fighting ship flies to a friend: ' + v);
  check(/On the way|Exploring|Moving/.test(await p.js(`return document.querySelector('.cv-hangar-mini').innerText;`)), 'ships on their way show it');
  await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); document.querySelectorAll('.cv-hangar-mini .tab')[1].click();`); await wait(400); bad2 = await fits(); check(!bad2, 'the shipyard fits ' + bad2); await p.shot('build');
  await p.js(`[...document.querySelectorAll('.cv-hangar-mini .cv-row .btn')].find(b => /Build/.test(b.textContent) && !b.disabled).click();`); await wait(900); check(pn.yard && /Building a/.test(await p.js(`return document.querySelector('.cv-hangar-mini .body').innerText;`)), 'a ship is being built: ' + (pn.yard && pn.yard.cls)); await p.shot('building');
  p.w.setContentSize(375, 667); await keyboard(667, 0); await wait(400); await p.js(`document.querySelectorAll('.cv-hangar-mini .tab')[0].click();`); await wait(400); bad2 = await fits() + await p.js(`return [...document.querySelectorAll('.cv-nav .btn')].filter(b => { const R = b.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(b.querySelector('.lbl')); const t = r.getBoundingClientRect(), i = b.firstElementChild.getBoundingClientRect(); return t.right > R.right || Math.min(t.left, i.left) < R.left; }).map(b => b.textContent).join();`); check(!bad2, 'Hangar on a small iPhone ' + bad2); await p.shot('hangar-small');
  // Block 2 stage 2: Build (construction and upgrades) and Research, without a colony view
  p.w.setContentSize(392, 850); await keyboard(850, 0); home.colony.buildings[0].done = null;
  check(await openTab('Build', '.cv-work .cv-grid') && !await scenery(), 'Build opens, no colony view'); let bad3 = await fits() + await inside(); check(!bad3, 'Build fits ' + bad3); await p.shot('construct');
  const lvl = () => home.colony.buildings.filter(b => b.done).length;
  await p.js(`[...document.querySelectorAll('.cv-work .cv-row .acts .btn')].find(b => /Level/.test(b.textContent) && !b.disabled).click();`); await wait(900); check(lvl() === 1 && await p.js(`return /Finish now/.test(document.querySelector('.cv-work').innerText);`), 'an upgrade starts and shows its timer');
  await p.js(`[...document.querySelectorAll('.cv-work .btn')].find(b => b.textContent === 'Cancel').click();`); await wait(900); check(lvl() === 0, 'and can be cancelled');
  check(await openTab('Research', '.cv-research [data-tech]') && !await p.js(`return !!document.querySelector('.cv-tree');`), 'Research is a list, no wide tree'); bad3 = await fits(); check(!bad3, 'Research fits ' + bad3); await p.shot('research');
  await p.js(`[...document.querySelectorAll('.cv-research [data-tech] .btn')].find(b => !b.disabled).click();`); await wait(900); check(!!pn.research && await p.js(`return /Researching/.test(document.querySelector('.cv-research').innerText);`), 'research starts: ' + (pn.research && pn.research.id));
  // Farm: plant, harvest, upgrades
  Object.assign(pn.res, { food: 100, money: 50000, metal: 50000, minerals: 50000, energy: 50000, science: 50000 }); home.colony.buildings[0].done = null;
  check(await openTab('Farm', '.cv-farm .cv-plots') && !await scenery(), 'Farm opens'); bad3 = await fits() + await inside(); check(!bad3, 'Farm fits ' + bad3); await p.shot('farm');
  const planted = () => (home.colony.plots || []).filter(x => x && x.crop).length;
  await p.js(`[...document.querySelectorAll('.cv-farm .btn')].find(b => /Plant all empty/.test(b.textContent)).click();`); await wait(900); check(planted() > 0, 'planting works: ' + planted());
  for (const x of home.colony.plots) if (x && x.crop) x.ready = Date.now() - 1000;
  await openTab('Farm', '.cv-farm .cv-plot.ready'); const food = pn.res.food; await p.js(`[...document.querySelectorAll('.cv-farm .btn')].find(b => /Harvest all/.test(b.textContent)).click();`); await wait(900); check(pn.res.food > food, 'harvest works: Food ' + food + ' to ' + pn.res.food);
  const ups = () => (home.colony.farmUp || []).length, had = ups();
  await p.js(`[...document.querySelectorAll('.cv-farm .cv-row .btn')].find(b => b.textContent === 'Install' && !b.disabled)?.click();`); await wait(900); check(ups() === had + 1, 'a farm upgrade installs');
  await openTab('Defense', '.cv-mini .cv-sec'); check(await p.js(`return !document.querySelector('.cv-work');`), 'Defense still opens Defense');
  inv.status = 'gone'; // the raid above was answered with Evacuate, which stops all production
  check(await openTab('Logistics', '.cv-logi .cv-lres') && !await p.js(`return !!document.querySelector('.cv-logi table');`), 'Logistics is cards, no wide table'); bad3 = await fits() + await inside(); check(!bad3, 'Logistics fits ' + bad3); await p.shot('logistics');
  p.w.setContentSize(375, 667); await keyboard(667, 0); await wait(500); bad3 = await fits() + await p.js(`return [...document.querySelectorAll('.cv-nav .btn')].filter(b => { const R = b.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(b.querySelector('.lbl')); const t = r.getBoundingClientRect(); return t.right > R.right + 0.5 || t.left < R.left - 0.5; }).map(b => b.textContent).join();`); check(!bad3, 'ten menu names fit a small iPhone ' + bad3); await p.shot('logistics-small'); p.w.setContentSize(392, 850); await keyboard(850, 0); await wait(400);
  // Block 3: typing an amount with the keyboard up: the box you type in, its button and its note stay in view, and iPhones don't zoom in
  await openTab('Hub', '.cv-hub'); await p.js(`[...document.querySelectorAll('.cv-hub > .tabs .tab')].find(b => /Market|Trade/.test(b.textContent)).click();`); check(await p.until(`document.querySelector('.cv-mkt input')`), 'the Market has amount boxes');
  for (const [w, h, seen, top] of [[392, 850, 470, 90], [375, 667, 330, 60]]) {
    p.w.setContentSize(w, h); await keyboard(h, 0); await wait(400);
    for (const which of ['.cv-buyn', '.cv-selln']) {
      await p.js(`const all = document.querySelectorAll('.cv-mkt ${which}'); all[all.length - 1].focus({ preventScroll: true });`); await keyboard(seen, top); await wait(900);
      const q = await p.js(`const a = document.activeElement, s = a.closest('.cv-sellbox'), t = visualViewport.offsetTop, e = t + visualViewport.height, b = a.closest('.body').getBoundingClientRect(), ok = n => { const r = n.getBoundingClientRect(); return r.height > 0 && r.top >= Math.max(t, b.top) - 1 && r.bottom <= Math.min(e, b.bottom) + 1; };
        return { typing: a.matches('${which}'), box: ok(a), btn: ok(s.querySelector('.btn.buy, .btn.sell')), note: ok(s.querySelector('small')), wide: a.clientWidth, font: parseFloat(getComputedStyle(a).fontSize), room: Math.round(b.height) };`);
      check(q.typing && q.box && q.btn && q.note && q.wide >= 60 && q.font >= 16 && q.room > seen * 0.8, `typing in ${which} on ${w}x${h} ` + JSON.stringify(q)); await p.shot('typing-' + w + which.slice(3));
      await p.js(`document.activeElement.blur();`); await keyboard(h, 0); await wait(400);
    }
  }
  check(await p.js(`return !document.documentElement.classList.contains('kb') && document.querySelector('#galaxy .gx-bar').offsetHeight > 0 && document.querySelector('.cv-hub > .tabs').offsetHeight > 0;`), 'keyboard closed: the menus are back');
  p.w.setContentSize(392, 850); await keyboard(850, 0); await wait(300);
  await openTab('Hub', '.cv-hub');
  p.w.setContentSize(375, 667); await keyboard(667, 0); await wait(500);
  for (const n of [0, 2]) { await p.js(`document.querySelectorAll('.cv-hub .tabs .tab')[${n}].click();`); await wait(400); const bad = await fits() + await inside(); check(!bad && await p.js(`return document.querySelector('.cv-hub .body').offsetHeight > 280 && document.querySelector('#galaxy .gx-bar').offsetHeight < 110;`), 'a small iPhone, Hub tab ' + n + ' ' + bad); } await p.shot('small'); p.w.setContentSize(392, 850); await keyboard(850, 0); await wait(400);
  // a live redraw waits while you type
  await openTab('Hub', '.cv-hub'); await p.js(`[...document.querySelectorAll('.cv-hub > .tabs .tab')].find(b => /Market|Trade/.test(b.textContent)).click();`); await p.until(`document.querySelector('.cv-mkt input')`);
  await p.js(`const a = document.querySelector('.cv-mkt .cv-buyn'); window.boxBefore = a; a.focus(); a.value = '37'; a.dispatchEvent(new Event('input'));`); civ._spawn(orin, 'crystal'); Object.assign(W.players.orin.res, { metal: 500 });
  const offer = civ.api('orin', 'Orin', { type: 'civ.tradeoffer', give: { metal: 10 }, want: { food: 10 } }); check(offer.code === undefined || offer.code === 200, 'another player posts a trade ' + JSON.stringify(offer).slice(0, 80)); await wait(1600); check(await p.js(`return document.activeElement === window.boxBefore && window.boxBefore.isConnected && window.boxBefore.value === '37';`), 'typing isn’t interrupted by another player’s trade');
  await p.js(`document.activeElement.blur();`); check(await p.until(`!window.boxBefore.isConnected`, 4000), 'and the redraw comes when you stop typing');
  // the Auto-Replanter's crop
  { const fu = home.colony.farmUp; home.colony.farmUp = [...fu, 'replant']; check(await openTab('Farm', '.cv-reseed select'), 'Farm: the Auto-Replanter’s crop can be picked'); await p.js(`const s = document.querySelector('.cv-reseed select'); s.value = 'moonberry'; s.dispatchEvent(new Event('change'));`); await wait(900);
    check(home.colony.reseed === 'moonberry' && await p.js(`return document.querySelector('.cv-reseed select').value === 'moonberry';`), 'the pick is kept'); const b = await fits(); check(!b, 'Farm fits ' + b); await p.js(`document.querySelector('.cv-reseed').scrollIntoView({ block: 'center' });`); await p.shot('reseed'); home.colony.farmUp = fu; delete home.colony.reseed; }
  // bargain buys
  { await openTab('Hub', '.cv-hub'); await p.js(`document.querySelectorAll('.cv-hub .tabs .tab')[0].click();`); check(await p.until(`document.querySelectorAll('.cv-bargains .cv-order').length === 3`), 'three bargains on the Today page'); const b = await fits() + await inside(); check(!b, 'they fit ' + b); await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); document.querySelector('.cv-bargains').scrollIntoView();`); await p.shot('bargains'); pn.res.money = 50000;
    await openTab('Hub', '.cv-bargains'); await p.js(`document.querySelector('.cv-bargains .btn').click();`); await wait(900); check(pn.bargains.list[0].got && await p.js(`return /Bought/.test(document.querySelector('.cv-bargains .btn').textContent);`), 'one can be bought'); }
  // the calm colony view, own and a friend's
  { home.colony.plots = [{ crop: 'carrot', planted: Date.now() - 9e5, ready: Date.now() - 1000 }, ...home.colony.plots.slice(1)]; home.colony.buf.metal = 300;
    check(await openTab('Colony', '.cv-view .cv-pic .tile') && !await scenery(), 'the Colony view opens, without the big scene'); const kinds = new Set(home.colony.buildings.map(b => b.kind)).size, q = await p.js(`return { n: document.querySelectorAll('.cv-pic .tile').length, moving: document.querySelector('.cv-pic').getAnimations({ subtree: true }).length, broken: [...document.querySelectorAll('.cv-pic img')].filter(i => i.complete && !i.naturalWidth).map(i => i.src).join(), on: document.querySelector('.cv-nav .btn.on').textContent };`);
    check(q.n === kinds && !q.moving && !q.broken && /Colony/.test(q.on), 'one tile for each kind of building, nothing moves ' + JSON.stringify(q)); let b = await fits(); check(!b, 'the Colony view fits ' + b); await p.shot('view');
    for (const [w, h] of [[375, 667], [392, 850]]) { p.w.setContentSize(w, h); await keyboard(h, 0); await wait(400); b = await p.js(`const N = [...document.querySelectorAll('.gx-bar .btn')].filter(b => b.offsetWidth); return N.filter(b => { const R = b.getBoundingClientRect(), l = b.querySelector('.lbl'), r = document.createRange(); r.selectNodeContents(l && l.offsetWidth ? l : b); const t = r.getBoundingClientRect(); return t.left < R.left - 1 || t.right > R.right + 1 || R.right > innerWidth; }).map(b => b.textContent).join() + (N.length === 12 ? '' : N.length + ' buttons');`); check(!b, `the menu fits on ${w} ` + b); await p.shot('view-' + w); }
    const m = pn.res.metal; await p.js(`document.querySelector('.cv-getall').click();`); await wait(900); check(pn.res.metal >= m + 290, 'collecting works here'); await p.js(`document.querySelector('.cv-pic .tile[data-kind=farm]').click();`); await wait(400); check(await p.js(`return !!document.querySelector('.cv-farm');`), 'a tap on the Farm opens Farm');
    await p.js(`window.aeroOpenRaid(${JSON.stringify(home.id)});`); check(await p.until(`document.querySelector('.cv-mini:not(.cv-work):not(.cv-view)')`), 'a tap on a raid notification opens Defense');
    await openTab('Star Map', '.cv-map .cv-pl'); await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove());`); const co = W.players.orin; await p.js(`window.aeroOpenRaid(${JSON.stringify(orin)});`); check(await p.until(`document.querySelector('.cv-view .cv-cheer .btn')`), 'a friend’s colony opens in the calm view, with Cheer'); await wait(400); b = await fits(); check(!b, 'and fits ' + b); await p.shot('view-friend');
    await p.js(`document.querySelector('.cv-cheer .btn').click();`); await wait(900); check(W.planets[orin].colony.cheerUp.until > Date.now() && /Cheered · \+10%/.test(await p.js(`return document.querySelector('.cv-pic').innerText;`)) && await p.js(`return document.querySelector('.cv-cheer .btn').disabled;`), 'cheering works on the phone, and the colony shows it ' + JSON.stringify(W.planets[orin].colony.cheerUp)); await p.shot('view-cheered'); await openTab('Star Map', '.cv-map .cv-pl'); check(await p.js(`return [...document.querySelectorAll('.cv-pl .tag')].some(t => t.innerText.includes('Orinport') && /💖|2764|1f496|heart/i.test(t.innerHTML));`), 'and the Star Map does too ' + await p.js(`return [...document.querySelectorAll('.cv-pl .tag')].map(t => t.innerHTML.slice(0, 300)).join(' || ');`)); await p.shot('map-cheered'); await p.js(`window.aeroOpenRaid(${JSON.stringify(orin)});`); await p.until(`document.querySelector('.cv-view .cv-cheer')`); check(!await p.js(`return !!document.querySelector('.cv-pic button');`), 'nothing to build there'); await openTab('Colony', '.cv-view'); await p.until(`/Bubbleton/.test(document.querySelector('.cv-pic').textContent)`); }
  // Mining
  check(await openTab('Mining', '.cv-mine .cv-row select') && !await scenery(), 'Mining opens'); bad3 = await fits() + await inside(); check(!bad3, 'Mining fits ' + bad3); await p.shot('mining');
  const pit = home.colony.buildings.find(b => b.kind === 'mine'); const want = home.deposits.findIndex((d, i) => i !== pit.dep);
  await p.js(`const s = document.querySelector('.cv-mine .cv-row select'); s.value = '${want}'; s.dispatchEvent(new Event('change'));`); await wait(900); check(pit.dep === want, 'a mine digs another deposit: ' + home.deposits[want].res);
  await p.js(`[...document.querySelectorAll('.cv-mine .cv-row .btn')].find(b => /Level/.test(b.textContent) && !b.disabled).click();`); await wait(900); check(!!pit.done, 'a mine can be upgraded here');
  // the Star Map, by touch
  const touch = async (x, y, x2 = x, y2 = y) => { for (const [type, a, b] of [['pointerdown', x, y], ['pointermove', x2, y2], ['pointerup', x2, y2]]) await p.js(`const v = document.querySelector('.cv-map'); v.setPointerCapture = () => {}; v.dispatchEvent(new PointerEvent('${type}', { pointerId: 7, bubbles: true, clientX: ${a}, clientY: ${b} }));`); await wait(300); };
  const at = id => p.js(`const w = document.querySelector('.cv-world'), m = new DOMMatrix(getComputedStyle(w).transform), v = document.querySelector('.cv-map').getBoundingClientRect(); return { x: v.left + m.e + ${W.planets[id].x} * m.a, y: v.top + m.f + ${W.planets[id].y} * m.a, k: m.a };`);
  for (const [w, h] of [[392, 850], [375, 667]]) {
    p.w.setContentSize(w, h); await keyboard(h, 0); await wait(400);
    check(await openTab('Star Map', '.cv-map .cv-pl'), 'the Star Map opens ' + w); await p.js(`document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); document.querySelector('.cv-card .xbtn')?.click(); [...document.querySelectorAll('.cv-zoom .btn')].at(-1).click();`); await wait(300);
    const v = await p.js(`const v = document.querySelector('.cv-map').getBoundingClientRect(), b = document.querySelector('#galaxy .gx-bar').getBoundingClientRect(), z = document.querySelector('.cv-zoom').getBoundingClientRect(); return { top: v.top, bottom: v.bottom, h: v.height, w: v.width, bar: b.bottom, z: z.bottom };`);
    const me1 = await at(home.id); check(v.top >= v.bar && v.z <= h && v.h > h * 0.5 && v.w > w - 30 && Math.abs(me1.x - w / 2) < 5, 'the map fills the page and starts at my colony ' + JSON.stringify(v)); bad3 = await fits(); check(!bad3, 'the map fits ' + bad3); await p.shot('map-' + w);
    await touch(me1.x + 6, me1.y - 6); const c1 = await p.js(`const c = document.querySelector('.cv-card'), r = c.getBoundingClientRect(); return { on: r.height > 0, text: c.innerText.slice(0, 40), left: r.left, right: r.right, bottom: r.bottom, top: r.top };`), me2 = await at(home.id);
    check(c1.on && c1.text.includes('Bubbleton') && c1.left >= 0 && c1.right <= w && c1.bottom <= h && me2.y < c1.top && me2.y > v.top, 'a tap opens the planet’s card, the planet stays in view ' + JSON.stringify(c1)); bad3 = await fits(); check(!bad3, 'the card fits ' + bad3); await p.shot('map-card-' + w);
    await p.js(`document.querySelector('.cv-card .xbtn').click();`); const a1 = await at(home.id); await touch(a1.x, a1.y, a1.x + 60, a1.y + 40); const a2 = await at(home.id);
    check(Math.abs(a2.x - a1.x - 60) < 2 && await p.js(`return !document.querySelector('.cv-card').offsetHeight;`), 'a drag that starts on a planet moves the map'); if (w === 392) await p.js(`[...document.querySelectorAll('.cv-zoom .btn')][2].click();`), await wait(300), await p.shot('map-all');
  }
  // the raid alert, and sending an Explorer from the map
  check(await p.js(`document.querySelector('.ph-alert .defbtn').click(); return document.querySelector('.cv-card').innerText.includes('Orinport');`), 'Defend on the alert opens that planet'); await wait(300);
  const o1 = await at(orin), ct = await p.js(`return document.querySelector('.cv-card').getBoundingClientRect().top;`); check(o1.x > 0 && o1.x < 375 && o1.y < ct, 'and brings it into view'); await p.js(`document.querySelector('.cv-card .xbtn').click();`);
  pn.ships.push(ship2('Scout2', 'explorer')); pn.res.money = 50000; await openTab('Star Map', '.cv-map .cv-pl'); await p.js(`[...document.querySelectorAll('.cv-zoom .btn')].at(-1).click();`); await wait(200);
  const h1 = W.planets[home.id], dark = Object.values(W.planets).filter(q => !q.explored && !pn.ships.some(s => s.mission && s.mission.to === q.id)).sort((a, b) => Math.hypot(a.x - h1.x, a.y - h1.y) - Math.hypot(b.x - h1.x, b.y - h1.y))[0], d1 = await at(dark.id);
  await touch(d1.x, d1.y); await p.shot('map-explore'); await p.js(`[...document.querySelectorAll('.cv-card .btn')].find(b => /Explore/.test(b.textContent)).click();`); await wait(900);
  const s2 = pn.ships.find(s => s.id === 'Scout2'); check(s2.mission && s2.mission.to === dark.id, 'an Explorer is sent from the map'); const d2 = await at(dark.id); check(d2.y > 100 && d2.y < 667, 'the map stays where it was');
  p.w.setContentSize(392, 850); await keyboard(850, 0); await p.js(`document.querySelector('.cv-nav').querySelectorAll('.btn')[0].click();`); await p.until(`document.getElementById('ciHub')`); await p.js(`ciHub.click();`); await p.until(`document.querySelector('.cv-hub')`);
  await p.js(`document.querySelectorAll('.cv-nav .btn')[0].click();`); check(await p.until(`document.getElementById('ciHub') && !galaxy.classList.contains('on')`), 'Home goes back to the check-in');
  await p.js(`ciHub.click();`); check(await p.until(`document.querySelector('.cv-hub')`), 'and Hub opens from there'); await p.js(`document.querySelector('.cv-back').click();`); await wait(300); check(await p.js(`return !galaxy.classList.contains('on');`), '✕ goes back to the chat');
  check(!errors.length, 'no console errors ' + errors.slice(0, 3).join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); app.exit(fails ? 1 : 0);
});
