// Star Colonies: the saved galaxy, helpers, world making, players, colony math, ships, tourists.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const path = require('path');
const fs = require('fs');
const civ = require('./shared');
Object.assign(civ, {
  mods, petBonus, logTo, save, derive, shipStats, canPay, pay, settle, takePack, gain, syncPlots, rng, usePack, dockedAt, settlePlayer, wiltAt,
  fleetCap, upCost, presOf, toursAt, cropYield, growMs, cropLocked, shipView, foodCap, player, settleMeals, shipPos, makeName, newPlanet, newColony,
  collectAt, buildCost, shortBy, tierFor, wonderStart, finish, goOn, repaired, harvestAt, galaxy2, load, flush,
});

// ===================== state =====================
civ.DATA_DIR = path.join(__dirname, '..');
civ.world = null;           // { v, seed, systems, planets: {id: planet}, players: {key: player}, invasions: [], nextId }
civ.notify = () => {};      // (key, event, data) -> sends to that player if online
civ.broadcast = (text, who) => civ.addNews(who ? `${who}: ${text}` : text); // (text, who) -> a line in the Galaxy News room (and the Hub's news); who = the player it's about, or none for galaxy-wide news
civ.award = () => {};       // (key, bubbles) -> adds Bubbles to that member
civ.petOf = () => null;      // (key) -> { stage, form, sick } of that member's pet (civ.js knows nothing else about pets)
civ.spend = () => false;    // (key, bubbles) -> takes Bubbles; returns what's left, or false if they don't have enough
civ.isAdmin = () => false;  // (key) -> true for the AeroChat admin
civ.resetBubbles = () => 'the server cannot reset Bubbles'; // (stamp) -> backs up the accounts and puts every account's Bubbles back to the start; '' or why not
civ.saveTimer = null;
civ.store = null; // store.js, from the server (tests and the sim run without it)
civ.rand = Math.random;     // swapped in tests
const now = () => Date.now();
const on = stage => civ.CFG.lightStage >= (civ.CFG.lateStages[stage] || stage) && !civ.CFG.stagesOff.includes(stage);        // is this stage of the ultralight update live?
const since = stage => civ.world.light.start[stage];    // when it went live in this world: old crops and colonies get their grace from here
const H = 3600000;

// stage 32: what building levels 6 to 10 need, by building (every level needs these, times its level above 5)
const LATE_MAT = {
  dome: ['luxury', 'cores'], farm: ['luxury', 'alloy'], oxygen: ['luxury', 'cores'], water: ['luxury', 'cores'], climate: ['luxury', 'cores', 'contracts'],
  mine: ['alloy', 'cores'], solar: ['alloy', 'cores'], storage: ['alloy', 'contracts'], market: ['contracts', 'luxury'], spaceport: ['contracts', 'alloy'],
  lab: ['cores', 'contracts'], turret: ['alloy', 'cores', 'contracts'], shield: ['alloy', 'cores', 'contracts'], park: ['luxury', 'contracts'],
};
const LATE_SHIPS = ['defender', 'interceptor', 'burner', 'lancer', 'tender', 'cruiser', 'cargo']; // warships and Cargo Ships
// stage 32: one Wonder for each planet type. more = this much more of these, room = more housing; every Wonder also adds wonderMoney32 Money
const WONDERS = {
  lush: { name: 'Hanging Gardens', icon: '🌿', more: {}, room: 0.25, text: '25% more room for colonists' },
  crystal: { name: 'Prism Spire', icon: '💎', more: { crystal: 0.3, science: 0.2 }, text: '30% more Crystal and 20% more Science' },
  ocean: { name: 'Tide Engine', icon: '💧', more: { energy: 0.3, minerals: 0.3 }, text: '30% more Energy and Minerals' },
  desert: { name: 'Sun Forge', icon: '🔆', more: { metal: 0.3, titanium: 0.3 }, text: '30% more Metal and Titanium' },
  frozen: { name: 'Deep Ice Observatory', icon: '🔭', more: { science: 0.3, quantum: 0.3 }, text: '30% more Science and Quantum Fragments' },
  volcanic: { name: 'Magma Foundry', icon: '🔥', more: { titanium: 0.3, energy: 0.3 }, text: '30% more Titanium and Energy' },
  mystery: { name: 'Beacon of the Ancients', icon: '🛸', more: { alientech: 0.5, science: 0.2 }, text: '50% more Alien Tech and 20% more Science' },
};
// ---------- helpers ----------
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const scaleCost = (cost, level, g = civ.CFG.costGrowth) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v * g ** (level - 1))]));
// stage 20: upper levels take Money too. Refunds of old levels use scaleCost, so nobody gets Money back that was never paid
function buildCost(cost, level) {
  const c = scaleCost(cost, level);
  if (on(20) && level >= (on(24) ? civ.CFG.buildMoneyFrom24 : civ.CFG.buildMoneyFrom)) c.money = (c.money || 0) + Math.round((on(24) ? civ.CFG.buildMoney24 : civ.CFG.buildMoney) * Math.max(c.metal || 0, c.food || 0, c.minerals || 0));
  if (on(24) && level >= civ.CFG.buildRareFrom) { const top = Math.max(c.metal || 0, c.food || 0, c.minerals || 0); c.crystal = (c.crystal || 0) + Math.round(civ.CFG.buildCrystal * top); if (level >= civ.CFG.maxLevel) c.quantum = (c.quantum || 0) + Math.max(1, Math.round(civ.CFG.buildQuantum * top)); }
  return c;
}
// stage 32: the top building level, what the next level of a building costs (materials above maxLevel), and the daily upkeep
const buildTop = () => (on(32) ? civ.CFG.top32 : civ.CFG.maxLevel);
function upCost(kind, level) {
  if (!(on(32) && level > civ.CFG.maxLevel)) return buildCost(civ.BUILD[kind].cost, level);
  const c = buildCost(civ.BUILD[kind].cost, level), n = civ.CFG.lvlMat32 * (level - civ.CFG.maxLevel);
  for (const k of LATE_MAT[kind] || ['alloy', 'cores']) c[k] = n;
  return c;
}
const upkeepOf = col => (on(32) ? col.buildings.reduce((a, b) => a + Math.max(0, b.level - civ.CFG.maxLevel), 0) * civ.CFG.upkeep32 : 0);
const shipTop = s => (on(32) && LATE_SHIPS.includes(s.cls) ? civ.CFG.shipTop32 : civ.CFG.maxLevel);
const oldBuildCost = (cost, level) => { const c = scaleCost(cost, level); if (level >= civ.CFG.buildMoneyFrom) c.money = (c.money || 0) + Math.round(civ.CFG.buildMoney * Math.max(c.metal || 0, c.food || 0, c.minerals || 0)); return c; }; // stage 20's price
function canPay(res, cost) { return Object.entries(cost).every(([k, v]) => (res[k] || 0) >= v); }
function pay(res, cost) { for (const [k, v] of Object.entries(cost)) res[k] = round((res[k] || 0) - v, 3); }
function gain(res, amt) { for (const [k, v] of Object.entries(amt)) res[k] = round((res[k] || 0) + v, 3); }
const scaleAmt = (amt, f) => Object.fromEntries(Object.entries(amt).map(([k, v]) => [k, Math.max(1, Math.round(v * f))]));
// stage 34: fixed rewards grow with the player's economy. f = Money an hour / grow34.base, from 1 up to grow34.max; only the grow34.res resources grow
const growOf = k => (on(34) && k ? clamp(civ.moneyPerHour(k) / civ.CFG.grow34.base, 1, civ.CFG.grow34.max) : 1);
const growAmt = (amt, f) => (f <= 1 ? amt : Object.fromEntries(Object.entries(amt).map(([r, v]) => [r, civ.CFG.grow34.res.includes(r) ? Math.round(v * f) : v])));
function shortBy(res, cost) {
  return Object.entries(cost).filter(([k, v]) => (res[k] || 0) < v).map(([k, v]) => `${Math.ceil(v - (res[k] || 0))} ${civ.RES[k].name}`).join(', ');
}
const amtText = amt => Object.entries(amt).filter(([, v]) => v > 0).map(([k, v]) => `${civ.RES[k].icon} ${Math.round(v)} ${civ.RES[k].name}`).join(', ');
const err = (error, code = 400) => ({ code, error });
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const get = (o, k) => (has(o, String(k)) ? o[String(k)] : undefined);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pickW = items => { const tot = items.reduce((a, [, w]) => a + w, 0); let r = civ.rand() * tot; for (const [v, w] of items) { if ((r -= w) <= 0) return v; } return items[items.length - 1][0]; };

// ---------- world generation ----------
// Names for NEW worlds (2026-12-14 hand-made pass). The live world keeps its names unless tools/rename-systems.js is run.
const SYS_NAMES = ['Cirrus Reach', 'Clearwater', 'Meadow Cluster', 'Coral Shoals', 'Aqua Drift', 'Highland Halo', 'Glacier Run', 'Bluewater', 'Dewfall', 'Evergreen Arc', 'Sunrise Belt', 'Harbor Lights'];
const SYL_A = ['Zi', 'Mo', 'Lu', 'Pi', 'Ko', 'Bu', 'Fi', 'Nu', 'Ta', 'Wo', 'Qu', 'Ri', 'Sa', 'Yo', 'Ve', 'Gli', 'Plu', 'Zu'];
const SYL_B = ['bo', 'ra', 'li', 'mi', 'zo', 'na', 'pa', 'ku', 'ri', 'lo', 'bi', 'zz', 'mo', 'te'];
const SYL_C = ['', '', '', ' Prime', ' II', ' Minor', 'ia', 'on', 'ix', ' Major', 'a', 'us'];
const STAR_COLORS = ['gold', 'blue', 'pink', 'mint'];

function makeName(r) {
  const p = a => a[Math.floor(r() * a.length)];
  return p(SYL_A) + p(SYL_B) + (r() < 0.4 ? p(SYL_B) : '') + p(SYL_C);
}
function makeDeposits(type, r) {
  const t = civ.PTYPES[type];
  const deps = t.deposits.map(([res, rich]) => ({ res, rich: clamp(rich + (r() < 0.3 ? 1 : 0), 1, 3) }));
  for (const [res, rich] of t.extra) if (r() < 0.45 && !deps.some(d => d.res === res)) deps.push({ res, rich });
  return deps.slice(0, 4);
}
function newPlanet(r, { type, sys, slot, home = false, name }) {
  const s = civ.world.systems[sys];
  const ang = slot * (Math.PI * 2 / (civ.CFG.planetsPerSystem + civ.CFG.homesPerSystem)) + r() * 0.4;
  const d = 58 + (slot % 3) * 22 + r() * 8;
  const id = 'p' + (civ.world.nextId++);
  civ.world.planets[id] = {
    id, name: name || makeName(r), type, sys, slot,
    x: Math.round(s.x + Math.cos(ang) * d), y: Math.round(s.y + Math.sin(ang) * d * 0.8),
    size: round(0.8 + r() * 0.45, 2), hue: Math.round((r() - 0.5) * 40), ring: r() < 0.25, moon: r() < 0.3,
    deposits: makeDeposits(type, r), habBase: clamp(civ.PTYPES[type].hab + Math.round((r() - 0.5) * 6), 2, 40),
    home, explored: home, discoveredBy: null, colony: null,
  };
  return civ.world.planets[id];
}
function generateWorld() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const r = rng(seed);
  civ.world = { v: 2, seed, systems: [], planets: {}, players: {}, invasions: [], nextId: 1 };
  const cols = 3;
  const names = [...SYS_NAMES].sort(() => r() - 0.5);
  for (let i = 0; i < civ.CFG.systems; i++) {
    const cx = i % cols, cy = Math.floor(i / cols);
    civ.world.systems.push({
      id: i, name: names[i % names.length],
      x: Math.round(200 + cx * 400 + (r() - 0.5) * 120), y: Math.round(170 + cy * 330 + (r() - 0.5) * 90),
      star: STAR_COLORS[Math.floor(r() * STAR_COLORS.length)],
    });
  }
  const types = Object.keys(civ.PTYPES);
  for (let i = 0; i < civ.CFG.systems; i++) {
    for (let k = 0; k < civ.CFG.planetsPerSystem; k++) {
      const pool = i !== 4 ? types : ['lush', 'ocean', 'crystal', 'desert', 'mystery']; // the middle leans gentle
      newPlanet(r, { type: pool[Math.floor(r() * pool.length)], sys: i, slot: k });
    }
  }
}

// ---------- persistence ----------
function prepare() { // fills in what older worlds (and brand-new ones) don't have yet
  if (!civ.world.invasions) civ.world.invasions = [];
  if (!civ.world.trades) civ.world.trades = [];
  if (!civ.world.contracts) civ.world.contracts = [];
  if (!civ.world.news) civ.world.news = [];
  if (civ.world.event && civ.world.event.status === 'on' && !civ.EVENTS[civ.world.event.kind]) civ.world.event = null;
  civ.world.v = 2;
}
function load() {
  const f = path.join(civ.DATA_DIR, 'world.json');
  if (civ.store) civ.world = civ.store.read(f); // a damaged galaxy comes back from its last good copy, or the server refuses to start
  else { let raw = null; try { raw = fs.readFileSync(f, 'utf8'); } catch { /* first run */ } civ.world = raw === null ? null : JSON.parse(raw); }
  if (!civ.world || !civ.world.planets) { generateWorld(); save(); }
  prepare();
  if (!civ.world.light || !civ.world.light.start) civ.world.light = { start: {} };
  const month = since(11);
  for (let i = 1; i <= 26; i++) if (!on(i)) delete civ.world.light.start[i]; else if (!since(i)) civ.world.light.start[i] = now(); // each stage starts its own clock the first time it runs
  if (on(11)) {
    for (const p of Object.values(civ.world.players)) if (p.home) civ.seasonOf(p);
    if (!month) civ.addNews('🎖️ Month 1 has begun! Earn ranks, take on weekly goals and leave standing orders behind. See the Month tab in the Hub.');
  }
}
// ---------- Galaxy 2.0 ----------
// A full reset (owner, 2026-12-17): a new empty galaxy for everyone, every account's Bubbles back to a new player's, nothing refunded.
// AeroChat itself (accounts, friends, messages, rooms, pets, shop items) is untouched. Backups first, both, or it doesn't run:
// world-before-galaxy2-<time>.json here, accounts-before-galaxy2-<time>.json from the server. Undo: stop the server, put both back.
function galaxy2() {
  const t = now(), stamp = new Date(t).toISOString().replace(/[:.]/g, '-');
  try { fs.writeFileSync(path.join(civ.DATA_DIR, `world-before-galaxy2-${stamp}.json`), JSON.stringify(civ.world)); }
  catch (e) { return 'Galaxy 2.0 did not start, because the world backup could not be saved: ' + e.message; }
  const bad = civ.resetBubbles(stamp);
  if (bad) return 'Galaxy 2.0 did not start: ' + bad;
  const light = civ.world.light, nextEv = civ.world.nextEv, was = Object.keys(civ.world.players);
  generateWorld();
  prepare();
  civ.world.light = light; // the stages stay on, with their own clocks
  if (nextEv) civ.world.nextEv = nextEv; // event ids never repeat
  civ.world.galaxy2 = t;
  flush(true);
  civ.broadcast('🌌 Galaxy 2.0 has begun! Everyone starts Star Colonies again from scratch, in a brand-new galaxy. Found your colony!');
  for (const k of was) civ.notify(k, 'civ', { kind: 'galaxy2' }); // open pages go to the start screen: pick a home world again
  return '';
}
function save() { if (!civ.saveTimer) civ.saveTimer = setTimeout(() => flush(), 1000); }
function flush(sync) {
  if (!civ.world) return;
  clearTimeout(civ.saveTimer); civ.saveTimer = null;
  const f = path.join(civ.DATA_DIR, 'world.json');
  if (civ.store) return (sync ? civ.store.writeSync : civ.store.write)(f, civ.world);
  const data = JSON.stringify(civ.world);
  if (sync) { fs.writeFileSync(f + '.tmp', data); fs.renameSync(f + '.tmp', f); }
  else fs.writeFile(f + '.tmp', data, e => { if (!e) fs.rename(f + '.tmp', f, () => {}); });
}

// ---------- players ----------
// ---------- presidents (stage B) ----------
// part counts must match public/pres.js PARTS
const PRES_PARTS = { skin: 6, hair: 6, hairC: 10, suit: 8, suitC: 10, hat: 8, acc: 6 };
const presPrice = (part, v) => ((civ.CFG.presPrices[part] || [])[v]) || 0;
function defaultPres(name) {
  let h = 2166136261;
  for (const ch of String(name || '').toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const pick = n => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h % n; };
  return { skin: pick(6), hair: pick(5), hairC: pick(10), suit: 0, suitC: pick(10), hat: 0, acc: 0, owned: [] };
}
// the president with only the parts the player may wear (anything unknown or not owned falls back)
function presOf(p) {
  if (!p) return null;
  const out = {};
  for (const [k, n] of Object.entries(PRES_PARTS)) { const v = p.pres && p.pres[k]; out[k] = Number.isInteger(v) && v >= 0 && v < n ? v : 0; }
  return out;
}

function player(key, name) {
  let p = civ.world.players[key];
  if (!p) p = civ.world.players[key] = { name, res: Object.fromEntries(civ.RES_KEYS.map(k => [k, civ.CFG.startRes[k] || 0])), home: null, colonies: [], log: [], made: now() };
  if (name) p.name = name;
  // fields added after the first version: filled in for older saves
  p.tech = p.tech || []; p.research = p.research || null; p.ships = p.ships || []; p.yard = p.yard || null;
  p.nextShip = p.nextShip || 0; p.reports = p.reports || []; p.trophies = p.trophies || {};
  p.cosmetics = p.cosmetics || []; p.quests = p.quests || []; p.cheered = p.cheered || {}; p.daily = p.daily || null; p.tut = p.tut || []; civ.st(p);
  if (p.res.money == null) p.res.money = civ.CFG.startRes.money;
  if (!p.pres) p.pres = defaultPres(p.name || key);
  if (!Array.isArray(p.pres.owned)) p.pres.owned = [];
  return p;
}
function logTo(key, icon, text, alert = false) {
  const p = civ.world.players[key];
  if (!p) return;
  const entry = { ts: now(), icon, text, alert };
  p.log.unshift(entry);
  p.log.length = Math.min(p.log.length, civ.CFG.logMax);
  civ.notify(key, 'civ', { kind: 'log', entry });
}
// What a player's research adds up to.
function mods(p) {
  const m = on(7) ? { ...(civ.world.perks || {}) } : {}; // finished galaxy projects
  if (on(10) && civ.world.museum) for (const g of Object.keys(civ.world.museum.done)) for (const [k, v] of Object.entries(civ.SETS[g].perk)) m[k] = (m[k] || 0) + v; // full museum sets
  for (const id of (p && p.tech) || []) for (const [k, v] of Object.entries(civ.effOf(id))) m[k] = (m[k] || 0) + v;
  if (on(24) && p && p.deep) for (const [k, n] of Object.entries(p.deep)) if (civ.DEEP[k]) { const D = civ.DEEP[k]; m[D.mod] = (m[D.mod] || 0) + D.step * n; if (D.mod2) m[D.mod2] = (m[D.mod2] || 0) + D.step2 * n; }
  if (on(24) && p && p.alien) for (const [k, n] of Object.entries(p.alien)) if (civ.ALIEN[k]) for (const [x, v] of Object.entries(civ.ALIEN[k].mods)) m[x] = (m[x] || 0) + v * n;
  const ev = civ.activeEvent();
  if (ev && civ.EVENTS[ev.kind].eff) for (const [k, v] of Object.entries(civ.EVENTS[ev.kind].eff)) m[k] = (m[k] || 0) + v;
  return m;
}
const modsOf = key => mods(civ.world.players[key]);
// stage 20: exploring and founding cost Money, light at first
const tripCost = (p, kind) => kind === 'explore' ? (p.trips ? Math.min(civ.CFG.tripMax, Math.round(civ.CFG.tripFirst * civ.CFG.tripGrow ** (p.trips - 1))) : 0)
  : kind === 'colonize' ? civ.CFG.landCost[Math.min(civ.CFG.landCost.length - 1, p.colonies.length)] : 0;
const maxColonies = p => civ.CFG.baseColonies + (mods(p).colonies || 0);
function fleetCap(p) {
  let lv = 0;
  for (const id of p.colonies) { const c = civ.world.planets[id] && civ.world.planets[id].colony; if (c) for (const b of c.buildings) if (b.kind === 'spaceport') lv += b.level; }
  return civ.CFG.fleetBase + civ.CFG.fleetPerSpaceport * lv + (mods(p).fleet || 0);
}
const spaceportLevel = planet => Math.max(0, ...planet.colony.buildings.filter(b => b.kind === 'spaceport').map(b => b.level));

// ---------- colony math ----------
const levelOf = b => (b.lapse && b.level > civ.CFG.maxLevel ? civ.CFG.maxLevel : b.level); // working level (an upgrade in progress keeps the old level working; stage 32: unpaid upkeep keeps late levels at maxLevel)
function tierFor(hab) { let t = 0; civ.CFG.tiers.forEach((x, i) => { if (hab >= x.min) t = i; }); return t; }
const maxFarm = col => Math.max(0, ...col.buildings.filter(b => b.kind === 'farm').map(levelOf));
const mineLevel = (res, m) => Math.max(1, civ.MINE[res].level + (m.mineReq || 0));
// top = the highest level this building had before raiders damaged it (stage 26): what you built once goes back up at the old speed
const buildMs = (kind, level, m = {}, top = 0) => (on(32) && level > civ.CFG.maxLevel ? Math.round(buildMs0(kind, civ.CFG.maxLevel, m, 0) * civ.CFG.topTime32) : buildMs0(kind, level, m, top));
const buildMs0 = (kind, level, m = {}, top = 0) => Math.round(civ.BUILD[kind].mins * 60000 * civ.CFG.timeGrowth ** (level - 1) * (1 + (m.buildTime || 0)) * (on(26) && level > top ? civ.CFG.lateBuild[level] || 1 : 1) / (1 + (m.haste || 0)) / civ.CFG.speed);
const builders = m => civ.CFG.builders + (m.builders || 0);
// how many constructions at once here: a Factory has one builder more, and repairs after a lost raid keep every builder busy (stage 24)
const landPrice = col => ((col.land || 0) >= civ.CFG.landMax ? null : { money: Math.round(civ.CFG.landFirst * civ.CFG.landGrow ** (col.land || 0)), crystal: Math.round(civ.CFG.landCrystal * civ.CFG.landGrow ** (col.land || 0)) }); // stage 24: the next building spot that Money can buy here
const crewsOf = (col, m) => (damaged(col) ? 0 : builders(m) + (on(24) && roleOf(col) === 'factory' ? 1 : 0));
const damaged = col => !!(on(24) && col.fix);
const rushCost = (b, t = now()) => Math.max(on(24) ? civ.CFG.rushMin24 : civ.CFG.rushMin, Math.ceil((b.done - t) / 60000 * civ.CFG.speed * (on(24) ? civ.CFG.rushPerMin24 : civ.CFG.rushPerMin)));
// owner's ships sitting at this planet (not flying, not broken)
function dockedAt(planet) {
  const p = planet.colony && civ.world.players[planet.colony.owner];
  return p ? p.ships.filter(s => s.at === planet.id && !s.mission && s.hp > 0) : [];
}

// Everything derived from a colony's buildings right now: power, crew, habitability, rates.
const petCache = {}; // key -> { t, v }: derive() runs on every read
function petBonus(key, planetId) {
  const p = civ.world.players[key];
  if (!on(6) || !p || (p.petAt && p.colonies.includes(p.petAt) ? p.petAt : p.home) !== planetId) return {};
  let c = petCache[key];
  if (!c || now() - c.t > 30000) c = petCache[key] = { t: now(), v: civ.petOf(key) };
  return (c.v && !c.v.sick && civ.CFG.pet[c.v.form || c.v.stage]) || {};
}
const prepIs = inv => inv.prep || (inv.order && civ.ORDERS[inv.order].as); // what the colony is doing for this raid: your choice, else the standing order
const prepOn = planet => { const inv = civ.activeInvasion(planet.id); return inv && prepIs(inv); };
// Colonists eat from the owner's stockpile while the owner is around; a well fed colony makes more and grows faster.
const mealEats = (tier = 0) => civ.CFG.mealPerColonist * (civ.CFG.mealTier[tier] || 1), mealPlus = () => civ.CFG.mealBonus, mealKeep = () => (on(10) ? 0 : civ.CFG.mealReserve); // Food per colonist an hour, and what a meal adds
const cheersOn = col => (on(37) && col.cheerUp && col.cheerUp.until > col.t ? 1 : 0); // stage 37: is somebody's cheer still lifting production, as of the moment the colony is worked out to
const feasting = col => on(10) && (col.feast || 0) > col.t; // as of the moment the colony is worked out to
const feastCost = col => ({ food: Math.max(civ.CFG.feastMin, Math.round(col.pop * civ.CFG.feastPerColonist)) });
const fedNow = col => { const o = civ.world.players[col.owner]; return !!(on(8) && civ.CFG.mealPerColonist && o && (o.res.food || 0) > mealKeep() && now() < (o.seen || 0) + civ.CFG.offlineHours * H); };
// col.role = { id, t: when it was chosen, from: when it starts to work, on: it works, pack: when its last pack was made }. Going back to all-round clears id.
const roleOf = col => (on(13) && col.role && col.role.on && col.role.id) || null;
function packDue(col, t) { // can this colony make a pack now?
  const R = civ.ROLES[roleOf(col)], p = civ.world.players[col.owner]; if (!R || !R.pack || !p) return false;
  return t >= col.role.pack + civ.CFG.packHours * H / civ.CFG.speed && packsOf(p)[R.pack] < civ.CFG.packMax && canPay(p.res, scaleAmt(civ.PACKS[R.pack].cost, civ.CFG.packKeep));
}
const packsOf = p => (p.packs = p.packs || { rations: 0, parts: 0 });
const roleDue = (col, t) => !!(on(13) && col.role && (!col.role.on && col.role.id && col.role.from <= t || packDue(col, t)));
function roleWork(planet, t) {
  const col = planet.colony, p = civ.world.players[col.owner];
  if (col.role.id && !col.role.on && col.role.from <= t) { col.role.on = true; col.role.pack = col.role.from; logTo(col.owner, civ.ROLES[col.role.id].icon, `${planet.name} is a ${civ.ROLES[col.role.id].name} now.`); }
  if (!packDue(col, t)) return;
  const k = civ.ROLES[col.role.id].pack; pay(p.res, civ.PACKS[k].cost); p.packs[k]++; col.role.pack = t;
  logTo(col.owner, civ.PACKS[k].icon, `${planet.name} made ${civ.PACKS[k].name} for ${amtText(civ.PACKS[k].cost)}. You have ${p.packs[k]} of ${civ.CFG.packMax}.`);
  if (on(14)) civ.arkAuto(col.owner);
}
function takePack(p, inv, k) { usePack(p, k); (inv.packs = inv.packs || {})[k] = 1; }
function usePack(p, k) {
  if (packsOf(p)[k] >= civ.CFG.packMax) for (const id of p.colonies) { const c = civ.world.planets[id] && civ.world.planets[id].colony; if (c && c.role && c.role.on && civ.ROLES[c.role.id].pack === k) c.role.pack = Math.max(c.role.pack, now()); } // a full store: the clock waited
  p.packs[k]--;
}
function derive(planet, fed = fedNow(planet.colony)) {
  const col = planet.colony, T = civ.PTYPES[planet.type], m = modsOf(col.owner);
  const docked = dockedAt(planet);
  const cargoN = Math.min(3, docked.filter(s => s.cls === 'cargo').length), minerN = Math.min(2, docked.filter(s => s.cls === 'miner').length);
  let supply = 0, demand = 0, crew = 0, housing = civ.CFG.basePop, plots = 0, storage = 0, turrets = 0, guards = 0;
  const hab = { housing: 0, food: 0, energy: 0, env: 0, tech: 0, infra: 0, pet: petBonus(col.owner, planet.id).hab || 0, industry: 0 };
  const R = civ.ROLES[roleOf(col)] || {}; // stage 13
  const WD = on(32) && col.wonder && col.wonder.on ? WONDERS[planet.type] : null; // stage 32
  const dirty = on(5) && !m.cleanMine && (col.founded >= since(5) || now() >= since(5) + civ.CFG.industryGraceHours * H);
  for (const b of col.buildings) {
    const L = levelOf(b), d = civ.BUILD[b.kind];
    if (!L) continue;
    supply += (d.supply || 0) * civ.CFG.powerPerGenerator * L * T.energy * (1 + (m.power || 0));
    demand += (d.power || 0) * L;
    crew += (b.kind === 'mine' && m.autoMine ? 0 : (d.crew || 0)) * L;
    housing += (d.housing || 0) * L;
    plots += (d.plots ? d.plots + (m.plotsPerFarm || 0) : 0) * L;
    if (b.kind === 'storage') storage += L;
    if (d.defense) turrets += L;
    if (d.guard) guards += L;
    if (dirty) hab.industry -= (civ.CFG.industryHab[b.kind] || 0) * L;
    for (const [k, v] of Object.entries(d.hab || {})) hab[k] += v * L * (T.doubleHab === b.kind ? 2 : 1);
  }
  if (on(24)) housing = Math.round((housing + civ.CFG.waterRoom * civ.kindLevels(planet, 'water')) * (1 + (R.crop > 1 ? civ.CFG.farmRoom : 0) + (m.room || 0) + ((civ.PT24[planet.type] || {}).room || 0) + (WD && WD.room || 0)));
  const airy = Math.max(0, hab.env - civ.CFG.habCaps.env), over = Math.max(0, hab.infra - civ.CFG.habCaps.infra); // stage 24: what the caps cut off
  let nice = 0; if (on(24)) for (const b of col.buildings) if (b.kind === 'park' || civ.BUILD[b.kind].decor) nice += (civ.BUILD[b.kind].hab.infra || 0) * levelOf(b);
  const comfort = on(24) ? airy + Math.min(nice, over) : 0, spots = Math.min(civ.CFG.comfortMax, Math.floor(comfort / civ.CFG.comfortPer)), caves = on(24) && (civ.PT24[planet.type] || {}).spots || 0;
  hab.env += m.hab || 0;
  const powerEff = demand ? Math.min(1, supply / demand) : 1;
  hab.energy = demand === 0 && supply === 0 ? 0 : powerEff >= 1 ? 6 + Math.min(4, (supply - demand) / 3) : -Math.round((1 - powerEff) * 20);
  const pop = col.pop;
  const crewEff = crew ? Math.min(1, pop / crew) : 1;
  if (pop >= housing - 0.01 && housing > civ.CFG.basePop) hab.housing -= 2; // a bit crowded
  for (const k of Object.keys(hab)) hab[k] = Math.round(Math.min(civ.CFG.habCaps[k] + (k === 'env' ? m.hab || 0 : 0), hab[k]));
  const habTotal = clamp(planet.habBase + Object.values(hab).reduce((a, b) => a + b, 0), 0, 100);
  const tier = tierFor(habTotal);
  const bonus = 1 + civ.CFG.tiers[tier].bonus;
  const eff = powerEff * crewEff * bonus;
  const mineEff = powerEff * (m.autoMine ? 1 : crewEff) * bonus * (1 + (m.mineRate || 0)) * (1 + 0.25 * minerN);
  const prep = prepOn(planet), rates = {}; // per hour
  for (const b of col.buildings) {
    const L = levelOf(b), d = civ.BUILD[b.kind];
    if (!L) continue;
    if (b.kind === 'mine' && b.dep != null) {
      const dep = planet.deposits[b.dep];
      if (dep && L >= mineLevel(dep.res, m)) rates[dep.res] = (rates[dep.res] || 0) + civ.MINE[dep.res].rate * dep.rich * L * mineEff * (T.mine[dep.res] || 1) * (civ.RES[dep.res].rare ? 1 + (m.rareRate || 0) : 1) * (R.mine || 1);
    }
    if (d.supply) rates.energy = (rates.energy || 0) + civ.CFG.energyPerGenerator * L * T.energy * crewEff * bonus * (1 + (m.power || 0));
    if (d.science) rates.science = (rates.science || 0) + d.science * L * eff * T.science;
    if (d.money) rates.money = (rates.money || 0) + civ.CFG.marketPerLevel * L * eff * (1 + 0.05 * pop) * (R.market || 1);
  }
  if (pop > 0) rates.money = (rates.money || 0) + pop * civ.CFG.taxPerColonist * bonus; // colonist taxes
  if (on(24)) {
    if (rates.money) rates.money *= 1 + (m.income || 0) + civ.perkOf(civ.world.players[col.owner], 'cantina') + ((civ.PT24[planet.type] || {}).income || 0);
    if (m.make) for (const k of Object.keys(rates)) if (k !== 'money') rates[k] *= 1 + m.make;
    if (m.survey) { const n = Math.min(civ.CFG.surveyMax, docked.filter(s => s.cls === 'explorer').length); if (n) for (const [k, v] of Object.entries(civ.CFG.surveyEach)) rates[k] = (rates[k] || 0) + v * n; }
  }
  if (WD) { for (const [k, v] of Object.entries(WD.more)) if (rates[k]) rates[k] *= 1 + v; if (rates.money) rates.money *= 1 + civ.CFG.wonderMoney32; }
  if (prep === 'divert') for (const r of [...planet.deposits.map(x => x.res), 'science']) delete rates[r];
  if (prep === 'evacuate') for (const k of Object.keys(rates)) delete rates[k];
  for (const k of Object.keys(rates)) rates[k] = round(rates[k] * (1 + (fed ? mealPlus() : 0) + (feasting(col) ? civ.CFG.feastBonus : 0)) * (1 + civ.CFG.cheer37.plus * cheersOn(col)) * (R.all || 1) * (damaged(col) ? civ.CFG.fixSlow : 1), 2);
  const cap = Math.round((civ.CFG.bufferBase + storage * civ.CFG.bufferPerStorage) * (1 + (m.storage || 0) + (on(24) && R.mine > 1 ? civ.CFG.factoryCap : 0))) + 250 * cargoN;
  const caps = Object.fromEntries(civ.RES_KEYS.map(k => [k, civ.RES[k].rare ? Math.max(20, Math.round(cap * civ.CFG.rareBufferFactor)) : cap]));
  const cd = 1 + (m.colonyDef || 0) + (on(24) ? Math.min(civ.CFG.labDefMax, civ.CFG.labDef * civ.kindLevels(planet, 'lab')) : 0);
  const def = { core: civ.CFG.baseColonyDefense * cd, turret: turrets * civ.CFG.turretDefense * (1 + (m.turret || 0)) * cd, shield: guards * civ.CFG.shieldDefense * cd, tech: (m.planetDef || 0) * cd };
  const defense = Math.round(def.core + def.turret + def.shield + def.tech);
  return {
    supply: round(supply, 1), demand, powerEff: round(powerEff, 3), crew, crewEff: round(crewEff, 3), housing, plots, hab, habTotal, tier, rates, caps,
    slots: civ.CFG.tiers[tier].slots + spots + caves + (on(24) ? col.land || 0 : 0), ...(on(24) ? { comfort, spots } : {}), slotsUsed: on(24) ? col.buildings.filter(b => !civ.BUILD[b.kind].decor).length : col.buildings.length, farmLevel: maxFarm(col), defense, def, ...(on(8) ? { fed, eats: round(pop * civ.CFG.mealPerColonist * civ.CFG.mealTier[tier], 1) } : {}), builders: crewsOf(col, m), cargoN, minerN,
  };
}

// Advance a colony from col.t to t, splitting the time at each construction finish.
function settle(planet, t = now()) {
  const col = planet.colony;
  if (!col) return;
  const auto = on(10) && col.farmUp.includes('replant'), crops = { n: 0, got: {} };
  for (let guard = 0; guard < (auto ? 2000 : 200) && col.t < t; guard++) {
    if (on(13) && col.role && col.role.id && !col.role.on && col.role.from <= col.t) roleWork(planet, col.t);
    if (col.fix && col.fix.until <= col.t) repaired(planet);
    const next = col.buildings.filter(b => b.done && b.done > col.t && b.done <= t).sort((a, b) => a.done - b.done)[0];
    const turn = on(13) && col.role && col.role.id && !col.role.on && col.role.from > col.t && col.role.from < (next ? next.done : t); // a role that starts in between
    const stop = turn ? col.role.from : next ? next.done : t, mend = damaged(col) && col.fix.until < stop, end = mend ? col.fix.until : stop; // the repairs are done in between
    if (auto) { // what it brings in is there for the next meal
      const w = Math.min(...col.plots.filter(p => p.crop).map(p => wiltAt(planet, p)).filter(w => w > col.t));
      if (w < end && !(feasting(col) && col.feast < w) && !(cheersOn(col) && col.cheerUp.until < w)) { advance(planet, w - col.t); col.t = w; autoHarvest(planet, w, crops); continue; }
    }
    if (on(32) && col.wonder && !col.wonder.on && col.wonder.at > col.t && col.wonder.at < end) { advance(planet, col.wonder.at - col.t); col.t = col.wonder.at; wonderDone(planet); continue; } // stage 32: a Wonder works from the moment it is done
    if (cheersOn(col) && col.cheerUp.until < end && !(feasting(col) && col.feast < col.cheerUp.until)) { advance(planet, col.cheerUp.until - col.t); col.t = col.cheerUp.until; delete col.cheerUp; continue; }
    if (feasting(col) && col.feast < end) { advance(planet, col.feast - col.t); col.t = col.feast; continue; } // stage 10: the party is over: the rest at the normal rate
    advance(planet, end - col.t);
    col.t = end;
    if (next && !turn && !mend) { finish(planet, next); goOn(planet, next, col.t); }
  }
  for (const b of col.buildings) if (b.done && b.done <= col.t) finish(planet, b);
  if (on(32) && col.wonder && !col.wonder.on && col.wonder.at <= Math.max(col.t, t)) { if (col.wonder.at > col.t) { advance(planet, col.wonder.at - col.t); col.t = col.wonder.at; } wonderDone(planet); }
  col.t = Math.max(col.t, t);
  if (col.fix && col.fix.until <= t) repaired(planet);
  if (roleDue(col, t)) roleWork(planet, t);
  if (on(4) && col.farmUp.includes('replant')) autoHarvest(planet, t, auto ? crops : null);
  if (crops.n) logTo(col.owner, '🔁', `The Auto-Replanter on ${planet.name} brought in ${crops.n} crop${crops.n === 1 ? '' : 's'} before ${crops.n === 1 ? 'it' : 'they'} wilted: ${amtText(crops.got)}.`);
}
// stage 32: a Wonder, one per colony, built over wonderHours32 in a Thriving colony or better
function wonderDone(planet) {
  const col = planet.colony, W = WONDERS[planet.type]; col.wonder.on = true;
  logTo(col.owner, '🏛️', `The ${W.name} on ${planet.name} is finished. The colony now has ${W.text} and ${Math.round(civ.CFG.wonderMoney32 * 100)}% more Money.`);
}
function wonderStart(key, planet) {
  const p = civ.world.players[key], col = planet.colony, W = WONDERS[planet.type];
  if (!W) return 'This planet has no Wonder.';
  if (col.wonder) return col.wonder.on ? `The ${W.name} already stands here.` : `The ${W.name} is already being built here.`;
  if (tierFor(derive(planet).habTotal) < civ.CFG.bizTier31) return `A Wonder needs a Thriving colony or better. Raise the habitability of ${planet.name} first.`;
  const cost = civ.CFG.wonder32;
  if (!canPay(p.res, cost)) return `The ${W.name} needs ${shortBy(p.res, cost)} more. Materials come from businesses: back other players’ businesses to get the kinds you don’t make.`;
  settle(planet); pay(p.res, cost);
  col.wonder = { kind: planet.type, at: now() + civ.CFG.wonderHours32 * H / civ.CFG.speed, on: false };
  logTo(key, '🏛️', `Work on the ${W.name} on ${planet.name} has begun. It takes ${civ.CFG.wonderHours32 / 24} days.`);
  return null;
}
// Hours without Food before colonists start to starve: 12 from stage 30 on, 2 before. A colony that was already hungry keeps its hours,
// so the hours count from when its Food ran out, and anybody already lost stays lost.
const hungerGrace = () => (on(30) ? civ.CFG.hungerGrace : civ.CFG.hungerGraceOld);
const hrsText = n => `${n} hour${n === 1 ? '' : 's'}`;
// Stage 10: first the hours with a meal, then the hours without. Meals only count for a day after the owner was last here, so a long holiday starves for at most a day minus the grace.
function starve(planet, owner, fed, without) {
  const col = planet.colony, was = Math.max(0, (col.hungry || 0) - 2 * fed), now2 = was + without; // they recover twice as fast as they get hungry
  col.hungry = round(now2, 4);
  if (!now2) { col.starved = 0; return; }
  const grace = hungerGrace(), deadly = Math.max(0, now2 - Math.max(was, grace));
  if (on(30) && was < grace - civ.CFG.hungerRemind && now2 >= grace - civ.CFG.hungerRemind && now2 < grace) logTo(col.owner, '🍽️', `Colonists on ${planet.name} have had no Food for ${hrsText(Math.floor(now2))}. They start to starve in about ${hrsText(Math.max(1, Math.round(grace - now2)))} unless they get some. Space Carrot seeds are free.`, true);
  let left = Math.max(Math.min(col.pop, civ.CFG.starveFloor), col.pop * Math.exp(-civ.CFG.starveRate * deadly));
  if (on(27) && col.folk) left = Math.max(left, Math.min(col.pop, civ.folkFloor(planet))); // stage 27: hunger never takes kids or the last grown-up, the same as raids
  const lost = col.pop - left;
  if (lost <= 0) return;
  const before = col.starved || 0;
  col.pop = round(left, 3); col.starved = before + lost; owner.starved = round((owner.starved || 0) + lost, 3);
  if (before < 1 && col.starved >= 1) logTo(col.owner, '💀', `Colonists on ${planet.name} are starving after ${hrsText(grace)} without Food. Some of them are lost every hour until they have Food again. Plant Space Carrots: the seeds are free.`, true);
  if (on(27) && col.folk) civ.folkStarve(planet);
}
// Colonies share one stockpile, so they are worked out hour by hour side by side: no colony eats a whole night's Food before the others get any.
function settleMeals(keys, t = now()) {
  let did = false;
  for (const key of keys) {
    const p = civ.world.players[key], homes = p.colonies.map(id => civ.world.planets[id]).filter(pl => pl && pl.colony); if (!homes.length) continue;
    const from = Math.max(t - 48 * H, Math.min(...homes.map(pl => pl.colony.t)));
    if (t - from >= H) { did = true; for (let q = from + H; q < t; q += H) for (const pl of homes) if (pl.colony.t < q) settle(pl, q); for (const pl of homes) settle(pl, t); }
    const eats = t < (p.seen || 0) + civ.CFG.offlineHours * H ? homes.reduce((a, pl) => a + pl.colony.pop * mealEats(derive(pl).tier), 0) : 0, hours = eats ? (p.res.food || 0) / eats : Infinity;
    if (hours < civ.CFG.hungerWarn && !p.foodWarned) { p.foodWarned = true; did = true; logTo(key, '🍽️', p.res.food > 0 ? `Your colonists have Food for about ${hrsText(Math.max(1, Math.round(hours)))} more. If it runs out, they start to starve after ${hrsText(hungerGrace())} without any.` : `Your colonists have run out of Food. They start to starve after ${hrsText(hungerGrace())} without any, so harvest or plant something soon. Space Carrot seeds are free.`, true); }
    else if (hours > civ.CFG.hungerWarn * 2 && p.foodWarned) p.foodWarned = false;
  }
  return did;
}
function advance(planet, ms) {
  if (ms <= 0) return;
  const col = planet.colony, hrs = ms / H * civ.CFG.speed;
  const meals = on(8) && civ.CFG.mealPerColonist > 0, d = derive(planet, meals);
  const t0 = col.t, t1 = col.t + ms;
  const cons = (civ.world.contracts || []).filter(c => c.status === 'active' && c.seller === col.owner && c.taxFrom < t1 && c.end > t0);
  const owner = civ.world.players[col.owner], from = on(4) ? Math.max(t0, since(4)) : t1; // overflow: from the start of its stage until the owner has been gone for a day
  const hereFor = owner ? clamp((Math.min(t1, (owner.seen || 0) + civ.CFG.offlineHours * H) - from) / ms, 0, 1) : 0; // the share of this stretch that it counts for
  let fedFor = 0; // the share of this stretch that they had a meal
  if (meals && owner) {
    const here = clamp((Math.min(t1, (owner.seen || 0) + civ.CFG.offlineHours * H) - Math.max(t0, since(8))) / ms, 0, 1), need = col.pop * civ.CFG.mealPerColonist * civ.CFG.mealTier[d.tier] * hrs * here;
    const eaten = Math.min(need, Math.max(0, (owner.res.food || 0) - mealKeep()));
    if (eaten > 0) { owner.res.food = round(owner.res.food - eaten, 3); fedFor = here * eaten / need; }
    if (on(10) && need > 0) starve(planet, owner, hrs * fedFor, hrs * Math.max(0, here - fedFor) * clamp((t1 - since(10)) / ms, 0, 1));
  }
  const party = feasting(col) ? civ.CFG.feastBonus : 0, mealK = meals ? (1 + mealPlus() * fedFor + party) / (1 + mealPlus() + party) : 1;
  for (const [k, rate] of Object.entries(d.rates)) {
    const v = rate * mealK;
    let made = v * hrs;
    for (const c of cons) if (c.res === k && made > 0) { // the buyer's share of what was made inside the contract's paying window
      const frac = (Math.min(t1, c.end) - Math.max(t0, c.taxFrom)) / ms;
      const take = v * hrs * frac * c.share / 100;
      if (take <= 0) continue;
      made -= take; c.got = round((c.got || 0) + take, 3);
      const buyer = civ.world.players[c.buyer];
      if (buyer) buyer.res[k] = round((buyer.res[k] || 0) + take, 3);
    }
    const total = (col.buf[k] || 0) + made, over = total - Math.max(d.caps[k], col.buf[k] || 0);
    col.buf[k] = round(Math.min(d.caps[k], total), 3);
    if (over > 0 && hereFor > 0 && !civ.RES[k].rare && civ.CFG.overflowKeep) owner.res[k] = round((owner.res[k] || 0) + over * hereFor * civ.CFG.overflowKeep, 3);
  }
  const grow = civ.CFG.popGrowthPerHour * Math.max(0.2, d.habTotal / 50) * hrs * (1 + civ.CFG.mealGrowth * fedFor);
  if (!on(10) || !((col.hungry || 0) > 0)) col.pop = round(Math.min(d.housing, col.pop + grow), 3); // nobody moves to a hungry colony
}
function finish(planet, b) {
  b.level++;
  b.done = null;
  const col = planet.colony, d = civ.BUILD[b.kind];
  if (b.kind === 'farm') syncPlots(planet);
  if (b.kind === 'mine' && b.dep == null) b.dep = bestDeposit(planet, b);
  logTo(col.owner, d.icon, `${d.name} ${b.level > 1 ? `reached level ${b.level}` : 'finished'} on ${planet.name}.`);
}
function repaired(planet) { delete planet.colony.fix; logTo(planet.colony.owner, '🔧', `${planet.name} is repaired. Everything runs at full speed again.`); }
// Orbital Assembly (stage 24): the crew goes on with the next level of what it just finished, unless you turned that off
function goOn(planet, b, t) {
  const col = planet.colony, p = civ.world.players[col.owner];
  if (!on(24) || !p || p.noAuto || b.done || civ.BUILD[b.kind].decor || b.level >= civ.CFG.maxLevel || t > (p.seen || 0) + civ.CFG.offlineHours * H) return;
  const m = mods(p); if (!m.autoBuild || col.buildings.filter(x => x.done).length >= crewsOf(col, m)) return;
  const cost = buildCost(civ.BUILD[b.kind].cost, b.level + 1); if (!canPay(p.res, cost)) return;
  pay(p.res, cost); b.started = t; b.done = t + buildMs(b.kind, b.level + 1, m, b.top);
}
function syncPlots(planet) {
  const col = planet.colony, m = modsOf(col.owner);
  const want = col.buildings.filter(b => b.kind === 'farm').reduce((a, b) => a + (civ.BUILD.farm.plots + (m.plotsPerFarm || 0)) * levelOf(b), 0);
  while (col.plots.length < want) col.plots.push({ crop: null, planted: 0, ready: 0 });
  if (col.plots.length > want) col.plots.length = want;
}
function bestDeposit(planet, b) {
  const m = modsOf(planet.colony.owner);
  let best = null, score = -1;
  planet.deposits.forEach((d, i) => { if (levelOf(b) >= mineLevel(d.res, m)) { const s = civ.MINE[d.res].rate * d.rich; if (s > score) { score = s; best = i; } } });
  return best;
}
// when a ripe crop stops being at its best. Crops that were already ripe when stage 4 came get their full window from then.
function wiltAt(planet, p) {
  if (!p.crop) return null;
  return !on(4) || modsOf(planet.colony.owner).noWilt ? Infinity : Math.max(p.ready, since(4)) + civ.CROPS[p.crop].window * H / civ.CFG.speed;
}
// takes one ripe plot into `got` (and replants it); the caller has checked that it's ripe
function reap(planet, owner, p, t, got) {
  let crop = p.crop; const col = planet.colony, f = t > wiltAt(planet, p) ? civ.CFG.wiltYield : 1;
  gain(got, f === 1 ? cropYield(planet, crop) : scaleAmt(cropYield(planet, crop), f));
  p.crop = null; p.planted = 0; p.ready = 0;
  const combined = Object.fromEntries(civ.RES_KEYS.map(k => [k, (owner.res[k] || 0) + (got[k] || 0)]));
  if (on(10) && civ.CROP_OLD[crop]) crop = cropLocked(planet, civ.CROP_OLD[crop]) ? 'carrot' : civ.CROP_OLD[crop];
  if (!col.farmUp.includes('replant')) return false;
  // col.reseed: the crop the owner picked for the Auto-Replanter. When it can't be planted right now, the same crop goes back in
  crop = [on(37) && col.reseed, crop].find(c => c && get(civ.CROPS, c) && !cropLocked(planet, c) && canPay(combined, civ.CROPS[c].seed)); if (!crop) return false;
  pay(got, civ.CROPS[crop].seed); // seeds come out of the harvest
  p.crop = crop; p.planted = t; p.ready = t + growMs(planet, crop);
  return true;
}
// the two things every visit starts with. `got` is already in the player's stockpile
function harvestAt(me, planet, idx) {
  const col = planet.colony, t0 = now(), got = {}; let n = 0, replanted = 0;
  for (const i of idx) {
    const p = col.plots[i];
    if (!p || !p.crop || p.ready > t0) continue;
    n++;
    if (reap(planet, me, p, t0, got)) replanted++;
  }
  if (!n) return { got, n, replanted, foodLost: 0 };
  for (const k of Object.keys(got)) got[k] = Math.round(got[k]);
  const foodLost = fitFood(me, got);
  gain(me.res, got);
  civ.st(me).harvests += n;
  col.notifiedReady = 0; col.wiltWarned = 0;
  return { got, n, replanted, foodLost };
}
function collectAt(key, planet) {
  const me = civ.world.players[key], col = planet.colony, got = {};
  for (const [k, v] of Object.entries(col.buf)) { const n = Math.floor(v); if (n > 0) { got[k] = n; col.buf[k] = round(v - n, 3); } }
  let find = null;
  if (planet.type === 'mystery' && now() - (col.lastFind || 0) > H / civ.CFG.speed && civ.rand() < 0.5) {
    const pool = [['alientech', 2], ['quantum', 3], ['crystal', 6], ['science', 15]];
    const [res, amt] = pool[Math.floor(civ.rand() * pool.length)];
    got[res] = (got[res] || 0) + amt; col.lastFind = now();
    find = `${civ.RES[res].icon} ${amt} ${civ.RES[res].name}`;
  }
  gain(me.res, got);
  if (find) logTo(key, '🔮', `A curious find on ${planet.name}: ${find}!`);
  return { got, find };
}
// How much food a player can store. Only harvests stop at it: whatever somebody already has stays.
function foodCap(p) {
  if (!on(8)) return Infinity;
  let L = 0;
  for (const id of p.colonies) { const c = civ.world.planets[id] && civ.world.planets[id].colony; if (c) for (const b of c.buildings) if (b.kind === 'storage') L += levelOf(b); }
  return civ.CFG.foodCap + civ.CFG.foodCapPerStorage * L;
}
// cuts a harvest's food to what still fits, and answers how much didn't
function fitFood(p, got) {
  if (!got.food) return 0;
  const fits = Math.min(got.food, Math.max(0, Math.floor(foodCap(p) - (p.res.food || 0)))), lost = got.food - fits;
  got.food = fits;
  return lost;
}
// the Auto-Replanter brings crops in when their window closes, so nothing wilts (for a day after the owner was last here)
function autoHarvest(planet, t, sum = null) { // sum: add it up there, for one message
  const col = planet.colony, owner = civ.world.players[col.owner];
  if (!owner) return;
  const until = Math.min(t, (owner.seen || 0) + civ.CFG.offlineHours * H), got = {}, ripe = on(24) && modsOf(col.owner).noWilt; // Perennial Strains: nothing wilts, so there is no wilting to wait for. They come in halfway through the usual window
  let n = 0;
  for (const p of col.plots) for (let i = 0; i < 50 && p.crop; i++) {
    const w = ripe ? p.ready + civ.CROPS[p.crop].window * civ.CFG.perennialWait * H / civ.CFG.speed : wiltAt(planet, p);
    if (w > until) break;
    reap(planet, owner, p, w, got); n++;
  }
  if (!n) return;
  for (const k of Object.keys(got)) got[k] = Math.round(got[k]);
  const lost = fitFood(owner, got);
  gain(owner.res, got);
  civ.st(owner).harvests += n;
  if (sum) { sum.n += n; gain(sum.got, got); return; }
  logTo(col.owner, '🔁', `The Auto-Replanter on ${planet.name} brought in ${n} crop${n === 1 ? '' : 's'}${ripe ? '' : ` before ${n === 1 ? 'it' : 'they'} wilted`}: ${amtText(got) || 'nothing that fit'}.${lost ? ` ${civ.RES.food.icon} ${lost} Food didn’t fit: your food store is full.` : ''}`);
}
function cropYield(planet, crop) {
  const c = civ.CROPS[crop], T = civ.PTYPES[planet.type], col = planet.colony, d = derive(planet), m = modsOf(col.owner);
  let mult = T.farm * (c.likes.includes(planet.type) ? 1.5 : 1) * (1 + civ.CFG.tiers[d.tier].bonus) * (1 + 0.1 * (d.farmLevel - 1)) * (1 + (m.cropYield || 0) + (petBonus(col.owner, planet.id).crop || 0));
  for (const [k, u] of Object.entries(civ.FARM_UP)) if (col.farmUp.includes(k) && u.yield) mult *= 1 + u.yield;
  mult *= (civ.ROLES[roleOf(col)] || {}).crop || 1;
  const y = Object.fromEntries(Object.entries(c.yield).map(([k, v]) => [k, Math.max(civ.RES[k].rare ? 1 : 0, Math.round(v * mult))]));
  if (on(24) && roleOf(col) === 'farm' && y.food) y.money = Math.round(y.food * civ.CFG.farmSell); // stage 24: a Farm sells a part of every harvest
  return y;
}
function growMs(planet, crop) {
  let f = 1 + (modsOf(planet.colony.owner).cropTime || 0);
  for (const [k, u] of Object.entries(civ.FARM_UP)) if (planet.colony.farmUp.includes(k) && u.grow) f *= 1 - u.grow;
  if (on(24)) f *= 1 - Math.min(civ.CFG.waterMax, civ.CFG.waterPer * civ.kindLevels(planet, 'water'));
  return Math.round(civ.CROPS[crop].mins * 60000 * f / civ.CFG.speed);
}
function cropLocked(planet, crop) {
  const c = civ.CROPS[crop], col = planet.colony;
  if (on(10) && civ.CROP_OLD[crop]) return 'Nobody sells these seeds any more.';
  if (c.only && !c.only.includes(planet.type)) return `Only grows on ${c.only.map(t => civ.PTYPES[t].name).join(' or ')} planets.`;
  if (c.unlock.tech && !civ.world.players[col.owner].tech.includes(c.unlock.tech)) return `Needs the ${civ.TECH[c.unlock.tech].name} research.`;
  if (c.unlock.farm && maxFarm(col) < c.unlock.farm) return `Needs a level ${c.unlock.farm} Farming Station.`;
  if (c.unlock.tier && derive(planet).tier < c.unlock.tier) return `Needs a ${civ.CFG.tiers[c.unlock.tier].name} colony.`;
  return null;
}
function newColony(planet, key, name, buildingKinds, pop) {
  const t0 = now();
  let n = 0;
  planet.colony = {
    owner: key, ownerName: name, founded: t0, t: t0, pop, nextB: 0, theme: 'day',
    buildings: buildingKinds.map(kind => ({ id: 'b' + (++n), kind, level: 1, done: null, started: t0, dep: null })),
    plots: [], buf: {}, farmUp: [],
  };
  planet.colony.nextB = n;
  syncPlots(planet);
  for (const b of planet.colony.buildings) if (b.kind === 'mine') b.dep = bestDeposit(planet, b);
}

// ---------- ships ----------
function shipStats(s, m) {
  const c = civ.SHIPS[s.cls], lv = 1 + 0.15 * (s.lvl - 1);
  const st = {
    atk: round(c.atk * lv * (1 + (m.atk || 0)), 1), def: round(c.def * lv, 1), spd: round(c.spd * lv * (1 + (m.shipSpeed || 0)), 1),
    shd: round(c.shd * lv * (1 + (m.shd || 0)), 1), cargo: Math.round(c.cargo * lv * (1 + (m.cargo || 0))),
  };
  st.maxHp = Math.round(st.def * 10 + st.shd * 4);
  st.power = round((st.atk + st.def * 0.5 + st.shd * 0.5) * (c.alien || 1) * (1 + (m.alienAtk || 0)), 1);
  return st;
}
const travelMs = (d, spd) => Math.round((civ.CFG.travelBaseMin + d / (Math.max(1, spd) * civ.CFG.travelUnit)) * 60000 / civ.CFG.speed);
const surveyMs = (p, d, m = {}) => (on(25) && p.trips ? Math.round((civ.CFG.surveyBase + Math.max(0, d - civ.CFG.surveyFrom) * civ.CFG.surveyPer) / (1 + (m.exploreSpeed || 0)) * 60000 / civ.CFG.speed) : 0); // Ion Thrusters help here too
const settleMs = p => (on(25) ? Math.round(civ.CFG.settleHours[Math.min(civ.CFG.settleHours.length - 1, p.colonies.length)] * H / civ.CFG.speed) : 0);
function shipPos(s) {
  const at = civ.world.planets[s.at];
  const ms = s.mission, t = now();
  if (!ms) return at ? { x: at.x, y: at.y } : null;
  const a = civ.world.planets[ms.from] || at, b = ms.xy || civ.world.planets[ms.to]; // a signal has no planet
  if (!a || !b) return null;
  const lerp = (p, q, f) => ({ x: Math.round(p.x + (q.x - p.x) * f), y: Math.round(p.y + (q.y - p.y) * f) });
  const there = ms.there || ms.arrive; // stage 25: a ship that surveys or prepares a landing waits at the planet
  if (t < there) return lerp(a, b, clamp((t - ms.depart) / (there - ms.depart), 0, 1));
  if (ms.back && t < ms.back) return lerp(b, a, clamp((t - ms.leave) / (ms.back - ms.leave), 0, 1));
  return { x: b.x, y: b.y };
}
function shipView(s, m) {
  const st = shipStats(s, m);
  const p = on(32) && s.lvl >= civ.CFG.maxLevel && s.lvl < shipTop(s) ? civ.world.players[s.owner] : null;
  return { id: s.id, cls: s.cls, name: s.name, lvl: s.lvl, hp: Math.floor(s.hp), paint: s.paint, at: s.at, mission: s.mission, stats: st, pos: shipPos(s), ...(on(32) ? { top: shipTop(s), ...(p ? { up: civ.shipUpCost(p, s) } : {}) } : {}) };
}
// passive repair while docked
function healShip(s, p, t) {
  if (!s.hpT) s.hpT = t;
  const st = shipStats(s, mods(p));
  if (!s.mission && s.hp < st.maxHp) {
    const at = civ.world.planets[s.at];
    const rate = at && at.colony && at.colony.owner === s.owner && spaceportLevel(at) > 0 ? civ.CFG.repairDockedPerHour : civ.CFG.repairDockedPerHour / 10;
    s.hp = Math.min(st.maxHp, s.hp + st.maxHp * rate * (t - s.hpT) / H * civ.CFG.speed);
  }
  s.hpT = t;
}

// Finish research, the shipyard and missions that came due for one player.
function settlePlayer(key, t = now()) {
  const p = civ.world.players[key];
  if (!p) return;
  if (p.research && p.research.done <= t) {
    const id = p.research.id;
    p.research = null;
    const deep = civ.deepOf(id);
    if (deep) { const k = id.slice(5); p.deep = p.deep || {}; p.deep[k] = (p.deep[k] || 0) + 1; logTo(key, deep.icon, `Deep research finished: ${deep.name} level ${p.deep[k]}. ${deep.desc}`); }
    else {
      if (!p.tech.includes(id)) p.tech.push(id);
      logTo(key, civ.TECH[id].icon, `Research finished: ${civ.TECH[id].name}! ${(on(24) && civ.TECH24[id] || civ.TECH[id]).desc}`);
    }
    if (!deep && civ.TECH[id].eff.plotsPerFarm) for (const cid of p.colonies) if (civ.world.planets[cid] && civ.world.planets[cid].colony) syncPlots(civ.world.planets[cid]);
  }
  if (p.yard && p.yard.done <= t) {
    const y = p.yard;
    p.yard = null;
    const n = ++p.nextShip;
    const s = { id: 's' + n, cls: y.cls, name: `${civ.SHIPS[y.cls].name} ${n}`, lvl: 1, hp: 1, hpT: t, at: y.at, owner: key, mission: null, paint: 'aqua' };
    s.hp = shipStats(s, mods(p)).maxHp;
    p.ships.push(s);
    civ.st(p).shipsBuilt++;
    logTo(key, civ.SHIPS[y.cls].icon, `Your new ${civ.SHIPS[y.cls].name} is ready at ${civ.world.planets[y.at] ? civ.world.planets[y.at].name : 'the spaceport'}!`);
  }
  for (const mv of [...(p.moves || [])]) if (mv.arrive <= t) civ.moveArrive(p, key, mv, t); // stage 28 shuttles land even if the stage was switched off again: nobody is left in space
  for (const s of [...p.ships]) {
    s.owner = key;
    healShip(s, p, t);
    const ms = s.mission;
    if (!ms) continue;
    if (ms.type === 'exp' && !ms.back && !civ.expOf(ms.exp)) civ.homeward(s, t); // the expedition is gone (or stage 9 was switched off): nobody stays stranded
    if (!ms.arrived && ms.arrive <= t) { ms.arrived = true; arrive(p, key, s, ms); }
    if (s.mission && s.mission.back && s.mission.back <= t) { if (s.mission.type === 'tour') tourReturn(p, key, s, s.mission, t); else if (s.mission.type === 'ceo') civ.ceoReturn(p, key, s, s.mission); s.mission = null; s.hpT = t; }
  }
}
function arrive(p, key, s, ms) {
  const target = civ.world.planets[ms.to];
  if (ms.type === 'station') { s.at = ms.to; s.mission = null; logTo(key, civ.SHIPS[s.cls].icon, `${s.name} arrived at ${target.name}.`); return; }
  if (ms.type === 'explore') {
    const m = mods(p), T = civ.PTYPES[target.type];
    let loot = scaleAmt(T.loot, (0.7 + civ.rand() * 0.6) * (1 + (m.exploreLoot || 0)));
    loot.science = (loot.science || 0) + Math.round(10 + civ.rand() * 15);
    loot.money = Math.round(15 * (1 + (m.exploreLoot || 0)));
    let rare = '';
    if (civ.rand() < 0.15 + (m.exploreRare || 0)) { const r = civ.rand() < 0.5 ? 'alientech' : 'quantum'; loot[r] = (loot[r] || 0) + 1 + Math.floor(civ.rand() * 2); rare = ' A rare find!'; }
    if (target.explored) {
      loot = growAmt(scaleAmt(loot, 0.5), growOf(key));
      logTo(key, '🔭', `${s.name} reached ${target.name}, but ${target.discoveredBy || 'someone'} explored it first. Still found ${amtText(loot)}.`);
    } else {
      loot = growAmt(loot, growOf(key));
      target.explored = true; target.discoveredBy = p.name; target.discoveredAt = now();
      civ.st(p).discoveries++;
      logTo(key, '🔭', `${s.name} discovered ${target.name}, a ${T.name} planet! Found ${amtText(loot)}.${rare}`);
      civ.broadcast(`🔭 discovered ${target.name}, a ${T.name} planet.`, p.name);
    }
    gain(p.res, loot);
    ms.loot = loot;
    return;
  }
  if (ms.type === 'colonize') {
    if (!target.colony && target.explored && p.colonies.length < maxColonies(p)) {
      newColony(target, key, p.name, ['dome'], 3);
      p.colonies.push(target.id);
      p.ships.splice(p.ships.indexOf(s), 1);
      logTo(key, '🏳️', `Your Colony Pod landed! ${target.name} is now your colony.`);
      civ.broadcast(`🏳️ founded a new colony on ${target.name}.`, p.name);
    } else {
      logTo(key, '🏳️', `${s.name} couldn’t land on ${target.name} (${target.colony ? 'someone lives there now' : 'you have too many colonies'}). It’s flying home.`);
      if (ms.paid) { gain(p.res, { money: ms.paid }); ms.paid = 0; }
    }
    return;
  }
  if (ms.type === 'tour') { tourArrive(p, key, s, ms, target); return; }
  if (ms.type === 'ceo') { civ.ceoArrive(p, key, s, ms, target); return; }
  if (ms.type === 'nest') { civ.nestArrive(p, key, s, ms); return; }
  if (ms.type === 'salvage') { civ.salvageArrive(p, key, s, ms); return; }
  if (ms.type === 'exp') { civ.expArrive(p, key, s, ms); return; }
  // defend: nothing happens until the battle
}
// ---------- tourism (stage D) ----------
function tourPay(n, hostTier) {
  const T = civ.CFG.tour;
  return { fare: n * T.farePer, spend: Math.round(n * T.spendPer * (1 + T.tierBonus * (hostTier || 0))) };
}
function tourArrive(p, key, s, ms, target) {
  const col = target && target.colony, T = on(34) ? { ...civ.CFG.tour, paidTrips: civ.CFG.tourTrips34 } : civ.CFG.tour, today = civ.dayKey();
  if (!col || col.owner === key) { ms.leave = now(); logTo(key, '🛳️', `${s.name} found nobody to visit at ${target ? target.name : 'that planet'} and is flying the tourists home.`); return; }
  settle(target);
  const host = civ.world.players[col.owner], d = derive(target), pay = tourPay(ms.tourists, d.tier);
  let hostCap = T.hostDailyCap;
  if (on(24)) { const h = Math.round((d.rates.money || 0) * (on(34) ? civ.CFG.tourHours34 : civ.CFG.tourHours) * Math.min(1, ms.tourists / T.seats)); pay.fare = Math.max(pay.fare, h); pay.spend = Math.max(pay.spend, Math.round(h * civ.CFG.tourHost)); hostCap = Math.max(hostCap, pay.spend * T.paidTrips); } // stage 24: holidays follow what the colony earns
  if (!p.tourPay || p.tourPay.day !== today) p.tourPay = { day: today, trips: 0 };
  const paid = p.tourPay.trips < T.paidTrips;
  if (paid) p.tourPay.trips++;
  const fare = paid ? { money: pay.fare } : {};
  gain(p.res, fare);
  let spend = {};
  if (host) {
    if (!host.tourHost || host.tourHost.day !== today) host.tourHost = { day: today, got: 0 };
    const m = Math.max(0, Math.min(pay.spend, hostCap - host.tourHost.got));
    host.tourHost.got += m;
    if (m) spend = { money: m };
    gain(host.res, spend);
    civ.st(host).tourists = (civ.st(host).tourists || 0) + ms.tourists;
  }
  civ.st(p).tours = (civ.st(p).tours || 0) + 1;
  ms.fare = fare.money || 0; ms.spend = spend.money || 0; ms.hostName = col.ownerName;
  logTo(key, '🛳️', `${s.name} landed on ${target.name} with ${ms.tourists} of your colonists on holiday. ${paid ? 'Fares: ' + amtText(fare) + '.' : 'No fares today (you already ran ' + T.paidTrips + ' paid tours).'} They fly home in ${T.stayMin} minutes.`);
  logTo(col.owner, '🛳️', `${ms.tourists} tourists from ${p.name}’s colony arrived on ${target.name}! ${spend.money ? 'They spent ' + amtText(spend) + '.' : 'They loved it, but your tourist takings are maxed for today.'}`);
  civ.notify(col.owner, 'civ', { kind: 'tourists', planet: target.id });
  civ.broadcast(`🛳️ ${ms.tourists} tourists landed on ${col.ownerName}’s colony ${target.name}.`, p.name);
}
// tourists going home (or lost, if their colony is gone)
function tourReturn(p, key, s, ms, t) {
  if (ms.returned) return; ms.returned = true;
  const home = civ.world.planets[ms.home];
  if (home && home.colony && home.colony.owner === key) {
    settle(home, t);
    const room = Math.max(0, derive(home).housing - home.colony.pop), back = Math.min(ms.tourists, room);
    if (on(27)) civ.folkTourBack(home, ms.folk, back); // the same people come home, not new babies
    home.colony.pop = round(home.colony.pop + back, 3);
    logTo(key, '🛳️', `${s.name} brought ${back} happy tourists home to ${home.name}.${back < ms.tourists ? ' ' + (ms.tourists - back) + ' found no room and moved away.' : ''}`);
  } else logTo(key, '🛳️', `${s.name} came back, but its tourists’ home colony is gone. They settled somewhere else.`);
}
function toursAt(planetId) {
  const out = [], t = now();
  for (const p of Object.values(civ.world.players)) for (const s of p.ships) {
    const ms = s.mission;
    if (ms && ms.type === 'tour' && ms.to === planetId && ms.arrived && t < ms.leave) out.push({ owner: p.name, n: ms.tourists, leave: ms.leave });
  }
  return out;
}

Object.assign(civ, {
  on, scaleAmt, now, clamp, roleOf, modsOf, pickW, round, levelOf, prepIs, packsOf, H, travelMs, dist, amtText, since, get, upkeepOf, spaceportLevel,
  growAmt, growOf, has, buildMs, cheersOn, feasting, feastCost, hungerGrace, damaged, landPrice, maxColonies, tripCost, PRES_PARTS, err, WONDERS,
  LATE_SHIPS, LATE_MAT, clean, SYS_NAMES, STAR_COLORS, crewsOf, buildTop, oldBuildCost, presPrice, rushCost, scaleCost, mineLevel, maxFarm, shipTop,
  surveyMs, settleMs, roleDue,
});
