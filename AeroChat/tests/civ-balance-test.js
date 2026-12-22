// The balance fixes (ULTRALIGHT-UPDATE.md, "Balance"): the daily project limit, the food limit, meals per tier, home metal.
// Nest health is in civ-war-test.js. Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '8';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civbalance');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0 };
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: (k, n) => (purse[k] < n ? false : (purse[k] -= n)), petOf: () => null });
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), Q = (t, d = {}) => civ.api('pip', 'Pip', { type: 'civ.' + t, ...d });

// ---------- home metal ----------
N('found', { ptype: 'crystal', name: 'Shardhome' }); Q('found', { ptype: 'lush', name: 'Pipville' });
const W = civ._world(), CFG = civ._cfg, pn = W.players.nova, home = W.planets[pn.home];
check('a home world has metal of at least rich 2, crystal homes too', [pn, W.players.pip].every(p => W.planets[p.home].deposits.some(d => d.res === 'metal' && d.rich >= 2)), home.deposits);
W.light.start[8] = clock - 900 * H; W.nextEventAt = clock + 9999 * H;

const set = (kinds, o = {}) => {
  home.colony.buildings = kinds.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null }));
  Object.assign(home.colony, { t: clock, pop: 4, buf: {}, farmUp: [], plots: [], lastInv: clock, ...o });
  W.invasions = []; pn.seen = clock; Object.assign(pn.res, { food: 1000, metal: 50000, minerals: 50000, energy: 50000, science: 5000 });
};
const ripe = (n, crop = 'wheat') => Array.from({ length: n }, () => ({ crop, planted: clock - 3 * H, ready: clock - 1 }));

// ---------- the food limit ----------
set([['dome', 1], ['farm', 5], ['farm', 5], ['solar', 5]]);
check('the food limit: 3000 without storage', N('state').me.foodCap === 3000, N('state').me.foodCap);
home.colony.buildings.push({ id: 'b9', kind: 'storage', level: 3, done: null, dep: null });
check('…and 1500 more per Resource Storage level', N('state').me.foodCap === 7500, N('state').me.foodCap);
home.colony.buildings.pop();
home.colony.plots = ripe(10); pn.res.food = 2900; let r = N('harvest', { planet: home.id, plot: 'all' });
check('a harvest fills the store up to the limit and says what did not fit', !r.error && pn.res.food === 3000 && r.got.food === 100 && r.foodLost > 1000, [r.error, pn.res.food, r.got, r.foodLost]);
check('…the rest of the harvest is kept', r.got.minerals > 0, r.got);
home.colony.plots = ripe(1); pn.res.food = 1000; r = N('harvest', { planet: home.id, plot: 'all' });
check('a harvest that fits loses nothing', r.got.food > 100 && r.foodLost === undefined && pn.res.food === 1000 + r.got.food, [r.got, r.foodLost]);
home.colony.plots = ripe(3); pn.res.food = 90000; r = N('harvest', { planet: home.id, plot: 'all' });
check('food above the limit is never taken away', !r.error && pn.res.food === 90000 && r.got.food === 0 && r.foodLost > 0, [pn.res.food, r.got]);
set([['dome', 1], ['farm', 5], ['farm', 5], ['solar', 5]], { farmUp: ['replant'] });
home.colony.plots = ripe(10); pn.res.food = 2950; clock += 23 * H; pn.seen = clock; civ._settle(home);
check('the Auto-Replanter stops at the limit too', pn.stats.harvests > 12 && pn.res.food <= 3000 && pn.res.food > 2500, [pn.stats.harvests, pn.res.food]);
check('…and says so in the log', pn.log.some(l => /food store is full/.test(l.text)), pn.log[0]);
{ const S = N('state', { static: true }).static, top = Math.max(...Object.values(S.BUILD).map(b => (b.cost.food || 0) * CFG.costGrowth ** (CFG.maxLevel - 1)), ...Object.values(S.SHIPS).map(s => (s.cost.food || 0) * CFG.shipUpgradeGrowth ** CFG.maxLevel));
  check('nothing costs more food than fits without any storage', top < CFG.foodCap, top); }

// ---------- meals ----------
for (const [tier, k] of [[0, 1], [1, 3], [2, 8], [3, 15]]) {
  set([['dome', 5]], { pop: 20 }); home.habBase = 0; const base = civ._derive(home).habTotal; home.habBase = CFG.tiers[tier].min + 2 - base;
  const d = civ._derive(home), f = pn.res.food; clock += H / 60; pn.seen = clock; civ._settle(home);
  check(`${CFG.tiers[tier].name}: colonists eat ${k} times as much, and the screen says the same`, d.tier === tier && d.eats === 6 * k && Math.abs((f - pn.res.food) * 60 - d.eats) < 0.2 * k, [d.tier, d.eats, (f - pn.res.food) * 60]);
}

// ---------- the daily project limit ----------
set([['dome', 1]]); pn.res.food = 50000; delete pn.pledged; const metal0 = pn.res.metal;
r = N('pledge', { give: { food: 400 } }); check('food counts a quarter in a project', r.points === 100 && r.leftToday === 2400 && !r.trimmed, r.error || [r.points, r.leftToday]);
purse.nova = 500; r = N('pledge', { give: { metal: 9000 }, bubbles: 50 });
check('a gift over the limit is trimmed before paying, Bubbles stay', r.trimmed && r.points === 2400 && r.gave.metal === 2400 && r.gaveBubbles === 0 && metal0 - pn.res.metal === 2400 && purse.nova >= 500 && r.leftToday === 0, r.error || [r.points, r.gave, r.gaveBubbles, purse.nova]);
const m1 = pn.res.metal; r = N('pledge', { give: { metal: 10 } }); check('a used-up day refuses more and costs nothing', /today/.test(r.error || '') && pn.res.metal === m1, r.error || '');
check('the limit is per player', Q('pledge', { give: { metal: 20 } }).points === 20);
clock += 24 * H; pn.seen = clock; r = N('pledge', { give: { metal: 10 } }); check('the next day it starts again', r.points === 10 && r.leftToday === 2490, r.error || r.leftToday);

Date.now = realNow; civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
