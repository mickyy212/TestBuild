// AeroChat server: no dependencies. Run standalone with `node server.js`,
// or require() it and call start() (the desktop app does this on the host PC).
// Listens on 127.0.0.1 and this PC's Tailscale IP only (not the home LAN).
// Friends reach it from the internet through Tailscale Funnel (https://<this PC>.ts.net),
// which forwards to 127.0.0.1. New screen names need an invite code from a member.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const https = require('https');
const net = require('net');
const dns = require('dns');
const civ = require('./civ');
const petLife = require('./pet'); // the virtual pet's needs, growing up and care

const PORT = Number(process.env.PORT) || 8790;
let DATA_DIR = __dirname;
const MAX_HISTORY = 150; // newest messages sent on entering a room
const ROOM_KEEP = 1000;  // Stage 4: messages kept per room (for search)
const PIN_MAX = 25;
const ROOM_CAP = 23; // classic member-room limit
const MAX_ROOMS = 40;
const VOICE_CAP = 8; // people in one voice room (peer-to-peer mesh)
const TURN_SECRET = process.env.AEROCHAT_TURN_SECRET || ''; // coturn static-auth-secret; empty = no relay
const TURN_HOST = process.env.AEROCHAT_TURN_HOST || '';
const GALAXY_ROOM = 'Galaxy News'; // Star Colonies news lives here, not in the chat rooms
const REQ_ROOM = 'Requests'; // change requests for the admin: members' posts wait for the admin's approval
const REQ_TOPIC = 'Ask the admin for changes. The admin approves or declines each one and you get a DM.';
const REQ_TOPIC_OLD = 'Ask the admin for changes. Your post shows once the admin approves it.';
const DEFAULT_ROOMS = ['Lobby', 'Sky Lounge', 'Gaming', 'Music', GALAXY_ROOM, REQ_ROOM];
const FONTS = ['Segoe UI', 'Comic Sans MS', 'Georgia', 'Courier New', 'Trebuchet MS', 'Verdana', 'Times New Roman', 'Impact'];
const SIZES = ['s', 'm', 'l', 'xl'];
const STATUSES = ['available', 'away', 'busy', 'invisible'];
const NAME_RE = /^[A-Za-z][A-Za-z0-9 .\-_]{1,19}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const IMAGE_RE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
// pixel avatars (pixel stage 2): how many choices each part has; must match public/avatar.js PARTS
const AVATAR_PARTS = { bg: 8, skin: 6, hair: 8, hairC: 10, eyes: 6, mouth: 6, top: 6, topC: 10, acc: 9, accC: 8 };
function cleanAvatar(a) {
  if (!a || typeof a !== 'object') return null;
  const out = {};
  for (const [k, n] of Object.entries(AVATAR_PARTS)) { const v = a[k]; if (!Number.isInteger(v) || v < 0 || v >= n) return null; out[k] = v; }
  return out;
}
const STARTER_ICONS = ['😎', '🐱', '🐶', '🦊', '🐼', '🐸', '🐧', '🦄', '🌻', '🍀', '🌈', '⭐', '🎮', '🎧', '🚀', '🐢'];
const STARTER_BGS = ['#5cc6f5', '#7ed957', '#f7a8d8', '#ffd36e', '#b9a6ff', '#7fe3d6'];

// ---------- shop catalog (prices live here so they can't be changed from the page) ----------
const SHOP = {
  // pet
  'species:bubblet':   { cat: 'species', name: 'Bubblet', price: 0, desc: 'A wobbly aqua jelly. Your first friend!' },
  'species:cloudlet':  { cat: 'species', name: 'Cloudlet', price: 150, desc: 'A fluffy little cloud that floats along.' },
  'species:sproutling':{ cat: 'species', name: 'Sproutling', price: 200, desc: 'A round buddy with a fresh leaf sprout.' },
  'species:starling':  { cat: 'species', name: 'Starling', price: 300, desc: 'A tiny star who fell from your galaxy.' },
  'color:aqua':   { cat: 'color', name: 'Aqua', price: 0, desc: 'Classic glassy blue.' },
  'color:mint':   { cat: 'color', name: 'Mint', price: 60, desc: 'Fresh minty green.' },
  'color:sunset': { cat: 'color', name: 'Sunset', price: 60, desc: 'Warm peach and coral.' },
  'color:lilac':  { cat: 'color', name: 'Lilac', price: 60, desc: 'Soft dreamy purple.' },
  'color:gold':   { cat: 'color', name: 'Gold', price: 150, desc: 'Shiny and fancy.' },
  'hat:party':      { cat: 'hat', name: 'Party Hat', price: 40, desc: 'Every day is a party.' },
  'hat:bow':        { cat: 'hat', name: 'Big Bow', price: 40, desc: 'A cute bow on top.' },
  'hat:flowers':    { cat: 'hat', name: 'Flower Crown', price: 60, desc: 'Fresh from the meadow.' },
  'hat:shades':     { cat: 'hat', name: 'Cool Shades', price: 70, desc: 'Too cool for school.' },
  'hat:headphones': { cat: 'hat', name: 'Headphones', price: 80, desc: 'Vibing to chillwave.' },
  'hat:halo':       { cat: 'hat', name: 'Halo', price: 120, desc: 'A little angel.' },
  'hat:crown':      { cat: 'hat', name: 'Crown', price: 200, desc: 'Royalty of the chat.' },
  'home:sky':      { cat: 'home', name: 'Sky', price: 0, desc: 'Blue sky and soft clouds.' },
  'home:aquarium': { cat: 'home', name: 'Aquarium', price: 100, desc: 'Bubbly water home.' },
  'home:meadow':   { cat: 'home', name: 'Meadow', price: 100, desc: 'Green hills and sunshine.' },
  'home:starry':   { cat: 'home', name: 'Starry Night', price: 150, desc: 'Twinkling stars.' },
  // galaxy
  'sun:little': { cat: 'sun', name: 'Little Sun', price: 0, desc: 'A sleepy little sun.' },
  'sun:bright': { cat: 'sun', name: 'Bright Sun', price: 150, desc: 'Big, happy and glowing.' },
  'sun:twin':   { cat: 'sun', name: 'Twin Suns', price: 400, desc: 'Two suns dancing together.' },
  'planet:bubble': { cat: 'planet', name: 'Bubble Planet', price: 80, desc: 'A see-through bubble world.' },
  'planet:meadow': { cat: 'planet', name: 'Meadow Planet', price: 100, desc: 'Grassy and green.' },
  'planet:ocean':  { cat: 'planet', name: 'Ocean Planet', price: 120, desc: 'All water, all waves.' },
  'planet:candy':  { cat: 'planet', name: 'Candy Planet', price: 150, desc: 'Sweet pink swirls.' },
  'planet:ice':    { cat: 'planet', name: 'Ice Planet', price: 150, desc: 'Frosty and sparkly.' },
  'planet:ringed': { cat: 'planet', name: 'Ringed Planet', price: 220, desc: 'Fancy rings all around.' },
  'deco:stardust':  { cat: 'deco', name: 'Stardust', price: 60, desc: 'Extra twinkles everywhere.' },
  'deco:rocket':    { cat: 'deco', name: 'Rocket', price: 70, desc: 'Zooms around your galaxy.' },
  'deco:satellite': { cat: 'deco', name: 'Satellite', price: 80, desc: 'Beeps quietly in orbit.' },
  'deco:comet':     { cat: 'deco', name: 'Comet', price: 90, desc: 'Streaks by now and then.' },
  'deco:ufo':       { cat: 'deco', name: 'UFO', price: 120, desc: 'Friendly visitors.' },
  'deco:whale':     { cat: 'deco', name: 'Space Whale', price: 250, desc: 'Drifts gently through the stars.' },
  'theme:aqua':   { cat: 'theme', name: 'Aqua Space', price: 0, desc: 'Deep blue glassy space.' },
  'theme:aurora': { cat: 'theme', name: 'Aurora', price: 120, desc: 'Green and violet glow.' },
  'theme:sunset': { cat: 'theme', name: 'Sunset Nebula', price: 120, desc: 'Pink and orange clouds.' },
  'upgrade:orbits': { cat: 'orbits', name: 'More Orbits', levels: [100, 200, 300, 450], desc: 'Room for another planet.' },
};
const STARTER_ITEMS = ['species:bubblet', 'color:aqua', 'home:sky', 'sun:little', 'theme:aqua'];
const STARTER_POINTS = 100;

function eco(acc) {
  if (!acc.eco) {
    acc.eco = {
      points: STARTER_POINTS, owned: [...STARTER_ITEMS],
      pet: { name: 'Bubbles', species: 'bubblet', color: 'aqua', hat: '', home: 'sky', level: 1 },
      galaxy: { sun: 'little', theme: 'aqua', planets: [], decos: [], orbits: 1 },
      daily: { last: '', streak: 0 },
    };
  }
  petLife.ensure(acc.eco.pet);
  return acc.eco;
}
// The pet's look, without its life data (that goes out as `care`).
const petLook = p => ({ name: p.name, species: p.species, color: p.color, hat: p.hat, home: p.home, level: p.level });
const ecoView = acc => {
  const e = eco(acc);
  petLife.tick(e.pet);
  return { points: e.points, owned: e.owned, pet: petLook(e.pet), care: petLife.view(e.pet), galaxy: e.galaxy, streak: e.daily.streak };
};
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const orbitSlots = g => 1 + g.orbits; // 2 to start, up to 6

const accounts = new Map(); // lower name -> account
const rooms = new Map();    // room name -> { name, topic, private, messages }
const sessions = new Map(); // token -> session
const loginFails = new Map();
const invites = new Map();  // code -> { by, made }
// Friends + persistent DMs (separate from IMs, which stay live-only)
const dms = new Map();      // 'a|b' (lower names, sorted) -> [{ id, from, text, style, ts, file? }]
const groups = new Map();   // Stage 5 group DMs: 'g:<id>' -> { id, name, members: [lower names], owner, created }; messages in dms under the same id
const GROUP_MAX = 10;
const dmFiles = new Map();  // file id -> { from, to, name, size, ts } (lower names); bytes in <data>/dmfiles/<id>
const DM_KEEP = 2000;                       // messages kept per pair of friends
const DM_FILE_MAX = 500 * 1024 * 1024;      // one file
const DM_FILE_QUOTA = 5 * 1024 * 1024 * 1024; // per sender; their oldest files go first
const FRIEND_MAX = 200;
// Admin: only this screen name (the host's). AEROCHAT_ADMIN overrides it for tests.
const ADMIN = (process.env.AEROCHAT_ADMIN || 'auroa').toLowerCase();
let removedRooms = []; // default rooms the admin deleted (so they don't come back on restart)

// ---------- invite codes ----------
const INVITE_DAYS = 7;
// Only the automated tests set this: open sign-up with 4-character passwords, like before invites.
const TEST_SIGNUP = process.env.AEROCHAT_TEST_SIGNUP === '1';
const INVITE_MAX_OPEN = 5; // unused codes one member can have at a time
const INVITE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I look-alikes
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^AERO/, '');
function newCode() {
  let c = '';
  for (const b of crypto.randomBytes(8)) c += INVITE_ABC[b % INVITE_ABC.length];
  return c;
}
const showCode = c => `AERO-${c.slice(0, 4)}-${c.slice(4)}`;
function pruneInvites() {
  for (const [c, v] of invites) if (now() - v.made > INVITE_DAYS * 86400000) { invites.delete(c); save('invites'); }
}

// ---------- allowed addresses (blocks DNS rebinding and other websites posting to the chat) ----------
let publicHost = (process.env.AEROCHAT_PUBLIC_HOST || '').toLowerCase(); // the Funnel name, found at start
function hostOk(host) {
  host = String(host || '').toLowerCase();
  if (!host) return false;
  const local = ['127.0.0.1', 'localhost', ...tailscaleIPs()].map(h => `${h}:${PORT}`);
  if (local.includes(host)) return true;
  if (publicHost) return host === publicHost;
  return /^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(host); // name not found yet: only Tailscale names
}
function originOk(req) {
  const o = req.headers.origin;
  if (!o) return true; // same-origin GETs and scripts send none; browsers always send it cross-site
  try { return hostOk(new URL(o).host); } catch { return false; }
}
function findPublicHost() {
  if (publicHost) return;
  const exe = process.platform === 'win32' ? 'C:\\Program Files\\Tailscale\\tailscale.exe' : 'tailscale';
  require('child_process').execFile(exe, ['status', '--json'], { timeout: 8000, windowsHide: true }, (err, out) => {
    if (err) return;
    try { const n = JSON.parse(out).Self.DNSName.replace(/\.$/, '').toLowerCase(); if (n) publicHost = n; } catch { /* keep the .ts.net rule */ }
  });
}

// ---------- persistence ----------
const file = n => path.join(DATA_DIR, n);
function load() {
  try { for (const a of JSON.parse(fs.readFileSync(file('accounts.json'), 'utf8'))) accounts.set(a.name.toLowerCase(), a); } catch { /* first run */ }
  try {
    for (const r of JSON.parse(fs.readFileSync(file('rooms.json'), 'utf8'))) {
      rooms.set(r.name, { name: r.name, topic: r.topic || '', private: !!r.private, perm: !!r.perm, messages: (r.messages || []).slice(-ROOM_KEEP).map(m => m.id ? m : { ...m, id: rand(6) }), pins: Array.isArray(r.pins) ? r.pins : [], pending: Array.isArray(r.pending) ? r.pending : [] });
    }
  } catch { /* first run */ }
  try { removedRooms = JSON.parse(fs.readFileSync(file('admin.json'), 'utf8')).removedRooms || []; } catch { /* first run */ }
  removedRooms = removedRooms.filter(n => n !== REQ_ROOM); // built in: always there
  { const rq = rooms.get(REQ_ROOM); if (rq && rq.topic === REQ_TOPIC_OLD) rq.topic = REQ_TOPIC; // old held-back requests become open posts in the room
    if (rq && rq.pending && rq.pending.length) { for (const m of rq.pending) { const { pending, ...x } = m; x.req = 'open'; rq.messages.push(x); } rq.messages.sort((a, b) => (a.ts || 0) - (b.ts || 0)); rq.pending = []; } }
  for (const n of DEFAULT_ROOMS) if (!rooms.has(n) && !removedRooms.includes(n)) rooms.set(n, { name: n, topic: n === REQ_ROOM ? REQ_TOPIC : '', private: false, messages: [] });
  try { for (const [c, v] of Object.entries(JSON.parse(fs.readFileSync(file('invites.json'), 'utf8')))) invites.set(c, v); } catch { /* first run */ }
  try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(file('dms.json'), 'utf8')))) dms.set(k, v.map(m => m.id ? m : { ...m, id: rand(8) })); } catch { /* first run */ }
  try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(file('dmfiles.json'), 'utf8')))) dmFiles.set(k, v); } catch { /* first run */ }
  try { for (const g of JSON.parse(fs.readFileSync(file('groups.json'), 'utf8'))) groups.set(g.id, g); } catch { /* first run */ }
}
const dirty = { accounts: false, rooms: false, invites: false, dms: false, dmfiles: false, admin: false, groups: false };
let saveTimer = null;
function save(kind) { dirty[kind] = true; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 1000); }
function flush(sync) {
  const jobs = [];
  if (dirty.accounts) jobs.push(['accounts.json', [...accounts.values()]]);
  if (dirty.rooms) jobs.push(['rooms.json', [...rooms.values()]]);
  if (dirty.invites) jobs.push(['invites.json', Object.fromEntries(invites)]);
  if (dirty.dms) jobs.push(['dms.json', Object.fromEntries(dms)]);
  if (dirty.dmfiles) jobs.push(['dmfiles.json', Object.fromEntries(dmFiles)]);
  if (dirty.admin) jobs.push(['admin.json', { removedRooms }]);
  if (dirty.groups) jobs.push(['groups.json', [...groups.values()]]);
  dirty.accounts = dirty.rooms = dirty.invites = dirty.dms = dirty.dmfiles = dirty.admin = dirty.groups = false;
  for (const [name, data] of jobs) {
    const f = file(name), json = JSON.stringify(data);
    if (sync) { fs.writeFileSync(f + '.tmp', json); fs.renameSync(f + '.tmp', f); }
    else fs.writeFile(f + '.tmp', json, err => { if (!err) fs.rename(f + '.tmp', f, () => {}); });
  }
}

// ---------- helpers ----------
const now = () => Date.now();
const rand = (n = 24) => crypto.randomBytes(n).toString('hex');
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const cleanML = (s, max) => String(s ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max);
const lower = s => String(s || '').toLowerCase();
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

function cleanStyle(st) {
  st = st && typeof st === 'object' ? st : {};
  return {
    b: !!st.b, i: !!st.i, u: !!st.u,
    size: SIZES.includes(st.size) ? st.size : 'm',
    font: FONTS.includes(st.font) ? st.font : FONTS[0],
    color: HEX.test(st.color) ? st.color : '#0b3354',
    bg: HEX.test(st.bg) ? st.bg : '',
  };
}
function warnLevel(acc) {
  return Math.max(0, (acc.warn || 0) - Math.floor((now() - (acc.warnTs || 0)) / 120000)); // drops 1% every 2 min
}
function iconDesc(acc) {
  const i = acc.icon || {};
  if (i.type === 'image') return { type: 'image', v: i.v };
  if (i.type === 'avatar') return { type: 'avatar', a: i.a, emoji: i.emoji || '🙂', bg: i.bg || '#5cc6f5' };
  return { type: 'emoji', emoji: i.emoji || '🙂', bg: i.bg || '#5cc6f5' };
}
const blocks = (acc, otherLower) => Array.isArray(acc.settings?.blocked) && acc.settings.blocked.map(lower).includes(otherLower);

// ---------- friends + DMs ----------
const pairKey = (a, b) => [a, b].sort().join('|');
const isFriend = (acc, k) => (acc.friends || []).includes(k);
const nameOf = k => (accounts.get(k) || {}).name || k;
function friendsView(acc) {
  const live = k => accounts.has(k);
  return {
    friends: (acc.friends || []).filter(live).map(nameOf),
    incoming: (acc.freqIn || []).filter(live).map(nameOf),
    outgoing: (acc.freqOut || []).filter(live).map(nameOf),
    unread: Object.fromEntries(Object.entries(acc.dmUnread || {}).filter(([k, n]) => n > 0 && live(k)).map(([k, n]) => [nameOf(k), n])),
    groups: [...groups.values()].filter(g => g.members.includes(lower(acc.name))).map(g => groupView(g, acc)),
  };
}
const groupView = (g, acc) => ({ id: g.id, name: g.name || '', members: g.members.map(nameOf), owner: nameOf(g.owner), unread: (acc && acc.dmUnread && acc.dmUnread[g.id]) || 0 });
function pushFriends(key, note) {
  const s = sessionOf(key), a = accounts.get(key);
  if (s && a) send(s, 'friends', { ...friendsView(a), note: note || null });
}
function dmPush(fromAcc, toKey, m) {
  const fk = lower(fromAcc.name);
  convPush({ key: pairKey(fk, toKey), members: [fk, toKey] }, fromAcc, m);
}
// Stage 5: a DM conversation is two friends ('a|b') or a group ('g:<id>', 3-10 people). Both keep messages in `dms`.
const isGroupId = t => /^g:[0-9a-f]{12}$/.test(String(t || ''));
function convOf(s, target) {
  if (isGroupId(target)) {
    const g = groups.get(target);
    if (!g) return null;
    const member = g.members.includes(s.key);
    return { key: g.id, group: g, members: g.members, member, canRead: member };
  }
  const tk = lower(clean(target, 20)), tacc = accounts.get(tk);
  if (!tacc) return null;
  const key = pairKey(s.key, tk), member = isFriend(s.acc, tk);
  return { key, tk, tacc, members: [s.key, tk], member, blocked: blocks(tacc, s.key), canRead: member || !!(dms.get(key) || []).length };
}
// what each member calls the conversation: the group id, or the other friend's name
const convWith = (c, k) => c.group ? c.key : nameOf(c.members.find(x => x !== k) || k);
function convTell(c, ev, d) { for (const k of c.members) { const x = sessionOf(k); if (x) send(x, ev, { with: convWith(c, k), ...d }); } }
function convPush(c, fromAcc, m) {
  const fk = lower(fromAcc.name), arr = dms.get(c.key) || [];
  arr.push(m);
  if (arr.length > DM_KEEP) arr.splice(0, arr.length - DM_KEEP);
  dms.set(c.key, arr);
  save('dms');
  if (!m.sys) for (const k of c.members) {
    const a = accounts.get(k);
    if (!a || k === fk) continue;
    const u = c.group ? c.key : fk;
    a.dmUnread = a.dmUnread || {};
    a.dmUnread[u] = (a.dmUnread[u] || 0) + 1;
  }
  save('accounts');
  convTell(c, 'dm', m);
}
// a short quote of a message, stored on replies (so the quote still shows if the original is gone)
const quoteOf = m => ({ id: m.id, from: m.from, text: m.file ? '📎 ' + m.file.name : String(m.text || '').slice(0, 100) });
// Stage 2: @mentions. Longest names first, so "@Bob Smith" doesn't also count as "@Bob".
function findMentions(text) {
  let low = lower(String(text || ''));
  const out = { names: [], room: false };
  if (low.indexOf('@') < 0) return out;
  out.room = /(^|[^a-z0-9_])@(room|everyone|here)(?![a-z0-9_])/.test(low);
  const accs = [...accounts.values()].sort((a, b) => b.name.length - a.name.length);
  for (const a of accs) {
    const n = '@' + lower(a.name);
    for (let i = low.indexOf(n); i >= 0; i = low.indexOf(n, i + 1)) {
      const before = low[i - 1], after = low[i + n.length];
      if ((!before || !/[a-z0-9_]/.test(before)) && (!after || !/[a-z0-9_]/.test(after))) {
        out.names.push(a.name);
        low = low.slice(0, i) + ' '.repeat(n.length) + low.slice(i + n.length);
        break;
      }
    }
    if (out.names.length >= 20) break;
  }
  return out;
}
const canPingRoom = (s, r) => s.key === ADMIN || (r && r.owner === s.key);
// Stage 7 roles: the admin (only ADMIN) and mods (acc.role = 'mod', set by the admin)
const roleOf = key => key === ADMIN ? 'admin' : (accounts.get(key) || {}).role === 'mod' ? 'mod' : undefined;
const isStaff = s => !!roleOf(s.key);
const rolesView = () => { const o = { [ADMIN]: 'admin' }; for (const [k, a] of accounts) if (a.role === 'mod') o[k] = 'mod'; return o; };
const kickedFrom = (s, r) => !!(r && r.kicked && r.kicked[s.key] > now());
const canPin = (s, r) => canPingRoom(s, r) || isStaff(s);
// Requests room: what each person sees of the waiting posts (admin: all; others: their own)
const pendingFor = (s, r) => r && r.name === REQ_ROOM ? (r.pending || []).filter(m => s.key === ADMIN || lower(m.from) === s.key) : [];
function tellPending(r, m, ev, extra) { // the author + the admin, wherever they are
  for (const x of online()) if (x.key === ADMIN || x.key === lower(m.from)) send(x, ev, { room: r.name, ...m, ...extra });
} // Stage 3: room owner or admin; Stage 7: mods too
const pinOf = (m, by) => ({ id: m.id, from: m.from, text: m.poll ? '📊 ' + m.poll.q : m.text, ts: m.ts, by, at: now() });
function sendPins(r) { for (const x of online()) if (x.room === r.name) send(x, 'pins', { room: r.name, list: r.pins || [] }); }
function dropMentions(room) {
  let changed = false;
  for (const a of accounts.values()) if (a.mentions && a.mentions[room]) { delete a.mentions[room]; changed = true; }
  if (changed) save('accounts');
}
// Pings everyone mentioned (or the whole room for @room). People reading the room get the 'msg' event (the page highlights it);
// people elsewhere get a 'mention' event and a count on that room in their room list, kept until they open the room.
function notifyMentions(room, msg) {
  const keys = new Set((msg.mentions || []).map(lower));
  if (msg.atRoom) for (const x of online()) if (x.room === room) keys.add(x.key);
  keys.delete(lower(msg.from));
  let changed = false;
  for (const k of keys) {
    const a = accounts.get(k);
    if (!a) continue;
    const ss = online().filter(x => x.key === k);
    if (ss.some(x => x.room === room)) continue;
    a.mentions = a.mentions || {};
    a.mentions[room] = Math.min(99, (a.mentions[room] || 0) + 1);
    changed = true;
    for (const x of ss) { send(x, 'mention', { room, from: msg.from, text: msg.text, id: msg.id, ts: msg.ts }); send(x, 'rooms', { list: roomsFor(x) }); }
  }
  if (changed) save('accounts');
}
const replyTo = (list, id) => { const m = id && list.find(x => x.id === String(id)); return m && !m.sys ? quoteOf(m) : undefined; };
const REACT_RE = /^(:[a-z0-9_-]{1,24}:|[^\s\w<>&"'`]{1,16})$/u;
const dmFileDir = () => path.join(DATA_DIR, 'dmfiles');
function dropDmFile(id) {
  dmFiles.delete(id);
  save('dmfiles');
  fs.unlink(path.join(dmFileDir(), id), () => {});
}
const safeFileName = n => clean(n, 120).replace(/[\\/:*?"<>|]/g, '_') || 'file';

// POST /dmfile?s=<session>&to=<friend>&name=<file name>, body = the raw file
function dmUpload(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || '');
  if (!s || !s.res) return fail(res, 401, 'You are signed off.');
  const c = convOf(s, url.searchParams.get('to'));
  if (!c || !c.member) return fail(res, 403, c && c.group ? 'You’re not in that group.' : 'You can only send files to friends.');
  if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
  const size = Number(req.headers['content-length']);
  if (!Number.isInteger(size) || size <= 0) return fail(res, 411, 'Empty file.');
  if (size > DM_FILE_MAX) return fail(res, 413, 'Files can be up to 500 MB.');
  if ((s.uploads || 0) >= 3) return fail(res, 429, 'Wait for your other files to finish sending.');
  s.uploads = (s.uploads || 0) + 1;
  fs.mkdirSync(dmFileDir(), { recursive: true });
  const id = rand(12), part = path.join(dmFileDir(), id + '.part');
  const out = fs.createWriteStream(part);
  let got = 0, done = false;
  const finish = err => {
    if (done) return; done = true;
    s.uploads--;
    if (err) { out.destroy(); fs.unlink(part, () => {}); if (!res.headersSent) fail(res, 400, err); return; }
    fs.rename(part, path.join(dmFileDir(), id), e => {
      if (e) return fail(res, 500, 'Could not save the file.');
      const meta = { from: s.key, to: c.group ? c.key : c.tk, name: safeFileName(url.searchParams.get('name')), size: got, ts: now() };
      dmFiles.set(id, meta);
      // keep each sender under the quota: their oldest files are removed first
      const mine = [...dmFiles.entries()].filter(([, f]) => f.from === s.key).sort((a, b) => a[1].ts - b[1].ts);
      let total = mine.reduce((n, [, f]) => n + f.size, 0);
      for (const [fid, f] of mine) { if (total <= DM_FILE_QUOTA || fid === id) break; total -= f.size; dropDmFile(fid); }
      save('dmfiles');
      convPush(c, s.acc, { id: rand(8), from: s.acc.name, text: '', ts: now(), file: { id, name: meta.name, size: got } });
      json(res, 200, { id });
    });
  };
  req.on('data', d => { got += d.length; if (got > size || got > DM_FILE_MAX) { finish('The file was bigger than it said.'); req.destroy(); } });
  req.on('aborted', () => finish('The upload was cancelled.'));
  req.on('error', () => finish('The upload failed.'));
  out.on('error', () => finish('Could not save the file.'));
  req.pipe(out);
  out.on('finish', () => { if (got === size) finish(); else finish('The upload stopped early.'); });
}
// GET /dmfile/<id>?s=<session>[&check=1]: only the sender and receiver can download
function dmDownload(req, res, url, id) {
  const s = sessions.get(url.searchParams.get('s') || '');
  const f = /^[0-9a-f]{24}$/.test(id) && dmFiles.get(id);
  const allowed = s && f && (f.from === s.key || f.to === s.key || (isGroupId(f.to) && groups.has(f.to) && groups.get(f.to).members.includes(s.key)));
  const fp = allowed && path.join(dmFileDir(), id);
  fs.stat(fp || '', (err, st) => {
    const there = allowed && !err && st.isFile();
    if (url.searchParams.get('check')) return json(res, there ? 200 : 404, there ? { ok: true } : { error: 'That file is no longer on the server.' });
    if (!there) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('That file is no longer on the server.'); }
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream', 'Content-Length': st.size, 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'private, no-store',
    });
    fs.createReadStream(fp).pipe(res);
  });
}

const online = () => [...sessions.values()].filter(s => s.res);
const sessionOf = key => online().find(s => s.key === key);
const visible = s => s.status !== 'invisible';

function personInfo(s) {
  const r = rooms.get(s.room);
  return {
    name: s.acc.name, status: s.status, away: s.away, mood: s.mood, idleSince: s.idleSince,
    warn: warnLevel(s.acc), room: r && !r.private ? r.name : null, icon: iconDesc(s.acc),
  };
}
const everyoneFor = viewer => online().filter(s => visible(s) || s === viewer).map(personInfo);
const peopleIn = (room, viewer) => online().filter(s => s.room === room && (visible(s) || s === viewer)).map(personInfo);
const countIn = room => online().filter(s => s.room === room).length;
function roomsFor(viewer) {
  return [...rooms.values()].filter(r => !r.private || viewer.room === r.name).map(r => ({
    name: r.name, topic: r.topic, private: r.private,
    mine: r.owner === viewer.key || undefined, mentions: (viewer.acc.mentions && viewer.acc.mentions[r.name]) || undefined,
    count: online().filter(s => s.room === r.name && visible(s)).length, cap: ROOM_CAP, voice: voiceIn(r.name).length || undefined,
    pending: r.name === REQ_ROOM && viewer.key === ADMIN ? (r.messages.filter(m => m.req === 'open').length || undefined) : undefined,
  }));
}

const CALL_KINDS = ['ring', 'accept', 'decline', 'busy', 'hangup', 'offer', 'answer', 'ice', 'screen'];
// STUN + short-lived TURN logins (coturn "use-auth-secret": user = expiry:name, password = HMAC-SHA1)
function iceServers(s) {
  const list = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (TURN_SECRET && TURN_HOST) {
    const username = `${Math.floor(now() / 1000) + 86400}:${s.key}`;
    const credential = crypto.createHmac('sha1', TURN_SECRET).update(username).digest('base64');
    list.push({ urls: [`turn:${TURN_HOST}:3478?transport=udp`, `turn:${TURN_HOST}:3478?transport=tcp`], username, credential });
  }
  return list;
}
// ---------- voice rooms: who is in which room's voice; sound + screens go peer to peer ----------
const voiceIn = room => [...sessions.values()].filter(x => x.voice === room);
const voiceView = room => voiceIn(room).map(x => ({ name: x.acc.name, muted: !!x.vmuted, screen: !!x.vscreen }));
function voiceTell(room) {
  const list = voiceView(room);
  for (const x of online()) if (x.voice === room || x.room === room) send(x, 'voice', { room, list });
}
function leaveVoice(s, quiet) {
  clearTimeout(s.voiceDropT); s.voiceDropT = null;
  const room = s.voice;
  if (!room) return;
  s.voice = null; s.vmuted = false; s.vscreen = false;
  send(s, 'voice', { room, list: voiceView(room), left: true });
  voiceTell(room);
  const r = rooms.get(room);
  if (r && !DEFAULT_ROOMS.includes(room) && !r.perm && countIn(room) === 0 && !voiceIn(room).length) { rooms.delete(room); save('rooms'); dropMentions(room); }
  if (!quiet) refresh();
}
function send(s, event, data) { if (s.res) s.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function refresh() {
  for (const s of online()) {
    send(s, 'buddies', { list: everyoneFor(s) });
    send(s, 'rooms', { list: roomsFor(s) });
    if (s.room) send(s, 'people', { room: s.room, list: peopleIn(s.room, s) });
  }
}
function pushMsg(roomName, msg) {
  const r = rooms.get(roomName);
  if (!r) return;
  if (!msg.id) msg.id = rand(6);
  r.messages.push(msg);
  if (r.messages.length > ROOM_KEEP) r.messages.splice(0, r.messages.length - ROOM_KEEP);
  save('rooms');
  for (const s of online()) if (s.room === roomName) send(s, 'msg', { room: roomName, ...msg });
}
const LEAVE_GRACE = Number(process.env.AEROCHAT_LEAVE_GRACE_MS) || 3 * 60 * 1000;
const leaveWait = new Map(); // 'room|key' -> timer for a delayed 'left' notice
function leaveRoom(s) {
  const old = s.room;
  if (!old) return;
  s.room = null;
  if (visible(s) && old !== REQ_ROOM) { // the 'left' notice waits LEAVE_GRACE: a quick reconnect shows neither left nor entered
    const k = old + '|' + s.key, name = s.acc.name;
    clearTimeout(leaveWait.get(k));
    leaveWait.set(k, setTimeout(() => {
      leaveWait.delete(k);
      if (rooms.has(old) && !online().some(x => x.key === s.key && x.room === old)) pushMsg(old, { sys: 'leave', from: name, ts: now() });
    }, LEAVE_GRACE).unref());
  }
  const or = rooms.get(old);
  if (!DEFAULT_ROOMS.includes(old) && or && !or.perm && countIn(old) === 0 && !voiceIn(old).length) { rooms.delete(old); save('rooms'); dropMentions(old); } // empty member rooms vanish
}
function enterRoom(s, name) {
  if (s.room === name) return;
  leaveRoom(s);
  s.room = name;
  const r = rooms.get(name);
  if (s.acc.mentions && s.acc.mentions[name]) { delete s.acc.mentions[name]; save('accounts'); }
  send(s, 'room', { room: name, topic: r.topic, private: r.private, history: r.messages.slice(-MAX_HISTORY), pins: r.pins || [], canPin: !!canPin(s, r), voice: voiceView(name), pending: pendingFor(s, r) });
  const lk = name + '|' + s.key;
  if (leaveWait.has(lk)) { clearTimeout(leaveWait.get(lk)); leaveWait.delete(lk); } // back within the grace: no left/entered lines
  else if (visible(s) && name !== REQ_ROOM && !online().some(x => x !== s && x.key === s.key && x.room === name)) pushMsg(name, { sys: 'join', from: s.acc.name, ts: now() });
  refresh();
}
function pickLobby(s) {
  for (let i = 1; ; i++) {
    const name = i === 1 ? 'Lobby' : `Lobby ${i}`;
    if (!rooms.has(name)) rooms.set(name, { name, topic: '', private: false, messages: [] });
    if (countIn(name) < ROOM_CAP && !(s && kickedFrom(s, rooms.get(name)))) return name;
  }
}

// ---------- Stage 4: link previews. The server fetches public http(s) pages only, never private/internal addresses ----------
const PRIVATE = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) PRIVATE.addSubnet(a, p, 'ipv4');
for (const [a, p] of [['::', 127], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) PRIVATE.addSubnet(a, p, 'ipv6');
function privateIp(ip) {
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (m) ip = m[1];
  else if (/^::ffff:/i.test(ip)) return true; // other IPv4-in-IPv6 forms: refuse
  const fam = net.isIP(ip);
  return !fam || PRIVATE.check(ip, fam === 4 ? 'ipv4' : 'ipv6');
}
const TEST_LOCAL = process.env.AEROCHAT_TEST_PREVIEW_LOCAL === '1'; // tests only: lets 127.0.0.1 through
const blockedIp = ip => privateIp(ip) && !(TEST_LOCAL && ip === '127.0.0.1');
// GET a public URL: max bytes (cut = keep the start instead of failing), 3 redirects, 6 s in all. Every hop's address is checked.
function safeGet(u, max, cut, hops = 0) {
  return new Promise((resolve, reject) => {
    let url;
    try { url = new URL(u); } catch { return reject(new Error('bad link')); }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return reject(new Error('bad link'));
    const lit = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(lit) && blockedIp(lit)) return reject(new Error('private address'));
    const lookup = (host, opts, cb) => dns.lookup(host, { all: true }, (err, list) => {
      if (err) return cb(err);
      if (!list.length || list.some(a => blockedIp(a.address))) return cb(new Error('private address'));
      if (opts && opts.all) return cb(null, list);
      cb(null, list[0].address, list[0].family);
    });
    const timer = setTimeout(() => rq.destroy(new Error('timeout')), 6000);
    const done = (fn, v) => { clearTimeout(timer); fn(v); };
    const rq = (url.protocol === 'https:' ? https : http).get(url, { lookup, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AeroChat link preview)', Accept: 'text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.5', 'Accept-Language': 'en' } }, rs => {
      if (rs.statusCode >= 300 && rs.statusCode < 400 && rs.headers.location) {
        rs.resume();
        if (hops >= 3) return done(reject, new Error('too many redirects'));
        clearTimeout(timer);
        return safeGet(new URL(rs.headers.location, url).href, max, cut, hops + 1).then(resolve, reject);
      }
      if (rs.statusCode !== 200) { rs.resume(); return done(reject, new Error('status ' + rs.statusCode)); }
      const chunks = [];
      let n = 0;
      const end = () => done(resolve, { type: String(rs.headers['content-type'] || ''), body: Buffer.concat(chunks), url: url.href });
      rs.on('data', d => {
        n += d.length;
        if (n <= max) return chunks.push(d);
        rs.destroy();
        if (cut) end(); else done(reject, new Error('too big'));
      });
      rs.on('end', end);
      rs.on('error', e => done(reject, e));
    });
    rq.on('error', e => done(reject, e));
  });
}
const unent = t => String(t || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|#39|nbsp);/gi, (m, e) => {
  const l = e.toLowerCase();
  if (l[0] === '#') { const n = l[1] === 'x' ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[l];
});
const imgProxy = u => '/preview-img?u=' + encodeURIComponent(u);
const ytId = u => (/^https?:\/\/(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i.exec(u) || [])[1];
function pageMeta(html, base) {
  const head = html.slice(0, 400000);
  const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag); return m ? (m[1] ?? m[2]) : null; };
  const meta = {};
  for (const t of head.match(/<meta\b[^>]*>/gi) || []) {
    const k = lower(attr(t, 'property') || attr(t, 'name') || ''), v = attr(t, 'content');
    if (k && v != null && !(k in meta)) meta[k] = v;
  }
  const title = meta['og:title'] || meta['twitter:title'] || (/<title[^>]*>([^<]{1,300})/i.exec(head) || [])[1] || '';
  let image = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || '';
  try { image = image ? new URL(unent(image), base).href : ''; } catch { image = ''; }
  return {
    url: base, title: clean(unent(title), 150), desc: clean(unent(meta['og:description'] || meta['description'] || ''), 220),
    site: clean(unent(meta['og:site_name'] || ''), 60) || new URL(base).hostname.replace(/^www\./, ''),
    image: /^https?:/.test(image) ? imgProxy(image) : null,
  };
}
const previewCache = new Map(); // url -> { at, p }
async function linkPreview(u) {
  const hit = previewCache.get(u);
  if (hit && now() - hit.at < 6 * 3600000) return hit.p;
  let p = null;
  const yt = ytId(u);
  if (yt) {
    p = { url: u, yt, site: 'YouTube', title: 'YouTube video', desc: '', image: imgProxy(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`) };
    try {
      const r = await safeGet(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + yt)}`, 65536);
      const j = JSON.parse(r.body.toString('utf8'));
      if (j.title) p.title = clean(j.title, 150);
      if (j.author_name) p.desc = clean(j.author_name, 100);
    } catch { /* the thumbnail alone is fine */ }
  } else {
    try {
      const r = await safeGet(u, 512 * 1024, true);
      if (/text\/html|application\/xhtml/i.test(r.type)) p = pageMeta(r.body.toString('utf8'), r.url);
      else if (/^image\/(png|jpe?g|gif|webp|avif)/i.test(r.type)) p = { url: u, title: '', desc: '', site: new URL(r.url).hostname.replace(/^www\./, ''), image: imgProxy(r.url), pic: true };
    } catch { /* no preview */ }
    if (p && !p.title && !p.image) p = null;
  }
  previewCache.set(u, { at: now(), p });
  if (previewCache.size > 500) previewCache.delete(previewCache.keys().next().value);
  return p;
}
// GET /preview-img?u=<picture url>&s=<session>: preview pictures come through the server (the page only loads its own images)
function previewImg(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || '');
  if (!s) { res.writeHead(403); return res.end(); }
  safeGet(String(url.searchParams.get('u') || ''), 4 * 1024 * 1024).then(r => {
    const type = r.type.split(';')[0].trim().toLowerCase();
    if (!/^image\/(png|jpeg|jpg|gif|webp|avif)$/.test(type)) throw new Error('not a picture');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': r.body.length, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" });
    res.end(r.body);
  }).catch(() => { res.writeHead(404); res.end(); });
}

// ---------- http ----------
function readBody(req, cb, limit = 4096) {
  let body = '';
  req.on('data', d => { body += d; if (body.length > limit) req.destroy(); });
  req.on('end', () => { try { cb(JSON.parse(body)); } catch { cb(null); } });
}
const json = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };
const fail = (res, code, error) => json(res, code, { error });

const INDEX = path.join(__dirname, 'public', 'index.html');

function login(req, res) {
  readBody(req, body => {
    if (!body) return fail(res, 400, 'Bad request.');
    const name = clean(body.name, 20);
    if (!NAME_RE.test(name)) return fail(res, 400, 'Screen names are 2–20 letters, numbers, spaces, dots or dashes, starting with a letter.');
    const key = lower(name);
    const lock = loginFails.get(key);
    if (lock && lock.until > now()) return fail(res, 429, 'Too many tries. Wait a minute and try again.');
    let acc = accounts.get(key);

    if (body.create) {
      if (acc) return fail(res, 409, 'That screen name is already taken. Try another!');
      const pw = String(body.password || '');
      if (pw.length < (TEST_SIGNUP ? 4 : 8) || pw.length > 64) return fail(res, 400, `Passwords need ${TEST_SIGNUP ? 4 : 8}–64 characters.`);
      // The very first screen name (the host's) needs no code; everyone after needs an invite.
      let invite = null;
      if (accounts.size > 0 && !TEST_SIGNUP) {
        pruneInvites();
        const code = normCode(body.invite);
        invite = code && invites.get(code);
        if (!invite) return fail(res, 403, code ? 'That invite code isn’t valid (each code works once, for 7 days). Ask a member for a new one.' : 'You need an invite code from a member to get a screen name.');
        invites.delete(code);
        save('invites');
      }
      const salt = rand(16);
      acc = {
        name, salt, hash: hashPw(pw, salt), created: now(), lastSeen: now(),
        profile: '', icon: { type: 'emoji', emoji: pick(STARTER_ICONS), bg: pick(STARTER_BGS) },
        settings: {}, offline: [], remember: [], warn: 0, warnTs: 0,
        invitedBy: invite ? invite.by : '',
      };
      accounts.set(key, acc);
      save('accounts');
    } else {
      if (!acc) return fail(res, 404, 'No member has that screen name. Click "Get a Screen Name" to make it yours.');
      let ok = false;
      if (body.rememberToken) ok = (acc.remember || []).includes(sha(body.rememberToken));
      else {
        const a = Buffer.from(hashPw(body.password || '', acc.salt), 'hex'), b = Buffer.from(acc.hash, 'hex');
        ok = a.length === b.length && crypto.timingSafeEqual(a, b);
      }
      if (!ok) {
        const f = loginFails.get(key) || { n: 0, until: 0 };
        f.n++; if (f.n >= 5) { f.until = now() + 60000; f.n = 0; }
        loginFails.set(key, f);
        return fail(res, 401, body.rememberToken ? 'Your saved sign-on expired. Please type your password.' : 'Incorrect password.');
      }
      loginFails.delete(key);
      if (acc.banned) return fail(res, 403, `This screen name is banned${acc.banned.reason ? ': ' + acc.banned.reason : '.'}`);
    }

    const token = rand();
    sessions.set(token, {
      token, key, acc, res: null, room: null, status: 'available', away: '', mood: '', idleSince: null,
      signOnAt: 0, msgTimes: [], imFrom: new Map(), autoSent: new Map(), made: now(),
    });
    let remember = null;
    if (body.remember) {
      remember = rand();
      acc.remember = [...(acc.remember || []).slice(-9), sha(remember)];
      save('accounts');
    } else if (body.rememberToken) remember = body.rememberToken;
    json(res, 200, { session: token, name: acc.name, remember, created: !!body.create });
  });
}

function events(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || '');
  if (!s) { res.writeHead(401); return res.end('signed off'); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });

  if (s.res) { const old = s.res; s.res = null; old.end(); } // same session reconnecting
  clearTimeout(s.voiceDropT); s.voiceDropT = null;
  for (const other of online()) {                           // same screen name elsewhere: bump it off
    if (other !== s && other.key === s.key) {
      send(other, 'kicked', { reason: 'You signed on from another location.' });
      const old = other.res;
      other.kicked = true;
      other.res = null;
      old.end();
      leaveVoice(other, true);
      leaveRoom(other);
      sessions.delete(other.token);
    }
  }
  s.res = res;
  if (!s.signOnAt) s.signOnAt = now();
  const acc = s.acc;
  send(s, 'hello', {
    now: now(),
    ice: iceServers(s), voice: s.voice || null,
    roles: rolesView(),
    me: { name: acc.name, admin: s.key === ADMIN, role: roleOf(s.key), created: acc.created, profile: acc.profile, icon: iconDesc(acc), settings: acc.settings || {}, warn: warnLevel(acc), eco: ecoView(acc) },
    shop: SHOP,
    offline: acc.offline || [],
    friends: friendsView(acc),
  });
  if ((acc.offline || []).length) { acc.offline = []; save('accounts'); }
  const target = s.room && rooms.has(s.room) && countIn(s.room) < ROOM_CAP && !kickedFrom(s, rooms.get(s.room)) ? s.room : pickLobby(s);
  s.room = null;
  enterRoom(s, target);

  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  res.on('close', () => {
    clearInterval(ping);
    if (s.res !== res) return; // replaced by a newer connection
    s.res = null;
    if (s.kicked) return;
    if (s.voice) s.voiceDropT = setTimeout(() => { if (!s.res) leaveVoice(s); }, 15000); // a short drop keeps the voice seat
    const room = s.room;
    leaveRoom(s);
    s.room = room; // rejoin the same room on reconnect
    acc.lastSeen = now();
    save('accounts');
    refresh();
  });
}

function api(req, res) {
  readBody(req, body => {
    const s = body && sessions.get(body.s);
    if (!s || (!s.res && body.type !== 'signoff')) return fail(res, 401, 'You are signed off.');
    const acc = s.acc;
    const ok = () => { res.writeHead(204); res.end(); };

    const rateOk = () => {
      const lvl = warnLevel(acc);
      if (lvl >= 100) return 'Your warning level is 100%. Cool down for a bit.';
      const limit = Math.max(2, Math.round(8 * (1 - lvl / 125)));
      s.msgTimes = s.msgTimes.filter(t => now() - t < 5000);
      if (s.msgTimes.length >= limit) return 'Slow down a little!';
      s.msgTimes.push(now());
      return null;
    };

    switch (body.type) {
      case 'newinvite': { // a one-use code for a friend to make a screen name
        pruneInvites();
        const mine = [...invites.entries()].filter(([, v]) => v.by === s.key);
        if (mine.length >= INVITE_MAX_OPEN) return fail(res, 429, `You already have ${INVITE_MAX_OPEN} unused invite codes. Wait until one is used or expires (7 days).`);
        let code; do code = newCode(); while (invites.has(code));
        invites.set(code, { by: s.key, made: now() });
        save('invites');
        return json(res, 200, { code: showCode(code), days: INVITE_DAYS, open: mine.length + 1 });
      }
      case 'say': {
        const text = cleanML(body.text, 2000).trim().split('\n').slice(0, 40).join('\n');
        if (!text || !s.room) return ok();
        const err = rateOk(); if (err) return fail(res, 429, err);
        if (false) { // (old: requests were held back until approved; now they post at once with req:'open')
          const r = rooms.get(REQ_ROOM);
          const m = { id: rand(6), from: acc.name, text, style: cleanStyle(body.style), ts: now(), pending: true };
          r.pending.push(m);
          if (r.pending.length > 200) r.pending.splice(0, r.pending.length - 200);
          save('rooms');
          for (const x of online()) if (x.key === lower(m.from) && x.room === REQ_ROOM) send(x, 'msg', { room: REQ_ROOM, ...m });
          for (const x of online()) if (x.key === ADMIN) {
            if (x.room === REQ_ROOM) send(x, 'msg', { room: REQ_ROOM, ...m });
            else send(x, 'toast', { text: `📝 New request from ${acc.name} in ${REQ_ROOM}.` });
            send(x, 'rooms', { list: roomsFor(x) });
          }
          return json(res, 200, { pending: true });
        }
        const roll = /^\/\/roll\b(.*)$/i.exec(text);
        if (roll) {
          const dice = Math.min(15, Math.max(1, Number((/-dice\s*(\d+)/i.exec(roll[1]) || [])[1]) || 2));
          const sides = Math.min(999, Math.max(2, Number((/-sides\s*(\d+)/i.exec(roll[1]) || [])[1]) || 6));
          const results = Array.from({ length: dice }, () => 1 + crypto.randomInt(sides));
          pushMsg(s.room, { sys: 'roll', from: acc.name, text: `rolled ${dice} ${sides}-sided ${dice === 1 ? 'die' : 'dice'}: ${results.join(' ')}`, ts: now() });
          return ok();
        }
        const me = /^\/me\s+/i.test(text);
        const men = findMentions(text), r = rooms.get(s.room);
        const msg = { from: acc.name, text: me ? text.replace(/^\/me\s+/i, '') : text, style: cleanStyle(body.style), me: me || undefined, reply: replyTo(r.messages, body.reply), ts: now() };
        if (men.names.length) msg.mentions = men.names;
        if (men.room && canPingRoom(s, r)) msg.atRoom = true;
        const isReq = s.room === REQ_ROOM && s.key !== ADMIN && !me;
        if (isReq) {
          if (r.messages.filter(m => m.req === 'open' && lower(m.from) === s.key).length >= 5) return fail(res, 429, 'You have 5 requests waiting. Wait for the admin to look at them.');
          msg.req = 'open';
        }
        pushMsg(s.room, msg);
        if (isReq) for (const x of online()) if (x.key === ADMIN) {
          if (x.room !== REQ_ROOM) send(x, 'toast', { text: `📝 New request from ${acc.name} in ${REQ_ROOM}.` });
          send(x, 'rooms', { list: roomsFor(x) });
        }
        if (msg.mentions || msg.atRoom) notifyMentions(r.name, msg);
        return ok();
      }
      case 'room': {
        const name = clean(body.room, 24).replace(/[^\w .\-'!?&#]/g, '').trim();
        if (!name) return fail(res, 400, 'Pick a room name.');
        let r = rooms.get(name) || [...rooms.values()].find(x => lower(x.name) === lower(name));
        if (!r) {
          if (rooms.size >= MAX_ROOMS) return fail(res, 400, 'There are too many rooms right now.');
          r = { name, topic: '', private: !!body.private, messages: [], owner: s.key };
          rooms.set(name, r);
          save('rooms');
        } else if (r.name !== s.room && kickedFrom(s, r)) {
          return fail(res, 403, `You were removed from "${r.name}". Try again in a minute.`);
        } else if (r.name !== s.room && countIn(r.name) >= ROOM_CAP) {
          return fail(res, 409, `"${r.name}" is full (${ROOM_CAP} people). Try another room!`);
        }
        enterRoom(s, r.name);
        return ok();
      }
      case 'topic': {
        const r = rooms.get(s.room);
        if (!r) return ok();
        r.topic = clean(body.text, 80);
        pushMsg(r.name, { sys: 'topic', from: acc.name, text: r.topic, ts: now() });
        refresh();
        return ok();
      }
      case 'typing': {
        if (!visible(s)) return ok();
        for (const x of online()) if (x.room === s.room && x !== s) send(x, 'typing', { room: s.room, name: acc.name });
        return ok();
      }
      case 'im': {
        const key = lower(body.to);
        const tacc = accounts.get(key);
        const text = clean(body.text, 1000);
        if (!tacc) return fail(res, 404, `There's no member named ${clean(body.to, 20)}.`);
        if (!text) return ok();
        if (blocks(tacc, s.key)) return fail(res, 404, `${tacc.name} is not available right now.`);
        const err = rateOk(); if (err) return fail(res, 429, err);
        const m = { id: rand(6), from: acc.name, to: tacc.name, text, style: cleanStyle(body.style), ts: now() };
        const t = sessionOf(key);
        if (!t) {
          tacc.offline = [...(tacc.offline || []), m].slice(-50);
          save('accounts');
          return json(res, 202, { offline: true });
        }
        send(t, 'im', m);
        if (t !== s) send(s, 'im', m);
        t.imFrom.set(s.key, now());
        if (t.status === 'away' && t.away && now() - (t.autoSent.get(s.key) || 0) > 5 * 60000) {
          t.autoSent.set(s.key, now());
          const auto = { from: tacc.name, to: acc.name, text: t.away, ts: now(), auto: true };
          send(s, 'im', auto);
          send(t, 'im', auto);
        }
        return ok();
      }
      case 'call': { // voice call steps, relayed between two signed-on people; the audio itself is peer-to-peer
        const kind = String(body.kind || '');
        if (!CALL_KINDS.includes(kind)) return fail(res, 400, 'Unknown call step.');
        const t = sessionOf(lower(body.to));
        const id = String(body.id || '').slice(0, 40);
        if (!id) return fail(res, 400, 'Missing call id.');
        if (!t || t === s || (kind === 'ring' && !visible(t))) return fail(res, 404, `${clean(body.to, 20)} is offline, so you can't call them right now.`);
        if (blocks(t.acc, s.key) || blocks(acc, t.key)) return fail(res, 404, `${t.acc.name} is not available right now.`);
        if (kind === 'ring') {
          s.callRings = (s.callRings || []).filter(x => now() - x < 60000);
          if (s.callRings.length >= 6) return fail(res, 429, 'Too many calls. Wait a minute.');
          s.callRings.push(now());
        }
        let data;
        if (kind === 'offer' || kind === 'answer' || kind === 'ice' || kind === 'screen') {
          data = body.data;
          if (!data || typeof data !== 'object' || JSON.stringify(data).length > 20000) return fail(res, 400, 'Bad call data.');
        }
        send(t, 'call', { from: acc.name, kind, id, data });
        return ok();
      }
      case 'voice': { // voice rooms: join / leave / state / sig (WebRTC steps to one person in the same voice room)
        const kind = String(body.kind || '');
        if (kind === 'join') {
          const r = rooms.get(String(body.room || ''));
          if (!r || s.room !== r.name) return fail(res, 404, 'Go into that room first.');
          if (s.voice !== r.name && voiceIn(r.name).length >= VOICE_CAP) return fail(res, 409, `Voice in "${r.name}" is full (${VOICE_CAP} people).`);
          if (s.voice && s.voice !== r.name) leaveVoice(s, true);
          s.voice = r.name; s.vmuted = !!body.muted; s.vscreen = false;
          voiceTell(r.name); refresh();
          return json(res, 200, { room: r.name, list: voiceView(r.name), ice: iceServers(s) });
        }
        if (kind === 'leave') { leaveVoice(s); return ok(); }
        if (!s.voice) return fail(res, 409, 'You’re not in a voice room.');
        if (kind === 'state') {
          s.vmuted = !!body.muted; s.vscreen = !!body.screen;
          voiceTell(s.voice);
          return ok();
        }
        if (kind === 'sig') {
          const t = voiceIn(s.voice).find(x => x.key === lower(body.to) && x.res);
          if (!t) return fail(res, 404, 'They left the voice room.');
          const data = body.data;
          if (!data || typeof data !== 'object' || JSON.stringify(data).length > 20000) return fail(res, 400, 'Bad call data.');
          send(t, 'vsig', { from: acc.name, data });
          return ok();
        }
        return fail(res, 400, 'Unknown voice step.');
      }
      case 'roomkick': { // Stage 7: admin or mod removes someone from the room they are both in (kept out for a minute)
        if (!isStaff(s)) return fail(res, 403, 'Only mods and the admin can do that.');
        const r = rooms.get(s.room);
        const t = online().find(x => x.key === lower(body.name) && x.room === s.room);
        if (!r || !t) return fail(res, 404, `${clean(body.name, 20)} isn’t in this room.`);
        if (t === s) return fail(res, 400, 'You can’t remove yourself.');
        if (roleOf(t.key) === 'admin' || (roleOf(t.key) === 'mod' && s.key !== ADMIN)) return fail(res, 403, 'Only the admin can remove a mod.');
        r.kicked = r.kicked || {};
        for (const k of Object.keys(r.kicked)) if (r.kicked[k] <= now()) delete r.kicked[k];
        r.kicked[t.key] = now() + 60000;
        if (t.voice === r.name) leaveVoice(t, true);
        pushMsg(r.name, { sys: 'kick', from: acc.name, text: `${t.acc.name} was removed from the room by ${acc.name}.`, ts: now() });
        send(t, 'toast', { text: `${acc.name} removed you from "${r.name}". You can come back in a minute.` });
        const to = pickLobby(t);
        t.room = null; // no "has left" line: the kick line says it
        enterRoom(t, to);
        return json(res, 200, { done: `${t.acc.name} was removed from "${r.name}".` });
      }
      case 'request': { // Requests room: admin approves/denies a waiting post; the author can withdraw their own
        const r = rooms.get(REQ_ROOM), act = String(body.act || ''), id = String(body.id || '');
        const m = r && r.messages.find(x => x.id === id && x.req === 'open');
        if (!m) return fail(res, 404, 'That request is already handled.');
        const author = lower(m.from);
        if (act === 'withdraw') { if (author !== s.key) return fail(res, 403, 'That isn’t your request.'); }
        else if (act !== 'approve' && act !== 'deny') return fail(res, 400, 'Unknown request step.');
        else if (s.key !== ADMIN) return fail(res, 403, 'Only the admin can approve requests.');
        if (act === 'withdraw') {
          r.messages = r.messages.filter(x => x !== m);
          save('rooms');
          for (const x of online()) if (x.room === REQ_ROOM) send(x, 'delmsg', { room: REQ_ROOM, id: m.id });
        } else {
          m.req = act === 'approve' ? 'approved' : 'declined';
          save('rooms');
          for (const x of online()) if (x.room === REQ_ROOM) send(x, 'requpd', { room: REQ_ROOM, id: m.id, req: m.req });
          const short = m.text.length > 300 ? m.text.slice(0, 300) + '…' : m.text;
          if (author !== s.key && accounts.has(author)) {
            dmPush(acc, author, { id: rand(8), from: acc.name, text: act === 'approve' ? `✅ Change approved: "${short}"` : `❌ Change declined: "${short}"`, ts: now() });
            const t = sessionOf(author);
            if (t) send(t, 'toast', { text: act === 'approve' ? `✅ ${acc.name} approved your change request.` : `❌ ${acc.name} declined your change request.` });
          }
        }
        for (const x of online()) if (x.key === ADMIN) send(x, 'rooms', { list: roomsFor(x) });
        return json(res, 200, { done: act === 'approve' ? 'Approved: they got a DM.' : act === 'deny' ? 'Declined: they got a DM.' : 'Request withdrawn.' });
      }
      case 'imdel': { // delete your own IM: both windows drop the line (the other side only drops lines from the sender)
        const key = lower(body.to), tacc = accounts.get(key), id = String(body.id || '').slice(0, 20);
        if (!tacc || !id) return fail(res, 404, 'That message is gone.');
        const before = (tacc.offline || []).length;
        tacc.offline = (tacc.offline || []).filter(x => !(x.id === id && lower(x.from) === s.key));
        if (tacc.offline.length !== before) save('accounts');
        for (const x of online()) if (x.key === key) send(x, 'imdel', { from: acc.name, id });
        for (const x of online()) if (x.key === s.key) send(x, 'imdel', { from: acc.name, with: tacc.name, id });
        return ok();
      }
      case 'imtyping': {
        const t = sessionOf(lower(body.to));
        if (t && !blocks(t.acc, s.key)) send(t, 'imtyping', { from: acc.name });
        return ok();
      }
      case 'status': {
        if (body.status !== undefined) {
          if (!STATUSES.includes(body.status)) return fail(res, 400, 'Unknown status.');
          const wasVisible = visible(s);
          s.status = body.status;
          if (s.status !== 'away') s.autoSent.clear();
          if (s.room && s.room !== REQ_ROOM && wasVisible !== visible(s)) pushMsg(s.room, { sys: visible(s) ? 'join' : 'leave', from: acc.name, ts: now() });
        }
        if (body.away !== undefined) s.away = cleanML(body.away, 300).trim();
        if (body.mood !== undefined) s.mood = clean(body.mood, 80);
        refresh();
        return ok();
      }
      case 'idle': {
        const secs = Math.min(86400, Math.max(0, Number(body.idleSeconds) || 0));
        s.idleSince = body.idle ? now() - secs * 1000 : null;
        refresh();
        return ok();
      }
      case 'profile': {
        acc.profile = cleanML(body.profile, 2000);
        save('accounts');
        return ok();
      }
      case 'icon': {
        if (body.avatar) {
          const a = cleanAvatar(body.avatar);
          if (!a) return fail(res, 400, 'That avatar has a part I don’t know.');
          const old = acc.icon || {};
          acc.icon = { type: 'avatar', a, emoji: old.emoji, bg: old.bg, v: old.v || 0 };
        } else if (body.image) {
          if (!IMAGE_RE.test(body.image) || body.image.length > 60000) return fail(res, 400, 'That picture is too big. Try a smaller one.');
          acc.icon = { type: 'image', data: body.image, v: ((acc.icon && acc.icon.v) || 0) + 1 };
        } else {
          const emoji = clean(body.emoji, 16);
          if (!emoji || /[\w<>"'&]/.test(emoji)) return fail(res, 400, 'Pick an emoji.');
          acc.icon = { type: 'emoji', emoji, bg: HEX.test(body.bg) ? body.bg : '#5cc6f5', v: (acc.icon && acc.icon.v) || 0 };
        }
        save('accounts');
        refresh();
        return json(res, 200, { icon: iconDesc(acc) });
      }
      case 'settings': {
        const st = body.settings;
        if (!st || typeof st !== 'object' || Array.isArray(st)) return fail(res, 400, 'Bad settings.');
        acc.settings = st;
        save('accounts');
        return ok();
      }
      case 'info': {
        const t = accounts.get(lower(body.name));
        if (!t) return fail(res, 404, 'No member by that name.');
        const ts = sessionOf(lower(body.name));
        const on = ts && (visible(ts) || ts === s) && !blocks(t, s.key);
        return json(res, 200, {
          name: t.name, role: roleOf(lower(t.name)), created: t.created, lastSeen: t.lastSeen, profile: t.profile, icon: iconDesc(t), warn: warnLevel(t),
          online: !!on, status: on ? ts.status : 'offline', away: on ? ts.away : '', mood: on ? ts.mood : '',
          idleSince: on ? ts.idleSince : null, signOnAt: on ? ts.signOnAt : null,
          pet: petLook(petLife.tick(eco(t).pet)), care: petLife.publicView(eco(t).pet), galaxy: eco(t).galaxy, colony: civ.summary(lower(t.name)),
        });
      }
      case 'directory': {
        const list = [...accounts.values()].map(t => {
          const ts = sessionOf(lower(t.name));
          const on = !!ts && (visible(ts) || ts === s);
          return { name: t.name, online: on, status: on ? ts.status : 'offline', mood: on ? ts.mood : '', icon: iconDesc(t), profile: (t.profile || '').slice(0, 160), lastSeen: t.lastSeen };
        }).sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
        return json(res, 200, { list });
      }
      case 'warn': {
        const key = lower(body.name);
        const t = accounts.get(key);
        if (!t || key === s.key) return fail(res, 400, 'You can’t warn that member.');
        const last = s.imFrom.get(key);
        if (!last || now() - last > 10 * 60000) return fail(res, 403, `You can only warn someone right after they IM you.`);
        s.imFrom.delete(key);
        const level = Math.min(100, warnLevel(t) + (body.anon ? 3 : 10));
        t.warn = level; t.warnTs = now();
        save('accounts');
        const ts = sessionOf(key);
        if (ts) send(ts, 'warned', { by: body.anon ? null : acc.name, level });
        refresh();
        return json(res, 200, { level });
      }
      case 'invite': {
        const r = rooms.get(s.room);
        if (!r) return ok();
        const names = (Array.isArray(body.to) ? body.to : [body.to]).slice(0, 20).map(lower);
        let sent = 0;
        for (const key of names) {
          const t = sessionOf(key);
          if (!t || t === s || blocks(t.acc, s.key)) continue;
          send(t, 'invite', { from: acc.name, room: r.name, private: r.private, message: clean(body.message, 140) });
          sent++;
        }
        return json(res, 200, { sent });
      }
      case 'daily': { // once per calendar day (host PC's clock); streaks add up to +70
        const e = eco(acc);
        const d = new Date(), today = dayKey(d);
        if (e.daily.last === today) return json(res, 200, { awarded: false, eco: ecoView(acc) });
        const y = new Date(d); y.setDate(d.getDate() - 1);
        e.daily.streak = e.daily.last === dayKey(y) ? e.daily.streak + 1 : 1;
        e.daily.last = today;
        const amount = 50 + 10 * Math.min(e.daily.streak - 1, 7);
        e.points += amount;
        save('accounts');
        return json(res, 200, { awarded: true, amount, streak: e.daily.streak, eco: ecoView(acc) });
      }
      case 'buy': {
        const e = eco(acc), id = String(body.item || ''), it = SHOP[id];
        if (!it) return fail(res, 404, 'That item isn’t in the shop.');
        let price;
        if (it.levels) {
          const cur = it.cat === 'grow' ? e.pet.level : e.galaxy.orbits;
          if (cur > it.levels.length) return fail(res, 400, 'Already fully upgraded!');
          price = it.levels[cur - 1];
        } else {
          if (e.owned.includes(id)) return fail(res, 400, 'You already own that.');
          price = it.price;
        }
        if (e.points < price) return fail(res, 400, `You need ${price - e.points} more Bubbles for that.`);
        e.points -= price;
        const key = id.split(':')[1];
        if (it.cat === 'grow') e.pet.level++;
        else if (it.cat === 'orbits') e.galaxy.orbits++;
        else {
          e.owned.push(id);
          // put new things on right away
          if (['species', 'color', 'home'].includes(it.cat)) e.pet[it.cat] = key;
          else if (it.cat === 'hat') e.pet.hat = key;
          else if (it.cat === 'sun' || it.cat === 'theme') e.galaxy[it.cat] = key;
          else if (it.cat === 'planet' && e.galaxy.planets.length < orbitSlots(e.galaxy)) e.galaxy.planets.push(key);
          else if (it.cat === 'deco') e.galaxy.decos.push(key);
        }
        save('accounts');
        return json(res, 200, { eco: ecoView(acc), price });
      }
      case 'equip': {
        const e = eco(acc), id = String(body.item || ''), it = SHOP[id];
        if (!it || !e.owned.includes(id)) return fail(res, 400, 'You don’t own that yet.');
        const key = id.split(':')[1];
        if (['species', 'color', 'home'].includes(it.cat)) e.pet[it.cat] = key;
        else if (it.cat === 'hat') e.pet.hat = e.pet.hat === key ? '' : key;
        else if (it.cat === 'sun' || it.cat === 'theme') e.galaxy[it.cat] = key;
        else if (it.cat === 'planet') {
          const i = e.galaxy.planets.indexOf(key);
          if (i >= 0) e.galaxy.planets.splice(i, 1);
          else if (e.galaxy.planets.length >= orbitSlots(e.galaxy)) return fail(res, 400, 'All your orbits are full. Buy More Orbits, or put a planet away first.');
          else e.galaxy.planets.push(key);
        } else if (it.cat === 'deco') {
          const i = e.galaxy.decos.indexOf(key);
          if (i >= 0) e.galaxy.decos.splice(i, 1); else e.galaxy.decos.push(key);
        }
        save('accounts');
        return json(res, 200, { eco: ecoView(acc) });
      }
      case 'care': { // feed, play, clean, medicine, lights, scold, daycare, hatch…
        const e = eco(acc);
        if (body.action === 'view') return json(res, 200, { eco: ecoView(acc) });
        const r = petLife.act(e.pet, String(body.action || ''), body.arg, {
          award: n => { e.points += n; },
          spend: n => { const paid = Math.min(e.points, n); e.points -= paid; return paid; },
        });
        save('accounts');
        if (r.error) return json(res, 400, { error: r.error, eco: ecoView(acc) });
        return json(res, 200, { ...r, eco: ecoView(acc) });
      }
      case 'petname': {
        const name = clean(body.name, 16);
        if (!name) return fail(res, 400, 'Give your pet a name.');
        eco(acc).pet.name = name;
        save('accounts');
        return json(res, 200, { eco: ecoView(acc) });
      }
      case 'friend': { // request, accept, decline, cancel, remove
        const action = String(body.action || '');
        const tk = lower(clean(body.name, 20)), tacc = accounts.get(tk);
        if (!tacc || tk === s.key) return fail(res, 404, `There's no member named ${clean(body.name, 20)}.`);
        const add = (a, f, k) => { a[f] = a[f] || []; if (!a[f].includes(k)) a[f].push(k); };
        const del = (a, f, k) => { a[f] = (a[f] || []).filter(x => x !== k); };
        let noteThem = null;
        if (action === 'request' && (acc.freqIn || []).includes(tk)) body.action = 'accept'; // they already asked you
        switch (body.action) {
          case 'request':
            if (isFriend(acc, tk)) return fail(res, 409, `${tacc.name} is already your friend.`);
            if ((acc.freqOut || []).includes(tk)) return fail(res, 409, `You already asked ${tacc.name}.`);
            if (blocks(tacc, s.key)) return fail(res, 404, `${tacc.name} is not available right now.`);
            if ((acc.freqOut || []).length >= 50 || (acc.friends || []).length >= FRIEND_MAX) return fail(res, 429, 'You have too many friends or open requests.');
            add(acc, 'freqOut', tk); add(tacc, 'freqIn', s.key);
            noteThem = { kind: 'request', name: acc.name };
            break;
          case 'accept':
            if (!(acc.freqIn || []).includes(tk)) return fail(res, 404, `${tacc.name} hasn't asked to be your friend.`);
            del(acc, 'freqIn', tk); del(acc, 'freqOut', tk); del(tacc, 'freqIn', s.key); del(tacc, 'freqOut', s.key);
            add(acc, 'friends', tk); add(tacc, 'friends', s.key);
            noteThem = { kind: 'accepted', name: acc.name };
            break;
          case 'decline': del(acc, 'freqIn', tk); del(tacc, 'freqOut', s.key); break;
          case 'cancel': del(acc, 'freqOut', tk); del(tacc, 'freqIn', s.key); break;
          case 'remove': del(acc, 'friends', tk); del(tacc, 'friends', s.key); break;
          default: return fail(res, 400, 'Unknown friend action.');
        }
        save('accounts');
        pushFriends(tk, noteThem);
        return json(res, 200, friendsView(acc));
      }
      case 'dm': {
        const c = convOf(s, body.to);
        if (!c || !c.member) return fail(res, 403, c && c.group ? 'You are not in that group.' : 'You can only DM friends.');
        if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
        const text = cleanML(body.text, 2000).trim();
        if (!text) return ok();
        const err = rateOk(); if (err) return fail(res, 429, err);
        const m = { id: rand(8), from: acc.name, text, style: cleanStyle(body.style), reply: replyTo(dms.get(c.key) || [], body.reply), ts: now() };
        if (!m.reply) delete m.reply;
        convPush(c, acc, m);
        return json(res, 200, { id: m.id });
      }
      case 'dmhist': { // newest 100 (or 100 before an id); reading the newest marks them read
        const c = convOf(s, body.with);
        if (!c || !c.canRead) return fail(res, 403, c && c.group ? 'You are not in that group.' : 'You can only DM friends.');
        const arr = dms.get(c.key) || [], uk = c.group ? c.key : c.tk;
        let end = arr.length;
        if (body.before) { const i = arr.findIndex(m => m.id === body.before); if (i >= 0) end = i; }
        const start = Math.max(0, end - 100);
        if (!body.before && acc.dmUnread && acc.dmUnread[uk]) { delete acc.dmUnread[uk]; save('accounts'); }
        return json(res, 200, { list: arr.slice(start, end), more: start > 0, friend: c.member, group: c.group ? groupView(c.group, acc) : undefined });
      }
      case 'msgact': { // react / edit / delete on a room message (no 'with') or a DM (with: friend's name)
        const act = String(body.act || ''), id = String(body.id || '');
        let list, tell, store, r = null;
        if (body.with) {
          const c = convOf(s, body.with);
          list = c && c.canRead && dms.get(c.key);
          if (!list) return fail(res, 404, 'That message is gone.');
          if ((act === 'react' || act === 'vote') && !c.member) return fail(res, 403, c.group ? 'You are not in that group.' : 'You can only react to friends.');
          tell = (ev, d) => convTell(c, ev, d);
          store = 'dms';
        } else {
          r = rooms.get(s.room);
          if (!r) return fail(res, 404, 'That message is gone.');
          list = r.messages;
          tell = (ev, d) => { for (const x of online()) if (x.room === r.name) send(x, ev, { room: r.name, ...d }); };
          store = 'rooms';
        }
        const m = list.find(x => x.id === id);
        if (!m || m.sys) return fail(res, 404, 'That message is gone.');
        const mine = lower(m.from) === s.key;
        if (act === 'react') {
          const e = clean(body.emoji, 30);
          if (!REACT_RE.test(e)) return fail(res, 400, 'Pick an emoji.');
          const err = rateOk(); if (err) return fail(res, 429, err);
          m.re = m.re || {};
          if (!m.re[e] && Object.keys(m.re).length >= 20) return fail(res, 400, 'That message has lots of reactions already.');
          const who = m.re[e] || [], i = who.findIndex(n => lower(n) === s.key);
          if (i >= 0) who.splice(i, 1); else who.push(acc.name);
          if (who.length) m.re[e] = who; else delete m.re[e];
          if (!Object.keys(m.re).length) delete m.re;
          tell('msgupd', { id, re: m.re || {} });
        } else if (act === 'edit') {
          if (!mine || m.file || m.poll) return fail(res, 403, m.poll ? 'Polls can’t be edited.' : 'You can only edit your own messages.');
          const text = store === 'dms' ? cleanML(body.text, 2000).trim() : cleanML(body.text, 2000).trim().split('\n').slice(0, 40).join('\n');
          if (!text) return fail(res, 400, 'Type something, or delete the message instead.');
          if (text !== m.text) {
            m.text = text; m.edited = now();
            if (store === 'rooms') { const men = findMentions(text); if (men.names.length) m.mentions = men.names; else delete m.mentions; }
            tell('msgupd', { id, text, edited: m.edited, mentions: m.mentions || [] });
            const pin = r && (r.pins || []).find(p => p.id === id);
            if (pin) { pin.text = text; sendPins(r); }
          }
        } else if (act === 'del') {
          if (!mine && s.key !== ADMIN && !(r && isStaff(s))) return fail(res, 403, 'You can only delete your own messages.');
          list.splice(list.indexOf(m), 1);
          if (m.file) dropDmFile(m.file.id);
          tell('delmsg', { id });
          if (r && (r.pins || []).some(p => p.id === id)) { r.pins = r.pins.filter(p => p.id !== id); sendPins(r); }
        } else if (act === 'vote') { // Stage 5 polls: one vote each; click your vote again to take it back
          if (!m.poll) return fail(res, 400, 'That isn’t a poll.');
          const i = Number(body.opt);
          if (!Number.isInteger(i) || !m.poll.opts[i]) return fail(res, 400, 'Pick an option.');
          const err = rateOk(); if (err) return fail(res, 429, err);
          const had = m.poll.opts[i].v.some(n => lower(n) === s.key);
          for (const o of m.poll.opts) o.v = o.v.filter(n => lower(n) !== s.key);
          if (!had) m.poll.opts[i].v.push(acc.name);
          tell('msgupd', { id, poll: m.poll });
        } else return fail(res, 400, 'Unknown message action.');
        save(store);
        return ok();
      }
      case 'dmread': {
        const tk = isGroupId(body.with) ? body.with : lower(clean(body.with, 20));
        if (acc.dmUnread && acc.dmUnread[tk]) { delete acc.dmUnread[tk]; save('accounts'); }
        return ok();
      }
      case 'pin': { // Stage 3: room owner or admin pins/unpins a room message
        const r = rooms.get(s.room);
        if (!r) return fail(res, 404, 'That message is gone.');
        if (!canPin(s, r)) return fail(res, 403, 'Only the room owner, mods or the admin can pin messages.');
        const m = r.messages.find(x => x.id === String(body.id || ''));
        if (!m || m.sys) return fail(res, 404, 'That message is gone.');
        r.pins = r.pins || [];
        const at = r.pins.findIndex(p => p.id === m.id);
        if (body.on && at < 0) {
          if (r.pins.length >= PIN_MAX) return fail(res, 400, `A room can have ${PIN_MAX} pins. Unpin one first.`);
          r.pins.push(pinOf(m, acc.name));
          m.pinned = true;
          pushMsg(r.name, { sys: 'pin', from: acc.name, text: `pinned a message from ${m.from}.`, ts: now() });
        } else if (!body.on && at >= 0) {
          r.pins.splice(at, 1);
          delete m.pinned;
        } else return ok();
        save('rooms');
        for (const x of online()) if (x.room === r.name) send(x, 'msgupd', { room: r.name, id: m.id, pinned: !!m.pinned });
        sendPins(r);
        return ok();
      }
      case 'search': { // Stage 4: this room's or a DM's history by words, person and/or a time range
        const words = lower(clean(body.q, 80)).split(/\s+/).filter(Boolean), from = lower(clean(body.from, 20));
        const after = Number(body.after) || 0, before = Number(body.before) || Infinity;
        if (!words.length && !from && !after && before === Infinity) return fail(res, 400, 'Type a word or a name to search for.');
        let list = [];
        if (body.with) {
          const c = convOf(s, body.with);
          if (!c || !c.canRead) return fail(res, 403, 'You can’t search that chat.');
          list = dms.get(c.key) || [];
        } else if (rooms.get(s.room)) list = rooms.get(s.room).messages;
        const out = [];
        for (let i = list.length - 1; i >= 0 && out.length < 50; i--) {
          const m = list[i];
          if (m.sys || m.ts < after || m.ts >= before || (from && lower(m.from) !== from)) continue;
          const text = m.poll ? '📊 ' + m.poll.q : m.file ? '📎 ' + m.file.name : String(m.text || '');
          const hay = lower(m.poll ? text + ' ' + m.poll.opts.map(o => o.t).join(' ') : text);
          if (words.some(w => !hay.includes(w))) continue;
          out.push({ id: m.id, from: m.from, text: text.slice(0, 300), ts: m.ts });
        }
        return json(res, 200, { list: out, searched: list.length });
      }
      case 'preview': { // Stage 4: link preview card (title, text, picture)
        const u = String(body.url || '').slice(0, 1000);
        if (!/^https?:\/\/[^\s]+$/i.test(u)) return fail(res, 400, 'Only web links get previews.');
        s.prevTimes = (s.prevTimes || []).filter(t => now() - t < 60000);
        if (s.prevTimes.length >= 40) return fail(res, 429, 'Slow down a little!');
        s.prevTimes.push(now());
        linkPreview(u).then(p => p ? json(res, 200, p) : fail(res, 404, 'No preview.'), () => fail(res, 404, 'No preview.'));
        return;
      }
      case 'poll': { // Stage 5: /poll Question | option | option (2-6), in the room or a DM/group (with)
        const parts = clean(body.text, 700).split('|').map(x => x.trim()).filter(Boolean);
        const q = (parts.shift() || '').slice(0, 150), opts = [...new Set(parts.map(x => x.slice(0, 60)))];
        if (!q || opts.length < 2 || opts.length > 6) return fail(res, 400, 'Write it like: /poll Question | option | option (2 to 6 options).');
        const err = rateOk(); if (err) return fail(res, 429, err);
        if (!body.with && s.room === REQ_ROOM && s.key !== ADMIN) return fail(res, 403, `Polls in ${REQ_ROOM} are for the admin.`);
        const m = { from: acc.name, text: q, poll: { q, opts: opts.map(t => ({ t, v: [] })) }, ts: now() };
        if (body.with) {
          const c = convOf(s, body.with);
          if (!c || !c.member) return fail(res, 403, c && c.group ? 'You are not in that group.' : 'You can only DM friends.');
          if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
          m.id = rand(8);
          convPush(c, acc, m);
        } else if (s.room) pushMsg(s.room, m);
        return ok();
      }
      case 'group': { // Stage 5 group DMs: create, add, leave, rename
        const act = String(body.act || '');
        const sys = (c, text) => convPush(c, acc, { id: rand(8), sys: 'group', from: acc.name, text, ts: now() });
        if (act === 'create') {
          const keys = [...new Set((Array.isArray(body.names) ? body.names : []).slice(0, 20).map(n => lower(clean(n, 20))))].filter(k => k && k !== s.key);
          if (keys.length < 2) return fail(res, 400, 'Pick at least 2 friends (a group is 3 to 10 people).');
          if (keys.length > GROUP_MAX - 1) return fail(res, 400, `A group can have up to ${GROUP_MAX} people.`);
          if (keys.some(k => !accounts.has(k) || !isFriend(acc, k))) return fail(res, 403, 'You can only add friends to a group.');
          if ([...groups.values()].filter(g => g.members.includes(s.key)).length >= 30) return fail(res, 400, 'You’re in lots of groups already. Leave one first.');
          const g = { id: 'g:' + rand(6), name: clean(body.name, 40), members: [s.key, ...keys], owner: s.key, created: now() };
          groups.set(g.id, g);
          save('groups');
          sys(convOf(s, g.id), `started the group with ${keys.map(nameOf).join(', ')}.`);
          for (const k of g.members) pushFriends(k);
          return json(res, 200, { id: g.id });
        }
        const g = groups.get(String(body.id || ''));
        if (!g || !g.members.includes(s.key)) return fail(res, 403, 'You’re not in that group.');
        const before = [...g.members];
        if (act === 'add') {
          const k = lower(clean(body.name, 20));
          if (!accounts.has(k) || !isFriend(acc, k)) return fail(res, 403, 'You can only add your own friends.');
          if (g.members.includes(k)) return fail(res, 400, `${nameOf(k)} is already in the group.`);
          if (g.members.length >= GROUP_MAX) return fail(res, 400, `A group can have up to ${GROUP_MAX} people.`);
          g.members.push(k);
          sys(convOf(s, g.id), `added ${nameOf(k)}.`);
        } else if (act === 'leave') {
          sys(convOf(s, g.id), 'left the group.');
          g.members = g.members.filter(k => k !== s.key);
          if (acc.dmUnread) delete acc.dmUnread[g.id];
          save('accounts');
          if (!g.members.length) {
            groups.delete(g.id); dms.delete(g.id); save('dms');
            for (const [fid, f] of [...dmFiles]) if (f.to === g.id) dropDmFile(fid);
          }
        } else if (act === 'rename') {
          g.name = clean(body.name, 40);
          sys(convOf(s, g.id), g.name ? `named the group "${g.name}".` : 'cleared the group name.');
        } else return fail(res, 400, 'Unknown group action.');
        save('groups');
        for (const k of new Set([...before, ...g.members])) pushFriends(k);
        return json(res, 200, { id: g.id });
      }
      case 'admin': { // host-only moderation
        if (s.key !== ADMIN) return fail(res, 403, 'Only the admin can do that.');
        const act = String(body.action || '');
        const boot = (k, reason) => {
          for (const x of [...sessions.values()]) {
            if (x.key !== k) continue;
            if (x.res) { send(x, 'kicked', { reason }); const r0 = x.res; x.kicked = true; x.res = null; r0.end(); }
            leaveVoice(x, true);
            leaveRoom(x);
            sessions.delete(x.token);
          }
          refresh();
        };
        if (act === 'kick' || act === 'ban' || act === 'unban') {
          const tk = lower(clean(body.name, 20)), tacc = accounts.get(tk);
          if (!tacc) return fail(res, 404, `There's no member named ${clean(body.name, 20)}.`);
          if (tk === ADMIN) return fail(res, 400, 'You can’t do that to yourself.');
          if (act === 'kick') { boot(tk, 'You were kicked by the admin. You can sign on again.'); return json(res, 200, { done: `${tacc.name} was kicked.` }); }
          if (act === 'unban') { delete tacc.banned; save('accounts'); return json(res, 200, { done: `${tacc.name} is unbanned.` }); }
          const reason = clean(body.reason, 120);
          tacc.banned = { ts: now(), reason };
          tacc.remember = [];
          save('accounts');
          boot(tk, `You were banned by the admin${reason ? ': ' + reason : '.'}`);
          return json(res, 200, { done: `${tacc.name} is banned.` });
        }
        if (act === 'mod' || act === 'unmod') { // Stage 7: the admin picks mods
          const tk = lower(clean(body.name, 20)), tacc = accounts.get(tk);
          if (!tacc) return fail(res, 404, `There's no member named ${clean(body.name, 20)}.`);
          if (tk === ADMIN) return fail(res, 400, 'You’re the admin already.');
          if (act === 'mod') tacc.role = 'mod'; else delete tacc.role;
          save('accounts');
          const roles = rolesView();
          for (const x of online()) send(x, 'roles', { roles });
          for (const x of online()) if (x.key === tk) send(x, 'toast', { text: act === 'mod' ? 'The admin made you a Mod. You can now pin, delete messages and remove people from rooms.' : 'You are no longer a Mod.' });
          return json(res, 200, { done: act === 'mod' ? `${tacc.name} is now a Mod.` : `${tacc.name} is no longer a Mod.` });
        }
        if (act === 'list') {
          return json(res, 200, {
            mods: [...accounts.values()].filter(a => a.role === 'mod').map(a => a.name),
            banned: [...accounts.values()].filter(a => a.banned).map(a => ({ name: a.name, reason: a.banned.reason || '', ts: a.banned.ts })),
            members: [...accounts.values()].map(a => a.name).sort((x, y) => x.localeCompare(y)),
            rooms: [...rooms.values()].map(r => ({ name: r.name, perm: !!r.perm || DEFAULT_ROOMS.includes(r.name), count: countIn(r.name) })),
          });
        }
        if (act === 'addroom') {
          const name = clean(body.room, 24).replace(/[^\w .\-'!?&#]/g, '').trim();
          if (!name) return fail(res, 400, 'Pick a room name.');
          if ([...rooms.keys()].some(n => lower(n) === lower(name))) {
            const r = [...rooms.values()].find(x => lower(x.name) === lower(name)); r.perm = true; r.private = false;
          } else rooms.set(name, { name, topic: clean(body.topic, 80), private: false, perm: true, messages: [] });
          removedRooms = removedRooms.filter(n => lower(n) !== lower(name)); save('admin');
          save('rooms'); refresh();
          return json(res, 200, { done: `"${name}" is now a permanent room.` });
        }
        const r = rooms.get(String(body.room || ''));
        if (!r) return fail(res, 404, 'No such room.');
        if (act === 'delroom') {
          if (r.name === 'Lobby' || r.name === GALAXY_ROOM || r.name === REQ_ROOM) return fail(res, 400, `${r.name} can’t be deleted.`);
          for (const x of voiceIn(r.name)) leaveVoice(x, true);
          rooms.delete(r.name);
          dropMentions(r.name);
          if (DEFAULT_ROOMS.includes(r.name)) { removedRooms.push(r.name); save('admin'); }
          save('rooms');
          for (const x of online()) if (x.room === r.name) { x.room = null; send(x, 'toast', { text: `The admin closed "${r.name}".` }); enterRoom(x, pickLobby()); }
          refresh();
          return json(res, 200, { done: `"${r.name}" was deleted.` });
        }
        if (act === 'delmsg') {
          const i = r.messages.findIndex(m => m.id && m.id === String(body.id || ''));
          if (i < 0) return fail(res, 404, 'That message is already gone.');
          const gone = r.messages.splice(i, 1)[0]; save('rooms');
          for (const x of online()) if (x.room === r.name) send(x, 'delmsg', { room: r.name, id: body.id });
          if ((r.pins || []).some(p => p.id === gone.id)) { r.pins = r.pins.filter(p => p.id !== gone.id); sendPins(r); }
          return json(res, 200, { done: 'Message deleted.' });
        }
        if (act === 'clearroom') {
          r.messages = []; r.pins = []; save('rooms'); sendPins(r);
          for (const x of online()) if (x.room === r.name) send(x, 'clearroom', { room: r.name });
          return json(res, 200, { done: `Cleared the chat in "${r.name}".` });
        }
        return fail(res, 400, 'Unknown admin action.');
      }
      case 'signoff': {
        if (body.forget && body.rememberToken) {
          acc.remember = (acc.remember || []).filter(h => h !== sha(body.rememberToken));
          save('accounts');
        }
        leaveVoice(s);
        sessions.delete(s.token);
        ok();
        if (s.res) s.res.end();
        return;
      }
      default: {
        if (/^civ\.\w+$/.test(String(body.type))) {
          const r = civ.api(s.key, acc.name, body);
          return r.error ? fail(res, r.code || 400, r.error) : json(res, 200, r);
        }
        return fail(res, 400, 'Unknown request.');
      }
    }
  }, 80000);
}

function icon(req, res, name) {
  const acc = accounts.get(lower(decodeURIComponent(name)));
  const m = acc && acc.icon && acc.icon.type === 'image' && /^data:(image\/\w+);base64,(.*)$/.exec(acc.icon.data);
  if (!m) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'max-age=86400' });
  res.end(Buffer.from(m[2], 'base64'));
}

function handler(req, res) {
  if (!hostOk(req.headers.host)) { res.writeHead(421, { 'Content-Type': 'text/plain' }); return res.end('Wrong address for AeroChat.'); }
  if (req.method !== 'GET' && !originOk(req)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('Requests from other websites are not allowed.'); }
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return fs.createReadStream(INDEX).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/civ-ui.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
    return fs.createReadStream(path.join(__dirname, 'public', 'civ-ui.js')).pipe(res);
  }
  // static design files: a fixed list plus art/<name>.<svg|webp|png>, nothing else
  const STATIC = { '/aero.css': 'text/css; charset=utf-8', '/chat.css': 'text/css; charset=utf-8', '/art.js': 'text/javascript; charset=utf-8', '/design.html': 'text/html; charset=utf-8', '/scene.css': 'text/css; charset=utf-8', '/scene.js': 'text/javascript; charset=utf-8', '/menu.js': 'text/javascript; charset=utf-8', '/handmade.css': 'text/css; charset=utf-8', '/handmade.js': 'text/javascript; charset=utf-8', '/pixel.css': 'text/css; charset=utf-8', '/pixel.js': 'text/javascript; charset=utf-8', '/avatar.js': 'text/javascript; charset=utf-8', '/pres.js': 'text/javascript; charset=utf-8', '/pxpet.js': 'text/javascript; charset=utf-8', '/voice.js': 'text/javascript; charset=utf-8' };
  // also img/aNN.jpg: the Stage 4 backdrop and planet photos
  const artM = /^\/art\/([a-z0-9-]{1,60})\.(svg|webp|png)$/.exec(url.pathname) || /^\/img\/(a[0-9]{1,3}|insta|wall-[a-z]{1,20})\.(jpg)$/.exec(url.pathname);
  if (req.method === 'GET' && (STATIC[url.pathname] || artM)) {
    const file = path.join(__dirname, 'public', url.pathname.slice(1));
    const type = STATIC[url.pathname] || { svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }[artM[2]];
    return fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': artM ? 'public, max-age=86400' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      fs.createReadStream(file).pipe(res);
    });
  }
  if (req.method === 'GET' && url.pathname === '/events') return events(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/icon/')) return icon(req, res, url.pathname.slice(6));
  if (req.method === 'POST' && url.pathname === '/login') return login(req, res);
  if (req.method === 'POST' && url.pathname === '/api') return api(req, res);
  if (req.method === 'POST' && url.pathname === '/dmfile') return dmUpload(req, res, url);
  if (req.method === 'GET' && url.pathname === '/preview-img') return previewImg(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/dmfile/')) return dmDownload(req, res, url, url.pathname.slice(8));
  res.writeHead(404); res.end('not found');
}

// ---------- start ----------
function tailscaleIPs() {
  const out = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4') continue;
      const [x, y] = a.address.split('.').map(Number);
      if (x === 100 && y >= 64 && y <= 127) out.push(a.address); // 100.64.0.0/10 = Tailscale
    }
  }
  return out;
}

// Starts listening. Resolves with the addresses it bound; a host that is already
// in use (say, another copy of the server) is reported in `failed` instead.
function start({ dataDir, log = console.log } = {}) {
  if (dataDir) { fs.mkdirSync(dataDir, { recursive: true }); DATA_DIR = dataDir; }
  load();
  findPublicHost();
  civ.init({
    dataDir: DATA_DIR,
    notify: (key, event, data) => { const s = sessionOf(key); if (s) send(s, event, data); },
    // game news goes only to its own room (Joey: it was spam in the normal rooms), tagged with the player it's about
    broadcast: (text, who) => pushMsg(GALAXY_ROOM, { sys: 'galaxy', who: who || 'Galaxy', text, ts: now() }),
    award: (key, n) => {
      const acc = accounts.get(key);
      if (!acc) return;
      eco(acc).points += n;
      save('accounts');
      const s = sessionOf(key);
      if (s) send(s, 'eco', ecoView(acc));
    },
    spend: (key, n) => {
      const acc = accounts.get(key);
      if (!acc || eco(acc).points < n) return false;
      eco(acc).points -= n;
      save('accounts');
      const s = sessionOf(key);
      if (s) send(s, 'eco', ecoView(acc));
      return eco(acc).points;
    },
  });
  // Keep online members' pets ticking, and tell them when their pet needs something.
  setInterval(() => {
    for (const s of online()) {
      const e = eco(s.acc);
      petLife.tick(e.pet);
      const v = petLife.view(e.pet), sig = [v.mood, v.stage, v.alerts.join(','), !!v.dead].join('|');
      if (s.petSig !== undefined && s.petSig !== sig) send(s, 'eco', ecoView(s.acc));
      s.petSig = sig;
    }
    if (online().length) save('accounts');
  }, 60000).unref();
  // Forget sessions that have been disconnected for an hour.
  setInterval(() => { for (const [t, s] of sessions) if (!s.res && now() - s.made > 3600000) sessions.delete(t); }, 600000).unref();
  const hosts = ['127.0.0.1', ...tailscaleIPs()];
  const servers = [];
  return Promise.all(hosts.map(host => new Promise(resolve => {
    const srv = http.createServer(handler);
    srv.once('error', err => resolve({ host, error: err.code || String(err) }));
    srv.listen(PORT, host, () => { servers.push(srv); log(`AeroChat listening on http://${host}:${PORT}`); resolve({ host }); });
  }))).then(results => ({
    port: PORT,
    bound: results.filter(r => !r.error).map(r => r.host),
    failed: results.filter(r => r.error),
    online: () => online().length,
    stop: () => { flush(true); civ.flush(true); servers.forEach(srv => srv.close()); },
  }));
}

module.exports = { start, tailscaleIPs, PORT, _accounts: accounts, _invites: invites, _sessions: sessions, _dms: dms, _dmFiles: dmFiles, _groups: groups, _test: { privateIp } }; // _accounts, _sessions: for tests

if (require.main === module) {
  start().then(r => {
    r.failed.forEach(f => console.log(`Could not listen on ${f.host}: ${f.error}`));
    if (!r.bound.some(h => h !== '127.0.0.1')) console.log('(Tailscale not connected: only this PC can join right now)');
  });
  const bye = () => { flush(true); civ.flush(true); process.exit(0); };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
}
