// Stage 45, "daily chat", the server's side: room messages reach phones, an empty chair doesn't keep a phone quiet, rooms and their history stay,
// private rooms are private, files and voice messages, read receipts, older messages, group calls for ten, own emoji. Port 8896 (fake push service 8897).
process.env.PORT = '8896'; process.env.AEROCHAT_TEST_SIGNUP = '1'; process.env.AEROCHAT_RING_MS = '300'; process.env.AEROCHAT_LEAVE_GRACE_MS = '50';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const DATA = path.join(__dirname, 'testdata-daily'), P = 8896, B = 'http://127.0.0.1:' + P;
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
// before this stage a private room had no list of people
fs.writeFileSync(path.join(DATA, 'rooms.json'), JSON.stringify([{ name: 'Old Den', private: true, messages: [{ id: 'o1', from: 'Ann', text: 'from before', ts: Date.now() - 9e6 }] }, { name: 'Long', perm: true, messages: Array.from({ length: 1090 }, (_, i) => ({ id: 'l' + i, from: 'Ann', text: 'n' + i, ts: Date.now() - 5e6 + i * 10, ...(i === 3 ? { pic: { id: 'abc' } } : {}) })) }]));
const chat = require('../server.js'), wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : '  ' + JSON.stringify(x)}`); };
const post = (p, b) => fetch(B + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ code: r.status, body: await r.json().catch(() => null) }));
const api = (u, type, d = {}) => post('/api', { s: u.s, type, ...d });
let pushes = 0; http.createServer((q, r) => { q.resume(); q.on('end', () => { pushes++; r.writeHead(201); r.end(); }); }).listen(8897, '127.0.0.1');
async function on(name, create = true) {
  const u = { name, s: (await post('/login', { name, password: 'bubbles12', create })).body.session, ev: [] };
  await new Promise(ok => { u.req = http.get(`${B}/events?s=${u.s}`, r => { let b = ''; r.setEncoding('utf8').on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const m = /^event: (.*)\ndata: (.*)$/s.exec(b.slice(0, i)); b = b.slice(i + 2); if (m) u.ev.push([m[1], JSON.parse(m[2])]); } }); setTimeout(ok, 120); }); u.req.on('error', () => {}); });
  u.all = e => u.ev.filter(x => x[0] === e).map(x => x[1]); u.last = e => u.all(e).pop(); u.off = async () => { u.req.destroy(); await wait(120); }; return u;
}
const phone = async u => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return api(u, 'push', { act: 'on', sub: { endpoint: 'http://127.0.0.1:8897/' + u.name, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } } }); };
const file = (u, q, buf) => fetch(`${B}/dmfile?s=${u.s}&${q}`, { method: 'POST', body: buf }).then(async r => ({ code: r.status, body: await r.json().catch(() => null) }));
const friends = (...n) => { for (const a of n) chat._accounts.get(a).friends = n.filter(x => x !== a); };
const inList = (u, room) => (u.last('rooms').list || []).some(r => r.name === room);

(async () => {
  const srv = await chat.start({ dataDir: DATA, log: () => {} });
  const ann = await on('Ann'), bob = await on('Bob'); let cat = await on('Cat'); friends('ann', 'bob', 'cat');

  // rooms stay, with what was said
  await api(ann, 'room', { room: 'Kitchen' }); await api(ann, 'say', { text: 'keep me' }); await api(ann, 'room', { room: 'Lobby' }); await wait(80);
  check('a member’s room stays when everybody steps out', inList(bob, 'Kitchen'));
  await api(bob, 'room', { room: 'Kitchen' }); await wait(80); check('and so does what was said there', bob.last('room').history.some(m => m.text === 'keep me'));
  await api(ann, 'room', { room: 'Typo Romm' }); await api(ann, 'room', { room: 'Lobby' }); await wait(80); check('a room nobody wrote in goes by itself', !inList(bob, 'Typo Romm'));
  check('only who made it can delete it', (await api(bob, 'roompeople', { room: 'Kitchen', act: 'delete' })).code === 403);
  check('they can', (await api(ann, 'roompeople', { room: 'Kitchen', act: 'delete' })).code === 204 && !chat._rooms.has('Kitchen')); await wait(80);
  check('and people in it land in the Lobby', bob.last('room').room === 'Lobby');

  // private rooms
  await api(ann, 'room', { room: 'Plans', private: true }); await api(ann, 'say', { text: 'surprise party' }); await wait(80);
  const r0 = await api(bob, 'room', { room: 'Plans' }); check('knowing the name isn’t enough', r0.code === 403 && !inList(bob, 'Plans') && bob.last('room').room === 'Lobby', r0);
  await cat.off(); await phone(bob);
  const inv = await api(ann, 'invite', { to: ['Bob', 'Cat'] }); await wait(80); check('an invite lets them in, also a friend who isn’t on', inv.body.sent === 2 && inList(bob, 'Plans'), inv);
  check('the invited one can come in', (await api(bob, 'room', { room: 'plans' })).code === 204); await wait(80); check('and sees what was said', bob.last('room').history.some(m => m.text === 'surprise party'));
  cat = await on('Cat', false); check('a private room says what you missed', (cat.last('rooms').list.find(r => r.name === 'Plans') || {}).unread === 1, cat.last('rooms'));
  await api(ann, 'roompeople', { room: 'Plans', act: 'remove', name: 'Bob' }); await wait(80); check('removed: out, and it is gone from the list', bob.last('room').room === 'Lobby' && !inList(bob, 'Plans') && (await api(bob, 'room', { room: 'Plans' })).code === 403);
  check('an outsider can’t ask who is in it', (await api(bob, 'roompeople', { room: 'Plans' })).code === 404);
  check('a private room from before: who wrote in it', inList(ann, 'Old Den') && !inList(bob, 'Old Den') && (await api(bob, 'room', { room: 'Old Den' })).code === 403);

  // phones
  await api(ann, 'room', { room: 'Music' }); await bob.off(); pushes = 0;
  await api(ann, 'say', { text: 'one' }); await api(ann, 'say', { text: 'two' }); await wait(200); check('a room message reaches a phone without being asked, once', pushes === 1, pushes);
  let pc = await on('Bob', false); pushes = 0; const bs = () => [...chat._sessions.values()].find(x => x.token === pc.s);
  await api(pc, 'push', { act: 'vis', visible: true, pc: true }); await api(ann, 'dm', { to: 'Bob', text: 'dinner?' }); await wait(150);
  check('somebody at the computer: the phone stays quiet', pushes === 0); chat._sendHeld(); await wait(100); check('and while they are there', pushes === 0);
  bs().lookAt = Date.now() - 80000; chat._sendHeld(); await wait(150); check('they had just left: the phone gets it after all', pushes === 1, pushes);
  chat._sendHeld(); await wait(100); check('once', pushes === 1);
  bs().lookAt = Date.now(); await api(ann, 'dm', { to: 'Bob', text: 'pizza?' }); await api(pc, 'dmread', { with: 'Ann' }); bs().lookAt = 0; chat._sendHeld(); await wait(150); check('read on the computer: nothing later', pushes === 1, pushes);
  chat._accounts.get('bob').settings = { roomNotify: { music: 'pc' } }; await pc.off(); chat._accounts.get('bob').lastSeen = 1; pushes = 0; await api(cat, 'room', { room: 'Music' }); await api(cat, 'say', { text: 'x' }); await wait(150); check('a room can be kept off the phone', pushes === 0, pushes);

  // the same message twice
  await api(ann, 'say', { text: 'twice?', cid: 'c1' }); await api(ann, 'say', { text: 'twice?', cid: 'c1' }); check('sent again after a lost answer: counted once', chat._rooms.get('Music').messages.filter(m => m.text === 'twice?').length === 1);

  // files
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), crypto.randomBytes(5000)]), mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), crypto.randomBytes(9000)]);
  let f = await file(ann, 'room=Music&name=cat.mp4', mp4); await wait(80); const vm = cat.all('msg').map(m => m).filter(m => m.file).pop();
  check('a video in a room', f.code === 200 && vm && vm.file.kind === 'video' && vm.file.name === 'cat.mp4', [f, vm]);
  let g = await fetch(`${B}/dmfile/${f.body.id}?s=${cat.s}&play=1`, { headers: { Range: 'bytes=10-19' } }); check('it plays in pieces', g.status === 206 && g.headers.get('content-range') === `bytes 10-19/${mp4.length}` && g.headers.get('content-type') === 'video/mp4' && Buffer.from(await g.arrayBuffer()).equals(mp4.subarray(10, 20)));
  g = await fetch(`${B}/dmfile/${f.body.id}?s=${cat.s}&play=1`, { headers: { Range: 'bytes=99999-' } }); check('past the end is refused', g.status === 416);
  f = await file(ann, 'to=Bob&voice=7', webm); check('a voice message', f.code === 200 && chat._dms.get('ann|bob').at(-1).file.kind === 'voice' && chat._dms.get('ann|bob').at(-1).file.secs === 7, f);
  check('only the two can hear it', (await fetch(`${B}/dmfile/${f.body.id}?s=${cat.s}&play=1`)).status === 404);
  check('a page isn’t a voice message', (await file(ann, 'to=Bob&voice=7', Buffer.from('<html><script>1</script></html>'))).code === 415);
  f = await file(ann, 'room=Music&name=x.html', Buffer.from('<html><script>1</script></html>')); g = await fetch(`${B}/dmfile/${f.body.id}?s=${cat.s}&play=1`); check('other files only download', g.headers.get('content-type') === 'application/octet-stream' && /^attachment/.test(g.headers.get('content-disposition')));
  await api(ann, 'room', { room: 'Plans' }); f = await file(ann, 'room=Plans&name=plan.txt', Buffer.from('cake at 8, be there')); pc = await on('Bob', false);
  check('a private room’s file is private', (await fetch(`${B}/dmfile/${f.body.id}?s=${cat.s}`)).status === 200 && (await fetch(`${B}/dmfile/${f.body.id}?s=${pc.s}`)).status === 404);
  for (const x of chat._dmFiles.values()) x.ts = Date.now() - 40 * 86400000; chat._sweepFiles(); check('files are still there after a month', chat._dmFiles.size >= 4);
  for (const x of chat._dmFiles.values()) x.ts = Date.now() - 100 * 86400000; chat._sweepFiles(); check('after three months only the voice messages', [...chat._dmFiles.values()].every(x => x.kind === 'voice') && chat._dmFiles.size === 1, [...chat._dmFiles.values()]);
  const F = chat._FILES, keep = { ...F }; F.all = 5500; check('full: the oldest make room', chat._makeRoom(4000) && chat._dmFiles.size === 0); F.all = 10; check('too big for the server: no', !chat._makeRoom(4000)); Object.assign(F, keep);

  // read receipts
  await api(ann, 'dm', { to: 'Bob', text: 'seen this?' }); ann.ev.length = 0; await api(pc, 'dmhist', { with: 'Ann', peek: true }); await wait(60); check('a window that opened by itself isn’t reading', !ann.last('dmseen') && chat._accounts.get('bob').dmUnread.ann > 0);
  await api(pc, 'dmread', { with: 'Ann' }); await wait(60); check('read: the sender sees it', ann.last('dmseen') && ann.last('dmseen').name === 'Bob' && (await api(ann, 'dmhist', { with: 'Bob' })).body.seen.Bob > 0);
  chat._accounts.get('bob').settings = { prefs: { receipts: false } }; await api(ann, 'dm', { to: 'Bob', text: 'and this?' }); ann.ev.length = 0; await api(pc, 'dmread', { with: 'Ann' }); await wait(60); check('switched off: not shown', !ann.last('dmseen') && !(await api(ann, 'dmhist', { with: 'Bob' })).body.seen.Bob);

  // older messages
  await api(ann, 'room', { room: 'Long' }); await api(ann, 'say', { text: 'newest' }); for (let i = 0; i < 10; i++) chat._rooms.get('Long').messages.push({ id: 'z' + i, from: 'Ann', text: 'z', ts: Date.now() }); await wait(5200); await api(ann, 'say', { text: 'trim' });
  check('the oldest went to the archive', chat._rooms.get('Long').messages.length === 1000, chat._rooms.get('Long').messages.length);
  await api(ann, 'room', { room: 'Music' }); await api(ann, 'room', { room: 'Long' }); await wait(100); const h = ann.last('room'); check('the room says there is more, and when I was last here', h.more === true && h.seen > 0 && h.history.length === 150);
  const all = []; let top = h.history[0], more = true, n = 0; while (more && n++ < 30) { const r = await api(ann, 'roomhist', { before: top.id, ts: top.ts }); all.unshift(...r.body.list); more = r.body.more; top = r.body.list[0] || top; }
  const nums = all.filter(m => /^n\d+$/.test(m.text || '')).map(m => +m.text.slice(1)); check('scrolling back reaches the very first, in order, none twice', !more && nums[0] === 0 && nums.every((x, i) => x === i) && nums.length > 900, [nums[0], nums.length, n]);
  check('a picture from the archive still has its number', all.find(m => m.id === 'l3').pic.id === 'abc');

  // group calls: ten people
  const ten = []; for (const x of 'DEFGHIJ') ten.push(await on(x + 'ten')); const names = ['ann', 'bob', 'cat', ...ten.map(x => lower(x.name))]; function lower(s) { return s.toLowerCase(); } friends(...names);
  const id = (await api(ann, 'group', { act: 'create', names: names.slice(1), name: 'Ten' })).body.id; await pc.off(); pushes = 0;
  check('an outsider can’t join', (await api(await on('Zed'), 'voice', { kind: 'join', room: id })).code === 403);
  check('the call starts', (await api(ann, 'voice', { kind: 'join', room: id })).code === 200); await wait(750);
  check('it rings on everybody’s screen', cat.last('gcall') && cat.last('gcall').from === 'Ann' && ten.every(x => x.last('gcall'))); check('and a phone buzzes again and again', pushes >= 2, pushes);
  pc = await on('Bob', false); check('opening the app in time: it rings there', pc.last('gcall') && pc.last('gcall').with === id);
  const joins = []; for (const x of [pc, cat, ...ten]) joins.push((await api(x, 'voice', { kind: 'join', room: id })).code); await wait(100);
  check('all ten fit', joins.every(c => c === 200) && ann.all('voice').filter(v => v.room === id).pop().list.length === 10, joins);
  await api(cat, 'voice', { kind: 'state', muted: true, cam: true, deaf: true }); await wait(60); const me = ann.all('voice').pop().list.find(x => x.name === 'Cat'); check('camera and deafen show', me.cam && me.deaf && me.muted);
  for (const x of [ann, pc, cat, ...ten]) await api(x, 'voice', { kind: 'leave' }); await wait(60); pushes = 0; await wait(700); check('everybody left: nothing rings any more', pushes === 0 && ann.all('voice').filter(v => v.room === id).pop().list.length === 0, pushes);
  await pc.off(); pushes = 0; const ring = 'call' + Date.now(); await api(ann, 'call', { to: 'Bob', kind: 'ring', id: ring }); await wait(750); const during = pushes; await api(ann, 'call', { to: 'Bob', kind: 'hangup', id: ring }); await wait(500); const after = pushes; await wait(700);
  check('a call to one friend buzzes until it is over', during >= 2 && pushes === after, [during, after, pushes]);

  // emoji
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), crypto.randomBytes(60)]), emo = (u, name, b) => fetch(`${B}/emoji?s=${u.s}&name=${name}`, { method: 'POST', body: b }).then(async r => ({ code: r.status, body: await r.json() }));
  const e1 = await emo(cat, 'blobcat', png); await wait(60); check('our own emoji, for everybody', e1.code === 200 && ann.last('emojis').list[0].name === 'blobcat' && (await fetch(`${B}/emoji/${e1.body.id}?s=${ann.s}`)).headers.get('content-type') === 'image/png');
  check('not twice, no odd names, pictures only', (await emo(ann, 'blobcat', png)).code === 409 && (await emo(ann, 'a b', png)).code === 400 && (await emo(ann, 'page', Buffer.from('<html>hello there</html>'))).code === 415);
  check('only who added it takes it away', (await api(ann, 'emoji', { name: 'blobcat' })).code === 403 && (await api(cat, 'emoji', { name: 'blobcat' })).code === 204);
  check('no GIF key: no GIF button', cat.last('hello').gifs === false && (await api(ann, 'gif', { q: 'cat' })).code === 404);

  await wait(1200); const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'rooms.json'), 'utf8')).find(r => r.name === 'Plans'); check('who may come in is kept on the disk', saved.owner === 'ann' && saved.members.join() === 'ann,cat', saved);
  srv.stop(); fs.rmSync(DATA, { recursive: true, force: true }); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
