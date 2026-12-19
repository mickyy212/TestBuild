// Stages 3-5 (server): pins, multi-line/code text, search, link preview safety, polls, group DMs. Run: node tests/chat345-test.js (port 8811)
process.env.PORT = '8811';
process.env.AEROCHAT_TEST_SIGNUP = '1';
process.env.AEROCHAT_ADMIN = 'Alpha';
process.env.AEROCHAT_TEST_PREVIEW_LOCAL = '1'; // lets /preview read this test's own page server on 127.0.0.1:8819
const http = require('http'), fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, 'testdata-chat345');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const P = 8811;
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
  let buf = '';
  return new Promise(res => {
    const r = http.get({ host: '127.0.0.1', port: P, path: '/events?s=' + token, headers: { Host: `127.0.0.1:${P}` } }, x => {
      x.setEncoding('utf8');
      x.on('data', d => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const m = /event: (\w+)\ndata: (.*)/.exec(block);
          if (m) got.push([m[1], JSON.parse(m[2])]);
        }
      });
      setTimeout(() => res({ r, got }), 150);
    });
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const last = (e, ev, f = () => true) => e.got.filter(x => x[0] === ev && f(x[1])).pop();

// a tiny page server for the link preview test
const page = http.createServer((q, s) => {
  if (q.url === '/page') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end('<html><head><title>Plain title</title><meta property="og:title" content="Nice &amp; Shiny"><meta property="og:description" content="A test page"><meta property="og:image" content="/pic.png"></head><body>hi</body></html>'); }
  if (q.url === '/pic.png') { s.writeHead(200, { 'Content-Type': 'image/png' }); return s.end(Buffer.from('89504e470d0a1a0a', 'hex')); }
  if (q.url === '/jump') { s.writeHead(302, { Location: 'http://10.0.0.5/secret' }); return s.end(); }
  s.writeHead(404); s.end();
});

(async () => {
  await new Promise(r => page.listen(8819, '127.0.0.1', r));
  await chat.start({ dataDir: DATA, log: () => {} });
  const mk = async n => (await req('POST', '/login', { name: n, password: 'pass1234', create: true })).body.session;
  const a = await mk('Alpha'), b = await mk('Bravo'), c = await mk('Charlie'), d = await mk('Delta');
  const ea = await events(a), eb = await events(b), ec = await events(c), ed = await events(d);
  const api = (s, type, x) => req('POST', '/api', { s, type, ...x });
  // Bravo makes a room (owner), the rest join
  await api(b, 'room', { room: 'Pinroom' });
  for (const s of [a, c]) await api(s, 'room', { room: 'Pinroom' });
  await wait(100);

  // ---------- Stage 3: pins ----------
  await api(c, 'say', { text: 'pin me please' });
  await wait(100);
  const pm = last(eb, 'msg', m => m.text === 'pin me please')[1];
  let r = await api(c, 'pin', { id: pm.id, on: true });
  check('a plain member cannot pin', r.code === 403, r.code);
  r = await api(b, 'pin', { id: pm.id, on: true });
  check('room owner can pin', r.code === 204, r.code + ' ' + JSON.stringify(r.body));
  await wait(100);
  let pins = last(ec, 'pins');
  check('pins event lists it', pins && pins[1].list.length === 1 && pins[1].list[0].id === pm.id && pins[1].list[0].by === 'Bravo', JSON.stringify(pins));
  check('message gets pinned flag', !!last(ec, 'msgupd', u => u.id === pm.id && u.pinned === true));
  check('a pin note goes in the room', !!last(ec, 'msg', m => m.sys === 'pin'));
  await api(c, 'room', { room: 'Lobby' }); await api(c, 'room', { room: 'Pinroom' });
  await wait(100);
  const roomEv = last(ec, 'room', x => x.room === 'Pinroom');
  check('room event carries pins + canPin', roomEv && roomEv[1].pins.length === 1 && roomEv[1].canPin === false, JSON.stringify(roomEv && roomEv[1].pins));
  r = await api(a, 'pin', { id: pm.id, on: false });
  check('admin can unpin', r.code === 204, r.code);
  await wait(100);
  check('unpinned list is empty', last(ec, 'pins')[1].list.length === 0);
  await api(b, 'pin', { id: pm.id, on: true });
  await api(c, 'msgact', { act: 'edit', id: pm.id, text: 'pin me please (fixed)' });
  await wait(100);
  check('editing a pinned message updates the pin', last(ec, 'pins')[1].list[0].text === 'pin me please (fixed)');
  await api(c, 'msgact', { act: 'del', id: pm.id });
  await wait(100);
  check('deleting a pinned message drops the pin', last(ec, 'pins')[1].list.length === 0);

  // ---------- Stage 3: multi-line text for code blocks ----------
  const art = '```\n /\\_/\\\n( o.o )\n > ^ <\n```';
  await api(a, 'say', { text: art });
  await wait(100);
  check('room messages keep line breaks + spacing', !!last(eb, 'msg', m => m.text === art), JSON.stringify(last(eb, 'msg')));

  // ---------- Stage 4: search ----------
  await api(a, 'say', { text: 'the purple dolphin swims' });
  await api(b, 'say', { text: 'no dolphins here, PURPLE ones maybe' });
  await api(c, 'say', { text: 'unrelated words' });
  await wait(100);
  r = await api(c, 'search', { q: 'purple' });
  check('room search finds both, newest first', r.code === 200 && r.body.list.length === 2 && r.body.list[0].from === 'Bravo', JSON.stringify(r.body));
  r = await api(c, 'search', { q: 'purple', from: 'alpha' });
  check('search by person', r.body.list.length === 1 && r.body.list[0].from === 'Alpha', JSON.stringify(r.body));
  r = await api(c, 'search', { q: '  ', from: '' });
  check('empty search is refused', r.code === 400, r.code);
  r = await api(c, 'search', { q: 'purple', before: Date.now() - 3600000 });
  check('search by date range', r.body.list.length === 0, JSON.stringify(r.body));

  // ---------- Stage 4: link previews ----------
  r = await api(c, 'preview', { url: 'http://127.0.0.1:8819/page' });
  check('preview reads og tags', r.code === 200 && r.body.title === 'Nice & Shiny' && r.body.desc === 'A test page' && /^\/preview-img\?/.test(r.body.image || ''), JSON.stringify(r.body));
  const img = await req('GET', r.body.image + '&s=' + encodeURIComponent(c));
  check('preview image comes through the proxy', img.code === 200 && /image\/png/.test(img.headers['content-type']), img.code);
  r = await api(c, 'preview', { url: 'http://127.0.0.1:8819/jump' });
  check('redirect to a private address is refused', r.code !== 200, JSON.stringify(r.body));
  r = await api(c, 'preview', { url: 'file:///etc/passwd' });
  check('non-http link is refused', r.code === 400, r.code);
  r = await api(c, 'preview', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  check('YouTube gets a thumbnail without a fetch', r.code === 200 && /dQw4w9WgXcQ/.test(r.body.image || '') && r.body.yt === 'dQw4w9WgXcQ', JSON.stringify(r.body));
  const priv = chat._test && chat._test.privateIp;
  check('private address check', priv && priv('10.1.2.3') && priv('100.77.8.53') && priv('192.168.0.4') && priv('::1') && priv('fd00::1') && priv('::ffff:127.0.0.1') && priv('169.254.169.254') && !priv('8.8.8.8') && !priv('2606:4700::1111'), 'missing or wrong');

  // ---------- Stage 5: polls ----------
  r = await api(a, 'poll', { text: 'Best pet? | Dog | Cat | Fish' });
  check('poll made', r.code === 204, r.code + JSON.stringify(r.body));
  await wait(100);
  const poll = last(eb, 'msg', m => m.poll)[1];
  check('poll has question + 3 options', poll.poll.q === 'Best pet?' && poll.poll.opts.length === 3, JSON.stringify(poll));
  r = await api(a, 'poll', { text: 'Only one | option' });
  check('poll needs 2+ options', r.code === 400, r.code);
  await api(b, 'msgact', { act: 'vote', id: poll.id, opt: 1 });
  await api(c, 'msgact', { act: 'vote', id: poll.id, opt: 1 });
  await api(c, 'msgact', { act: 'vote', id: poll.id, opt: 2 }); // changes vote
  await wait(100);
  let pu = last(ea, 'msgupd', u => u.id === poll.id && u.poll);
  check('votes counted, one each', pu && pu[1].poll.opts[1].v.length === 1 && pu[1].poll.opts[2].v.length === 1 && pu[1].poll.opts[2].v[0] === 'Charlie', JSON.stringify(pu));
  await api(c, 'msgact', { act: 'vote', id: poll.id, opt: 2 }); // takes it back
  await wait(100);
  pu = last(ea, 'msgupd', u => u.id === poll.id && u.poll);
  check('clicking your vote again removes it', pu[1].poll.opts[2].v.length === 0);
  r = await api(a, 'msgact', { act: 'edit', id: poll.id, text: 'x' });
  check('polls cannot be edited', r.code === 403, r.code);

  // ---------- Stage 5: group DMs ----------
  const friends = async (x, y, yName) => { await api(x, 'friend', { action: 'request', name: yName }); await api(y, 'friend', { action: 'accept', name: x === a ? 'Alpha' : x === b ? 'Bravo' : 'Charlie' }); };
  await friends(a, b, 'Bravo'); await friends(a, c, 'Charlie');
  r = await api(a, 'group', { act: 'create', names: ['Bravo', 'Delta'] });
  check('can only add friends to a group', r.code === 403, r.code);
  r = await api(a, 'group', { act: 'create', names: ['Bravo'] });
  check('a group needs 3+ people', r.code === 400, r.code);
  r = await api(a, 'group', { act: 'create', names: ['Bravo', 'Charlie'] });
  check('group made', r.code === 200 && /^g:[0-9a-f]+$/.test(r.body.id), JSON.stringify(r.body));
  const gid = r.body.id;
  await wait(100);
  const fv = last(eb, 'friends');
  check('members see the group in friends', fv && fv[1].groups && fv[1].groups.some(g => g.id === gid && g.members.length === 3), JSON.stringify(fv && fv[1].groups));
  r = await api(b, 'dm', { to: gid, text: 'hi group' });
  check('member can post to the group', r.code === 200, r.code + JSON.stringify(r.body));
  await wait(100);
  const gm = last(ec, 'dm', m => m.with === gid && m.text === 'hi group');
  check('group message reaches others', !!gm);
  check('not to non-members', !last(ed, 'dm', m => m.with === gid));
  r = await api(d, 'dmhist', { with: gid });
  check('non-member cannot read', r.code === 403, r.code);
  r = await api(c, 'dmhist', { with: gid });
  check('member reads history', r.code === 200 && r.body.list.some(m => m.text === 'hi group'), JSON.stringify(r.body));
  r = await api(c, 'msgact', { with: gid, act: 'react', id: gm[1].id, emoji: '👍' });
  check('react in a group', r.code === 204, r.code);
  r = await api(c, 'poll', { with: gid, text: 'Pizza? | Yes | No' });
  check('poll in a group', r.code === 204, r.code);
  r = await api(b, 'search', { with: gid, q: 'hi group' });
  check('search in a group', r.code === 200 && r.body.list.length === 1, JSON.stringify(r.body));
  r = await api(b, 'group', { act: 'add', id: gid, name: 'Delta' });
  check('can only add your own friends', r.code === 403, r.code);
  await api(b, 'friend', { action: 'request', name: 'Delta' }); await api(d, 'friend', { action: 'accept', name: 'Bravo' });
  r = await api(b, 'group', { act: 'add', id: gid, name: 'Delta' });
  check('member adds a friend', r.code === 200, r.code + JSON.stringify(r.body));
  r = await api(d, 'dmhist', { with: gid });
  check('new member reads history', r.code === 200 && r.body.list.some(m => m.text === 'hi group'));
  r = await api(a, 'group', { act: 'rename', id: gid, name: 'Cool Crew' });
  check('rename', r.code === 200);
  await wait(100);
  check('rename shows for members', last(ed, 'friends')[1].groups.find(g => g.id === gid).name === 'Cool Crew');
  r = await api(c, 'group', { act: 'leave', id: gid });
  check('leave', r.code === 200);
  r = await api(c, 'dm', { to: gid, text: 'still here?' });
  check('left member cannot post', r.code === 403, r.code);
  await wait(100);
  const unread = last(ea, 'friends')[1].groups.find(g => g.id === gid);
  check('unread count on groups', unread && unread.unread >= 1, JSON.stringify(unread));

  console.log(failN ? `${failN} FAILED` : 'all chat345 checks passed');
  page.close();
  process.exit(failN ? 1 : 0);
})();
