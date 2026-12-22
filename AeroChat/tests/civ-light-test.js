// The ultralight update (ULTRALIGHT-UPDATE.md): raids, preparations, overflow, wilting, capstone pairs, industry, pet posting,
// Bubble sinks, galaxy projects, old saves. Rules only: no server, throwaway data.
// Runs at stage 7 (everything on), whatever CFG.lightStage says. The stages themselves: civ-stage-test.js.
process.env.AEROCHAT_LIGHT_STAGE = '7';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civlight');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const FIX = path.join(__dirname, 'fixtures', 'world-pre-light.js'); // a world saved by the live civ.js at 6dfbc0d
const saved = JSON.parse(JSON.stringify(require(FIX)));
const H = 3600000, MIN = 60000;
{ // move the old save to now
  const d = Date.now() - saved.savedAt, shift = o => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && v > 1e12) o[k] = v + d; else if (v && typeof v === 'object') shift(v); } };
  shift(saved.world);
}
fs.writeFileSync(path.join(DATA, 'world.json'), JSON.stringify(saved.world));
const civ = require('../civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + x : ''}`);
const purse = { nova: 1000, pip: 1000 }; let pet = null;
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: (k, n) => (purse[k] < n ? false : (purse[k] -= n)), petOf: k => (k === 'nova' ? pet : null) });
const W = civ._world(), CFG = civ._cfg, F = civ._factions;
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), Q = (t, d = {}) => civ.api('pip', 'Pip', { type: 'civ.' + t, ...d });
const pn = W.players.nova, pp = W.players.pip, home = W.planets[pn.home];

// ----- old save -----
check('old save loads, gets its start mark', W.light && [1, 2, 3, 4, 5, 6, 7].every(i => Math.abs(W.light.start[i] - Date.now()) < 5000));
check('old save keeps colonies, tech, ships, resources', pn.colonies.length === saved.world.players.nova.colonies.length && pn.tech.length === saved.world.players.nova.tech.length && pn.ships.length === saved.world.players.nova.ships.length);
check('old colonies pay no industry cost at first', civ._derive(home).hab.industry === 0);
const ripe = home.colony.plots.find(p => p.crop && p.ready < Date.now());
let r = N('colony', { planet: home.id });
check('a crop that was ripe for days still gets a full window', ripe && r.colony.plots.some(p => p.crop && p.ready < Date.now() && p.wilt > Date.now() + 1.9 * H));
check('names for the colonists', r.colony.people.length > 0 && /^\w+ \w+/.test(r.colony.people[0]));

// a clean test colony
const reset = (pl, kinds, o = {}) => { const t = Date.now(); pl.colony.buildings = kinds.map(([k, l, dep], i) => ({ id: 'b' + (i + 1), kind: k, level: l, done: null, started: t, dep: k === 'mine' ? dep || 0 : null })); Object.assign(pl.colony, { t, pop: 40, buf: {}, farmUp: [], plots: [], nextB: 50, shieldUsed: null, ...o }); W.invasions = []; };
civ._setRand(() => 0.5);

// ----- presence -----
reset(home, [['dome', 5], ['solar', 5], ['turret', 2]]); pn.ships = [];
let inv = civ._spawn(home.id, 'gremlin'); inv.alert = false;
const off = civ._defense(inv).total; N('state');
check('Garrison Alert: +30% when the owner shows up', inv.alert && Math.abs(civ._defense(inv).total - off * 1.3) <= 1, `${off} ${civ._defense(inv).total}`);
const before = civ._defense(inv).total; N('state'); check('alert counts once', civ._defense(inv).total === before);
check('a second player does not trigger it', (() => { const i = civ._spawn(pp.home, 'blob'); N('state'); return !i.alert; })());
reset(home, [['dome', 5], ['lab', 5], ['solar', 5]]);
inv = civ._spawn(home.id, 'robot'); inv.strength = 5000; inv.alert = false; inv.hitAt = Date.now() - 1000; pn.seen = Date.now() - 20 * H;
r = N('state');
check('raid that landed while away: no buildings hit, even when the owner resolves it by signing on', pn.reports[0].mercy && !pn.reports[0].damaged.length && devOf() === 15);
function devOf() { return home.colony.buildings.reduce((a, b) => a + b.level, 0); }
{ // raids find away players too, but rarely
  const go = (awayH, lastH) => { reset(home, [['dome', 5], ['solar', 5]]); pn.seen = Date.now() - awayH * H; home.colony.lastInv = Date.now() - lastH * H; home.colony.founded = Date.now() - 99 * H; civ._setRand(() => 0); W.nextEventAt = Date.now() + 9 * H; civ.tick(); civ._setRand(() => 0.5); const hit = W.invasions.some(i => i.planet === home.id); W.invasions = []; pn.seen = Date.now(); return hit; };
  check('here: raided after the 6 h peace', go(0, 7) && !go(0, 5));
  check('away 4 days: raided, at most every 48 h', go(96, 49) && !go(96, 47));
  check('away over two weeks: left alone', !go(15 * 24, 500));
}

// ----- preparations -----
const raid = (kinds, o) => { reset(home, kinds, o); const i = civ._spawn(home.id, 'gremlin'); N('state'); return i; };
const base = [['dome', 5], ['solar', 5], ['mine', 2], ['lab', 1], ['turret', 2]];
home.deposits[0] = { res: 'metal', rich: 2 };
inv = raid(base); let d0 = civ._defense(inv).total;
r = N('prep', { planet: home.id, prep: 'divert' });
check('divert: +50% defense, mines and labs stop', !r.error && Math.abs(civ._defense(inv).total - d0 * 1.5) <= 2 && !r.colony.derived.rates.metal && !r.colony.derived.rates.science && r.colony.derived.rates.energy > 0);
check('one preparation per raid', !!N('prep', { planet: home.id, prep: 'shelter' }).error);
check('bad preparation refused', !!N('prep', { planet: home.id, prep: '__proto__' }).error && !!Q('prep', { planet: home.id, prep: 'divert' }).error);
inv = raid(base, { buf: { metal: 100 } }); pn.res.metal = 1000; pn.res.energy = 1000;
r = N('prep', { planet: home.id, prep: 'evacuate' });
check('seal the stores: buffer banked, production stops', pn.res.metal === 1100 && !Object.keys(r.colony.derived.rates).length);
inv.strength = 9000; home.colony.t = Date.now() - 2 * H; inv.hitAt = Date.now() - 1; N('state');
check('seal the stores: nothing stolen, nothing made during the raid', !pn.reports[0].won && !Object.keys(pn.reports[0].lost).length && pn.res.metal === 1100 && !(home.colony.buf.metal > 1), JSON.stringify([pn.reports[0].lost, pn.res.metal, home.colony.buf]));
check('production is back afterwards', civ._derive(home).rates.metal > 0);
inv = raid(base, { plots: [{ crop: 'corn', planted: Date.now() - MIN, ready: Date.now() + 10 * MIN }] });
const rd = home.colony.plots[0].ready; N('prep', { planet: home.id, prep: 'shelter' }); inv.strength = 9000; inv.hitAt = Date.now() - 1; N('state');
check('shelter: nobody dies, crops fall 30 minutes behind', pn.reports[0].killed === 0 && home.colony.plots.every(p => !p.crop || p.ready === rd + 30 * MIN));
check('no raid, no preparation', !!N('prep', { planet: home.id, prep: 'divert' }).error);

// ----- factions (written over the catalog, so new factions are covered too) -----
const BUILDS = { turrets: [['dome', 3], ['turret', 4]], shields: [['dome', 3], ['shield', 3]], mixed: [['dome', 3], ['turret', 3], ['shield', 2], ['climate', 2]], industry: [['dome', 3], ['mine', 4], ['mine', 4], ['turret', 3]], bare: [['dome', 5], ['mine', 3]] };
for (const [fk, f] of Object.entries(F)) {
  check(`${fk}: has a hint`, !!f.counterHint);
  for (const [bn, b] of Object.entries(BUILDS)) {
    reset(home, b); pn.tech = ['planetshield']; pn.ships = [];
    const i = civ._spawn(home.id, fk), raw = civ._derive(home).defense, D = civ._defense(i).base, A = civ._attack(i) / i.strength;
    check(`${fk} vs ${bn}: defense never under 60%, attack never over 1.35×`, D >= Math.floor(raw * 0.6) - 1 && A >= 1 && A <= 1.35, `${raw} ${D} ${A}`);
  }
}
{ // the counter helps: for each faction the hinted build beats the same levels spent elsewhere
  const D = (fk, b) => { reset(home, b); pn.tech = []; return civ._defense(civ._spawn(home.id, fk)).base; };
  check('Null Legion: turrets beat shields', D('robot', [['dome', 1], ['turret', 3]]) > D('robot', [['dome', 1], ['shield', 3]]));
  check('Gloom Swarm: shields beat turrets', D('blob', [['dome', 1], ['shield', 3]]) > D('blob', [['dome', 1], ['turret', 3]]));
  check('Blight: a Climate Stabilizer adds defense', D('mushroom', [['dome', 1], ['climate', 2]]) > D('mushroom', [['dome', 1]]));
}
{ reset(home, [['dome', 5], ['solar', 5], ['lab', 5], ['turret', 5]]); const ty = home.type; home.type = 'frozen'; const seen = new Set(); let k = 0; civ._setRand(() => (k = (k + 0.137) % 1)); for (let i = 0; i < 60; i++) { W.invasions = []; seen.add(civ._spawn(home.id).faction); } civ._setRand(() => 0.5); home.type = ty; check('Blight Spores never come to a frozen world', !seen.has('mushroom') && seen.size >= 3, [...seen].join()); }
{ // both waves must hold
  reset(home, [['dome', 5], ['turret', 2]]); const i = civ._spawn(home.id, 'crystal'); N('state'); i.strength = civ._defense(i).total; // an even fight
  const seq = [0.9, 0.1, 0.1, 0.9]; let k = 0; civ._setRand(() => (k < 4 ? seq[k++] : 0.5)); i.hitAt = Date.now() - 1; N('state'); civ._setRand(() => 0.5);
  check('Shard Hive: losing one wave loses the raid', pn.reports[0].waves === 2 && !pn.reports[0].won);
}

// ----- overflow -----
for (const i in W.light.start) W.light.start[i] = Date.now() - 999 * H; // every stage has been live for weeks
reset(home, [['dome', 5], ['solar', 5], ['mine', 5]], { pop: 30 }); pn.tech = []; pn.seen = Date.now();
{
  const d = civ._derive(home), cap = d.caps.metal; home.colony.buf = { metal: cap }; pn.res.metal = 0; home.colony.t = Date.now() - H;
  civ._settle(home);
  check('full buffer: 60% of the extra reaches the stockpile', Math.abs(pn.res.metal - d.rates.metal * 0.6) < 1 && home.colony.buf.metal === cap, `${pn.res.metal} vs ${d.rates.metal * 0.6}`);
  home.colony.buf = { metal: cap }; pn.res.metal = 0; pn.seen = Date.now() - 72 * H; home.colony.t = pn.seen; N('state');
  check('only for 24 h after you were last here (also when you sign back on)', Math.abs(pn.res.metal - d.rates.metal * 0.6 * 24) < d.rates.metal, `${pn.res.metal} vs ${d.rates.metal * 14.4}`);
  home.deposits[0] = { res: 'crystal', rich: 2 }; const c = civ._derive(home).caps.crystal; home.colony.buf = { crystal: c }; pn.res.crystal = 0; home.colony.t = Date.now() - H; civ._settle(home);
  check('rares do not overflow', pn.res.crystal === 0); home.deposits[0] = { res: 'metal', rich: 2 };
}

// ----- crops -----
const plot = (crop, ago) => [{ crop, planted: Date.now() - ago - H, ready: Date.now() - ago }];
reset(home, [['dome', 1], ['farm', 2], ['solar', 2]], { plots: plot('corn', H) });
const fresh = N('harvest', { planet: home.id, plot: 0 }).got.food;
home.colony.plots = plot('corn', 5 * H); const wilt = N('harvest', { planet: home.id, plot: 0 }).got.food;
check('a wilted crop still gives half', Math.abs(wilt - fresh / 2) <= 1 && wilt > 0, `${fresh} ${wilt}`);
pn.tech = ['perennial']; home.colony.plots = plot('corn', 50 * H); check('Perennial Strains: never wilts', N('harvest', { planet: home.id, plot: 0 }).got.food >= fresh); pn.tech = [];
home.colony.farmUp = ['replant']; home.colony.plots = plot('corn', 5 * H); pn.res.food = 0; pn.seen = Date.now();
civ._settle(home);
check('Auto-Replanter brings crops in before they wilt, at full yield, and replants', pn.res.food > fresh * 0.8 && home.colony.plots[0].crop === 'corn', pn.res.food);
home.colony.plots = plot('corn', 5 * H); pn.seen = Date.now() - 60 * H; pn.res.food = 0; civ._settle(home);
check('…but not for an owner who has been gone for days', pn.res.food === 0); pn.seen = Date.now();

// ----- research pairs, industry -----
pn.tech = Object.keys(W.players.nova.tech); pn.tech = ['deepspace']; pn.res = { ...pn.res, science: 9999, titanium: 999, quantum: 99 }; pn.research = null;
check('a capstone can be taken', !N('research', { tech: 'survey' }).error); pn.tech.push('survey'); pn.research = null;
r = N('research', { tech: 'detect' }); check('…and closes its pair', /closed to you/.test(r.error || ''), r.error);
pn.tech = ['detect', 'survey']; check('a save holding both keeps both', !N('state').error && pn.tech.length === 2); pn.tech = [];
reset(home, [['dome', 1], ['mine', 5], ['mine', 5], ['spaceport', 2]]);
check('industry costs habitability', civ._derive(home).hab.industry === -12); pn.tech = ['cleanmine']; check('Clean Extraction removes it', civ._derive(home).hab.industry === 0); pn.tech = [];
for (const ty of ['lush', 'ocean', 'crystal', 'desert', 'frozen', 'volcanic', 'mystery']) { // an industrial colony can still grow
  const old = [home.type, home.habBase]; home.type = ty; home.habBase = { lush: 17, ocean: 15, crystal: 11, desert: 9, frozen: 5, volcanic: 2, mystery: 11 }[ty];
  reset(home, [['dome', 5], ['solar', 5], ['farm', 4], ['mine', 5], ['oxygen', 5], ['water', 2]], { pop: 60 });
  const t = civ._derive(home).tier; check(`${ty}: a level-5 mine colony still reaches Settled in 6 spots`, t >= 1, civ._derive(home).habTotal); [home.type, home.habBase] = old;
}

// ----- pet -----
const other = Object.values(W.planets).find(p => !p.colony && !p.home); other.explored = true; other.colony = JSON.parse(JSON.stringify(home.colony)); pn.colonies.push(other.id);
pet = { stage: 'adult', form: 'radiant', sick: false };
const T0 = Date.now, later = ms => { Date.now = () => T0() + ms; }; later(MIN);
check('the pet helps its colony only', civ._derive(home).hab.pet === 5 && civ._derive(other).hab.pet === 0);
check('it can move, then has to wait', !N('petpost', { planet: other.id }).error && civ._derive(other).hab.pet === 5 && /just moved/.test(N('petpost', { planet: home.id }).error));
pet = { stage: 'adult', form: 'radiant', sick: true }; later(2 * MIN); check('a sick pet rests', civ._derive(other).hab.pet === 0);
pet = { stage: 'egg', form: '', sick: false }; later(3 * MIN); check('no penalty for an egg', civ._derive(other).hab.pet === 0); Date.now = T0; pet = null;
other.colony = null; pn.colonies = pn.colonies.filter(x => x !== other.id); check('if the pet’s colony is lost it goes home', N('state') && N('colony', { planet: home.id }).colony.pet === true);

// ----- Bubbles -----
inv = raid(base); pp.ships = [{ id: 's9', cls: 'defender', name: 'Helper', lvl: 1, hp: 100, hpT: Date.now(), at: pp.home, owner: 'pip', mission: null, paint: 'aqua' }];
Q('defend', { invasion: inv.id, ships: ['s9'] }); purse.nova = 100;
check('no Bubbles, no shield', !!N('bubbleshield', { planet: home.id }).error && purse.nova === 100);
purse.nova = 500; r = N('bubbleshield', { planet: home.id });
check('Emergency Shield cancels the raid and costs 120', !r.error && purse.nova === 380 && r.bubbles === 380 && !r.colony.invasion);
check('helpers turn round', pp.ships[0].mission && pp.ships[0].mission.back <= Date.now() + H); pp.ships[0].mission.back = Date.now() - 1; Q('state'); check('…and get home', !pp.ships[0].mission);
civ._spawn(home.id, 'blob'); check('once per colony per day', /already used/.test(N('bubbleshield', { planet: home.id }).error)); W.invasions = [];
pn.ships = [{ id: 's1', cls: 'defender', name: 'D', lvl: 1, hp: 10, hpT: Date.now(), at: home.id, owner: 'nova', mission: null, paint: 'aqua' }];
purse.nova = 5; check('repair refused without Bubbles', !!N('shiprepair', { ship: 's1', pay: 'bubbles' }).error && purse.nova === 5);
purse.nova = 500; r = N('shiprepair', { ship: 's1', pay: 'bubbles' }); check('repair with Bubbles', !r.error && pn.ships[0].hp > 100 && purse.nova < 500 && purse.nova === r.bubbles);

// ----- galaxy project -----
const dayPoints = CFG.projectDayPoints; CFG.projectDayPoints = Infinity; // one player finishes a whole project here; the daily limit has its own test (civ-balance-test)
for (const bad of [{ give: { metal: -5 } }, { give: { money: 50 } }, { give: {} }, { bubbles: -3 }, { bubbles: 1e9 }, { give: { metal: 99999 } }]) { pn.res.money = 999; pn.res.metal = 10; check('bad pledge refused ' + JSON.stringify(bad), !!N('pledge', bad).error); }
pn.res.metal = 1e5; const goal = N('hub').hub.project.now.goal, w0 = purse.nova;
r = N('pledge', { give: { metal: goal + 100 } });
check('a stage finishes, extra carries over, helpers get 15 Bubbles', r.hub.project.now.stage === 2 && r.hub.project.now.given === 100 && purse.nova === w0 + 15, JSON.stringify(r.hub && r.hub.project.now));
for (let i = 0; i < 2; i++) { pn.res.metal = 1e5; N('pledge', { give: { metal: goal } }); }
check('the project completes and everyone gets its perk', N('hub').hub.project.done.length === 1 && W.perks.warnMin === 15); 
reset(home, base); inv = civ._spawn(home.id, 'blob'); check('raid warning is 15 minutes longer', Math.round((inv.hitAt - inv.spawn) / MIN) === 60);
W.project.i = 2; W.project.stage = 5; W.project.given = 0; W.project.goal = 10; const mc = N('state').me.maxColonies; N('pledge', { bubbles: 1 });
check('last project: +1 colony for everyone, then no more pledges', N('state').me.maxColonies === mc + 1 && Q('state').me.maxColonies >= 3 && !!N('pledge', { give: { metal: 5 } }).error && N('hub').hub.project.now === null);
CFG.projectDayPoints = dayPoints;

civ.flush(true);
const back = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8'));
check('everything survives a save', back.perks.colonies === 1 && back.light.start[4] === W.light.start[4] && !JSON.stringify(back).includes('null,null,null,null'));
fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n'));
const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
