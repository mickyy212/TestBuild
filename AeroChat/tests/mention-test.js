// Stage 1 message basics: ids, reactions, replies, edit/delete in rooms and DMs. Run: node tests/msg-test.js (port 8809)
process.env.PORT = '8809';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const http = require('http'), fs = require('fs'), path = require('path');
process.env.AEROCHAT_ADMIN = 'zed';
const DATA = path.join(__dirname, 'testdata-mention');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8809;
let failN = 0;
const check = (name, cond, extra = '') => { if (!cond) failN++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };
function req(method, p, body, raw) {
  return new Promise(res => {
    const data = raw || (body ? JSON.stringify(body) : null);
    const r = http.request({ host: '127.0.0.1', port: P, method, path: p, headers: { Host: `127.0.0.1:${P}`, 'Content-Type': 'application/json', ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) } }, x => {
      const ch = []; x.on('data', d => ch.push(d)); x.on('end', () => { const b = Buffer.concat(ch); let j = null; try { j = JSON.parse(b); } catch {} res({ code: x.statusCode, body: j, buf: b, headers: x.headers }); });
    });
    r.on('error', e => res({ code: 0, text: String(e) }));
    if (data) r.write(data); r.end();
  });
}
function events(token) {
  const got = [];
  return new Promise(res => {
    const r = http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => {
      x.setEncoding('utf8');
      x.on('data', d => { for (const m of d.matchAll(/event: (\w+)\ndata: (.*)\n/g)) got.push([m[1], JSON.parse(m[2])]); });
      setTimeout(() => res({ r, got }), 150);
    });
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const last = (es, ev, f = () => true) => es.got.filter(e => e[0] === ev && f(e[1])).pop();
(async () => {
  const srv = await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('POST', '/login', { name: n, password: 'pass1234', create: true })).body.session;
  const a = await mk('Alpha'), b = await mk('Bravo'), c = await mk('Charlie'), d = await mk('Bob Smith');
  const ea = await events(a), eb = await events(b), ec = await events(c), ed = await events(d);
  const api = (s, type, x) => req('POST', '/api', { s, type, ...x });
  await api(a, 'room', { room: 'Testroom' }); await api(b, 'room', { room: 'Testroom' });
  await wait(150);
  const roomsOf = es => (last(es, 'rooms') || [0, { list: [] }])[1].list;
  const tr = es => roomsOf(es).find(r => r.name === 'Testroom') || {};
  check('creator owns the room', tr(ea).mine === true && !tr(eb).mine, JSON.stringify([tr(ea), tr(eb)]));
  await api(b, 'say', { text: 'hi @charlie and @Alpha, mail me at x@bravo.com' });
  await wait(150);
  let m = last(ea, 'msg', x => /^hi @charlie/.test(x.text || ''));
  check('mentions found (case-insensitive, not emails)', m && m[1].mentions && m[1].mentions.slice().sort().join() === 'Alpha,Charlie', JSON.stringify(m && m[1]));
  let men = last(ec, 'mention');
  check('person in another room gets a mention event', men && men[1].room === 'Testroom' && men[1].from === 'Bravo', JSON.stringify(men));
  check('mention count on the room for them', tr(ec).mentions === 1, JSON.stringify(tr(ec)));
  check('person reading the room gets no extra mention event', !last(ea, 'mention'));
  check('sender not pinged', !last(eb, 'mention'));
  await api(b, 'say', { text: '@Bob Smith look' });
  await wait(150);
  m = last(ea, 'msg', x => x.text === '@Bob Smith look');
  check('names with spaces', m && m[1].mentions && m[1].mentions.join() === 'Bob Smith', JSON.stringify(m && m[1]));
  check('second mention counts up only for the named', tr(ec).mentions === 1 && tr(ed).mentions === 1, JSON.stringify([tr(ec), tr(ed)]));
  await api(b, 'say', { text: '@room hello' });
  await wait(150);
  m = last(ea, 'msg', x => x.text === '@room hello');
  check('@room from a non-owner is plain text', m && !m[1].atRoom, JSON.stringify(m && m[1]));
  await api(c, 'room', { room: 'Testroom' });
  await wait(150);
  check('opening the room clears its count', !tr(ec).mentions, JSON.stringify(tr(ec)));
  await api(a, 'say', { text: '@room listen up' });
  await wait(150);
  m = last(eb, 'msg', x => x.text === '@room listen up');
  check('@room from the owner pings the room', m && m[1].atRoom === true, JSON.stringify(m && m[1]));
  // edit removes the mention highlight
  const mid = last(ea, 'msg', x => x.text === '@Bob Smith look')[1].id;
  await api(b, 'msgact', { act: 'edit', id: mid, text: 'never mind' });
  await wait(150);
  const up = last(ea, 'msgupd', x => x.id === mid);
  check('edit sends updated mentions', up && Array.isArray(up[1].mentions) && up[1].mentions.length === 0, JSON.stringify(up));
  // offline: count kept on the account and shown after sign-on
  await api(c, 'room', { room: 'Lobby' });
  ec.r.destroy();
  await wait(150);
  await api(b, 'say', { text: 'still there @Charlie?' });
  await wait(150);
  const c2 = (await req('POST', '/login', { name: 'Charlie', password: 'pass1234' })).body.session;
  const ec2 = await events(c2);
  await wait(200);
  check('count kept while signed off', tr(ec2).mentions === 1, JSON.stringify(tr(ec2)));
  console.log(failN ? `${failN} FAILED` : 'ALL PASS');
  srv.close && srv.close();
  fs.rmSync(DATA, { recursive: true, force: true });
  process.exit(failN ? 1 : 0);
})();
