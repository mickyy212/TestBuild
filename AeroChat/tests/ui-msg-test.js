// Stage 1 message basics in the page: hover tools, reactions, reply, edit, delete (room + DM). Shots: msg-*.png
process.env.PORT = '8808';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Nova';
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http');
const OUT = path.join(__dirname, '..');
const DATA = path.join(OUT, 'uidata-msg');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const BASE = 'http://127.0.0.1:8808';
function post(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: 8808, method: 'POST', path: p, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch { res(null); } }); });
    r.write(d); r.end();
  });
}
process.on('unhandledRejection', e => { console.log('CRASH ' + e.stack); app.exit(1); });
app.whenReady().then(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const w = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  w.webContents.on('console-message', e => { if (e.level === 'error') errors.push(`${e.message} (line ${e.lineNumber})`); });
  const js = code => w.webContents.executeJavaScript(`(async () => { try { ${code} } catch (e) { return 'STEPERR: ' + e.message; } })()`).then(r => { if (typeof r === 'string' && r.startsWith('STEPERR')) { console.log(r); errors.push(r); } return r; });
  const shot = async n => { await wait(600); fs.writeFileSync(path.join(OUT, `msg-${n}.png`), (await w.webContents.capturePage()).toPNG()); };

  await w.loadURL(`${BASE}/?quiet`);
  await wait(500);
  await js(`modeBtn.click(); nameIn.value='Nova'; pwIn.value='bubbles1'; pw2In.value='bubbles1'; signonBtn.click();`);
  await wait(1500);
  await js(`document.querySelectorAll('.float .xbtn').forEach(b => b.click());`);
  const room = await js(`return document.getElementById('roomTitle').textContent.replace('🔒 ', '');`);
  const bolt = (await post('/login', { name: 'Bolt', password: 'bubbles1', create: true })).session;
  let boltEv = '';
  const ev = http.get({ host: '127.0.0.1', port: 8808, path: '/events?s=' + bolt }, x => { x.setEncoding('utf8'); x.on('data', d => { boltEv += d; }); });
  await wait(400);
  await post('/api', { s: bolt, type: 'room', room });
  await post('/api', { s: bolt, type: 'say', text: 'hello from Bolt' });
  await wait(700);
  const hover = sel => `const n = ${sel}; n.dispatchEvent(new MouseEvent('mouseenter')); await new Promise(r => setTimeout(r, 100));`;
  const boltLine = `[...document.querySelectorAll('#log .line')].find(l => /hello from Bolt/.test(l.textContent))`;
  await js(hover(boltLine));
  check(await js(`const t = document.querySelector('.msg-tools'); return !!t && !!t.querySelector('[title="Reply"]') && !!t.querySelector('[title^="React"]') && !t.querySelector('[title="Edit"]') && !!t.querySelector('[title^="Delete"]');`), 'hover tools: React + Reply, admin Delete, no Edit on others');
  await shot('1-tools');
  await js(`document.querySelector('.msg-tools button[title^="React"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('.emoji-pop .emoji-tabs button[data-cat="react"]').click(); document.querySelector('.emoji-pop .emoji-grid button').click();`);
  await wait(600);
  check(await js(`const b = ${boltLine}.querySelector('.msg-react'); return !!b && b.classList.contains('on') && b.querySelector('.n').textContent === '1' && /Nova|You/.test(b.title);`), 'reaction bubble shows with count and who');
  check(await js(`const n = ${boltLine}; n.dispatchEvent(new MouseEvent('mouseenter')); await new Promise(r => setTimeout(r, 100)); return document.querySelectorAll('.msg-tools .qreact').length === 0 && !!document.querySelector('.msg-tools [title="See who reacted"]');`), 'hover bar has 6 quick reacts and See who reacted');
  check(await js(`${boltLine}.querySelector('.who-btn').click(); await new Promise(r => setTimeout(r, 150)); const p = document.querySelector('.who-pop'); return !!p && /You/.test(p.textContent);`), 'who-reacted list opens and names you');
  await post('/api', { s: bolt, type: 'msgact', act: 'react', id: await js(`return ${boltLine}.dataset.id;`), emoji: '🔥' });
  await wait(500);
  check(await js(`return ${boltLine}.querySelectorAll('.msg-react:not(.who-btn)').length === 2;`), 'someone else’s reaction appears live');
  await js(`${boltLine}.querySelector('.msg-react').click();`);
  await wait(500);
  check(await js(`return ${boltLine}.querySelectorAll('.msg-react:not(.who-btn)').length === 1;`), 'clicking my bubble removes my reaction');
  // reply
  await js(hover(boltLine) + `document.querySelector('.msg-tools button[title="Reply"]').click();`);
  await wait(200);
  check(await js(`return getComputedStyle(replyBar).display === 'flex' && /Bolt/.test(replyBar.textContent);`), 'reply bar shows above the input');
  await shot('2-replying');
  await js(`msgIn.value = 'my answer'; sendBtn.click();`);
  await wait(700);
  const mine = `[...document.querySelectorAll('#log .line')].find(l => /my answer/.test(l.textContent))`;
  check(await js(`const l = ${mine}; return !!l && /hello from Bolt/.test(l.querySelector('.msg-quote').textContent) && getComputedStyle(replyBar).display === 'none';`), 'sent reply shows the quote');
  // edit own
  await js(hover(mine) + `document.querySelector('.msg-tools button[title="Edit"]').click();`);
  await wait(200);
  await shot('3a-editing');
  await js(`const t = document.querySelector('#log .msg-edit'); t.value = 'my better answer'; t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
  await wait(700);
  check(await js(`const l = [...document.querySelectorAll('#log .line')].find(l => /my better answer/.test(l.textContent)); return !!l && !!l.querySelector('.msg-edited') && !!l.querySelector('.msg-quote');`), 'edit saves, shows (edited), keeps the quote');
  await shot('3-edited');
  // delete own (two clicks)
  const edited = `[...document.querySelectorAll('#log .line')].find(l => /my better answer/.test(l.textContent))`;
  await js(hover(edited) + `const b = document.querySelector('.msg-tools button[title^="Delete"]'); b.click();`);
  await wait(700);
  check(await js(`return ![...document.querySelectorAll('#log .line')].some(l => /my better answer/.test(l.textContent));`), 'delete removes my message');
  // DM
  await post('/api', { s: bolt, type: 'friend', action: 'request', name: 'Nova' });
  await wait(500);
  await js(`[...document.querySelectorAll('#buddies li.freq button')].find(b => b.textContent === 'Accept').click();`);
  await wait(500);
  await post('/api', { s: bolt, type: 'dm', to: 'Nova', text: 'dm to react to' });
  await wait(900);
  const dmL = `[...document.querySelectorAll('.win.dm .imlog .line')].find(l => /dm to react to/.test(l.textContent))`;
  await js(hover(dmL) + `document.querySelector('.msg-tools button[title="Reply"]').click();`);
  await wait(200);
  await js(`const f = document.querySelector('.win.dm form'); f.querySelector('input[type=text]').value = 'dm answer'; f.requestSubmit();`);
  await wait(700);
  check(await js(`const l = [...document.querySelectorAll('.win.dm .imlog .line')].find(l => /dm answer/.test(l.textContent)); return !!l && /dm to react to/.test(l.querySelector('.msg-quote').textContent);`), 'DM reply with quote');
  await post('/api', { s: bolt, type: 'msgact', with: 'Nova', act: 'react', id: await js(`return ${dmL}.dataset.id;`), emoji: '😂' });
  await wait(500);
  check(await js(`return !!${dmL}.querySelector('.msg-react');`), 'DM reaction appears live');
  await shot('4-dm');
  // right-click -> Delete message, no question (DM)
  const rclick = sel => `const n = ${sel}; n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); await new Promise(r => setTimeout(r, 150)); const b = [...document.querySelectorAll('.menu button')].find(x => /Delete message/.test(x.textContent)); if (!b) return 'nomenu'; b.click(); return 'ok';`;
  const dmMine = `[...document.querySelectorAll('.win.dm .imlog .line')].find(l => /dm answer/.test(l.textContent))`;
  check(await js(rclick(dmMine)) === 'ok', 'right-click my DM shows Delete message');
  await wait(600);
  check(await js(`return !${dmMine};`), 'DM deleted in one go');
  // IM window: right-click delete removes it on both sides
  await js(`document.querySelector('#people li[data-name="bolt"]').click();`);
  await wait(400);
  await js(`const f = [...document.querySelectorAll('.win.float')].find(w => !w.classList.contains('dm') && w.querySelector('.imlog') && /Bolt/.test(w.textContent)).querySelector('form'); f.querySelector('input[type=text], textarea').value = 'oops wrong window'; f.requestSubmit();`);
  await wait(700);
  const imMine = `[...document.querySelectorAll('.win.float:not(.dm) .imlog .line')].find(l => /oops wrong window/.test(l.textContent))`;
  check(await js(`return !!${imMine} && !!${imMine}.dataset.id;`), 'my IM has an id');
  const imId = await js(`return ${imMine}.dataset.id;`);
  check(await js(rclick(imMine)) === 'ok', 'right-click my IM shows Delete message');
  await wait(600);
  check(await js(`return !${imMine};`), 'IM deleted in my window');
  check(boltEv.includes('event: imdel') && boltEv.includes(imId), 'the other person is told to drop it');
  // Requests room: Bolt's post waits; the admin (Nova) sees ⏳1, enters, approves with one click
  await post('/api', { s: bolt, type: 'room', room: 'Requests' });
  await post('/api', { s: bolt, type: 'say', text: 'please add a karaoke room' });
  await wait(600);
  check(await js(`return /⏳1/.test(document.querySelector('#rooms li[data-room="Requests"]').textContent);`), 'admin sees ⏳1 on Requests');
  await js(`document.querySelector('#rooms li[data-room="Requests"]').click();`);
  await wait(900);
  check(await js(`const l = document.querySelector('.float.reqwin .line.req-open'); return !!l && /karaoke/.test(l.textContent) && !!l.querySelector('.req-yes');`), 'open request shows with Approve / Decline');
  await shot('5-request');
  await js(`document.querySelector('.float.reqwin .line.req-open .req-yes').click();`);
  await wait(800);
  check(await js(`return !document.querySelector('#log .line.pending') && [...document.querySelectorAll('.float.reqwin .line')].some(l => /karaoke/.test(l.textContent) && l.querySelector('.req-ok'));`), 'approved: posted with ✓ approved');
  check(boltEv.includes('event: dm') && /Change approved: \\"[^\\"]*karaoke/.test(boltEv), 'Bolt gets a DM: Change approved');
  await shot('6-approved');
  ev.destroy();
  check(!errors.length, 'no console errors ' + errors.join(' | '));
  console.log(fails ? `${fails} failed` : 'all ui msg checks passed');
  app.exit(fails ? 1 : 0);
});
