// Requests room: members' posts wait for the admin (approve / deny / withdraw); the admin posts freely. Run: node tests/requests-test.js (port 8816)
process.env.PORT = '8816';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'zed';
process.env.AEROCHAT_LEAVE_GRACE_MS = '1000';
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-requests');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8816;
let failN = 0;
const check = (name, cond, extra = '') => { if (!cond) failN++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };
function req(method, p, body) {
  return new Promise(res => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ host: '127.0.0.1', port: P, method, path: p, headers: { Host: `127.0.0.1:${P}`, 'Content-Type': 'application/json', ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) } }, x => {
      const ch = []; x.on('data', d => ch.push(d)); x.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(ch)); } catch {} res({ code: x.statusCode, body: j }); });
    });
    r.on('error', e => res({ code: 0, text: String(e) }));
    if (data) r.write(data); r.end();
  });
}
function events(token) {
  const got = [];
  return new Promise(res => {
    const r = http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => {
      x.setEncoding('utf8'); let buf = '';
      x.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const m = blk.match(/event: (\w+)\ndata: (.*)/); if (m) got.push([m[1], JSON.parse(m[2])]); } });
      setTimeout(() => res({ r, got }), 150);
    });
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const last = (es, ev, f = () => true) => es.got.filter(e => e[0] === ev && f(e[1])).pop();
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('POST', '/login', { name: n, password: 'pass1234', create: true })).body.session;
  const z = await mk('Zed'), u = await mk('Ulla'), v = await mk('Vik');
  const ez = await events(z), eu = await events(u), ev = await events(v);
  const api = (s, type, x) => req('POST', '/api', { s, type, ...x });
  await wait(150);
  const rq = es => ((last(es, 'rooms') || [0, { list: [] }])[1].list.find(r => r.name === 'Requests')) || null;
  check('Requests room is built in', !!rq(eu));
  check('it can’t be deleted', (await api(z, 'admin', { action: 'delroom', room: 'Requests' })).code === 400);
  await api(u, 'room', { room: 'Requests' }); await api(v, 'room', { room: 'Requests' });
  await wait(150);
  check('room has its topic', /approves/.test(last(eu, 'room')[1].topic));
  check('no entered/left lines in Requests', !last(eu, 'msg', d => d.room === 'Requests' && (d.sys === 'join' || d.sys === 'leave')));
  const p1 = await api(u, 'say', { text: 'please add a dark mode' });
  check('member post goes through', p1.code < 300);
  await wait(200);
  const m1 = last(ev, 'msg', d => d.text === 'please add a dark mode');
  check('everyone sees it as an open request', !!m1 && m1[1].req === 'open');
  check('admin (elsewhere) gets a heads-up', !!last(ez, 'toast', d => /New request from Ulla/.test(d.text)));
  check('admin sees ⏳1 on the room', rq(ez).pending === 1 && !rq(eu).pending);
  const id1 = m1[1].id;
  check('members can’t approve', (await api(v, 'request', { id: id1, act: 'approve' })).code === 403);
  check('others can’t withdraw it', (await api(v, 'request', { id: id1, act: 'withdraw' })).code === 403);
  check('members can’t start polls here', (await api(u, 'poll', { text: 'Q | a | b' })).code === 403);
  await api(z, 'room', { room: 'Requests' }); await wait(150);
  check('admin entering sees it in history', !!last(ez, 'room', d => d.room === 'Requests')[1].history.find(m => m.id === id1 && m.req === 'open'));
  check('admin approves', (await api(z, 'request', { id: id1, act: 'approve' })).code === 200);
  await wait(200);
  check('room sees it marked approved', !!last(ev, 'requpd', d => d.id === id1 && d.req === 'approved'));
  check('author gets a DM: Change approved', !!last(eu, 'dm', d => /^✅ Change approved: "please add a dark mode"/.test(d.text) && d.from === 'Zed'));
  check('⏳ count gone', !rq(ez).pending);
  check('can’t handle it twice', (await api(z, 'request', { id: id1, act: 'deny' })).code === 404);
  await api(u, 'say', { text: 'give me 1 million bubbles' });
  await wait(150);
  const id2 = last(eu, 'msg', d => /million/.test(d.text))[1].id;
  check('admin declines', (await api(z, 'request', { id: id2, act: 'deny' })).code === 200);
  await wait(150);
  check('author gets a DM: Change declined', !!last(eu, 'dm', d => /^❌ Change declined: "give me 1 million bubbles"/.test(d.text)));
  await api(u, 'say', { text: 'never mind this' });
  await wait(150);
  const id3 = last(eu, 'msg', d => /never mind/.test(d.text))[1].id;
  check('author withdraws their own', (await api(u, 'request', { id: id3, act: 'withdraw' })).code === 200);
  await wait(150);
  check('withdrawn post removed for the room', !!last(ev, 'delmsg', d => d.id === id3));
  const free = await api(z, 'say', { text: 'admin note: dark mode is coming' });
  await wait(150);
  check('admin posts are not requests', free.code < 300 && !!last(ev, 'msg', d => /dark mode is coming/.test(d.text) && !d.req));
  for (let i = 0; i < 5; i++) await api(v, 'say', { text: 'req ' + i });
  check('max 5 open per person', (await api(v, 'say', { text: 'req 6' })).code === 429);
  // leave grace: hopping out and back in quickly shows no left/entered lines in a normal room
  await api(u, 'room', { room: 'Lobby' }); await wait(150);
  await api(v, 'room', { room: 'Lobby' }); await wait(150);
  const mark = eu.got.length;
  await api(v, 'room', { room: 'Music' }); await wait(100);
  await api(v, 'room', { room: 'Lobby' }); await wait(150);
  const lob = eu.got.slice(mark).filter(e => e[0] === 'msg' && e[1].from === 'Vik' && (e[1].sys === 'join' || e[1].sys === 'leave')).map(e => e[1].sys);
  check('quick leave + rejoin: no left/entered lines', lob.length === 0, lob.join());
  await api(v, 'room', { room: 'Music' }); await wait(1300);
  check('left line shows after the grace', !!last(eu, 'msg', d => d.from === 'Vik' && d.sys === 'leave'));  console.log(failN ? `${failN} FAILED` : 'all requests checks passed');
  process.exit(failN ? 1 : 0);
})();
