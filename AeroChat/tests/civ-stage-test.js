// The stages of the ultralight update (CFG.lightStage in civ.js, ULTRALIGHT-UPDATE.md).
// 1. Stage 1 plays exactly like the rules before the update: the old civ.js (fixtures/civ-before-light.js, Live at 9245e5a) and the new one get the same
//    world, clock, dice and thousands of the same moves, and everything they answer, save, announce and pay must match.
// 2. Each stage switches on its own rules and nothing from a later one.   3. Crops and industry get their grace from the start of their own stage.
process.env.AEROCHAT_LIGHT_STAGE = '1';
const path = require('path'), fs = require('fs');
const H = 3600000, MIN = 60000, results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + x : ''}`);
const dirs = [], dir = n => { const d = path.join(__dirname, 'testdata-civstage-' + n); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); dirs.push(d); return d; };
const realNow = Date.now, realRandom = Math.random;
let clock = realNow(); Date.now = () => clock;
let dice = 1; const roll = () => { dice = (dice * 1664525 + 1013904223) >>> 0; return dice / 4294967296; };
Math.random = roll;
const saved = () => { const s = JSON.parse(JSON.stringify(require('./fixtures/world-pre-light.js'))), d = clock - s.savedAt; (function shift(o) { for (const k in o) { const v = o[k]; if (typeof v === 'number' && v > 1e12) o[k] = v + d; else if (v && typeof v === 'object') shift(v); } })(s.world); return s.world; };

// ---------- 1. stage 1 = the old rules ----------
const load = (file, n) => {
  const d = dir(n), g = { civ: require(file), purse: { nova: 5000, pip: 5000 }, out: [] };
  fs.writeFileSync(path.join(d, 'world.json'), JSON.stringify(saved()));
  g.civ.init({ dataDir: d, notify: (...a) => g.out.push(a), broadcast: (...a) => g.out.push(a), award: (k, b) => { g.purse[k] += b; g.out.push(['award', k, b]); }, spend: (k, b) => (g.purse[k] < b ? false : (g.purse[k] -= b)), petOf: () => ({ stage: 'adult', form: 'radiant', sick: false }) });
  g.civ._setRand(roll);
  return g;
};
const A = load('./fixtures/civ-before-light.js', 'old'), B = load('../civ.js', 'new');
check('this test runs at stage 1', B.civ._cfg.lightStage === 1);
// balance numbers changed on purpose since (they count at every stage): part 1 plays with the old ones, so it still catches any other difference
const OLD = { newPlayerShieldHours: 24, baseColonyDefense: 8, raidPerLevel: 0.05, raidPerLevelSq: 0 }, NEW = Object.fromEntries(Object.keys(OLD).map(k => [k, B.civ._cfg[k]]));
Object.assign(B.civ._cfg, OLD);
// what the new file may add to an answer or a save without changing the game. Anything else that differs is a failure.
const EXTRA = { light: v => !!v.start, people: Array.isArray, wilt: v => v === null, def: v => typeof v === 'object', parts: v => typeof v === 'object', alert: v => v === false, prep: v => v === null, waves: v => v === 1, pet: v => v === 0, industry: v => v === 0, wiltWarned: v => v === 0 };
const diff = (a, b, at = '') => {
  if (a === b || (a !== a && b !== b)) return '';
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return `${at}: ${JSON.stringify(a)} became ${JSON.stringify(b)}`.slice(0, 260);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in a) && (b[k] === undefined || (EXTRA[k] && EXTRA[k](b[k])))) continue;
    const r = diff(a[k], b[k], at + '.' + k); if (r) return r;
  }
  return '';
};
const both = (seed, f) => { const r = [A, B].map(g => { dice = seed; g.out.length = 0; const v = f(g); return { v, out: [...g.out], purse: { ...g.purse } }; }); return diff(r[0], r[1], 'answer') || diff(A.civ._world(), B.civ._world(), 'world'); };
{ // the rule book the page gets
  const book = g => { dice = 7; return g.civ.api('nova', 'Nova', { type: 'civ.state', static: true }).static; }, a = book(A), b = book(B);
  check('the page gets stage 1', b.CFG.light.stage === 1); delete b.CFG.light;
  check('no preparations in the rule book', !Object.keys(b.PREPS).length); delete b.PREPS;
  for (const k of ['enemy', 'market', 'alien', 'pets']) delete b.TUTORIAL[k]; // tutorial chapters added later (2026-12-18); the first eight must stay the same
  check('the rest of the rule book is word for word the old one', JSON.stringify(a) === JSON.stringify(b), diff(a, b, 'book'));
}
const BOOK = A.civ.api('nova', 'Nova', { type: 'civ.state', static: true }).static; dice = 1; B.civ.api('nova', 'Nova', { type: 'civ.state' });
let s2 = 99; const r2 = () => { s2 = (s2 * 1103515245 + 12345) >>> 0; return (s2 >>> 8) / 16777216; }; // chooses the moves; the game's own dice are separate
const pick = a => a[Math.floor(r2() * a.length)];
const move = key => {
  const W = A.civ._world(), p = W.players[key], other = W.players[key === 'nova' ? 'pip' : 'nova'], planet = pick(p.colonies) || p.home, col = (W.planets[planet] || {}).colony;
  const b = col && col.buildings.length ? pick(col.buildings).id : 'b1', ship = p.ships.length ? pick(p.ships).id : 's1', inv = W.invasions.find(i => i.status === 'coming'), any = pick(Object.keys(W.planets));
  const res = pick(Object.keys(BOOK.RES)), t = pick(W.trades || []) || {}, c = pick(W.contracts || []) || {};
  return pick([
    () => ['build', { planet, kind: pick(Object.keys(BOOK.BUILD)) }], () => ['build', { planet, kind: pick(['turret', 'shield', 'mine', 'farm', 'spaceport', 'dome', 'solar', 'lab']) }], () => ['upgrade', { planet, building: b }], () => ['upgrade', { planet, building: b }],
    () => ['collect', { planet }], () => ['collect', { planet }], () => ['plant', { planet, plot: 'all', crop: pick(Object.keys(BOOK.CROPS)) }], () => ['plant', { planet, plot: 'all', crop: 'carrot' }], () => ['harvest', { planet, plot: 'all' }], () => ['harvest', { planet, plot: 'all' }],
    () => ['farmup', { planet, up: pick(Object.keys(BOOK.FARM_UP)) }], () => ['research', { tech: pick(Object.keys(BOOK.TECH)) }], () => ['research', { tech: pick(Object.keys(BOOK.TECH)) }], () => ['mine', { planet, building: b, deposit: Math.floor(r2() * 3) }],
    () => ['rush', { planet, building: b }], () => ['cancel', { planet, building: b }], () => (r2() < .15 ? ['demolish', { planet, building: b }] : ['state', {}]), () => ['shipbuild', { planet, cls: pick(Object.keys(BOOK.SHIPS)) }], () => ['shipbuild', { planet, cls: 'defender' }], () => ['shipupgrade', { ship }],
    () => ['shiprepair', { ship, pay: pick(['', 'money', 'bubbles']) }], () => ['send', { ship, mission: pick(['explore', 'colonize', 'station', 'tour']), planet: any }], () => ['send', { ship, mission: 'station', planet }], () => ['defend', { invasion: inv && inv.id, ships: p.ships.map(x => x.id) }],
    () => ['colony', { planet }], () => ['colony', { planet: other.home }], () => ['map', {}], () => ['hub', {}], () => ['logistics', {}], () => ['daily', {}], () => ['visit', { planet: other.home }], () => ['cheer', { planet: other.home }],
    () => ['tradeoffer', { give: { [res]: 5 }, want: { metal: 5 } }], () => ['tradeaccept', { trade: t.id }], () => ['contractoffer', { pay: { metal: 20 }, res, share: 20, hours: 4, to: key === 'nova' ? 'pip' : 'nova' }], () => ['contractaccept', { contract: c.id }], () => ['eventgive', { give: { [res]: 10 } }],
    () => ['eventattack', { ships: p.ships.map(x => x.id) }], () => ['shopbuy', { item: pick(Object.keys(BOOK.COSMETICS)) }],
    () => ['prep', { planet, prep: 'divert' }], () => ['bubbleshield', { planet }], () => ['petpost', { planet }], () => ['pledge', { bubbles: 5 }], () => ['research', { tech: pick(['survey', 'perennial', 'cleanmine', 'orbital', 'swarm', 'emp']) }],
  ])();
};
const seen = { moves: 0, done: 0, raids: 0, won: 0, lost: 0, away: 0, harvests: 0, full: 0 }; let bad = '';
for (let step = 0; step < 9000 && !bad; step++) {
  const phase = Math.floor(step / 300) % 6; // now and then both players stay away for a while
  if (step % 300 === 0) bad = both(step, g => { for (const p of Object.values(g.civ._world().players)) for (const r of Object.keys(BOOK.RES)) p.res[r] = 4000; });
  if (phase === 5) { clock += 20 * MIN; bad = bad || both(step, g => g.civ.tick()); if (bad) bad = `step ${step} tick: ${bad}`; continue; }
  clock += Math.floor(r2() * 14 * MIN);
  if (step % 60 === 0) { const f = pick(Object.keys(BOOK.FACTIONS)), id = A.civ._world().players[pick(['nova', 'pip'])].home; if (!A.civ._world().invasions.some(i => i.planet === id && i.status === 'coming')) bad = both(step, g => { g.civ._spawn(id, f); }); }
  const key = pick(['nova', 'pip']), [type, data] = move(key);
  bad = bad || both(step * 31 + 5, g => { const r = g.civ.api(key, key === 'nova' ? 'Nova' : 'Pip', { type: 'civ.' + type, ...data }); if (g === A) { seen.moves++; if (!r.error) { seen.done++; if (type === 'harvest') seen.harvests++; if (r.colony && r.colony.buf && Object.entries(r.colony.buf).some(([k, v]) => v >= r.colony.derived.caps[k])) seen.full++; } } return JSON.parse(JSON.stringify(r)); });
  if (step % 2) bad = bad || both(step * 17 + 3, g => g.civ.tick());
  if (bad) bad = `step ${step} ${key} ${type} ${JSON.stringify(data)}: ${bad}`;
}
for (const e of A.civ._world().players.nova.log.concat(A.civ._world().players.pip.log)) if (/inbound/.test(e.text)) seen.raids++;
for (const p of Object.values(A.civ._world().players)) for (const r of p.reports) { if (r.won) seen.won++; else seen.lost++; if (r.mercy) seen.away++; }
console.log('     side by side: ' + JSON.stringify(seen));
check('stage 1 plays exactly like the live rules, move for move', !bad, bad);
check('…and the moves covered wins, losses, raids while away, harvests and full stores', seen.done > 2000 && seen.won && seen.lost && seen.away && seen.harvests > 20 && seen.full > 20, JSON.stringify(seen));

// ---------- 2. one stage at a time ----------
Object.assign(B.civ._cfg, NEW);
const civ = B.civ, CFG = civ._cfg, F = civ._factions, D3 = dir('steps');
const go = (stage, world = saved()) => { CFG.lightStage = stage; fs.writeFileSync(path.join(D3, 'world.json'), JSON.stringify(world)); B.purse.nova = 5000; civ.init({ dataDir: D3 }); civ._setRand(() => 0.5); const W = civ._world(), pn = W.players.nova; return { W, pn, home: W.planets[pn.home], N: (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }) }; };
const reset = (g, kinds, o = {}) => { g.home.colony.buildings = kinds.map(([k, l], i) => ({ id: 'b' + (i + 1), kind: k, level: l, done: null, started: clock, dep: k === 'mine' ? 0 : null })); Object.assign(g.home.colony, { t: clock, pop: 40, buf: {}, farmUp: [], plots: [], ...o }); g.W.invasions = []; g.pn.ships = []; g.pn.tech = []; g.pn.seen = clock; };
const BASE = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2]];
const RULES = { // rule: [its stage, is it on?]
  'Garrison Alert': [2, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'), a = civ._defense(i).total; g.N('state'); return civ._defense(i).total > a; }],
  'preparations': [2, g => { reset(g, BASE); civ._spawn(g.home.id, 'blob'); return !g.N('prep', { planet: g.home.id, prep: 'divert' }).error; }],
  'raids on owners who are away for days': [2, g => { reset(g, BASE); g.pn.seen = clock - 96 * H; g.home.colony.lastInv = clock - 60 * H; g.home.colony.founded = clock - 400 * H; g.pn.made = clock - 900 * H; g.W.nextEventAt = clock + 99 * H; civ._setRand(() => 0); civ.tick(); civ._setRand(() => 0.5); return g.W.invasions.some(i => i.planet === g.home.id); }],
  'faction strengths and counters': [3, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'robot'); return civ._defense(i).base !== civ._derive(g.home).defense; }],
  'faction hints': [3, g => !!g.N('state', { static: true }).static.FACTIONS.blob.counterHint],
  'two waves': [3, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'crystal'); i.hitAt = clock - 1; g.N('state'); return g.pn.reports[0].waves === 2; }],
  'overflow': [4, g => { reset(g, [['dome', 5], ['solar', 5], ['mine', 5]]); g.home.deposits[0] = { res: 'metal', rich: 2 }; if (g.W.light.start[4]) g.W.light.start[4] = clock - 99 * H; g.home.colony.buf = { metal: civ._derive(g.home).caps.metal }; g.pn.res.metal = 0; g.home.colony.t = clock - 5 * H; civ._settle(g.home); return g.pn.res.metal > 0; }],
  'wilting': [4, g => { reset(g, [['dome', 1], ['farm', 2], ['solar', 2]], { plots: [{ crop: 'corn', planted: clock - 90 * H, ready: clock - 80 * H }] }); return g.N('colony', { planet: g.home.id }).colony.plots[0].wilt !== null; }],
  'research pairs': [5, g => { reset(g, BASE); g.pn.tech = ['deepspace']; g.pn.research = null; Object.assign(g.pn.res, { science: 9999, titanium: 999, quantum: 99, alientech: 99, money: 9999 }); return !g.N('research', { tech: 'survey' }).error; }],
  'the pairs in the rule book': [5, g => Object.values(g.N('state', { static: true }).static.TECH).some(t => t.alt || t.excludes)],
  'industry cost': [5, g => { reset(g, [['dome', 1], ['mine', 5]]); if (g.W.light.start[5]) g.W.light.start[5] = clock - 99 * H; return civ._derive(g.home).hab.industry < 0; }],
  'Emergency Shield': [6, g => { reset(g, BASE); civ._spawn(g.home.id, 'blob'); return !g.N('bubbleshield', { planet: g.home.id }).error; }],
  'the pet’s colony': [6, g => { reset(g, BASE); clock += 5 * MIN; return civ._derive(g.home).hab.pet > 0 && g.N('colony', { planet: g.home.id }).colony.pet === true; }],
  'doubled raid Bubbles': [6, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'); i.strength = 10; i.hitAt = clock - 1; g.N('state'); return g.pn.reports[0].won && g.pn.reports[0].bubbles === 24; }],
  'ship repair with Bubbles': [6, g => { reset(g, BASE); g.pn.ships = [{ id: 's1', cls: 'defender', name: 'D', lvl: 1, hp: 10, hpT: clock, at: g.home.id, owner: 'nova', mission: null, paint: 'aqua' }]; return typeof g.N('shiprepair', { ship: 's1', pay: 'bubbles' }).bubbles === 'number'; }],
  'galaxy projects': [7, g => !!g.N('hub').hub.project && !g.N('pledge', { bubbles: 5 }).error],
  'raid odds and the plan': [8, g => { reset(g, BASE); civ._spawn(g.home.id, 'blob'); const i = g.N('colony', { planet: g.home.id }).colony.invasion; return !!i.odds && !!i.plan; }],
  'raid supplies': [8, g => { reset(g, BASE); civ._spawn(g.home.id, 'blob'); Object.assign(g.pn.res, { metal: 9999, energy: 9999 }); return !g.N('supply', { planet: g.home.id, supply: 'ammo' }).error; }],
  'supplies in the rule book': [8, g => !!g.N('state', { static: true }).static.SUPPLIES],
  'bonuses that add up': [8, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'), a = civ._defense(i).base; g.N('state'); g.N('prep', { planet: g.home.id, prep: 'divert' }); const k = civ._defense(i).base / a; return k > 1.7 && k < 1.87; }],
  'meals': [8, g => { reset(g, BASE); if (g.W.light.start[8]) g.W.light.start[8] = clock - 99 * H; g.pn.res.food = 500; g.home.colony.t = clock - 5 * H; civ._settle(g.home); return g.pn.res.food < 500; }],
  'raider nests': [8, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'); i.hitAt = clock - 1; g.N('state'); return !!g.W.nest && !!g.N('state').me.nest; }],
  'signals and expeditions': [26, g => { reset(g, BASE); g.W.signals = []; g.W.expeditions = []; const m = g.N('state').me; g.pn.ships = [{ id: 's1', cls: 'explorer', name: 'E', lvl: 1, hp: 10, hpT: clock, at: g.home.id, owner: 'nova', mission: null, paint: 'aqua' }]; return !!m.signals && m.signals.length === 3 && !g.N('expsend', { signal: m.signals[0].id, ships: ['s1'] }).error; }],
  'expeditions in the rule book': [26, g => { const S = g.N('state', { static: true }).static; return !!S.SIGNALS && !!S.EXP && /expeditions/.test(S.TECH.scanners.desc); }],
  'the welcome-back card': [26, g => { reset(g, BASE); g.pn.seen = clock - 5 * H; return !!g.N('state').me.recap && !g.N('recapok').error; }],
  'supply orders': [26, g => { reset(g, BASE); const q = g.N('hub').hub.orders; return !!q && q.mine.length === 2 && !g.N('orderfill', { order: q.mine[0].id }).error; }],
  'the museum': [26, g => { const h = g.N('hub').hub, S = g.N('state', { static: true }).static; return !!h.museum && !!S.SETS && !!S.COSMETICS['flag:museum'] && !!S.THEMES.museum; }],
  'museum perks': [26, g => { const a = civ._derive(g.home).defense; g.W.museum = { finds: {}, done: { camp: 1 } }; const b = civ._derive(g.home).defense; g.W.museum = { finds: {}, done: {} }; return b > a; }],
  'feasts': [26, g => { reset(g, BASE); g.pn.res.food = 5000; return !g.N('feast', { planet: g.home.id }).error; }],
  'starving': [26, g => { reset(g, BASE); g.home.colony.hungry = 30; g.home.colony.pop = 20; g.pn.res.food = 0; g.pn.seen = clock; g.home.colony.t = clock - 3 * H; if (g.W.light.start[10]) g.W.light.start[10] = clock - 99 * H; civ._settle(g.home); const v = g.home.colony.pop < 19; delete g.home.colony.hungry; return v; }],
  'every crop has a job on its card': [26, g => { const S = g.N('state', { static: true }).static; return Object.values(S.CROPS).every(c => c.job); }],
  'project perks': [7, g => { g.W.perks = { colonies: 1 }; const a = g.N('state').me.maxColonies; g.W.perks = {}; return a > g.N('state').me.maxColonies; }],
  'softer raids on small players': [11, g => { reset(g, [['dome', 1], ['solar', 1]]); const i = civ._spawn(g.home.id, 'blob'); return i.ease < 1; }],
  'stronger raids on big players': [11, g => { reset(g, Array.from({ length: 40 }, () => ['dome', 5])); const i = civ._spawn(g.home.id, 'blob'); return i.ease > 1; }],
  'ranks': [11, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'); g.N('prep', { planet: g.home.id, prep: 'divert' }); i.strength = 10; i.hitAt = clock - 1; g.N('state'); return g.N('state').me.rank === 'rookie'; }],
  'weekly goals': [11, g => !!g.N('hub').hub.season && !/Unknown request/.test(g.N('goal', { goal: 'm1:1:easy' }).error)],
  'standing orders': [11, g => { reset(g, BASE, { order: 'domes' }); g.pn.ranks = { rookie: clock }; const i = civ._spawn(g.home.id, 'blob'); delete g.home.colony.order; return i.order === 'domes' && !g.N('order', { planet: g.home.id, order: 'guns' }).error; }],
  'the chance to hold in the report': [11, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'); i.hitAt = clock - 1; g.N('state'); return g.pn.reports[0].open >= 0 && !!g.pn.reports[0].could; }],
  'the report of what you missed': [11, g => { reset(g, BASE); delete g.pn.away; const i = civ._spawn(g.home.id, 'blob'); i.hitAt = clock - 1; g.pn.seen = clock - 5 * H; return !!g.N('state').me.away; }],
  'rank and goal items in the rule book': [11, g => { const b = g.N('state', { static: true }).static; return !!(b.COSMETICS['flag:rookie'] && b.THEMES.dawn && b.ORDERS && b.RANKS); }],
  'elite raids': [12, g => { const at = g.pn.season; if (at) at.t = clock - 8 * 24 * H; else g.pn.season = { t: clock - 8 * 24 * H, w: {}, got: {} }; delete g.pn.elite; return !!g.N('state').me.elite; }],
  'Captain and week 2 goals': [12, g => { const s = g.N('hub').hub.season; return !!s && s.ranks[1].open && s.weeks[1].goals.length === 3; }],
  'harvest and collect everywhere': [12, g => { reset(g, BASE); return !g.N('gather').error; }],
  'colony roles': [13, g => { reset(g, BASE); g.N('hub'); if (g.pn.season) g.pn.season.t = clock - 15 * 24 * H; delete g.home.colony.role; const r = g.N('role', { planet: g.home.id, role: 'farm' }); delete g.home.colony.role; return !r.error; }],
  'a role at work': [13, g => { reset(g, BASE); const a = civ._derive(g.home).rates.energy; g.home.colony.role = { id: 'fortress', t: clock, from: clock, on: true, pack: clock }; const b = civ._derive(g.home).rates.energy; delete g.home.colony.role; return b < a; }],
  'packs, Commander and the new sky': [13, g => { const b = g.N('state', { static: true }).static, s = g.N('hub').hub.season; return !!(b.ROLES || b.PACKS || b.COSMETICS['sky:forge'] || b.THEMES.forge || (s && s.ranks[2].open)); }],
  'the Galaxy Exchange': [17, g => { const b = g.N('state', { static: true }).static; return !!(b.EXCH || (g.N('hub').hub || {}).exchange || !/Unknown request/.test(g.N('extalk').error || '')); }],
  'the Galaxy Market': [16, g => { const b = g.N('state', { static: true }).static; return !!(b.MARKET || 'market' in g.N('state').me || !/Unknown request/.test(g.N('market', { res: 'metal' }).error || '')); }],
  'the research tree lasts a month': [25, g => { const b = g.N('state', { static: true }).static; return [2400, 3000].includes(b.TIER_COST[5].mins) && b.TIER_COST[3].mins === 40; }],
  'Science-heavy research, and labs that speed it up': [26, g => { reset(g, [...BASE, ['lab', 5], ['lab', 5]]); g.pn.tech = ['deepspace']; g.pn.research = null; Object.assign(g.pn.res, { science: 9999, titanium: 999, quantum: 99, alientech: 99, money: 9999 });
    const before = g.pn.res.science, r = g.N('research', { tech: 'survey' }), R = g.pn.research; return !r.error && Math.round(before - g.pn.res.science) === 8000 && Math.abs((R.done - R.started) - 3000 * 60000 / 1.15) < 1000 && g.N('state').me.labFast === 0.15; }],
  'the long climb: slow top building levels': [26, g => { reset(g, BASE); const t = g.N('colony', { planet: g.home.id }).colony.buildMs.dome; return t[4] / t[3] > 2; }],
  'citizens: people with homes, families and ages': [27, g => { reset(g, BASE); const f = g.N('colony', { planet: g.home.id }).colony.folk; return !!f && f.homes.length > 0; }],
  'citizens: raid reports name who was lost, kids are safe': [27, g => { reset(g, BASE); const i = civ._spawn(g.home.id, 'blob'); i.strength = 999; i.hitAt = clock - 1; g.N('state'); const r = g.pn.reports[0]; return !!r && 'lostFolk' in r && 'kidsSafe' in r; }],
  'citizens: hunger takes a grown-up, never the kids or the last grown-up': [27, g => { reset(g, BASE, { pop: 5 }); g.N('colony', { planet: g.home.id }); g.home.colony.hungry = 50; g.pn.res.food = 0; g.pn.seen = clock; g.home.colony.t = clock - 3 * H; if (g.W.light.start[10]) g.W.light.start[10] = clock - 99 * H;
    (g.home.colony.folk || []).forEach((p, k) => Object.assign(p, k < 2 ? { age0: 30, t0: clock, born: null } : { age0: 0, t0: clock, born: clock, parents: [] })); civ._settle(g.home);
    const v = g.home.colony.pop >= 4 && (g.home.colony.lost || []).some(x => x.cause === 'hunger'); delete g.home.colony.hungry; return v; }],
  'moving: a shuttle between your own colonies, for Money and Food': [28, g => { reset(g, BASE); return !!g.N('colony', { planet: g.home.id }).colony.move && !/Unknown request/.test(g.N('move', { planet: g.home.id, to: 'nowhere', n: 1 }).error || ''); }],
  '12 hours without Food before starving': [30, g => { reset(g, BASE); g.home.colony.hungry = 5; g.home.colony.pop = 20; g.pn.res.food = 0; g.pn.seen = clock; g.home.colony.t = clock - 3 * H; if (g.W.light.start[10]) g.W.light.start[10] = clock - 99 * H; civ._settle(g.home); const h = (g.N('colony', { planet: g.home.id }).colony || {}).hunger, v = g.home.colony.pop >= 20 && !!h && h.grace === 12; delete g.home.colony.hungry; return v; }],
  'every share earns a part, and one business per colony': [31, g => { const K = g.N('state', { static: true }).static.EXCH; return !!(K && K.stake && K.one); }],
  'buying any amount at the Market': [29, g => { reset(g, BASE); const it = (g.N('state').me.market || { items: [] }).items.find(x => x.res === 'metal'); return !!it && 'buyMax' in it; }],
  'patrol weeks after the month': [15, g => { const s = g.N('hub').hub.season; return !!s && s.weeks.some(w => w.patrol); }],
  'the Hive Ark, the monument and Hero': [14, g => { const b = g.N('state', { static: true }).static, s = g.N('hub').hub.season; return !!(b.ARK || b.COSMETICS['flag:ark'] || b.THEMES.starfall || 'ark' in g.N('state').me || (s && s.ranks[3].open) || !/Unknown request/.test(g.N('monument').error || '')); }],
  'the twists and the new paint in the rule book': [12, g => { const b = g.N('state', { static: true }).static; return !!(b.TWISTS || b.PAINTS.crimson || b.COSMETICS['flag:storm'] || b.THEMES.ion); }],
};
for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 24, 25, 26, 27, 28, 29, 30, 31]) {
  const g = go(s), wrong = Object.entries(RULES).filter(([, [from, f]]) => !!f(g) !== s >= from).map(([n]) => n);
  check(`stage ${s}: ${Object.values(RULES).filter(([from]) => s >= from).length} of ${Object.keys(RULES).length} rules on, the later ones off`, !wrong.length, wrong.join(', '));
}
{ const g = go(3), h = g.N('state', { static: true }).static.FACTIONS.robot.counterHint; check('the Null Legion hint leaves out the EMP Grid until stage 5', !/EMP/.test(h) && /Turrets count/.test(h) && /EMP/.test(go(5).N('state', { static: true }).static.FACTIONS.robot.counterHint), h); }

{ // 9 and 10 switch on with stage 26 (lateStages): stage 11 must not switch them on
  const g = go(11), st = g.W.light.start, L = g.N('state', { static: true }).static.CFG.light;
  check('stage 11 leaves 9 and 10 off: no clock for them, and the page knows', st[8] && st[11] && !st[9] && !st[10] && !st[12] && L.stage === 11 && L.off.join() === '9,10', JSON.stringify([st, L]));
  const before = Object.entries(RULES).filter(([, [, f]]) => f(go(8))).map(([n]) => n).join();
  for (const s of [9, 10]) { const h = go(s), list = Object.entries(RULES).filter(([, [, f]]) => f(go(s))).map(([n]) => n).join(); check(`lightStage ${s} plays like stage 8`, list === before && !h.W.light.start[9] && !h.W.light.start[10]); }
}

// ---------- 3. every stage has its own start ----------
{
  let g = go(1); const t1 = clock, keep = () => { civ.flush(true); return JSON.parse(fs.readFileSync(path.join(D3, 'world.json'), 'utf8')); };
  check('stage 1 starts only its own clock', g.W.light.start[1] === t1 && !g.W.light.start[4] && !g.W.light.start[5]);
  reset(g, [['dome', 1], ['farm', 2], ['mine', 5], ['solar', 2]], { plots: [{ crop: 'corn', planted: clock - 2 * H, ready: clock - H }] }); g.home.colony.founded = clock - 500 * H;
  let w = keep(); clock += 30 * 24 * H; g = go(4, w); // a month later, farming goes live
  const plot = g.N('colony', { planet: g.home.id }).colony.plots[0];
  check('crops: the grace starts with stage 4, not with stage 1', g.W.light.start[1] === t1 && g.W.light.start[4] === clock && plot.wilt === clock + 4 * H, JSON.stringify([g.W.light, plot]));
  g.pn.seen = clock; g.home.deposits[0] = { res: 'metal', rich: 2 }; g.home.colony.buf = { metal: civ._derive(g.home).caps.metal }; g.home.colony.t = clock - 10 * H; g.pn.res.metal = 0; civ._settle(g.home);
  check('overflow counts from stage 4 on, not for the hours before it', g.pn.res.metal === 0, g.pn.res.metal);
  w = keep(); const t4 = clock; clock += 20 * 24 * H; g = go(5, w);
  check('industry: an old colony gets its 72 hours from the start of stage 5', g.W.light.start[4] === t4 && g.W.light.start[5] === clock && civ._derive(g.home).hab.industry === 0);
  clock += 71 * H; const free = civ._derive(g.home).hab.industry; clock += 2 * H;
  check('…and pays after them', free === 0 && civ._derive(g.home).hab.industry === -5, civ._derive(g.home).hab.industry);
  w = keep(); g = go(5, w); check('a restart does not start the clocks again', g.W.light.start[5] < clock - 72 * H);
  w = keep(); g = go(4, w); check('going back a stage switches its rule off and forgets its clock', civ._derive(g.home).hab.industry === 0 && !g.W.light.start[5]);
}

for (const g of [A.civ, civ]) g.flush(true); // a save still waiting would write the folder again
for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
Date.now = realNow; Math.random = realRandom;
console.log(results.join('\n'));
const nBad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - nBad}/${results.length} passed`);
process.exit(nBad ? 1 : 0);
