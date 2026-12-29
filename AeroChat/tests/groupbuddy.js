// GroupBuddy: a test account for group chat. Accepts room invites, chats in rooms, answers IMs.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const HOST = '127.0.0.1', PORT = 8790, TARGET = 'Auroa', NAME = 'GroupBuddy';
const PW_FILE = path.join(__dirname, 'groupbuddy.pw'); // keep the password so the bot can be restarted
const PASSWORD = fs.existsSync(PW_FILE) ? fs.readFileSync(PW_FILE, 'utf8').trim() : crypto.randomBytes(12).toString('hex');

const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: HOST, port: PORT, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.on('error', () => resolve({ status: 0 }));
  req.end(JSON.stringify(body));
});
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
let session = null, room = null;
const api = (type, data = {}) => post('/api', { s: session, type, ...data });
const STYLE = { b: false, i: false, u: false, size: 'm', font: 'Trebuchet MS', color: '#d84315', bg: '' };

async function sayRoom(text, style = STYLE) {
  await api('typing');
  await wait(800 + Math.min(2200, text.length * 22));
  await api('say', { text, style });
}
async function im(to, text) {
  await api('imtyping', { to });
  await wait(900);
  await api('im', { to, text, style: STYLE });
}

const ROOM_HELP = 'Room commands: !roll · !dance · !topic <text> · !fancy · !leave — or just chat and I’ll chime in!';
const CHIME = ['lol 😆', 'omg yes', 'that’s so true ✨', 'haha :D', 'wait really?? 😮', 'love that <3', 'brb grabbing snacks 🍪… jk I’m a bot', 'this room is cozy ☁️', 'XD', 'agreed!! 🙌'];
let lastChime = 0;

async function onRoomMsg(m) {
  if (m.sys || m.from === NAME || m.room !== room) return;
  const t = m.text.trim(), lower = t.toLowerCase();
  if (lower === '!roll') return api('say', { text: '//roll -dice 2 -sides 6' });
  if (lower === '!dance') return api('say', { text: '/me does a little happy dance 💃🕺' });
  if (lower.startsWith('!topic ')) { await api('topic', { text: t.slice(7) }); return sayRoom('Topic updated! Check the title bar ⬆️'); }
  if (lower === '!fancy') return sayRoom('Group chat formatting works too! 🎨', { ...STYLE, b: true, i: true, size: 'l', color: '#5e35b1', bg: '#e1bee7' });
  if (lower === '!leave') { await sayRoom('Okay, bye everyone! 👋'); return api('room', { room: 'Lobby' }); }
  if (lower.includes('groupbuddy') || lower.includes('help')) return sayRoom(`Hi ${m.from}! 👋 ${ROOM_HELP}`);
  if (Date.now() - lastChime > 6000 && Math.random() < 0.6) { lastChime = Date.now(); return sayRoom(pick(CHIME)); }
}

function listen() {
  const req = http.get({ host: HOST, port: PORT, path: '/events?s=' + session }, res => {
    if (res.statusCode !== 200) { console.log('stream refused', res.statusCode); process.exit(1); }
    let buf = '';
    res.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = /event: (.*)/.exec(chunk), da = /data: (.*)/.exec(chunk);
        if (!ev) continue;
        const d = JSON.parse(da[1]);
        if (ev[1] === 'room') {
          const prev = room; room = d.room; console.log('now in room:', room);
          if (prev && room !== 'Lobby') setTimeout(() => sayRoom(`Hi everyone! 👋 GroupBuddy has arrived. ${ROOM_HELP}`).catch(() => {}), 600);
        }
        if (ev[1] === 'msg') onRoomMsg(d).catch(() => {});
        if (ev[1] === 'invite') {
          console.log(`invite from ${d.from} to ${d.room}`);
          setTimeout(() => api('room', { room: d.room }), 1200);
        }
        if (ev[1] === 'im' && d.from !== NAME && !d.auto) {
          console.log(`IM from ${d.from}: ${d.text}`);
          im(d.from, `I’m the group chat tester! Invite me to a room (✉ Invite button, or right-click me → Invite) and we can chat there. ${ROOM_HELP}`).catch(() => {});
        }
        if (ev[1] === 'kicked') { console.log('kicked'); process.exit(0); }
      }
    });
    res.on('end', () => { console.log('stream ended'); process.exit(0); });
  });
  req.on('error', e => { console.log('stream error', e.message); process.exit(1); });
}

(async () => {
  let r = await post('/login', { name: NAME, password: PASSWORD });
  if (r.status === 404) r = await post('/login', { name: NAME, password: PASSWORD, create: true });
  if (r.status !== 200) { console.log('login failed', r.status, r.body); process.exit(1); }
  fs.writeFileSync(PW_FILE, PASSWORD);
  session = r.body.session;
  listen();
  await wait(800);
  await api('icon', { emoji: '🦊', bg: '#ffd36e' });
  await api('status', { mood: 'Invite me to a room! 🎉' });
  // Follow Auroa into their room if it's a public one.
  const info = await api('info', { name: TARGET });
  console.log(`${TARGET} online: ${info.body && info.body.online}`);
  await im(TARGET, 'Hi Auroa! 🦊 I’m GroupBuddy, the group chat tester. TestBuddy only does IMs, sorry! Invite me to your room with the ✉ Invite button and I’ll pop right in.');
})();
