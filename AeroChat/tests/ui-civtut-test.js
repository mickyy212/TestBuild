// UI test: a brand-new player opens the 📖 Tutorial and plays through every chapter. Port 8812, throwaway data.
process.env.PORT = '8812';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-civtut');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const W = Number(process.env.W || 1280), Hh = Number(process.env.H || 800), PRE = process.env.PRE || 't';
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: W, height: Hh, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.setFrameRate(30);
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r, '<<', code.trim().slice(0, 90)); errors.push(r); } return r; });
  const shot = async n => { await wait(500); fs.writeFileSync(path.join(OUT, `${PRE}-${n}.png`), (await w.webContents.capturePage()).toPNG()); };
  // a second player so the map and trade screens have someone in them
  await fetch('http://127.0.0.1:8812/login', { method: 'POST', body: JSON.stringify({ name: 'Pip', password: 'pw1234', create: true }) });
  civ.api('pip', 'Pip', { type: 'civ.found', ptype: 'desert', name: 'Dunetown' });
  await w.loadURL('http://127.0.0.1:8812/?quiet');
  await wait(400);
  await js(`document.getElementById('modeBtn').click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  await js(`document.getElementById('toasts').style.display = 'none'; coloniesBtn.click();`);
  await wait(800);
  await js(`document.querySelector('.cv-tutbtn').click(); await new Promise(r => setTimeout(r, 500));`);
  await shot('0-menu');
  // hover tip check
  const tip = await js(`const c = document.querySelector('.cv-nav .btn'); c.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise(r => setTimeout(r, 100)); const t = document.querySelector('.cv-tip'); return t && t.style.display === 'block' ? t.textContent : 'NO TIP';`);
  console.log('hover tip:', tip);
  await js(`[...document.querySelectorAll('.cv-tutmenu button')].find(b => b.textContent.includes('Start')).click();`);
  await wait(600);
  const seen = [];
  let topped = false, n = 0;
  for (let i = 0; i < 240; i++) {
    const st = await js(`const b = document.querySelector('.cv-tut'); if (!b) return { gone: true };
      return { ch: b.querySelector('.ch')?.textContent, t: b.querySelector('.t')?.textContent, next: b.querySelector('.next')?.textContent || '', missing: b.classList.contains('missing'), busy: b.classList.contains('busy'), done: !!b.querySelector('.t') && b.querySelector('.t').textContent.startsWith('Chapter complete') };`);
    if (!st || st.gone) break;
    if (st.busy) { await wait(300); continue; }
    if (st.done) {
      seen.push(`== ${st.ch} complete`);
      await shot(`c${++n}-${st.ch.split(' ')[1].toLowerCase()}`);
      const more = await js(`const b = [...document.querySelectorAll('.cv-tut button')].find(x => x.textContent.startsWith('Next:')); if (b) { b.click(); return true; } [...document.querySelectorAll('.cv-tut button')].find(x => x.textContent.includes('Done')).click(); return false;`);
      if (!more) break;
      await wait(700);
      continue;
    }
    seen.push(`${st.ch} | ${st.t}${st.missing ? ' (MISSING)' : ''}${st.next.startsWith('Skip') ? ' [action]' : ''}`);
    if ([3, 6, 14, 26, 33, 40].includes(i)) await shot(`s${i}`);
    const NEWSHOT = { 'Who’s coming 🔭': 'new-enemy', 'Galaxy Market 🪙': 'new-market', 'Alien upgrades 👾': 'new-alien', 'Tricks 🎩': 'new-pet', 'The Hive Ark ⚔️': 'new-ark' };
    if (NEWSHOT[st.t]) await shot(NEWSHOT[st.t]);
    if (st.next.startsWith('Skip') && !st.missing) {
      // do what the bubble asks: click the highlighted thing
      await js(`const h = document.querySelector('.cv-tut-hi').getBoundingClientRect();
        const at = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2);
        const t = (at.closest('.item, .cv-row') && at.closest('.item, .cv-row').querySelector('button.green:not([disabled])')) || at.closest('button, .tab, .cv-tech, .cv-pl') || at;
        t.click();`);
      await wait(900);
      const still = await js(`return document.querySelector('.cv-tut .t')?.textContent;`);
      if (still === st.t) { seen.push('   (action did not advance; skipping)'); await js(`document.querySelector('.cv-tut .next').click();`); await wait(500); }
    } else {
      await js(`document.querySelector('.cv-tut .next').click();`);
      await wait(600);
    }
    if (!topped && civ._world().players.nova && civ._world().players.nova.home) {
      topped = true;
      Object.assign(civ._world().players.nova.res, { metal: 2000, minerals: 2000, food: 2000, energy: 1500, science: 400 });
    }
  }
  console.log(seen.join('\n'));
  const tut = (civ._world().players.nova || {}).tut;
  console.log('chapters saved on the server:', JSON.stringify(tut));
  const want = ['basics', 'build', 'farm', 'collect', 'hab', 'research', 'ships', 'hub', 'enemy', 'market', 'alien', 'pets'], left = want.filter(c => !(tut || []).includes(c));
  if (left.length) console.log('FAIL chapters not finished: ' + left.join(', '));
  const missing = seen.filter(x => / \| (Who’s coming|Ships for one job|Galaxy Market|Alien upgrades|Deep research|Titanium|Your pet|Growing up|Tricks|Mini-games|Races|Eggs|The Hive Ark|Patrol weeks).*\(MISSING\)/.test(x));
  if (missing.length) console.log('FAIL new steps with nothing to point at:\n' + missing.join('\n'));
  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'no page errors');
  process.exit(left.length || missing.length || errors.length ? 1 : 0);
});
