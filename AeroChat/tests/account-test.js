// Stage 39: change password, admin reset codes, sign out everywhere, saved sign-ons that end; the desktop app's link check. Port 8866.
process.env.PORT = '8866'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_ADMIN = 'boss';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const DATA = path.join(__dirname, 'testdata-account'); fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = 8866;
let failN = 0; const check = (n, c, x = '') => { if (!c) failN++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, b) => { const r = await fetch(`http://127.0.0.1:${P}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof b === 'string' ? b : JSON.stringify(b) }); return { code: r.status, body: r.status === 204 ? null : await r.json().catch(() => null) }; };
const login = d => post('/login', d), api = (s, type, d = {}) => post('/api', { s, type, ...d });
const events = s => new Promise(ok => { const ev = { text: '', open: true }; http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + s }, r => { r.on('data', d => { ev.text += d; }); r.on('end', () => { ev.open = false; }); setTimeout(() => ok(ev), 120); }); });
(async () => {
  await chat.start({ dataDir: DATA, log() {} });
  const boss = (await login({ name: 'Boss', password: 'bossbossboss', create: true })).body.session; await events(boss);
  const an = (await login({ name: 'Ann', password: 'firstpass', create: true, remember: true })).body, evA = await events(an.session);
  const acc = chat._accounts.get('ann');
  // change
  check('wrong current password refused', (await api(an.session, 'password', { old: 'nope', pw: 'secondpass' })).code === 403);
  check('too short refused', (await api(an.session, 'password', { old: 'firstpass', pw: 'abc' })).code === 400);
  const other = (await login({ name: 'Ann', password: 'firstpass', remember: true })).body; // a second device's saved sign-on
  acc.push = [{ endpoint: 'https://a' }, { endpoint: 'https://mine' }];
  const ch = await api(an.session, 'password', { old: 'firstpass', pw: 'secondpass', push: 'https://mine' });
  check('password changed', ch.code === 200 && ch.body.remember);
  check('this page stays signed on', evA.open && (await api(an.session, 'typing')).code === 204);
  check('old password and old saved sign-ons are dead', (await login({ name: 'Ann', password: 'firstpass' })).code === 401 && (await login({ name: 'Ann', rememberToken: other.remember })).code === 401);
  check('new password and this device’s new saved sign-on work', (await login({ name: 'Ann', password: 'secondpass' })).code === 200 && (await login({ name: 'Ann', rememberToken: ch.body.remember })).code === 200);
  check('only this phone keeps its notifications', acc.push.length === 1 && acc.push[0].endpoint === 'https://mine');
  // sign out everywhere
  const o2 = (await login({ name: 'Ann', password: 'secondpass', remember: true })).body;
  const so = await api(an.session, 'signoutall');
  check('sign out everywhere: others out, this one in', so.code === 200 && (await login({ name: 'Ann', rememberToken: o2.remember })).code === 401 && (await login({ name: 'Ann', rememberToken: so.body.remember })).code === 200 && evA.open);
  // reset
  check('members can’t make reset codes', (await api(an.session, 'admin', { action: 'resetcode', name: 'Boss' })).code === 403);
  check('no code for the admin', (await api(boss, 'admin', { action: 'resetcode', name: 'Boss' })).code === 400);
  const rc = (await api(boss, 'admin', { action: 'resetcode', name: 'ann' })).body.code;
  check('the code is not stored readable', rc && !JSON.stringify([...chat._accounts.values()]).includes(rc.replace(/^AERO-|-/g, '')));
  check('wrong code refused', (await login({ name: 'Ann', reset: 'AERO-AAAA-AAAA', password: 'thirdpass' })).code === 401);
  check('a code is for one person', (await login({ name: 'Boss', reset: rc, password: 'thirdpass' })).code === 401);
  check('old password works until the code is used', (await login({ name: 'Ann', password: 'secondpass' })).code === 200);
  const two = await Promise.all([login({ name: 'Ann', reset: rc.toLowerCase(), password: 'thirdpass' }), login({ name: 'Ann', reset: rc, password: 'otherpass' })]);
  check('the code works exactly once, also for two at the same time', two.filter(r => r.code === 200).length === 1, two.map(r => r.code));
  check('everyone else was signed off', !evA.open && /password was reset/.test(evA.text));
  const now = two[0].code === 200 ? 'thirdpass' : 'otherpass';
  check('new password works, old one doesn’t', (await login({ name: 'Ann', password: now })).code === 200 && (await login({ name: 'Ann', password: 'secondpass' })).code === 401);
  const rc2 = (await api(boss, 'admin', { action: 'resetcode', name: 'ann' })).body.code; acc.reset.until = Date.now() - 1;
  check('an old code is refused', (await login({ name: 'Ann', reset: rc2, password: 'fourthpass' })).code === 401);
  await login({ name: 'Ann', password: now }); // clears the count
  // 90 days
  const s1 = (await login({ name: 'Ann', password: now, remember: true })).body, h = crypto.createHash('sha256').update(s1.remember).digest('hex');
  acc.rememberAt[h] = Date.now() - 89 * 86400000; check('saved sign-on works on day 89, and counts from then again', (await login({ name: 'Ann', rememberToken: s1.remember })).code === 200 && Date.now() - acc.rememberAt[h] < 5000);
  acc.rememberAt[h] = Date.now() - 91 * 86400000; check('ended after 90 days without use', (await login({ name: 'Ann', rememberToken: s1.remember })).code === 401 && !acc.remember.includes(h));
  const s2 = (await login({ name: 'Ann', password: now, remember: true })).body; delete acc.rememberAt; check('sign-ons saved before this update still work', (await login({ name: 'Ann', rememberToken: s2.remember })).code === 200);
  // many guesses at once
  await login({ name: 'Ann', password: now });
  const many = await Promise.all(Array.from({ length: 12 }, () => login({ name: 'Ann', password: 'guess' + Math.random() })));
  check('12 guesses at once: 5 are looked at, the rest are locked out', many.filter(r => r.code === 401).length === 5 && many.filter(r => r.code === 429).length === 7, many.map(r => r.code));
  // two people making the same name at once
  const same = await Promise.all([login({ name: 'Zed', password: 'zedzedzed', create: true }), login({ name: 'Zed', password: 'zedzedzed', create: true })]);
  check('the same new name twice at once: one gets it', same.map(r => r.code).sort().join() === '200,409', same.map(r => r.code));
  // odd requests
  check('broken JSON is a 400, not a crash', (await post('/login', '{bad')).code === 400);
  const zs = (await login({ name: 'Zed', password: 'zedzedzed' })).body.session, ev = await events(zs);
  const emo = '😀'.repeat(900), raw = Buffer.from(JSON.stringify({ s: zs, type: 'say', text: emo }));
  await new Promise(ok => { const r = http.request({ host: '127.0.0.1', port: P, method: 'POST', path: '/api', headers: { 'Content-Length': raw.length } }, x => { x.resume(); x.on('end', ok); }); let i = 0; (function next() { if (i >= raw.length) return r.end(); r.write(raw.subarray(i, i + 333)); i += 333; setImmediate(next); })(); });
  check('emoji survive a message that arrives in pieces', [...chat._rooms.values()].some(r => r.messages.some(m => m.text === emo)), ev.text.length);
  // the desktop app
  const { isChat, isWeb, newer } = require('../desktop/links.js'), S = 'https://laptop-1.tail1.ts.net';
  check('app: only the chat’s own address stays in the window', isChat(S + '/x', S) && !isChat(S + '.example.com/', S) && !isChat(S.replace('https', 'http'), S) && !isChat('https://laptop-1.tail1.ts.net@evil.com/', S) && !isChat('file:///c:/x.html', S) && !isWeb('javascript:1'));
  check('app: version compare', newer('1.1.0', '1.0.9') && newer('1.10', '1.9') && !newer('1.1.0', '1.1') && !newer('x', '1'));
  console.log(failN ? failN + ' FAILED' : 'ALL PASS'); process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
