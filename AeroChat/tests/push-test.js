// Stage 38: push notifications. A fake push service plays Apple/Google: it receives the push, and this test decrypts it
// the way a phone does (RFC 8291) and checks the VAPID signature (RFC 8292). Run: node tests/push-test.js (port 8863, fake push service 8864)
process.env.PORT = '8863';
process.env.AEROCHAT_TEST_SIGNUP = '1';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const DATA = path.join(__dirname, 'testdata-push');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8863, FAKE = 8864;
let failN = 0;
const check = (name, cond, extra = '') => { if (!cond) failN++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };
const wait = ms => new Promise(r => setTimeout(r, ms));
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
const api = (s, type, d) => req('POST', '/api', { s, type, ...d });
const events = token => new Promise(res => { http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => { x.resume(); setTimeout(() => res(x), 150); }); });
// the fake push service
const got = [];
const fake = http.createServer((rq, rs) => {
  const ch = []; rq.on('data', d => ch.push(d));
  rq.on('end', () => { got.push({ url: rq.url, headers: rq.headers, body: Buffer.concat(ch) }); rs.writeHead(rq.url.endsWith('/gone') ? 410 : 201); rs.end(); });
});
// the phone's side: its own keys, and decryption
const hkdf = (ikm, salt, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from(info, 'latin1'), len));
function phone() {
  const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16);
  return { e, auth, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: auth.toString('base64url') },
    decrypt(buf) {
      const salt = buf.subarray(0, 16), idlen = buf[20], asPub = buf.subarray(21, 21 + idlen), ct = buf.subarray(21 + idlen);
      const ikm = hkdf(e.computeSecret(asPub), auth, 'WebPush: info\0' + '', 32).length && (() => { const info = Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), asPub]); return Buffer.from(crypto.hkdfSync('sha256', e.computeSecret(asPub), auth, info, 32)); })();
      const d = crypto.createDecipheriv('aes-128-gcm', hkdf(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(ikm, salt, 'Content-Encoding: nonce\0', 12));
      d.setAuthTag(ct.subarray(ct.length - 16));
      const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
      return JSON.parse(plain.subarray(0, plain.lastIndexOf(2)).toString());
    } };
}
async function until(fn, ms = 3000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(50); } return false; }

(async () => {
  await new Promise(r => fake.listen(FAKE, '127.0.0.1', r));
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('POST', '/login', { name: n, password: 'pass1234', create: true })).body.session;
  const a = await mk('Alpha'), b = await mk('Bravo'), c = await mk('Charlie');
  const ea = await events(a); await events(b); await events(c);
  // RFC 8291 appendix A: the same inputs must give the same bytes as the standard's example
  { const e = crypto.createECDH('prime256v1'); e.setPrivateKey(Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url'));
    const out = chat._test.pushEncrypt({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, 'When I grow up, I want to be a watermelon', { ecdh: e, salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url') });
    check('encryption matches the RFC 8291 example, byte for byte', out.toString('base64url') === 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'); }
  const ph = phone(), url = `http://127.0.0.1:${FAKE}/push/1`;

  const k = await api(a, 'push', { act: 'key' });
  const pub = Buffer.from(k.body.key, 'base64url');
  check('the server gives its public key (65 bytes)', k.code === 200 && pub.length === 65 && pub[0] === 4);
  check('the key survives in vapid.json (same key next time)', JSON.parse(fs.readFileSync(path.join(DATA, 'vapid.json'), 'utf8')).jwk.d && (await api(a, 'push', { act: 'key' })).body.key === k.body.key);

  // only real push services, real keys
  check('an address that is not a push service is refused', (await api(a, 'push', { act: 'on', sub: { endpoint: 'https://evil.example/x', keys: ph.keys } })).code === 400);
  check('an internal address is refused', (await api(a, 'push', { act: 'on', sub: { endpoint: 'http://169.254.169.254/x', keys: ph.keys } })).code === 400);
  check('look-alike hosts are refused', (await api(a, 'push', { act: 'on', sub: { endpoint: 'https://evilpush.apple.com.example/x', keys: ph.keys } })).code === 400
    && (await api(a, 'push', { act: 'on', sub: { endpoint: 'https://notfcm.googleapis.com.evil.io/x', keys: ph.keys } })).code === 400);
  check('real Apple and Google addresses are accepted by the check', (await api(a, 'push', { act: 'on', sub: { endpoint: 'https://web.push.apple.com/' + 'Q'.repeat(60), keys: ph.keys } })).code === 204
    && (await api(a, 'push', { act: 'on', sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: ph.keys } })).code === 204);
  for (const ep of ['https://web.push.apple.com/' + 'Q'.repeat(60), 'https://fcm.googleapis.com/fcm/send/abc']) await api(a, 'push', { act: 'off', sub: { endpoint: ep } });
  check('bad keys are refused', (await api(a, 'push', { act: 'on', sub: { endpoint: url, keys: { p256dh: 'AAAA', auth: 'AAAA' } } })).code === 400);
  check('nothing was saved by the refused ones', !(chat._accounts.get('alpha').push || []).length);

  check('turn on', (await api(a, 'push', { act: 'on', sub: { endpoint: url, keys: ph.keys } })).code === 204 && chat._accounts.get('alpha').push.length === 1);

  // Alpha's page is in the background (it told the server so)
  await api(a, 'push', { act: 'vis', visible: false });
  await api(b, 'friend', { action: 'request', name: 'Alpha' });
  check('a friend request pushes', await until(() => got.length === 1));
  const m1 = got[0];
  const note = ph.decrypt(m1.body);
  check('the phone can read it: title, text, tag', note.title === 'Bravo' && note.body === 'sent you a friend request' && note.tag === 'fr:bravo', JSON.stringify(note));
  check('sent to the phone’s address with the right headers', m1.url === '/push/1' && m1.headers['content-encoding'] === 'aes128gcm' && m1.headers.ttl === '86400' && m1.headers.urgency === 'high');
  const [, t, kk] = /^vapid t=([^,]+), k=(.+)$/.exec(m1.headers.authorization) || [];
  const [h, pl, sg] = (t || '').split('.');
  const claims = JSON.parse(Buffer.from(pl || 'e30', 'base64url'));
  const jwk = { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') };
  check('VAPID: the key matches, the signature checks out, audience and expiry are right', kk === k.body.key
    && crypto.verify('sha256', Buffer.from(h + '.' + pl), { key: crypto.createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(sg || '', 'base64url'))
    && claims.aud === `http://127.0.0.1:${FAKE}` && claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 13 * 3600 && /^https:\/\//.test(claims.sub), JSON.stringify(claims));
  check('the plain text of a message is never in what the push service sees', !m1.body.includes('friend'));

  await api(a, 'friend', { action: 'accept', name: 'Bravo' });
  await until(() => got.length === 2);
  check('accepting pushes to the other one only if they have it on (Bravo has not)', got.length === 1);

  // a DM while away
  await api(b, 'dm', { to: 'Alpha', text: 'secret words here' });
  check('a DM pushes', await until(() => got.length === 2));
  const n2 = ph.decrypt(got[1].body);
  check('DM push: who, no message text, opens that chat', n2.title === 'Bravo' && n2.body === 'sent you a message' && n2.dm === 'Bravo' && !JSON.stringify(n2).includes('secret'), JSON.stringify(n2));

  // looking at the chat: no push
  await api(a, 'push', { act: 'vis', visible: true });
  await api(b, 'dm', { to: 'Alpha', text: 'three' }); await wait(300);
  check('page showing: no push', got.length === 2);
  await api(a, 'push', { act: 'vis', visible: false });
  await api(b, 'dm', { to: 'Alpha', text: 'two' });
  check('page in the background: push', await until(() => got.length === 3));
  ea.destroy(); await wait(200);
  await api(b, 'dm', { to: 'Alpha', text: 'x' });
  check('app closed (no connection): push', await until(() => got.length === 4));
  // a connected session that never reports (the desktop app, a PC browser) counts as looking
  const phc = phone();
  const [ca, ba] = [(await mk('Dana')), null];
  await events(ca);
  await api(ca, 'push', { act: 'on', sub: { endpoint: `http://127.0.0.1:${FAKE}/dana`, keys: phc.keys } });
  await api(b, 'friend', { action: 'request', name: 'Dana' }); await wait(300);
  check('connected and never reporting (desktop): no push', !got.some(g => g.url === '/dana'));
  await api(a, 'push', { act: 'vis', visible: false }); // (Alpha has no stream any more: refused, harmless)

  // the push service says 410 (app removed): the address is dropped. A second phone keeps working.
  const ph2 = phone();
  await events(a); await api(a, 'push', { act: 'vis', visible: false });
  await api(a, 'push', { act: 'on', sub: { endpoint: `http://127.0.0.1:${FAKE}/gone`, keys: ph2.keys } });
  check('two phones saved', chat._accounts.get('alpha').push.length === 2);
  await api(b, 'dm', { to: 'Alpha', text: 'four' });
  check('both phones get it', await until(() => got.length === 6));
  check('the 410 one is dropped, the other stays', await until(() => chat._accounts.get('alpha').push.length === 1) && chat._accounts.get('alpha').push[0].endpoint === url);
  const again = await api(a, 'push', { act: 'on', sub: { endpoint: url, keys: ph.keys } });
  check('turning it on twice keeps one', again.code === 204 && chat._accounts.get('alpha').push.length === 1);
  // a raid on its way
  { const inv = { id: 'i9', planet: 'p5', planetName: 'Bubbleton', name: 'Crystal Raiders', hitAt: Date.now() + 30 * 60000 }, n = got.length;
    chat._test.civNotify('alpha', 'civ', { kind: 'invasion', inv }); check('a raid pushes', await until(() => got.length === n + 1)); const r = ph.decrypt(got[n].body);
    check('raid push: which colony, how long, opens Defense', /Raid/.test(r.title) && /Crystal Raiders will reach Bubbleton in 30 minutes/.test(r.body) && r.raid === 'p5', JSON.stringify(r)); check('it is not delivered after the raid has landed', Math.abs(+got[n].headers.ttl - 1800) < 5, got[n].headers.ttl);
    await api(a, 'push', { act: 'vis', visible: true }); chat._test.civNotify('alpha', 'civ', { kind: 'invasion', inv }); await wait(300); check('no raid push while the phone shows the chat', got.length === n + 1); chat._test.civNotify('alpha', 'civ', { kind: 'log', entry: {} }); await api(a, 'push', { act: 'vis', visible: false }); chat._test.civNotify('alpha', 'civ', { kind: 'log', entry: {} }); await wait(200); check('other game news does not push', got.length === n + 1);
    await api(ca, 'push', { act: 'on', sub: { endpoint: `http://127.0.0.1:${FAKE}/dana`, keys: phc.keys } }); chat._test.civNotify('dana', 'civ', { kind: 'invasion', inv }); check('a raid reaches the phone even with the PC signed on', await until(() => got.some(g => g.url === '/dana'))); got.length = 6; }
  await api(a, 'push', { act: 'off', sub: { endpoint: url } });
  await api(b, 'dm', { to: 'Alpha', text: 'five' }); await wait(300);
  check('off: no more pushes', chat._accounts.get('alpha').push.length === 0 && got.length === 6);
  check('signed-off request is refused', (await api('nope', 'push', { act: 'key' })).code === 401);

  console.log(failN ? `\n${failN} FAILED` : '\nALL PASS');
  fake.close(); process.exit(failN ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
