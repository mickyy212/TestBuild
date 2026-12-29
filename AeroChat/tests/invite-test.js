// Invite codes + Host/Origin checks on port 8799. Usage: PORT=8799 node tests/invite-test.js <server.js> <empty data dir>
// Usage: PORT=8799 node invite-test.js <server.js> <dataDir>
const http = require('http');
const chat = require(process.argv[2]);
const P = chat.PORT;
let pass = 0, failN = 0;
const check = (name, cond, extra = '') => { cond ? pass++ : failN++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };
function req(method, path, body, headers = {}) {
  return new Promise(res => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ host: '127.0.0.1', port: P, method, path, headers: { Host: `127.0.0.1:${P}`, 'Content-Type': 'application/json', ...headers } }, x => {
      let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch {} res({ code: x.statusCode, body: j, text: b }); });
    });
    r.on('error', e => res({ code: 0, text: String(e) }));
    if (data) r.write(data); r.end();
  });
}
function openEvents(token) {
  return new Promise(res => {
    const r = http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => { x.once('data', () => res(r)); });
  });
}
(async () => {
  const srv = await chat.start({ dataDir: process.argv[3], log: () => {} });
  let r = await req('POST', '/login', { name: 'HostPerson', password: 'short', create: true });
  check('short password refused', r.code === 400 && /8–64/.test(r.body.error), JSON.stringify(r.body));
  r = await req('POST', '/login', { name: 'HostPerson', password: 'longenough1', create: true });
  check('first account needs no code', r.code === 200, r.text);
  const host = r.body.session;
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2', create: true });
  check('second account without code refused', r.code === 403 && /invite code/.test(r.body.error), r.text);
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2', create: true, invite: 'AERO-ZZZZ-ZZZZ' });
  check('bad code refused', r.code === 403 && /isn’t valid/.test(r.body.error), r.text);
  r = await req('POST', '/api', { s: host, type: 'newinvite' });
  check('newinvite needs a connected session', r.code === 401, r.text);
  const ev = await openEvents(host);
  r = await req('POST', '/api', { s: host, type: 'newinvite' });
  check('newinvite gives a code', r.code === 200 && /^AERO-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(r.body.code), r.text);
  const code = r.body.code;
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2', create: true, invite: ' ' + code.toLowerCase().replace(/-/g, ' ') + ' ' });
  check('code works (any case/spacing)', r.code === 200, r.text);
  r = await req('POST', '/login', { name: 'Friendo2', password: 'longenough3', create: true, invite: code });
  check('code works only once', r.code === 403, r.text);
  check('invitedBy recorded', chat._accounts.get('friendo').invitedBy === 'hostperson');
  for (let i = 0; i < 5; i++) await req('POST', '/api', { s: host, type: 'newinvite' });
  r = await req('POST', '/api', { s: host, type: 'newinvite' });
  check('max 5 unused codes', r.code === 429, r.text);
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2' });
  check('normal sign-on still works', r.code === 200, r.text);
  r = await req('GET', '/', null, { Host: 'evil.example.com' });
  check('foreign Host blocked (DNS rebinding)', r.code === 421, r.code);
  r = await req('GET', '/', null, { Host: 'laptop-4cpp5lrv.tail93f07d.ts.net' });
  check('Funnel Host allowed', r.code === 200, r.code);
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2' }, { Origin: 'https://evil.example.com' });
  check('other-website POST blocked', r.code === 403, r.code);
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2' }, { Origin: 'https://laptop-4cpp5lrv.tail93f07d.ts.net' });
  check('Funnel-origin POST allowed', r.code === 200, r.text);
  r = await req('POST', '/login', { name: 'Friendo', password: 'longenough2' }, { Origin: `http://127.0.0.1:${P}` });
  check('local-origin POST allowed', r.code === 200, r.text);
  ev.destroy(); srv.stop();
  console.log(`\n${pass} passed, ${failN} failed`);
  setTimeout(() => process.exit(failN ? 1 : 0), 300);
})();
