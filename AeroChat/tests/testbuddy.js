// TestBuddy: a test account that stays online on the live chat and answers IMs.
const http = require('http');
const crypto = require('crypto');
const HOST = '127.0.0.1', PORT = 8790, TARGET = 'Auroa';
const NAME = 'TestBuddy';
const PASSWORD = crypto.randomBytes(12).toString('hex'); // throwaway

const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: HOST, port: PORT, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.on('error', () => resolve({ status: 0 }));
  req.end(JSON.stringify(body));
});
const wait = ms => new Promise(r => setTimeout(r, ms));
let session = null;
const api = (type, data = {}) => post('/api', { s: session, type, ...data });
const STYLE = { b: false, i: false, u: false, size: 'm', font: 'Comic Sans MS', color: '#00897b', bg: '' };

async function say(to, text, style = STYLE) {
  await api('imtyping', { to });
  await wait(900 + Math.min(2500, text.length * 25));
  await api('im', { to, text, style });
}

const HELP = 'Try typing: away · back · busy · invisible · fancy · emoji · invite · info · help. You can also Warn or Block me from the IM window buttons!';

async function reply(from, text) {
  const t = text.toLowerCase().trim();
  if (t === 'away') {
    await api('status', { status: 'away', away: 'TestBuddy is away testing things ☁️ Hi %n!' });
    await say(from, 'Okay, I’m Away now 🌙 IM me again and you should get my auto response. Type "back" to bring me back.');
    return;
  }
  if (t === 'back') { await api('status', { status: 'available' }); await say(from, 'I’m back! ✨'); return; }
  if (t === 'busy') { await api('status', { status: 'busy' }); await say(from, 'Now I’m Busy ⛔ (look at my status dot). Type "back" to undo.'); return; }
  if (t === 'invisible') {
    await say(from, 'Going invisible in 3 seconds 👻 I’ll vanish from your Buddy List, but you can still IM me. Type "back" to see me again.');
    await wait(3000); await api('status', { status: 'invisible' }); return;
  }
  if (t === 'fancy') {
    await say(from, 'Big bold purple text!', { ...STYLE, b: true, size: 'xl', color: '#8e24aa', font: 'Georgia' });
    await say(from, 'Highlighted italic underline 🖍', { ...STYLE, i: true, u: true, bg: '#fff59d', color: '#c2185b' });
    return;
  }
  if (t === 'emoji') { await say(from, 'Classic smileys turn into emoji: :-) ;-) :D <3 O:-) 8-) XD  and real ones too 🫧🐱🌈🪐'); return; }
  if (t === 'invite') {
    await api('room', { room: 'TestBuddy Hangout', private: true });
    await wait(500);
    await api('invite', { to: [from], message: 'Come test private rooms with me! 🔒' });
    await say(from, 'I made a private room and sent you an invite 🔒 Look for the Chat Invitation window!');
    return;
  }
  if (t === 'info') { await api('profile', { profile: 'Hi! I’m TestBuddy 🤖\nI’m a test account so you can try out IMs.\nFavorite planet: the candy one 🍬' }); await say(from, 'I updated my profile. Click the ℹ️ button at the top of this window to see it!'); return; }
  if (t === 'help' || t === '?') { await say(from, HELP); return; }
  await say(from, `You said: “${text}” 💬 ${HELP}`);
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
        if (ev[1] === 'im' && d.from !== NAME && !d.auto) { console.log(`IM from ${d.from}: ${d.text}`); reply(d.from, d.text).catch(() => {}); }
        if (ev[1] === 'warned') console.log(`warned by ${d.by || 'anonymous'}, level ${d.level}%`);
        if (ev[1] === 'kicked') { console.log('kicked'); process.exit(0); }
      }
    });
    res.on('end', () => { console.log('stream ended'); process.exit(0); });
  });
  req.on('error', e => { console.log('stream error', e.message); process.exit(1); });
}

(async () => {
  let r = await post('/login', { name: NAME, password: PASSWORD, create: true });
  if (r.status !== 200) { console.log('login failed', r.status, r.body); process.exit(1); }
  session = r.body.session;
  listen();
  await wait(800);
  await api('icon', { emoji: '🤖', bg: '#7fe3d6' });
  await api('status', { mood: 'Here to help you test IMs 🧪' });
  const info = await api('info', { name: TARGET });
  console.log(`${TARGET} online: ${info.body && info.body.online}`);
  const first = await api('im', { to: TARGET, text: `Hi ${TARGET}! 👋 I’m TestBuddy, a test account. Reply to me and I’ll answer back. ${HELP}`, style: STYLE });
  console.log(first.status === 202 ? 'Sent as an offline message.' : 'Sent live.');
})();
