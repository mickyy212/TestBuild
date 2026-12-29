// Stage 1 message basics: ids, reactions, replies, edit/delete in rooms and DMs. Run: node tests/msg-test.js (port 8807)
process.env.PORT = '8807';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-msg');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8807;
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
(async () => {
  const srv = await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('POST', '/login', { name: n, password: 'pass1234', create: true })).body.session;
  const a = await mk('Alpha'), b = await mk('Bravo'), c = await mk('Charlie');
  const ea = await events(a), eb = await events(b), ec = await events(c);
  const api = (s, type, d) => req('POST', '/api', { s, type, ...d });
  for (const s of [a, b, c]) await api(s, 'room', { room: 'Testroom' });
  await wait(100);
  await api(a, 'say', { text: 'first message' });
  await wait(100);
  const first = eb.got.filter(e => e[0] === 'msg' && e[1].text === 'first message').pop();
  check('room message has an id', first && first[1].id, JSON.stringify(first));
  const id1 = first[1].id;
  // reply
  let r = await api(b, 'say', { text: 'answering you', reply: id1 });
  await wait(100);
  const rep = ea.got.filter(e => e[0] === 'msg' && e[1].text === 'answering you').pop();
  check('reply carries a quote', rep && rep[1].reply && rep[1].reply.id === id1 && rep[1].reply.from === 'Alpha' && rep[1].reply.text === 'first message', JSON.stringify(rep));
  await api(b, 'say', { text: 'bad reply', reply: 'nope' });
  await wait(100);
  const bad = ea.got.filter(e => e[0] === 'msg' && e[1].text === 'bad reply').pop();
  check('unknown reply id is dropped', bad && !bad[1].reply);
  // reactions
  r = await api(b, 'msgact', { act: 'react', id: id1, emoji: '👍' });
  check('react ok', r.code === 204, r.code);
  await api(c, 'msgact', { act: 'react', id: id1, emoji: '👍' });
  await api(c, 'msgact', { act: 'react', id: id1, emoji: ':dolphin:' });
  await wait(100);
  let up = ea.got.filter(e => e[0] === 'msgupd' && e[1].id === id1).pop();
  check('reactions counted with names', up && up[1].re['👍'].join() === 'Bravo,Charlie' && up[1].re[':dolphin:'].join() === 'Charlie', JSON.stringify(up));
  await api(c, 'msgact', { act: 'react', id: id1, emoji: '👍' });
  await wait(100);
  up = ea.got.filter(e => e[0] === 'msgupd' && e[1].id === id1).pop();
  check('reacting again removes it', up[1].re['👍'].join() === 'Bravo', JSON.stringify(up[1]));
  r = await api(c, 'msgact', { act: 'react', id: id1, emoji: '<b>hi</b>' });
  check('junk emoji refused', r.code === 400, r.code);
  // edit
  r = await api(b, 'msgact', { act: 'edit', id: id1, text: 'hacked' });
  check('cannot edit someone else', r.code === 403, r.code);
  r = await api(a, 'msgact', { act: 'edit', id: id1, text: 'first message (fixed)' });
  await wait(100);
  up = ec.got.filter(e => e[0] === 'msgupd' && e[1].id === id1 && e[1].text).pop();
  check('edit sent to the room', r.code === 204 && up && up[1].text === 'first message (fixed)' && up[1].edited, JSON.stringify(up));
  const room = chat._rooms ? chat._rooms.get('Testroom') : null;
  // rejoin: history keeps edit + reactions
  await api(c, 'room', { room: 'Lobby' }); await api(c, 'room', { room: 'Testroom' });
  await wait(100);
  const hist = ec.got.filter(e => e[0] === 'room' && e[1].room === 'Testroom').pop();
  const h1 = hist && hist[1].history.find(m => m.id === id1);
  check('history keeps edit + reactions', h1 && h1.text === 'first message (fixed)' && h1.edited && h1.re['👍'], JSON.stringify(h1));
  // delete
  r = await api(c, 'msgact', { act: 'del', id: id1 });
  check('cannot delete someone else', r.code === 403, r.code);
  r = await api(a, 'msgact', { act: 'del', id: id1 });
  await wait(100);
  check('own delete goes to the room', r.code === 204 && eb.got.some(e => e[0] === 'delmsg' && e[1].id === id1 && e[1].room === 'Testroom'));
  r = await api(a, 'msgact', { act: 'react', id: id1, emoji: '👍' });
  check('deleted message is gone', r.code === 404, r.code);
  // DMs
  await api(a, 'friend', { action: 'request', name: 'Bravo' });
  await api(b, 'friend', { action: 'accept', name: 'Alpha' });
  r = await api(a, 'dm', { to: 'Bravo', text: 'dm one' });
  const d1 = r.body.id;
  r = await api(b, 'dm', { to: 'Alpha', text: 'dm reply', reply: d1 });
  await wait(100);
  const dr = ea.got.filter(e => e[0] === 'dm' && e[1].text === 'dm reply').pop();
  check('DM reply quote', dr && dr[1].reply && dr[1].reply.id === d1 && dr[1].with === 'Bravo', JSON.stringify(dr));
  await api(b, 'msgact', { with: 'Alpha', act: 'react', id: d1, emoji: '❤️' });
  await wait(100);
  const du = ea.got.filter(e => e[0] === 'msgupd' && e[1].id === d1).pop();
  check('DM reaction reaches both, with the other name', du && du[1].with === 'Bravo' && du[1].re['❤️'][0] === 'Bravo' && eb.got.some(e => e[0] === 'msgupd' && e[1].with === 'Alpha'), JSON.stringify(du));
  r = await api(c, 'msgact', { with: 'Alpha', act: 'react', id: d1, emoji: '❤️' });
  check('stranger cannot touch DMs', r.code === 404, r.code);
  r = await api(a, 'msgact', { with: 'Bravo', act: 'edit', id: d1, text: 'dm one, edited' });
  await wait(100);
  check('DM edit', r.code === 204 && eb.got.some(e => e[0] === 'msgupd' && e[1].text === 'dm one, edited'));
  r = await api(a, 'msgact', { with: 'Bravo', act: 'del', id: d1 });
  await wait(100);
  r = await api(b, 'dmhist', { with: 'Alpha' });
  check('DM delete removes it from history', r.body.list.length === 1 && r.body.list[0].text === 'dm reply', JSON.stringify(r.body.list));
  // file delete removes the file too
  r = await req('POST', '/dmfile?s=' + a + '&to=Bravo&name=x.txt', null, Buffer.from('abc'));
  const fid = r.body.id;
  await wait(100);
  const fmsg = (await api(a, 'dmhist', { with: 'Bravo' })).body.list.find(m => m.file);
  r = await api(a, 'msgact', { with: 'Bravo', act: 'edit', id: fmsg.id, text: 'x' });
  check('file message cannot be edited', r.code === 403, r.code);
  await api(a, 'msgact', { with: 'Bravo', act: 'del', id: fmsg.id });
  r = await req('GET', `/dmfile/${fid}?s=${b}`);
  check('deleting a file message deletes the file', r.code === 404, r.code);
  console.log(failN ? `${failN} failed` : 'all msg checks passed');
  for (const e of [ea, eb, ec]) e.r.destroy();
  process.exit(failN ? 1 : 0);
})();
