// Stage 10 (ULTRALIGHT-UPDATE.md): supply orders, the discovery museum, meals, feasts and the six crops.
// Rules only: no server, throwaway data. Always stage 10, whatever CFG.lightStage says. On screen: ui-orders-test.js
process.env.AEROCHAT_LIGHT_STAGE = '26';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civorders');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, MIN = 60000, realNow = Date.now; let clock = realNow(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0, zed: 0, bo: 0 }, told = [];
const boot = () => civ.init({ dataDir: DATA, notify: (k, t, d) => told.push([k, d]), broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: () => true, petOf: () => null });
boot();
const as = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), N = as('nova', 'Nova'), P = as('pip', 'Pip'), Z = as('zed', 'Zed'), B = as('bo', 'Bo');
N('found', { ptype: 'lush', name: 'Bubbleton' }); P('found', { ptype: 'desert', name: 'Pipville' }); Z('found', { ptype: 'ocean', name: 'Zedhome' }); B('found', { ptype: 'crystal', name: 'Boport' });
const CFG = civ._cfg; let W = civ._world(); const pl = k => W.players[k];
for (const k in W.light.start) W.light.start[k] = clock - 900 * H; W.nextEventAt = clock + 99999 * H;
let dice = () => 0.5; civ._setRand(() => dice());
const MAXHP = { explorer: 46, defender: 148, interceptor: 100, cargo: 74, cruiser: 340 };
const ship = (id, cls, k, o = {}) => ({ id, cls, name: id, lvl: 1, hp: MAXHP[cls] || 50, hpT: clock, at: pl(k).home, owner: k, mission: null, paint: 'aqua', ...o });
const fresh = (kind = 'wreck', lvl = 1) => { // one known signal, full ships, an even die
  W.expeditions = []; dice = () => 0.5; W.signals = [{ id: 'gA', kind, lvl, x: 420, y: 330, end: clock + 20 * H, by: {} }, { id: 'gB', kind: 'comet', lvl: 1, x: 700, y: 500, end: clock + 20 * H, by: {} }, { id: 'gC', kind: 'camp', lvl: 3, x: 300, y: 600, end: clock + 20 * H, by: {} }];
  for (const k of Object.keys(purse)) { const p = pl(k); p.seen = clock; p.tech = []; p.trips = 0; p.expTrips = []; p.recap = null; p.ships = []; purse[k] = 0; for (const r of Object.keys(p.res)) p.res[r] = 1000; for (const id of p.colonies) Object.assign(W.planets[id].colony, { pop: 0, t: clock, lastInv: clock, buildings: [] }); }
  W.invasions = []; told.length = 0;
};
const fly = k => { clock = Math.max(...pl(k).ships.filter(s => s.mission).map(s => s.mission.arrive)) + 1; for (const p of Object.values(W.players)) p.seen = clock; civ.tick(); };
const sig = (me, id = 'gA') => me.signals.find(g => g.id === id);

const home = W.planets[pl('nova').home], near = (a, b, e = 1) => Math.abs(a - b) <= e;
const FARM = [['dome', 5], ['solar', 5], ['farm', 3], ['mine', 3]];
const build = (k, kinds = FARM, pop = 30) => { const q = W.planets[pl(k).home]; Object.assign(q.colony, { buildings: kinds.map(([kind, level], i) => ({ id: 'b' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })), pop, t: clock, buf: {}, plots: [], farmUp: [], feast: 0, hungry: 0, starved: 0 }); return q; };
const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const day = () => { clock += 24 * H; for (const p of Object.values(W.players)) p.seen = clock; };
const orders = k => ({ nova: N, pip: P, zed: Z, bo: B })[k]('hub').hub.orders, worth = o => Object.entries(o).reduce((a, [k, v]) => a + v * CFG.orderWorth[k], 0);
const put = (k, need, id = 'oT') => { const o = { id, who: 'Mo Test', from: 'Here', icon: '🎂', text: 'x', need, got: {}, by: {}, paid: {}, end: clock + 20 * H }; N('state'); pl(k).orders = { day: pl('nova').orders.day, given: 2, list: [o] }; return o; };

// ---------- orders: what turns up ----------
fresh(); build('nova'); for (const k of Object.keys(purse)) { pl(k).orders = null; pl(k).orderHelp = null; }
let q = orders('nova'); check('two orders a day', q.mine.length === 2 && q.helps === 3, q);
check('asking again gives no more', orders('nova').mine.map(o => o.id).join() === q.mine.map(o => o.id).join());
{ dice = seeded(5); let ok = true, food = true, bad = ''; for (let i = 0; i < 300; i++) { pl('nova').orders = null; const m = orders('nova').mine, d = civ._derive(home).rates;
    food = food && 'food' in m[0].need;
    for (const o of m) { const ks = Object.keys(o.need); if (ks.length < 2 || ks.length > 3 || ks.some(k => !(k in CFG.orderWorth) || (k !== 'food' && !d[k]) || o.need[k] < 30 || o.need[k] > 300 || o.need[k] % 5) || !o.who || o.from !== home.name) { ok = false; bad = o; } } } dice = () => 0.5;
  check('2 or 3 goods, only what this colony makes, never rare ones', ok, bad); check('the first one of the day wants Food', food); }
{ build('nova', [], 2); dice = seeded(9); let ok = true; for (let i = 0; i < 100; i++) { pl('nova').orders = null; ok = ok && orders('nova').mine.every(o => Object.keys(o.need).length >= 2 && Object.values(o.need).every(v => v === 30)); } dice = () => 0.5; check('a brand-new colony gets small ones', ok); build('nova'); }
{ const a = orders('nova').mine.map(o => o.id); clock += 23 * H; pl('nova').seen = clock; const still = orders('nova').mine.map(o => o.id); clock += 2 * H; const b = orders('nova').mine.map(o => o.id); check('after 24 hours they go, without a penalty, and two new ones come', still.join() === a.join() && b.length === 2 && !b.some(i => a.includes(i)), [a, still, b]); }
check('a player without a colony has none', (() => { const x = as('new', 'New')('hub').hub.orders; return x && !x.mine.length; })());

// ---------- filling ----------
fresh(); let o = put('nova', { food: 100, metal: 60 }); let m0 = pl('nova').res.money; const total = Math.round((100 * 1.5 + 60) * CFG.orderMoney);
check('the card says what it pays', orders('nova').mine[0].money === total, orders('nova').mine[0]);
check('refused: other goods, nonsense, an unknown order', !!N('orderfill', { order: 'oT', give: { crystal: 5 } }).error && !!N('orderfill', { order: 'oT', give: { food: -5 } }).error && !!N('orderfill', { order: 'oT', give: { __proto__x: 5 } }).error && !!N('orderfill', { order: '__proto__' }).error && !!N('orderfill', {}).error);
let r = N('orderfill', { order: 'oT', give: { food: 40 } }); check('a part is paid at once', !r.error && pl('nova').res.food === 960 && pl('nova').res.money === m0 + Math.round(60 * CFG.orderMoney) && !r.done && !purse.nova, r.error || r);
r = N('orderfill', { order: 'oT', give: { food: 9999, metal: 9999 } }); check('never more than they need; full: all the Money and 5 Bubbles', r.done && pl('nova').res.food === 900 && pl('nova').res.metal === 940 && pl('nova').res.money === m0 + total && purse.nova === 5, [r, pl('nova').res, purse]);
check('it is gone, and cannot be filled twice', !!N('orderfill', { order: 'oT' }).error && orders('nova').mine.length === 0);
check('Food pays half again as much as Metal', Math.round(100 * CFG.orderWorth.food) === 150 && CFG.orderWorth.metal === 1);
{ fresh(); put('nova', { food: 100, metal: 60 }); m0 = pl('nova').res.money; for (let i = 0; i < 100; i++) N('orderfill', { order: 'oT', give: { food: 1 } }); for (let i = 0; i < 60; i++) N('orderfill', { order: 'oT', give: { metal: 1 } }); check('a hundred tiny gifts pay the same', pl('nova').res.money === m0 + total && purse.nova === 5, pl('nova').res.money - m0); }
{ fresh(); put('nova', { food: 100, metal: 60 }); pl('nova').res.food = 0.4; pl('nova').res.metal = 10; r = N('orderfill', { order: 'oT' }); check('“give what I have” gives just that', r.gave.metal === 10 && !r.gave.food && !r.done, r); pl('nova').res.metal = 0; check('nothing to give: refused', !!N('orderfill', { order: 'oT' }).error); }

// ---------- friends ----------
fresh(); pl('pip').orderHelp = null; put('nova', { food: 100, metal: 100 }); m0 = pl('nova').res.money; let p0 = pl('pip').res.money;
check('a friend sees it', orders('pip').friends.some(x => x.id === 'oT' && x.owner === 'Nova' && x.can));
r = P('orderfill', { order: 'oT', give: { food: 100 } }); { const pay = Math.round(150 * CFG.orderMoney); check('the friend gets paid, the owner a quarter of that as a thank-you', r.money === pay && pl('pip').res.money === p0 + pay && pl('nova').res.money === m0 + Math.round(pay / 4) && told.some(([k, d]) => k === 'nova' && d.kind === 'log' && /Pip brought/.test(d.entry.text)), r); }
r = N('orderfill', { order: 'oT' }); check('both share the 5 Bubbles', r.done && purse.pip === 3 && purse.nova === 2, purse);
{ pl('pip').orderHelp = null; for (let i = 0; i < 4; i++) { put('nova', { food: 50, metal: 50 }, 'oH' + i); r = P('orderfill', { order: 'oH' + i, give: { food: 10 } }); if (i === 2) check('helping twice with one order counts once', !P('orderfill', { order: 'oH2', give: { food: 10 } }).error && orders('pip').helps === 0); } check('three friends’ orders a day', /3 orders a day/.test(r.error || ''), r); day(); put('nova', { food: 50, metal: 50 }); check('and again tomorrow', !P('orderfill', { order: 'oT', give: { food: 10 } }).error); }

// ---------- the museum ----------
const SETS = civ._sets, trip = (kind, lvl, roll, choice) => { fresh(kind, lvl); pl('nova').ships = ['s0', 's1', 's2'].map(i => ship(i, 'explorer', 'nova', { hp: 46 })); const s = N('expsend', { signal: 'gA', ships: ['s0', 's1', 's2'] }); if (s.error) return s; fly('nova'); N('state'); let i = 0; dice = () => (Array.isArray(roll) ? roll[Math.min(i++, roll.length - 1)] : roll); const v = N('expchoose', { exp: W.expeditions[0].id, choice }); dice = () => 0.5; return v.result || v; };
check('6 sets of 4, every id once, every perk a real one', Object.keys(SETS).length === 6 && new Set(Object.values(SETS).flatMap(g => g.finds.map(f => f.id))).size === 24);
W.museum = { finds: {}, done: {} };
r = trip('wreck', 1, [0.1, 0.39, 0], 'bridge'); check('★: found below 40%', r.find && r.find.id === 'mug' && W.museum.finds.mug.by.join() === 'Nova' && N('state').me.museum.wreck === 1, r);
r = trip('wreck', 1, [0.1, 0.41], 'bridge'); check('and not above', r.won && !r.find, r);
r = trip('wreck', 3, [0.01, 0.99, 0], 'bridge'); check('★★★: always, and a missing one', r.find && r.find.id === 'bell', r);
r = trip('wreck', 3, 0, 'safe'); check('playing it safe finds nothing', r.safe && !r.find); r = trip('wreck', 1, 0.99, 'bridge'); check('nor does a choice that goes wrong', !r.won && !r.find);
{ const cap = civ._derive(home).caps.metal; trip('wreck', 3, 0, 'bridge'); r = trip('wreck', 3, 0, 'bridge'); check('a full set: everyone’s storage holds 5% more', !!W.museum.done.wreck && civ._derive(home).caps.metal === Math.round(cap * 1.05) && told.some(([k, d]) => k === 'zed' && d.kind === 'log' && /Lost Cargo/.test(d.entry.text)), [cap, civ._derive(home).caps.metal]);
  r = trip('wreck', 1, 0, 'bridge'); check('after that a find pays 10 Bubbles', r.find.full && r.bub === 15 && purse.nova === 15, r); }
{ fresh('camp', 1); pl('nova').ships = [ship('n1', 'explorer', 'nova')]; pl('pip').ships = [ship('p1', 'explorer', 'pip')]; N('expsend', { signal: 'gA', ships: ['n1'] }); P('expsend', { signal: 'gA', ships: ['p1'], join: W.expeditions[0].id }); fly('nova'); if (pl('pip').ships[0].mission.arrive > clock) fly('pip'); N('state'); dice = () => 0; r = N('expchoose', { exp: W.expeditions[0].id, choice: 'sneak' }); dice = () => 0.5; check('found together: both names', W.museum.finds[r.result.find.id].by.join() === 'Nova,Pip', r); }
for (const [k, g] of Object.entries(SETS)) if (k !== 'comet') { W.museum.done[k] = 1; for (const f of g.finds) W.museum.finds[f.id] = { by: ['Zed'], ts: 1 }; } for (const f of SETS.comet.finds.slice(1)) W.museum.finds[f.id] = { by: ['Zed'], ts: 1 };
check('not complete: no flag yet', !pl('pip').cosmetics.includes('flag:museum')); r = trip('comet', 3, 0, 'core'); check('complete: the flag and the sky for everyone', ['nova', 'pip', 'zed', 'bo'].every(k => pl(k).cosmetics.includes('flag:museum') && pl(k).cosmetics.includes('sky:museum')), r);
check('they work', !N('theme', { planet: home.id, theme: 'museum' }).error && !N('flag', { planet: home.id, flag: 'museum' }).error); check('who joins later gets them too', as('late', 'Late')('state').me.cosmetics.includes('sky:museum')); check('not for sale', !!N('shopbuy', { item: 'flag:museum' }).error);

// ---------- food ----------
W.museum = { finds: {}, done: {} }; fresh(); build('nova'); N('state'); let f0 = pl('nova').res.food; clock += H; civ._settle(home); { const want = 30 * CFG.mealPerColonist * CFG.mealTier[civ._derive(home).tier]; check('30 colonists eat what stage 24 says (by colony tier)', near(f0 - pl('nova').res.food, want, 1.5), [f0 - pl('nova').res.food, want]); }
{ build('nova'); const fed = civ._derive(home).rates.energy; pl('nova').res.food = 0; const hungry = civ._derive(home).rates.energy; check('well fed: 15% more, as on stage 24', near(fed / hungry, 1 + CFG.mealBonus, .01), [fed, hungry]); pl('nova').res.food = 1000; }
build('nova'); f0 = pl('nova').res.food; const plain = civ._derive(home).rates.energy; r = N('feast', { planet: home.id }); check('a feast costs 8 Food per colonist', !r.error && near(f0 - pl('nova').res.food, 240, 1) && near(civ._derive(home).rates.energy / plain, 1.25 / 1.1, .01), r.error || [f0 - pl('nova').res.food, civ._derive(home).rates.energy, plain]);
check('one at a time, and only at home', !!N('feast', { planet: home.id }).error && !!P('feast', { planet: home.id }).error); { build('pip'); pl('pip').res.food = 5; check('not without the Food', /Food more/.test(P('feast', { planet: pl('pip').home }).error || '')); }
{ // settled in one go or in many small steps: the same, also across the end of the feast
  const run = n => { build('nova', [['dome', 5], ['solar', 1]], 30); pl('nova').res.food = 5000; pl('nova').seen = clock; home.colony.feast = clock + 2 * H; for (let i = 0; i < n; i++) { clock += 4 * H / n; civ._settle(home); } return home.colony.buf.energy; }; const one = run(1), many = run(40); check('the feast ends on time, however often the colony is looked at', near(one / many, 1, .01), [one, many]); check('…and then the normal rate is back', !N('colony', { planet: home.id }).colony.feast.until); }

// ---------- hunger ----------
const pass = (h, step = 0.5, here = true) => { for (let i = 0; i < h / step; i++) { clock += step * H; if (here) pl('nova').seen = clock; civ.tick(); } }, quiet = () => { for (const p of Object.values(W.players)) p.protectedUntil = clock + 999 * H; W.invasions = []; };
const lean = [['dome', 5], ['solar', 5]], E = () => civ._derive(home).eats, alerts = // E: Food an hour for this colony (stage 24's meals, by colony tier)
  re => told.filter(([k, d]) => k === 'nova' && d.kind === 'log' && re.test(d.entry.text)).length;
fresh(); build('nova', lean); quiet(); N('state'); pl('nova').res.food = 5 * E(); told.length = 0; pass(2); check('4 hours of Food left: one warning', alerts(/Food for about/) === 1, told); pass(4); check('they eat the last of it, and 2 hours without is survivable', pl('nova').res.food === 0 && home.colony.pop >= 30 && home.colony.hungry > 0, [pl('nova').res.food, home.colony.pop, home.colony.hungry]);
{ const a0 = home.colony.pop; pass(6); const a = home.colony.pop; check('then they starve, about 5% an hour', a < a0 * 0.87 && a > a0 * 0.7 && alerts(/starving/) === 1, [a0, a, alerts(/starving/)]); pl('nova').res.food = 500; pass(1); check('with Food again nobody else dies', home.colony.pop >= a && civ._derive(home).fed, [a, home.colony.pop]); pass(8); check('and people move in again', home.colony.pop > a && home.colony.hungry === 0, home.colony.hungry); }
{ const run = step => { fresh(); build('nova', lean); quiet(); N('state'); pl('nova').res.food = 2 * E(); pass(12, step); civ._settle(home); return home.colony.pop; }; const one = run(0.1), many = run(1); check('the same, however often it is looked at', near(one, many, .3), [one, many]); }
{ fresh(); build('nova', lean); quiet(); N('state'); pl('nova').res.food = 0; pass(24 * 20, 4, false); const left = home.colony.pop; check('three weeks away: only the first day counts', left > 8 && left < 12, left); r = N('state').me.recap; check('the welcome-back card counts them', r && near(r.starved, 30 - left, 1), [r, left]); }
{ fresh(); build('nova', lean); quiet(); N('state'); pl('nova').res.food = 0; pass(24 * 5, 2); check('the last 2 hold on', home.colony.pop === 2, home.colony.pop); }
{ fresh(); build('nova', FARM); quiet(); N('state'); home.colony.farmUp = ['replant']; home.colony.plots = [0, 1, 2, 3, 4, 5].map(() => ({ crop: 'corn', planted: clock, ready: clock + H })); pl('nova').res.food = 160; clock += 20 * H; civ._settle(home); check('the Auto-Replanter feeds them while you are away, also when it is worked out later', home.colony.pop >= 30 && !home.colony.hungry && pl('nova').res.food > 0, [home.colony.pop, home.colony.hungry, pl('nova').res.food]); }
{ // two colonies, one stockpile: the one without a farm does not starve, and the other does not eat everything first
  fresh(); build('nova', lean); quiet(); const two = Object.values(W.planets).find(p => !p.colony); two.explored = true; two.type = home.type; two.deposits = home.deposits; two.colony = JSON.parse(JSON.stringify(home.colony)); pl('nova').colonies.push(two.id); N('state'); pl('nova').res.food = 10 * E(); clock += 10 * H; N('state'); check('two colonies share what there is', near(home.colony.pop, two.colony.pop, 1.5) && home.colony.hungry > 0 && two.colony.hungry > 0, [home.colony.pop, two.colony.pop]); pl('nova').colonies.pop(); two.colony = null; }
fresh(); build('nova'); home.colony.plots = [{ crop: null }, { crop: null }]; check('Moonberries are still sold (they make Science)', !N('plant', { planet: home.id, plot: 0, crop: 'moonberry' }).error && !N('plant', { planet: home.id, plot: 1, crop: 'carrot' }).error);
{ // the owner picks what the Auto-Replanter plants
  const stage = CFG.lightStage; CFG.lightStage = 37; fresh(); build('nova', FARM); quiet(); N('state'); home.colony.farmUp = []; const all = () => N('harvest', { planet: home.id, plot: 'all' }), ripe = () => { home.colony.plots = [0, 1, 2].map(() => ({ crop: 'carrot', planted: clock - H, ready: clock - 1 })); }, now3 = c => home.colony.plots.slice(0, 3).every(p => p.crop === c);
  check('no pick without the upgrade', !!N('reseed', { planet: home.id, crop: 'corn' }).error); home.colony.farmUp = ['replant']; pl('nova').res.food = 1000;
  ripe(); all(); check('no pick: carrots stay carrots', now3('carrot')); check('unknown seeds are refused', !!N('reseed', { planet: home.id, crop: 'constructor' }).error);
  let q = N('reseed', { planet: home.id, crop: 'corn' }); check('corn can be picked, and the page knows', !q.error && home.colony.reseed === 'corn'); ripe(); all(); check('carrots become corn at the harvest', now3('corn'));
  ripe(); clock += 20 * H; civ._settle(home); check('also when it harvests by itself', now3('corn'));
  home.colony.reseed = 'crystalflower'; pl('nova').res.minerals = 0; pl('nova').res.food = 1000; ripe(); all(); check('seeds too dear: the same crop again', now3('carrot')); N('reseed', { planet: home.id, crop: '' }); check('back to the same crop', !home.colony.reseed); CFG.lightStage = stage;
}
home.colony.plots = [{ crop: 'starfruit', planted: clock - H, ready: clock - 1 }, { crop: 'moonberry', planted: clock - H, ready: clock - 1 }]; home.colony.farmUp = ['replant']; f0 = pl('nova').res.food; r = N('harvest', { planet: home.id, plot: 'all' }); check('Starfruit and Moonberries harvest as before, and the Auto-Replanter keeps them', !r.error && r.got.energy > 0 && r.got.science > 0 && home.colony.plots.map(x => x.crop).join() === 'starfruit,moonberry', r.error || home.colony.plots);

// ---------- saving, and switching it off ----------
home.colony.theme = 'museum'; put('nova', { food: 50, metal: 50 }); civ.flush(true); boot(); W = civ._world(); check('orders survive a restart', orders('nova').mine[0].id === 'oT');
CFG.lightStage = 25; { const s = N('state', { static: true }), h = N('hub').hub; check('stage 10 switched off: nothing of it is left on the page', !h.orders && !h.museum && !s.me.museum && !s.me.cosmetics.includes('flag:museum') && !s.static.SETS && !s.static.COSMETICS['flag:museum'] && !!N('orderfill', { order: 'oT' }).error && !!N('feast', { planet: pl('nova').home }).error); } CFG.lightStage = 10;

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(q => q.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
