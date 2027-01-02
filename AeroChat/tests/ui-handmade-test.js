// Hand-made Aero check (AERO_TOOLKIT/START_HERE.md §3). Drives the real app on 8813 with throwaway data,
// measures the "AI tells" from computed styles, and screenshots each screen.
//   MODE=handmade (default): the hand-made layer is on and every rule must pass. Shots: hm-*.png
//   MODE=classic: the layer is off (?classic) — the "before" shots, rules are reported but not enforced. Shots: hmb-*.png
// Run: desktop\node_modules\electron\dist\electron.exe tests\ui-handmade-test.js
process.env.PORT = '8813';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const MODE = process.env.MODE || 'handmade';
const CLASSIC = MODE === 'classic';
const PRE = process.env.PRE || (CLASSIC ? 'hmb' : 'hm');
const W = +process.env.W || 1280, H = +process.env.H || 800;
const DATA = path.join(OUT, 'uidata-handmade-' + MODE);
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const Q = CLASSIC ? '?quiet&classic' : '?quiet';
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { const hard = !CLASSIC; console.log((ok ? 'PASS ' : hard ? 'FAIL ' : 'TELL ') + msg); if (!ok && hard) fails++; };

// The audit runs inside the page. It only looks at what is visible on screen.
const AUDIT = `
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; }
    const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 10))));
    return !t || el.contains(t) || t.contains(el) || !!t.closest('#toasts, .hm-skip'); };
  const EMO = /\\p{Extended_Pictographic}/u;
  const chrome = [...document.querySelectorAll('button, .btn, .tab, .tb-btn, .titlebar, .gx-bar, .aero-tab, .group-h')].filter(vis);
  const emojiIn = [];
  for (const c of chrome) { const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) if (EMO.test(n.data) && vis(n.parentElement) && !n.parentElement.closest('.bicon, .emo-ok, #log, .item .prev, .fmt')) { emojiIn.push(n.data.trim().slice(0, 14)); break; } }
  const px = v => parseFloat(v) || 0;
  const radius = el => Math.max(px(getComputedStyle(el).borderTopLeftRadius), px(getComputedStyle(el).borderBottomRightRadius));
  const wins = [...document.querySelectorAll('.win, .float, #galaxy.civ .gx-wrap, .cv-side > div, .ph-scard')].filter(vis);
  const bigWin = wins.filter(w => radius(w) > 8).map(w => (w.id || w.className).toString().slice(0, 30) + ':' + radius(w));
  const btns = [...document.querySelectorAll('button, .btn, .tab')].filter(vis).filter(b => !b.closest('.cv-pl, .habitat, .fmt, .icon-grid') && b.offsetWidth > 26);
  const pill = btns.filter(b => radius(b) > 5 && !b.classList.contains('hm-primary') && Math.abs(b.offsetWidth - b.offsetHeight) > 4).map(b => b.textContent.trim().slice(0, 16));
  const hue = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return [0, 0];
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; return [h, d / (1 - Math.abs(mx + mn - 1) || 1)]; };
  const purple = btns.filter(b => { const s = getComputedStyle(b); const cols = (s.backgroundImage + ' ' + s.backgroundColor).match(/rgba?\\([^)]+\\)/g) || [];
    return cols.some(c => { const [r, g, bl, a = 1] = c.match(/[\\d.]+/g).map(Number); const [h, sat] = hue(r, g, bl); return a > .4 && sat > .35 && h > 245 && h < 320; }); }).map(b => b.textContent.trim().slice(0, 16));
  const alpha = el => { const s = getComputedStyle(el); const m = s.backgroundColor.match(/[\\d.]+/g); const a = m && m.length > 3 ? +m[3] : m ? 1 : 0;
    const img = s.backgroundImage !== 'none' && !/rgba\\([^)]*, 0(\\.[0-5])?\\d*\\)/.test(s.backgroundImage); return Math.max(a, img ? 1 : 0); };
  const content = [...document.querySelectorAll('#log, #rooms, #people, #buddies, .float .body, .cv-side > div, .ph-scard')].filter(vis);
  const seeThrough = content.filter(c => alpha(c) < .85).map(c => c.id || c.className.toString().slice(0, 20));
  const prim = [...document.querySelectorAll('.hm-primary')].filter(vis).length;
  const fs = px(getComputedStyle(document.querySelector('#log, #signon, body')).fontSize);
  const font = getComputedStyle(document.body).fontFamily;
  const FILLER = /(little galaxy|float in|say something nice|cute aliens|napping|floating around|magical|seamless|unleash|elevate|vibrant)/i;
  const filler = [...new Set([...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && vis(e)).map(e => (e.placeholder || e.textContent || '').trim()).filter(t => FILLER.test(t) && t.length < 120))]
    .filter(t => !document.getElementById('log')?.textContent.includes(t)).slice(0, 5);
  const blurred = [...document.querySelectorAll('#log, .list, .float .body, .cv-side > div, .ph-scard')].filter(vis).filter(e => /blur/.test(getComputedStyle(e).backdropFilter)).length;
  const contentEmo = [];
  for (const c of [...document.querySelectorAll('.cv-side .body, .cv-card .body, .ph-scard, .cv-res, #toasts .toast')].filter(vis)) { const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) if (EMO.test(n.data) && vis(n.parentElement) && !n.parentElement.closest('.cvp, .cv-pt-art, .item .prev, .bicon')) { contentEmo.push(n.data.trim().slice(0, 14)); break; } }
  const webisms = [...document.querySelectorAll('input[placeholder]')].filter(vis).map(i => i.placeholder).filter(t => /^e\.g\./i.test(t))
    .concat([...document.querySelectorAll('.toast .t-time')].filter(vis).map(() => 'toast timer bar'))
    .concat([...document.querySelectorAll('input[type=checkbox]')].filter(vis).filter(c => getComputedStyle(c).appearance !== 'none').map(() => 'native checkbox'))
    .concat([...document.querySelectorAll('.titlebar .grow, .titlebar > span:not(.orb)')].filter(vis).filter(t => t.scrollWidth > t.clientWidth + 1 && t.textContent.trim()).map(t => 'cut-off title ' + t.textContent.trim().slice(0, 12)));
  const SILLY = /(Bubblegum|Marshmallow|Jellybean|Sparkle Drift|Cotton Cloud|plucky)/;
  const silly = [...new Set([...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && vis(e) && SILLY.test(e.textContent)).map(e => e.textContent.trim().slice(0, 30)))].slice(0, 4);
  const collage = [...document.querySelectorAll('.ph-bub, .gbub, .ph-fishbub, .ph-spark, .ph-banner')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && getComputedStyle(e).display !== 'none'; }).length;
  const wall = [...document.querySelectorAll('#sky .kb, #signonScene .kb, .ph-gate .bg')].filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 2).map(e => getComputedStyle(e).content + ' ' + getComputedStyle(e).animationName);
  return { emojiIn, bigWin, pill, purple, seeThrough, prim, fs, font, filler, blurred, contentEmo, webisms, silly, collage, wall };`;

function rules(name, a) {
  check(a.emojiIn.length === 0, `${name}: no emoji in buttons, tabs or title bars ${JSON.stringify(a.emojiIn.slice(0, 6))}`);
  check(a.bigWin.length === 0, `${name}: window corners ≤ 8px ${JSON.stringify(a.bigWin.slice(0, 4))}`);
  check(a.pill.length === 0, `${name}: ordinary buttons are square-ish (≤ 5px), not pills ${JSON.stringify(a.pill.slice(0, 6))}`);
  check(a.purple.length === 0, `${name}: no purple/violet buttons ${JSON.stringify(a.purple.slice(0, 6))}`);
  check(a.seeThrough.length === 0, `${name}: content areas are solid, glass only on the frame ${JSON.stringify(a.seeThrough)}`);
  check(a.blurred === 0, `${name}: no frosted blur behind text (${a.blurred})`);
  check(a.prim <= 1, `${name}: at most one glossy primary button (${a.prim})`);
  check(a.fs >= 11 && a.fs <= 13.5, `${name}: body text 11–13px like the era (${a.fs})`);
  check(/Segoe UI/.test(a.font), `${name}: Segoe UI first (${a.font.slice(0, 40)})`);
  check(a.filler.length === 0, `${name}: no filler copy ${JSON.stringify(a.filler)}`);
  check(a.contentEmo.length === 0, `${name}: no emoji used as icons in game panels or notices ${JSON.stringify(a.contentEmo.slice(0, 5))}`);
  check(a.webisms.length === 0, `${name}: no web-page giveaways ${JSON.stringify(a.webisms.slice(0, 5))}`);
  check(a.silly.length === 0, `${name}: no candy-store names ${JSON.stringify(a.silly)}`);
  check(a.collage === 0, `${name}: one plain wallpaper, no photo-collage bubbles or sparkles (${a.collage} visible)`);
  check(a.wall.every(w => /wall-|px-wall/.test(w) && /none/.test(w)), `${name}: wallpaper is the single sharp photo, not drifting ${JSON.stringify(a.wall.slice(0, 2))}`);
}

app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = p => { const w = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'hm-' + MODE + p } });
    w.webContents.setFrameRate(30);
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`[${p}] ${e.message} (line ${e.lineNumber})`); });
    return w; };
  const a = mk('a'), b = mk('b');
  const js = (w, code) => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async (w, n) => { await wait(800); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  const audit = async (w, n) => rules(n, await js(w, AUDIT));
  const click = (w, t) => js(w, `const b = [...document.querySelectorAll('button, .tab')].find(x => x.textContent.includes(${JSON.stringify(t)}) && !x.disabled); if (!b) return 'STEPERR: no button ' + ${JSON.stringify(t)}; b.click(); await new Promise(r => setTimeout(r, 400));`);

  // 1. Enter gate (the only screen without ?quiet)
  await a.loadURL('http://127.0.0.1:8813/' + (CLASSIC ? '?classic' : '?day')); // (?day: night mode would change the pictures after 9 PM)
  await wait(1800);
  await shot(a, '1-gate'); await audit(a, 'gate');
  // 2. sign-on
  await a.loadURL('http://127.0.0.1:8813/' + Q); await b.loadURL('http://127.0.0.1:8813/' + Q);
  await wait(900);
  await shot(a, '2-signon'); await audit(a, 'sign-on');
  const ab = await js(a, `document.querySelector('.hm-about')?.click(); await new Promise(r => setTimeout(r, 300)); const d = document.querySelector('.hm-dlg'); const t = d ? d.textContent : ''; document.querySelector('.hm-dlg .hm-ok')?.click(); return { credit: /Basile Morin/.test(t) && /CC BY-SA 4\.0/.test(t), closed: !document.querySelector('.hm-dlg-back') };`);
  if (!CLASSIC) check(ab && ab.credit && ab.closed, 'sign-on: About AeroChat credits the wallpaper (CC BY-SA) and closes ' + JSON.stringify(ab));
  // 3. chat with two people
  for (const [w, n] of [[a, 'Marina'], [b, 'Coralie']]) {
    await js(w, `modeBtn.click(); nameIn.value = '${n}'; pwIn.value = 'bubbles1'; pw2In.value = 'bubbles1'; signonBtn.click();`);
    await wait(1200);
    await js(w, `document.querySelectorAll('.float .xbtn').forEach(x => x.click());`);
  }
  for (const [w, t] of [[b, 'hiii welcome to the lobby :D'], [a, 'hey! did u see the new skin'], [b, '/roll'], [a, 'brb getting food'], [b, 'ok lol']]) {
    await js(w, `msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`); await wait(350);
  }
  await wait(600);
  await shot(a, '3-chat'); await audit(a, 'chat');
  // 4. shop window over the chat
  await js(a, `petShopBtn.click();`); await wait(600);
  await shot(a, '4-shop'); await audit(a, 'shop');
  await js(a, `document.querySelectorAll('.float .xbtn').forEach(x => x.click());`);
  // 5. Star Colonies: colony, then star map
  await js(a, `coloniesBtn.click();`); await wait(600);
  await js(a, `document.querySelector('.cv-launch input').value = 'Bubbleton'; [...document.querySelectorAll('.cv-home')][1].click();`);
  await click(a, 'Launch colony ship'); await wait(900);
  const Wd = civ._world(), P = Object.values(Wd.planets).find(p => p.colony && p.colony.ownerName === 'Marina');
  if (P) { Object.assign(Wd.players.marina.res, { metal: 3000, minerals: 3000, food: 3000, energy: 2000, crystal: 80, titanium: 40 }); P.colony.t -= 3 * 3600000; }
  await click(a, 'Overview'); await wait(500);
  await shot(a, '5-colony'); await audit(a, 'colony');
  await click(a, 'Star Map'); await wait(900);
  await shot(a, '6-map'); await audit(a, 'star map');

  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'PAGE ERRORS: none');
  console.log(fails ? `${fails} FAILED` : CLASSIC ? 'CLASSIC RUN (tells reported, not enforced)' : 'ALL PASS');
  app.exit(fails || errors.length ? 1 : 0);
});
