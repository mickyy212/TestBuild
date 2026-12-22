// The Hybrid Sim: a fast simulation of Star Colonies (the Hybrid build, stages 1 to 8, and month 1 from stage 11). It runs the REAL civ.js (read fresh each time, never changed on disk) on a virtual clock
// with simulated players, so it follows every tuning change by itself. It never opens the network or writes the game's data.
//
//   node tools/hybrid-sim.js                         200 galaxies of 6 friends for 7 days
//   node tools/hybrid-sim.js --runs 1000 --days 14
//   node tools/hybrid-sim.js --players regular:1     a lone player (kinds: grinder regular casual light away)
//   node tools/hybrid-sim.js --set invasionHours=10,turretDefense=20     try other CFG numbers
//   node tools/hybrid-sim.js --world copy-of-world.json --restart        your galaxy, with the Galaxy 2.0 restart
//   node tools/hybrid-sim.js --days 28 --from 22      the raid table from day 22 on (default: day 15)
//   node tools/hybrid-sim.js --days 21 --role farm   week 3 and later: everybody makes every colony a farm (factory, fortress, none)
//   node tools/hybrid-sim.js --story                 what happened in one galaxy
//   node tools/hybrid-sim.js --verify                prove that the fast way gives the same answer as the slow way (15 minutes; add --runs 3 for a one-minute check)
// Play styles for strategy research (environment switches, off by default, see STRATEGY-DEPTH-RESEARCH.md on claude/aero-month1):
//   UNSKILLED=1 no preparations, no help, random build order;  SMART_PREP=1 always answers the raid card, elite raids always picky;
//   SMART_SUPPLY=1 buys ammo whenever it helps;  DEF_FIRST=1 half again as many turrets and shields;  SMALL=N stops building a colony at N levels;
//   BLIND=1 careless elite raids pick a random plan without looking at the odds
//   From stage 18 nobody sees the odds of each elite plan, only the scout's rating: unskilled bots pick the plan at random, plain bots use the
//   twist rule (TWIST_RULE), smart bots (SMART_PREP) a faction-and-twist table (KNOWN, the best plan on average in 1,900 stage 17 elite raids).
//   Standing orders come from the counter chart: the order made for the largest share of likely raiders.
//   From stage 19 every bot that leaves standing orders also turns on Hired guards while away; a bot that answers a raid card hires guards
//   when the chance to hold is under 90% (smart: under 100%). From stage 20 (the living market) unskilled bots don't invest, plain ones spread
//   spare Money over random businesses, smart ones (SMART_PREP) act on rumours and bargains; plain and
//   smart ones start and grow businesses first. A colony that lost a raid outright can't be raided until its time to recover ends.
// Also: --seed N, --threads N, --stage N (default: the stage in civ.js), --civ path, --json out.json, --noorders (nobody leaves standing orders)
//
// Why it is fast: (1) time jumps to the next moment something can happen instead of 20,160 half-minute ticks a week;
// (2) the raid roll of every skipped tick is added up as hazard, so the raid comes at exactly the odds of rolling each tick;
// (3) the views for the page are not built, only their side effects are kept; (4) colony numbers, harvests and research bonuses are
// only worked out again when something changed;
// (5) nothing is saved or sent; (6) galaxies are spread over all cores.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const MIN = 60000, H = 3600000, TICK = 30000;
const T0 = new Date(2026, 11, 21, 8, 0, 0).getTime();   // a Monday, 08:00

function rng(a) { a >>>= 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 16; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; }

// ===================== the real game, loaded onto a virtual clock =====================
// mode: 'fast' | 'slow' (every tick and every view, same dice as fast) | 'orig' (slow, with the game's own raid roll)
function loadGame(file, mode, worldJson) {
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const has = t => src.includes(t);
  const swap = (from, to) => { if (src.split(from).length !== 2) throw new Error('hybrid-sim.js no longer fits civ.js, could not find once: ' + from); src = src.replace(from, () => to); };
  swap('const now = () => Date.now();', 'const now = () => SIM.t;');
  src = src.replaceAll('Math.random', 'SIM.random').replaceAll('Date.now()', 'SIM.t');
  if (mode !== 'orig') swap('if (rand() < chance) { spawnInvasion(', 'if (SIM.roll(p.id, chance)) { spawnInvasion(');
  if (mode === 'fast') {
    swap('function mods(p) {', `const modMemo = new WeakMap();
function mods(p) {
  if (!p) return mods0(p);
  const ev = activeEvent(), k = (ev ? ev.kind : '') + (p.deep ? Object.values(p.deep).join() + Object.keys(p.deep).join() : '') + (p.alien ? JSON.stringify(p.alien) : ''), n = (world.project || {}).i | 0, c = modMemo.get(p);
  if (c && c.tech === p.tech && c.len === p.tech.length && c.k === k && c.n === n && c.w === world.perks) return c.v;
  const v = mods0(p); modMemo.set(p, { tech: p.tech, len: p.tech.length, k, n, w: world.perks, v }); return v;
}
function mods0(p) {`);
    // the views settle colonies on the way, which is all that matters to the game
    swap('function playerView(key) {', `function playerView(key) { const p = world.players[key]; if (!p.quests.includes('cozy') || !p.quests.includes('thriving')) for (const id of p.colonies) if (world.planets[id]) settle(world.planets[id]); ${has('function marketFill(') ? 'if (on(16) && CFG.market && p.home) marketFill(p);' : ''} }
function playerView0(key) {`);
    swap('function colonyView(planet, viewerKey) {', 'function colonyView(planet) { settle(planet); }\nfunction colonyView0(planet, viewerKey) {');
    swap('function hubView(key) {', `function hubView(key) { if (on(7)) project(); for (const id of world.players[key].colonies) if (world.planets[id]) settle(world.planets[id]); if (world.contracts.length) contractsFor(key); ${has('function exMe(') ? 'if (on(17) && world.players[key].home) exMe(world.players[key]);' : ''} }
function hubView0(key) {`);
    // a colony's numbers are only worked out again when something they depend on has changed (compared exactly, no hashing)
    swap('function derive(planet, fed = fedNow(planet.colony)) {', `const deriveMemo = new WeakMap();
function derive(planet, fed = fedNow(planet.colony)) {
  const col = planet.colony, m = modsOf(col.owner), p = world.players[col.owner], prep = prepOn(planet), pet = petBonus(col.owner, planet.id).hab || 0;
  const grace = on(5) && now() >= since(5) + CFG.industryGraceHours * H;
  let c = deriveMemo.get(col), n = 0;
  if (!c) deriveMemo.set(col, c = { sig: [], n: -1 });
  let same = c.m === m && c.pop === col.pop && c.fed === fed && c.prep === prep && c.pet === pet && c.grace === grace;
  const sig = c.sig, put = x => { if (sig[n] !== x) { sig[n] = x; same = false; } n++; };
  for (const b of col.buildings) { put(b.kind); put(b.level); put(b.dep); put(b.lapse); }
  put(col.role && col.role.on ? col.role.id : null); put(!!col.fix); put(col.land); put(col.wonder ? col.wonder.on : 0); put(typeof perkOf === 'function' ? perkOf(p, 'cantina') : 0);
  if (p) for (const s of p.ships) if (s.at === planet.id && !s.mission && s.hp > 0 && (s.cls === 'cargo' || s.cls === 'miner' || s.cls === 'explorer')) put(s.cls);
  if (same && c.n === n) return c.v;
  Object.assign(c, { m, pop: col.pop, fed, prep, pet, grace, n });
  return c.v = derive0(planet, fed);
}
function derive0(planet, fed = fedNow(planet.colony)) {`);
    swap('function cropYield(planet, crop) {', `const yieldMemo = new WeakMap();
function cropYield(planet, crop) {
  const d = derive(planet), col = planet.colony, k = petBonus(col.owner, planet.id).crop || 0;
  let c = yieldMemo.get(d);
  if (!c || c.k !== k || c.up !== col.farmUp.length) yieldMemo.set(d, c = { k, up: col.farmUp.length });
  return c[crop] || (c[crop] = cropYield0(planet, crop));
}
function cropYield0(planet, crop) {`);
    swap('function logTo(key, icon, text, alert = false) {', 'function logTo() {}\nfunction logTo0(key, icon, text, alert = false) {');
  }
  swap('function pay(res, cost) {', 'function pay(res, cost) { SIM.paid(res, cost);');
  src += '\nmodule.exports._x = { ALIEN: typeof ALIEN === "object" ? ALIEN : null, alienCost: typeof alienCost === "function" ? alienCost : null, raidPlan: typeof raidPlan === "function" ? raidPlan : null, worstSev: typeof worstSev === "function" ? worstSev : null, exWhen: typeof exAt === "function" ? () => { if (!on(17) || !since(17)) return Infinity; const E = exch(); return Math.min(exAt(E.day + 1), on(20) && E.mk ? mkAt(E.mk.d + 1) : Infinity); } : null, landPrice: typeof landPrice === "function" ? landPrice : null, perkOf: typeof perkOf === "function" ? perkOf : null, labCost: typeof labCost === "function" ? labCost : null, shipCost: typeof shipCost === "function" ? shipCost : null, shipUpCost: typeof shipUpCost === "function" ? shipUpCost : null, DEEP: typeof DEEP === "object" ? DEEP : null, deepLocked: typeof deepLocked === "function" ? deepLocked : null, bizCostNow: typeof bizCostNow === "function" ? bizCostNow : null, bizFull: typeof bizFull === "function" ? bizFull : null, bizMinBid: typeof bizMinBid === "function" ? bizMinBid : null, backNeed: typeof backNeed === "function" ? backNeed : null, shipVs: typeof shipVs === "function" ? shipVs : null, tierIn, buildCost: typeof buildCost === "function" ? buildCost : null, goods: typeof goods === "function" ? goods : null, goodsPrice: typeof goodsPrice === "function" ? goodsPrice : null, exCap: typeof exCap === "function" ? exCap : null, growCost: typeof growCost === "function" ? growCost : null, mkUsual: typeof mkUsual === "function" ? mkUsual : null, roleLook: typeof roleLook === "function" ? roleLook : null, roleDue: typeof roleDue === "function" ? roleDue : null, rolesOpen: typeof rolesOpen === "function" ? rolesOpen : null, ROLES: typeof ROLES === "object" ? ROLES : null, PACKS: typeof PACKS === "object" ? PACKS : null, roleOf: typeof roleOf === "function" ? roleOf : null, eliteView: typeof eliteView === "function" ? eliteView : null, eliteLook: typeof eliteLook === "function" ? eliteLook : null, holding: typeof holding === "function" ? holding : null, ordersView: typeof ordersView === "function" ? ordersView : null, ORDERS: typeof ORDERS === "object" ? ORDERS : null, seasonView: typeof seasonView === "function" ? seasonView : null, petCache, CFG, RES, BUILD, CROPS, FARM_UP, TECH, TIER_COST, SHIPS, FACTIONS, PROJECTS, EV_POINTS, QUESTS, EVENTS, PTYPES, TUTORIAL, scaleCost, dist, travelMs, shipStats, liveNest, nestWhere: n => world.planets[n.planet], liveArk: typeof liveArk === "function" ? liveArk : null, arkWhen: typeof arkWhen === "function" ? arkWhen : null, arkReady: typeof arkReady === "function" ? arkReady : null, devOf, mods, maxColonies, fleetCap, derive, oddsOf, supplyCost, activeInvasion, activeEvent, activePlayers, dayKey, bestTier, shipUpgradeCost, defenders, cropLocked, spaceportLevel, project, upCost: typeof upCost === "function" ? upCost : null, upkeepOf: typeof upkeepOf === "function" ? upkeepOf : null, shipTop: typeof shipTop === "function" ? shipTop : null, WONDERS: typeof WONDERS === "object" ? WONDERS : null, MAT_OF: typeof MAT_OF === "object" ? MAT_OF : null };';
  const paidBy = new WeakMap(), SIM = { t: T0, random: Math.random, roll: null, paid: (res, cost) => { let x = paidBy.get(res); if (!x) paidBy.set(res, x = {}); for (const k in cost) x[k] = (x[k] || 0) + cost[k]; }, paidOf: res => paidBy.get(res) || {} };
  const fakeFs = { readFileSync: () => { if (!worldJson) throw new Error('none'); return worldJson; }, existsSync: () => false, writeFileSync() {}, writeFile() {}, renameSync() {}, rename() {} };
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', '__dirname', 'SIM', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', src)(
    n => n === 'fs' ? fakeFs : require(n), mod, mod.exports, '/nowhere', SIM, () => 0, () => {}, () => ({ unref() {} }), () => {});
  return { civ: mod.exports, X: mod.exports._x, SIM, mode };
}

// ===================== the simulated players (ASSUMPTIONS: this is the part that is a guess) =====================
// perDay sessions between 8:00 and 24:00, each `mins` long with a look every `step` minutes. answer = chance to come online for a raid
// alert (only while awake). help = sends ships to friends. prep = handles the raid card well. gone = [from day, to day] not playing.
const KINDS = {
  grinder: { perDay: 8, mins: 25, step: 3, answer: 0.6, help: 0.7, prep: 0.95, show: 1, pet: 'cheery' },
  regular: { perDay: 4, mins: 15, step: 3, answer: 0.35, help: 0.45, prep: 0.85, show: 0.95, pet: 'scruffy' },
  casual: { perDay: 2, mins: 10, step: 3, answer: 0.15, help: 0.2, prep: 0.65, show: 0.85, pet: 'scruffy' },
  light: { perDay: 1, mins: 8, step: 4, answer: 0.05, help: 0.1, prep: 0.5, show: 0.7, pet: 'child' },
  away: { perDay: 4, mins: 15, step: 3, answer: 0.35, help: 0.45, prep: 0.85, show: 0.95, pet: 'scruffy', gone: [2, 6] },
};
if (process.env.SMART_PREP) for (const k in KINDS) KINDS[k].prep = 1;
if (process.env.UNSKILLED) for (const k in KINDS) { KINDS[k].prep = 0; KINDS[k].help = 0; }
const PLAN0 = [ // what a sensible player builds, in order: kind and total levels wanted in the colony
  ['mine', 2], ['oxygen', 1], ['water', 1], ['solar', 2], ['farm', 2], ['dome', 2], ['oxygen', 2], ['storage', 1], ['turret', 1], ['lab', 1], ['market', 1], ['spaceport', 1],
  ['mine', 4], ['farm', 3], ['turret', 2], ['water', 2], ['park', 1], ['lab', 2], ['storage', 2], ['oxygen', 3], ['climate', 1], ['turret', 4], ['mine', 6], ['park', 2], ['market', 2], ['farm', 4], ['spaceport', 2],
  ['lab', 3], ['flowers', 1], ['fountain', 1], ['climate', 2], ['turret', 6], ['shield', 1], ['park', 3], ['mine', 9], ['storage', 4], ['market', 4], ['lab', 5], ['turret', 9], ['shield', 3], ['climate', 3], ['farm', 8], ['spaceport', 4],
  ['mine', 14], ['turret', 14], ['lab', 9], ['market', 8], ['shield', 5], ['storage', 7], ['farm', 12], ['mine', 20], ['turret', 20], ['lab', 14],
];
if (process.env.EXTRA) for (const x of process.env.EXTRA.split(',')) { const [k, n] = x.split(':'); PLAN0.push([k, +n]); }
const PLAN = process.env.UNSKILLED ? (() => { let x = 7; const r = () => (x = (x * 16807) % 2147483647) / 2147483647; const a = PLAN0.map(e => [...e]); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })() : process.env.DEF_FIRST ? PLAN0.map(([k, n]) => k === 'turret' || k === 'shield' ? [k, Math.ceil(n * 1.5)] : [k, n]) : PLAN0;
if (!process.env.OLDBOTS) PLAN.push(...[['climate', 5], ['oxygen', 5], ['park', 5], ['water', 5], ['market', 12], ['storage', 10], ['spaceport', 5], ['shield', 10], ['turret', 30], ['mine', 30], ['farm', 15]].map(([k, n]) => [k, process.env.DEF_FIRST && (k === 'turret' || k === 'shield') ? Math.ceil(n * 1.5) : n])); // stage 24: goes on after the list, and raises the habitability buildings for Comfort. Not shuffled: thirty turrets first is no 'random' player
const RESEARCH = ['soil', 'drills', 'solar', 'scanners', 'radar', 'silos', 'planetshield', 'irrigation', 'deepcore', 'engines', 'construction', 'autoturret', 'hydro', 'deflectors', 'sensors', 'thrusters', 'fortify', 'drones',
  'discovery', 'genetic', 'automine', 'deepspace', 'blasters', 'cargobays', 'emp', 'orbital', 'perennial', 'cleanmine', 'survey', 'swarm', 'beacon', 'terraform', 'alienbotany', 'excavators', 'detect', 'cruiser'];
const GOAL = { metal: 1500, minerals: 900, crystal: 200, titanium: 200, quantum: 30, alientech: 8 }; // about how much of it feels like enough
const WORTH = { food: 1, energy: 1, metal: 1.2, minerals: 1, science: 3, crystal: 8, titanium: 8, quantum: 30, alientech: 40, money: 1.5 };

// STUDY=1: every player gets, at random, one option of each choice below and sticks to it. One big run then answers all the questions at once
// (tools/sim-study.js makes the table). Works with any play style. Without it the bots choose as they always did.
const STUDY = { home: ['lush', 'crystal', 'ocean', 'desert'], f1: ['detect', 'survey', 'neither'], f2: ['alienbotany', 'perennial', 'neither'], f3: ['excavators', 'cleanmine', 'neither'], f4: ['terraform', 'orbital', 'neither'], f5: ['cruiser', 'swarm', 'neither'], f6: ['beacon', 'emp', 'neither'],
  role: ['none', 'farm', 'factory', 'fortress'], biz: ['cantina', 'yard', 'lab', 'post', 'mix', 'none'], deep: ['signals', 'soil', 'optics', 'frames', 'clocks', 'xeno', 'mix', 'none'], liner: ['yes', 'no'], prep: ['best', 'divert', 'evacuate', 'shelter', 'none'],
  skip: ['nothing', 'nothing', 'storage', 'water', 'oxygen', 'climate', 'park', 'market', 'lab', 'turret', 'shield', 'farm', 'decor'], land: ['yes', 'yes', 'yes', 'no'], order: ['fit', 'seal', 'shelter'], alien: ['war', 'biz', 'make', 'none'], ship: ['mix', 'interceptor', 'burner', 'lancer', 'tender'] };
for (const o of (process.env.OPTIONS || '').split(',').filter(Boolean)) { const [f, v] = o.split('='); STUDY[f] = v.split('/'); } // OPTIONS=skip=nothing/park/water: only these, so each gets more players
const ONLY = process.env.STUDY && process.env.STUDY !== '1' ? process.env.STUDY.split(',') : null; // STUDY=role,biz: only those; the rest stays as the style has it
function makeBots(G, opt, seed, bubbles, S) {
  const { civ, X, SIM } = G, { CFG } = X, W = civ._world();
  const bots = [];
  const call = (b, type, body = {}) => { body.type = 'civ.' + type; S.calls++; const r = civ.api(b.key, b.name, body); if (r && r.error) { S.refused[type] = (S.refused[type] || 0) + 1; return null; } return r || {}; };
  const can = (p, cost) => { for (const k in cost) if ((p.res[k] || 0) < cost[k]) return false; return true; };
  const free = s => !s.mission && s.hp > 0;

  // Stage 24: which preparation loses the least on average. Levels, deaths, theft and repairs in one number (food = 1), times the chance to lose
  function bestPrep(inv, pl, p, plain) {
    if (plain >= (process.env.SMART_SUPPLY ? 100 : 97)) return null;
    const cost = k => { const was = inv.prep; inv.prep = k; const x = X.raidPlan(inv).risk; inv.prep = was; let v = 0; for (const r in x.take) v += x.take[r] * (WORTH[r] || 1) * 0.7; for (const r in x.fix.cost) v += x.fix.cost[r] * (WORTH[r] || 1) * 0.6; return v + x.pop * 150 + x.levels * 2500 + x.fix.hours * 400 + (x.wipe ? 60000 : 0); };
    const L = ['divert', 'evacuate', 'shelter'].map(k => [k, (1 - X.oddsOf(inv, k, can(p, X.supplyCost(inv, 'ammo')) ? { ammo: 1 } : {}).win / 100) * cost(k) + 300]).sort((x, y) => x[1] - y[1]);
    (S.s24.ev = S.s24.ev || []).push([(1 - plain / 100) * cost(null), ...['divert', 'evacuate', 'shelter'].map(k => L.find(x => x[0] === k)[1])].map(Math.round)); // what each choice loses on average, for sim-study
    return L[0][0];
  }
  function raid(b, p) {
    for (const inv of W.invasions) {
      if (inv.status !== 'coming' || inv.hitAt <= SIM.t) continue;
      const pl = W.planets[inv.planet];
      if (inv.owner === b.key) {
        if (inv.simSeen) continue;
        inv.simSeen = 1;
        if (b.r() > b.k.prep) continue;                 // didn't bother, or didn't understand the card
        for (const s of p.ships) if (free(s) && X.SHIPS[s.cls].combat && s.at !== inv.planet) call(b, 'defend', { invasion: inv.id, ships: [s.id] });
        const win = (q, s) => X.oddsOf(inv, q, s).win, plain = win(undefined, {}), div = win('divert', {}), ammo = win('divert', { ammo: 1 });
        if (Math.max(div, ammo) < 35 && bubbles[b.key] >= CFG.shieldBubbles && (pl.colony.shieldUsed || '') !== X.dayKey()) { if (call(b, 'bubbleshield', { planet: pl.id })) { S.shields++; continue; } }
        let prep = plain >= (process.env.SMART_SUPPLY ? 100 : 97) ? null : ammo >= 30 ? 'divert' : pl.colony.pop > 12 && b.r() < 0.5 ? 'shelter' : 'evacuate';
        const style = b.pick.prep || (CFG.lightStage >= 24 && !process.env.OLDBOTS ? 'best' : 0);
        if (style === 'none') prep = null; else if (style === 'best') prep = bestPrep(inv, pl, p, plain); else if (style && prep) prep = style;
        if (prep) { inv.simPrep = prep; S.s24['prep_' + prep] = (S.s24['prep_' + prep] || 0) + 1; call(b, 'prep', { planet: pl.id, prep }); }
        if ((prep === 'divert' || style) && prep && (process.env.SMART_SUPPLY ? ammo > div : div < 90 && ammo > div || style && X.oddsOf(inv).win < 90) && can(p, X.supplyCost(inv, 'ammo'))) call(b, 'supply', { planet: pl.id, supply: 'ammo' });
        if (X.PACKS && CFG.lightStage >= 13 && p.packs) for (const k in X.PACKS) if (p.packs[k] > 0 && X.oddsOf(inv).win < 90 && (k !== 'rations' || X.defenders(inv).length)) { if (call(b, 'pack', { planet: pl.id, pack: k })) S.packs.hand++; }
        if (X.defenders(inv).length && can(p, X.supplyCost(inv, 'plating'))) call(b, 'supply', { planet: pl.id, supply: 'plating' });
        if (CFG.lightStage >= 19 && X.oddsOf(inv).win < (process.env.SMART_SUPPLY ? 100 : 90) && can(p, X.supplyCost(inv, 'guards'))) call(b, 'supply', { planet: pl.id, supply: 'guards' });
      } else if (pl && b.r() < b.k.help / 3 && !p.colonies.some(id => X.activeInvasion(id))) {
        const go = p.ships.filter(s => free(s) && X.SHIPS[s.cls].combat && s.at !== pl.id && s.hp > 40 && SIM.t + X.travelMs(X.dist(W.planets[s.at], pl), X.shipStats(s, X.mods(p)).spd) < inv.hitAt);
        if (go.length) call(b, 'defend', { invasion: inv.id, ships: go.map(s => s.id) });
      }
    }
  }
  // Colony roles (stage 13). A third of the players stays all-round. Careful ones keep their home all-round until another colony can be the fortress, and take for each colony the
  // production role with the best chance to hold, if it costs less than 12 points; careless ones pick at random. --role farm (factory, fortress, none) = everybody, everywhere.
  function roles(b, p) {
    const all = b.pick.role || opt.role; if (!X.rolesOpen || CFG.lightStage < 13 || all === 'none' || !X.rolesOpen(b.key)) return;
    const mind = hash(seed + ':role:' + b.key) % 3, cols = p.colonies.map(id => W.planets[id]).filter(x => x && x.colony), has = k => cols.filter(x => x.colony.role && x.colony.role.id === k).length;
    if (!all && !mind) return;
    for (const pl of cols) {
      const c = pl.colony; if (X.activeInvasion(pl.id)) continue;
      if (c.role && (c.role.id || SIM.t < c.role.t + CFG.roleHours * H)) continue;
      let id = all;
      if (!id && b.r() > b.k.prep) id = ['farm', 'factory', 'fortress'][Math.floor(b.r() * 3)];
      if (!id) {
        const avg = X.roleLook(pl).avg, open = ['farm', 'factory', 'fortress'].filter(k => !has(k) && (k !== 'fortress' || cols.length > 1));
        id = open.filter(k => avg[k] >= avg.none - 12).sort((a, z) => avg[z] - avg[a])[0];
      }
      if (id) call(b, 'role', { planet: pl.id, role: id });
    }
    if (all || mind === 1) return;
    for (const pl of cols) { // and some farmers trade a late building for shields, the answer to the Gloom Swarm
      const c = pl.colony; if (!c.role || c.role.id !== 'farm' || c.buildings.some(x => x.kind === 'shield') || X.derive(pl).tier < 2 || !can(p, X.BUILD.shield.cost)) continue;
      const out = c.buildings.filter(x => !x.done && ['market', 'lab', 'flowers', 'fountain'].includes(x.kind)).sort((a, z) => a.level - z.level)[0];
      if (out && call(b, 'demolish', { planet: pl.id, building: out.id })) call(b, 'build', { planet: pl.id, kind: 'shield' });
    }
  }
  function month(b, p) { // month 1 (stage 11 and later): claim goals, read the away report, leave standing orders
    for (const w of X.seasonView(b.key).weeks) for (const g of w.goals) if (!g.got && g.have >= g.need) call(b, 'goal', { goal: g.id });
    if (p.away) call(b, 'awayseen');
    if (!p.ranks.rookie || opt.noorders) return;
    for (const id of p.colonies) {
      const pl = W.planets[id]; if (!pl || !pl.colony || b.r() > b.k.prep) continue;
      const v = X.ordersView(pl); let best = null, top = -1; // the order that holds most of the raids to be expected here
      if (CFG.lightStage >= 18) { for (const o in X.ORDERS) if (X.ORDERS[o].as === 'divert') { let sum = 0; for (const x of v.raiders) if (X.ORDERS[o].vs.includes(x.faction)) sum += x.share; if (sum > top) { top = sum; best = o; } } } // stage 18: from the counter chart
      else for (const o in v.raiders[0].win) if (o !== 'none') { let sum = 0; for (const x of v.raiders) sum += x.share * x.win[o]; if (sum > top) { top = sum; best = o; } }
      if (['seal', 'shelter'].includes(b.pick.order)) best = b.pick.order;
      if (best !== pl.colony.order) call(b, 'order', { planet: id, order: best });
      if (CFG.lightStage >= 19 && !pl.colony.guards) call(b, 'guards', { planet: id, on: true }); // stage 19: Hired guards while away
    }
  }
  // Elite raids (stage 12 and later), only ever started by hand. Everybody sees the chance to hold of every plan. Players who prepare well (as often as they handle
  // a raid card well) are half the time picky: the best of all their chances, or wait if nothing reaches 60%. Else they take the oldest chance ('solid')
  // with the best colony, plan, ships and supplies they have for it, from 50%. Careless ones: oldest chance, home, first ships, no supplies, from 35%.
  const TWIST_RULE = { jam: 'patrol', fronts: 'patrol', fast: 'guns', storm: 'guns' };
  const KNOWN = { blob: { fast: 'patrol', fronts: 'guns', jam: 'patrol', storm: 'dig' }, crystal: { fast: 'guns', fronts: 'patrol', jam: 'dig', storm: 'guns' }, gremlin: { fast: 'guns', fronts: 'guns', jam: 'patrol', storm: 'dig' },
    mushroom: { fast: 'guns', fronts: 'patrol', jam: 'patrol', storm: 'guns' }, robot: { fast: 'guns', fronts: 'patrol', jam: 'dig', storm: 'guns' } };
  const SCOUT = { tough: 0, even: 1, easy: 2 };
  function elite(b, p) {
    const V = X.eliteView && CFG.lightStage >= 12 && !opt.noelite ? X.eliteView(b.key) : null;
    if (!V || V.run || V.raid || !V.list.length) return;
    const all = p.ships.filter(s => free(s) && X.SHIPS[s.cls].combat && p.colonies.includes(s.at) && s.hp > 0.6 * X.shipStats(s, X.mods(p)).maxHp), cols = p.colonies.map(id => W.planets[id]).filter(x => x && x.colony);
    const look = (o, pl, ships, sup, level) => X.holding(pl, () => X.eliteLook(b.key, o, pl, ships, sup, level));
    const start = (o, pl, ships, sup, level, plan, how) => { const r = call(b, 'elitestart', { offer: o.id, planet: pl.id, ships: ships.map(s => s.id), sup: Object.keys(sup), level, plan }); if (r) { S.eliteHow[b.key + ':' + o.id] = how; S.eliteWait.push(V.list.length); } };
    const top = L => Object.keys(L.plans).sort((a, z) => L.plans[z].win - L.plans[a].win)[0];
    if (CFG.lightStage >= 18) { // stage 18: the scout's word, and the plan from what the bot knows
      const planOf = o => process.env.UNSKILLED || process.env.BLIND ? Object.keys(L0)[Math.floor(b.r() * 3)] : process.env.SMART_PREP ? KNOWN[o.faction][o.twist] : TWIST_RULE[o.twist], L0 = { guns: 1, patrol: 1, dig: 1 };
      if (b.r() > b.k.prep) { const o = V.list[0], pl = W.planets[p.home], ships = all.slice(0, CFG.eliteShips), L = look(o, pl, ships, {}, 1); if (process.env.UNSKILLED || process.env.BLIND || L.rating !== 'tough') start(o, pl, ships, {}, 1, planOf(o), 'careless'); return; }
      const how = process.env.SMART_PREP || hash(V.list[0].id + b.key) % 2 ? 'picky' : 'solid';
      let best = null;
      for (const o of how === 'picky' ? V.list : V.list.slice(0, 1)) for (const pl of cols) for (const level of V.two ? [2, 1] : [1]) {
        const pw = look(o, pl, all, {}, 1).power, ships = [...all].sort((a, z) => pw[z.id] - pw[a.id]).slice(0, CFG.eliteShips), sup = {};
        const cost = X.supplyCost({ planet: pl.id, faction: o.faction, strength: look(o, pl, [], {}, level).strength }, 'ammo'); if (can(p, scale(cost, 2))) { sup.ammo = 1; if (ships.length && can(p, scale(X.supplyCost({ planet: pl.id, faction: o.faction, strength: look(o, pl, [], {}, level).strength }, 'plating'), 2))) sup.plating = 1; }
        const L = look(o, pl, ships, sup, level), v = SCOUT[L.rating] * 10 + (level === 2 && L.rating === 'easy' ? 5 : 0);
        if (!best || v > best.v) best = { v, rating: L.rating, o, pl, ships, sup, level, plan: planOf(o) };
      }
      if (best && best.rating !== 'tough') start(best.o, best.pl, best.ships, best.sup, best.level, best.plan, how);
      return;
    }
    if (b.r() > b.k.prep) { const pl = W.planets[p.home], ships = all.slice(0, CFG.eliteShips), L = look(V.list[0], pl, ships, {}, 1), ks = Object.keys(L.plans), k = process.env.BLIND ? ks[Math.floor(b.r() * ks.length)] : top(L); if (process.env.BLIND || L.plans[k].win >= 35) start(V.list[0], pl, ships, {}, 1, k, 'careless'); return; }
    const how = process.env.SMART_PREP || hash(V.list[0].id + b.key) % 2 ? 'picky' : 'solid';
    let best = null;
    for (const o of how === 'picky' ? V.list : V.list.slice(0, 1)) for (const pl of cols) for (const level of V.two ? [2, 1] : [1]) {
      const pw = look(o, pl, all, {}, 1).power, ships = [...all].sort((a, z) => pw[z.id] - pw[a.id]).slice(0, CFG.eliteShips), sup = {};
      const cost = X.supplyCost({ planet: pl.id, faction: o.faction, strength: look(o, pl, [], {}, level).strength }, 'ammo'); if (can(p, scale(cost, 2))) { sup.ammo = 1; if (ships.length && can(p, scale(X.supplyCost({ planet: pl.id, faction: o.faction, strength: look(o, pl, [], {}, level).strength }, 'plating'), 2))) sup.plating = 1; }
      const L = look(o, pl, ships, sup, level);
      for (const plan in L.plans) { const win = L.plans[plan].win, v = win + (level === 2 && win >= 70 ? 100 : 0); if (!best || v > best.v) best = { v, win, o, pl, ships, sup, level, plan }; }
    }
    if (best && best.win >= (how === 'picky' ? 60 : 50)) start(best.o, best.pl, best.ships, best.sup, best.level, best.plan, how);
  }
  const scale = (c, n) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * n]));
  function farm(b, p, pl, gap) {
    const col = pl.colony; let empty = 0, ripe = 0;
    for (const x of col.plots) if (!x.crop) empty++; else if (x.ready <= SIM.t) ripe++;
    if (ripe) { call(b, 'harvest', { planet: pl.id, plot: 'all' }); empty = 0; for (const x of col.plots) if (!x.crop) empty++; }
    if (!empty) return;
    let best = null, top = 0; const hungry = (p.res.food || 0) < 300;
    for (const id in X.CROPS) {
      const c = X.CROPS[id];
      if (c.only && !c.only.includes(pl.type) || !can(p, c.seed) || X.cropLocked(pl, id)) continue;
      let v = 0; for (const k in c.yield) v += c.yield[k] * (k === 'food' ? (hungry ? 2 : 0.6) : WORTH[k]);
      for (const k in c.seed) v -= c.seed[k];
      if (c.likes.includes(pl.type)) v *= 1.5;
      const g = gap / MIN; v = v / Math.max(g, c.mins) * (g > c.mins + c.window * 60 ? 0.5 : 1);
      if (v > top) { top = v; best = id; }
    }
    if (best) call(b, 'plant', { planet: pl.id, plot: 'all', crop: best });
  }
  function build(b, p, pl) {
    const col = pl.colony, m = X.mods(p);
    if (process.env.SMALL && X.devOf(col) >= +process.env.SMALL) return;
    let busy = 0; for (const x of col.buildings) if (x.done) busy++;
    for (let turn = 0; turn < 3 && busy < (CFG.lightStage >= 24 ? X.derive(pl).builders : 1 + (m.builders || 0)); turn++) {
      const d = X.derive(pl), lv = {}; for (const x of col.buildings) lv[x.kind] = (lv[x.kind] || 0) + x.level + (x.done ? 1 : 0);
      const tryKind = (kind, spend = 1) => {           // 1 = started, 0 = can't now, -1 = only money is missing
        const B = X.BUILD[kind]; let up = null;
        for (const x of col.buildings) if (x.kind === kind && !x.done && !B.decor && x.level < CFG.maxLevel && (!up || x.level < up.level)) up = x;
        const wide = !B.unique && !B.decor && ['mine', 'farm', 'turret', 'solar', 'dome', 'lab', 'market'].includes(kind) && d.slotsUsed < d.slots - 1;
        const fresh = (B.tier || 0) <= d.tier && d.slotsUsed < d.slots && (!lv[kind] || (wide && (!up || up.level >= 2)) || (!up && !B.unique && !B.decor));
        if (!fresh && !up) return 0;
        const cost = (X.buildCost || X.scaleCost)(B.cost, fresh ? 1 : up.level + 1);
        if (!can(p, cost)) return -1;
        if (!spend) return 1;
        return call(b, fresh ? 'build' : 'upgrade', fresh ? { planet: pl.id, kind } : { planet: pl.id, building: up.id }) ? 1 : 0;
      };
      let need = null;
      if (d.demand > d.supply) need = 'solar'; else if (d.housing <= d.crew + 1 && col.pop >= d.housing - 1) need = 'dome';
      let did = 0, waits = 0;
      if (need) { const r = tryKind(need); if (r === 1) did = 1; else if (r === -1) return; }
      if (!did) for (const [kind, want] of b.plan) {
        if ((lv[kind] || 0) >= want) continue;
        const B = X.BUILD[kind];
        if (B.power && d.supply < d.demand + B.power) { const r = tryKind('solar'); if (r === 1) { did = 1; break; } if (r === -1 && ++waits > 2) break; if (r === -1) continue; }
        if (B.crew && d.housing < d.crew + B.crew) { const r = tryKind('dome'); if (r === 1) { did = 1; break; } if (r === -1 && ++waits > 2) break; if (r === -1) continue; }
        const r = tryKind(kind); if (r === 1) { did = 1; break; }
        if (r === -1 && ++waits > 2) break;             // saves up instead of spending on things far down the list
      }
      if (!did && X.upCost && CFG.lightStage >= 32) {
        const keep = 3 * (p.colonies.reduce((a, id) => a + (W.planets[id] && W.planets[id].colony ? X.upkeepOf(W.planets[id].colony) : 0), 0) + CFG.upkeep32);
        const late = col.buildings.filter(x => !x.done && !X.BUILD[x.kind].decor && x.level >= CFG.maxLevel && x.level < CFG.top32).sort((x, y) => x.level - y.level);
        for (const x of late) { const cost = X.upCost(x.kind, x.level + 1); if (can(p, { ...cost, money: (cost.money || 0) + keep }) && call(b, 'upgrade', { planet: pl.id, building: x.id })) { did = 1; S.late.lv++; break; } }
      }
      if (!did) return;
      busy++;
    }
  }
  function mines(b, p, pl) { // point the mines at what's short
    const ms = pl.colony.buildings.filter(x => x.kind === 'mine' && x.level); if (ms.length < 1) return;
    const m = X.mods(p), score = pl.deposits.map(d => { const goal = GOAL[d.res], rate = { metal: 24, minerals: 24, crystal: 5, titanium: 5, quantum: 2, alientech: 1 }[d.res] * (X.PTYPES[pl.type].mine[d.res] || 1); return { d, v: rate * WORTH[d.res] * d.rich * Math.min(6, goal / ((p.res[d.res] || 0) + 0.1 * goal)) }; });
    const used = {};
    for (const x of ms.sort((a, c) => c.level - a.level)) {
      let best = -1, top = 0;
      score.forEach((s, i) => { const need = Math.max(1, ({ metal: 1, minerals: 1, crystal: 2, titanium: 2, quantum: 3, alientech: 4 })[s.d.res] + (m.mineReq || 0)); const v = x.level >= need ? s.v / (1 + 2 * (used[i] || 0)) : 0; if (v > top) { top = v; best = i; } });
      if (best < 0) continue; used[best] = (used[best] || 0) + x.level / 3;
      if (x.dep !== best) call(b, 'mine', { planet: pl.id, building: x.id, deposit: best });
    }
  }
  function ships(b, p) {
    const m = X.mods(p), n = {}; for (const s of p.ships) n[s.cls] = (n[s.cls] || 0) + 1; if (p.yard) n[p.yard.cls] = (n[p.yard.cls] || 0) + 1;
    const port = p.colonies.find(id => W.planets[id].colony && X.spaceportLevel(W.planets[id]) > 0), threatened = p.colonies.some(id => X.activeInvasion(id));
    const known = []; for (const id in W.planets) { const q = W.planets[id]; if (q.explored && !q.colony && !q.home) known.push(q); }
    const liner = CFG.lightStage >= 24 && (b.pick.liner ? b.pick.liner === 'yes' : !process.env.UNSKILLED && !process.env.OLDBOTS);
    if (port && !p.yard && p.ships.length < X.fleetCap(p)) {
      const want = !n.explorer ? 'explorer' : p.tech.includes('survey') && CFG.lightStage >= 24 && !process.env.UNSKILLED && !process.env.OLDBOTS && n.explorer < 4 && (n.defender || 0) > 3 ? 'explorer' : (n.defender || 0) < 1 ? 'defender' : p.colonies.length < X.maxColonies(p) && known.length && !n.colony && p.tech.includes('scanners') ? 'colony'
        : liner && !n.tourist && (n.defender || 0) >= 2 && p.ships.length < X.fleetCap(p) - 2 ? 'tourist' : (n.defender || 0) < 2 * p.colonies.length ? 'defender' : p.tech.includes('blasters') && (n.interceptor || 0) < 4 ? 'interceptor' : p.tech.includes('engines') && !n.cargo ? 'cargo' : p.tech.includes('deflectors') && (n.miner || 0) < 2 ? 'miner' : 'defender';
      let cls = want;
      if (CFG.lightStage >= 24 && (want === 'defender' && (n.defender || 0) >= 2 || want === 'interceptor') && p.tech.includes('blasters')) { // stage 24: a mix. Careful players fill the fleet with what their likely raiders fear
        const only = process.env.WARSHIP || (b.pick.ship !== 'mix' && b.pick.ship); if (only) cls = only !== 'tender' ? only : !p.tech.includes('cargobays') || (n.tender || 0) >= 2 ? 'interceptor' : 'tender';
        else if (b.r() < b.k.prep) { const list = ['interceptor', 'burner', 'lancer'].sort((x, y) => (n[x] || 0) - (n[y] || 0)); cls = list[0]; if (p.tech.includes('cargobays') && (n.tender || 0) < 2 && p.ships.length > 10) cls = 'tender'; if (p.tech.includes('cruiser')) cls = b.r() < 0.5 ? 'cruiser' : cls; }
      }
      const pay = k => (X.shipCost ? X.shipCost(p, k) : X.SHIPS[k].cost);
      if (cls !== want && !can(p, pay(cls))) cls = want;
      if (CFG.lightStage >= 24 && !can(p, pay(cls)) && X.SHIPS[cls].combat) cls = 'defender'; // no Titanium: a plain ship
      if (can(p, pay(cls))) call(b, 'shipbuild', { planet: port, cls });
    }
    for (const s of [...p.ships]) {
      if (s.mission) continue;
      const c = X.SHIPS[s.cls], st = X.shipStats(s, m);
      if (s.hp < st.maxHp * 0.6 && (p.res.metal || 0) > 2 * (st.maxHp - s.hp)) call(b, 'shiprepair', { ship: s.id });
      if (X.shipTop && CFG.lightStage >= 32 && s.lvl >= CFG.maxLevel && s.lvl < X.shipTop(s) && b.r() < 0.3) { const cost = X.shipUpCost(p, s); if (Object.keys(cost).every(k => p.res[k] > 2.5 * cost[k]) && call(b, 'shipupgrade', { ship: s.id }) && s.lvl > CFG.maxLevel) S.late.ship++; }
      else if (c.combat && s.lvl < 3 && b.r() < 0.3) { const cost = X.shipUpCost ? X.shipUpCost(p, s) : X.shipUpgradeCost(s); if (Object.keys(cost).every(k => p.res[k] > 2.5 * cost[k])) call(b, 'shipupgrade', { ship: s.id }); }
      const at = W.planets[s.at]; if (!at) continue;
      if (s.cls === 'explorer') {
        let best = null, bd = m.deepSpace ? 1e9 : CFG.exploreRange;
        for (const id in W.planets) { const q = W.planets[id]; if (q.explored || q.colony) continue; const d = X.dist(at, q); if (d < bd && !p.ships.some(z => z.mission && z.mission.to === id)) { bd = d; best = q; } }
        if (best) call(b, 'send', { ship: s.id, mission: 'explore', planet: best.id });
      } else if (s.cls === 'tourist' && !threatened && !((p.tourPay || {}).day === X.dayKey() && p.tourPay.trips >= CFG.tour.paidTrips)) { // a holiday on the friend's colony that makes the most Money
        let best = null, top = 0; for (const id in W.planets) { const q = W.planets[id]; if (!q.colony || q.colony.owner === b.key || X.activeInvasion(id)) continue; const v = X.derive(q).rates.money || 0; if (v > top) { top = v; best = q; } }
        if (best) { const r = call(b, 'send', { ship: s.id, mission: 'tour', planet: best.id }); if (r) S.s24.tours = (S.s24.tours || 0) + 1; }
      } else if (s.cls === 'colony' && known.length && p.colonies.length < X.maxColonies(p)) {
        let best = null, top = -1; for (const q of known) { const v = q.habBase + 4 * q.deposits.length + (q.deposits.some(d => d.res === 'titanium') ? 8 : 0) + (q.deposits.some(d => d.res === 'crystal') ? 8 : 0) - X.dist(at, q) / 60; if (v > top) { top = v; best = q; } }
        call(b, 'send', { ship: s.id, mission: 'colonize', planet: best.id });
      } else if (c.combat && !threatened && p.colonies.length > 1) { // spread the guards
        const here = id => p.ships.filter(z => X.SHIPS[z.cls].combat && (z.mission ? z.mission.type === 'station' && z.mission.to === id : z.at === id)).length;
        const least = [...p.colonies].sort((a, z) => here(a) - here(z))[0];
        if (here(s.at) > here(least) + 1) call(b, 'send', { ship: s.id, mission: 'station', planet: least });
      }
    }
    // co-op: the nest, the mothership
    const nest = X.liveNest(), ev = X.activeEvent();
    const able = () => p.ships.filter(s => free(s) && X.SHIPS[s.cls].combat && s.hp > 0.6 * X.shipStats(s, m).maxHp);
    if (nest && !threatened && b.r() < b.k.help) {
      const at = X.nestWhere(nest), list = (nest.dead ? p.ships.filter(s => free(s) && X.SHIPS[s.cls].cargo >= 100) : able()).filter(s => SIM.t + X.travelMs(X.dist(W.planets[s.at], at), X.shipStats(s, m).spd) < nest.end);
      if (list.length && (!nest.dead || Object.values(nest.wreck).some(v => v > 0))) call(b, 'nestsend', { ships: list.map(s => s.id) });
    }
    const ark = X.liveArk && X.liveArk();
    if (ark && !ark.up && b.r() < b.k.show) { // the Hive Ark (stage 14): spare packs go by themselves; strike with ready ships when no raid is coming
      if (!(p.arkp || {}).auto) call(b, 'arkauto', { on: true });
      const list = threatened ? [] : able().filter(s => X.arkReady(s) <= SIM.t);
      if (list.length) { if (call(b, 'arkstrike', { ships: list.map(s => s.id) })) S.ark.strikes++; }
      const sent = ark.sh[b.key] || { u: 0, r: 0 };
      for (const [k, l, r, n] of [['rations', 'u', 'food', CFG.arkFood], ['parts', 'r', 'metal', CFG.arkMetal]]) for (let i = sent[l] || 0; i < CFG.arkPackMax && X.liveArk() && !W.ark.up; i++) {
        if ((p.packs || {})[k] > 0) { if (call(b, 'arksend', { kind: k })) S.ark.packs++; else break; }
        else if ((p.res[r] || 0) > 4 * n && b.r() < b.k.prep) { if (call(b, 'arksend', { kind: k, pay: 'res' })) S.ark.res++; else break; }
        else break;
      }
    }
    if (W.monument && (p.res.metal || 0) > 60000 && (p.res.money || 0) > 60000 && b.r() < b.k.prep) { if (call(b, 'monument', {})) S.ark.gifts++; } // spare metal and money
    if (ev && ev.kind === 'mothership' && !threatened) { const list = able().filter(s => !ev.attacked.includes(b.key + ':' + s.id)); if (list.length) call(b, 'eventattack', { ships: list.map(s => s.id) }); }
  }
  function market20(b, p) { // stage 20: the same shopping list at today's prices, but nothing that is more than 35% over its usual price
    const keep = 30000, G = X.goods(), px = r => Math.round(G[r][1] * X.goodsPrice(r)), tried = new Set();
    if ((p.res.metal || 0) > 80000) for (let i = 0; i < 3; i++) { if (call(b, 'market', { res: 'metal', sell: true })) S.mkt.sold++; else break; }
    if (CFG.lightStage >= 24 && !process.env.UNSKILLED && !process.env.OLDBOTS) for (const r of ['quantum', 'alientech', 'crystal', 'science', 'minerals', 'energy']) if (G[r] && (r !== 'alientech' || !X.ALIEN || b.pick.alien === 'none' || Object.values(p.alien || {}).reduce((x, y) => x + y, 0) >= CFG.alienAll)) for (let i = 0; i < 6 && (p.res[r] || 0) > ({ quantum: 1500, alientech: 150, crystal: 8000, science: 40000, minerals: 60000, energy: 60000 })[r]; i++) { if (call(b, 'market', { res: r, sell: true })) { S.mkt.sold++; tried.add(r); } else break; } // stage 24: what piles up is sold
    for (let n = 0; n < 4 && b.r() < b.k.prep + 0.3; n++) {
      const pick = ['science', 'crystal', 'quantum', 'alientech'].filter(r => !(CFG.lightStage >= 24 && CFG.noBuy && CFG.noBuy.includes(r)) && !tried.has(r) && X.goodsPrice(r) < 1.35 && (p.res.money || 0) - px(r) > keep).sort((x, y) => (p.res[x] || 0) / G[x][0] - (p.res[y] || 0) / G[y][0]);
      let got = false;
      for (const r of pick) { const m0 = p.res.money; tried.add(r); if (call(b, 'market', { res: r })) { S.mkt.bought++; S.mkt.spent += m0 - p.res.money; tried.delete(r); got = true; break; } }
      if (!got) break;
    }
  }
  function exchange20(b, p) { // stage 20: businesses first, then shares
    if (process.env.UNSKILLED) return;
    const E = civ._exch(), M = E.mk; let all = Object.values(E.biz); const mine = all.filter(z => z.owner === b.key), cash = () => p.res.money || 0, smart = !!process.env.SMART_PREP, kinds = ['cantina', 'yard', 'lab', 'post'];
    if (!M) return;
    const s24 = CFG.lightStage >= 24;
    if (!process.env.NOBIZ && b.pick.biz !== 'none' && mine.length < CFG.bizMax && (s24 ? can(p, X.bizCostNow(b.key)) : cash() > 25000 && (p.res.metal || 0) > 15000) && b.r() < b.k.prep) { const id = p.colonies.find(c => all.filter(z => z.planet === c).length < CFG.bizPerColony && (CFG.lightStage < 31 || !all.some(z => z.planet === c && z.owner === b.key) && W.planets[c] && W.planets[c].colony && X.derive(W.planets[c]).tier >= CFG.bizTier31)); const tgt = all.filter(z => !z.owner).sort((x, y) => x.price - y.price)[0]; // business deals: a new business takes over the cheapest AI one
      let kind = kinds[Math.floor(b.r() * 4)]; if (s24 && b.r() < b.k.prep) kind = (X.MAT_OF && CFG.lightStage >= 32 ? kinds.filter(k => !mine.some(z => z.kind === k)).sort((x, y) => all.filter(z => z.kind === x).length - all.filter(z => z.kind === y).length)[0] : kinds.find(k => !mine.some(z => z.kind === k))) || kind; // stage 32: the kind fewest others run, as its material is scarcest if (kinds.includes(b.pick.biz)) kind = b.pick.biz; // stage 24: one of each, for the perks
      if (id && call(b, 'bizstart', { planet: id, kind, target: tgt && tgt.id, name: (b.name + ' ' + kind + ' ' + (E.n + 1)).slice(0, 24) })) S.ex.started++; }
    all = Object.values(E.biz); // a takeover closes one
    if (X.bizFull && X.bizFull() && smart) { // every AI business is gone: defend your own in a bidding war, start one for a good business now and then
      for (const z of mine) { const w = (E.bw || {})[z.id]; if (w && w.a >= 2 * w.o && cash() > w.a / 2 + 5000 && w.a / 2 < 3 * z.price * 200) call(b, 'bizbid', { biz: z.id, money: Math.ceil(w.a / 2 - w.o) + 1 }); }
      const want = all.filter(z => z.owner && z.owner !== b.key && !z.broke && !(E.bw || {})[z.id]).sort((x, y) => (y.lvl || 1) - (x.lvl || 1))[0];
      if (want && mine.length < CFG.bizMax && cash() > 2.5 * X.bizMinBid(want) && b.r() < 0.15 && call(b, 'bizbid', { biz: want.id, money: X.bizMinBid(want) })) S.ex.wars = (S.ex.wars || 0) + 1;
    }
    for (const o of Object.values(E.offers || {})) if (E.biz[o.biz] && E.biz[o.biz].owner === b.key) call(b, 'bizanswer', { offer: o.id, yes: false });
    const g = mine.filter(z => !z.broke && (z.lvl || 1) < CFG.bizLevels).sort((x, y) => (x.lvl || 1) - (y.lvl || 1))[0];
    if (g && !process.env.NOBIZ && b.pick.biz !== 'none' && cash() > X.growCost(g).money + (s24 ? 2000 : 8000) && (!s24 || can(p, X.growCost(g)) && !X.backNeed(g)) && b.r() < b.k.prep && call(b, 'bizgrow', { biz: g.id })) S.ex.grown = (S.ex.grown || 0) + 1;
    for (const z of mine) if (z.broke && !z.broke.rescue && cash() > CFG.bizRescue.money + 20000 && call(b, 'exrescue', { biz: z.id })) S.ex.rescued++;
    const U = z => (CFG.co37 && CFG.lightStage >= 37 && z.owner ? CFG.co37.unit : 1); // stage 37: trades in a player's business count company shares
    const held = () => (p.ex || {}).held || {}, sell = z => { const m0 = cash(); if (held()[z.id] > 0 && call(b, 'extrade', { biz: z.id, n: held()[z.id] / U(z), sell: true })) { S.ex.sold++; S.ex.got += cash() - m0; } };
    const buy = (z, money) => { let n = Math.floor(Math.min(money, cash() - 10000) / z.price / U(z) / 1.12); for (let i = 0; i < 3 && n > 0; i++, n = Math.floor(n / 2)) { const m0 = cash(); if (call(b, 'extrade', { biz: z.id, n })) { S.ex.bought++; S.ex.spent += m0 - cash(); return true; } } return false; };
    // OWN_SHARES=40: every owner buys up to 40 of the 100 shares in each business of their own before anything else (stage 37)
    if (+process.env.OWN_SHARES && CFG.lightStage >= 37) for (const z of mine) { const want = +process.env.OWN_SHARES - (held()[z.id] || 0) / 10; if (want > 0 && !z.broke) buy(z, Math.min(cash() - 10000, want * z.price * 10 * 1.12)); }
    const late = X.MAT_OF && CFG.lightStage >= 32, short = z => (p.res[X.MAT_OF[z.kind]] || 0); // stage 32: back the kinds whose material you have least of
    if (smart) {
      const T = b.tips = b.tips || [];
      for (const x of [...T]) if (M.d >= x.md) { const z = E.biz[x.biz]; if (z && !(s24 && z.owner && z.owner !== b.key)) sell(z); T.splice(T.indexOf(x), 1); }
      for (let i = 0; i < CFG.bizTalks; i++) { if (!call(b, 'extalk')) break; const r = p.ex.rum[0]; if (!r.biz || r.md === undefined || p.ex.savvy < CFG.bizSavvyTiers[1]) continue; const z = E.biz[r.biz]; if (!r.up) { if (!(s24 && z.owner && z.owner !== b.key)) sell(z); } else if (!T.some(x => x.biz === r.biz) && (!s24 || process.env.OLDBOTS || cash() > 80000) && buy(z, cash() * (s24 ? 0.25 : 0.6))) T.push({ biz: r.biz, md: r.md }); }
      if (s24 && !process.env.OLDBOTS) { // stage 24: backing friends pays best, so that comes first and stays. Tips and bargains are for the rest
        let keep = 15000; for (const id of p.colonies) { const pl = W.planets[id], L = pl && pl.colony && X.landPrice(pl.colony); if (L) keep += L.money * 1.1; } if (p.colonies.length < X.maxColonies(p)) keep += (CFG.landCost[p.colonies.length] || 0) * 1.2; // land and new colonies come first
        if (cash() > keep + 5000) for (const z of all.filter(z => z.owner && z.owner !== b.key && !z.broke).sort((x, y) => (late ? short(x) - short(y) : 0) || (y.lvl || 1) - (x.lvl || 1))) { if (cash() < keep + 5000) break; buy(z, Math.min(cash() - keep, cash() * 0.4)); }
      }
      if (cash() > 20000) call(b, 'exround');
      for (const z of all) if (held()[z.id] > 0 && !(U(z) > 1 && z.owner === b.key) && !(s24 && !process.env.OLDBOTS && z.owner && z.owner !== b.key) && !T.some(x => x.biz === z.id) && z.price > 0.98 * X.mkUsual(z)) sell(z);
      const c = all.filter(z => !z.broke && !M.c[z.planet].bad && z.price < 0.88 * X.mkUsual(z)).sort((x, y) => x.price / X.mkUsual(x) - y.price / X.mkUsual(y))[0]; if (c && cash() > (s24 && !process.env.OLDBOTS ? 80000 : 20000)) buy(c, cash() * (s24 ? 0.2 : 0.4));
    } else if (cash() > 25000 && b.r() < b.k.prep + 0.2) { const pool0 = s24 && b.r() < 0.75 ? all.filter(z => z.owner && z.owner !== b.key) : all, few = late && pool0.length && b.r() < 0.5 ? Math.min(...pool0.map(short)) : null, pool = few === null ? pool0 : pool0.filter(z => short(z) === few), z = (pool.length ? pool : all)[Math.floor(b.r() * (pool.length || all.length))]; if (!z.broke) buy(z, 0.3 * cash()); }
    if (cash() < 5000) for (const id in held()) { sell(E.biz[id]); break; }
    const w = E.war; if (w && !w.back[b.key]) { const own = [w.a, w.b].find(x => p.colonies.includes(x)); if (own || b.r() < 0.3) call(b, 'exside', { side: own || (b.r() < 0.5 ? w.a : w.b) }); }
  }
  function market(b, p) { // stage 16: spare Money buys what's scarce, a pile of metal is sold. Keeps 30,000 Money for rushes and the monument
    const keep = 30000, tried = new Set();
    if ((p.res.metal || 0) > 80000) for (let i = 0; i < 3; i++) { if (call(b, 'market', { res: 'metal', sell: true })) S.mkt.sold++; else break; }
    for (let n = 0; n < 4 && b.r() < b.k.prep + 0.3; n++) {
      const pick = ['science', 'crystal', 'titanium', 'quantum', 'alientech'].filter(r => CFG.market[r] && !tried.has(r) && (p.res.money || 0) - CFG.market[r][1] > keep)
        .sort((x, y) => (p.res[x] || 0) / CFG.market[x][0] - (p.res[y] || 0) / CFG.market[y][0]);
      let got = false;
      for (const r of pick) { tried.add(r); if (call(b, 'market', { res: r })) { S.mkt.bought++; S.mkt.spent += CFG.market[r][1]; tried.delete(r); got = true; break; } }
      if (!got) break;
    }
  }
  function exchange(b, p) { // stage 17: open a business with spare Money and metal, put spare Money into shares, rescue your own, back your side in a war
    const E = civ._exch(), X = p.ex || {}, keep = 40000, mine = Object.values(E.biz).filter(z => z.owner === b.key);
    if (mine.length < CFG.bizMax && (p.res.money || 0) > 40000 && (p.res.metal || 0) > 20000 && b.r() < b.k.prep) {
      const id = p.colonies.find(c => Object.values(E.biz).filter(z => z.planet === c).length < CFG.bizPerColony);
      const kinds = ['cantina', 'yard', 'lab', 'post'];
      if (id && call(b, 'bizstart', { planet: id, kind: kinds[Math.floor(b.r() * 4)], name: (b.name + ' ' + kinds[mine.length]).slice(0, 24) })) S.ex.started++;
    }
    for (const z of mine) if (z.broke && !z.broke.rescue && (p.res.money || 0) > CFG.bizRescue.money + keep && call(b, 'exrescue', { biz: z.id })) S.ex.rescued++;
    const L = Object.values(E.biz).filter(z => !z.broke);
    if (L.length && (p.res.money || 0) > keep + 20000 && b.r() < b.k.prep + 0.2) {
      const z = L[Math.floor(b.r() * L.length)], n = Math.floor(Math.min(20000, (p.res.money || 0) - keep) / z.price);
      if (n > 0 && call(b, 'extrade', { biz: z.id, n })) { S.ex.bought++; S.ex.spent += n * z.price; }
    }
    if ((p.res.money || 0) < 10000) for (const id in X.held || {}) { const z = E.biz[id], n = X.held[id]; if (z && n > 0 && !z.broke && call(b, 'extrade', { biz: id, n, sell: true })) { S.ex.sold++; S.ex.got += n * z.price; break; } }
    const w = E.war; if (w && !w.back[b.key]) { const own = [w.a, w.b].find(x => p.colonies.includes(x)); if (own || b.r() < 0.3) call(b, 'exside', { side: own || (b.r() < 0.5 ? w.a : w.b) }); }
  }
  function look(b, first, gap) {
    if (!W.players[b.key] || !W.players[b.key].home) { if (!call(b, 'found', { ptype: b.home, name: 'Home ' + b.name })) return; for (const c in X.TUTORIAL) call(b, 'tutorial', { chapter: c }); }
    call(b, 'state');
    const p = W.players[b.key];
    if (p.g2) call(b, 'migrate');
    if (first) { S.visits++; if ((p.res.food || 0) <= CFG.mealReserve + 1) S.hungry++; let full = 0; for (const id of p.colonies) { const pl = W.planets[id], c = X.derive(pl).caps; if (['metal', 'minerals'].some(k => (pl.colony.buf[k] || 0) >= c[k])) full = 1; } S.full += full; }
    raid(b, p);
    if (!(p.daily && p.daily.day === X.dayKey())) call(b, 'daily');
    for (const q of X.QUESTS) if (!p.quests.includes(q.id) && q.test(p)) call(b, 'quest', { quest: q.id });
    if (first && p.season) { month(b, p); roles(b, p); }
    if (first && p.home && CFG.bizCost && CFG.lightStage >= 17 && civ._exch) (CFG.lightStage >= 20 ? exchange20 : exchange)(b, p);
    if (first && p.home && CFG.market && CFG.lightStage >= 16) (CFG.lightStage >= 20 ? market20 : market)(b, p);
    if (p.season) elite(b, p);
    for (const id of [...p.colonies]) {
      const pl = W.planets[id]; if (!pl || !pl.colony) continue;
      for (const k in pl.colony.buf) if (pl.colony.buf[k] >= 1) { call(b, 'collect', { planet: id }); break; }
      if (first && X.landPrice && CFG.lightStage >= 24 && b.pick.land !== 'no' && X.landPrice(pl.colony) && X.derive(pl).slotsUsed >= X.derive(pl).slots && (p.res.money || 0) > X.landPrice(pl.colony).money + 3000 && can(p, X.landPrice(pl.colony)) && call(b, 'land', { planet: id })) S.s24.crews = (S.s24.crews || 0) + 1;
      if (first && X.WONDERS && CFG.lightStage >= 32 && !pl.colony.wonder && can(p, { ...CFG.wonder32, money: CFG.wonder32.money + 5000 }) && call(b, 'wonder', { planet: id })) S.late.wonder++;
      farm(b, p, pl, gap); mines(b, p, pl); build(b, p, pl);
      for (const u of ['tools', 'sprinklers', 'replant', 'greenhouse']) { const U = X.FARM_UP[u]; if (!pl.colony.farmUp.includes(u) && Object.keys(U.cost).every(k => (p.res[k] || 0) > 1.6 * U.cost[k])) { const d = X.derive(pl); if ((U.need.farm || 0) <= d.farmLevel && (U.need.tier || 0) <= d.tier) call(b, 'farmup', { planet: id, up: u }); } }
      for (const x of pl.colony.buildings) if (x.done) { const c = Math.max(CFG.rushMin, Math.ceil((x.done - SIM.t) / MIN * CFG.speed * CFG.rushPerMin)); if (c < 0.3 * ((p.res.money || 0) - 120)) { call(b, 'rush', { planet: id, building: x.id }); break; } }
    }
    if (!p.research) for (const id of b.research) { const t = X.TECH[id]; if (p.tech.includes(id) || !t.req.every(r => p.tech.includes(r)) || (t.excludes || []).some(x => p.tech.includes(x))) continue; const c = X.labCost ? X.labCost(p, id) : X.TIER_COST[t.t].cost; if (can(p, c) && (p.res.metal || 0) >= 1.5 * (c.metal || 0)) { call(b, 'research', { tech: id }); break; } if ((p.res.science || 0) < c.science) break; }
    if (CFG.lightStage >= 24) {
      for (const id of p.colonies) { const pl = W.planets[id]; if (pl && pl.colony && pl.colony.fix && b.r() < b.k.prep && can(p, pl.colony.fix.cost) && call(b, 'repair', { planet: id })) S.s24.repairs++; }
      if (X.ALIEN && b.pick.alien !== 'none') for (let i = 0; i < 3; i++) { // permanent Alien upgrades: one favourite line first, the rest in a second one
        const L = Object.keys(X.ALIEN), f = L.includes(b.pick.alien) ? L.indexOf(b.pick.alien) : hash(seed + ':alien:' + b.key) % 3, k = [f, (f + 1) % 3].map(j => L[j]).find(j => ((p.alien || {})[j] || 0) < CFG.alienMax);
        if (!k || Object.values(p.alien || {}).reduce((x, y) => x + y, 0) >= CFG.alienAll || !can(p, X.alienCost(p)) || !call(b, 'alien', { line: k })) break; S.s24.alien = (S.s24.alien || 0) + 1;
      }
      const saved = !X.ALIEN || b.pick.alien === 'none' || process.env.UNSKILLED || Object.values(p.alien || {}).reduce((x, y) => x + y, 0) >= CFG.alienAll || (p.res.alientech || 0) > X.alienCost(p).alientech + 60; // Alien Tech is kept for the next upgrade until they are all bought
      if ((p.res.titanium || 0) < 100 && (p.res.alientech || 0) >= CFG.forgeAlien && call(b, 'forge', { n: 1 })) S.s24.forged++;
      if (!process.env.UNSKILLED && !process.env.OLDBOTS && (p.res.alientech || 0) > 120 && saved && (p.res.titanium || 0) < 8000) { const n = Math.floor(((p.res.alientech || 0) - 100) / CFG.forgeAlien); if (n > 0 && call(b, 'forge', { n })) S.s24.forged += n; } // a pile of Alien Tech becomes Titanium
      if (!p.research) { // deep research: the cheapest level of the lines that are open, or one line only with DEEPLINE=x
        const open = Object.keys(X.DEEP).filter(k => (k !== 'xeno' || saved || b.pick.deep === 'xeno') && (!process.env.DEEPLINE || process.env.DEEPLINE === k) && (!b.pick.deep || b.pick.deep === 'mix' || b.pick.deep === k) && !X.deepLocked(p, k) && can(p, X.labCost(p, 'deep:' + k))).sort((x, y) => ((p.deep || {})[x] || 0) - ((p.deep || {})[y] || 0));
        if (open[0] && call(b, 'research', { tech: 'deep:' + open[0] })) S.s24.deep++;
      }
    }
    ships(b, p);
    if (first) { // a little social life, once a visit
      const other = bots.filter(o => o !== b && W.players[o.key] && W.players[o.key].home), today = X.dayKey();
      for (const o of other) if (b.r() < b.k.help && p.cheered[W.players[o.key].home] !== today) call(b, 'cheer', { planet: W.players[o.key].home });
      const ev = X.activeEvent(), give = {};
      for (const k of ['food', 'energy', 'metal', 'minerals']) { const extra = Math.floor(((p.res[k] || 0) - 900) * 0.4); if (extra > 20) give[k] = extra; }
      if (Object.keys(give).length) { if (ev && ev.kind === 'drive') call(b, 'eventgive', { give }); else if (X.PROJECTS[X.project().i]) call(b, 'pledge', { give }); }
    }
  }

  const list = []; for (const [k, n] of opt.players) for (let i = 0; i < n; i++) list.push(k);
  const days = opt.days;
  const addBot = (key, name, kind, i, old) => {
    const r = rng(hash(seed + ':bot:' + i)), k = KINDS[kind], at = [];
    for (let d = 0; d < days; d++) {
      if (k.gone && d >= k.gone[0] && d < k.gone[1]) continue;
      for (let j = 0; j < k.perDay; j++) {
        if (d + j > 0 && r() > k.show) continue;
        const slot = 16 / k.perDay, when = d || j ? d * 24 + slot * (j + 0.1 + 0.8 * r()) : r() * 3, mins = (d + j === 0 ? 45 : k.mins) * (0.6 + 0.8 * r());
        for (let m = 0, f = 1; m <= mins; m += k.step * (0.7 + 0.6 * r()), f = 0) at.push([T0 + Math.round(when * H + m * MIN), f]);
      }
    }
    at.sort((a, z) => a[0] - z[0]);
    const order = RESEARCH.map((id, n) => [id, n + r() * 5]).sort((a, z) => a[1] - z[1]).map(x => x[0]);
    const homes = ['lush', 'crystal', 'ocean', 'desert'];
    const pick = {}; if (process.env.STUDY) for (const f in STUDY) if (!ONLY || ONLY.includes(f)) pick[f] = STUDY[f][hash(seed + ':study:' + f + ':' + i) % STUDY[f].length];
    for (const s of (process.env.PICK || '').split(',').filter(Boolean)) { const [f, v] = s.split('='); pick[f] = v; } // PICK=role=farm,biz=lab: everybody the same
    const lost = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'].filter(f => pick[f]).flatMap(f => STUDY[f].filter(x => x !== pick[f]));
    const plan = !pick.skip || pick.skip === 'nothing' ? PLAN : PLAN.filter(([k]) => k !== pick.skip && !(pick.skip === 'decor' && ['flowers', 'fountain'].includes(k)));
    bots.push({ key, name, kind, k, r, at, i: 0, extra: null, research: order.filter(id => !lost.includes(id)), home: (x => pick.home || x)(homes[Math.floor(r() * 4)]), old, pick, plan });
  };
  if (opt.world) Object.entries(W.players).filter(([, p]) => p.home).forEach(([key, p], i) => addBot(key, p.name, list[i % list.length], i, true));
  else list.forEach((kind, i) => addBot(kind + i, kind[0].toUpperCase() + kind.slice(1) + (i + 1), kind, i));
  // a raid alert can bring somebody online
  G.alert = key => { const b = bots.find(x => x.key === key); if (!b) return; const h = new Date(SIM.t).getHours(), day = Math.floor((SIM.t - T0) / (24 * H)); if (h < 8 || (b.k.gone && day >= b.k.gone[0] && day < b.k.gone[1]) || b.r() > b.k.answer) return; b.extra = SIM.t + Math.round((2 + b.r() * 20) * MIN); };
  return {
    bots,
    next(b) { const a = b.i < b.at.length ? b.at[b.i][0] : Infinity; return b.extra != null && b.extra < a ? b.extra : a; },
    act(b) { const a = b.i < b.at.length ? b.at[b.i] : null; let first = 1; if (b.extra != null && (!a || b.extra < a[0])) b.extra = null; else { first = a[1]; b.i++; } const n = b.i < b.at.length ? b.at[b.i][0] : SIM.t + 12 * H; look(b, first, Math.max(5 * MIN, n - SIM.t)); },
  };
}

// ===================== one galaxy =====================
function runGalaxy(opt, seed, mode = 'fast', story = null) {
  const G = runGalaxy.cache && runGalaxy.mode === mode ? runGalaxy.cache : (runGalaxy.mode = mode, runGalaxy.cache = loadGame(opt.civ, mode, opt.world)), { civ, X, SIM } = G, { CFG } = X;
  SIM.t = T0; SIM.random = rng(hash(seed + ':world')); civ._setRand(rng(hash(seed + ':dice')));
  for (const k in X.petCache) delete X.petCache[k]; // the one thing the game remembers outside the world
  G.stage = G.stage || CFG.lightStage; CFG.lightStage = opt.stage || G.stage; CFG.galaxy2 = !!opt.restart; Object.assign(CFG, opt.set || {});
  const bubbles = {}, S = { late: { lv: 0, ship: 0, wonder: 0 }, s24: { repairs: 0, forged: 0, deep: 0 }, calls: 0, refused: {}, visits: 0, hungry: 0, full: 0, shields: 0, ticks: 0, raids: [], elites: [], eliteHow: {}, eliteWait: [], packs: { hand: 0, order: 0 }, nests: { open: 0, cleared: 0 }, events: {}, ark: { strikes: 0, packs: 0, res: 0, gifts: 0, fell: [] }, mkt: { bought: 0, sold: 0, spent: 0 }, ex: { started: 0, bought: 0, spent: 0, sold: 0, got: 0, rescued: 0 } };
  const haz = new Map(), hz = id => { let h = haz.get(id); if (!h) { const r = rng(hash(seed + ':raid:' + id)); haz.set(id, h = { r, h: -Math.log(1 - r()) }); } return h; };
  SIM.roll = (id, chance) => { const z = hz(id); z.h += Math.log1p(-chance); if (z.h > 1e-9) return false; z.h = -Math.log(1 - z.r()); return true; };
  let B = null;
  const seenRaid = new Set();
  civ.init({
    notify: (key, ev, d) => {
      if (d.kind === 'invasion' && B) G.alert(key);
      if (d.kind === 'battle' && d.report.elite) { const r = d.report; S.elites.push({ t: r.ts, name: r.owner, how: S.eliteHow[key + ':' + r.id], won: r.won, chance: r.chance, plans: r.plans, plan: r.plan, twist: r.twist, level: r.level, faction: r.faction }); return; }
      if (d.kind === 'battle' && !d.report.helped && !seenRaid.has(d.report.id)) { const r = d.report, p = civ._world().players[key]; if (!p) return; const pl = civ._world().planets[r.planetId]; if (r.helpers === undefined || pl) { if (!seenRaid.has(r.id)) { seenRaid.add(r.id);
        if (r.packs && r.packs.length && !r.alert) S.packs.order += r.packs.length; S.raids.push({ ...((r.sup || []).includes('guards') ? { guards: r.guardsAuto || -1 } : {}), ...(r.calm ? { calm: 1 } : {}), role: r.role || null, foe: !!r.foe, drawn: !!r.drawn, t: r.ts, key: null, name: r.owner, won: r.won, part: !!r.partial, wiped: !!r.wiped, away: !!r.mercy, alert: r.alert, prep: r.prep, ships: r.ships.length, helped: (r.helpers || []).length, strength: r.strength, def: r.base + r.shipPower, faction: r.faction, levels: (r.damaged || []).length, killed: r.killed || 0, order: r.order === undefined ? undefined : r.order || '-', open: r.open, chance: r.chance }); } } }
    },
    broadcast: (text, who) => { if (text.includes('leads to their nest')) S.nests.open++; if (text.includes('was destroyed by')) S.nests.cleared++; const m = /Galaxy event: ([^!]+)!/.exec(text); if (m) S.events[m[1]] = (S.events[m[1]] || 0) + 1; if (story) story.push([SIM.t, (who ? who + ': ' : '') + text]); },
    award: (k, n) => { bubbles[k] = (bubbles[k] || 0) + n; },
    spend: (k, n) => (bubbles[k] || 0) < n ? false : (bubbles[k] -= n),
    petOf: k => { const b = B && B.bots.find(x => x.key === k), d = (SIM.t - T0) / (24 * H); if (!b) return null; return d < 1 ? { stage: 'baby' } : d < 3 ? { stage: 'child' } : b.k.pet === 'child' ? { stage: 'child' } : { stage: 'teen', form: b.k.pet }; },
  });
  const W = civ._world();
  B = makeBots(G, opt, seed, bubbles, S);
  const end = T0 + opt.days * 24 * H, K = t => Math.ceil((t - T0) / TICK);
  let last = 0; // the last tick that is done
  // the ticks at which this colony can be raided if nothing else changes: up to two stretches [from, to)
  const win = (p, pl, f) => {
    const c = pl.colony; if (X.devOf(c) < CFG.invasionMinDev || X.activeInvasion(pl.id)) return;
    const lam = -Math.log1p(-(30 * CFG.speed) / (CFG.invasionHours * 3600) * (1 + (X.mods(p).invFreq || 0)));
    const a = Math.max(c.founded + CFG.invasionGraceHours * H, (p.made || 0) + CFG.newPlayerShieldHours * H, c.calmTo || 0), seen = p.seen || 0, inv = c.lastInv || 0, aw = seen + CFG.mercyHours * H;
    f(K(Math.max(a, inv + CFG.invasionCooldownHours * H)), K(aw), lam); f(K(Math.max(a, aw, inv + CFG.absentCooldownHours * H)), K(seen + CFG.absentMaxDays * 24 * H), lam);
  };
  const colonies = f => { for (const key in W.players) { const p = W.players[key]; for (const id of p.colonies) { const pl = W.planets[id]; if (pl && pl.colony) f(p, pl); } } };
  const skipTo = k => { if (k <= last) return; colonies((p, pl) => win(p, pl, (a, b, lam) => { const n = Math.min(b, k + 1) - Math.max(a, last + 1); if (n > 0) hz(pl.id).h -= n * lam; })); last = k; };
  const wake = () => { // the next tick that can do anything
    let t = Infinity; const at = x => { if (x < t) t = x; };
    for (const i of W.invasions) if (i.status === 'coming') at(i.hitAt);
    for (const c of W.contracts) at(c.status === 'open' ? c.expires : 0);
    for (const c of W.trades) at(c.expires);
    if (W.nest) at(W.nest.end);
    if (X.arkWhen) at(X.arkWhen());
    if (X.exWhen) at(X.exWhen()); // the Exchange's next day or market day
    if (W.event && W.event.status === 'on') at(W.event.end); else at(W.nextEventAt || 0);
    if (CFG.lightStage >= ((CFG.lateStages || {})[9] || 9)) { for (const g of W.signals || []) at(g.end); for (const x of W.expeditions || []) at(x.arrive + CFG.expWaitHours * H / CFG.speed); } // stage 9 (on with 26)
    if (CFG.lightStage >= ((CFG.lateStages || {})[10] || 10)) for (const key in W.players) { const ts = W.players[key].colonies.map(id => W.planets[id] && W.planets[id].colony).filter(Boolean).map(c => c.t); if (ts.length) at(Math.min(...ts) + H); } // stage 10: meals are worked out hour by hour (settleMeals)
    for (const key in W.players) { const p = W.players[key]; if (p.research) at(p.research.done); if (p.yard) at(p.yard.done); for (const s of p.ships) if (s.mission) { if (!s.mission.arrived) at(s.mission.arrive); if (s.mission.back) at(s.mission.back); } }
    let k = t === Infinity ? Infinity : Math.max(last + 1, K(t));
    colonies((p, pl) => {
      for (const b of pl.colony.buildings) if (b.done) k = Math.min(k, Math.max(last + 1, K(b.done)));
      if (X.roleDue && pl.colony.role) { const R = pl.colony.role, at = !R.id ? Infinity : !R.on ? R.from : X.ROLES[R.id].pack ? R.pack + CFG.packHours * H : Infinity; if (X.roleDue(pl.colony, Math.max(SIM.t, at))) k = Math.min(k, Math.max(last + 1, K(at))); }
      let left = hz(pl.id).h - 1e-9;
      win(p, pl, (a, b, lam) => { const from = Math.max(a, last + 1), n = b - from; if (n <= 0 || left === null) return; const need = Math.max(1, Math.ceil(left / lam)); if (need <= n) { k = Math.min(k, from + need - 1); left = null; } else left -= n * lam; });
    });
    return k;
  };
  const daily = [], snap = d => daily.push(B.bots.map(b => { const p = W.players[b.key]; if (!p || !p.home) return null; const done = p.season ? { rank: Object.keys(p.ranks || {}).length, tough: (p.deeds || {}).tough || 0, goals: Object.keys(p.season.got).filter(k => k.startsWith('m1:1:')).map(k => k.split(':').pop()), goals2: Object.keys(p.season.got).filter(k => k.startsWith('m1:2:')).map(k => k.split(':').pop()), hero: !!(p.ranks || {}).hero, goals4: Object.keys(p.season.got).filter(k => k.startsWith('m1:4:')).map(k => k.split(':').pop()), patrol: Object.keys(p.season.got).filter(k => +k.split(':')[1] > 4).length, orders: p.colonies.map(id => W.planets[id] && W.planets[id].colony && W.planets[id].colony.order).filter(Boolean) } : {}; let dev = 0, pop = 0, best = 0, lvAll = 0, lvTop = 0, wonders = 0, lapsed = 0; for (const id of p.colonies) { const pl = W.planets[id]; if (!pl || !pl.colony) continue; dev += X.devOf(pl.colony), lvAll += pl.colony.buildings.reduce((a, x) => a + x.level, 0), lvTop += pl.colony.buildings.reduce((a, x) => a + Math.max(0, x.level - CFG.maxLevel), 0), wonders += pl.colony.wonder && pl.colony.wonder.on ? 1 : 0, lapsed += pl.colony.buildings.some(x => x.lapse) ? 1 : 0; pop += pl.colony.pop; best = Math.max(best, X.derive(pl).habTotal); } return { dev, lvAll, lvTop, wonders, lapsed, mats: ['alloy', 'cores', 'luxury', 'contracts'].map(k => Math.round(p.res[k] || 0)), pay: p.ex && p.ex.life ? p.ex.life.pay : 0, matGot: p.ex && p.ex.life ? p.ex.life.mat || 0 : 0, pop: Math.round(pop), hab: best, colonies: p.colonies.length, found: Object.values(W.planets).filter(q => q.explored).length, tech: p.tech.length, ships: p.ships.length, food: Math.round(p.res.food || 0), metal: Math.round(p.res.metal || 0), money: Math.round(p.res.money || 0), science: Math.round(p.res.science || 0), res: Object.fromEntries(Object.entries(p.res).map(([k, v]) => [k, Math.round(v || 0)])), rates: (() => { const r = {}; for (const id of p.colonies) { const pl = W.planets[id]; if (pl && pl.colony) for (const [k, v] of Object.entries(X.derive(pl).rates || {})) r[k] = (r[k] || 0) + v; } return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * 10) / 10])); })(), bubbles: bubbles[b.key] || 0, ...done }; }));
  let day = 1;
  for (;;) {
    let a = Infinity, who = null; for (const b of B.bots) { const n = B.next(b); if (n < a) { a = n; who = b; } }
    const k = mode === 'fast' ? wake() : last + 1, tk = T0 + k * TICK, t = Math.min(a, tk);
    while (day <= opt.days && t >= T0 + day * 24 * H) { SIM.t = T0 + day * 24 * H; snap(day++); if (W.ark && W.ark.dead && !S.ark.fell.some(x => x.n === W.ark.n)) S.ark.fell.push({ n: W.ark.n, open: W.ark.open, fell: W.ark.fell }); }
    if (t >= end) break;
    if (tk <= a) { if (mode === 'fast') skipTo(k - 1); SIM.t = tk; last = k; S.ticks++; civ.tick(); }
    else { if (mode === 'fast') skipTo(Math.floor((a - T0) / TICK)); SIM.t = a; B.act(who); }
  }
  if (civ._exch && CFG.bizCost && CFG.lightStage >= 17) { const L = Object.values(civ._exch().biz); S.ex.prices = L.map(z => z.price); S.ex.broke = L.filter(z => z.broke).length; if (civ._exch().mk) { S.ex.levels = L.filter(z => z.owner).map(z => z.lvl || 1); S.ex.people = Object.values(W.players).filter(p => p.ex).map(p => { const X = p.ex, l = X.life || { put: 0, got: 0, pay: 0 }; let v = 0; for (const [id, n] of Object.entries(X.held)) v += n * civ._exch().biz[id].price; return { worth: Math.round(v), profit: Math.round(v + l.got + l.pay - l.put), savvy: X.savvy, trips: p.trips || 0 }; }); } }
  const out = { seed, life: B.bots.map(b => ((W.players[b.key] || {}).ex || {}).life || {}), picks: B.bots.map(b => b.pick), techs: B.bots.map(b => (W.players[b.key] || {}).tech), alien: B.bots.map(b => (W.players[b.key] || {}).alien || {}), deep: B.bots.map(b => (W.players[b.key] || {}).deep || {}), paid: B.bots.map(b => W.players[b.key] ? SIM.paidOf(W.players[b.key].res) : {}), kinds: B.bots.map(b => b.kind), names: B.bots.map(b => b.name), daily, S, stats: B.bots.map(b => (W.players[b.key] || {}).stats), project: W.project ? [W.project.i, W.project.stage] : [0, 1], ark: W.ark ? { n: W.ark.n, open: W.ark.open, dead: W.ark.dead, shield: W.ark.shield, left: W.ark.hp - W.ark.dmg, hp: W.ark.hp } : null, monument: W.monument ? W.monument.tier : null };
  if (opt.print) { // everything that matters to the game, to compare modes; left out: lists that only the page shows
    const w = JSON.parse(JSON.stringify(W)); w.invasions = w.invasions.filter(i => i.status === 'coming'); delete w.news;
    if (w.museum && !Object.keys(w.museum.done).length && !Object.keys(w.museum.finds).length) delete w.museum; // an empty museum is made by a view
    for (const p of Object.values(w.players)) { delete p.log; if (p.packs && !Object.values(p.packs).some(Boolean)) delete p.packs; if (p.ex && p.ex.life && !Object.values(p.ex.life).some(Boolean)) delete p.ex.life; for (const r of p.reports || []) { delete r.lostFolk; delete r.kidsSafe; delete r.kidsMoved; } } // empty records that only a view makes; who the citizens are (stage 27) depends on when a view first met them
    for (const p of Object.values(w.planets)) if (p.colony) { delete p.colony.notifiedReady; delete p.colony.wiltWarned; delete p.colony.folk; delete p.colony.folkN; delete p.colony.lost; }
    const sorted = (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v; // which field was saved first says nothing about the game
    out.print = JSON.stringify(w, sorted) + JSON.stringify(bubbles, sorted);
  }
  return out;
}

// ===================== command line, threads, report =====================
function args() {
  const a = process.argv.slice(2), o = { runs: 200, days: 7, seed: 1, threads: Math.max(1, os.availableParallelism ? os.availableParallelism() : os.cpus().length), civ: path.join(__dirname, '..', 'civ.js'), players: 'grinder:1,regular:2,casual:2,away:1' };
  for (let i = 0; i < a.length; i++) { const k = a[i].replace(/^--/, ''); if (k === 'role') { o.role = a[++i]; if (!['farm', 'factory', 'fortress', 'none'].includes(o.role)) throw new Error('--role takes farm, factory, fortress or none'); continue; } if (['story', 'verify', 'restart', 'noorders', 'noelite'].includes(k)) o[k] = true; else if (['runs', 'days', 'seed', 'threads', 'stage', 'from'].includes(k)) { o[k] = Number(a[++i]); if (!(o[k] >= 1)) throw new Error('--' + k + ' needs a number of 1 or more'); } else if (['civ', 'players', 'set', 'world', 'json'].includes(k)) o[k] = a[++i]; else throw new Error('Unknown option ' + a[i]); }
  o.players = o.players.split(',').map(s => { const [k, n] = s.split(':'); if (!KINDS[k]) throw new Error('Unknown kind of player: ' + k + '. Use ' + Object.keys(KINDS).join(', ')); return [k, Number(n || 1)]; });
  if (o.set) { const known = loadGame(o.civ, 'fast').X.CFG; o.set = Object.fromEntries(o.set.split(',').map(s => { const [k, v] = s.split('='); if (typeof known[k] !== 'number' || !isFinite(v)) throw new Error('--set works with plain CFG numbers; not with ' + s); return [k, Number(v)]; })); if ('speed' in o.set) throw new Error('speed is fixed at 1 in the simulation'); }
  if (o.world) o.world = fs.readFileSync(o.world, 'utf8');
  return o;
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-', f1 = x => x.toFixed(1);
function table(rows) { const w = rows[0].map((_, i) => Math.max(...rows.map(r => String(r[i]).length))); for (const r of rows) console.log('  ' + r.map((c, i) => i ? String(c).padStart(w[i]) : String(c).padEnd(w[i])).join('  ')); }
function runAll(opt) {
  const n = Math.min(opt.threads, opt.runs); let next = opt.seed; const out = [];
  if (n === 1) { for (let i = 0; i < opt.runs; i++) out.push(runGalaxy(opt, opt.seed + i)); return Promise.resolve(out); }
  return Promise.all(Array.from({ length: n }, () => new Promise((res, rej) => {
    const w = new Worker(__filename, { workerData: opt }), give = () => { const from = next, to = Math.min(opt.seed + opt.runs, from + 4); next = to; if (from < to) w.postMessage([from, to]); else { w.terminate(); res(); } };
    w.on('message', r => { if (r) out.push(...r); give(); }); w.on('error', rej);
  }))).then(() => out.sort((a, b) => a.seed - b.seed));
}
function report(R, opt, ms) {
  const kinds = [...new Set(R.flatMap(r => r.kinds))], raids = R.flatMap(r => r.S.raids.map(x => ({ ...x, kind: r.kinds[r.names.indexOf(x.name)] })));
  console.log(`\nHybrid Sim: ${R.length} galaxies × ${opt.days} days in ${(ms / 1000).toFixed(2)} s: ${(ms / R.length).toFixed(1)} ms per galaxy on ${Math.min(opt.threads, opt.runs)} thread(s), ${Math.round(R.length * opt.days * 86400000 / ms).toLocaleString('en-US')}× real time.`);
  console.log('\nProgress (averages; dev = all building levels together)');
  const rows = [['player', 'day', 'dev', 'low-high', 'hab', 'people', 'colonies', 'research', 'ships', 'food', 'metal', 'money', 'bubbles']];
  for (const k of kinds) for (const d of [...new Set([1, 3, opt.days])].filter(d => d <= opt.days)) { const x = R.flatMap(r => (r.daily[d - 1] || []).filter((v, i) => v && r.kinds[i] === k)); if (x.length) rows.push([k, d, f1(mean(x.map(v => v.dev))), q(x.map(v => v.dev), 0.1) + '-' + q(x.map(v => v.dev), 0.9), ...['hab', 'pop', 'colonies', 'tech', 'ships', 'food', 'metal', 'money', 'bubbles'].map(f => f === 'colonies' || f === 'tech' || f === 'ships' ? f1(mean(x.map(v => v[f]))) : Math.round(mean(x.map(v => v[f]))))]); }
  table(rows);
  { const last = R.flatMap(r => (r.daily[opt.days - 1] || []).map((v, i) => v && { ...v, kind: r.kinds[i] })).filter(v => v && v.lvAll !== undefined);
    if (last.some(v => v.lvTop || v.wonders)) { // stage 32
      console.log(`\nLate game on day ${opt.days} (per player): building levels, levels above 5, Wonders, colonies on unpaid upkeep, materials in stock (Alloy, Cores, Luxuries, Contracts), materials from stakes`);
      const t = [['player', 'levels', 'above 5', 'Wonders', 'unpaid', 'alloy', 'cores', 'luxury', 'contracts', 'from stakes', 'paid by stakes']];
      for (const k of [...kinds, 'ALL']) { const x = last.filter(v => k === 'ALL' || v.kind === k); if (!x.length) continue; const m = f => f1(mean(x.map(f))); t.push([k, m(v => v.lvAll), m(v => v.lvTop), m(v => v.wonders), m(v => v.lapsed), ...[0, 1, 2, 3].map(i => m(v => v.mats[i])), m(v => v.matGot), Math.round(mean(x.map(v => v.pay)))]); }
      table(t); const n = R.reduce((a, r) => a + r.kinds.length, 0);
      console.log(`  Started per player: ${f1(R.reduce((a, r) => a + r.S.late.lv, 0) / n)} levels above 5, ${f1(R.reduce((a, r) => a + r.S.late.wonder, 0) / n)} Wonders, ${f1(R.reduce((a, r) => a + r.S.late.ship, 0) / n)} ship levels above 5.`);
    }
  }
  console.log('\nRaids');
  const rr = [['', 'per player', 'won', 'half held', 'lost', 'wiped out', 'levels lost*', 'prepared']], line = (name, x, players) => rr.push([name, f1(x.length / players), pct(x.filter(v => v.won).length, x.length), pct(x.filter(v => v.part).length, x.length), pct(x.filter(v => !v.won && !v.part).length, x.length), pct(x.filter(v => v.wiped).length, x.length), f1(mean(x.filter(v => !v.won && !v.part).map(v => v.levels))), pct(x.filter(v => v.prep).length, x.length)]);
  for (const k of kinds) line(k, raids.filter(v => v.kind === k), R.reduce((a, r) => a + r.kinds.filter(z => z === k).length, 0));
  const all = R.reduce((a, r) => a + r.kinds.length, 0); line('ALL', raids, all);
  for (const f of [...new Set(raids.map(v => v.faction))].sort()) line('vs ' + f, raids.filter(v => v.faction === f), all);
  line('online in the warning', raids.filter(v => v.alert), all); line('not online', raids.filter(v => !v.alert), all);
  for (let d = 1; d < opt.days; d++) line('day ' + (d + 1), raids.filter(v => Math.floor((v.t - T0) / (24 * H)) === d), all);
  table(rr); console.log('  * building levels, per lost raid');
  const from = Math.min(opt.from || 15, opt.days);
  if (opt.days > 14) { // week 3 and later: colony roles. --from N picks the first day of this table (default 15)
    const w3 = raids.filter(v => v.t >= T0 + (from - 1) * 24 * H), n = R.reduce((a, r) => a + r.kinds.length, 0), won = x => x.length ? (100 * x.filter(v => v.won).length / x.length).toFixed(1) + '%' : '-';
    console.log(`\nFrom day ${from} on: raids won (per player per week: raids)`);
    const row = (name, x) => [name, f1(x.length / n / (opt.days - from + 1) * 7), won(x), won(x.filter(v => v.alert)), won(x.filter(v => !v.alert)), won(x.filter(v => v.foe)), won(x.filter(v => v.role && !v.foe))];
    const t3 = [['colony', 'raids', 'won', 'there', 'away', 'own aliens', 'other aliens'], row('ALL', w3)];
    for (const k of ['farm', 'factory', 'fortress', null]) if (w3.some(v => v.role === k)) t3.push(row(k || 'all-round', w3.filter(v => v.role === k)));
    table(t3); const d14 = raids.filter(v => v.t >= T0 + 7 * 24 * H && v.t < T0 + 14 * 24 * H), P = R.reduce((a, r) => [a[0] + r.S.packs.hand, a[1] + r.S.packs.order], [0, 0]), d = i => f1(mean(R.flatMap(r => (r.daily[i - 1] || []).filter(Boolean).map(v => v.dev))));
    console.log(`  Days 8 to 14: ${won(d14)}. Packs used per player: ${f1(P[0] / n)} by hand, ${f1(P[1] / n)} by a standing order. Raids drawn by a fortress: ${pct(w3.filter(v => v.drawn).length, w3.length)}. Building levels day 14 / ${opt.days}: ${d(14)} / ${d(opt.days)}. Commander by day ${opt.days}: ${kinds.map(k => k + ' ' + (x => pct(x.filter(v => v.rank >= 3).length, x.length))(R.flatMap(r => (r.daily[opt.days - 1] || []).filter((v, i) => v && r.kinds[i] === k)))).join(', ')}.`);
  }
  if (R.some(r => r.ark)) { // stage 14: the Hive Ark
    const fell = R.flatMap(r => r.S.ark.fell), first = R.map(r => r.S.ark.fell[0]).filter(Boolean), dd = ms => ms / (24 * H), n = R.reduce((a, r) => a + r.kinds.length, 0);
    console.log('\nThe Hive Ark (stage 14)');
    console.log(`  First Ark down in ${pct(first.length, R.length)} of galaxies; it opened on day ${f1(mean(first.map(x => dd(x.open - T0)) ) + 1)} and took ${f1(mean(first.map(x => dd(x.fell - x.open))))} days (fastest ${f1(Math.min(...first.map(x => dd(x.fell - x.open))))}, slowest ${f1(Math.max(...first.map(x => dd(x.fell - x.open))))}). Arks down in all: ${f1(fell.length / R.length)} per galaxy.`);
    const up = R.filter(r => r.ark && !r.ark.dead); if (up.length) console.log(`  Still up at the end: ${up.length} galaxies, on shield ${f1(mean(up.map(r => r.ark.shield + 1)))} with ${pct(mean(up.map(r => r.ark.left)), mean(up.map(r => r.ark.hp)))} of it left.`);
    console.log(`  Per player: ${f1(R.reduce((a, r) => a + r.S.ark.strikes, 0) / n)} strikes, ${f1(R.reduce((a, r) => a + r.S.ark.packs, 0) / n)} packs sent, ${f1(R.reduce((a, r) => a + r.S.ark.res, 0) / n)} paid in food or metal, ${f1(R.reduce((a, r) => a + r.S.ark.gifts, 0) / n)} gifts to the monument (tier ${f1(mean(R.map(r => r.monument || 0)))} at the end).`);
    if (R.some(r => r.S.mkt && r.S.mkt.bought + r.S.mkt.sold)) console.log(`  Galaxy Market per player: ${f1(R.reduce((a, r) => a + r.S.mkt.bought, 0) / n)} lots bought for ${Math.round(R.reduce((a, r) => a + r.S.mkt.spent, 0) / n)} Money, ${f1(R.reduce((a, r) => a + r.S.mkt.sold, 0) / n)} lots of metal sold.`);
    if (R.some(r => r.S.ex && r.S.ex.started + r.S.ex.bought)) { const sum = k => R.reduce((a, r) => a + r.S.ex[k], 0) / n; console.log(`  Galaxy Exchange per player: ${f1(sum('started'))} businesses opened, ${f1(sum('bought'))} share buys for ${Math.round(sum('spent'))} Money, ${f1(sum('sold'))} sales for ${Math.round(sum('got'))}, ${f1(sum('rescued'))} rescues.`); }
    { const P = R.flatMap(r => (r.S.ex && r.S.ex.prices) || []).sort((a, b) => a - b); if (P.length) console.log(`  Exchange prices at the end (${P.length} businesses): low ${P[0]}, median ${P[P.length >> 1]}, high ${P[P.length - 1]}; ${R.reduce((a, r) => a + (r.S.ex.broke || 0), 0)} bust.`); }
    const hr = [['player', 'day', 'Hero', 'week 4 easy', 'hard', 'heroic']];
    for (const k of kinds) for (const d of [25, 28].filter(d => d <= opt.days)) { const x = R.flatMap(r => (r.daily[d - 1] || []).filter((v, i) => v && r.kinds[i] === k)); hr.push([k, d, pct(x.filter(v => v.hero).length, x.length), ...['easy', 'hard', 'heroic'].map(g => pct(x.filter(v => (v.goals4 || []).includes(g)).length, x.length))]); }
    table(hr);
  }
  if (opt.days > 28 && R.some(r => r.daily.some(d => d.some(v => v && v.patrol)))) { // stage 15: patrol weeks after the month
    console.log('\nPatrol weeks (stage 15): goals claimed after week 4 (3 a week are on offer)');
    const pr = [['player', 'day', 'patrol goals', 'per week open']];
    for (const k of kinds) for (const d of [35, 42, 49, 56].filter(d => d <= opt.days)) { const x = R.flatMap(r => (r.daily[d - 1] || []).filter((v, i) => v && r.kinds[i] === k)), m = mean(x.map(v => v.patrol || 0)); pr.push([k, d, f1(m), f1(m / ((d - 28) / 7))]); }
    table(pr);
  }
  if (R.some(r => r.daily.some(d => d.some(v => v && v.goals)))) { // month 1
    console.log('\nMonth 1 (share of players who have it)');
    const mr = [['player', 'day', 'Rookie', 'easy', 'hard', 'heroic', 'tough wins', 'most used orders']];
    for (const k of kinds) for (const d of [3, 7, 14].filter(d => d <= opt.days)) { const x = R.flatMap(r => (r.daily[d - 1] || []).filter((v, i) => v && r.kinds[i] === k)), c = {}; for (const v of x) for (const o of v.orders || []) c[o] = (c[o] || 0) + 1; const all = Object.values(c).reduce((a, z) => a + z, 0);
      mr.push([k, d, pct(x.filter(v => v.rank).length, x.length), ...['easy', 'hard', 'heroic'].map(g => pct(x.filter(v => (v.goals || []).includes(g)).length, x.length)), f1(mean(x.map(v => v.tough || 0))), Object.entries(c).sort((a, z) => z[1] - a[1]).map(([o, n]) => o + ' ' + pct(n, all)).join(' ') || '-']); }
    table(mr);
  }
  const el = R.flatMap(r => r.S.elites.map(x => ({ ...x, kind: r.kinds[r.names.indexOf(x.name)] })));
  if (el.length) { // elite raids
    console.log('\nElite raids (picky = best of all chances, from 60%; solid = oldest chance answered well, from 50%; careless = first ships, no supplies, from 35%)');
    const er = [['', 'per player', 'won', 'picky', 'solid', 'careless', 'guns best', 'patrol best', 'dig best', 'wrong plan costs']], n = k => R.reduce((a, r) => a + r.kinds.filter(z => !k || z === k).length, 0);
    const line = (name, x, players) => { if (!x.length) return; const c = x.filter(v => v.how !== 'careless'), w = y => pct(y.filter(v => v.won).length, y.length), open = c.filter(v => Object.values(v.plans).some(z => z < 97)), top = k => pct(open.filter(v => v.plans[k] === Math.max(...Object.values(v.plans))).length, open.length);
      er.push([name, f1(x.length / players), w(x), ...['picky', 'solid', 'careless'].map(h => w(x.filter(v => v.how === h))), top('guns'), top('patrol'), top('dig'), Math.round(mean(open.map(v => Math.max(...Object.values(v.plans)) - Math.min(...Object.values(v.plans))))) + ' points']); };
    for (const k of kinds) for (const l of [1, 2]) line(k + (l === 2 ? ' level II' : ''), el.filter(v => v.kind === k && v.level === l), n(k));
    for (const k of [...new Set(el.map(v => v.twist))]) line('twist ' + k, el.filter(v => v.twist === k && v.level === 1), n());
    for (const k of [...new Set(el.map(v => v.faction))].sort()) line('vs ' + k, el.filter(v => v.faction === k && v.level === 1), n());
    table(er);
    const m2 = [['player', 'day', 'Captain', 'week 2 easy', 'hard', 'heroic']];
    for (const k of kinds) for (const d of [14, 21, 28].filter(d => d <= opt.days)) { const x = R.flatMap(r => (r.daily[d - 1] || []).filter((v, i) => v && r.kinds[i] === k)); m2.push([k, d, pct(x.filter(v => v.rank >= 2).length, x.length), ...['easy', 'hard', 'heroic'].map(g => pct(x.filter(v => (v.goals2 || []).includes(g)).length, x.length))]); }
    table(m2);
  }
  const s = f => R.reduce((a, r) => a + f(r), 0), wk = opt.days / 7;
  console.log(`\nFood: the stockpile was empty (colonists not eating) on ${pct(s(r => r.S.hungry), s(r => r.S.visits))} of visits. A mine store was full on ${pct(s(r => r.S.full), s(r => r.S.visits))} of visits.`);
  console.log(`Raider nests: ${f1(s(r => r.S.nests.open) / R.length)} per galaxy, ${pct(s(r => r.S.nests.cleared), s(r => r.S.nests.open))} destroyed. Emergency Shields: ${f1(s(r => r.S.shields) / R.length)} per galaxy.`);
  console.log(`Galaxy projects finished: ${f1(mean(R.map(r => r.project[0])))} of 3. Events: ${f1(s(r => Object.values(r.S.events).reduce((a, b) => a + b, 0)) / R.length)} per galaxy.`);
  console.log(`Work: ${Math.round(s(r => r.S.ticks) / R.length)} ticks instead of ${opt.days * 2880}, ${Math.round(s(r => r.S.calls) / R.length)} player actions per galaxy.`);
}
async function main() {
  const opt = args();
  if (opt.verify) {
    const n = Math.min(opt.runs, 20); let same = 0, tf = 0, ts = 0; const o = { ...opt, print: true };
    const slow = []; let t = performance.now(); for (let i = 0; i < n; i++) slow.push(runGalaxy(o, opt.seed + i, 'slow').print); ts = performance.now() - t;
    t = performance.now(); for (let i = 0; i < n; i++) { const p = runGalaxy(o, opt.seed + i).print; if (p === slow[i]) same++; else { let j = 0; while (p[j] === slow[i][j]) j++; console.log(`seed ${opt.seed + i} differs: fast …${p.slice(j - 80, j + 40)}\n   slow …${slow[i].slice(j - 80, j + 40)}`); } } tf = performance.now() - t;
    console.log(`1) Same dice, every tick and view vs the fast way: ${same} of ${n} galaxies end identical to the last decimal. ${(ts / n).toFixed(0)} ms -> ${(tf / n).toFixed(0)} ms (${(ts / tf).toFixed(1)}× faster on one core).`);
    if (n < 10) { if (same !== n) process.exitCode = 1; return; } // the short form: --verify --runs 3
    const stat = (mode, runs, from) => { const a = []; for (let i = 0; i < runs; i++) a.push(runGalaxy(opt, from + i, mode)); return a; }, N = Math.max(60, n), A = stat('orig', N, 5000), Z = stat('fast', N, 5000);
    const cmp = (name, f) => { const x = A.map(f), y = Z.map(f), sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2)) / (a.length - 1)); }, z = (mean(y) - mean(x)) / (Math.hypot(sd(x), sd(y)) || 1); return [name, mean(x).toFixed(2), mean(y).toFixed(2), z.toFixed(1)]; };
    console.log(`2) The game's own raid dice vs the jump, ${N} galaxies each (apart by chance: between about -2.5 and 2.5):`);
    table([['', 'original', 'fast', 'apart'], cmp('raids', r => r.S.raids.length), cmp('raids won', r => r.S.raids.filter(v => v.won).length), cmp('dev, all players', r => r.daily[opt.days - 1].reduce((a, v) => a + (v ? v.dev : 0), 0)), cmp('research', r => r.daily[opt.days - 1].reduce((a, v) => a + (v ? v.tech : 0), 0))]);
    if (same !== n) process.exitCode = 1;
    return;
  }
  if (opt.story) { const s = []; runGalaxy(opt, opt.seed, 'fast', s); for (const [t, x] of s) { const m = (t - T0) / MIN; console.log(`Day ${Math.floor(m / 1440) + 1} ${new Date(t).toTimeString().slice(0, 5)}  ${x}`); } return; }
  const t = performance.now(), R = await runAll(opt); report(R, opt, performance.now() - t);
  if (opt.json) { fs.writeFileSync(opt.json, JSON.stringify(R)); console.log('Saved ' + opt.json); }
  const bad = {}; for (const r of R) for (const [k, v] of Object.entries(r.S.refused)) bad[k] = (bad[k] || 0) + v;
  if (process.env.SIM_DEBUG) console.log('refused actions', bad);
}
if (isMainThread) main().catch(e => { console.error(process.env.SIM_DEBUG ? e : 'Error: ' + e.message); process.exit(1); });
else { parentPort.on('message', ([a, b]) => { const r = []; for (let s = a; s < b; s++) r.push(runGalaxy(workerData, s)); parentPort.postMessage(r); }); parentPort.postMessage(null); }
