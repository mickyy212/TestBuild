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
const zlib = require('zlib');
const https = require('https');
const net = require('net');
const dns = require('dns');
const civ = require('./civ');
const petLife = require('./pet');
const store = require('./store'); // safe saving: damaged files, failed saves
const archive = require('./archive');
const WHATS_NEW = require('./whatsnew'); // What's new notes, newest first: each player sees the ones since they last read it, once
const layoutNews = acc => layout.on && !acc.layoutSeen && (acc.created || 0) < layout.onAt ? [{ ...WHATS_NEW.layout, at: layout.onAt }] : []; // the new layout's note, once, for people who knew the old one
// Stage 35: a note with `for: [lower names]` is only for those players; {gxRefund} in its text becomes the Bubbles they got back.
const fillNews = (e, acc) => (e.for || /\{gxRefund\}/.test(JSON.stringify(e))) ? JSON.parse(JSON.stringify(e).replace(/\{gxRefund\}/g, String((acc.eco && acc.eco.gxRefund) || 0))) : e;
const newsFor = (e, acc) => !e.for || e.for.includes(String(acc.name || '').toLowerCase());
const unseenNews = acc => layoutNews(acc).concat((() => { const i = WHATS_NEW.findIndex(e => e.id === acc.newsSeen); return (i < 0 ? WHATS_NEW : WHATS_NEW.slice(0, i)).filter(e => (acc.newsSeen || e.at > (acc.created || 0)) && newsFor(e, acc)).map(e => fillNews(e, acc)); })()); // the virtual pet's needs, growing up and care

const PORT = Number(process.env.PORT) || 8790;
let DATA_DIR = __dirname;
const MAX_HISTORY = 150; // newest messages sent on entering a room
const ROOM_KEEP = 1000;  // Stage 4: messages kept per room (for search)
const PIN_MAX = 25;
const ROOM_CAP = 23; // classic member-room limit
const MAX_ROOMS = 40;
const VOICE_CAP = 10; // people in one voice room or group call (peer-to-peer mesh)
const GIF_KEY = process.env.AEROCHAT_GIPHY_KEY || ''; // Stage 45: GIF search (giphy.com); empty = no GIF button
const EMOJI_MAX = 100, EMOJI_SIZE = 256 * 1024; // Stage 45: the chat's own emoji
const TURN_SECRET = process.env.AEROCHAT_TURN_SECRET || ''; // coturn static-auth-secret; empty = no relay
const TURN_HOST = process.env.AEROCHAT_TURN_HOST || '';
const GALAXY_ROOM = 'Galaxy News'; // Star Colonies news lives here, not in the chat rooms
const GALAXY_CATS = ['sun', 'theme', 'planet', 'deco', 'orbits']; // My Little Galaxy's shop items
const GALAXY_SHELVED = 'My Galaxy is shelved for now. Your planets and decorations are saved for when it comes back.';
const REQ_MAX = 20; // stage 35: open requests one person may have waiting (was 5)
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
  'hat:acorn':      { cat: 'hat', name: 'Acorn Cap', price: 0, find: true, desc: 'Found on an adventure. Can’t be bought.' },
  'hat:starfish':   { cat: 'hat', name: 'Starfish Clip', price: 0, find: true, desc: 'Found on an adventure. Can’t be bought.' },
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
// Stage 35: My Little Galaxy refund. Each player named here gets back, once, every Bubble they spent in the Galaxy Shop
// (suns, planets, decorations, themes they own, and each More Orbits level bought). Kept in eco.gxRefund for the note; eco.refunds stops a repeat.
const GALAXY_REFUND = { id: 'gxrefund35', names: ['edible'] };
function galaxySpent(e) {
  let n = 0;
  for (const id of e.owned || []) { const it = SHOP[id]; if (it && ['sun', 'planet', 'deco', 'theme'].includes(it.cat)) n += it.price || 0; }
  const lv = SHOP['upgrade:orbits'].levels;
  for (let i = 0; i < Math.min(((e.galaxy && e.galaxy.orbits) || 1) - 1, lv.length); i++) n += lv[i];
  return n;
}
function galaxyRefund(acc) {
  if (!GALAXY_REFUND.names.includes(String(acc.name || '').toLowerCase())) return;
  const e = eco(acc);
  e.refunds = e.refunds || [];
  if (e.refunds.includes(GALAXY_REFUND.id)) return;
  const n = galaxySpent(e);
  e.points += n; e.gxRefund = n; e.refunds.push(GALAXY_REFUND.id);
  save('accounts');
  console.log(`Galaxy refund: ${acc.name} got ${n} Bubbles back`);
}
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
  const life = acc.eco.pet.life, known = life && life.pers;
  petLife.ensure(acc.eco.pet);
  if (acc.eco.pet.life.pers !== known) save('accounts'); // its personality is picked once, so keep it
  return acc.eco;
}
// The pet's look, without its life data (that goes out as `care`).
const petLook = p => ({ name: p.name, species: p.species, color: p.color, hat: p.hat, home: p.home, level: p.level, ...(petLife.on(23) && p.life && p.life.look ? { form: p.life.look } : {}) });
const ecoView = acc => {
  const e = eco(acc);
  petLife.tick(e.pet);
  const care = petLife.view(e.pet);
  if (care.v) { const k = petLife.favoriteOf(e.pet, e.pet.life.patBy.map(p => p.k).filter(x => accounts.has(x))); care.bestFriend = k ? nameOf(k) : ''; }
  if (petLife.on(23)) petFriends(acc, e.pet, care);
  return { points: e.points, owned: e.owned, pet: petLook(e.pet), care, galaxy: e.galaxy, streak: e.daily.streak };
};
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const orbitSlots = g => 1 + g.orbits; // 2 to start, up to 6

const accounts = new Map(); // lower name -> account
const rooms = new Map();    // room name -> { name, topic, private, messages }
const sessions = new Map(); // token -> session
const loginFails = new Map();
const invites = new Map();  // code -> { by, made }
// Friends + persistent DMs (separate from IMs, which stay live-only)
const threads = new Map(); // Stage 33: 'room|msgId' -> thread replies [{ id, from, text, style, ts }] (threads.json); the parent message keeps a summary in m.thread
const dms = new Map();      // 'a|b' (lower names, sorted) -> [{ id, from, text, style, ts, file? }]
const groups = new Map();   // Stage 5 group DMs: 'g:<id>' -> { id, name, members: [lower names], owner, created }; messages in dms under the same id
const GROUP_MAX = 10;
const dmFiles = new Map();  // file id -> { from, to, name, size, ts } (lower names); bytes in <data>/dmfiles/<id>
const DM_KEEP = 2000;                       // messages kept per pair of friends
const DM_FILE_MAX = 500 * 1024 * 1024;      // one file
// Sent files and pictures together: how much one person can send in 24 hours, how much the server holds for everybody, how long it keeps
// files and videos (keep) and pictures and voice messages (pics), and how much of the disk always stays free. When it is full the oldest go first
const FILES = { day: 1024 ** 3, all: (Number(process.env.AEROCHAT_FILES_GB) || 3) * 1024 ** 3, keep: 90 * 86400000, pics: 365 * 86400000, free: 1024 ** 3 };
let emojis = []; // Stage 45: { name, id, type, by }; pictures in <data>/emoji/<id>
const pics = new Map();     // ChrisChat: picture id -> { from, room | conv, type, size, w, h, ts }; bytes in <data>/pics/<id>
const PIC_MAX = 10 * 1024 * 1024;            // one picture
const FRIEND_MAX = 200;
// Admin: only this screen name (the host's). AEROCHAT_ADMIN overrides it for tests.
const ADMIN = (process.env.AEROCHAT_ADMIN || 'auroa').toLowerCase();
let shelf = { galaxy: true }; // My Little Galaxy is shelved (hidden, no Galaxy Shop) until the admin brings it back; everyone's galaxy stays saved
let layout = { on: false, onAt: 0 }; // Stage 33: the admin's switch between the Aero Classic Layout (off) and the new layout (on), for everyone
// Stage 33: channel categories for the new layout (folding groups of rooms the admin sets up). A room is in one category at most.
const DEFAULT_CATS = () => [{ id: 'c1', name: 'Text rooms', rooms: ['Lobby', 'Sky Lounge', 'Gaming', 'Music'] }, { id: 'c2', name: 'Star Colonies', rooms: [GALAXY_ROOM] }, { id: 'c3', name: 'Help', rooms: [REQ_ROOM] }];
let cats = DEFAULT_CATS();
const catsView = () => cats.map(c => ({ id: c.id, name: c.name, rooms: c.rooms.filter(n => rooms.has(n)) }));
// Stage 39: event nights the admin plans: { id, title, room, at, by, going: [lower names], told: 0 | 1 (reminded) | 2 (started) } (admin.json)
let nights = [];
const NIGHT_MAX = 10, NIGHT_SOON = 15 * 60000, NIGHT_LEN = 3 * 3600000;
const nightsFor = key => nights.map(n => ({ id: n.id, title: n.title, room: n.room, at: n.at, going: n.going.map(nameOf), mine: n.going.includes(key) }));
const tellNights = () => { for (const x of online()) send(x, 'nights', { list: nightsFor(x.key) }); };
function nightTick() { // every minute: a reminder 15 minutes before, a note at the start, gone after 3 hours
  const t = now(); let changed = false;
  for (const n of [...nights]) {
    if (t > n.at + NIGHT_LEN) { nights.splice(nights.indexOf(n), 1); changed = true; continue; }
    const step = t >= n.at ? 2 : t >= n.at - NIGHT_SOON ? 1 : 0;
    if (step <= n.told) continue;
    n.told = step; changed = true;
    const text = step === 2 ? `${n.title} is starting in ${n.room}!` : `${n.title} starts in ${Math.max(1, Math.round((n.at - t) / 60000))} minutes in ${n.room}.`;
    for (const x of online()) if (step === 2 || n.going.includes(x.key)) send(x, 'nightsoon', { id: n.id, room: n.room, text, started: step === 2 });
    for (const k of n.going) pushTo(k, { title: '📅 ' + n.title, body: text, tag: 'night:' + n.id });
  }
  if (changed) { save('admin'); tellNights(); }
}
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

// Stage 45: who made a room, and who may open a private one. A private room from before this gets everybody who wrote in it
function roomPeople(r) {
  const owner = r.owner || undefined; if (!r.private) return { owner };
  if (Array.isArray(r.members)) return { owner, members: r.members };
  const m = [...new Set((r.messages || []).filter(x => x.from && !x.sys).map(x => lower(x.from)))]; if (owner && !m.includes(owner)) m.unshift(owner);
  return { owner: owner || m[0], members: m };
}
const canEnter = (key, r) => !r.private || r.owner === key || (r.members || []).includes(key);

// ---------- persistence ----------
const file = n => path.join(DATA_DIR, n);
function load() {
  // store.read: null on a first run; a damaged file comes back from its last good copy, or the server refuses to start
  const read = n => store.read(file(n));
  for (const a of read('accounts.json') || []) accounts.set(a.name.toLowerCase(), a);
  {
    for (const r of read('rooms.json') || []) {
      rooms.set(r.name, { name: r.name, topic: r.topic || '', private: !!r.private, perm: !!r.perm, ...roomPeople(r), messages: (r.messages || []).map(m => m.id ? m : { ...m, id: rand(6) }), pins: Array.isArray(r.pins) ? r.pins : [], pending: Array.isArray(r.pending) ? r.pending : [] });
    }
  }
  { const a = read('admin.json') || {}; emojis = Array.isArray(a.emojis) ? a.emojis : []; nights = Array.isArray(a.nights) ? a.nights : []; removedRooms = a.removedRooms || []; if (a.shelf && typeof a.shelf === 'object') shelf = { galaxy: a.shelf.galaxy !== false }; if (a.layout && typeof a.layout === 'object') layout = { on: !!a.layout.on, onAt: Number(a.layout.onAt) || 0 }; if (Array.isArray(a.cats)) cats = a.cats.filter(c => c && c.id && c.name).map(c => ({ id: String(c.id), name: String(c.name), rooms: (c.rooms || []).map(String) })); }
  removedRooms = removedRooms.filter(n => n !== REQ_ROOM); // built in: always there
  { const rq = rooms.get(REQ_ROOM); if (rq && rq.topic === REQ_TOPIC_OLD) rq.topic = REQ_TOPIC; // old held-back requests become open posts in the room
    if (rq && rq.pending && rq.pending.length) { for (const m of rq.pending) { const { pending, ...x } = m; x.req = 'open'; rq.messages.push(x); } rq.messages.sort((a, b) => (a.ts || 0) - (b.ts || 0)); rq.pending = []; } }
  for (const n of DEFAULT_ROOMS) if (!rooms.has(n) && !removedRooms.includes(n)) rooms.set(n, { name: n, topic: n === REQ_ROOM ? REQ_TOPIC : '', private: false, messages: [] });
  for (const [c, v] of Object.entries(read('invites.json') || {})) invites.set(c, v);
  for (const [k, v] of Object.entries(read('dms.json') || {})) dms.set(k, v.map(m => m.id ? m : { ...m, id: rand(8) }));
  for (const [k, v] of Object.entries(read('dmfiles.json') || {})) dmFiles.set(k, v);
  for (const [k, v] of Object.entries(read('pics.json') || {})) pics.set(k, v);
  // TCs are gone (2026-12-22): the ones still waiting for somebody move into the DMs of those two
  for (const a of accounts.values()) if (a.offline) {
    for (const m of a.offline) {
      const from = lower(m.from || ''); if (!from || !m.text || from === lower(a.name)) continue;
      const k = pairKey(from, lower(a.name)), arr = dms.get(k) || []; arr.push({ id: rand(8), from: m.from, text: m.text, style: m.style, ts: m.ts }); arr.sort((x, y) => x.ts - y.ts); dms.set(k, arr);
      a.dmUnread = a.dmUnread || {}; a.dmUnread[from] = (a.dmUnread[from] || 0) + 1;
    }
    delete a.offline; save('dms'); save('accounts');
  }
  roomPet = read('roompet.json');
  for (const g of read('groups.json') || []) groups.set(g.id, g);
  for (const [k, v] of Object.entries(read('threads.json') || {})) threads.set(k, v);
}
const dirty = { accounts: false, rooms: false, invites: false, dms: false, dmfiles: false, pics: false, admin: false, roompet: false, groups: false, threads: false };
// what a save that kept failing should contain, worked out again at shutdown
const LATE = {
  'accounts.json': () => [...accounts.values()], 'rooms.json': () => [...rooms.values()], 'invites.json': () => Object.fromEntries(invites), 'dms.json': () => Object.fromEntries(dms),
  'dmfiles.json': () => Object.fromEntries(dmFiles), 'pics.json': () => Object.fromEntries(pics), 'groups.json': () => [...groups.values()], 'threads.json': () => Object.fromEntries(threads),
  'admin.json': () => ({ removedRooms, layout, cats, shelf, nights, emojis }), 'roompet.json': () => roomPet,
};
store.hooks.problem = (f, err) => { // the admin hears about it in the chat: nobody reads the server's log
  for (const x of online()) if (x.key === ADMIN) send(x, 'toast', { text: err ? `⚠️ The server can’t save ${path.basename(f)} (${err.code || err.message}). It keeps trying. Check the server’s disk space.` : `✅ The server can save ${path.basename(f)} again.` });
};
let roomPet = null; // the Lobby's own pet (stage 23), in roompet.json
let saveTimer = null;
// one second after the first change (not the last: a busy chat would keep pushing the save back)
function save(kind) { dirty[kind] = true; if (!saveTimer) saveTimer = setTimeout(() => flush(), 1000); }
function flush(sync) {
  clearTimeout(saveTimer); saveTimer = null;
  const jobs = [];
  if (dirty.accounts) jobs.push(['accounts.json', [...accounts.values()]]);
  if (dirty.rooms) jobs.push(['rooms.json', [...rooms.values()]]);
  if (dirty.invites) jobs.push(['invites.json', Object.fromEntries(invites)]);
  if (dirty.dms) jobs.push(['dms.json', Object.fromEntries(dms)]);
  if (dirty.dmfiles) jobs.push(['dmfiles.json', Object.fromEntries(dmFiles)]);
  if (dirty.pics) jobs.push(['pics.json', Object.fromEntries(pics)]);
  if (dirty.admin) jobs.push(['admin.json', { removedRooms, layout, cats, shelf, nights, emojis }]);
  if (dirty.roompet && roomPet) jobs.push(['roompet.json', roomPet]);
  if (dirty.groups) jobs.push(['groups.json', [...groups.values()]]);
  if (dirty.threads) jobs.push(['threads.json', Object.fromEntries(threads)]);
  dirty.accounts = dirty.rooms = dirty.invites = dirty.dms = dirty.dmfiles = dirty.pics = dirty.admin = dirty.roompet = dirty.groups = dirty.threads = false;
  for (const [name, data] of jobs) (sync ? store.writeSync : store.write)(file(name), data);
  if (sync) for (const f of store.failing()) if (LATE[path.basename(f)]) store.writeSync(f, LATE[path.basename(f)]()); // an earlier save that never worked: one last try
}

// ---------- helpers ----------
const now = () => Date.now();
const rand = (n = 24) => crypto.randomBytes(n).toString('hex');
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const scrypt = require('util').promisify(crypto.scrypt);
const hashPw = async (pw, salt) => (await scrypt(String(pw), salt, 32)).toString('hex'); // off the main thread: 80 ms of chat standing still per sign-on otherwise
async function pwOk(acc, pw) { const a = Buffer.from(await hashPw(pw, acc.salt), 'hex'), b = Buffer.from(acc.hash, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); }
const pwLenOk = pw => pw.length >= (TEST_SIGNUP ? 4 : 8) && pw.length <= 64;
const PW_RULE = `Passwords need ${TEST_SIGNUP ? 4 : 8}–64 characters.`;
async function setPw(acc, pw) { const salt = rand(16), hash = await hashPw(pw, salt); acc.salt = salt; acc.hash = hash; delete acc.reset; }
// Saved sign-ons (acc.remember: hashes) end after 90 days without use. acc.rememberAt: hash -> last used. (Two fields, so older server code still reads the list.)
const REMEMBER_MS = 90 * 86400000;
function rememberOk(acc, token) {
  const h = sha(token), at = acc.rememberAt = acc.rememberAt || {};
  if (!(acc.remember || []).includes(h)) return false;
  if (at[h] && now() - at[h] > REMEMBER_MS) { forgetToken(acc, h); return false; }
  if (!at[h] || now() - at[h] > 3600000) { at[h] = now(); save('accounts'); }
  return true;
}
function forgetToken(acc, h) { acc.remember = (acc.remember || []).filter(x => x !== h); if (acc.rememberAt) delete acc.rememberAt[h]; save('accounts'); }
// Signs an account off everywhere (except session `but`): saved sign-ons, open pages and phone notifications.
function signOutAll(acc, reason, but = null, keepPush = '') {
  acc.remember = []; acc.rememberAt = {};
  acc.push = (acc.push || []).filter(x => keepPush && x.endpoint === keepPush);
  save('accounts');
  boot(lower(acc.name), reason, but);
}
function boot(k, reason, but = null) {
  for (const x of [...sessions.values()]) {
    if (x.key !== k || x === but) continue;
    if (x.res) { send(x, 'kicked', { reason }); const r0 = x.res; x.kicked = true; x.res = null; r0.end(); }
    leaveVoice(x, true);
    leaveRoom(x);
    sessions.delete(x.token);
  }
  refresh();
}
const RESET_MS = 24 * 3600000; // an admin's password reset code works for a day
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
  const a = accounts.get(key);
  if (a) tell(key, 'friends', { ...friendsView(a), note: note || null });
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
function convTell(c, ev, d) { for (const k of c.members) tell(k, ev, { with: convWith(c, k), ...d }); }
function convPush(c, fromAcc, m) {
  const fk = lower(fromAcc.name), arr = dms.get(c.key) || [];
  arr.push(m);
  trimOld('dm', c.key, arr, DM_KEEP);
  dms.set(c.key, arr);
  save('dms');
  if (!m.sys && !(m.call && !m.call.missed)) for (const k of c.members) { // of the calls, only a missed one counts as unread
    const a = accounts.get(k);
    if (!a || k === fk) continue;
    const u = c.group ? c.key : fk;
    a.dmUnread = a.dmUnread || {};
    a.dmUnread[u] = (a.dmUnread[u] || 0) + 1;
    pushTo(k, { title: c.group ? `${fromAcc.name} in ${(groups.get(c.key) || {}).name || 'a group'}` : fromAcc.name, body: m.call ? `Missed ${m.call.video ? 'video' : 'voice'} call` : m.pic ? 'sent a picture' : m.file ? 'sent ' + FILE_WORD[m.file.kind || 'file'] : 'sent you a message', tag: (m.call ? 'call:' : 'dm:') + u, dm: convWith(c, k) }, false, () => !!(a.dmUnread && a.dmUnread[u]));
  }
  save('accounts');
  convTell(c, 'dm', m);
}
const FILE_WORD = { file: 'a file', video: 'a video', audio: 'a sound file', voice: 'a voice message' };
// Stage 45: read receipts. acc.dmSeen: conversation -> when they last read it. Switched off (prefs.receipts) you don't show yours and don't see theirs
const showsSeen = a => !(a.settings && a.settings.prefs && a.settings.prefs.receipts === false);
function markSeen(s, c) {
  const u = c.group ? c.key : c.tk, L = dms.get(c.key) || []; let last = null;
  for (let i = L.length - 1; i >= 0 && !last; i--) if (!L[i].sys && lower(L[i].from) !== s.key) last = L[i];
  const at = s.acc.dmSeen = s.acc.dmSeen || {}; if (!last || at[u] >= last.ts) return;
  at[u] = now(); save('accounts');
  if (showsSeen(s.acc)) for (const k of c.members) if (k !== s.key && accounts.has(k) && showsSeen(accounts.get(k))) tell(k, 'dmseen', { with: convWith(c, k), name: s.acc.name, ts: at[u] });
}
function seenBy(s, c) {
  const out = {}; if (!showsSeen(s.acc)) return out;
  for (const k of c.members) { const a = k !== s.key && accounts.get(k), t = a && showsSeen(a) && a.dmSeen && a.dmSeen[c.group ? c.key : s.key]; if (t) out[a.name] = t; }
  return out;
}
// Stage 45: one page of older messages, newest last: from memory, then from the archive
async function olderPage(kind, key, arr, before, ts, n = 100) {
  let end = arr.length; if (before) { const i = arr.findIndex(m => m.id === before); if (i >= 0) end = i; else if (ts) end = 0; }
  const start = Math.max(0, end - n); let list = arr.slice(start, end); if (start > 0) return { list, more: true };
  if (!archive.has(kind, key)) return { list, more: false };
  const need = n - list.length; if (!need) return { list, more: true };
  const cut = list.length ? list[0].ts : arr.length && end ? arr[0].ts : ts || Infinity, have = new Set(arr.map(m => m.id)), old = [];
  await archive.each(kind, key, { before: cut < 8e15 ? cut + 1 : Infinity }, m => { if (m.ts <= cut && m.id !== before && !have.has(m.id)) old.push(m); return old.length <= need; });
  return { list: [...old.slice(0, need).reverse(), ...list], more: old.length > need };
}
// a short quote of a message, stored on replies (so the quote still shows if the original is gone)
const quoteOf = m => ({ id: m.id, from: m.from, text: m.call ? (m.call.video ? '🎥 Video call' : '📞 Voice call') : m.file ? (m.file.kind === 'voice' ? '🎤 Voice message' : '📎 ' + m.file.name) : m.pic ? '🖼 Picture' : String(m.text || '').slice(0, 100) });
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
  const keys = new Set((msg.mentions || []).map(lower)), R = rooms.get(room);
  if (msg.atRoom) for (const x of online()) if (x.room === room) keys.add(x.key);
  keys.delete(lower(msg.from));
  let changed = false;
  for (const k of keys) {
    const a = accounts.get(k);
    if (!a || !R || !canEnter(k, R) || blocks(a, lower(msg.from))) continue;
    const ss = online().filter(x => x.key === k);
    if (ss.some(x => x.room === room)) continue;
    a.mentions = a.mentions || {};
    a.mentions[room] = Math.min(99, (a.mentions[room] || 0) + 1);
    changed = true;
    if (roomMode(a, room) !== 'none') pushTo(k, { title: msg.from, body: `mentioned you in ${room}`, tag: 'at:' + room, room }, false, () => !!(a.mentions && a.mentions[room]));
    for (const x of ss) { send(x, 'mention', { room, from: msg.from, text: msg.text, id: msg.id, ts: msg.ts }); send(x, 'rooms', { list: roomsFor(x) }); }
  }
  if (changed) save('accounts');
}
const replyTo = (list, id) => { const m = id && list.find(x => x.id === String(id)); return m && !m.sys ? quoteOf(m) : undefined; };
const REACT_RE = /^(:[a-z0-9_-]{1,24}:|[^\s\w<>&"'`]{1,16})$/u;
const dmFileDir = () => path.join(DATA_DIR, 'dmfiles');
// ---------- the daily limit and the clean-up of sent files and pictures ----------
let arriving = 0; // bytes of uploads on their way
const stored = () => [...dmFiles.values(), ...pics.values()].reduce((n, f) => n + (f.size || 0), 0);
// acc.sent: { hour: bytes }, so deleting a message doesn't give the room back, nor does signing on somewhere else
function sentToday(acc) {
  const h = Math.floor(now() / 3600000), L = acc.sent || {}; let n = 0;
  for (const k of Object.keys(L)) if (h - k >= 24) delete L[k]; else n += L[k];
  return n;
}
const sizeText = b => (b >= 1024 ** 3 ? `${Math.round(b / 1024 ** 3 * 10) / 10} GB` : `${Math.floor(b / 1024 ** 2)} MB`);
// room for an upload: { code, error }, or { ok(), back() } to call when it is saved or failed. The room is taken before the first byte comes in
function takeRoom(acc, size) {
  const left = FILES.day - sentToday(acc);
  if (size > left) return { code: 413, error: `You can send ${sizeText(FILES.day)} of files and pictures in 24 hours. You have ${sizeText(Math.max(0, left))} left right now.` };
  if (!makeRoom(size)) return { code: 507, error: 'The server’s space for files is full right now. Delete some big files you sent, or try again tomorrow.' };
  const h = Math.floor(now() / 3600000); acc.sent = acc.sent || {}; acc.sent[h] = (acc.sent[h] || 0) + size; arriving += size; save('accounts');
  let over = false; const end = failed => { if (over) return; over = true; arriving -= size; if (failed && acc.sent[h]) { acc.sent[h] = Math.max(0, acc.sent[h] - size); save('accounts'); } };
  return { ok: () => end(false), back: () => end(true) };
}
function diskFree() { try { const d = fs.statfsSync(DATA_DIR); return d.bavail * d.bsize; } catch { return Infinity; } }
// Full: the oldest files and videos go first, then the oldest pictures and voice messages, but nothing younger than a day
function makeRoom(size) {
  let over = Math.max(stored() + arriving + size - FILES.all, FILES.free - (diskFree() - arriving - size)); if (over <= 0) return true;
  const old = now() - 86400000, small = f => f.kind === 'voice';
  const L = [...[...dmFiles].map(([id, f]) => ({ id, f, last: small(f), drop: dropDmFile })), ...[...pics].map(([id, f]) => ({ id, f, last: true, drop: dropPic }))].filter(x => x.f.ts < old).sort((a, b) => a.last - b.last || a.f.ts - b.f.ts);
  if (L.reduce((n, x) => n + (x.f.size || 0), 0) < over) return false;
  for (const x of L) { if (over <= 0) break; over -= x.f.size || 0; x.drop(x.id); }
  return true;
}
function sweepFiles() { // files and videos go after FILES.keep, pictures and voice messages after FILES.pics; so do leftovers nothing points to, after a day
  const old = now() - 86400000;
  for (const [id, f] of [...dmFiles]) if (!(f.ts > now() - (f.kind === 'voice' ? FILES.pics : FILES.keep))) dropDmFile(id);
  for (const [id, p] of [...pics]) if (!(p.ts > now() - FILES.pics)) dropPic(id);
  for (const [dir, map] of [[dmFileDir(), dmFiles], [picDir(), pics]]) {
    let L = []; try { L = fs.readdirSync(dir); } catch { continue; /* nothing was ever sent */ }
    for (const n of L) if (!map.has(n)) { const p = path.join(dir, n); fs.stat(p, (e, st) => { if (!e && st.isFile() && st.mtimeMs < old) fs.unlink(p, () => {}); }); } // an upload on its way keeps its time fresh
  }
}
function clearFilesOnce(log) { // 2026-12-22, asked by the owner: everything sent before the 24-hour rule goes, one time
  const mark = file('files-cleared.json'); if (fs.existsSync(mark)) return;
  try { for (const d of [dmFileDir(), picDir()]) fs.rmSync(d, { recursive: true, force: true }); } catch (e) { return log('could not remove the old files: ' + e.message); } // the next start tries again
  dmFiles.clear(); pics.clear(); save('dmfiles'); save('pics');
  fs.writeFileSync(mark, JSON.stringify({ at: now() }));
}
function dropDmFile(id) {
  dmFiles.delete(id);
  save('dmfiles');
  fs.unlink(path.join(dmFileDir(), id), () => {});
}
const safeFileName = n => clean(n, 120).replace(/[\\/:*?"<>|]/g, '_') || 'file';

// Stage 45: what the chat can play itself. The file's first bytes decide, not its name
const PLAYS = /^(video\/(mp4|webm|quicktime)|audio\/(mp4|webm|ogg|mpeg|wav|flac))$/;
function mediaType(b, voice) {
  const t = (i, n) => b.toString('latin1', i, i + n); if (b.length < 12) return null;
  if (t(4, 4) === 'ftyp') return voice || /^M4[AB]/.test(t(8, 3)) ? 'audio/mp4' : t(8, 2) === 'qt' ? 'video/quicktime' : 'video/mp4';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return voice ? 'audio/webm' : 'video/webm';
  if (t(0, 4) === 'OggS') return 'audio/ogg';
  if (t(0, 4) === 'fLaC') return 'audio/flac';
  if (t(0, 4) === 'RIFF' && t(8, 4) === 'WAVE') return 'audio/wav';
  if (t(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg';
  return null;
}
const VOICE_BYTES = 25 * 1024 * 1024; // one voice message
// POST /dmfile?s=<session>&to=<friend or group> or &room=<the room you are in>&name=<file name>[&voice=<seconds>&reply=<id>], body = the raw file
function dmUpload(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || '');
  if (!s || !s.res) return fail(res, 401, 'You are signed off.');
  const q = url.searchParams, roomName = q.get('room'), r = roomName ? rooms.get(roomName) : null, c = roomName ? null : convOf(s, q.get('to'));
  if (roomName) {
    if (!r || s.room !== r.name) return fail(res, 403, 'Join that room first.');
    if (r.name === REQ_ROOM) return fail(res, 400, `Files can’t be sent in ${REQ_ROOM}. Describe it in words instead.`);
  } else {
    if (!c || !c.member) return fail(res, 403, c && c.group ? 'You’re not in that group.' : 'You can only send files to friends.');
    if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
  }
  if (warnLevel(s.acc) >= 100) return fail(res, 429, 'Your warning level is 100%. Cool down for a bit.');
  const voice = q.has('voice') ? Math.max(1, Math.min(3600, Math.round(Number(q.get('voice'))) || 1)) : 0;
  const size = Number(req.headers['content-length']);
  if (!Number.isInteger(size) || size <= 0) return fail(res, 411, 'Empty file.');
  if (voice && size > VOICE_BYTES) return fail(res, 413, 'That voice message is too long.');
  if (size > DM_FILE_MAX) return fail(res, 413, 'Files can be up to 500 MB.');
  s.fileTimes = (s.fileTimes || []).filter(t => now() - t < 60000);
  if (s.fileTimes.length >= 20) return fail(res, 429, 'That’s a lot of files. Wait a minute.');
  if ((s.uploads || 0) >= 3) return fail(res, 429, 'Wait for your other files to finish sending.');
  const room = takeRoom(s.acc, size); if (room.error) return fail(res, room.code, room.error);
  s.uploads = (s.uploads || 0) + 1;
  fs.mkdirSync(dmFileDir(), { recursive: true });
  const id = rand(12), part = path.join(dmFileDir(), id + '.part');
  const out = fs.createWriteStream(part);
  let got = 0, done = false, head = Buffer.alloc(0);
  const finish = err => {
    if (done) return; done = true;
    s.uploads--;
    if (err) { room.back(); out.destroy(); fs.unlink(part, () => {}); if (!res.headersSent) fail(res, 400, err); return; }
    const type = mediaType(head, !!voice), no = (code, text) => { room.back(); fs.unlink(part, () => {}); fail(res, code, text); };
    if (voice && !/^audio\//.test(type || '')) return no(415, 'That isn’t a voice message AeroChat can play.');
    if (r && (rooms.get(r.name) !== r || !canEnter(s.key, r))) return no(404, 'That room is gone.');
    fs.rename(part, path.join(dmFileDir(), id), e => {
      if (e) return no(500, 'Could not save the file.');
      const kind = voice ? 'voice' : type ? type.split('/')[0] : undefined;
      const meta = { from: s.key, ...(r ? { room: r.name } : { to: c.group ? c.key : c.tk }), name: voice ? 'Voice message' : safeFileName(q.get('name')), size: got, ts: now(), type: type || undefined, kind };
      s.fileTimes.push(now());
      dmFiles.set(id, meta);
      room.ok();
      save('dmfiles');
      const m = { id: rand(8), from: s.acc.name, text: '', ts: now(), file: { id, name: meta.name, size: got, kind, secs: voice || undefined }, reply: replyTo(r ? r.messages : dms.get(c.key) || [], q.get('reply')) };
      if (r) { pushMsg(r.name, m); tellRoom(r, m); } else convPush(c, s.acc, m);
      json(res, 200, { id });
    });
  };
  req.on('data', d => { if (head.length < 64) head = Buffer.concat([head, d.subarray(0, 64)]); got += d.length; if (got > size || got > DM_FILE_MAX) { finish('The file was bigger than it said.'); req.destroy(); } });
  req.on('aborted', () => finish('The upload was cancelled.'));
  req.on('error', () => finish('The upload failed.'));
  out.on('error', () => finish('Could not save the file.'));
  req.pipe(out);
  out.on('finish', () => { if (got === size) finish(); else finish('The upload stopped early.'); });
}
// GET /dmfile/<id>?s=<session>[&check=1][&play=1]: only people who can read that chat. play: a video or sound for the player in the chat, in pieces (Range)
const GONE = 'That file was removed. The server keeps files for 3 months, or less when it is full.';
function dmDownload(req, res, url, id) {
  const s = sessions.get(url.searchParams.get('s') || '');
  const f = /^[0-9a-f]{24}$/.test(id) && dmFiles.get(id);
  const allowed = s && f && (f.from === s.key || (f.room ? rooms.has(f.room) && canEnter(s.key, rooms.get(f.room)) : f.to === s.key || (isGroupId(f.to) && groups.has(f.to) && groups.get(f.to).members.includes(s.key))));
  const fp = allowed && path.join(dmFileDir(), id);
  fs.stat(fp || '', (err, st) => {
    const there = allowed && !err && st.isFile();
    if (url.searchParams.get('check')) return json(res, there ? 200 : 404, there ? { ok: true } : { error: GONE });
    if (!there) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end(GONE); }
    if (url.searchParams.get('play') && PLAYS.test(f.type || '')) {
      const head = { 'Content-Type': f.type, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline', 'Cache-Control': 'private, max-age=86400', 'Content-Security-Policy': "default-src 'none'; sandbox" };
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || '')); let a = 0, b = st.size - 1;
      if (m && (m[1] || m[2])) {
        if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, st.size - +m[2]);
        if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
        head['Content-Range'] = `bytes ${a}-${b}/${st.size}`;
      }
      res.writeHead(head['Content-Range'] ? 206 : 200, { ...head, 'Content-Length': b - a + 1 });
      const rs = fs.createReadStream(fp, { start: a, end: b }); rs.on('error', () => res.destroy()); res.on('close', () => rs.destroy()); return rs.pipe(res);
    }
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream', 'Content-Length': st.size, 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'private, no-store',
    });
    fs.createReadStream(fp).pipe(res);
  });
}

// ---------- ChrisChat: pictures in rooms, DMs and groups (shown in the chat, not as a file) ----------
const picDir = () => path.join(DATA_DIR, 'pics');
// the file's first bytes decide its type, not what the sender says
function picType(b) {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 6 && b.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
function dropPic(id) {
  if (!id || !pics.has(id)) return;
  pics.delete(id);
  save('pics');
  fs.unlink(path.join(picDir(), id), () => {});
}
// a room was cleared or deleted: everything sent there goes, also what only the archive still named
function dropRoomFiles(room) { for (const [id, p] of [...pics]) if (p.room === room) dropPic(id); for (const [id, f] of [...dmFiles]) if (f.room === room) dropDmFile(id); }
// The oldest messages leave memory 100 at a time and go to the archive (archive.js). Their pictures and files stay until FILES says so. If that can't be saved they stay a while longer.
const TRIM = 100;
function trimOld(kind, key, list, keep) {
  if (list.length < keep + TRIM) return;
  const old = list.slice(0, list.length - keep);
  try { archive.add(kind, key, old); } catch (e) { console.error(`Could not archive old messages: ${e.message}`); if (list.length < keep + 2000) return; }
  list.splice(0, old.length);
}
const picSide = v => Math.max(1, Math.min(20000, Math.round(Number(v)) || 0)) || undefined;

// POST /pic?s=<session>&room=<room> or &to=<friend or group>[&w=&h=&reply=<id>], body = the raw picture (png, jpeg, gif, webp)
function picUpload(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || '');
  if (!s || !s.res) return fail(res, 401, 'You are signed off.');
  const q = url.searchParams, roomName = q.get('room'), to = q.get('to');
  let r = null, c = null;
  if (roomName) {
    r = rooms.get(roomName);
    if (!r || s.room !== r.name) return fail(res, 403, 'Join that room first.');
    if (r.name === REQ_ROOM) return fail(res, 400, `Pictures can’t be sent in ${REQ_ROOM}. Describe it in words instead.`);
  } else {
    c = convOf(s, to);
    if (!c || !c.member) return fail(res, 403, c && c.group ? 'You’re not in that group.' : 'You can only send pictures to friends.');
    if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
  }
  if (warnLevel(s.acc) >= 100) return fail(res, 429, 'Your warning level is 100%. Cool down for a bit.');
  const size = Number(req.headers['content-length']);
  if (!Number.isInteger(size) || size <= 0) return fail(res, 411, 'Empty picture.');
  if (size > PIC_MAX) return fail(res, 413, 'Pictures can be up to 10 MB.');
  s.picTimes = (s.picTimes || []).filter(t => now() - t < 60000);
  if (s.picTimes.length >= 10) return fail(res, 429, 'That’s a lot of pictures. Wait a minute.');
  if ((s.uploads || 0) >= 3) return fail(res, 429, 'Wait for your other pictures to finish sending.');
  const space = takeRoom(s.acc, size); if (space.error) return fail(res, space.code, space.error);
  const no = (code, text) => { space.back(); if (!res.headersSent) fail(res, code, text); };
  s.uploads = (s.uploads || 0) + 1;
  const parts = [];
  let got = 0, done = false;
  const finish = err => {
    if (done) return; done = true;
    s.uploads--;
    if (err) return no(400, err);
    const buf = Buffer.concat(parts), type = picType(buf);
    if (!type) return no(415, 'That isn’t a picture AeroChat can show (PNG, JPEG, GIF or WebP).');
    if (r && !rooms.has(r.name)) return no(404, 'That room is gone.');
    if (r && s.room !== r.name) return no(403, 'You left the room before the picture was sent.');
    fs.mkdirSync(picDir(), { recursive: true });
    const id = rand(12);
    fs.writeFile(path.join(picDir(), id), buf, e => {
      if (e) return no(500, 'Could not save the picture.');
      const w = picSide(q.get('w')), h = picSide(q.get('h'));
      pics.set(id, { from: s.key, ...(r ? { room: r.name } : { conv: c.key }), type, size: got, w, h, ts: now() });
      space.ok();
      save('pics');
      s.picTimes.push(now());
      const pic = { id, w, h };
      if (r) { const m = { from: s.acc.name, text: '', pic, reply: replyTo(r.messages, q.get('reply')), ts: now() }; pushMsg(r.name, m); tellRoom(r, m); }
      else convPush(c, s.acc, { id: rand(8), from: s.acc.name, text: '', ts: now(), pic, reply: replyTo(dms.get(c.key) || [], q.get('reply')) });
      json(res, 200, { id });
    });
  };
  req.on('data', d => {
    if (done) return;
    got += d.length;
    if (got > size || got > PIC_MAX) { finish('The picture was bigger than it said.'); req.destroy(); return; }
    parts.push(d);
  });
  req.on('end', () => finish(got === size ? null : 'The picture stopped early.'));
  req.on('aborted', () => finish('The picture was cancelled.'));
  req.on('error', () => finish('The picture failed to send.'));
}
// Stage 45: the chat's own emoji. POST /emoji?s=<session>&name=<name>, body = a small picture; GET /emoji/<id>?s=<session>
const emojiDir = () => path.join(DATA_DIR, 'emoji');
function emojiUpload(req, res, url) {
  const s = sessions.get(url.searchParams.get('s') || ''), name = String(url.searchParams.get('name') || '').toLowerCase(), size = Number(req.headers['content-length']);
  if (!s || !s.res) return fail(res, 401, 'You are signed off.');
  if (!/^[a-z0-9_]{2,20}$/.test(name)) return fail(res, 400, 'Names are 2 to 20 letters, numbers or _.');
  if (emojis.some(e => e.name === name)) return fail(res, 409, `:${name}: is taken already.`);
  if (emojis.length >= EMOJI_MAX) return fail(res, 400, `There are ${EMOJI_MAX} emoji already. Remove one first.`);
  if (!Number.isInteger(size) || size <= 0 || size > EMOJI_SIZE) return fail(res, 413, 'An emoji can be up to 256 KB.');
  const parts = []; let got = 0;
  req.on('data', d => { got += d.length; if (got > size) return req.destroy(); parts.push(d); });
  req.on('end', () => {
    const buf = Buffer.concat(parts), type = picType(buf); if (got !== size || !type) return fail(res, 415, 'That isn’t a picture AeroChat can show (PNG, JPEG, GIF or WebP).');
    const id = rand(12); fs.mkdirSync(emojiDir(), { recursive: true });
    fs.writeFile(path.join(emojiDir(), id), buf, e => {
      if (e) return fail(res, 500, 'Could not save the emoji.');
      if (emojis.some(x => x.name === name)) { fs.unlink(path.join(emojiDir(), id), () => {}); return fail(res, 409, `:${name}: is taken already.`); }
      emojis.push({ name, id, type, by: s.key }); save('admin');
      for (const x of online()) send(x, 'emojis', { list: emojis });
      json(res, 200, { id });
    });
  });
  req.on('error', () => { if (!res.headersSent) fail(res, 400, 'The picture failed to send.'); });
}
function emojiGet(req, res, url, id) {
  const e = sessions.has(url.searchParams.get('s') || '') && emojis.find(x => x.id === id);
  fs.readFile(e ? path.join(emojiDir(), id) : '', (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': e.type, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" }); res.end(buf);
  });
}
// GET /pic/<id>?s=<session>: shown to people who can read the room or conversation it was sent in
function picGet(req, res, url, id) {
  const s = sessions.get(url.searchParams.get('s') || '');
  const p = /^[0-9a-f]{24}$/.test(id) && pics.get(id);
  let allowed = !!(s && p);
  if (allowed && p.from !== s.key && s.key !== ADMIN) {
    if (p.room) { const r = rooms.get(p.room); allowed = !!r && canEnter(s.key, r); }
    else if (isGroupId(p.conv)) { const g = groups.get(p.conv); allowed = !!g && g.members.includes(s.key); }
    else allowed = String(p.conv).split('|').includes(s.key);
  }
  const fp = allowed && path.join(picDir(), id);
  fs.stat(fp || '', (err, st) => {
    if (!allowed || err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('That picture was removed. The server keeps pictures for a year, or less when it is full.'); }
    res.writeHead(200, {
      'Content-Type': p.type, 'Content-Length': st.size, 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': 'inline',
      'Cache-Control': `private, max-age=${Math.max(0, Math.floor(Math.min(30 * 86400000, p.ts + FILES.pics - now()) / 1000))}, immutable`, // a picture never changes
    });
    fs.createReadStream(fp).pipe(res);
  });
}

// ---------- Stage 38: push notifications (iPhone and Android, web push with our own VAPID key, no packages) ----------
// A phone that turned them on gets a push for a DM, an @mention or a friend request when it isn't looking at the chat.
const b64u = b => Buffer.from(b).toString('base64url');
let VAPID = null;
function vapid() {
  if (VAPID) return VAPID;
  let v = null;
  v = store.read(file('vapid.json')); // a new key would silently cut off every phone, so only on a real first use
  if (!v || !v.jwk) {
    v = { jwk: crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ format: 'jwk' }) };
    fs.writeFileSync(file('vapid.json'), JSON.stringify(v), { mode: 0o600 });
  }
  const pub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(v.jwk.x, 'base64url'), Buffer.from(v.jwk.y, 'base64url')]));
  return (VAPID = { key: crypto.createPrivateKey({ key: v.jwk, format: 'jwk' }), pub });
}
// only the real push services (never an address a member made up: the server would call it)
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const pushEndpointOk = u => typeof u === 'string' && u.length < 700 && (PUSH_HOSTS.test(u) || (!!process.env.AEROCHAT_TEST_SIGNUP && /^http:\/\/127\.0\.0\.1:\d+\//.test(u)));
const hkdf = (ikm, salt, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
// RFC 8291 (aes128gcm) message encryption: only the phone can read it, not Apple or Google
function pushEncrypt(sub, payload, fixed = {}) { // `fixed` (a key pair and salt) only for the RFC's test vector
  const ua = Buffer.from(sub.p256dh, 'base64url'), auth = Buffer.from(sub.auth, 'base64url');
  if (ua.length !== 65 || auth.length !== 16) throw new Error('bad keys');
  const ecdh = fixed.ecdh || crypto.createECDH('prime256v1'); if (!fixed.ecdh) ecdh.generateKeys();
  const asPub = ecdh.getPublicKey();
  const ikm = hkdf(ecdh.computeSecret(ua), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  const salt = fixed.salt || crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hkdf(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPub, body]);
}
function vapidAuth(endpoint) { // RFC 8292
  const v = vapid();
  const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const p = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now() / 1000) + 12 * 3600, sub: 'https://' + (process.env.AEROCHAT_PUBLIC_HOST || 'laptop-4cpp5lrv.tail93f07d.ts.net') }));
  return `vapid t=${h}.${p}.${b64u(crypto.sign('sha256', Buffer.from(h + '.' + p), { key: v.key, dsaEncoding: 'ieee-p1363' }))}, k=${v.pub}`;
}
function pushSend(acc, sub, data) {
  try {
    const body = pushEncrypt(sub, JSON.stringify(data)), u = new URL(sub.endpoint);
    const req = (u.protocol === 'https:' ? https : http).request(u, { method: 'POST', timeout: 10000, headers: {
      Authorization: vapidAuth(sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', 'Content-Length': body.length, TTL: String(data.ttl || 86400), Urgency: 'high' } }, r => {
      r.resume();
      if (r.statusCode === 404 || r.statusCode === 410) { acc.push = (acc.push || []).filter(x => x.endpoint !== sub.endpoint); save('accounts'); } // the phone turned it off or removed the app
      else if (r.statusCode >= 300) console.log(`push to ${u.host} failed: ${r.statusCode}`);
    });
    req.on('error', e => console.log(`push to ${u.host} failed: ${e.message}`));
    req.on('timeout', () => req.destroy());
    req.end(body);
  } catch (e) { console.log('push failed: ' + e.message); }
}
// a session that never reports (the desktop app, a PC browser) counts as looking while connected; a phone reports every 30 s while visible
const looking = x => x.res && !x.idleSince && (x.lookAt === undefined || now() - x.lookAt < 70000);
// Stage 45: a computer reports too, while somebody is using it (push.js). `still` says whether the news is still unread: what an open chat holds back
// then waits, and goes to the phone once nobody is looking any more.
const held = new Map(); // 'person|tag' -> { key, data, still, at }
const HOLD_MAX = 60 * 60000;
function pushTo(key, data, urgent = false, still = null) { // urgent (a raid): a PC that is signed on doesn't hold it back, only a phone that shows the chat right now does
  const a = accounts.get(key), id = key + '|' + data.tag;
  if (!a || !(a.push || []).length) return false;
  if (online().some(x => x.key === key && looking(x) && !(urgent && (x.lookAt === undefined || x.pc)))) { if (still) held.set(id, { key, data, still, at: now() }); return false; }
  held.delete(id);
  for (const sub of a.push.slice()) pushSend(a, sub, data);
  return true;
}
function sendHeld() {
  for (const [id, h] of [...held]) {
    if (now() - h.at > HOLD_MAX || !h.still()) { held.delete(id); continue; }
    if (online().some(x => x.key === h.key && looking(x))) continue;
    held.delete(id); pushTo(h.key, h.data);
  }
}

const online = () => [...sessions.values()].filter(s => s.res);
// Stage 40: one person can be signed on from several devices at once. A session is one device (own room, own voice seat);
// status, away text and rate limits belong to the person (PERSON fields below), and personal news goes to every device (tell).
const devices = key => online().filter(s => s.key === key);
const best = list => list.reduce((a, b) => !!a.idleSince !== !!b.idleSince ? (a.idleSince ? b : a) : (b.usedAt || 0) > (a.usedAt || 0) ? b : a); // the device in use
const sessionOf = key => { const l = devices(key); return l.length ? best(l) : undefined; };
const onePer = list => { const by = new Map(); for (const s of list) by.set(s.key, [...(by.get(s.key) || []), s]); return [...by.values()].map(best); };
const tell = (key, event, data, but = null) => { for (const x of devices(key)) if (x !== but) send(x, event, data); };
function civNotify(k, ev, d) { // the game's news for one player
  tell(k, ev, d);
  if (ev !== 'civ' || d.kind !== 'invasion' || !d.inv) return; // a raid on its way: also to the phone. Pointless once it has landed
  const ms = d.inv.hitAt - now(), mins = Math.max(1, Math.round(ms / 60000));
  pushTo(k, { title: '🚨 Raid incoming!', body: `${d.inv.name} will reach ${d.inv.planetName} in ${mins} minute${mins === 1 ? '' : 's'}. Tap to get ready.`, tag: 'raid:' + d.inv.id, raid: d.inv.planet, ttl: Math.max(60, Math.round(ms / 1000)) }, true);
}
const DEVICES_MAX = 6;
const PERSON = ['status', 'away', 'mood', 'imFrom', 'autoSent', 'msgTimes', 'callRings', 'petTimes', 'picTimes', 'prevTimes', 'ecoSig'];
const persons = new Map(); // key -> the shared fields
function shareFields(s) {
  let p = persons.get(s.key);
  if (!p) persons.set(s.key, p = { imFrom: new Map(), autoSent: new Map(), msgTimes: [] });
  if (!devices(s.key).length) Object.assign(p, { status: 'available', away: '', mood: '' });
  for (const f of PERSON) Object.defineProperty(s, f, { get: () => p[f], set: v => { p[f] = v; }, enumerable: true });
  return s;
}
const visible = s => s.status !== 'invisible';

function personInfo(s) {
  const r = rooms.get(s.room);
  return {
    name: s.acc.name, status: s.status, away: s.away, mood: s.mood, idleSince: s.idleSince,
    warn: warnLevel(s.acc), room: r && !r.private ? r.name : null, icon: iconDesc(s.acc),
  };
}
const everyoneFor = viewer => onePer(online().filter(s => visible(s) || s.key === viewer.key)).map(personInfo);
const petOfPerson = s => {
  const v = petLife.chatView(petLife.tick(eco(s.acc).pet));
  if (v && petLife.on(23)) { const best = petPals(s.acc, eco(s.acc).pet).find(x => x.tier === 'best'); if (best) v.best = best.owner; } // best friends sit together
  return v;
};
const peopleIn = (room, viewer) => onePer(online().filter(s => s.room === room && (visible(s) || s.key === viewer.key))).map(s => ({ ...personInfo(s), pet: petOfPerson(s) }));
const countIn = room => onePer(online().filter(s => s.room === room)).length;
const inRoom = (key, room) => devices(key).some(x => x.room === room);
// Stage 39: what someone hasn't read. acc.roomSeen: room -> when they were last in it; before that, seenBase (their last visit before this existed)
const seenAt = (acc, room) => (acc.roomSeen && acc.roomSeen[room]) || acc.seenBase || acc.created || 0;
function unreadIn(acc, r) {
  const from = seenAt(acc, r.name), me = lower(acc.name), out = []; // newest first, 99 at most
  for (let i = r.messages.length - 1; i >= 0 && out.length < 99; i--) {
    const m = r.messages[i];
    if (m.ts <= from) break;
    if (!m.sys && m.from && lower(m.from) !== me && !blocks(acc, lower(m.from))) out.push(m);
  }
  return out;
}
function sawRoom(acc, room) {
  const r = rooms.get(room); if (!r) return;
  const at = acc.roomSeen = acc.roomSeen || {};
  at[room] = now();
  for (const n of Object.keys(at)) if (!rooms.has(n)) delete at[n];
  save('accounts');
}
const MISSED_AFTER = 30 * 60000; // away at least this long: the "What you missed" window
function missedFor(acc) {
  if (!acc.lastSeen || now() - acc.lastSeen < MISSED_AFTER) return null;
  const list = [...rooms.values()].filter(r => canEnter(lower(acc.name), r)).map(r => ({ r, un: unreadIn(acc, r) })).filter(x => x.un.length)
    .map(({ r, un }) => ({ name: r.name, n: un.length, last: { from: un[0].from, text: String(un[0].text || (un[0].pic ? '🖼 a picture' : un[0].file ? '📎 ' + un[0].file.name : '')).slice(0, 120), ts: un[0].ts } }))
    .sort((x, y) => y.last.ts - x.last.ts);
  return list.length ? { since: acc.lastSeen, rooms: list } : null;
}
// A room message reaches people who aren't in that room: a count in their room list, and a push on their phone,
// unless they chose otherwise for that room (settings.roomNotify: 'pc', 'mentions' or 'none'; 'all' and the older 'phone' are the same)
const roomPushAt = new Map(); // 'room|key' -> last push, so a busy room buzzes once a minute
const ROOM_PUSH_MS = 60000;
const roomMode = (acc, room) => (acc.settings && acc.settings.roomNotify && acc.settings.roomNotify[lower(room)]) || 'all';
// Stage 46: the newest line of a chat, for the phone's list of chats
function lineOf(m) {
  const secs = m.file && m.file.secs ? `, ${Math.floor(m.file.secs / 60)}:${String(Math.floor(m.file.secs % 60)).padStart(2, '0')}` : '';
  return { from: m.from, ts: m.ts, text: m.call ? `${m.call.missed ? 'Missed ' : ''}${m.call.video ? (m.call.missed ? 'video' : 'Video') : m.call.missed ? 'voice' : 'Voice'} call` : m.poll ? 'Poll: ' + String(m.poll.q).slice(0, 100)
    : m.pic ? 'Photo' : m.file ? (m.file.kind === 'voice' ? 'Voice message' + secs : m.file.kind === 'video' ? 'Video' : 'File: ' + m.file.name) : String(m.text || '').slice(0, 160) };
}
function lastLine(L, acc) { // not the "entered the room" lines (a group's own lines do count: a new group belongs on top), and nothing from people they blocked
  for (let i = L.length - 1; i >= 0; i--) if ((!L[i].sys || L[i].sys === 'group') && !blocks(acc, lower(L[i].from))) return lineOf(L[i]);
  return undefined;
}
function tellRoom(r, msg) {
  const from = lower(msg.from), last = lineOf(msg);
  for (const x of online()) if (canEnter(x.key, r) && !inRoom(x.key, r.name) && !blocks(x.acc, from)) send(x, 'unread', { room: r.name, last });
  const named = new Set((msg.mentions || []).map(lower));
  for (const [k, a] of accounts) {
    if (k === from || named.has(k) || !(a.push || []).length || !['all', 'phone'].includes(roomMode(a, r.name)) || !canEnter(k, r) || a.banned || blocks(a, from)) continue;
    const id = r.name + '|' + k;
    if (now() - (roomPushAt.get(id) || 0) < ROOM_PUSH_MS) continue;
    const at = now(), still = () => rooms.has(r.name) && !devices(k).some(x => x.room === r.name && x.lookAt > at) && (inRoom(k, r.name) || unreadIn(a, r).length > 0);
    if (pushTo(k, { title: r.name, body: `${msg.from} ${msg.pic ? 'sent a picture' : msg.file ? 'sent ' + FILE_WORD[msg.file.kind || 'file'] : 'wrote'} in ${r.name}`, tag: 'room:' + r.name, room: r.name }, false, still)) roomPushAt.set(id, now());
  }
}
function roomsFor(viewer) {
  return [...rooms.values()].filter(r => canEnter(viewer.key, r)).map(r => ({
    name: r.name, topic: r.topic, private: r.private,
    mine: r.owner === viewer.key || undefined, mentions: (viewer.acc.mentions && viewer.acc.mentions[r.name]) || undefined,
    unread: !inRoom(viewer.key, r.name) && unreadIn(viewer.acc, r).length || undefined,
    count: onePer(online().filter(s => s.room === r.name && visible(s))).length, cap: ROOM_CAP, voice: voiceIn(r.name).length || undefined,
    pending: r.name === REQ_ROOM && viewer.key === ADMIN ? (r.messages.filter(m => m.req === 'open').length || undefined) : undefined,
  }));
}

const CALL_KINDS = ['ring', 'accept', 'decline', 'busy', 'hangup', 'offer', 'answer', 'ice', 'screen', 'restart'];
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
const voiceView = room => voiceIn(room).map(x => ({ name: x.acc.name, muted: !!x.vmuted, screen: !!x.vscreen, cam: !!x.vcam, deaf: !!x.vdeaf }));
// Stage 45: a room's own people, or a group's: s.voice is a room name or a group id ('g:...')
const gcalls = new Map(); // group id -> { by, at, t }: a group call that is still ringing the others
function voiceTell(room) {
  const list = voiceView(room);
  if (isGroupId(room)) { const g = groups.get(room); if (!list.length) stopGroupRing(room); for (const k of g ? g.members : []) tell(k, 'voice', { room, list }); return; }
  for (const x of online()) if (x.voice === room || x.room === room) send(x, 'voice', { room, list });
}
function leaveVoice(s, quiet) {
  clearTimeout(s.voiceDropT); s.voiceDropT = null;
  const room = s.voice;
  if (!room) return;
  s.voice = null; s.vmuted = s.vscreen = s.vcam = s.vdeaf = false;
  send(s, 'voice', { room, list: voiceView(room), left: true });
  voiceTell(room);
  tidyRoom(room);
  if (!quiet) refresh();
}
// Stage 45: a room a member made stays, with its history, when everybody steps out. Only one nobody ever wrote in goes away by itself
function tidyRoom(name) {
  const r = rooms.get(name);
  if (!r || DEFAULT_ROOMS.includes(name) || r.perm || countIn(name) || voiceIn(name).length) return;
  if (r.messages.some(m => !m.sys) || archive.has('room', name) || (r.members || []).length > 1) return;
  deleteRoom(r);
}
function deleteRoom(r) {
  const room = r.name; dropRoomFiles(room); archive.drop('room', room); rooms.delete(room); dropMentions(room); save('rooms');
  for (const k of [...threads.keys()]) if (k.startsWith(room + '|')) { threads.delete(k); save('threads'); }
}
// A group call rings everybody else in the group: on their screens, and on their phones every few seconds until they answer or it is over
function ringGroup(g, s) {
  stopGroupRing(g.id);
  const at = now(), C = { by: s.key, at, no: new Set() }; gcalls.set(g.id, C);
  const buzz = () => {
    if (gcalls.get(g.id) !== C) return; if (now() - at > CALL_RING) return stopGroupRing(g.id);
    for (const k of g.members) if (k !== s.key && !C.no.has(k) && !blocks(accounts.get(k) || {}, s.key) && !voiceIn(g.id).some(x => x.key === k))
      pushTo(k, { title: `📞 ${g.name || 'Group call'}`, body: `${s.acc.name} is calling the group`, tag: 'call:' + g.id, dm: g.id, call: true, ttl: 30 });
  };
  for (const k of g.members) if (k !== s.key && !blocks(accounts.get(k) || {}, s.key)) tell(k, 'gcall', { with: g.id, from: s.acc.name, ms: CALL_RING });
  buzz(); C.t = setInterval(buzz, RING_EVERY); C.t.unref();
}
function stopGroupRing(id) { const C = gcalls.get(id); if (C) { clearInterval(C.t); gcalls.delete(id); } }
const RING_EVERY = Number(process.env.AEROCHAT_RING_MS) || 7000; // how often a phone buzzes again while it is being called
function send(s, event, data) { if (s.res) s.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function refresh() {
  for (const s of online()) {
    send(s, 'buddies', { list: everyoneFor(s) });
    send(s, 'rooms', { list: roomsFor(s) });
    if (s.room) send(s, 'people', { room: s.room, list: peopleIn(s.room, s) });
  }
}
// ---------- pet friends (stage 23 in pet.js) ----------
const petsMeetOk = (a, ka, b, kb) => a && b && a !== b && !blocks(a, kb) && !blocks(b, ka);
function petPals(acc, pet) { // this pet's friends, closest first, with who they belong to
  const me = lower(acc.name);
  return [...(pet.life.pals || [])].sort((a, b) => b.n - a.n).map(p => {
    const o = accounts.get(p.k); if (!o || !petsMeetOk(acc, me, o, p.k)) return null;
    const q = eco(o).pet, tier = petLife.palOf(pet, me, q, p.k);
    return tier === 'friend' || tier === 'best' ? { owner: o.name, pet: q.name, tier } : null;
  }).filter(Boolean);
}
const alongOk = (acc, k) => { const o = accounts.get(k), me = lower(acc.name); return petsMeetOk(acc, me, o, k) && isFriend(acc, k) && isFriend(o, me) && petLife.mayJoin(eco(acc).pet, k) && petLife.mayJoin(eco(o).pet, me); };
function petFriends(acc, pet, care) { // names for the owner's card
  care.pals = petPals(acc, pet).slice(0, 8);
  care.asks = (pet.asks || []).filter(k => accounts.has(k) && isFriend(acc, k) && !blocks(acc, k)).map(k => ({ owner: nameOf(k), pet: eco(accounts.get(k)).pet.name }));
  if (care.asks.length && care.stage !== 'egg' && !care.dead) care.alerts = ['note'];
  care.along = (pet.along || []).filter(k => alongOk(acc, k)).map(k => { const q = petLife.tick(eco(accounts.get(k)).pet); return { owner: nameOf(k), pet: q.name, why: petLife.canGo(q, now()) }; });
  if (petLife.on(24)) {
    care.eggAsks = (pet.eggAsks || []).filter(k => accounts.has(k) && petsMeetOk(acc, lower(acc.name), accounts.get(k), k)).map(k => ({ owner: nameOf(k), pet: eco(accounts.get(k)).pet.name }));
    if (care.eggAsks.length && care.stage !== 'egg' && !care.dead) care.alerts = ['note'];
  }
}
let roomTime = { day: '', min: new Map() }; // minutes two people's pets sat in one room today; memory only
function petsMeet(list) {
  const day = dayKey(new Date());
  if (roomTime.day !== day) roomTime = { day, min: new Map() };
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], id = [a.key, b.key].sort().join('|'), n = (roomTime.min.get(id) || 0) + 1;
    if (!petsMeetOk(a.acc, a.key, b.acc, b.key)) continue;
    roomTime.min.set(id, n);
    if (n !== petLife.CFG.pal.roomMin) continue;
    const pa = eco(a.acc).pet, pb = eco(b.acc).pet;
    petLife.meet(pa, a.key, pb, b.key, now());
    for (const [x, px, y, py] of [[a, pa, b, pb], [b, pb, a, pa]]) { // a friend's pet may bring something
      const g = petLife.giftFrom(px, x.key, px.name, py, y.key, { t: now() });
      if (g) { petEvent(y, { do: 'gift', by: x.acc.name, pet: px.name, icon: g.icon, sticker: g.name }, x); tell(y.key, 'eco', ecoView(y.acc)); }
    }
    petLooks(a); petLooks(b);
  }
}

// ---------- pets in the chat (stage 22) ----------
// One small event to the room: { name: whose pet, do: 'look' | 'say' | 'greet' | 'pat' | 'snack', ... }. Never a line in the message log.
function petEvent(s, data, by = null) {
  if (!s.room) return;
  for (const x of online()) {
    if (x.room !== s.room || !(visible(s) || x.key === s.key)) continue;
    if (x.key !== s.key && blocks(x.acc, s.key)) continue;
    if (by && x.key !== by.key && (blocks(x.acc, by.key) || !(visible(by) || x.key === s.key))) continue;
    send(x, 'pet', { room: s.room, name: s.acc.name, ...data });
  }
}
function petLooks(s) { // tell the room when the pet looks different (mood, hat, name, asleep)
  if (!petLife.on(22)) return;
  const pet = petOfPerson(s), sig = JSON.stringify(pet);
  for (const x of devices(s.key)) if (x.petLook !== sig) { x.petLook = sig; petEvent(x, { do: 'look', pet }); }
  s.petLook = sig;
}
const petActive = s => s.status !== 'away' && (!s.idleSince || devices(s.key).some(x => !x.idleSince));
function petGreets(s) { // someone came in: the pets they pat most say hello, and their own pet greets its best friend here
  if (!petLife.on(22) || !visible(s)) return;
  const here = onePer(online().filter(x => x.key !== s.key && x.room === s.room && visible(x)));
  const hello = (x, who) => {
    const pet = eco(x.acc).pet;
    if (!petActive(x) || !petLife.canTalk(pet) || now() - (x.petGreet || 0) < 5 * 60000) return;
    x.petGreet = now();
    petEvent(x, { do: 'greet', by: who.acc.name, line: petLife.greetLine(pet, who.acc.name) }, who);
  };
  const keys = new Set([s.key, ...here.map(x => x.key)]);
  const top = x => petLife.favoriteOf(eco(x.acc).pet, [...keys].filter(k => k !== x.key && accounts.has(k) && !blocks(x.acc, k) && !blocks(accounts.get(k), x.key)));
  for (const x of here) if (top(x) === s.key) hello(x, s);
  const mine = top(s), friend = here.find(x => x.key === mine);
  if (friend) hello(s, friend);
}
function petMinute() { // once a minute: needs, the one note a day, and now and then a line from one pet per room
  const talk = new Map(), rooms22 = new Map(), notes = new Map();
  const add = (map, s) => { const l = map.get(s.room) || []; if (!l.some(x => x.key === s.key)) map.set(s.room, [...l, s]); }; // a pet counts once per room
  for (const s of online()) {
    const e = eco(s.acc);
    if (petActive(s)) petLife.up(e.pet, now(), 6 * 60000); // awake while its person is here, also in the evening
    petLife.tick(e.pet);
    if (!notes.has(s.key)) notes.set(s.key, petLife.on(22) && petActive(s) ? petLife.notice(e.pet) : null);
    const fresh = notes.get(s.key);
    const v = petLife.view(e.pet), sig = [v.mood, v.stage, v.alerts.join(','), !!v.dead, v.poops, v.surprise, !!v.trip, v.back].join('|');
    if (fresh || (s.petSig !== undefined && s.petSig !== sig)) send(s, 'eco', ecoView(s.acc));
    s.petSig = sig;
    petLooks(s);
    if (petLife.on(23) && s.room && visible(s) && petActive(s) && !v.trip && !v.dead && v.stage !== 'egg') add(rooms22, s);
    if (s.room && visible(s) && petActive(s) && petLife.canTalk(e.pet)) add(talk, s);
  }
  for (const list of rooms22.values()) petsMeet(list);
  for (const list of talk.values()) if (Math.random() < 0.25) { const s = pick(list); petEvent(s, { do: 'say', line: petLife.sayLine(eco(s.acc).pet) }); }
  roomPetMinute();
  if (online().length) save('accounts');
}

// ---------- the room pet in the Lobby (stage 23): anyone can feed it and play with it, and it remembers who helped ----------
const PET_ROOM = 'Lobby';
function roomPetGet() { if (!roomPet) roomPet = petLife.roomNew(now()); return petLife.roomTick(roomPet, now()); }
function roomPetSend(extra = {}, only = null) {
  if (!petLife.on(24)) return;
  const R = roomPetGet();
  for (const x of only ? [only] : online()) if (x.room === PET_ROOM) send(x, 'roompet', { ...petLife.roomView(R, x.key), ...extra });
}
function roomPetMinute() {
  if (!petLife.on(24)) return;
  const R = roomPetGet(), here = onePer(online().filter(x => x.room === PET_ROOM && visible(x) && petActive(x))), was = [R.sick, R.food < 30, R.fun < 30, R.page.length].join();
  for (const x of here) petLife.roomSeen(R, x.key);
  const line = here.length && Math.random() < .15 ? petLife.roomLine(R, here.map(x => ({ key: x.key, name: x.acc.name }))) : '';
  if (line || was !== [R.sick, R.food < 30, R.fun < 30, R.page.length].join()) roomPetSend(line ? { say: line } : {});
  save('roompet');
}

// ---------- pet races (stage 23): /race to start or join, /cheer Name. The server decides the result before anyone sees it run. ----------
const races = new Map(); // room -> { by, until, racers: [key], cheers: Map(racer -> Set(cheerer)), cheered: Set, run }
function raceSend(room, data) { for (const x of online()) if (x.room === room) send(x, 'race', { room, ...data }); }
const raceList = R => R.racers.map(k => { const x = sessionOf(k); return { name: nameOf(k), pet: x ? petOfPerson(x) : null, cheers: (R.cheers.get(k) || new Set()).size }; });
function raceCmd(s, cmd, rest) { // returns '' or why not; nothing goes into the message log
  const room = s.room, R = races.get(room), C = petLife.CFG.race;
  if (!visible(s)) return 'Races can’t see you while you’re invisible.';
  if (cmd === 'cheer') {
    if (!R || R.run) return R ? 'The pets are already running. Watch!' : 'There’s no race to cheer for. Type /race to start one!';
    const k = R.racers.find(x => lower(nameOf(x)) === lower(clean(rest, 20)) || lower(eco(accounts.get(x)).pet.name) === lower(clean(rest, 20)));
    if (!k) return `Cheer for someone in the race: ${R.racers.map(nameOf).join(', ')}.`;
    if (k === s.key) return 'Cheer for someone else’s pet!';
    if (blocks(s.acc, k) || blocks(accounts.get(k), s.key)) return 'You can’t cheer for that pet.';
    if (R.cheered.has(s.key)) return 'You already cheered in this race.';
    R.cheered.add(s.key); if (!R.cheers.has(k)) R.cheers.set(k, new Set()); R.cheers.get(k).add(s.key);
    raceSend(room, { phase: 'open', by: nameOf(R.by), until: R.until, racers: raceList(R), cheer: { by: s.acc.name, for: nameOf(k) } });
    return '';
  }
  const why = petLife.canRace(petLife.tick(eco(s.acc).pet), now()); if (why) return why;
  if (R && R.run) return 'A race is on right now. Watch, and start the next one after it!';
  if (R) {
    if (R.racers.includes(s.key)) return 'Your pet is already at the start line.';
    if (R.racers.length >= C.max) return `The race is full (${C.max} pets).`;
    if (R.racers.some(k => !petsMeetOk(s.acc, s.key, accounts.get(k), k))) return 'You can’t join this race.';
    R.racers.push(s.key);
  } else {
    races.set(room, { by: s.key, until: now() + C.joinSec * 1000, racers: [s.key], cheers: new Map(), cheered: new Set(), run: false });
    setTimeout(() => raceStart(room), C.joinSec * 1000).unref();
  }
  const N = races.get(room);
  raceSend(room, { phase: 'open', by: nameOf(N.by), until: N.until, racers: raceList(N), joined: s.acc.name });
  return '';
}
function raceStart(room) {
  const R = races.get(room); if (!R) return;
  const C = petLife.CFG.race;
  R.racers = R.racers.filter(k => { const x = sessionOf(k); return x && inRoom(k, room) && !petLife.canRace(petLife.tick(eco(x.acc).pet), now()); });
  if (R.racers.length < C.min) { races.delete(room); return raceSend(room, { phase: 'off', text: 'Not enough pets came to the start line. Type /race to try again!' }); }
  R.run = true;
  const res = petLife.race(R.racers.map(k => ({ k, pet: eco(accounts.get(k)).pet, cheers: (R.cheers.get(k) || new Set()).size })));
  let prize = 0;
  res.forEach((r, i) => { const e = eco(accounts.get(r.k)), n = petLife.raceDone(e.pet, i, now(), b => { e.points += b; }); if (i === 0) prize = n; });
  save('accounts');
  const order = res.map(r => ({ name: nameOf(r.k), pet: (() => { const x = sessionOf(r.k); return x ? petOfPerson(x) : null; })(), ms: r.ms, cheers: (R.cheers.get(r.k) || new Set()).size }));
  raceSend(room, { phase: 'run', racers: order, ms: C.runSec * 1000, winner: order[0].name, prize });
  setTimeout(() => {
    races.delete(room);
    raceSend(room, { phase: 'done', winner: order[0].name, pet: order[0].pet ? order[0].pet.name : '', prize, order: order.map(o => o.name) });
    for (const r of res) { const x = sessionOf(r.k); if (x) { tell(r.k, 'eco', ecoView(x.acc)); petLooks(x); } }
  }, C.runSec * 1000 + 1500).unref();
}
function pushMsg(roomName, msg) {
  const r = rooms.get(roomName);
  if (!r) return;
  if (!msg.id) msg.id = rand(6);
  r.messages.push(msg);
  trimOld('room', roomName, r.messages, ROOM_KEEP);
  save('rooms');
  for (const s of online()) if (s.room === roomName) send(s, 'msg', { room: roomName, ...msg });
}
const LEAVE_GRACE = Number(process.env.AEROCHAT_LEAVE_GRACE_MS) || 3 * 60 * 1000;
const leaveWait = new Map(); // 'room|key' -> timer for a delayed 'left' notice
function leaveRoom(s) {
  const old = s.room;
  if (!old) return;
  s.room = null;
  sawRoom(s.acc, old);
  if (visible(s) && old !== REQ_ROOM) { // the 'left' notice waits LEAVE_GRACE: a quick reconnect shows neither left nor entered
    const k = old + '|' + s.key, name = s.acc.name;
    clearTimeout(leaveWait.get(k));
    leaveWait.set(k, setTimeout(() => {
      leaveWait.delete(k);
      if (rooms.has(old) && !online().some(x => x.key === s.key && x.room === old)) pushMsg(old, { sys: 'leave', from: name, ts: now() });
    }, LEAVE_GRACE).unref());
  }
  tidyRoom(old);
}
function enterRoom(s, name) {
  if (s.room === name) return;
  leaveRoom(s);
  s.room = name;
  const r = rooms.get(name), seen = seenAt(s.acc, name); // what came after this gets the "new messages" line
  sawRoom(s.acc, name);
  if (s.acc.mentions && s.acc.mentions[name]) { delete s.acc.mentions[name]; save('accounts'); }
  send(s, 'room', { room: name, topic: r.topic, private: r.private, history: r.messages.slice(-MAX_HISTORY), more: r.messages.length > MAX_HISTORY || archive.has('room', name), seen, mine: r.owner === s.key || undefined, pins: r.pins || [], canPin: !!canPin(s, r), voice: voiceView(name), pending: pendingFor(s, r) });
  const lk = name + '|' + s.key;
  if (leaveWait.has(lk)) { clearTimeout(leaveWait.get(lk)); leaveWait.delete(lk); } // back within the grace: no left/entered lines
  else if (visible(s) && name !== REQ_ROOM && !online().some(x => x !== s && x.key === s.key && x.room === name)) pushMsg(name, { sys: 'join', from: s.acc.name, ts: now() });
  refresh();
  s.petLook = JSON.stringify(petOfPerson(s)); // what the room has just been told
  petGreets(s);
  if (name === PET_ROOM) roomPetSend({}, s);
  const R = races.get(name); if (R && !R.run) send(s, 'race', { room: name, phase: 'open', by: nameOf(R.by), until: R.until, racers: raceList(R) });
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
function readBody(req, res, cb, limit = 4096) {
  let body = '';
  req.setEncoding('utf8'); // whole characters: an emoji can arrive split over two pieces
  req.on('data', d => { body += d; if (body.length > limit) req.destroy(); });
  req.on('end', async () => {
    let v = null; try { v = JSON.parse(body); } catch { /* cb gets null */ }
    try { await cb(v); }
    catch (e) { // a bug in one request: logged with its cause, and only that request fails
      console.error(`request failed (${String(v && v.type || req.url).slice(0, 40).replace(/[^\w./-]/g, '')}): ${e.stack}`);
      if (!res.headersSent) fail(res, 500, 'Something went wrong on the server. Try again.'); else res.end();
    }
  });
}
const json = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };
const fail = (res, code, error) => json(res, code, { error });

const INDEX = path.join(__dirname, 'public', 'index.html');

function login(req, res) {
  readBody(req, res, async body => {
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
      if (!pwLenOk(pw)) return fail(res, 400, PW_RULE);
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
      const salt = rand(16), hash = await hashPw(pw, salt);
      if (accounts.has(key)) return fail(res, 409, 'That screen name is already taken. Try another!'); // someone was faster
      if (accounts.size > 0 && !invite && !TEST_SIGNUP) return fail(res, 403, 'You need an invite code from a member to get a screen name.');
      acc = {
        name, salt, hash, created: now(), lastSeen: now(),
        profile: '', icon: { type: 'emoji', emoji: pick(STARTER_ICONS), bg: pick(STARTER_BGS) },
        settings: {}, offline: [], remember: [], warn: 0, warnTs: 0,
        invitedBy: invite ? invite.by : '',
      };
      accounts.set(key, acc);
      save('accounts');
    } else {
      if (!acc) return fail(res, 404, 'No member has that screen name. Click "Get a Screen Name" to make it yours.');
      // every try counts before it is checked, so many at once can't slip past the limit; a good one clears the count
      const f = loginFails.get(key) || { n: 0, until: 0 };
      f.n++; if (f.n >= 5) { f.until = now() + 60000; f.n = 0; }
      loginFails.set(key, f);
      let ok = false;
      if (body.reset) { // the admin gave out a one-day code: pick a new password with it
        const pw = String(body.password || '');
        if (!acc.reset || acc.reset.until < now() || acc.reset.h !== sha(normCode(body.reset))) return fail(res, 401, 'That reset code isn’t right, or it is more than a day old. Ask the admin for a new one.');
        if (!pwLenOk(pw)) { loginFails.delete(key); return fail(res, 400, PW_RULE); }
        delete acc.reset; // once only, also when two tries arrive together
        await setPw(acc, pw);
        signOutAll(acc, 'Your password was reset. Please sign on with the new one.');
        ok = true;
      } else if (body.rememberToken) ok = rememberOk(acc, body.rememberToken);
      else ok = await pwOk(acc, body.password || '');
      if (!ok) {
        return fail(res, 401, body.rememberToken ? 'Your saved sign-on expired. Please type your password.' : 'Incorrect password.');
      }
      loginFails.delete(key);
      if (acc.banned) return fail(res, 403, `This screen name is banned${acc.banned.reason ? ': ' + acc.banned.reason : '.'}`);
    }

    const token = rand();
    sessions.set(token, shareFields({ token, key, acc, res: null, room: null, idleSince: null, signOnAt: 0, made: now(), usedAt: now() }));
    let remember = null;
    if (body.remember) {
      remember = rand();
      acc.remember = [...(acc.remember || []).slice(-9), sha(remember)];
      acc.rememberAt = Object.fromEntries(acc.remember.map(h => [h, (acc.rememberAt || {})[h] || now()]));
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
  const others = devices(s.key).sort((a, b) => b.usedAt - a.usedAt);
  s.usedAt = now();
  for (const other of others.slice(DEVICES_MAX - 1)) {     // more than DEVICES_MAX devices: the one not used for longest goes
    send(other, 'kicked', { reason: `You signed on from more than ${DEVICES_MAX} devices, so this one was signed off.` });
    const old = other.res;
    other.kicked = true;
    other.res = null;
    old.end();
    leaveVoice(other, true);
    leaveRoom(other);
    sessions.delete(other.token);
  }
  s.res = res;
  if (!s.signOnAt) s.signOnAt = now();
  const acc = s.acc;
  if (!acc.seenBase) acc.seenBase = acc.lastSeen || now();
  const missed = others.length ? null : missedFor(acc); // before entering a room marks it as read
  galaxyRefund(acc); // Stage 35: before the What's new list, so the note can say how much
  petLife.up(petLife.tick(eco(acc).pet), now(), 6 * 60000); // its person is here
  send(s, 'hello', {
    now: now(),
    ice: iceServers(s), voice: s.voice || null,
    roles: rolesView(),
    me: { name: acc.name, admin: s.key === ADMIN, role: roleOf(s.key), created: acc.created, profile: acc.profile, icon: iconDesc(acc), settings: acc.settings || {}, warn: warnLevel(acc), eco: ecoView(acc) },
    shop: SHOP, petCat: petLife.on(22) ? petLife.CATALOG : null,
    friends: friendsView(acc),
    whatsNew: unseenNews(acc),
    layout: layout.on,
    galaxyOff: shelf.galaxy,
    cats: catsView(), emojis, gifs: !!GIF_KEY,
    gvoice: Object.fromEntries([...groups.values()].filter(g => g.members.includes(s.key) && voiceIn(g.id).length).map(g => [g.id, voiceView(g.id)])),
    missed, nights: nightsFor(s.key),
    mine: { status: s.status, away: s.away, mood: s.mood, others: others.length },
  });
  const target = s.room && rooms.has(s.room) && countIn(s.room) < ROOM_CAP && canEnter(s.key, rooms.get(s.room)) && !kickedFrom(s, rooms.get(s.room)) ? s.room : pickLobby(s);
  s.room = null;
  enterRoom(s, target);
  for (const [id, C] of callLog) if (C.to === s.key && !C.live && now() - C.at < CALL_RING - 5000 && sessionOf(C.from)) send(s, 'call', { from: nameOf(C.from), kind: 'ring', id, data: C.video ? { video: true } : undefined }); // somebody is calling right now
  for (const [id, C] of gcalls) { const g = groups.get(id); if (g && g.members.includes(s.key) && C.by !== s.key && !C.no.has(s.key) && !voiceIn(id).some(x => x.key === s.key)) send(s, 'gcall', { with: id, from: nameOf(C.by), ms: CALL_RING - (now() - C.at) }); }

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

const ECO_API = /^(?!civ\.|say$|typing$|im$|imtyping$|dmtyping$|dm$|dmhist$|dmread$|roomhist$|roompeople$|gcall$|gif$|emoji$|idle$|push$|room$|call$|voice$|info$|directory$|status$|settings$|preview$)/;
// Calls between friends are kept in their DMs, and a friend whose app is closed is rung by a notification: opening the app in time shows the call
const callLog = new Map(); // call id -> { from, to (lower names), at: when it rang, live: when it was answered }
const CALL_RING = 45000;
function logCall(id, end) { // end: 'missed', 'declined' or 'ended'. One line per call, the first ending counts
  const C = callLog.get(id); if (!C) return; callLog.delete(id);
  const a = accounts.get(C.from); if (!a || !accounts.has(C.to) || !isFriend(a, C.to)) return;
  const c = convOf({ key: C.from, acc: a }, C.to); if (!c || c.blocked || !c.member) return;
  convPush(c, a, { id: rand(8), from: a.name, text: '', ts: now(), call: { ...(C.video ? { video: true } : {}), ...(C.live ? { secs: Math.max(1, Math.round((now() - C.live) / 1000)) } : { [end === 'declined' ? 'declined' : 'missed']: true }) } });
}
setInterval(() => { for (const [id, C] of callLog) if (!C.live && now() - C.at > CALL_RING + 15000) logCall(id, 'missed'); else if (C.live && now() - C.live > 86400000) callLog.delete(id); }, 15000).unref();
// Stage 45: a phone buzzes again every few seconds for as long as the call rings
function ringPhone(key, from, id, video) {
  const buzz = () => pushTo(key, { title: `📞 ${from.name}`, body: video ? 'is video calling you' : 'is calling you', tag: 'call:' + lower(from.name), dm: from.name, call: true, ttl: 30 });
  buzz(); const t = setInterval(() => { const C = callLog.get(id); if (!C || C.live || now() - C.at > CALL_RING - 5000) return clearInterval(t); buzz(); }, RING_EVERY); t.unref();
}
const swapped = new Set(); // calls taken back because both called at once: on a slow connection the call itself can arrive after that
const calls = new Map(); // call id -> { person: the device they are using for this call }
// Stage 45: a page that heard nothing back sends the same message again, with the same number (cid): it counts once
const sentIds = new Set();
const sentBefore = (key, cid) => !!cid && sentIds.has(key + ' ' + String(cid).slice(0, 40));
function sentNow(key, cid) { if (!cid) return; sentIds.add(key + ' ' + String(cid).slice(0, 40)); if (sentIds.size > 2000) sentIds.delete(sentIds.values().next().value); }
function api(req, res) {
  readBody(req, res, async body => {
    const s = body && sessions.get(body.s);
    if (!s || (!s.res && body.type !== 'signoff')) return fail(res, 401, 'You are signed off.');
    const acc = s.acc;
    const ok = () => { res.writeHead(204); res.end(); };
    if (!['idle', 'push', 'dmread', 'signoff'].includes(body.type)) s.usedAt = now();
    if (ECO_API.test(body.type)) res.on('finish', () => { // points and pet changed here: the person's other devices show it too
      const sig = JSON.stringify(eco(acc)); if (s.ecoSig !== sig) { s.ecoSig = sig; tell(s.key, 'eco', ecoView(acc), s); }
    });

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
      case 'whatsnew.seen': { // the What's new window was shown: don't show these notes again
        if (WHATS_NEW.length && acc.newsSeen !== WHATS_NEW[0].id) { acc.newsSeen = WHATS_NEW[0].id; save('accounts'); }
        if (layout.on && !acc.layoutSeen) { acc.layoutSeen = true; save('accounts'); }
        return ok();
      }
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
        const room = body.room === REQ_ROOM ? REQ_ROOM : s.room; // stage 35: the Requests window posts from whatever room you are in
        if (!text || !room) return ok();
        if (sentBefore(s.key, body.cid)) return ok();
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
        const roll = room === s.room && /^\/\/roll\b(.*)$/i.exec(text);
        if (roll) {
          const dice = Math.min(15, Math.max(1, Number((/-dice\s*(\d+)/i.exec(roll[1]) || [])[1]) || 2));
          const sides = Math.min(999, Math.max(2, Number((/-sides\s*(\d+)/i.exec(roll[1]) || [])[1]) || 6));
          const results = Array.from({ length: dice }, () => 1 + crypto.randomInt(sides));
          pushMsg(s.room, { sys: 'roll', from: acc.name, text: `rolled ${dice} ${sides}-sided ${dice === 1 ? 'die' : 'dice'}: ${results.join(' ')}`, ts: now() });
          return ok();
        }
        const rc = room === s.room && petLife.on(24) && /^\/(race|cheer)\b\s*(.*)$/i.exec(text);
        if (rc) { const why = raceCmd(s, rc[1].toLowerCase(), rc[2]); return why ? fail(res, 400, why) : ok(); }
        const me = /^\/me\s+/i.test(text);
        const men = findMentions(text), r = rooms.get(room);
        const msg = { from: acc.name, text: me ? text.replace(/^\/me\s+/i, '') : text, style: cleanStyle(body.style), me: me || undefined, reply: replyTo(r.messages, body.reply), ts: now() };
        if (men.names.length) msg.mentions = men.names;
        if (men.room && canPingRoom(s, r)) msg.atRoom = true;
        const isReq = room === REQ_ROOM && s.key !== ADMIN && !me;
        if (isReq) {
          if (r.messages.filter(m => m.req === 'open' && lower(m.from) === s.key).length >= REQ_MAX) return fail(res, 429, `You have ${REQ_MAX} requests waiting. Wait for the admin to look at them.`);
          msg.req = 'open';
        }
        pushMsg(room, msg); sentNow(s.key, body.cid);
        tellRoom(r, msg);
        petLife.chatted(petLife.tick(eco(acc).pet)); // talking together counts for how it grows up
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
          if ([...rooms.values()].filter(x => x.owner === s.key && !x.perm).length >= 10) return fail(res, 400, 'You have 10 rooms already. Delete one first (right-click it in the room list).');
          r = { name, topic: '', private: !!body.private, messages: [], owner: s.key, ...(body.private ? { members: [s.key] } : {}) };
          rooms.set(name, r);
          save('rooms');
        } else if (!canEnter(s.key, r)) {
          return fail(res, 403, `"${r.name}" is a private room. Ask somebody in it for an invite.`);
        } else if (r.name !== s.room && kickedFrom(s, r)) {
          return fail(res, 403, `You were removed from "${r.name}". Try again in a minute.`);
        } else if (r.name !== s.room && countIn(r.name) >= ROOM_CAP) {
          return fail(res, 409, `"${r.name}" is full (${ROOM_CAP} people). Try another room!`);
        }
        enterRoom(s, r.name);
        return ok();
      }
      case 'roomhist': { // Stage 45: older messages of the room you are in
        const r = rooms.get(s.room); if (!r) return fail(res, 404, 'You are not in a room.');
        if (s.paging) return fail(res, 429, 'One moment.');
        s.paging = true;
        try { return json(res, 200, await olderPage('room', r.name, r.messages, String(body.before || ''), Number(body.ts) || 0)); } finally { s.paging = false; }
      }
      case 'roompeople': { // Stage 45: a room's people. list, add (anyone in it), remove and delete (whoever made it, or the admin), leave
        const r = rooms.get(String(body.room || s.room)), act = String(body.act || 'list');
        if (!r || (!canEnter(s.key, r) && s.key !== ADMIN)) return fail(res, 404, 'No such room.');
        const boss = r.owner === s.key || s.key === ADMIN;
        const out = (k, text) => { for (const x of devices(k)) { if (x.voice === r.name) leaveVoice(x, true); if (x.room === r.name) { if (text) send(x, 'toast', { text }); enterRoom(x, pickLobby(x)); } } };
        if (act === 'list') return canEnter(s.key, r) ? json(res, 200, { private: r.private, owner: r.owner ? nameOf(r.owner) : '', mine: boss, members: (r.members || []).filter(k => accounts.has(k)).map(nameOf) }) : fail(res, 404, 'No such room.');
        if (act === 'delete') {
          if (!boss || DEFAULT_ROOMS.includes(r.name) || (r.perm && s.key !== ADMIN)) return fail(res, 403, 'Only whoever made the room can delete it.');
          for (const x of voiceIn(r.name)) leaveVoice(x, true);
          deleteRoom(r);
          for (const x of online()) if (x.room === r.name) { x.room = null; send(x, 'toast', { text: `${acc.name} deleted "${r.name}".` }); enterRoom(x, pickLobby(x)); }
          refresh(); return ok();
        }
        if (!r.private) return fail(res, 400, 'Everybody can come into that room.');
        const k = act === 'leave' ? s.key : lower(clean(body.name, 20));
        if (act === 'remove' && !boss) return fail(res, 403, 'Only whoever made the room can remove somebody.');
        if (act !== 'leave' && act !== 'remove') return fail(res, 400, 'Unknown step.');
        if (act === 'remove' && k === r.owner) return fail(res, 400, 'Whoever made the room stays in it.');
        r.members = (r.members || []).filter(x => x !== k);
        if (r.owner === k) r.owner = r.members[0]; // the next one looks after it
        save('rooms'); out(k, act === 'remove' ? `${acc.name} removed you from "${r.name}".` : '');
        if (!r.members.length && !countIn(r.name)) deleteRoom(r);
        refresh(); return ok();
      }
      case 'gif': { // Stage 45: GIF search goes through this server, so the search service only sees the server
        if (!GIF_KEY) return fail(res, 404, 'GIF search isn’t set up.');
        s.gifTimes = (s.gifTimes || []).filter(t => now() - t < 60000);
        if (s.gifTimes.length >= 30) return fail(res, 429, 'Slow down a little!'); s.gifTimes.push(now());
        const q = clean(body.q, 60);
        try {
          const r = await safeGet(`https://api.giphy.com/v1/gifs/${q ? 'search' : 'trending'}?api_key=${encodeURIComponent(GIF_KEY)}&limit=24&rating=pg-13${q ? '&q=' + encodeURIComponent(q) : ''}`, 2 * 1024 * 1024);
          const list = (JSON.parse(r.body.toString('utf8')).data || []).map(g => { const i = g.images || {}, a = (i.fixed_width_small || i.fixed_width || {}).url, b = (i.downsized || i.fixed_width || {}).url; return a && b ? { t: clean(g.title, 80), a: imgProxy(a), b: imgProxy(b) } : null; }).filter(Boolean);
          return json(res, 200, { list });
        } catch { return fail(res, 502, 'GIF search doesn’t answer right now.'); }
      }
      case 'emoji': { // Stage 45: remove one of the chat's own emoji (adding is POST /emoji)
        const e = emojis.find(x => x.name === String(body.name || '')); if (!e) return fail(res, 404, 'That emoji is gone.');
        if (e.by !== s.key && !isStaff(s)) return fail(res, 403, 'Only whoever added it can remove it.');
        emojis = emojis.filter(x => x !== e); save('admin'); fs.unlink(path.join(emojiDir(), e.id), () => {});
        for (const x of online()) send(x, 'emojis', { list: emojis }); return ok();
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
        for (const x of online()) if (x.room === s.room && x.key !== s.key) send(x, 'typing', { room: s.room, name: acc.name });
        return ok();
      }
      case 'im': case 'imdel': case 'imtyping': return fail(res, 410, 'TCs are gone: use DMs. Reload AeroChat to get the new version.');
      case 'ice': return json(res, 200, { ice: iceServers(s) }); // fresh relay logins (they last a day; a PC can stay signed on longer)
      case 'call': { // voice call steps, relayed between two signed-on people; the audio itself is peer-to-peer
        const kind = String(body.kind || '');
        if (!CALL_KINDS.includes(kind)) return fail(res, 400, 'Unknown call step.');
        const t = sessionOf(lower(body.to));
        const id = String(body.id || '').slice(0, 40);
        if (!id) return fail(res, 400, 'Missing call id.');
        if (kind === 'hangup' && body.swap) { swapped.add(s.key + ' ' + id); if (swapped.size > 200) swapped.delete(swapped.values().next().value); }
        if (kind === 'ring' && swapped.has(s.key + ' ' + id)) return ok();
        const away = !t || !visible(t), tk = lower(clean(body.to, 20)), C0 = callLog.get(id), mineC = C0 && (C0.from === s.key ? C0.to : C0.to === s.key ? C0.from : '') === tk;
        if (away && kind === 'ring' && tk !== s.key && isFriend(acc, tk) && accounts.has(tk) && !blocks(accounts.get(tk), s.key) && !blocks(acc, tk)) { // a friend who isn't on: their phone gets a notification, and it rings if they open the app in time
          s.callRings = (s.callRings || []).filter(x => now() - x < 60000);
          if (s.callRings.length >= 6) return fail(res, 429, 'Too many calls. Wait a minute.');
          s.callRings.push(now());
          callLog.set(id, { from: s.key, to: tk, at: now(), video: !!body.video }); calls.set(id, { [s.key]: s.token });
          if (!t) ringPhone(tk, acc, id, !!body.video);
          return json(res, 200, { waiting: true });
        }
        if (!t && kind === 'hangup' && mineC) { logCall(id, 'missed'); return ok(); }
        if (!t || t.key === s.key || (kind === 'ring' && !visible(t))) return fail(res, 404, `${clean(body.to, 20)} is offline, so you can't call them right now.`);
        if (kind === 'ring' && !isFriend(acc, t.key)) return fail(res, 403, 'You can only call friends.');
        if (blocks(t.acc, s.key) || blocks(acc, t.key)) return fail(res, 404, `${t.acc.name} is not available right now.`);
        if (kind === 'ring') {
          s.callRings = (s.callRings || []).filter(x => now() - x < 60000);
          if (s.callRings.length >= 6) return fail(res, 429, 'Too many calls. Wait a minute.');
          s.callRings.push(now());
          callLog.set(id, { from: s.key, to: t.key, at: now(), video: !!body.video });
          ringPhone(t.key, acc, id, !!body.video);
        }
        let data = kind === 'ring' && body.video ? { video: true } : undefined;
        if (kind === 'offer' || kind === 'answer' || kind === 'ice' || kind === 'screen') {
          data = body.data;
          if (!data || typeof data !== 'object' || JSON.stringify(data).length > 20000) return fail(res, 400, 'Bad call data.');
        }
        // Every device of the person rings. The first one that answers has the call; the rest stop ringing.
        const C = calls.get(id) || {}, using = k => { const x = sessions.get(C[k]); return x && x.res && x.key === k ? x : null; };
        const siblings = devices(s.key).filter(x => x !== s), had = using(s.key), stop = { from: t.acc.name, kind: 'hangup', id, data: { elsewhere: true } };
        if (had && had !== s) { if (kind === 'accept') send(s, 'call', stop); return ok(); }
        if (!had && kind === 'hangup' && siblings.length) return ok(); // a ringing device that closed its page: the others keep ringing
        if (!had) {
          C[s.key] = s.token; calls.set(id, C);
          if (calls.size > 500) calls.delete(calls.keys().next().value);
          if (kind !== 'ring') for (const x of siblings) send(x, 'call', stop);
        }
        if (mineC && kind === 'accept' && C0.to === s.key) C0.live = now();
        if (mineC && ['decline', 'busy', 'hangup'].includes(kind)) { if (body.swap) callLog.delete(id); else logCall(id, kind === 'decline' ? 'declined' : 'missed'); } // swap: both called at once, the other call goes on
        const at = using(t.key);
        for (const x of at ? [at] : devices(t.key)) send(x, 'call', { from: acc.name, kind, id, data });
        return ok();
      }
      case 'voice': { // voice rooms: join / leave / state / sig (WebRTC steps to one person in the same voice room)
        const kind = String(body.kind || '');
        if (kind === 'join') {
          const g = isGroupId(body.room) ? groups.get(body.room) : null;
          if (isGroupId(body.room) && !(g && g.members.includes(s.key))) return fail(res, 403, 'You are not in that group.');
          const r = g ? { name: g.id } : rooms.get(String(body.room || '')), first = g && !voiceIn(g.id).length;
          if (!r || (!g && s.room !== r.name)) return fail(res, 404, 'Go into that room first.');
          if (voiceIn(r.name).filter(x => x.key !== s.key).length >= VOICE_CAP) return fail(res, 409, `Voice in "${r.name}" is full (${VOICE_CAP} people).`);
          if (s.voice && s.voice !== r.name) leaveVoice(s, true);
          for (const x of [...sessions.values()]) if (x.key === s.key && x !== s && x.voice) { leaveVoice(x, true); send(x, 'toast', { text: 'Voice chat moved to your other device.' }); } // one voice seat per person
          s.voice = r.name; s.vmuted = !!body.muted; s.vscreen = s.vcam = s.vdeaf = false;
          voiceTell(r.name); refresh();
          if (first) { convPush(convOf(s, g.id), acc, { id: rand(8), sys: 'group', from: acc.name, text: 'started a group call.', ts: now() }); ringGroup(g, s); }
          return json(res, 200, { room: r.name, list: voiceView(r.name), ice: iceServers(s) });
        }
        if (kind === 'leave') { leaveVoice(s); return ok(); }
        if (!s.voice) return fail(res, 409, 'You’re not in a voice room.');
        if (kind === 'state') {
          s.vmuted = !!body.muted; s.vscreen = !!body.screen; s.vcam = !!body.cam; s.vdeaf = !!body.deaf;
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
      case 'gcall': { // Stage 45: no thanks to a ringing group call; my other devices stop too
        const C = gcalls.get(String(body.id || '')); if (C) C.no.add(s.key);
        tell(s.key, 'gcall', { with: String(body.id || ''), over: true }, s); return ok();
      }
      case 'roomkick': { // Stage 7: admin or mod removes someone from the room they are both in (kept out for a minute)
        if (!isStaff(s)) return fail(res, 403, 'Only mods and the admin can do that.');
        const r = rooms.get(s.room);
        const t = online().find(x => x.key === lower(body.name) && x.room === s.room);
        if (!r || !t) return fail(res, 404, `${clean(body.name, 20)} isn’t in this room.`);
        if (t.key === s.key) return fail(res, 400, 'You can’t remove yourself.');
        if (roleOf(t.key) === 'admin' || (roleOf(t.key) === 'mod' && s.key !== ADMIN)) return fail(res, 403, 'Only the admin can remove a mod.');
        r.kicked = r.kicked || {};
        for (const k of Object.keys(r.kicked)) if (r.kicked[k] <= now()) delete r.kicked[k];
        r.kicked[t.key] = now() + 60000;
        const there = devices(t.key).filter(x => x.room === r.name);
        for (const x of devices(t.key)) if (x.voice === r.name) leaveVoice(x, true);
        pushMsg(r.name, { sys: 'kick', from: acc.name, text: `${t.acc.name} was removed from the room by ${acc.name}.`, ts: now() });
        for (const x of there) { // every device they had in the room
          send(x, 'toast', { text: `${acc.name} removed you from "${r.name}". You can come back in a minute.` });
          const to = pickLobby(x);
          x.room = null; // no "has left" line: the kick line says it
          enterRoom(x, to);
        }
        return json(res, 200, { done: `${t.acc.name} was removed from "${r.name}".` });
      }
      case 'reqlist': { // stage 35: the Requests window, open from any room
        const r = rooms.get(REQ_ROOM);
        return json(res, 200, { msgs: r ? r.messages.filter(m => !m.sys).slice(-100) : [] });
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
            tell(author, 'toast', { text: act === 'approve' ? `✅ ${acc.name} approved your change request.` : `❌ ${acc.name} declined your change request.` });
          }
        }
        for (const x of online()) if (x.key === ADMIN) send(x, 'rooms', { list: roomsFor(x) });
        return json(res, 200, { done: act === 'approve' ? 'Approved: they got a DM.' : act === 'deny' ? 'Declined: they got a DM.' : 'Request withdrawn.' });
      }
      case 'dmtyping': {
        const k = lower(clean(body.to, 20)), t = accounts.get(k);
        if (t && isFriend(acc, k) && !blocks(t, s.key)) tell(k, 'dmtyping', { from: acc.name });
        return ok();
      }
      case 'status': {
        if (body.status !== undefined) {
          if (!STATUSES.includes(body.status)) return fail(res, 400, 'Unknown status.');
          const wasVisible = visible(s);
          s.status = body.status;
          if (s.status !== 'away') s.autoSent.clear();
          if (wasVisible !== visible(s)) for (const room of new Set(devices(s.key).map(x => x.room))) if (room && room !== REQ_ROOM) pushMsg(room, { sys: visible(s) ? 'join' : 'leave', from: acc.name, ts: now() });
        }
        if (body.away !== undefined) s.away = cleanML(body.away, 300).trim();
        if (body.mood !== undefined) s.mood = clean(body.mood, 80);
        tell(s.key, 'mystatus', { status: s.status, away: s.away, mood: s.mood }, s);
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
      case 'push': { // Stage 38: key (the server's public key), on / off (this phone), vis (the page is showing)
        const act = String(body.act || '');
        if (act === 'key') return json(res, 200, { key: vapid().pub, on: (acc.push || []).length });
        if (act === 'vis') { s.lookAt = body.visible ? now() : 0; s.pc = !!body.pc; return ok(); }
        const sub = body.sub || {};
        if (act === 'off') { acc.push = (acc.push || []).filter(x => x.endpoint !== String(sub.endpoint || body.endpoint || '')); save('accounts'); return ok(); }
        if (act !== 'on') return fail(res, 400, 'Unknown push action.');
        const k = sub.keys || {}, one = { endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth, ts: now() };
        if (!pushEndpointOk(one.endpoint)) return fail(res, 400, 'That phone’s push address isn’t one AeroChat can use.');
        try { pushEncrypt(one, '{}'); } catch { return fail(res, 400, 'Those push keys don’t look right.'); }
        acc.push = [...(acc.push || []).filter(x => x.endpoint !== one.endpoint), one].slice(-5);
        save('accounts');
        return ok();
      }
      case 'night': { // Stage 39: "I'm in" for an event night, or not any more
        const n = nights.find(x => x.id === body.id);
        if (!n) return fail(res, 404, 'That event is over or was cancelled.');
        n.going = n.going.filter(k => k !== s.key);
        if (body.go) n.going.push(s.key);
        save('admin'); tellNights();
        return ok();
      }
      case 'password': { // Stage 39: change your own password; every other device has to sign on again
        const lock = loginFails.get(s.key);
        if (lock && lock.until > now()) return fail(res, 429, 'Too many tries. Wait a minute and try again.');
        const pw = String(body.pw || '');
        if (!pwLenOk(pw)) return fail(res, 400, PW_RULE);
        const f = lock || { n: 0, until: 0 }; f.n++; if (f.n >= 5) { f.until = now() + 60000; f.n = 0; } loginFails.set(s.key, f);
        if (!await pwOk(acc, body.old || '')) return fail(res, 403, 'That isn’t your current password.');
        loginFails.delete(s.key);
        await setPw(acc, pw);
        signOutAll(acc, 'Your password was changed. Please sign on again.', s, String(body.push || ''));
        const remember = rand(); // this device stays signed on
        acc.remember = [sha(remember)]; acc.rememberAt = { [sha(remember)]: now() };
        save('accounts');
        return json(res, 200, { remember });
      }
      case 'signoutall': { // Stage 39: sign out everywhere else
        signOutAll(acc, 'You signed out everywhere from another device.', s, String(body.push || ''));
        const remember = rand();
        acc.remember = [sha(remember)]; acc.rememberAt = { [sha(remember)]: now() };
        save('accounts');
        return json(res, 200, { remember });
      }
      case 'settings': {
        const st = body.settings;
        if (!st || typeof st !== 'object' || Array.isArray(st)) return fail(res, 400, 'Bad settings.');
        acc.settings = st;
        save('accounts');
        tell(s.key, 'settings', { settings: st }, s);
        return ok();
      }
      case 'info': {
        const t = accounts.get(lower(body.name));
        if (!t) return fail(res, 404, 'No member by that name.');
        const ts = sessionOf(lower(body.name));
        const on = ts && (visible(ts) || ts.key === s.key) && !blocks(t, s.key);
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
          const on = !!ts && (visible(ts) || ts.key === s.key);
          return { name: t.name, online: on, status: on ? ts.status : 'offline', mood: on ? ts.mood : '', icon: iconDesc(t), profile: (t.profile || '').slice(0, 160), lastSeen: t.lastSeen };
        }).sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
        return json(res, 200, { list });
      }
      case 'warn': {
        const key = lower(body.name);
        const t = accounts.get(key);
        if (!t || key === s.key) return fail(res, 400, 'You can’t warn that member.');
        const last = s.imFrom.get(key);
        if (!last || now() - last > 10 * 60000) return fail(res, 403, `You can only warn someone right after they send you a DM.`);
        s.imFrom.delete(key);
        const level = Math.min(100, warnLevel(t) + (body.anon ? 3 : 10));
        t.warn = level; t.warnTs = now();
        save('accounts');
        tell(key, 'warned', { by: body.anon ? null : acc.name, level });
        refresh();
        return json(res, 200, { level });
      }
      case 'invite': {
        const r = rooms.get(s.room);
        if (!r) return ok();
        const names = (Array.isArray(body.to) ? body.to : [body.to]).slice(0, 20).map(lower);
        let sent = 0;
        if (!canEnter(s.key, r)) return fail(res, 403, 'You are not in that room.');
        for (const key of names) {
          const t = sessionOf(key), ta = accounts.get(key);
          if (!ta || ta.banned || key === s.key || blocks(ta, s.key)) continue;
          if (r.private && !canEnter(key, r)) { // the invite is the key: from now on they see the room and can open it
            if ((r.members || []).length >= 50) continue;
            (r.members = r.members || []).push(key); save('rooms');
          }
          if (!t) { if (r.private) { sent++; pushTo(key, { title: acc.name, body: `invited you to ${r.name}`, tag: 'inv:' + r.name, room: r.name }); } continue; }
          send(t, 'rooms', { list: roomsFor(t) });
          tell(key, 'invite', { from: acc.name, room: r.name, private: r.private, message: clean(body.message, 140) });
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
        if (!it || it.find) return fail(res, 404, 'That item isn’t in the shop.');
        if (shelf.galaxy && GALAXY_CATS.includes(it.cat)) return fail(res, 400, GALAXY_SHELVED);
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
        petLooks(s);
        return json(res, 200, { eco: ecoView(acc), price });
      }
      case 'equip': {
        const e = eco(acc), id = String(body.item || ''), it = SHOP[id];
        if (!it || !e.owned.includes(id)) return fail(res, 400, 'You don’t own that yet.');
        if (shelf.galaxy && GALAXY_CATS.includes(it.cat)) return fail(res, 400, GALAXY_SHELVED);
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
        petLooks(s);
        return json(res, 200, { eco: ecoView(acc) });
      }
      case 'care': { // feed, toys, play, clean, medicine, hatch, return… (what exists depends on the stage in pet.js)
        const e = eco(acc);
        if (body.action === 'view') return json(res, 200, { eco: ecoView(acc) });
        let friend = null, trip = {};
        if (petLife.on(23) && body.action === 'trip') {
          petLife.tick(e.pet);
          trip.planets = civ.colonyNames(s.key);
          const pk = body.arg && body.arg.pal ? lower(clean(body.arg.pal, 20)) : '';
          if (pk) {
            if (!alongOk(acc, pk)) return fail(res, 400, 'That pet can’t come along right now.');
            friend = accounts.get(pk);
            const why = petLife.canGo(petLife.tick(eco(friend).pet), now());
            if (why) return fail(res, 400, why);
            trip.pal = { k: pk, owner: friend.name, pet: eco(friend).pet.name };
          }
        }
        const r = petLife.act(e.pet, String(body.action || ''), body.arg, {
          ...trip,
          award: n => { e.points += n; },
          spend: n => { const paid = Math.min(e.points, n); e.points -= paid; return paid; },
        });
        if (friend && r.trip) { // the friend's pet is out for just as long and finds something of its own
          const fp = eco(friend).pet, T = e.pet.life.trip, fs = sessionOf(trip.pal.k); // any of their devices
          petLife.setOff(fp, now(), { place: T.place, h: T.h, planet: T.planet, pal: { k: s.key, owner: acc.name, pet: e.pet.name }, guest: true });
          petLife.meet(e.pet, s.key, fp, trip.pal.k, now(), true);
          if (fs) { petLooks(fs); tell(fs.key, 'eco', ecoView(friend)); tell(fs.key, 'toast', { text: `🎒 ${acc.name} took ${fp.name || 'your pet'} along on a ${T.h}-hour adventure with ${e.pet.name || 'their pet'}. Call it home or stop this in My Pet.` }); }
        }
        if (r.ok && r.find && r.find.kind === 'hat' && !e.owned.includes('hat:' + r.find.key)) e.owned.push('hat:' + r.find.key);
        save('accounts');
        petLooks(s);
        if (r.error) return json(res, 400, { error: r.error, eco: ecoView(acc) });
        return json(res, 200, { ...r, eco: ecoView(acc) });
      }
      case 'petname': {
        const name = clean(body.name, 16);
        if (!name) return fail(res, 400, 'Give your pet a name.');
        eco(acc).pet.name = name;
        save('accounts');
        petLooks(s);
        return json(res, 200, { eco: ecoView(acc) });
      }
      case 'petpal': { // "may your pet come along on adventures?": ask, then yes once (or no, or stop)
        const k = lower(clean(body.name, 20)), t = accounts.get(k), what = String(body.do || '');
        if (!petLife.on(23) || !t || !isFriend(acc, k) || !isFriend(t, s.key) || !petsMeetOk(acc, s.key, t, k)) return fail(res, 404, 'You can only ask your friends.');
        const mine = eco(acc).pet, theirs = eco(t).pet;
        let msg = '';
        if (what === 'ask') {
          if (petLife.mayJoin(mine, k) && petLife.mayJoin(theirs, s.key)) msg = `${theirs.name} may already come along. Pick it when you plan an adventure.`;
          else if ((mine.asks || []).includes(k)) { petLife.setAlong(mine, k, true); petLife.setAlong(theirs, s.key, true); msg = `${mine.name} and ${theirs.name} can travel together now!`; }
          else msg = petLife.askAlong(theirs, s.key) ? `${t.name} can say yes on the pet card.` : `You already asked. ${t.name} can say yes on the pet card.`;
        } else if (what === 'yes') {
          if (!(mine.asks || []).includes(k)) return fail(res, 400, 'They haven’t asked.');
          petLife.setAlong(mine, k, true); petLife.setAlong(theirs, s.key, true); msg = `${mine.name} and ${theirs.name} can travel together now!`;
        } else if (what === 'no') petLife.setAlong(mine, k, false);
        else if (what === 'stop') { petLife.setAlong(mine, k, false); petLife.setAlong(theirs, s.key, false); msg = `${mine.name} and ${theirs.name} travel on their own now.`; }
        else return fail(res, 400, 'Unknown action.');
        save('accounts');
        if (what !== 'no') tell(k, 'eco', ecoView(t));
        return json(res, 200, { ok: true, msg, eco: ecoView(acc) });
      }
      case 'roompet': { // the Lobby's pet: view, feed, play, cure
        if (!petLife.on(24) || s.room !== PET_ROOM) return fail(res, 404, 'The room pet lives in the Lobby.');
        const what = String(body.do || 'view');
        if (what === 'view') return json(res, 200, { room: petLife.roomView(roomPetGet(), s.key) });
        const r = petLife.roomAct(roomPetGet(), { key: s.key, name: acc.name }, what, now());
        if (r.error) return json(res, 400, { error: r.error, room: petLife.roomView(roomPet, s.key) });
        save('roompet');
        roomPetSend({ did: { by: acc.name, what, cured: !!r.cured } });
        return json(res, 200, { ok: true, msg: r.msg, room: petLife.roomView(roomPet, s.key) });
      }
      case 'petegg': { // two best friends' pets have an egg: one asks, the other says yes, and each owner gets one
        const k = lower(clean(body.name, 20)), t = accounts.get(k), what = String(body.do || '');
        if (!petLife.on(24) || !t || !petsMeetOk(acc, s.key, t, k)) return fail(res, 404, 'You can only ask a best friend’s pet.');
        const mine = petLife.tick(eco(acc).pet), theirs = petLife.tick(eco(t).pet);
        if (what === 'no') { petLife.eggDrop(mine, k); save('accounts'); return json(res, 200, { ok: true, msg: '', eco: ecoView(acc) }); }
        if (petLife.palOf(mine, s.key, theirs, k) !== 'best') return fail(res, 400, `${mine.name} and ${theirs.name} need to be best friends first.`);
        const why = petLife.canEgg(mine, now()) || petLife.canEgg(theirs, now()).replace(/^There is no room/, `${t.name} has no room`);
        if (what !== 'ask' && what !== 'yes') return fail(res, 400, 'Unknown action.');
        if (why) return fail(res, 400, why);
        let msg;
        if (what === 'ask' && !petLife.eggAsked(mine, k)) msg = petLife.eggAsk(theirs, s.key) ? `${t.name} can say yes on the pet card.` : `You already asked. ${t.name} can say yes on the pet card.`;
        else {
          if (!petLife.eggAsked(mine, k)) return fail(res, 400, 'They haven’t asked.');
          petLife.eggDrop(mine, k); petLife.eggDrop(theirs, s.key);
          const a = petLife.makeEgg(mine, theirs, now()), b = petLife.makeEgg(theirs, mine, now());
          msg = `An egg! ${a.name} is waiting with your other pets. Switch to it on the card when you’re ready.`;
          tell(k, 'toast', { text: `${mine.name} and ${theirs.name} have an egg! ${b.name} is waiting on your pet card.` });
        }
        save('accounts');
        tell(k, 'eco', ecoView(t));
        return json(res, 200, { ok: true, msg, eco: ecoView(acc) });
      }
      case 'petdo': { // pat a pet in this room, or throw it a snack
        const t = devices(lower(body.to)).find(x => x.room === s.room), kind = body.do === 'snack' ? 'snack' : 'pat';
        if (!t || t.key === s.key || !s.room || !visible(t) || blocks(t.acc, s.key) || blocks(acc, t.key)) return fail(res, 404, 'That pet isn’t here right now.');
        s.petTimes = (s.petTimes || []).filter(x => now() - x < 10000);
        if (s.petTimes.length >= 8) return fail(res, 429, 'Slow down a little!');
        s.petTimes.push(now());
        const r = petLife.friendAct(eco(t.acc).pet, kind, { key: s.key, name: acc.name });
        if (r.error) return fail(res, 400, r.error);
        if (!r.again) {
          if (petLife.on(23) && kind === 'pat') petLife.meet(petLife.tick(eco(acc).pet), s.key, eco(t.acc).pet, t.key, now());
          save('accounts');
          petEvent(t, { do: r.did, by: acc.name, food: r.food, taste: r.taste }, s);
          tell(t.key, 'eco', ecoView(t.acc));
          petLooks(t);
        }
        return json(res, 200, { ok: true, msg: r.msg || '' });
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
        if (noteThem) pushTo(tk, { title: acc.name, body: noteThem.kind === 'request' ? 'sent you a friend request' : 'accepted your friend request', tag: 'fr:' + s.key });
        return json(res, 200, friendsView(acc));
      }
      case 'dm': {
        const c = convOf(s, body.to);
        if (!c || !c.member) return fail(res, 403, c && c.group ? 'You are not in that group.' : 'You can only DM friends.');
        if (c.blocked) return fail(res, 404, `${c.tacc.name} is not available right now.`);
        const text = cleanML(body.text, 2000).trim();
        if (!text || sentBefore(s.key, body.cid)) return ok();
        const err = rateOk(); if (err) return fail(res, 429, err);
        sentNow(s.key, body.cid);
        const m = { id: rand(8), from: acc.name, text, style: cleanStyle(body.style), reply: replyTo(dms.get(c.key) || [], body.reply), ts: now() };
        if (!m.reply) delete m.reply;
        convPush(c, acc, m);
        if (!c.group) for (const t of devices(c.tk).slice(0, 1)) t.imFrom.set(s.key, now()); // who wrote to them just now: they may warn that person
        return json(res, 200, { id: m.id });
      }
      case 'chats': { // Stage 46: the newest line of every room, friend and group this person can open
        const out = { rooms: {}, dms: {} };
        for (const r of rooms.values()) if (r.name !== REQ_ROOM && canEnter(s.key, r)) { const m = lastLine(r.messages, acc); if (m) out.rooms[r.name] = m; }
        for (const k of acc.friends || []) { const m = accounts.has(k) && lastLine(dms.get(pairKey(s.key, k)) || [], acc); if (m) out.dms[k] = m; }
        for (const g of groups.values()) if (g.members.includes(s.key)) { const m = lastLine(dms.get(g.id) || [], acc); if (m) out.dms[g.id] = m; }
        return json(res, 200, out);
      }
      case 'dmhist': { // newest 100 (or 100 before an id); reading the newest marks them read
        const c = convOf(s, body.with);
        if (!c || !c.canRead) return fail(res, 403, c && c.group ? 'You are not in that group.' : 'You can only DM friends.');
        const arr = dms.get(c.key) || [], uk = c.group ? c.key : c.tk, unread = (acc.dmUnread && acc.dmUnread[uk]) || 0;
        const page = await olderPage('dm', c.key, arr, String(body.before || ''), Number(body.ts) || 0), peek = !!body.peek; // peek: the window opened by itself, nobody has read it yet
        if (!body.before && !peek && c.member) markSeen(s, c);
        if (!body.before && !peek && acc.dmUnread && acc.dmUnread[uk]) { delete acc.dmUnread[uk]; save('accounts'); tell(s.key, 'friends', { ...friendsView(acc), note: null }, s); }
        return json(res, 200, { ...page, unread: body.before ? 0 : unread, seen: c.member ? seenBy(s, c) : {}, friend: c.member, group: c.group ? groupView(c.group, acc) : undefined });
      }
      case 'thread': { // Stage 33: a thread on a message in the room you are in (action 'get' or 'say')
        const r = s.room && rooms.get(s.room);
        const m = r && r.messages.find(x => x.id === String(body.id || '') && !x.sys);
        if (!m) return fail(res, 404, 'That message is gone.');
        const key = r.name + '|' + m.id;
        if (body.action === 'get') return json(res, 200, { list: threads.get(key) || [], parent: m });
        if (body.action !== 'say') return fail(res, 400, 'Unknown thread action.');
        const text = cleanML(body.text, 2000).trim().split('\n').slice(0, 40).join('\n');
        if (!text) return ok();
        const err = rateOk(); if (err) return fail(res, 429, err);
        const reply = { id: rand(6), from: acc.name, text, style: cleanStyle(body.style), ts: now() };
        const list = threads.get(key) || [];
        list.push(reply);
        if (list.length > 500) list.splice(0, list.length - 500);
        threads.set(key, list);
        m.thread = { n: (m.thread ? m.thread.n : 0) + 1, last: { from: acc.name, text: text.slice(0, 80), ts: reply.ts } };
        save('threads'); save('rooms');
        for (const x of online()) if (x.room === r.name) { send(x, 'thread', { room: r.name, id: m.id, msg: reply }); send(x, 'msgupd', { room: r.name, id: m.id, thread: m.thread }); }
        return json(res, 200, { id: reply.id });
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
          if (!mine || m.file || m.pic || m.poll || m.call) return fail(res, 403, m.poll ? 'Polls can’t be edited.' : m.pic ? 'Pictures can’t be edited.' : 'You can only edit your own messages.');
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
          if (m.pic) dropPic(m.pic.id);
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
        const tk = isGroupId(body.with) ? body.with : lower(clean(body.with, 20)), c = convOf(s, tk);
        if (c && c.member) markSeen(s, c);
        if (acc.dmUnread && acc.dmUnread[tk]) { delete acc.dmUnread[tk]; save('accounts'); tell(s.key, 'friends', { ...friendsView(acc), note: null }, s); }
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
        let list = [], past = null;
        if (body.with) {
          const c = convOf(s, body.with);
          if (!c || !c.canRead) return fail(res, 403, 'You can’t search that chat.');
          list = dms.get(c.key) || []; past = ['dm', c.key];
        } else if (rooms.get(s.room)) { list = rooms.get(s.room).messages; past = ['room', s.room]; }
        const out = [], look = m => {
          if (m.sys || m.ts < after || m.ts >= before || (from && lower(m.from) !== from)) return;
          const text = m.poll ? '📊 ' + m.poll.q : m.file ? '📎 ' + m.file.name : m.pic ? '🖼 Picture' : String(m.text || '');
          const hay = lower(m.poll ? text + ' ' + m.poll.opts.map(o => o.t).join(' ') : text);
          if (words.some(w => !hay.includes(w))) return;
          out.push({ id: m.id, from: m.from, text: text.slice(0, 300), ts: m.ts });
        };
        const seen = new Set(list.map(m => m.id));
        for (let i = list.length - 1; i >= 0 && out.length < 50; i--) look(list[i]);
        if (past && out.length < 50 && s.searching) return fail(res, 429, 'Still searching. One moment.');
        if (past && out.length < 50) { // then the archive, one search at a time for each person
          s.searching = true;
          try { await archive.each(past[0], past[1], { after, before }, m => { if (!seen.has(m.id)) { seen.add(m.id); look(m); } return out.length < 50; }); } finally { s.searching = false; }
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
        } else if (s.room) { pushMsg(s.room, m); if (rooms.has(s.room)) tellRoom(rooms.get(s.room), m); }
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
          for (const x of devices(s.key)) if (x.voice === g.id) leaveVoice(x, true);
          g.members = g.members.filter(k => k !== s.key);
          if (acc.dmUnread) delete acc.dmUnread[g.id];
          save('accounts');
          if (!g.members.length) {
            groups.delete(g.id); dms.delete(g.id); archive.drop('dm', g.id); save('dms');
            for (const [fid, f] of [...dmFiles]) if (f.to === g.id) dropDmFile(fid);
            for (const [pid, p] of [...pics]) if (p.conv === g.id) dropPic(pid);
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
        if (act === 'whatsnew') return json(res, 200, { news: (layout.on ? [...WHATS_NEW, { ...WHATS_NEW.layout, at: layout.onAt }] : [...WHATS_NEW]).map(e => fillNews(e, acc)) }); // every feature notice, newest first (the admin's Show all button)
        if (act === 'kick' || act === 'ban' || act === 'unban') {
          const tk = lower(clean(body.name, 20)), tacc = accounts.get(tk);
          if (!tacc) return fail(res, 404, `There's no member named ${clean(body.name, 20)}.`);
          if (tk === ADMIN) return fail(res, 400, 'You can’t do that to yourself.');
          if (act === 'kick') { boot(tk, 'You were kicked by the admin. You can sign on again.'); return json(res, 200, { done: `${tacc.name} was kicked.` }); }
          if (act === 'unban') { delete tacc.banned; save('accounts'); return json(res, 200, { done: `${tacc.name} is unbanned.` }); }
          const reason = clean(body.reason, 120);
          tacc.banned = { ts: now(), reason };
          tacc.remember = []; tacc.rememberAt = {}; tacc.push = []; delete tacc.reset;
          save('accounts');
          boot(tk, `You were banned by the admin${reason ? ': ' + reason : '.'}`);
          return json(res, 200, { done: `${tacc.name} is banned.` });
        }
        if (act === 'nightadd') { // Stage 39: plan an event night
          const title = clean(body.title, 60), room = rooms.get(String(body.room || '')), at = Number(body.at);
          if (!title) return fail(res, 400, 'Give the event a name.');
          if (!room || room.private) return fail(res, 400, 'Pick a room for it.');
          if (!Number.isFinite(at) || at < now() + 60000 || at > now() + 60 * 86400000) return fail(res, 400, 'Pick a time between now and 60 days from now.');
          if (nights.length >= NIGHT_MAX) return fail(res, 400, `There can be at most ${NIGHT_MAX} events planned.`);
          nights.push({ id: rand(6), title, room: room.name, at: Math.round(at), by: s.key, going: [s.key], told: 0 });
          nights.sort((x, y) => x.at - y.at);
          save('admin'); tellNights();
          return json(res, 200, { done: `"${title}" is planned. Everyone sees it above the chat.` });
        }
        if (act === 'nightdel') {
          const n = nights.find(x => x.id === body.id);
          if (!n) return fail(res, 404, 'That event is already gone.');
          nights = nights.filter(x => x !== n);
          save('admin'); tellNights();
          return json(res, 200, { done: `"${n.title}" was cancelled.` });
        }
        if (act === 'resetcode') { // Stage 39: someone forgot their password. Their old one keeps working until the code is used
          const tk = lower(clean(body.name, 20)), tacc = accounts.get(tk);
          if (!tacc) return fail(res, 404, `There's no member named ${clean(body.name, 20)}.`);
          if (tk === ADMIN) return fail(res, 400, 'Change your own password in Preferences > Account.');
          const code = newCode();
          tacc.reset = { h: sha(code), until: now() + RESET_MS };
          save('accounts');
          return json(res, 200, { code: showCode(code), hours: RESET_MS / 3600000, name: tacc.name });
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
        if (act === 'shelf') { // bring My Little Galaxy back, or shelve it again; galaxies are never deleted either way
          const off = body.galaxy === true;
          if (off === shelf.galaxy) return json(res, 200, { done: off ? 'My Galaxy is already shelved.' : 'My Galaxy is already on.', galaxyOff: shelf.galaxy });
          shelf.galaxy = off;
          save('admin');
          for (const x of online()) send(x, 'shelf', { galaxy: off });
          return json(res, 200, { done: off ? 'My Galaxy is shelved for everyone. Their galaxies stay saved.' : 'My Galaxy is back for everyone, with everything they had.', galaxyOff: shelf.galaxy });
        }
        if (act === 'layout') { // Stage 33: one switch for everyone; the Aero Classic Layout is the default
          const on = body.on === true;
          if (on === layout.on) return json(res, 200, { done: on ? 'The new layout is already on.' : 'The Aero Classic Layout is already on.', layout: layout.on });
          layout.on = on;
          if (on && !layout.onAt) layout.onAt = now(); // the note about the new layout goes out the first time it is turned on
          save('admin');
          for (const x of online()) send(x, 'layout', { on, news: layoutNews(x.acc) });
          return json(res, 200, { done: on ? 'The new layout is on for everyone.' : 'Everyone is back on the Aero Classic Layout.', layout: layout.on });
        }
        if (act.startsWith('cat')) { // Stage 33: channel categories (catadd, catrename, catdel, catmove, catroom)
          const c = cats.find(x => x.id === String(body.id || ''));
          const nm = clean(body.name, 24).trim();
          if (act === 'catadd') {
            if (!nm) return fail(res, 400, 'Give the category a name.');
            if (cats.length >= 12) return fail(res, 400, 'There can be at most 12 categories.');
            let n = cats.length + 1; while (cats.some(x => x.id === 'c' + n)) n++;
            cats.push({ id: 'c' + n, name: nm, rooms: [] });
          } else if (act === 'catroom') { // put a room in a category, or in none (id '')
            const room = String(body.room || '');
            if (!rooms.has(room)) return fail(res, 404, 'No such room.');
            if (body.id && !c) return fail(res, 404, 'No such category.');
            for (const x of cats) x.rooms = x.rooms.filter(n => n !== room);
            if (c) c.rooms.push(room);
          } else {
            if (!c) return fail(res, 404, 'No such category.');
            if (act === 'catrename') { if (!nm) return fail(res, 400, 'Give the category a name.'); c.name = nm; }
            else if (act === 'catdel') cats = cats.filter(x => x !== c);
            else if (act === 'catmove') { const i = cats.indexOf(c), j = i + (Number(body.dir) < 0 ? -1 : 1); if (j >= 0 && j < cats.length) [cats[i], cats[j]] = [cats[j], cats[i]]; }
            else return fail(res, 400, 'Unknown category action.');
          }
          save('admin');
          const v = catsView();
          for (const x of online()) send(x, 'cats', { cats: v });
          return json(res, 200, { done: 'Categories saved.', cats: v });
        }
        if (act === 'list') {
          return json(res, 200, {
            layout: layout.on,
            galaxyOff: shelf.galaxy,
            cats: catsView(),
            nights: nightsFor(s.key),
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
            const r = [...rooms.values()].find(x => lower(x.name) === lower(name)); r.perm = true; // a private one stays private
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
          deleteRoom(r);
          if (DEFAULT_ROOMS.includes(r.name)) { removedRooms.push(r.name); save('admin'); }
          save('rooms');
          for (const x of online()) if (x.room === r.name) { x.room = null; send(x, 'toast', { text: `The admin closed "${r.name}".` }); enterRoom(x, pickLobby(x)); }
          refresh();
          return json(res, 200, { done: `"${r.name}" was deleted.` });
        }
        if (act === 'delmsg') {
          const i = r.messages.findIndex(m => m.id && m.id === String(body.id || ''));
          if (i < 0) return fail(res, 404, 'That message is already gone.');
          const gone = r.messages.splice(i, 1)[0]; save('rooms');
          if (gone.pic) dropPic(gone.pic.id);
          if (gone.file) dropDmFile(gone.file.id);
          for (const x of online()) if (x.room === r.name) send(x, 'delmsg', { room: r.name, id: body.id });
          if ((r.pins || []).some(p => p.id === gone.id)) { r.pins = r.pins.filter(p => p.id !== gone.id); sendPins(r); }
          return json(res, 200, { done: 'Message deleted.' });
        }
        if (act === 'clearroom') {
          dropRoomFiles(r.name); archive.drop('room', r.name); r.messages = []; r.pins = []; save('rooms'); sendPins(r);
          for (const x of online()) if (x.room === r.name) send(x, 'clearroom', { room: r.name });
          return json(res, 200, { done: `Cleared the chat in "${r.name}".` });
        }
        return fail(res, 400, 'Unknown admin action.');
      }
      case 'signoff': {
        if (body.forget && body.rememberToken) {
          forgetToken(acc, sha(body.rememberToken));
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

const APP_NAME = String(process.env.AEROCHAT_APP_NAME || 'AeroChat').slice(0, 30);
function appManifest(res) {
  const body = JSON.stringify({
    name: APP_NAME, short_name: APP_NAME, id: '/', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait',
    background_color: '#bfe9ff', theme_color: '#2a9be0', description: 'Chat rooms, DMs, friends and pets.',
    icons: [
      { src: '/art/app-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/art/app-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/art/app-mask-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
  res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(body);
}

// Stage 39: the newest desktop app, for the app's own update check. Files in <data>/../downloads (put there by `node tools/sync.js app`):
// latest.json { version, size, sha256 } and AeroChat-Setup.exe. Outside <data>, so backups don't copy it.
const DOWNLOADS = () => process.env.AEROCHAT_DOWNLOADS || path.join(DATA_DIR, '..', 'downloads');
function appDownload(res, name) {
  const type = { 'latest.json': 'application/json', 'AeroChat-Setup.exe': 'application/octet-stream' }[name], f = type && path.join(DOWNLOADS(), name);
  const no = () => { res.writeHead(404); res.end('not found'); };
  if (!f) return no();
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return no();
    const head = { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (name.endsWith('.exe')) head['Content-Disposition'] = `attachment; filename="${name}"`;
    res.writeHead(200, head);
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  });
}

function icon(req, res, name) {
  const acc = accounts.get(lower(decodeURIComponent(name)));
  const m = acc && acc.icon && acc.icon.type === 'image' && /^data:(image\/\w+);base64,(.*)$/.exec(acc.icon.data);
  if (!m) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'max-age=86400' });
  res.end(Buffer.from(m[2], 'base64'));
}

// ---------- page files: kept in memory with a version tag (ETag), text sent compressed ----------
// The tag comes from the file's size + date, so a hot-copied file gets a new tag at once; an unchanged one is answered 304 (nothing sent).
const fileCache = new Map(); // path -> { key, etag, raw, br, gz }
function serveFile(req, res, file, type, cacheControl) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const key = `${st.size}-${st.mtimeMs}`;
    const send = c => {
      const head = { 'Content-Type': type, 'Cache-Control': cacheControl, 'ETag': c.etag, 'Vary': 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff' };
      if ((req.headers['if-none-match'] || '').split(/\s*,\s*/).includes(c.etag)) { res.writeHead(304, head); return res.end(); }
      const ae = req.headers['accept-encoding'] || '';
      let body = c.raw;
      if (c.br && /\bbr\b/.test(ae)) { body = c.br; head['Content-Encoding'] = 'br'; }
      else if (c.gz && /\bgzip\b/.test(ae)) { body = c.gz; head['Content-Encoding'] = 'gzip'; }
      head['Content-Length'] = body.length;
      res.writeHead(200, head); res.end(body);
    };
    const c = fileCache.get(file);
    if (c && c.key === key) return c.ready.then(() => send(c));
    // build once per file change, off the main thread (zlib's thread pool), so chat never waits on it
    const entry = { key, etag: '', raw: null, br: null, gz: null };
    entry.ready = fs.promises.readFile(file).then(async raw => {
      entry.raw = raw;
      entry.etag = `"${crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16)}"`;
      if (/^text\/|svg/.test(type) && raw.length > 1024) { // pictures are already compressed
        const z = require('util').promisify;
        [entry.br, entry.gz] = await Promise.all([
          z(zlib.brotliCompress)(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
          z(zlib.gzip)(raw, { level: 9 }),
        ]);
      }
    });
    fileCache.set(file, entry);
    entry.ready.then(() => send(entry), () => { if (fileCache.get(file) === entry) fileCache.delete(file); res.writeHead(404); res.end('not found'); });
  });
}

function handler(req, res) {
  if (!hostOk(req.headers.host)) { res.writeHead(421, { 'Content-Type': 'text/plain' }); return res.end('Wrong address for AeroChat.'); }
  if (req.method !== 'GET' && !originOk(req)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('Requests from other websites are not allowed.'); }
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) return serveFile(req, res, INDEX, 'text/html; charset=utf-8', 'no-cache');
  // ChrisChat: the phone app (Add to Home Screen on iPhone, Install on Android). Name from AEROCHAT_APP_NAME, default AeroChat.
  if (req.method === 'GET' && url.pathname === '/manifest.webmanifest') return appManifest(res);
  if (req.method === 'GET' && url.pathname === '/sw.js') return serveFile(req, res, path.join(__dirname, 'public', 'sw.js'), 'text/javascript; charset=utf-8', 'no-cache');
  // the page's own files: public/<name>.js or .css (and design.html), plus art/<name>.<svg|webp|png>; names can't hold a / or a dot-dot
  const pageM = /^\/(?:[a-z0-9-]{1,40}\.(js|css)|design\.(html))$/.exec(url.pathname);
  const pageType = pageM && { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', html: 'text/html; charset=utf-8' }[pageM[1] || pageM[2]];
  // also img/aNN.jpg: the Stage 4 backdrop and planet photos
  const artM = /^\/art\/([a-z0-9-]{1,60})\.(svg|webp|png)$/.exec(url.pathname) || /^\/img\/(a[0-9]{1,3}|insta|wall-[a-z]{1,20})\.(jpg)$/.exec(url.pathname);
  if (req.method === 'GET' && (pageType || artM)) {
    const file = path.join(__dirname, 'public', url.pathname.slice(1));
    const type = pageType || { svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }[artM[2]];
    return serveFile(req, res, file, type, artM ? 'public, max-age=86400' : 'no-cache');
  }
  if (req.method === 'GET' && url.pathname.startsWith('/app/')) return appDownload(res, url.pathname.slice(5));
  if (req.method === 'GET' && url.pathname === '/events') return events(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/icon/')) return icon(req, res, url.pathname.slice(6));
  if (req.method === 'POST' && url.pathname === '/login') return login(req, res);
  if (req.method === 'POST' && url.pathname === '/api') return api(req, res);
  if (req.method === 'POST' && url.pathname === '/dmfile') return dmUpload(req, res, url);
  if (req.method === 'POST' && url.pathname === '/emoji') return emojiUpload(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/emoji/')) return emojiGet(req, res, url, url.pathname.slice(7));
  if (req.method === 'POST' && url.pathname === '/pic') return picUpload(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/pic/')) return picGet(req, res, url, url.pathname.slice(5));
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
  archive.init(DATA_DIR);
  load();
  clearFilesOnce(log); sweepFiles();
  findPublicHost();
  civ.init({
    dataDir: DATA_DIR, store,
    notify: civNotify,
    // game news goes only to its own room (Joey: it was spam in the normal rooms), tagged with the player it's about
    broadcast: (text, who) => pushMsg(GALAXY_ROOM, { sys: 'galaxy', who: who || 'Galaxy', text, ts: now() }),
    award: (key, n) => {
      const acc = accounts.get(key);
      if (!acc) return;
      eco(acc).points += n;
      save('accounts');
      if (sessionOf(key)) tell(key, 'eco', ecoView(acc));
    },
    spend: (key, n) => {
      const acc = accounts.get(key);
      if (!acc || eco(acc).points < n) return false;
      eco(acc).points -= n;
      save('accounts');
      if (sessionOf(key)) tell(key, 'eco', ecoView(acc));
      return eco(acc).points;
    },
    petOf: key => { // the pet helps at one colony: civ.js only gets this snapshot
      const acc = accounts.get(key);
      if (!acc) return null;
      const L = eco(acc).pet.life, v = petLife.publicView(eco(acc).pet);
      return v.dead || v.daycare ? null : { stage: v.stage, form: v.stage === 'adult' ? L.form || 'cheery' : '', sick: v.sick };
    },
    isAdmin: key => key === ADMIN,
    resetBubbles: stamp => { // Galaxy 2.0: accounts backed up first, then every account's Bubbles back to a new account's. Nothing else changes
      try { fs.writeFileSync(file(`accounts-before-galaxy2-${stamp}.json`), JSON.stringify([...accounts.values()])); }
      catch (e) { return 'the accounts backup could not be saved: ' + e.message; }
      for (const acc of accounts.values()) if (acc.eco) acc.eco.points = STARTER_POINTS;
      save('accounts');
      for (const s of online()) { const acc = accounts.get(s.key); if (acc) send(s, 'eco', ecoView(acc)); }
      return '';
    },
  });
  setInterval(petMinute, 60000).unref();
  setInterval(sendHeld, 15000).unref(); // notifications an open chat held back
  setInterval(nightTick, 60000).unref();
  setInterval(() => { const text = civ.dayLine(); if (text) pushMsg('Lobby', { sys: 'galaxy', who: 'Galaxy', text, ts: now() }); }, 60000).unref(); // one line an evening, only when somebody played
  setInterval(sweepFiles, 600000).unref();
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
    online: () => onePer(online()).length,
    stop: () => { flush(true); civ.flush(true); servers.forEach(srv => srv.close()); },
  }));
}

module.exports = { start, tailscaleIPs, PORT, _accounts: accounts, _invites: invites, _sessions: sessions, _dms: dms, _dmFiles: dmFiles, _FILES: FILES, _sweepFiles: sweepFiles, _makeRoom: makeRoom, _sendHeld: sendHeld, _held: held, _pics: pics, _groups: groups, _test: { privateIp, pushEncrypt, civNotify }, _petMinute: petMinute, _nights: () => nights, _nightTick: nightTick, _rooms: rooms, _roomPet: () => roomPetGet() }; // _accounts, _sessions: for tests

if (require.main === module) {
  start().then(r => {
    r.failed.forEach(f => console.log(`Could not listen on ${f.host}: ${f.error}`));
    if (!r.bound.some(h => h !== '127.0.0.1')) console.log('(Tailscale not connected: only this PC can join right now)');
  });
  const bye = () => { flush(true); civ.flush(true); process.exit(0); };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
}
