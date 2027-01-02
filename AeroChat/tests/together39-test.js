// Stage 39: unread rooms, what you missed, room pushes to a phone, event nights, the app download. Port 8867 (fake push service 8868).
process.env.PORT = '8867'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'boss';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const DATA = path.join(__dirname, 'testdata-together39', 'data'); fs.rmSync(path.dirname(DATA), { recursive: true, force: true });
const chat = require('../server.js'), P = 8867;
let failN = 0; const check = (n, c, x = '') => { if (!c) failN++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, b) => { const r = await fetch(`http://127.0.0.1:${P}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return { code: r.status, body: r.status === 204 ? null : await r.json().catch(() => null) }; };
const api = (s, type, d = {}) => post('/api', { s, type, ...d });
async function on(name, create) {
  const s = (await post('/login', { name, password: 'bubbles1', create })).body.session, ev = [];
  const req = http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + s }, r => { let b = ''; r.setEncoding('utf8').on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const m = /^event: (.*)\ndata: (.*)$/s.exec(b.slice(0, i)); if (m) ev.push([m[1], JSON.parse(m[2])]); b = b.slice(i + 2); } }); r.on('error', () => {}); });
  req.on('error', () => {}); await wait(200);
  return { s, ev, off: async () => { req.destroy(); await wait(150); }, last: t => (ev.filter(e => e[0] === t).at(-1) || [])[1], n: t => ev.filter(e => e[0] === t).length };
}
let pushes = 0; http.createServer((q, r) => { q.resume(); q.on('end', () => { pushes++; r.writeHead(201); r.end(); }); }).listen(8868, '127.0.0.1');
(async () => {
  await chat.start({ dataDir: DATA, log() {} });
  const boss = await on('Boss', true), ann = await on('Ann', true), A = chat._accounts.get('ann');
  const unread = (u, room) => (u.last('rooms').list.find(r => r.name === room) || {}).unread;
  await api(boss.s, 'room', { room: 'Gaming' }); await wait(100);
  check('nothing unread at first', unread(ann, 'Gaming') === undefined);
  await api(boss.s, 'say', { text: 'one' }); await api(boss.s, 'say', { text: 'two' }); await wait(100);
  check('people elsewhere hear about it right away', ann.n('unread') === 2 && ann.last('unread').room === 'Gaming' && boss.n('unread') === 0);
  await api(boss.s, 'topic', { text: 'x' }); await wait(100);
  check('counted: 2 (notices don’t count)', unread(ann, 'Gaming') === 2, unread(ann, 'Gaming'));
  await api(ann.s, 'room', { room: 'Gaming' }); await api(ann.s, 'room', { room: 'Lobby' }); await wait(100);
  check('reading the room clears it', unread(ann, 'Gaming') === undefined);
  // private rooms stay private
  await api(boss.s, 'room', { room: 'Secret', private: true }); const before = ann.n('unread'); await api(boss.s, 'say', { text: 'hush' }); await wait(100);
  check('a private room tells nobody', ann.n('unread') === before && !ann.last('rooms').list.some(r => r.name === 'Secret'));
  // missed
  await ann.off(); await api(boss.s, 'room', { room: 'Music' }); await api(boss.s, 'say', { text: 'new song!' }); await wait(50);
  let back = await on('Ann'); check('a short break: no window', back.last('hello').missed === null); await back.off();
  A.lastSeen = Date.now() - 3 * 3600000; A.roomSeen.Music = Date.now() - 3 * 3600000;
  await api(boss.s, 'room', { room: 'Secret', private: true }); await api(boss.s, 'say', { text: 'hush2' });
  back = await on('Ann'); const m = back.last('hello').missed;
  check('after 3 hours: what you missed, newest line, no private room', m && m.rooms.length === 1 && m.rooms[0].name === 'Music' && m.rooms[0].n === 1 && m.rooms[0].last.text === 'new song!', m);
  // push for a room
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  const reg = await api(back.s, 'push', { act: 'on', sub: { endpoint: 'http://127.0.0.1:8868/x', keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } } });
  await back.off(); await api(boss.s, 'room', { room: 'Music' });
  A.settings = A.settings || {}; A.settings.roomNotify = { music: 'pc' }; await api(boss.s, 'say', { text: 'a' }); await wait(200); check('no push for a room set to "not on my phone"', reg.code === 204 && pushes === 0, [reg, pushes]);
  A.settings.roomNotify = {};
  await api(boss.s, 'say', { text: 'b' }); await api(boss.s, 'say', { text: 'c' }); await wait(300);
  check('a room pushes without being asked, once and not for each message', pushes === 1, pushes);
  A.settings.roomNotify = { music: 'none' }; await api(boss.s, 'say', { text: 'hey @Ann' }); await wait(300);
  check('a silenced room doesn’t push @mentions either', pushes === 1, pushes);
  // event nights
  const at = Date.now() + 3600000;
  check('only the admin plans events', (await api(back.s, 'admin', { action: 'nightadd', title: 'x', room: 'Gaming', at })).code !== 200);
  check('no event in the past or without a real room', (await api(boss.s, 'admin', { action: 'nightadd', title: 'x', room: 'Gaming', at: Date.now() - 1 })).code === 400 && (await api(boss.s, 'admin', { action: 'nightadd', title: 'x', room: 'Secret', at })).code === 400);
  check('planned', (await api(boss.s, 'admin', { action: 'nightadd', title: 'Movie night', room: 'Gaming', at })).code === 200);
  back = await on('Ann'); let n = back.last('hello').nights[0]; check('everyone sees it at sign-on', n && n.title === 'Movie night' && n.at === at && !n.mine && n.going.join() === 'Boss', n);
  await api(back.s, 'night', { id: n.id, go: true }); await wait(100); n = back.last('nights').list[0]; check('I’m in', n.mine && n.going.length === 2);
  await back.off(); pushes = 0; const N = chat._nights()[0];
  chat._nightTick(); await wait(100); check('an hour before: quiet', pushes === 0 && boss.n('nightsoon') === 0);
  N.at = Date.now() + 10 * 60000; chat._nightTick(); chat._nightTick(); await wait(300);
  check('15 minutes before: one reminder, on the phone too', pushes === 1 && boss.n('nightsoon') === 1 && /in 10 minutes/.test(boss.last('nightsoon').text), [pushes, boss.last('nightsoon')]);
  N.at = Date.now() - 1000; chat._nightTick(); await wait(300); check('at the start: told again', pushes === 2 && boss.last('nightsoon').started === true);
  N.at = Date.now() - 4 * 3600000; chat._nightTick(); await wait(100); check('gone after 3 hours', chat._nights().length === 0 && boss.last('nights').list.length === 0);
  // page files and the app download
  const get = async p => { const r = await fetch(`http://127.0.0.1:${P}${p}`); return { code: r.status, type: r.headers.get('content-type'), text: await r.text() }; };
  for (const f of ['base.css', 'app.js', 'extras.js', 'checkin.js', 'civ-ui.js', 'phone.css']) check(`serves /${f}`, (await get('/' + f)).code === 200);
  check('and nothing outside public', (await get('/server.js')).code === 404 && (await get('/..%2fserver.js')).code === 404 && (await get('/store.js')).code === 404);
  const page = (await get('/')).text; check('no inline script, and the page’s rules forbid it', !/<script>/.test(page) && !/script-src[^;]*unsafe-inline/.test(page));
  check('no app up yet: 404', (await get('/app/latest.json')).code === 404);
  const D = path.join(DATA, '..', 'downloads'); fs.mkdirSync(D); fs.writeFileSync(path.join(D, 'latest.json'), '{"version":"9.9.9"}'); fs.writeFileSync(path.join(D, 'secret.txt'), 'x');
  check('app version served, other files not', JSON.parse((await get('/app/latest.json')).text).version === '9.9.9' && (await get('/app/secret.txt')).code === 404);
  console.log(failN ? failN + ' FAILED' : 'ALL PASS'); process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
