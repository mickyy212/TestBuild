// Stage 40: one person signed on from a desktop and a phone at the same time. Port 8870 (fake push service 8873).
process.env.PORT = '8870'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'boss';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const DATA = path.join(__dirname, 'testdata-devices', 'data'); fs.rmSync(path.dirname(DATA), { recursive: true, force: true });
const chat = require('../server.js'), P = 8870;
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
let pushes = 0; http.createServer((q, r) => { q.resume(); q.on('end', () => { pushes++; r.writeHead(201); r.end(); }); }).listen(8873, '127.0.0.1');
(async () => {
  await chat.start({ dataDir: DATA, log() {} });
  const desk = await on('Ann', true), bob = await on('Bob', true), boss = await on('Boss', true), A = chat._accounts.get('ann');
  await api(desk.s, 'status', { status: 'away', away: 'lunch' });
  const phone = await on('Ann'), both = [desk, phone], N = (u, t) => u.n(t), S = (u, t) => u.ev.filter(e => e[0] === t).map(e => e[1]);
  check('both stay signed on', !desk.n('kicked') && (await api(desk.s, 'directory')).code === 200 && (await api(phone.s, 'directory')).code === 200);
  check('the second device takes over the status', phone.last('hello').mine.status === 'away' && phone.last('hello').mine.others === 1, phone.last('hello').mine);
  check('no second “has entered” line', S(bob, 'msg').filter(m => m.sys === 'join' && m.from === 'Ann').length === 0);
  const cnt = u => u.last('rooms').list.find(r => r.name === 'Lobby').count;
  check('listed and counted once', bob.last('buddies').list.filter(x => x.name === 'Ann').length === 1 && bob.last('people').list.filter(x => x.name === 'Ann').length === 1 && cnt(bob) === 3, cnt(bob));
  await api(phone.s, 'status', { status: 'available', away: '' }); await wait(80);
  check('status set on one shows on the other', desk.last('mystatus').status === 'available' && bob.last('buddies').list.find(x => x.name === 'Ann').status === 'available');
  await api(phone.s, 'settings', { settings: { blocked: ['x'] } }); await wait(80);
  check('settings reach the other device', desk.last('settings').settings.blocked[0] === 'x' && !phone.n('settings'));
  // rooms are per device
  await api(phone.s, 'room', { room: 'Gaming' }); await wait(80);
  check('each device has its own room', phone.last('room').room === 'Gaming' && desk.last('room').room === 'Lobby');
  await api(bob.s, 'say', { text: 'hi lobby' }); await wait(80);
  check('no unread count for a room open on another device', S(desk, 'msg').some(m => m.text === 'hi lobby') && !phone.n('unread'));
  // messages
  await api(bob.s, 'im', { to: 'Ann', text: 'yo' }); await wait(80); check('a TC reaches both', both.every(u => S(u, 'im').some(m => m.text === 'yo')));
  await api(phone.s, 'im', { to: 'Bob', text: 'back' }); await wait(80);
  check('an answer shows on both, once', both.every(u => S(u, 'im').filter(m => m.text === 'back').length === 1) && S(desk, 'im').at(-1).echo && !S(phone, 'im').at(-1).echo && S(bob, 'im').filter(m => m.text === 'back').length === 1);
  await api(phone.s, 'im', { to: 'Ann', text: 'self' }); await wait(80); check('a note to yourself comes once per device', both.every(u => S(u, 'im').filter(m => m.text === 'self').length === 1));
  await api(bob.s, 'friend', { action: 'request', name: 'Ann' }); await wait(80); check('friend request on both', both.every(u => u.last('friends').incoming[0] === 'Bob'));
  await api(phone.s, 'friend', { action: 'accept', name: 'Bob' }); await api(bob.s, 'dm', { to: 'Ann', text: 'psst' }); await wait(80);
  check('a DM reaches both', both.every(u => S(u, 'dm').some(m => m.text === 'psst')));
  await api(phone.s, 'dmread', { with: 'Bob' }); await wait(80); check('read on one, read on the other', desk.last('friends').unread && !desk.last('friends').unread.Bob && !desk.last('friends').unread.bob, desk.last('friends').unread);
  // calls
  const call = (u, to, kind, id, data) => api(u.s, 'call', { to, kind, id, data }), C = (u, id) => S(u, 'call').filter(c => c.id === id).map(c => c.kind + (c.data && c.data.elsewhere ? '*' : '')).join();
  await call(bob, 'Ann', 'ring', 'c1'); await wait(60); check('a call rings on both', C(desk, 'c1') === 'ring' && C(phone, 'c1') === 'ring');
  await call(phone, 'Bob', 'accept', 'c1'); await wait(60); check('answered on the phone: the desktop stops ringing', C(desk, 'c1') === 'ring,hangup*' && C(bob, 'c1') === 'accept', [C(desk, 'c1'), C(bob, 'c1')]);
  await call(bob, 'Ann', 'offer', 'c1', { sdp: 'x' }); await call(desk, 'Bob', 'hangup', 'c1'); await wait(60);
  check('the call goes on with the phone only', C(phone, 'c1') === 'ring,offer' && C(desk, 'c1') === 'ring,hangup*' && C(bob, 'c1') === 'accept', [C(phone, 'c1'), C(bob, 'c1')]);
  await call(desk, 'Bob', 'accept', 'c1'); await wait(60); check('answering too late just stops', C(desk, 'c1') === 'ring,hangup*,hangup*' && C(bob, 'c1') === 'accept');
  await call(phone, 'Bob', 'hangup', 'c1'); await wait(60); check('hanging up reaches the caller', C(bob, 'c1') === 'accept,hangup');
  await call(bob, 'Ann', 'ring', 'c2'); await call(phone, 'Bob', 'hangup', 'c2'); await wait(60); check('a ringing phone that closes its page doesn’t end the call', C(bob, 'c2') === '');
  await call(desk, 'Bob', 'decline', 'c2'); await wait(60); check('declined on one: both stop', C(bob, 'c2') === 'decline' && C(phone, 'c2') === 'ring,hangup*');
  await call(desk, 'Bob', 'ring', 'c3'); await call(bob, 'Ann', 'accept', 'c3'); await wait(60); check('my own call answers only on the device I called from', C(desk, 'c3') === 'accept' && C(phone, 'c3') === '');
  // voice: one seat, moves along
  await api(phone.s, 'room', { room: 'Lobby' });
  await api(bob.s, 'voice', { kind: 'join', room: 'Lobby' }); await api(desk.s, 'voice', { kind: 'join', room: 'Lobby' });
  const v = await api(phone.s, 'voice', { kind: 'join', room: 'Lobby' }); await wait(80);
  check('voice moves to the phone, one seat', v.code === 200 && v.body.list.filter(x => x.name === 'Ann').length === 1 && S(desk, 'voice').some(x => x.left) && desk.last('toast').text.includes('other device'), v.body);
  const v0 = desk.n('vsig'); await api(bob.s, 'voice', { kind: 'sig', to: 'Ann', data: { a: 1 } }); await wait(60); check('voice setup goes to the phone', phone.n('vsig') === 1 && desk.n('vsig') === v0);
  // points
  await api(phone.s, 'daily'); await wait(80); check('points show on the other device', desk.last('eco') && desk.last('eco').points === A.eco.points, desk.last('eco') && desk.last('eco').points);
  // push: only when no device is being looked at
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  await api(phone.s, 'push', { act: 'on', sub: { endpoint: 'http://127.0.0.1:8873/x', keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } } });
  await phone.off(); await api(bob.s, 'dm', { to: 'Ann', text: '1' }); await wait(200); check('at the desktop: the phone stays quiet', pushes === 0, pushes);
  await api(desk.s, 'idle', { idle: true, idleSeconds: 600 }); await api(bob.s, 'dm', { to: 'Ann', text: '2' }); await wait(300); check('desktop left alone: the phone buzzes', pushes === 1, pushes);
  // leaving
  const p2 = await on('Ann'); await wait(60);
  check('in use on one device: not idle', !bob.last('buddies').list.find(x => x.name === 'Ann').idleSince && p2.last('hello').missed === null);
  await p2.off(); await wait(60); check('one device off: still online', bob.last('buddies').list.some(x => x.name === 'Ann'));
  const p3 = await on('Ann'); await api(boss.s, 'roomkick', { name: 'Ann' }); await wait(80); check('removed from the room on every device', !bob.last('people').list.some(x => x.name === 'Ann'), bob.last('people').list.map(x => x.name));
  await api(p3.s, 'signoutall'); await wait(80); check('sign out everywhere else still works', desk.n('kicked') === 1 && !p3.n('kicked'));
  for (let i = 0; i < 6; i++) await on('Ann'); await wait(80); check('at most 6 devices: the oldest goes', p3.n('kicked') === 1);
  await api(boss.s, 'admin', { action: 'kick', name: 'Ann' }); await wait(100); check('an admin kick hits all of them', !bob.last('buddies').list.some(x => x.name === 'Ann'));
  console.log(failN ? failN + ' FAILED' : 'ALL PASS'); process.exit(failN ? 1 : 0);
})();
