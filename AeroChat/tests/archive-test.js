// Old messages (archive.js): they leave memory, search still finds them, clearing a chat clears them, and all of it stays under a limit. Port 8895.
process.env.PORT = '8895'; process.env.AEROCHAT_TEST_SIGNUP = '1';
const fs = require('fs'), path = require('path'), DATA = path.join(__dirname, 'testdata-archive');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const A = require('../archive.js'), DAY = 86400000, t0 = Date.now() - 400 * DAY, B = 'http://127.0.0.1:8895';
let bad = 0; const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : '  ' + x}`); };
const msg = (i, from = 'Alpha') => ({ id: 'm' + i, from, text: `message number${i} ${i === 7 ? 'walrus' : ''}`, ts: t0 + i * DAY / 4 });
fs.writeFileSync(path.join(DATA, 'rooms.json'), JSON.stringify([{ name: 'Lobby', messages: Array.from({ length: 1099 }, (_, i) => msg(i)) }]));
const chat = require('../server.js'), post = (p, b) => fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ code: r.status, body: await r.json().catch(() => null) }));
const rooms = () => JSON.parse(fs.readFileSync(path.join(DATA, 'rooms.json'), 'utf8')).find(r => r.name === 'Lobby').messages, wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await chat.start({ dataDir: DATA, log: () => {} });
  const on = async name => { const r = await post('/login', { mode: 'new', name, password: 'bubbles12', new: true, signup: true, create: true }); const s = r.body && (r.body.session || r.body.s || r.body.token); if (!s) throw new Error('login: ' + JSON.stringify(r)); const ev = await fetch(`${B}/events?s=${s}`); return { s, ev }; };
  const a = await on('Alpha'), b = await on('Auroa'), api = (x, type, d = {}) => post('/api', { s: x.s, type, ...d }); await wait(300);
  const find = async (x, d) => (await api(x, 'search', d)).body.list;
  await api(a, 'room', { room: 'Lobby' }); await api(a, 'say', { room: 'Lobby', text: 'the newest one' }); await wait(1600);
  check('the newest 1,000 stay in memory', rooms().length >= 1000 && rooms().length < 1010 && rooms().at(-1).text === 'the newest one' && rooms()[0].id === 'm100', rooms().length + ' ' + rooms()[0].id);
  let l = await find(a, { q: 'walrus' }); check('search finds one from the archive', l.length === 1 && l[0].id === 'm7' && l[0].from === 'Alpha', JSON.stringify(l));
  l = await find(a, { q: 'message' }); check('50 at most, newest first', l.length === 50 && l[0].id === 'm1098');
  l = await find(a, { q: 'message', before: msg(103).ts }); check('it goes on from memory into the archive, in order, none twice', l.length === 50 && l[0].id === 'm102' && l[2].id === 'm100' && l[3].id === 'm99' && new Set(l.map(m => m.id)).size === 50, l.slice(0, 5).map(m => m.id).join());
  l = await find(a, { q: '', after: msg(40).ts, before: msg(44).ts }); check('by day', l.map(m => m.id).join() === 'm43,m42,m41,m40', l.map(m => m.id).join());
  check('other rooms don’t see it', (await api(a, 'room', { room: 'Gaming' }), await find(a, { q: 'walrus' })).length === 0);
  const names = fs.readdirSync(path.join(DATA, 'archive')); check('one folder, no chat names in it', names.length === 1 && /^room-[0-9a-f]{24}$/.test(names[0]));

  // the DM of two friends, and nobody else's
  A.add('dm', 'alpha|auroa', [{ id: 'd1', from: 'Alpha', text: 'secret pelican', ts: t0 }]); const K = chat._accounts;
  check('strangers can’t search a DM', (await api(b, 'search', { with: 'Alpha', q: 'pelican' })).code === 403);
  K.get('alpha').friends = ['auroa']; K.get('auroa').friends = ['alpha']; l = await find(b, { with: 'Alpha', q: 'pelican' }); check('friends can', l && l.length === 1, JSON.stringify(l));

  // limits, on their own folder
  const D2 = path.join(DATA, 'two'); A.init(D2); const L = { ...A.LIMITS }, big = (m, n) => Array.from({ length: n }, (_, i) => ({ id: m + i, from: 'X', text: require('crypto').randomBytes(300).toString('base64'), ts: Date.UTC(2026, m, 1) + i }));
  A.LIMITS.part = 20000; for (let k = 0; k < 4; k++) A.add('room', 'r', big(0, 50)); check('a big month is cut into parts', A._parts(A._dirOf('room', 'r')).length >= 2, A._parts(A._dirOf('room', 'r')).join());
  A.LIMITS.cap = 60000; A.add('room', 'r', big(1, 50)); A.add('dm', 'q', big(2, 100)); const left = [...A._parts(A._dirOf('room', 'r')), ...A._parts(A._dirOf('dm', 'q'))], size = ['room', 'dm'].flatMap((k, i) => A._parts(A._dirOf(k, 'rq'[i])).map(f => fs.statSync(path.join(A._dirOf(k, 'rq'[i]), f)).size)).reduce((x, y) => x + y, 0);
  check('over the limit the oldest months go first', size <= 60000 && !left.some(f => f.startsWith('2026-01')) && left.some(f => f.startsWith('2026-03')), size + ' ' + left.join());
  Object.assign(A.LIMITS, L); A.add('room', 'z', [{ id: '1', from: 'X', text: 'fine', ts: Date.UTC(2026, 1, 1) }]); fs.writeFileSync(path.join(A._dirOf('room', 'z'), '2026-04-001.gz'), 'not gzip'); const got = []; await A.each('room', 'z', {}, m => { got.push(m.text); }); check('a damaged part doesn’t hide the others', got.join() === 'fine');
  A.add('room', 'z', [{ id: '2', from: 'X', sys: 'join', ts: 1 }, { id: '3', from: 'X', ts: Date.UTC(2026, 2, 1), pic: { id: 'abc' } }]); let pic; await A.each('room', 'z', {}, m => { if (m.id === '3') pic = m; if (m.id === '2') pic = 'sys'; }); check('notices aren’t kept; a picture keeps its number, so it still shows', pic && pic !== 'sys' && pic.pic.id === 'abc');

  A.init(DATA); const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'); check('wherever a room or group is emptied or deleted, its archive goes too', (src.match(/rooms\.delete\(/g) || []).length + 1 === (src.match(/archive\.drop\('room'/g) || []).length && (src.match(/groups\.delete\(/g) || []).length === (src.match(/archive\.drop\('dm'/g) || []).length);
  A.drop('room', 'Lobby'); await api(a, 'room', { room: 'Lobby' }); check('dropped: search no longer finds it', (await find(a, { q: 'walrus' })).length === 0);
  srv.stop(); fs.rmSync(DATA, { recursive: true, force: true }); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
