// Stage 18 (STAGE-18-PLAN.md): know your enemy. Stronger normal raids from week 3, standing orders that count more when they fit and nothing when they don't,
// the order chart on the page, elite raids with a scout's rating instead of each plan's odds, a lost elite raid that pushes the next chance back,
// and one main reason in the report of a lost fight. Nothing of it at stage 17. Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '18';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civknow');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'desert', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, home = W.planets[pn.home]; W.nextEventAt = clock + 9999 * H;
const set = (kinds = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2]]) => {
  home.colony.buildings = kinds.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null }));
  Object.assign(home.colony, { t: clock, pop: 40, buf: {}, farmUp: [], plots: [], lastInv: clock }); delete home.colony.order;
  W.invasions = []; W.nest = null; pn.ships = []; pn.tech = []; pn.seen = clock; pn.reports = []; pn.ranks = pn.ranks || {}; Object.assign(pn.res, { food: 3000, metal: 9999, minerals: 9999, energy: 9999 });
};
const near = (a, b, d = 1) => Math.abs(a - b) <= d;
// a raid that is lost on purpose: strength = k × the defense it meets, then the fight. dice = the rolls of the fight
const lose = (faction, k, dice) => {
  W.invasions = []; home.colony.lastInv = 0; pn.seen = clock; civ._setRand(() => 0.5); const i = civ._spawn(home.id, faction);
  i.strength = Math.round(civ._defense(i).total * k); if (dice) { const d = [...dice]; civ._setRand(() => (d.length ? d.shift() : 0.5)); }
  clock = i.hitAt + 1; pn.seen = clock; civ.tick(); civ._setRand(() => 0.5); return pn.reports[0];
};

// ---------- stronger normal raids from week 3, elite raids on the old curve ----------
set(); const dev = 14, f = civ._factions.gremlin, curve = sq => f.base * (1 + CFG.raidPerLevel * dev + sq * dev * dev);
const strengthNow = () => { W.invasions = []; home.colony.lastInv = 0; civ._setRand(() => 0.5); const i = civ._spawn(home.id, 'gremlin'); W.invasions = []; return i; };
const ease = () => { const i = strengthNow(); return i.ease || 1; };
{ const a = strengthNow(); check('weeks 1 and 2: normal raids keep the old curve', near(a.strength, Math.round(curve(CFG.raidPerLevelSq) * ease())), [a.strength, curve(CFG.raidPerLevelSq), ease()]); }
clock += 14 * DAY + H; set();
{ const b = strengthNow(); check('week 3: the stronger curve (raidSq18)', CFG.raidSq18 > CFG.raidPerLevelSq && near(b.strength, Math.round(curve(CFG.raidSq18) * ease())), [b.strength, curve(CFG.raidSq18)]); }
{ pn.elite = { n: 8, t: clock, list: [{ id: 'x1', faction: 'gremlin', twist: 'fronts' }], run: null }; const s18 = N('elitelook', { offer: 'x1', planet: home.id, ships: [] }).look.strength;
  CFG.raidSq18 = CFG.raidPerLevelSq * 3; const s18b = N('elitelook', { offer: 'x1', planet: home.id, ships: [] }).look.strength; CFG.raidSq18 = 0.001;
  check('elite raids don’t follow it', s18 === s18b && s18 > 0, [s18, s18b]); }

// ---------- standing orders ----------
set(); const fake = order => civ._defense({ id: 'f', planet: home.id, faction: 'gremlin', owner: 'nova', strength: 100, order }).base;
check('an order made for these aliens: +90% colony defense', near(fake('patrol') / fake(null), 1 + CFG.orderMatch18, 0.02), [fake('patrol'), fake(null)]);
check('an order made for others: nothing', fake('guns') === fake(null), [fake('guns'), fake(null)]);
pn.ranks.rookie = clock;
{ const v = N('order', { planet: home.id, order: 'patrol' }).colony.orders, k = v.raiders.map(x => Object.keys(x.win).join());
  check('the page gets the chart: who comes, how often, and the odds only under the order of now', v.chart && v.now === 'patrol' && v.raiders.length > 0 && k.every(x => x === 'patrol') && v.raiders.every(x => x.share > 0 && x.win.patrol >= 0 && x.win.patrol <= 100), v); }
{ const v = N('order', { planet: home.id, order: '' }).colony.orders; check('no order: the odds without one', !v.now && v.raiders.every(x => Object.keys(x.win).join() === 'none'), v); }
{ const v = N('order', { planet: home.id, order: 'seal' }).colony.orders; check('Seal the stores fights like no order', v.raiders.every(x => Object.keys(x.win).join() === 'none'), v); }
{ const S = N('state', { static: true }).static; check('the rule book says +90% and nothing against others', S.CFG.light.order === CFG.orderMatch18 && S.CFG.light.orderOther === 0 && S.ELITE.loss === CFG.eliteLossHours && S.ELITE.scout.join() === [CFG.eliteTough, CFG.eliteEasy].join(), S.CFG.light); }

// ---------- the main reason of a lost raid ----------
set(); home.colony.order = 'domes'; let r = lose('gremlin', 1.1);
check('wrong order: the report says so, and what the right one would have given', !r.won && r.reason && r.reason.kind === 'order' && r.reason.order === 'patrol' && r.reason.win > r.chance && /Fast patrols/.test(r.reason.text), r && r.reason);
set(); delete pn.ranks.rookie; r = lose('gremlin', 1.1); check('no rank of Rookie: it doesn’t blame an order you can’t have', !r.won && r.reason && r.reason.kind !== 'order', r && r.reason);
set([['dome', 5], ['solar', 5], ['turret', 8]]); r = lose('blob', 1.3);
check('the Gloom Swarm slips past half of the turrets: that is the reason', !r.won && r.reason && r.reason.kind === 'profile' && r.reason.counted < r.reason.full && /slipped past .* of your turrets: \d+ of \d+ counted/.test(r.reason.text), r && r.reason);
set(); r = lose('gremlin', 0.85, [0, 0.999]); check('good odds, bad rolls: bad luck', !r.won && r.chance >= CFG.reasonLuck && r.reason && r.reason.kind === 'luck', r && [r.chance, r.reason]);
set(); r = lose('gremlin', 2); check('simply outnumbered, and how much more defense would have given even odds', !r.won && r.reason && r.reason.kind === 'outnumbered' && r.reason.more > 0 && civ._odds(r.base + r.shipPower + r.reason.more + 2, r.strength, 1).win >= 50, r && r.reason);
check('the log says it too', /Simply outnumbered/.test((pn.log || []).map(x => x.text || x[2] || '').join(' ')) || JSON.stringify(pn.log || []).includes('Simply outnumbered'));
set(); { W.invasions = []; home.colony.lastInv = 0; const i = civ._spawn(home.id, 'gremlin'); i.strength = 1; clock = i.hitAt + 1; civ.tick(); check('a won raid has no reason line', pn.reports[0].won && !pn.reports[0].reason); }

// ---------- elite raids: the scout's rating, not the odds ----------
set(); pn.ships = ['a', 'b', 'c'].map(id => ({ id, cls: 'defender', name: id, lvl: 1, hp: 148, hpT: clock, at: home.id, owner: 'nova', mission: null, paint: 'aqua' }));
const offer = (faction, twist) => { pn.elite = { n: 8, t: clock, list: [{ id: 'x1', faction, twist }], run: null }; };
const ask = (d = {}) => ({ offer: 'x1', planet: home.id, ships: pn.ships.map(s => s.id), plan: 'guns', ...d });
offer('gremlin', 'jam'); CFG.lightStage = 17; for (CFG.eliteBase = 75; N('elitelook', ask()).look.plans.patrol.win > 85 && CFG.eliteBase < 2000; CFG.eliteBase += 25); CFG.lightStage = 18; // a fight that can go both ways
let L = N('elitelook', ask()).look;
check('the look has a rating and no odds of any plan', ['easy', 'even', 'tough'].includes(L.rating) && L.plans === undefined && L.strength > 0, L);
CFG.eliteTough = 101; check('below eliteTough: tough', N('elitelook', ask()).look.rating === 'tough'); CFG.eliteTough = 0; CFG.eliteEasy = 0; check('from eliteEasy: easy', N('elitelook', ask()).look.rating === 'easy'); CFG.eliteTough = 45; CFG.eliteEasy = 75;
{ const go = N('elitestart', ask()); check('starting doesn’t tell the odds either', !go.error && go.win === undefined && go.me.elite.run.win === undefined && ['easy', 'even', 'tough'].includes(go.me.elite.run.rating), go.error || go.me.elite.run);
  pn.elite.run.fights = pn.elite.run.fights.map(() => [1, 100]); const t0 = pn.elite.t; clock = pn.elite.run.hitAt + 1; civ.tick(); r = pn.reports[0];
  check('a lost one pushes the next chance back 18 hours', !r.won && pn.elite.t === t0 + CFG.eliteLossHours * H && r.delay === CFG.eliteLossHours && N('state').me.elite.next === t0 + (CFG.eliteHours + CFG.eliteLossHours) * H, [pn.elite.t - t0, r.delay]);
  const top = Object.keys(r.plans).sort((a, b) => r.plans[b] - r.plans[a])[0], kind = top !== r.plan && r.plans[top] - r.chance >= CFG.reasonGap ? 'plan' : r.chance >= CFG.reasonLuck ? 'luck' : 'outnumbered';
  check('after the fight: every plan’s odds, and one main reason', ['guns', 'patrol', 'dig'].every(k => r.plans[k] >= 0) && r.rating && r.reason && r.reason.kind === kind && (kind !== 'plan' || r.reason.plan === top), [r.plans, r.plan, r.chance, r.reason]);
  check('jammed turrets and Man the guns: the wrong plan is the reason', kind === 'plan' && r.reason.plan !== 'guns', [r.plans, r.reason]); }
for (const s of pn.ships) { s.hp = 148; s.mission = null; }
CFG.eliteBase = 75; offer('gremlin', 'jam'); { const t0 = pn.elite.t; N('elitestart', ask({ plan: 'patrol' })); pn.elite.run.fights = pn.elite.run.fights.map(() => [100, 1]); clock = pn.elite.run.hitAt + 1; civ.tick();
  check('a won one doesn’t', pn.reports[0].won && pn.elite.t === t0 && !pn.reports[0].reason && !pn.reports[0].delay); }

// ---------- stage 17: none of it ----------
CFG.lightStage = 17; set(); for (const s of pn.ships) { s.hp = 148; s.mission = null; }
{ const i = strengthNow(); check('at 17 the old curve, even in week 3', near(i.strength, Math.round(curve(CFG.raidPerLevelSq) * ease())), i.strength); }
check('…the old order bonus', near(fake('patrol') / fake(null), 1 + CFG.orderMatch, 0.02) && near(fake('guns') / fake(null), 1 + CFG.orderOther, 0.02));
pn.ranks.rookie = clock; { const v = N('order', { planet: home.id, order: 'patrol' }).colony.orders; check('…the odds of every order on the page', !v.chart && Object.keys(v.raiders[0].win).length === 4, v.raiders[0]); }
offer('gremlin', 'jam'); L = N('elitelook', ask()).look; check('…the odds of every plan', L.plans && L.plans.guns.win >= 0 && L.rating === undefined, L);
r = lose('gremlin', 2); check('…and no reason line', !r.won && !r.reason, r.reason);
{ const S = N('state', { static: true }).static; check('…and the old rule book', S.CFG.light.order === CFG.orderMatch && S.ELITE.loss === undefined); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
