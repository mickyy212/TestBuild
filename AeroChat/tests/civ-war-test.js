// Stage 8, the war economy (ULTRALIGHT-UPDATE.md): odds, two-wave raids, raid supplies, meals, raider nests, salvage.
// Rules only: no server, throwaway data. Always stage 8, whatever CFG.lightStage says. On screen: ui-war-test.js
process.env.AEROCHAT_LIGHT_STAGE = '8';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civwar');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, MIN = 60000, realNow = Date.now; let clock = realNow(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0 }, told = [];
civ.init({ dataDir: DATA, notify: (k, t, d) => told.push([k, d]), broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: () => true, petOf: () => null });
const api = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), N = api('nova', 'Nova'), Q = api('pip', 'Pip');
N('found', { ptype: 'lush', name: 'Bubbleton' }); Q('found', { ptype: 'desert', name: 'Pipville' });
const W = civ._world(), CFG = civ._cfg, F = civ._factions, pn = W.players.nova, pp = W.players.pip, home = W.planets[pn.home];
W.light.start[8] = clock - 900 * H; W.nextEventAt = clock + 9999 * H;
let half = () => 0.5; civ._setRand(() => half());
const ship = (id, cls, at, o = {}) => ({ id, cls, name: id, lvl: 1, hp: 9999, hpT: clock, at, owner: 'x', mission: null, paint: 'aqua', ...o });
const reset = (kinds = [['dome', 5], ['solar', 5], ['turret', 2]], o = {}) => {
  home.colony.buildings = kinds.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null }));
  Object.assign(home.colony, { t: clock, pop: 30, buf: {}, farmUp: [], plots: [], lastInv: clock, ...o });
  W.invasions = []; W.nest = null; pn.ships = []; pp.ships = []; pn.seen = pp.seen = clock; pn.reports = []; half = () => 0.5;
  for (const p of [pn, pp]) Object.assign(p.res, { food: 1000, metal: 5000, minerals: 5000, energy: 5000, titanium: 100 });
};
const land = inv => { inv.hitAt = clock - 1; N('state'); return pn.reports.find(r => r.id === inv.id); };

// ---------- odds ----------
check('odds: even strength is a coin flip, twice as strong is certain, half is hopeless', JSON.stringify([civ._odds(100, 100, 1), civ._odds(200, 100, 1), civ._odds(50, 100, 1)]) === JSON.stringify([{ win: 50, part: 0 }, { win: 100, part: 0 }, { win: 0, part: 0 }]), [civ._odds(100, 100, 1), civ._odds(200, 100, 1), civ._odds(50, 100, 1)]);
check('odds: two even waves are 25% to hold both and 50% to hold one', civ._odds(100, 100, 2).win === 25 && civ._odds(100, 100, 2).part === 50, civ._odds(100, 100, 2));
for (const [f, k] of [['gremlin', 1], ['gremlin', 0.9], ['crystal', 1.05]]) { // the number on the card against 1500 real battles
  let won = 0, part = 0, said; const runs = 1500; let seed = 7; const roll = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < runs; i++) { reset(); const inv = civ._spawn(home.id, f); N('state'); inv.strength = 1000; home.colony.buildings[2].level = 5; inv.strength = Math.round(civ._defense(inv).total / k * 1000 / civ._attack(inv)); said = N('colony', { planet: home.id }).colony.invasion.odds; half = roll; const r = land(inv); if (r.won) won++; if (r.partial) part++; }
  check(`odds match real battles: ${f} at ${k}`, Math.abs(won / runs * 100 - said.win) < 5 && Math.abs(part / runs * 100 - said.part) < 5, { said, won: won / runs, part: part / runs });
}

// ---------- the plan on the raid card ----------
reset(); let inv = civ._spawn(home.id, 'gremlin'); N('state'); inv.strength = Math.round(civ._defense(inv).total * 1.2);
let c = N('colony', { planet: home.id }).colony, plan = c.invasion.plan;
check('the owner sees what each choice does', plan.preps.divert > c.invasion.odds.win && plan.sup.ammo.win > c.invasion.odds.win && plan.preps.shelter === c.invasion.odds.win, plan);
check('and what is at stake', plan.risk.take.metal > 0 && plan.risk.pop > 0 && plan.risk.levels > 0 && !plan.risk.wipe, plan.risk);
check('a visitor does not', !Q('colony', { planet: home.id }).colony.invasion.plan);
{ inv.strength = 5000; plan = N('colony', { planet: home.id }).colony.invasion.plan; const r = land(inv);
  check('a lost raid never costs more than the card said', r && !r.won && Object.entries(r.lost).every(([k, v]) => v <= plan.risk.take[k]) && r.killed <= plan.risk.pop && r.damaged.length <= plan.risk.levels, { r, risk: plan.risk }); }

// ---------- bonuses add up, supplies ----------
reset(); inv = civ._spawn(home.id, 'gremlin'); inv.alert = false; const raw = civ._defense(inv).base; N('state'); N('prep', { planet: home.id, prep: 'divert' });
check('alert + divert: 1.8 times', Math.abs(civ._defense(inv).base - raw * 1.8) <= 1, [raw, civ._defense(inv).base]);
const m0 = pn.res.metal; let r = N('supply', { planet: home.id, supply: 'ammo' });
check('Turret ammo: paid, and 2 times with the others', !r.error && m0 - pn.res.metal === r.cost.metal && r.cost.metal === Math.round(civ._attack(inv) * 2) && Math.abs(civ._defense(inv).base - raw * 2) <= 1, [r.error, r.cost, civ._defense(inv).base, raw]);
check('supplies: once per raid, owner only, real ones only', !!N('supply', { planet: home.id, supply: 'ammo' }).error && !!Q('supply', { planet: home.id, supply: 'plating' }).error && !!N('supply', { planet: home.id, supply: '__proto__' }).error);
check('plating needs a fighting ship', !!N('supply', { planet: home.id, supply: 'plating' }).error);
pn.res.metal = 0; pn.ships = [ship('d1', 'defender', home.id)]; check('supplies need the resources', !!N('supply', { planet: home.id, supply: 'plating' }).error); pn.res.metal = 5000;
{ const s0 = civ._defense(inv).ships; N('supply', { planet: home.id, supply: 'plating' }); check('Hull plating: ships fight 15% better', Math.abs(civ._defense(inv).ships - s0 * 1.15) <= 1, [s0, civ._defense(inv).ships]); }
const hurt = plate => { reset(); pn.ships = [ship('d1', 'defender', home.id, { hp: 148 })]; const i = civ._spawn(home.id, 'gremlin'); N('state'); if (plate) N('supply', { planet: home.id, supply: 'plating' }); i.strength = Math.round(civ._defense(i).total / 1.3); return land(i).ships[0].dmg; };
{ const a = hurt(false), b = hurt(true); check('and take half the damage', b > 0 && Math.abs(b / a - 0.5) < 0.06, [a, b]); }
check('no raid: nothing to supply', (reset(), !!N('supply', { planet: home.id, supply: 'ammo' }).error));

// ---------- one wave held ----------
{ const go = rolls => { reset([['dome', 5], ['solar', 5], ['turret', 3]]); pn.ships = [ship('d1', 'defender', home.id, { hp: 5 })]; const i = civ._spawn(home.id, 'crystal'); N('state'); i.strength = civ._defense(i).total; let n = 0; half = () => (n < 4 ? rolls[n++] : 0.5); return land(i); };
  const part = go([1, 0, 0, 1]), lost = go([0, 1, 0, 1]), won = go([1, 0, 1, 0]);
  check('one wave of two held: a partial loss, no building hit, no ship destroyed', !part.won && part.partial && part.held === 1 && !part.damaged.length && !part.ships[0].destroyed, part);
  check('both lost: a full loss', !lost.won && !lost.partial && lost.damaged.length > 0 && lost.ships[0].destroyed, lost);
  check('both held: won', won.won && !won.partial);
  check('a partial loss costs less', part.killed < lost.killed && Object.entries(part.lost).every(([k, v]) => v <= lost.lost[k]), [part.killed, lost.killed]); }

// ---------- meals ----------
{ reset([['dome', 5], ['solar', 5], ['market', 1]]); const eats = civ._derive(home).eats, f0 = pn.res.food; check('a well fed colony eats', civ._derive(home).fed && eats === 27, eats);
  clock += H; pn.seen = clock; civ._settle(home); check('0.3 Food per colonist per hour, 3 times that in a Settled colony', Math.abs(f0 - pn.res.food - 27) < 0.2, f0 - pn.res.food); const fed = home.colony.buf.energy;
  reset([['dome', 5], ['solar', 5], ['market', 1]]); pn.res.food = 50; clock += H; pn.seen = clock; civ._settle(home);
  check('the last 50 Food is never eaten', pn.res.food === 50 && !civ._derive(home).fed); check('meals: +15% production', Math.abs(fed / home.colony.buf.energy - 1.15) < 0.002, [fed, home.colony.buf.energy]);
  reset([['dome', 5]], { pop: 10 }); pn.seen = clock; clock += H; pn.seen = clock; civ._settle(home); const a = home.colony.pop - 10; reset([['dome', 5]], { pop: 10 }); pn.res.food = 0; clock += H; pn.seen = clock; civ._settle(home);
  check('and 25% faster growth; without food nobody starves', home.colony.pop > 10 && Math.abs(a / (home.colony.pop - 10) - 1.25) < 0.01, [a, home.colony.pop - 10]);
  reset([['dome', 5], ['solar', 5]]); pn.seen = clock; const f1 = pn.res.food; clock += 72 * H; civ._settle(home); check('away: they stop eating your stockpile after a day', Math.abs(f1 - pn.res.food - 27 * 24) < 3, f1 - pn.res.food); }

// ---------- nests ----------
const nestNow = () => { const i = civ._spawn(home.id, 'gremlin'); i.strength = 40; told.length = 0; land(i); return W.nest; };
reset(); let n = nestNow();
check('a raid gives away a nest, 1.5 times as strong (60% of that for two players), for 6 hours', n && n.hp === 36 && n.end === clock + 6 * H && !W.planets[n.planet].colony, n);
{ // the fewer players around, the weaker the nest
  const count = k => { reset(); pp.seen = clock - (k === 1 ? 4 * 24 : 0) * H; const more = []; for (let i = 2; i < k; i++) { more.push('x' + i); W.players['x' + i] = { name: 'X' + i, home: 'none', seen: clock, colonies: [], ships: [], res: {}, tech: [], log: [], reports: [] }; }
    const hp = nestNow().hp; for (const m of more) delete W.players[m]; return hp; };
  const hps = [1, 2, 4, 6, 9].map(count); check('nest health: 50% alone, 60% for two, 80% for four, full from six on', hps.join() === '30,36,48,60,60', hps);
  reset(); n = nestNow(); }
check('everyone hears about it', ['nova', 'pip'].every(k => told.some(([x, d]) => x === k && d.kind === 'nest' && d.open === F.gremlin.name)));
{ const id = n.id; const i = civ._spawn(pp.home, 'blob'); i.hitAt = clock - 1; Q('state'); check('one nest at a time', W.nest.id === id); }
const base = W.planets[n.planet], near = home.id;
pn.ships = [ship('d1', 'defender', near, { hp: 148 }), ship('c1', 'cargo', near, { hp: 50 })]; pp.ships = [ship('i1', 'interceptor', pp.home, { hp: 100 })];
check('only fighting ships strike', !!N('nestsend', { ships: ['c1'] }).error && !!N('nestsend', { ships: [] }).error && !!N('nestsend', { ships: ['i1'] }).error && !!N('nestsend', { ships: ['nope'] }).error);
let me = N('state').me; check('the card lists who can go, with time and punch', me.nest.ships.length === 1 && me.nest.ships[0].id === 'd1' && me.nest.ships[0].eta > 0 && me.nest.ships[0].hit > 0, me.nest);
r = N('nestsend', { ships: ['d1', 'd1'] }); check('a ship sent twice flies once', r.flying === 1 && pn.ships[0].mission.type === 'nest', r.error || '');
check('a ship on its way cannot guard', (() => { const i = civ._spawn(home.id, 'gremlin'), s = civ._defense(i).ships; W.invasions = W.invasions.filter(x => x !== i); return s === 0; })());
check('and cannot be sent again', !!N('nestsend', { ships: ['d1'] }).error);
clock = pn.ships[0].mission.arrive + 1; civ.tick();
check('the strike lands, the ship comes home hurt', n.dmg > 0 && n.by.nova === n.dmg && pn.ships[0].hp < 148 && pn.ships[0].hp > 0 && !n.dead, n);
Q('nestsend', { ships: ['i1'] }); n.dmg = n.hp - 5; n.by.nova = n.dmg; const food0 = { n: pn.res.metal, p: pp.res.metal }, b0 = { ...purse }; home.colony.lastInv = 0;
clock = pp.ships[0].mission.arrive + 1; civ.tick();
check('destroyed: damage adds up to its health', n.dead && Math.round(n.by.nova + n.by.pip) === n.hp && n.by.pip === 5, n.by);
check('loot is shared by damage, both get Bubbles', pn.res.metal - food0.n > pp.res.metal - food0.p && purse.nova === b0.nova + CFG.helperBubbles && purse.pip === b0.pip + CFG.helperBubbles, [pn.res.metal - food0.n, pp.res.metal - food0.p]);
check('helpers get their hours of peace', home.colony.lastInv > clock - MIN);
check('the wreck stays 3 hours', Math.abs(n.end - clock - 3 * H) < 1000 && n.wreck.metal === 144 && n.wreck.titanium === 4, n.wreck);
check('no second strike on a wreck', (clock = Math.max(clock, pn.ships[0].mission ? pn.ships[0].mission.back + 1 : clock), civ.tick(), !!N('nestsend', { ships: ['d1'] }).error));
const ti = pn.res.titanium, me0 = pn.res.metal; r = N('nestsend', { ships: ['c1'] }); check('a Cargo Ship can go for the wreck', !r.error, r.error || '');
clock = pn.ships[1].mission.arrive + 1; civ.tick(); check('salvage: titanium first, then metal, up to its hold', pn.res.titanium - ti === 4 && pn.res.metal - me0 === 144 && !n.wreck.metal && !n.wreck.titanium, [pn.res.titanium - ti, pn.res.metal - me0]);
pp.ships = [ship('c9', 'cargo', pp.home, { hp: 50 })]; check('an empty wreck takes no more ships', !!Q('nestsend', { ships: ['c9'] }).error);
clock = n.end + 1; civ.tick(); check('then it drifts apart', W.nest === null && !N('state').me.nest);
reset(); n = nestNow(); clock = n.end - MIN; pn.seen = clock; pn.ships = [ship('d1', 'defender', near, { hp: 148 })]; check('too far to make it: refused', /in time/.test(N('nestsend', { ships: ['d1'] }).error || ''));
clock = n.end + 1; civ.tick(); check('an untouched nest moves on', W.nest === null);
reset(); n = nestNow(); pn.ships = [ship('d1', 'defender', near, { hp: 148 })]; N('nestsend', { ships: ['d1'] }); W.nest = null; clock = pn.ships[0].mission.back + 1; civ.tick(); check('a ship that finds nothing flies home unharmed', !pn.ships[0].mission && pn.ships[0].hp >= 148);
{ reset(); n = nestNow(); civ.flush(true); const w = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8')); check('a nest survives a restart', w.nest && w.nest.id === n.id && w.nest.hp === n.hp); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
