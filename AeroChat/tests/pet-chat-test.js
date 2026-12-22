// Pets in the chat (stage 22), server side: who sees what, patting, snacks, blocking. Port 8833, throwaway data.
process.env.PORT = '8833';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-petchat');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const out = []; const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + x}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const post = (p, body) => new Promise(res => { const q = http.request({ host: '127.0.0.1', port: 8833, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} res({ status: r.statusCode, body: j }); }); }); q.end(JSON.stringify(body)); });
async function join(name) {
  const r = await post('/login', { name, password: 'pw1234', create: true }), u = { name, s: r.body.session, ev: [] };
  http.get({ host: '127.0.0.1', port: 8833, path: '/events?s=' + u.s }, res => { let b = ''; res.on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const c = b.slice(0, i); b = b.slice(i + 2); const e = /event: (.*)/.exec(c), x = /data: (.*)/.exec(c); if (e) u.ev.push([e[1], JSON.parse(x[1])]); } }); });
  await wait(150);
  u.api = (type, data = {}) => post('/api', { s: u.s, type, ...data });
  u.got = (type, f = () => true) => u.ev.filter(([e, d]) => e === type && f(d)).map(x => x[1]);
  u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life;
  const L = u.life(); L.born -= 30 * P.HOUR; L.surprise = false; // past the egg
  return u;
}
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const a = await join('Ann'), b = await join('Bob'), c = await join('Cat');
  check('hello brings the menu', Object.keys(a.got('hello')[0].petCat.foods).length === 8);
  await a.api('petname', { name: 'Mochi' }); await wait(80);
  check('a new name reaches the room', b.got('pet', d => d.do === 'look' && d.name === 'Ann' && d.pet.name === 'Mochi').length === 1);
  const list = c.got('people').pop().list; check('the room list carries the pets, without secrets', list.length === 3 && list.every(p => p.pet && p.pet.species) && !/tastes|patBy/.test(JSON.stringify(list)));
  let r = await b.api('petdo', { to: 'Ann', do: 'pat' }); await wait(80);
  check('a pat: everyone sees who did it', r.status === 200 && [a, b, c].every(u => u.got('pet', d => d.do === 'pat' && d.by === 'Bob' && d.name === 'Ann').length === 1));
  const msgs = a.got('msg').length;
  r = await b.api('petdo', { to: 'Ann', do: 'snack' }); check('one snack', r.status === 200 && !!r.body.msg);
  r = await b.api('petdo', { to: 'Ann', do: 'snack' }); check('a second one today is refused', r.status === 400 && /today/.test(r.body.error));
  r = await c.api('petdo', { to: 'Ann', do: 'snack' }); check('someone else still can', r.status === 200); await wait(80);
  check('no lines in the message log', a.got('msg').length === msgs);
  check('the owner’s card lists the visitors', a.got('eco').pop().care.visits.map(v => v.who).join() === 'Cat,Bob,Bob');
  check('not your own pet this way', (await a.api('petdo', { to: 'Ann', do: 'pat' })).status === 404);
  // blocking, both ways
  await a.api('settings', { settings: { blocked: ['Bob'] } }); const n = a.got('pet').length, food = a.life().food, pats = JSON.stringify(a.life().patBy);
  a.life().patBy.forEach(p => { p.at = 0; });
  r = await b.api('petdo', { to: 'Ann', do: 'pat' }); const r2 = await b.api('petdo', { to: 'Ann', do: 'snack' }); const r3 = await a.api('petdo', { to: 'Bob', do: 'pat' }); await wait(80);
  check('blocked people can’t touch your pet', r.status === 404 && r2.status === 404 && r3.status === 404 && a.life().patBy.find(p => p.k === 'bob').n === JSON.parse(pats).find(p => p.k === 'bob').n && a.got('pet').length === n);
  await b.api('petdo', { to: 'Cat', do: 'pat' }); await wait(80);
  check('and you don’t see what they do', !a.got('pet', d => d.by === 'Bob' && d.name === 'Cat').length && c.got('pet', d => d.by === 'Bob' && d.name === 'Cat').length === 1);
  await a.api('settings', { settings: {} });
  // greeting
  await b.api('room', { room: 'Gaming' }); await wait(80);
  check('not from another room', (await b.api('petdo', { to: 'Ann', do: 'pat' })).status === 404);
  a.life().asleep = false; a.life().sick = 0; [...chat._sessions.values()].forEach(s => { s.petGreet = 0; });
  a.life().patBy = [{ k: 'bob', n: 5, at: 1 }, { k: 'cat', n: 1, at: 1 }]; b.life().patBy = [];
  await b.api('room', { room: 'Lobby' }); await wait(120);
  check('the one who pats most is greeted', c.got('pet', d => d.do === 'greet' && d.name === 'Ann' && d.by === 'Bob' && /Bob/.test(d.line)).length === 1);
  // invisible people and their pets
  await c.api('status', { status: 'invisible' }); await wait(80);
  check('an invisible person’s pet isn’t there', !a.got('people').pop().list.some(p => p.name === 'Cat') && (await a.api('petdo', { to: 'Cat', do: 'pat' })).status === 404);
  await c.api('status', { status: 'available' });
  // the minute: one note a day, and lines
  for (const u of [a, b, c]) { u.life().food = 90; u.life().fun = 90; u.life().sick = 0; }
  const e0 = a.got('eco').length; for (let i = 0; i < 80; i++) chat._petMinute(); await wait(200);
  const notes = new Set(a.got('eco').slice(e0).map(e => e.care.notice && e.care.notice.at)); check('80 minutes: one note', notes.size === 1 && /show you/.test(a.got('eco').pop().care.notice.text), [...notes].join());
  const said = a.got('pet', d => d.do === 'say'); check('now and then a pet says something, the same for everyone', said.length > 4 && said.length < 45 && said.length === b.got('pet', d => d.do === 'say').length, said.length);
  r = await a.api('care', { action: 'look' }); check('it shows what it found', r.status === 200 && /Mochi/.test(r.body.msg) && !r.body.eco.care.alerts.length);
  check('…with a card to show (stage 35)', r.body.shown && r.body.shown.icon && r.body.shown.name, JSON.stringify(r.body.shown));
  let last; for (let i = 0; i < 12; i++) last = await a.api('petdo', { to: 'Bob', do: 'pat' }); check('no hammering', last.status === 429);
  console.log(out.join('\n')); const bad = out.filter(x => x.startsWith('FAIL')).length; console.log(`${bad} failures`); process.exit(bad ? 1 : 0);
})();
