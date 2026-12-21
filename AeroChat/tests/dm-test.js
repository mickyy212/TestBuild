// Friends + persistent DMs + DM files. Run: node tests/dm-test.js (own port 8801, throwaway data dir)
process.env.PORT = '8801';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-dm');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8801;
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
  const hello = ea.got.find(e => e[0] === 'hello');
  check('hello has friends', hello && Array.isArray(hello[1].friends.friends));
  let r = await req('POST', '/api', { s: a, type: 'dm', to: 'Bravo', text: 'hi' });
  check('DM to non-friend refused', r.code === 403, r.code);
  r = await req('POST', '/api', { s: a, type: 'friend', action: 'request', name: 'bravo' });
  check('request sent', r.code === 200 && r.body.outgoing[0] === 'Bravo', JSON.stringify(r.body));
  await wait(100);
  check('Bravo told about request', eb.got.some(e => e[0] === 'friends' && e[1].note && e[1].note.kind === 'request' && e[1].incoming[0] === 'Alpha'));
  r = await req('POST', '/api', { s: b, type: 'friend', action: 'accept', name: 'Alpha' });
  check('accept makes friends', r.code === 200 && r.body.friends[0] === 'Alpha' && !r.body.incoming.length, JSON.stringify(r.body));
  check('Alpha has Bravo as friend', chat._accounts.get('alpha').friends.includes('bravo'));
  r = await req('POST', '/api', { s: a, type: 'dm', to: 'Bravo', text: 'hello friend' });
  check('DM sent', r.code === 200 && r.body.id, r.code);
  await wait(100);
  check('Bravo got dm live', eb.got.some(e => e[0] === 'dm' && e[1].text === 'hello friend' && e[1].with === 'Alpha'));
  check('Alpha got own echo', ea.got.some(e => e[0] === 'dm' && e[1].with === 'Bravo'));
  check('Bravo unread=1', chat._accounts.get('bravo').dmUnread.alpha === 1);
  r = await req('POST', '/api', { s: b, type: 'dmhist', with: 'Alpha' });
  check('history persists', r.code === 200 && r.body.list.length === 1 && r.body.friend, JSON.stringify(r.body));
  check('reading clears unread', !chat._accounts.get('bravo').dmUnread.alpha);
  r = await req('POST', '/api', { s: c, type: 'dmhist', with: 'Alpha' });
  check('stranger cannot read', r.code === 403);
  // file
  const content = Buffer.from('file body ' + 'x'.repeat(5000));
  r = await req('POST', '/dmfile?s=' + a + '&to=Bravo&name=' + encodeURIComponent('my notes?.txt'), null, content);
  check('upload ok', r.code === 200 && r.body.id, r.code + ' ' + r.buf);
  const fid = r.body.id;
  await wait(100);
  const fm = eb.got.find(e => e[0] === 'dm' && e[1].file);
  check('file message delivered', fm && fm[1].file.size === content.length && fm[1].file.name === 'my notes_.txt', JSON.stringify(fm));
  r = await req('GET', `/dmfile/${fid}?s=${b}`);
  check('receiver downloads same bytes', r.code === 200 && r.buf.equals(content) && /attachment/.test(r.headers['content-disposition']), r.code);
  r = await req('GET', `/dmfile/${fid}?s=${c}`);
  check('stranger cannot download', r.code === 404);
  r = await req('GET', `/dmfile/${fid}?s=${b}&check=1`);
  check('check endpoint', r.code === 200);
  r = await req('POST', '/dmfile?s=' + c + '&to=Bravo&name=x', null, content);
  check('non-friend upload refused', r.code === 403);
  r = await new Promise(res => { const q = http.request({ host: '127.0.0.1', port: P, method: 'POST', path: '/dmfile?s=' + a + '&to=Bravo&name=big', headers: { Host: `127.0.0.1:${P}`, 'Content-Length': 600 * 1024 * 1024 } }, x => res({ code: x.statusCode })); q.on('error', () => res({ code: -1 })); q.end(); });
  check('over 500 MB refused up front', r.code === 413, r.code);
  // persistence after restart
  srv.stop();
  await wait(300);
  const dmsFile = JSON.parse(fs.readFileSync(path.join(DATA, 'dms.json'), 'utf8'));
  check('dms.json saved', Object.values(dmsFile)[0].length === 2);
  check('dmfiles.json saved', Object.keys(JSON.parse(fs.readFileSync(path.join(DATA, 'dmfiles.json'), 'utf8'))).length === 1);
  console.log(failN ? `${failN} failed` : 'all dm checks passed');
  process.exit(failN ? 1 : 0);
})();
