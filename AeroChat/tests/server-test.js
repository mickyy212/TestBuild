// Protocol test for the expanded server, on port 8799 with a throwaway data folder.
process.env.PORT = '8799';
const path = require('path');
const fs = require('fs');
const http = require('http');
const DATA = path.join(__dirname, 'testdata');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');

const H = '127.0.0.1', P = 8799;
const results = [];
const check = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
function post(p, body) {
  return new Promise(resolve => {
    const req = http.request({ host: H, port: P, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
    });
    req.end(JSON.stringify(body));
  });
}
function stream(session) {
  const u = { events: [], closed: false };
  u.req = http.get({ host: H, port: P, path: '/events?s=' + session }, res => {
    u.status = res.statusCode;
    let buf = '';
    res.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = /event: (.*)/.exec(chunk), da = /data: (.*)/.exec(chunk);
        if (ev) u.events.push([ev[1], JSON.parse(da[1])]);
      }
    });
    res.on('end', () => { u.closed = true; });
  });
  u.got = (type, pred = () => true) => u.events.filter(([e, d]) => e === type && pred(d));
  return u;
}

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  // accounts
  let r = await post('/login', { name: 'Alice', password: 'pw1234', create: true, remember: true });
  check('create account', r.status === 200 && r.body.session && r.body.remember);
  const aRemember = r.body.remember;
  const aSess = r.body.session;
  r = await post('/login', { name: 'alice', password: 'x', create: true });
  check('duplicate name refused', r.status === 409);
  r = await post('/login', { name: 'Alice', password: 'wrong' });
  check('wrong password refused', r.status === 401);
  r = await post('/login', { name: 'Nobody', password: 'pw' });
  check('unknown name refused', r.status === 404);
  r = await post('/login', { name: '1bad', password: 'pw1234', create: true });
  check('bad name refused', r.status === 400);
  r = await post('/login', { name: 'Bob', password: 'secret', create: true });
  const bSess = r.body.session;
  r = await post('/login', { name: 'Carol', password: 'secret', create: true });
  const cSess = r.body.session;

  const A = stream(aSess), B = stream(bSess);
  await wait(300);
  check('hello received', A.got('hello').length === 1 && A.got('hello')[0][1].me.name === 'Alice');
  check('both land in Lobby', A.got('room')[0][1].room === 'Lobby' && B.got('room')[0][1].room === 'Lobby');
  const api = (s, type, data = {}) => post('/api', { s, type, ...data });

  // chat + style + /me + roll
  await api(aSess, 'say', { text: 'hello <b>x</b>', style: { b: true, color: '#c62828', font: 'Comic Sans MS', size: 'l', bg: 'javascript:evil' } });
  await api(aSess, 'say', { text: '/me waves' });
  await api(aSess, 'say', { text: '//roll -dice 3 -sides 20' });
  await wait(200);
  const msgs = B.got('msg', d => d.from === 'Alice' && !d.sys);
  check('styled message delivered', msgs[0] && msgs[0][1].style.b && msgs[0][1].style.font === 'Comic Sans MS' && msgs[0][1].style.bg === '', JSON.stringify(msgs[0] && msgs[0][1].style));
  check('/me action', msgs[1] && msgs[1][1].me && msgs[1][1].text === 'waves');
  const roll = B.got('msg', d => d.sys === 'roll')[0];
  check('dice roll', roll && /rolled 3 20-sided dice: \d+ \d+ \d+$/.test(roll[1].text), roll && roll[1].text);

  // statuses, and TCs that are gone
  await api(aSess, 'friend', { action: 'request', name: 'Bob' }); await api(bSess, 'friend', { action: 'accept', name: 'Alice' });
  await api(bSess, 'status', { status: 'away', away: 'brb %n', mood: 'chilling' });
  await wait(100);
  check('TCs are gone', (await api(aSess, 'im', { to: 'Bob', text: 'hey' })).status === 410);
  await api(aSess, 'dm', { to: 'Bob', text: 'hey' }); await api(aSess, 'dmtyping', { to: 'Bob' });
  await wait(200);
  check('a DM and its typing sign arrive', B.got('dm').length === 1 && B.got('dmtyping').length === 1);
  const bud = A.got('buddies').pop()[1].list.find(p => p.name === 'Bob');
  check('status visible in buddy list', bud.status === 'away' && bud.mood === 'chilling');

  // invisible
  await api(bSess, 'status', { status: 'invisible' });
  await wait(100);
  check('invisible hidden from others', !A.got('buddies').pop()[1].list.some(p => p.name === 'Bob'));
  check('invisible still sees self', B.got('buddies').pop()[1].list.some(p => p.name === 'Bob'));
  await api(bSess, 'status', { status: 'available' });

  // idle
  await api(bSess, 'idle', { idle: true, idleSeconds: 600 });
  await wait(100);
  const idleB = A.got('buddies').pop()[1].list.find(p => p.name === 'Bob');
  check('idle shown', idleB.idleSince && Date.now() - idleB.idleSince >= 599000);
  await api(bSess, 'idle', { idle: false });

  const C = stream(cSess);
  await wait(300);

  // warn: only after they wrote to you
  r = await api(bSess, 'warn', { name: 'Carol' });
  check('warn refused without a DM', r.status === 403);
  r = await api(bSess, 'warn', { name: 'Alice' });
  check('warn allowed after a DM', r.status === 200 && r.body.level === 10);
  await wait(100);
  check('warned event', A.got('warned').length === 1 && A.got('warned')[0][1].by === 'Bob');

  // block
  await api(cSess, 'settings', { settings: { blocked: ['Alice'] } });
  r = await api(aSess, 'dm', { to: 'Carol', text: 'hi' });
  check('no DM to somebody who isn’t a friend', r.status === 403);

  // rooms: private, topic, invite, room deleted when empty
  await api(bSess, 'room', { room: 'Secret Club', private: true });
  await wait(100);
  check('private room hidden from others', !A.got('rooms').pop()[1].list.some(x => x.name === 'Secret Club'));
  check('private room listed for member', B.got('rooms').pop()[1].list.some(x => x.name === 'Secret Club' && x.private));
  await api(bSess, 'topic', { text: 'cookies' });
  r = await api(bSess, 'invite', { to: ['Alice'], message: 'come!' });
  await wait(100);
  check('invite delivered', r.body.sent === 1 && A.got('invite')[0][1].room === 'Secret Club');
  await api(aSess, 'room', { room: 'secret club' });
  await wait(100);
  check('join by name (case-insensitive) + topic', A.got('room').pop()[1].room === 'Secret Club' && A.got('room').pop()[1].topic === 'cookies');
  await api(aSess, 'room', { room: 'Lobby' });
  await api(bSess, 'room', { room: 'Lobby' });
  await wait(100);
  check('a private room stays when everybody steps out', B.got('rooms').pop()[1].list.some(x => x.name === 'Secret Club')); // stage 45: only its maker deletes it
  await api(bSess, 'room', { room: 'Empty Try' }); await api(bSess, 'room', { room: 'Lobby' }); await wait(100);
  check('a room nobody wrote in is removed when empty', !B.got('rooms').pop()[1].list.some(x => x.name === 'Empty Try'));

  // icon + profile + info + directory
  r = await api(aSess, 'icon', { emoji: '🦊', bg: '#ffd36e' });
  check('emoji icon', r.status === 200 && r.body.icon.emoji === '🦊');
  r = await api(aSess, 'icon', { emoji: '<script>' });
  check('bad icon refused', r.status === 400);
  const png = 'data:image/png;base64,' + Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
  r = await api(aSess, 'icon', { image: png });
  check('image icon', r.status === 200 && r.body.icon.type === 'image');
  const iconRes = await new Promise(res => http.get({ host: H, port: P, path: '/icon/Alice?v=1' }, x => { res(x.headers['content-type']); x.resume(); }));
  check('icon served', iconRes === 'image/png');
  await api(aSess, 'profile', { profile: 'I like clouds\nand bubbles' });
  r = await api(bSess, 'info', { name: 'alice' });
  check('info', r.body.profile === 'I like clouds\nand bubbles' && r.body.online && r.body.warn === 10);
  r = await api(bSess, 'directory');
  check('directory', r.body.list.length === 3);

  // same name signs on from a second device: both stay on
  r = await post('/login', { name: 'Alice', rememberToken: aRemember });
  check('remember-me sign on', r.status === 200);
  const A2 = stream(r.body.session);
  await wait(300);
  check('first device stays on', A.got('kicked').length === 0 && !A.closed);
  check('new session online', A2.got('hello').length === 1);

  // sign off forgets the remember token
  await api(r.body.session, 'signoff', { forget: true, rememberToken: aRemember });
  r = await post('/login', { name: 'Alice', rememberToken: aRemember });
  check('sign off forgets saved sign-on', r.status === 401);

  // lobby overflow at 23
  const many = [];
  for (let i = 0; i < 23; i++) {
    const x = await post('/login', { name: `Fill${i}`, password: 'pw1234', create: true });
    many.push(stream(x.body.session));
  }
  await wait(600);
  const lobbies = many.map(u => (u.got('room')[0] || [])[1]?.room);
  check('lobby overflow to Lobby 2', lobbies.includes('Lobby 2'), [...new Set(lobbies)].join(','));

  // persistence
  await wait(1300);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'accounts.json'), 'utf8'));
  check('accounts saved, passwords hashed', saved.length === 26 && !JSON.stringify(saved).includes('pw1234'));

  console.log(results.join('\n'));
  console.log(results.filter(r => r.startsWith('FAIL')).length + ' failures');
  process.exit(0);
})();
