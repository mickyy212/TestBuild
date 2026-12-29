// Admin powers (host account only): kick, ban/unban, add/delete rooms, delete messages, clear room. node tests/admin-test.js
process.env.PORT = '8803';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Boss';
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-admin');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8803;
let failN = 0;
const check = (name, cond, extra = '') => { if (!cond) failN++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };
function req(p, body) {
  return new Promise(res => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: P, method: 'POST', path: p, headers: { Host: `127.0.0.1:${P}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch {} res({ code: x.statusCode, body: j }); }); });
    r.write(d); r.end();
  });
}
function events(token) {
  const got = [];
  return new Promise(res => {
    http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => {
      x.setEncoding('utf8');
      x.on('data', d => { for (const m of d.matchAll(/event: (\w+)\ndata: (.*)\n/g)) got.push([m[1], JSON.parse(m[2])]); });
      setTimeout(() => res(got), 150);
    });
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('/login', { name: n, password: 'pass1234', create: true })).body.session;
  const boss = await mk('Boss'), joe = await mk('Joe');
  const eb = await events(boss), ej = await events(joe);
  check('admin flag only for admin', eb.find(e => e[0] === 'hello')[1].me.admin === true && ej.find(e => e[0] === 'hello')[1].me.admin === false);
  let r = await req('/api', { s: joe, type: 'admin', action: 'kick', name: 'Boss' });
  check('non-admin refused', r.code === 403);
  await req('/api', { s: joe, type: 'say', text: 'spam message' });
  await wait(100);
  const msg = ej.find(e => e[0] === 'msg' && e[1].text === 'spam message');
  check('room messages have ids', msg && msg[1].id);
  r = await req('/api', { s: boss, type: 'admin', action: 'delmsg', room: 'Lobby', id: msg[1].id });
  await wait(100);
  check('delete message', r.code === 200 && ej.some(e => e[0] === 'delmsg' && e[1].id === msg[1].id), JSON.stringify(r.body));
  r = await req('/api', { s: boss, type: 'admin', action: 'addroom', room: 'Movie Night' });
  check('add permanent room', r.code === 200 && chat._accounts && true);
  r = await req('/api', { s: boss, type: 'admin', action: 'list' });
  check('list shows room + members', r.body.rooms.some(x => x.name === 'Movie Night' && x.perm) && r.body.members.includes('Joe'));
  r = await req('/api', { s: joe, type: 'room', room: 'Movie Night' });
  r = await req('/api', { s: joe, type: 'room', room: 'Lobby' });
  r = await req('/api', { s: boss, type: 'admin', action: 'list' });
  check('permanent room survives being empty', r.body.rooms.some(x => x.name === 'Movie Night'));
  r = await req('/api', { s: boss, type: 'admin', action: 'delroom', room: 'Music' });
  check('delete default room', r.code === 200);
  r = await req('/api', { s: boss, type: 'admin', action: 'delroom', room: 'Lobby' });
  check('Lobby cannot be deleted', r.code === 400);
  r = await req('/api', { s: boss, type: 'admin', action: 'clearroom', room: 'Lobby' });
  await wait(100);
  check('clear room', r.code === 200 && ej.some(e => e[0] === 'clearroom'));
  r = await req('/api', { s: boss, type: 'admin', action: 'kick', name: 'Joe' });
  await wait(100);
  check('kick sends kicked', r.code === 200 && ej.some(e => e[0] === 'kicked'));
  r = await req('/login', { name: 'Joe', password: 'pass1234' });
  check('kicked can sign on again', r.code === 200);
  r = await req('/api', { s: boss, type: 'admin', action: 'ban', name: 'Joe', reason: 'spam' });
  r = await req('/login', { name: 'Joe', password: 'pass1234' });
  check('banned cannot sign on', r.code === 403 && /banned: spam/.test(r.body.error), JSON.stringify(r.body));
  r = await req('/api', { s: boss, type: 'admin', action: 'unban', name: 'Joe' });
  r = await req('/login', { name: 'Joe', password: 'pass1234' });
  check('unbanned can sign on', r.code === 200);
  srv.stop();
  await wait(300);
  check('deleted default room stays deleted', JSON.parse(fs.readFileSync(path.join(DATA, 'admin.json'), 'utf8')).removedRooms.includes('Music'));
  console.log(failN ? `${failN} failed` : 'all admin checks passed');
  process.exit(failN ? 1 : 0);
})();
