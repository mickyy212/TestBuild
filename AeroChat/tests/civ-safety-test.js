// Stage 19 (STAGE-19-PLAN.md): a safety net and Money for defense. A colony that loses a raid outright gets time to recover (no new raid there
// for lossShieldHours), and Hired guards, paid in Money, add to the colony defense for one normal raid: by hand during a warning, or as an
// optional standing purchase that only works while you're away, only when it helps, at most guardsPerDay a day. Nothing of it at stage 18.
// Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '19';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civsafety');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'desert', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = clock + 9999 * H;
clock += 3 * DAY; // past the new-arrival protection and the colony's grace hours
const set = () => {
  home.colony.buildings = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2]].map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: null }));
  Object.assign(home.colony, { t: clock, pop: 40, buf: {}, farmUp: [], plots: [], lastInv: clock }); delete home.colony.order; delete home.colony.calmTo; delete home.colony.guards;
  W.invasions = []; W.nest = null; pn.ships = []; pn.tech = []; pn.seen = clock; pn.reports = []; pn.ranks = pn.ranks || {}; delete pn.guardDay;
  Object.assign(pn.res, { food: 3000, metal: 9999, minerals: 9999, energy: 9999, money: 99999 });
};
// a raid with strength = k × the defense it meets, then the fight (nobody home, so no Garrison Alert)
const raid = (k, faction = 'gremlin') => {
  W.invasions = []; home.colony.lastInv = 0; pn.seen = clock; civ._setRand(() => 0.5); const i = civ._spawn(home.id, faction);
  i.strength = Math.round(civ._defense(i).total * k); clock = i.hitAt + 1; pn.seen = clock; civ.tick(); civ._setRand(() => 0.5); return { i, r: pn.reports[0] };
};
// does a new raid come within the next hour, if the dice always say yes?
const comes = () => { W.invasions = []; home.colony.lastInv = 0; pn.seen = clock; civ._setRand(() => 0); clock += H; pn.seen = clock; civ.tick(); civ._setRand(() => 0.5); const n = W.invasions.length; W.invasions = []; return n > 0; };

// ---------- time to recover after a heavy loss ----------
set(); check('a raid can come at all (the test can see one)', comes());
set(); let { i, r } = raid(2);
check('a raid lost outright: the report says how long the colony has to recover', !r.won && !r.partial && r.calm === CFG.lossShieldHours, [r.won, r.partial, r.calm]);
check('the colony keeps the end of it', home.colony.calmTo === i.hitAt + CFG.lossShieldHours * H, [home.colony.calmTo - i.hitAt]);
{ const c = N('collect', { planet: home.id }).colony; check('the colony screen gets it', c.calmTo === home.colony.calmTo, c && c.calmTo); }
check('no raid while it lasts', !comes());
clock = home.colony.calmTo + 1; check('raids come again after it', comes());
set(); ({ r } = raid(0.3)); check('a won raid: no time to recover', r.won && !r.calm && !home.colony.calmTo);

// ---------- Hired guards by hand ----------
set(); W.invasions = []; home.colony.lastInv = 0; civ._setRand(() => 0.5); i = civ._spawn(home.id, 'gremlin'); i.strength = Math.round(civ._defense(i).total * 1.2);
{ const c = N('collect', { planet: home.id }).colony, g = c.invasion.plan.guards, want = Math.round(CFG.guardsMoney * c.invasion.strength);
  check('the raid card offers guards, priced in Money by the raid strength', g && !g.has && Object.keys(g.cost).join() === 'money' && Math.abs(g.cost.money - want) <= 1 && g.win > 0, [g, want]);
  const base0 = civ._defense(i).base, m0 = pn.res.money, b = N('supply', { planet: home.id, supply: 'guards' });
  check('buying them takes the Money', !b.error && pn.res.money === m0 - g.cost.money, b.error || [m0 - pn.res.money, g.cost]);
  check('and adds guardsBonus to the colony defense bonuses', Math.abs(civ._defense(i).base / base0 - (1 + CFG.guardsBonus)) < 0.03, [civ._defense(i).base, base0]);
  check('once per raid', !!N('supply', { planet: home.id, supply: 'guards' }).error); }
W.invasions = []; clock += 8 * DAY; // elite raids start in week 2
{ pn.elite = { n: 8, t: clock, list: [{ id: 'x1', faction: 'gremlin', twist: 'fronts' }], run: null };
  pn.ships = [{ id: 'a', cls: 'defender', name: 'a', lvl: 1, hp: 148, hpT: clock, at: home.id, owner: 'nova', mission: null, paint: 'aqua' }];
  const e = N('elitestart', { offer: 'x1', planet: home.id, ships: ['a'], plan: 'guns', sup: ['guards'] });
  check('not for elite raids', e.error === 'Unknown supplies.', e.error || 'started'); pn.ships = []; pn.elite.run = null; }

// ---------- the standing purchase ----------
set(); delete pn.ranks.rookie;
check('the standing purchase comes with the rank of Rookie', /Rookie/.test(N('guards', { planet: home.id, on: true }).error || ''));
pn.ranks.rookie = clock;
check('turned on', N('guards', { planet: home.id, on: true }).colony.guards === true && home.colony.guards === true);
check('turned off', N('guards', { planet: home.id, on: false }).colony.guards === false && !home.colony.guards);
N('guards', { planet: home.id, on: true });
{ ({ i, r } = raid(1.1));
  check('a raid nobody is there for: it hires the guards and says so', r.guardsAuto > 0 && (r.sup || []).includes('guards') && pn.guardDay.n === 1, [r.guardsAuto, r.sup, pn.guardDay]); }
{ ({ r } = raid(0.2)); check('not when the colony holds anyway', !r.guardsAuto && pn.guardDay.n === 1, [r.guardsAuto]); }
raid(1.1); { ({ r } = raid(1.1)); check(`at most ${CFG.guardsPerDay} a day`, !r.guardsAuto && pn.guardDay.n === CFG.guardsPerDay, [r.guardsAuto, pn.guardDay]); }
clock += DAY; { ({ r } = raid(1.1)); check('the next day again', r.guardsAuto > 0, r.guardsAuto); }
clock += DAY; pn.res.money = 5; { ({ r } = raid(1.1)); check('not without the Money', !r.guardsAuto, [r.guardsAuto, pn.res.money]); }
clock += DAY; pn.res.money = 99999; { W.invasions = []; home.colony.lastInv = 0; const j = civ._spawn(home.id, 'gremlin'); j.alert = true; j.strength = Math.round(civ._defense(j).total * 1.1); clock = j.hitAt + 1; civ.tick();
  check('not when you were there for it (your own choice counts)', !pn.reports[0].guardsAuto, pn.reports[0].guardsAuto); }
{ const S = N('state', { static: true }).static; check('the rule book has the guards', S.GUARDS && S.GUARDS.bonus === CFG.guardsBonus && S.GUARDS.money === CFG.guardsMoney && S.GUARDS.perDay === CFG.guardsPerDay && S.GUARDS.calm === CFG.lossShieldHours, S.GUARDS); }

// ---------- stage 18: none of it ----------
CFG.lightStage = 18; set(); pn.ranks.rookie = clock;
({ r } = raid(2)); check('at 18 a lost raid gives no time to recover', !r.won && !r.calm && !home.colony.calmTo);
check('…raids come right away', comes());
check('…no standing purchase', N('guards', { planet: home.id, on: true }).error === 'Unknown request.');
set(); W.invasions = []; home.colony.lastInv = 0; i = civ._spawn(home.id, 'gremlin');
{ const c = N('collect', { planet: home.id }).colony; check('…no guards on the raid card', c.invasion.plan && c.invasion.plan.guards === undefined && !!N('supply', { planet: home.id, supply: 'guards' }).error); }
{ const S = N('state', { static: true }).static; check('…and none in the rule book', S.GUARDS === undefined); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
