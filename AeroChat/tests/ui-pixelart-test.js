// Pixel stage 6 check: food, toys, stickers, chat emoji, status dots, notices, banners, the media player, Bubble Pocket, calls and the Star Map
// use the pictures from tools/pixel-more.js; the text people typed stays the same; ?classic is untouched.
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-pixelart-test.js   Shots: pxa-*.png (or SHOTS=<folder>)
process.env.PORT = '8909';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, '..', 'uidata-pixelart'), BASE = 'http://127.0.0.1:8909';
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), civ = require('../civ.js'), pet = require('../pet.js');
const { MORE_MAP, NAMED } = require('../tools/pixel-more.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const errors = [];
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const stop = code => { app.exit(code); };
setTimeout(() => { console.log('FAIL out of time'); stop(1); }, 100000);
process.on('unhandledRejection', e => { console.log('FAIL crash ' + e.stack); stop(1); });

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const files = ['px-more', ...['banner', 'big'].flatMap(g => NAMED[g].filter(k => k !== 'player').map(k => `px-${g}-${k}`))];
  const got = await Promise.all(files.map(n => fetch(`${BASE}/art/${n}.png`).then(r => r.status + (r.headers.get('content-type') || ''))));
  check(got.every(c => c.startsWith('200image/png')), `${files.length} pictures are served ` + JSON.stringify(files.filter((n, i) => !got[i].startsWith('200image/png'))));
  await fetch(BASE + '/login', { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw123456', create: true }) });

  const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  await w.webContents.session.clearCache(); // pictures are kept for a day: always look at the current ones
  w.webContents.setAudioMuted(true);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
  const js = code => w.webContents.executeJavaScript(`(async () => { ${code} })()`, true).catch(e => { check(false, 'step failed: ' + code.trim().slice(0, 100) + ' ' + e.message); });
  const shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `pxa-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const bg = sel => js(`const e = document.querySelector(${JSON.stringify(sel)}); return e ? getComputedStyle(e).backgroundImage : 'no ' + ${JSON.stringify(sel)};`);
  const uses = async (sel, name, what) => { const b = await bg(sel), v = await js(`return getComputedStyle(document.documentElement).getPropertyValue('--${name}').trim();`), bare = s => String(s).replace(/["']/g, ''); check(v ? bare(b) === bare(v) : String(b).includes('/' + name), `${what} (${String(b).slice(0, 60)})`); };
  const closeAll = () => js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);

  await w.loadURL(BASE + '/'); await wait(1500);
  check(await js(`const i = document.querySelector('.gglobe img'); return i.src.endsWith('px-big-logo.png') && i.naturalWidth === 48;`), 'welcome screen: the pixel picture, not the photo');
  await shot('gate');
  await w.loadURL(BASE + '/?quiet'); await wait(900);
  await js(`modeBtn.click(); nameIn.value = 'Nova'; pwIn.value = 'bubbles1'; pw2In.value = 'bubbles1'; signonBtn.click();`); await wait(2000); await closeAll();
  const map = await js(`return AeroPixel.MORE;`);
  check(JSON.stringify(map) === JSON.stringify(MORE_MAP), 'pixel.js has the same emoji list as tools/pixel-more.js');
  { const { ICON_MAP } = require('../tools/pixel-icons.js'), n = new Set([...Object.values(ICON_MAP), ...Object.values(MORE_MAP)]).size;
    check(await js(`const i = new Image(); i.src = '/art/px-more.png'; await i.decode(); return i.naturalWidth === 256 && i.naturalHeight === ${Math.ceil(n / 16) * 16};`), `the icon sheet holds all ${n} icons`); }

  // chat: swapped where a picture exists, everything else as typed, and no endless swapping
  const typed = ['new 🤠 🥲 ❤️‍🔥 🏴‍☠️ ☎️ ©️ ♥', 'Hi 😀 👍 🍕 ❤️', 'as typed 👍🏽 👩‍🚀 © ™ ▶', 'secret ||🍕🎉|| ok', '`🍕` code'];
  for (const t of typed) { await js(`msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`); await wait(350); }
  const lines = await js(`return [...document.querySelectorAll('#log .line')].slice(-5).map(l => ({ t: l.textContent, ic: [...l.querySelectorAll('.px-ic')].map(i => i.textContent), hid: [...l.querySelectorAll('.spoiler .px-ic')].map(i => getComputedStyle(i).visibility) }));`);
  check(lines[0].ic.join(' ') === '🤠 🥲 ❤️‍🔥 🏴‍☠️ ☎️ ©️ ♥' && lines[0].t.includes(typed[0]), 'chat: the rest of the emoji are pixel art, joined ones too ' + JSON.stringify(lines[0]));
  lines.shift(); typed.shift();
  check(lines[0].ic.join('') === '😀👍🍕❤️' && lines[0].t.includes(typed[0]), 'chat: pixel emoji, same text underneath ' + JSON.stringify(lines[0]));
  check(!lines[1].ic.length && lines[1].t.includes(typed[1]), 'chat: skin colours, joined emoji and ones without a picture stay as typed ' + JSON.stringify(lines[1]));
  check(lines[2].hid.length === 2 && lines[2].hid.every(v => v === 'hidden'), 'chat: a spoiler keeps its emoji hidden ' + JSON.stringify(lines[2]));
  const churn = await js(`let n = 0; const o = new MutationObserver(r => n += r.length); o.observe(document.querySelector('#log'), { childList: true, subtree: true, characterData: true }); await new Promise(r => setTimeout(r, 700)); o.disconnect(); return n;`);
  check(churn < 20, 'chat: nothing keeps redrawing the log ' + churn);
  check(await js(`const m = document.querySelector('#log .line .px-ic').getBoundingClientRect(); return m.width % 16 === 0 && m.height === m.width;`), 'chat: icons are a whole number of pixels');
  await uses('#meSt', 'px-dots-available', 'status dot');
  await uses('#ccPlayer .mp-pp', 'px-player-play', 'media player: play'); await uses('#ccPlayer .mp-shuf', 'px-player-shuffle', 'media player: shuffle'); await uses('#ccPlayer .cc-dragbar', 'px-big-player', 'media player: globe');
  await uses('#ccPocket [data-k=feed]', 'px-pocket-feed', 'Bubble Pocket: feed'); await uses('#ccPocket [data-k=visit]', 'px-pocket-friends', 'Bubble Pocket: friends');
  check(await js(`const b = document.querySelector('#ccPlayer').getBoundingClientRect(); return [...document.querySelectorAll('#ccPlayer .mp-ctl button')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.top >= b.top && r.bottom <= b.bottom + .5); });`), 'media player: every button fits in the bar');
  await shot('chat');
  await js(`document.querySelector('.fbtn[title="Emoji"]').click();`); await wait(500); await shot('picker');
  const cats = await js(`const seen = [], bs = [...document.querySelectorAll('.emoji-tabs button')]; for (const b of bs) { b.click(); await new Promise(r => setTimeout(r, 60)); const g = [...document.querySelectorAll('.emoji-grid button:not(.emo-add)')]; const gr = document.querySelector('.emoji-grid'); seen.push({ wide: gr.scrollWidth > gr.clientWidth, tab: b.textContent, ok: b.dataset.cat === ':-)' || !!b.querySelector('.px-ic, img'), n: g.length, bad: g.filter(x => { const i = x.querySelector('.px-ic, img'); return !i || !i.offsetWidth; }).map(x => x.textContent) }); } bs[2].click(); return seen;`);
  check(cats.length >= 10 && cats.every(c => c.ok && (c.n || c.tab === '⭐') && !c.bad.length && !c.wide), 'emoji picker: every tab and button shows its picture ' + JSON.stringify(cats.filter(c => !c.ok || !c.n || c.bad.length || c.wide)) + ' ' + cats.length);
  await shot('picker-cat');
  { const { LIST } = require('../tools/pixel-emoji.js');
    check(JSON.stringify(await js(`return AeroPixel.EMO;`)) === JSON.stringify(LIST), `pixel.js has the same ${LIST.length} extra emoji as tools/pixel-emoji.js`);
    check(await js(`const i = new Image(); i.src = '/art/px-emoji.png'; await i.decode(); return i.naturalWidth === 256 && i.naturalHeight === ${Math.ceil(LIST.length / 16) * 16};`), 'the extra emoji sheet is the right size');
    const left = await js(`const out = [], d = document.createElement('div'); d.id = 'pxprobe'; const src = await (await fetch('/app.js')).text(); const block = src.slice(src.indexOf('const ICON_EMOJI'), src.indexOf('// Classic text smileys')); const all = [...new Set([...block.matchAll(/'([^'a-zA-Z0-9#]+)'/g)].map(m => m[1]).filter(e => /\\p{Extended_Pictographic}/u.test(e)))]; for (const e of all) { const s = document.createElement('p'); s.textContent = e; d.appendChild(s); } document.body.appendChild(d); await new Promise(r => setTimeout(r, 100)); for (const s of d.children) if (!s.querySelector('.px-ic') || [...s.childNodes].some(n => n.nodeType === 3 && n.data.trim())) out.push(s.textContent); const n = all.length; d.remove(); return { n, out };`);
    check(left.n > 500 && !left.out.length, 'emoji picker: every emoji has a picture ' + JSON.stringify(left)); } await js(`document.body.click(); document.querySelectorAll('.pop, .popup').forEach(p => p.remove());`);

  await js(`document.querySelector('#ccPocket .cc-more').click();`); await wait(900);
  const care = await js(`const f = [...document.querySelectorAll('.float')].find(x => x.querySelector('.care-things')); if (!f) return null; const q = [...f.querySelectorAll('.care-thing .ic')]; return { all: q.length, px: q.filter(x => x.querySelector('.px-ic')).length, wide: f.scrollWidth <= f.clientWidth + 1, size: q[0].querySelector('.px-ic').offsetWidth };`);
  check(care && care.all >= 12 && care.px === care.all && care.wide && care.size === 32, 'My Pet: every food and toy is pixel art ' + JSON.stringify(care));
  await shot('pet');
  const eco = chat._accounts.get('nova').eco; for (const p of eco.pets ? Object.values(eco.pets) : [eco.pet]) if (p && typeof p === 'object') p.stickers = Object.fromEntries(Object.keys(pet.STICKERS).map(k => [k, 1]));
  await js(`[...document.querySelectorAll('.float button')].find(b => /Sticker book/.test(b.textContent)).click();`); await wait(600);
  const book = await js(`const q = [...document.querySelectorAll('.book-st')]; return { all: q.length, plain: q.filter(x => !x.querySelector('.px-ic')).map(x => x.textContent) };`);
  check(book.all === 40 && !book.plain.length, 'sticker book: all 40 are pixel art ' + JSON.stringify(book)); await shot('book'); await closeAll();

  await js(`AeroDCHooks.openInfo('Pip');`); await wait(900); await uses('.info-banner', 'px-banner-', 'profile banner'); await shot('profile'); await closeAll();
  await js(`AeroDCHooks.toast ? AeroDCHooks.toast('x') : 0;`);

  // Star Colonies: rings, suns, signals, stepped road and research lines
  const quiet = `document.querySelectorAll('.cv-tut, .cv-tutmenu, .cv-tip').forEach(x => x.remove());`;
  civ.api('nova', 'Nova', { type: 'civ.found', ptype: 'lush', name: 'Bubbleton' });
  const W = civ._world(), pn = W.players.nova, H = W.planets[pn.home]; Object.assign(pn.res, { metal: 9000, minerals: 9000, food: 6000, energy: 6000, crystal: 300 });
  for (const k of ['farm', 'solar', 'mine', 'storage']) { civ.api('nova', 'Nova', { type: 'civ.build', planet: pn.home, kind: k }); H.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; }); civ.api('nova', 'Nova', { type: 'civ.state' }); }
  H.ring = true;
  await js(`coloniesBtn.click();`); await wait(1800); await js(quiet);
  const road = await js(`const p = document.querySelector('.cv-paths .way'); return p ? p.getAttribute('d') : '';`);
  check(/^M[-\d]+ [-\d]+([HV][-\d]+)+$/.test(road), 'colony road is drawn in steps ' + String(road).slice(0, 60)); await shot('colony');
  const go = t => js(`${quiet} const b = [...document.querySelectorAll('#galaxy button, #galaxy .tab')].find(b => b.offsetWidth && b.textContent.includes('${t}')); if (!b) throw new Error('no ${t}'); b.click(); await new Promise(r => setTimeout(r, 1200)); ${quiet}`);
  await go('Star Map');
  const sun = await js(`return [...new Set([...document.querySelectorAll('.cv-sys .star')].map(s => getComputedStyle(s).backgroundImage))];`);
  check(sun.length && sun.every(b => b.startsWith('url("data:image/png')), 'Star Map suns are pixel art ' + sun.length);
  check(await js(`const r = [...document.querySelectorAll('.pxring')]; return r.length >= 2 && r.every(i => i.naturalWidth === 34);`), 'planet rings are pixel art, front and back'); await shot('map');
  await go('Research'); check(await js(`return [...document.querySelectorAll('.cv-lines path')].length > 5 && [...document.querySelectorAll('.cv-lines path')].every(p => !/C/.test(p.getAttribute('d')));`), 'research lines are drawn in steps'); await shot('research');
  const broken = await js(`const u = [...new Set([...document.querySelectorAll('.px-ic')].map(s => s.style.backgroundImage.slice(5, -2)))]; return (await Promise.all(u.map(x => fetch(x).then(r => r.ok ? 0 : x)))).filter(Boolean);`);
  check(!broken.length, 'no missing icon pictures ' + JSON.stringify(broken));

  await w.loadURL(BASE + '/?classic&quiet'); await wait(2500);
  check(await js(`return !document.querySelector('.px-ic, .px-call, .px-ban') && !document.documentElement.classList.contains('px');`), '?classic keeps the old look');
  check(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 4)));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); stop(fails ? 1 : 0);
});
