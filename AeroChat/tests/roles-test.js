// Stage 7 roles: admin makes a Mod; mods pin, delete room messages, remove people from a room. Run: node tests/roles-test.js (port 8814)
process.env.PORT = '8814';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'zed';
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-roles');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8814;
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
  const z = await mk('Zed'), m = await mk('Mona'), u = await mk('Ulla'), v = await mk('Vik');
  const ez = await events(z), em = await events(m), eu = await events(u), ev = await events(v);
  const api = (s, type, x) => req('POST', '/api', { s, type, ...x });
  for (const s of [z, m, u, v]) await api(s, 'room', { room: 'Hangout' });
  await wait(150);
  check('hello carries roles (admin listed)', last(ez, 'hello')[1].roles.zed === 'admin');
  check('non-admin cannot make mods', (await api(u, 'admin', { action: 'mod', name: 'Vik' })).code === 403);
  const mk1 = await api(z, 'admin', { action: 'mod', name: 'Mona' });
  check('admin makes Mona a Mod', mk1.code === 200, JSON.stringify(mk1.body));
  check('admin can’t mod themself', (await api(z, 'admin', { action: 'mod', name: 'Zed' })).code === 400);
  await wait(150);
  check('everyone gets the roles update', (last(eu, 'roles') || [0, { roles: {} }])[1].roles.mona === 'mod');
  check('Get Info shows the role', (await api(u, 'info', { name: 'Mona' })).body.role === 'mod');
  check('admin list shows mods', ((await api(z, 'admin', { action: 'list' })).body.mods || []).includes('Mona'));

  await api(u, 'say', { text: 'spammy message' });
  await wait(150);
  const msg = last(em, 'msg', d => d.text === 'spammy message')[1];
  check('regular member can’t delete others’ messages', (await api(v, 'msgact', { act: 'del', id: msg.id })).code === 403);
  check('regular member can’t pin', (await api(v, 'pin', { id: msg.id, on: true })).code === 403);
  check('mod can pin', (await api(m, 'pin', { id: msg.id, on: true })).code < 300);
  check('mod deletes a room message', (await api(m, 'msgact', { act: 'del', id: msg.id })).code < 300);
  await wait(150);
  check('delete reaches the room', !!last(eu, 'delmsg', d => d.id === msg.id));

  check('regular member can’t remove people', (await api(v, 'roomkick', { name: 'Ulla' })).code === 403);
  check('mod can’t remove the admin', (await api(m, 'roomkick', { name: 'Zed' })).code === 403);
  const k = await api(m, 'roomkick', { name: 'Ulla' });
  check('mod removes Ulla from the room', k.code === 200, JSON.stringify(k.body));
  await wait(150);
  const roomEv = last(eu, 'room');
  check('Ulla lands in another room', roomEv && roomEv[1].room !== 'Hangout', JSON.stringify(roomEv && roomEv[1].room));
  check('room sees the removal line', !!last(ev, 'msg', d => d.sys === 'kick' && /Ulla was removed/.test(d.text)));
  check('Ulla can’t come straight back', (await api(u, 'room', { room: 'Hangout' })).code === 403);
  check('can’t remove someone not in the room', (await api(m, 'roomkick', { name: 'Ulla' })).code === 404);

  await api(z, 'admin', { action: 'mod', name: 'Vik' });
  check('a mod can’t remove another mod', (await api(m, 'roomkick', { name: 'Vik' })).code === 403);
  check('admin can remove a mod', (await api(z, 'roomkick', { name: 'Vik' })).code === 200);
  await api(z, 'admin', { action: 'unmod', name: 'Mona' });
  await wait(150);
  check('unmod takes the role away', !(last(eu, 'roles')[1].roles.mona));
  check('ex-mod can’t delete others’ messages any more', (await api(m, 'say', { text: 'x' }), await api(z, 'say', { text: 'admin msg' }), await wait(150),
    (await api(m, 'msgact', { act: 'del', id: last(em, 'msg', d => d.text === 'admin msg')[1].id })).code === 403));
  console.log(failN ? `${failN} FAILED` : 'all roles checks passed');
  process.exit(failN ? 1 : 0);
})();
