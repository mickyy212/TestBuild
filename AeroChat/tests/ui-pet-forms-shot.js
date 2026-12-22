// A look at the eight adult forms in the real page (stage 22b): each form's idle habit, paused at its busiest moment,
// and its own trick (/me shows off), in the pixel look and the classic look. Writes one sheet: forms-1-sheet.png.
// Not a test in run.js; run it on its own when the forms change. Port 8837, throwaway data.
process.env.PORT = '8837';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..'), DATA = path.join(__dirname, 'testdata-uiforms');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const wait = ms => new Promise(r => setTimeout(r, ms)), errors = [], fails = [];
const check = (n, c, x = '') => { if (!c) fails.push(n); console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + JSON.stringify(x)}`); };
const H = P.HOUR;
// where each idle habit moves most (percent of its 7 second loop)
const BUSY = { explorer: 72, racer: 83, stargazer: 75, gamer: 79, popstar: 66, partypet: 85, guardian: 79, chef: 79 };
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  async function open(name, url = '?quiet') {
    const w = new BrowserWindow({ width: 1280, height: 860, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'forms' + name } });
    w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`[${name}] ${e.message} (line ${e.lineNumber})`); });
    const u = { w, name };
    u.js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) console.log(r, '<<', code.trim().slice(0, 90)); return r; });
    u.until = async (code, ms = 5000) => { const t = Date.now(); let r; while (!(r = await u.js(`return (${code});`)) && Date.now() - t < ms) await wait(60); return r; };
    u.say = t => u.js(`msgIn.value = ${JSON.stringify(t)}; sendBtn.click();`);
    u.shut = () => u.js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
    await w.loadURL('http://127.0.0.1:8837/' + url); await u.until(`!!document.getElementById('modeBtn')`);
    await u.js(`document.getElementById('modeBtn').click(); nameIn.value='${name}'; pwIn.value='bubbles12'; pw2In.value='bubbles12'; signonBtn.click();`);
    await u.until(`document.getElementById('app').classList.contains('on') && document.querySelector('#petStrip .cp')`); await wait(500); await u.shut();
    u.acc = chat._accounts.get(name.toLowerCase());
    return u;
  }
  const a = await open('Asteroia'), b = await open('SkyDreamer', '?quiet&classic'), M = b.acc.eco.pet.life;
  for (const l of [a.acc.eco.pet.life, M]) { l.born -= 300 * H; l.surprise = false; l.nextPoop = Date.now() + 9 * H; l.food = 80; l.fun = 80; l.energy = 95; l.sick = 0; }
  Object.assign(b.acc.eco.pet, { name: 'Comet', species: 'bubblet' }); Object.assign(M, { canGrow: false, bond: 16 });
  const at = sel => `document.querySelector('#petStrip .cp[title*="Comet"]${sel || ''}')`;
  const crop = async (u, n) => { const r = await u.js(`const r = ${at()}.getBoundingClientRect(); return { x: Math.max(0, Math.round(r.left - 55)), y: Math.max(0, Math.round(r.top - 75)), width: Math.round(r.width + 110), height: Math.round(r.height + 85) };`);
    return 'data:image/png;base64,' + (await u.w.webContents.capturePage(r)).toPNG().toString('base64'); };
  const rows = { 'Idle, pixel': [], 'Idle, classic': [], 'Trick, pixel': [], 'Trick, classic': [] }, forms = Object.keys(BUSY);
  for (const f of forms) {
    M.look = f; chat._petMinute();
    const shown = (await a.until(`!!${at(' .pet-anim.f-' + f)}`)) && (await b.until(`!!${at(' .pet-anim.f-' + f)}`));
    const idle = shown && await a.js(`return getComputedStyle(${at(' .pet-anim > *')}).animationName;`);
    check(`${f}: shown in both looks with its own habit`, shown && /^id/.test(idle || ''), idle);
    await wait(2600); // a new look runs in from the side first
    for (const [u, look] of [[a, 'pixel'], [b, 'classic']]) {
      await u.js(`document.querySelectorAll('#petStrip .cp-say').forEach(x => x.remove()); const e = ${at(' .pet-anim > *')}; e.style.animationDelay = '-${BUSY[f] * .07}s'; e.style.animationPlayState = 'paused';`); await wait(120);
      rows['Idle, ' + look].push(await crop(u, f));
      await u.js(`const e = ${at(' .pet-anim > *')}; e.style.animationDelay = ''; e.style.animationPlayState = '';`);
    }
    await wait(2000); await b.say('/me shows off');
    check(`${f}: its trick plays`, (await a.until(`!!${at(' .cp-bit')}`)) && (await b.until(`!!${at(' .cp-bit')}`)));
    await wait(650); rows['Trick, pixel'].push(await crop(a, f)); rows['Trick, classic'].push(await crop(b, f));
    await wait(2200);
  }
  // put the crops on one sheet
  const s = new BrowserWindow({ width: 1900, height: 900, show: false, webPreferences: { offscreen: true } });
  const cell = src => `<td><img src="${src}"></td>`;
  const html = `<body style="margin:8px;font:13px Verdana,sans-serif;background:#eef6fc"><table style="border-spacing:4px"><tr><th></th>${forms.map(f => `<th>${f}</th>`).join('')}</tr>${Object.entries(rows).map(([k, v]) => `<tr><th style="text-align:right;white-space:nowrap">${k}</th>${v.map(cell).join('')}</tr>`).join('')}</table></body>`;
  await s.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)); await wait(400);
  const size = await s.webContents.executeJavaScript(`({ width: document.querySelector('table').offsetWidth + 16, height: document.querySelector('table').offsetHeight + 16 })`);
  s.setContentSize(size.width, size.height); await wait(400);
  fs.writeFileSync(path.join(OUT, 'forms-1-sheet.png'), (await s.webContents.capturePage({ x: 0, y: 0, ...size })).toPNG());
  check('no console errors', !errors.length, errors); console.log(fails.length ? `${fails.length} FAILURES` : 'ALL PASS'); app.exit(fails.length ? 1 : 0);
});
