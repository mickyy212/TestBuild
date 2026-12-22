// Stage 20: the living market (traders, news, rallies and panics, price impact, sell orders, rumours about real news, business levels,
// backers and cuts), goods prices that move, Money in upgrades and expeditions. Rules only. Screens: ui-live-test.js.
process.env.AEROCHAT_LIGHT_STAGE = '20';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civlive');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
let roll = 0.5; civ._setRand(() => roll);
const A = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), B = (t, d = {}) => civ.api('orin', 'Orin', { type: 'civ.' + t, ...d });
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'crystal', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, ha = pa.home, hb = pb.home, E = civ._exch();
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
for (const p of [pa, pb]) Object.assign(p.res, { money: 1e6, metal: 1e6, food: 1e6, energy: 1e6, minerals: 1e6, crystal: 1e5 });
const X = () => A('hub').hub.exchange, quiet = () => { for (const id of [ha, hb]) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const hours = h => { clock += h * H; quiet(); civ.tick(); }, near = (a, b, d = 1) => Math.abs(a - b) <= d;

// the planets and their traders
civ.tick(); let x = X();
check('three trading planets are open from the start', x.cols.length === 3 && x.cols.every(c => x.mk.cities[c.planet].port && c.tick) && x.biz.length === 13, x.cols.length);
check('with traders on each', x.mk.traders === 3 * CFG.mkTraders);
A('bizstart', { planet: ha, name: 'Rusty Comet', kind: 'cantina', target: 'port32' });
let rc = Object.values(E.biz).find(b => b.name === 'Rusty Comet');
check('a business brings traders to its planet', X().mk.traders === 4 * CFG.mkTraders && !!E.mk.c[ha]);
A('bizstart', { planet: ha, name: 'Nova Yards', kind: 'yard', target: 'port33' });
check('a second one is traded too, and the planet gets its ticker', E.mk.T.filter(t => t.c === ha).every(t => t.h.length === 2 && t.r.length === 2) && !!X().cols.find(c => c.planet === ha).tick);
// market days
const d0 = E.mk.d, p0 = E.biz.port10.price; hours(CFG.mkHours);
check('a market day every mkHours', E.mk.d === d0 + 1 && E.biz.port10.price !== p0);
check('the same day gives the same prices, whenever it is worked out', (() => { const snap = JSON.stringify(W.exch); civ._mkStep(); const a = JSON.stringify(W.exch.biz); for (const k of Object.keys(E)) delete E[k]; Object.assign(E, JSON.parse(snap)); civ._mkStep(); const b = JSON.stringify(W.exch.biz); for (const k of Object.keys(E)) delete E[k]; Object.assign(E, JSON.parse(snap)); return a === b; })());
const biz = id => E.biz[id]; rc = E.biz[rc.id]; // the check above swapped in copies
// price impact
let b = biz('port11'), px = b.price, m0 = pa.res.money, r = A('extrade', { biz: b.id, n: 200 });
check('buying costs more than the shown price, and lifts it', !r.error && m0 - pa.res.money > 200 * px && b.price > px * 1.01, r.error);
const put = m0 - pa.res.money; m0 = pa.res.money; r = A('extrade', { biz: b.id, n: 200, sell: true });
check('straight back out is always a loss', !r.error && pa.res.money - m0 < put * 0.98 && near(b.price, px, px * 0.01), [put, pa.res.money - m0]);
const two = () => { const a0 = pa.res.money + pb.res.money; A('extrade', { biz: b.id, n: 150 }); B('extrade', { biz: b.id, n: 150 }); A('extrade', { biz: b.id, n: 150, sell: true }); B('extrade', { biz: b.id, n: 150, sell: true }); return pa.res.money + pb.res.money - a0; };
check('two friends can’t pump a price for profit', two() < 0);
check('a Co-owner can’t buy cheap and sell dear: no discount in the living market', (() => { A('extrade', { biz: b.id, n: 700 }); const a0 = pa.res.money; A('extrade', { biz: b.id, n: 50 }); A('extrade', { biz: b.id, n: 50, sell: true }); const d = pa.res.money - a0; A('extrade', { biz: b.id, n: 700, sell: true }); return d < 0; })());
check('a cap on each planet', /cap on Haven Port/.test(A('extrade', { biz: b.id, n: 3000 }).error || ''));
// buy max and sell max
{
  const before = { ...pa.res }, held = pa.ex.held.port12 || 0;
  let r = A('extrade', { biz: 'port12', max: true }); const got = (pa.ex.held.port12 || 0) - held;
  check('buy max buys as many as allowed', !r.error && got > 0 && pa.res.money >= 0 && !!A('extrade', { biz: 'port12', n: Math.max(2, Math.ceil(got / 100)) }).error, [r.error, got]);
  r = A('extrade', { biz: 'port12', max: true, sell: true });
  check('sell max sells everything held', !r.error && !pa.ex.held.port12, r.error);
  check('sell max with nothing held says so', /no shares/.test(A('extrade', { biz: 'port12', max: true, sell: true }).error || ''));
  pa.res.money = 0; check('buy max with no Money says so', /can’t buy any more/.test(A('extrade', { biz: 'port12', max: true }).error || ''));
  Object.assign(pa.res, before);
}

// a whole planet
const all = [0, 1, 2, 3, 4].map(i => biz('port1' + i).price); m0 = pa.res.money; r = A('extrade', { col: 'port1', n: 100 });
check('a whole planet: every business there goes up', !r.error && pa.ex.cs.port1 === 100 && all.every((v, i) => biz('port1' + i).price > v), r.error);
A('extrade', { col: 'port1', n: 100, sell: true }); check('and out again', !pa.ex.cs.port1);
// sell orders, also while away
A('extrade', { biz: b.id, n: 50 });
check('a sell order must be under the price', /under today/.test(A('exstop', { biz: b.id, at: 400 }).error || '') && !A('exstop', { biz: b.id, at: Math.round(b.price * 0.8) }).error);
m0 = pa.res.money; b.price = b.base = 40; hours(CFG.mkHours);
check('it sells everything once the price is there', !pa.ex.held[b.id] && pa.res.money > m0 && !pa.ex.stop[b.id]);
// takings, levels, backers, cuts
const take = () => X().biz.find(z => z.id === rc.id).take, t1 = take();
check('takings follow the price', near(t1, CFG.bizTake * rc.price / 100, 2));
m0 = pa.res.money; r = A('bizgrow', { biz: rc.id });
check('Money takes a business up a level', !r.error && rc.lvl === 2 && m0 - pa.res.money === CFG.bizGrow && near(take(), t1 * (1 + CFG.bizGrowTake), 3), r.error);
check('only your own', /isn’t your business/.test(B('bizgrow', { biz: rc.id }).error || ''));
for (let i = 0; i < 3; i++) A('bizgrow', { biz: rc.id }); check('up to the top level', rc.lvl === CFG.bizLevels && /top level/.test(A('bizgrow', { biz: rc.id }).error || ''));
const t2 = take(); pb.ex.held[rc.id] = Math.ceil(CFG.bizTiers[1] / rc.price) + 5;
check('other players’ shares lift the takings', take() > t2 * 1.2);
pb.ex.held[rc.id] = 1e5; check('at most bizBackMax', near(take(), t2 * (1 + CFG.bizBackMax), 3));
pb.ex.held[rc.id] = Math.ceil(CFG.bizTiers[1] / rc.price) + 60; const pay0 = pb.ex.life.pay; E.warNext = 1e9; hours(24);
check('a Partner gets a cut every day', pb.ex.life.pay > pay0, [pay0, pb.ex.life.pay]);
// rumours are about real news
pa.ex.savvy = 95; roll = 0; E.mk.Q.push({ d: E.mk.d + 3, c: 'port2', i: 1, m: 1.2 }); const first = E.mk.Q.filter(q => q.d - E.mk.d <= CFG.mkReach[5])[0]; r = A('extalk');
check('a true rumour is about planned news, with its size at high Savvy', r.rumour.truth && r.rumour.md === first.d && /in about \d+ h: (up|down) \d+%/.test(r.rumour.text), r.rumour || r.error);
for (let i = 0; i < 4; i++) hours(CFG.mkHours); check('and it comes true', pa.ex.rum.find(z => z.md === first.d).right === true);
roll = 0.999; pa.ex.savvy = 15; pa.ex.talk = [-1, 0]; r = A('extalk'); check('a false one is told the same way', r.rumour && !r.rumour.truth && r.rumour.md > E.mk.d, r); roll = 0.5;
// a raid
const rp = rc.price; civ._exRaid(ha, false); check('a lost raid hits the planet’s businesses at once', near(rc.price, rp * (1 - CFG.bizRaidLoss), 0.05));
// a year of it: news, rallies, panics, prices in bounds
const seen = {}; let lo = 1e9, hi = 0; for (let i = 0; i < 800; i++) { civ._mkStep(); for (const f of E.feed.slice(0, 8)) { if (/Rally on/.test(f.text)) seen.rally = 1; if (/Panic on/.test(f.text)) seen.panic = 1; if (/Rivals gain/.test(f.text)) seen.rival = 1; if (/BREAKING/.test(f.text)) seen.shock = 1; } for (const z of Object.values(E.biz)) { lo = Math.min(lo, z.price); hi = Math.max(hi, z.price); } }
check('rallies, panics, rivals and frontier news all happen', seen.rally && seen.panic && seen.rival && seen.shock, seen);
check('prices stay in bounds and nobody owes Money', lo >= CFG.bizMin && hi <= CFG.bizTop && E.mk.T.every(t => t.g >= 0 && t.R >= 0 && t.h.every(v => v >= 0) && t.r.every(v => v >= 0)) && Object.values(E.mk.c).every(c => c.cash > -1e4), [lo, hi]);
const kb = JSON.stringify(W.exch).length / 1024; check('the save stays small', kb < 90, kb);
check('a very long stop is caught up in a blink', (() => { const t0 = process.hrtime.bigint(); clock += 400 * DAY; quiet(); civ.tick(); return Number(process.hrtime.bigint() - t0) / 1e6 < 3000; })());
// goods
const it = res => A('state').me.market.items.find(i => i.res === res), g0 = it('science');
check('crystal is on the market, titanium isn’t', !!it('crystal') && !it('titanium'));
A('market', { res: 'science' }); const g1 = it('science');
check('buying a lot lifts its price', near(g1.price, Math.round(g0.usual * (1 + CFG.goodsStep / 3)), 1), [g0.price, g1.price]);
check('for everybody', B('state').me.market.items.find(i => i.res === 'science').price === g1.price);
clock += 24 * H; quiet(); check('it drifts home', it('science').price < g1.price);
W.goods.metal = { f: CFG.goodsTop, t: clock }; A('market', { res: 'metal' }); check('never over the top', it('metal').price <= CFG.market.metal[1] * CFG.goodsTop);
check('selling at the top pays less than buying at the bottom', CFG.marketSell * CFG.goodsTop < CFG.goodsLow);
m0 = it('energy').price; A('market', { res: 'energy', sell: true }); check('selling lowers it', it('energy').price < m0);
// Money in upgrades
check('upper building levels take Money too', !civ._buildCost({ metal: 50 }, CFG.buildMoneyFrom - 1).money && civ._buildCost({ metal: 50 }, CFG.buildMoneyFrom).money > 0);
// expeditions
const fares = () => A('state').me.fares, ship = (id, cls) => ({ id, cls, name: id, lvl: 1, hp: 999, hpT: clock, at: ha, owner: 'nova', mission: null, paint: 'aqua' });
check('the first trip is free', fares().explore === 0);
pa.ships = [ship('E1', 'explorer'), ship('E2', 'explorer'), ship('P1', 'colony')]; pa.tech.push('scanners');
const home = W.planets[ha], dist = p => Math.hypot(p.x - home.x, p.y - home.y), far = Object.values(W.planets).filter(p => !p.explored && !p.colony).sort((p, q) => dist(p) - dist(q));
r = A('send', { ship: 'E1', mission: 'explore', planet: far[0].id }); check('it flies', !r.error && fares().explore === CFG.tripFirst, r.error);
m0 = pa.res.money; r = A('send', { ship: 'E2', mission: 'explore', planet: far[1].id }); check('the second costs tripFirst, the next one more', !r.error && m0 - pa.res.money === CFG.tripFirst && fares().explore === Math.round(CFG.tripFirst * CFG.tripGrow), r.error);
pa.trips = 99; check('never over tripMax', fares().explore === CFG.tripMax);
const land = far[2]; land.explored = true; m0 = pa.res.money; r = A('send', { ship: 'P1', mission: 'colonize', planet: land.id });
check('a second colony costs landCost', !r.error && m0 - pa.res.money === CFG.landCost[1], r.error);
land.colony = { ...home.colony, owner: 'orin', ownerName: 'Orin', buildings: [], plots: [] }; pb.colonies.push(land.id); const ms = pa.ships.find(s => s.id === 'P1').mission; m0 = pa.res.money; clock = ms.arrive + 1000; quiet(); civ.tick();
check('paid back if it can’t land', pa.res.money - m0 >= CFG.landCost[1], pa.res.money - m0);
pa.res.money = 10; pa.ships.push(ship('P2', 'colony')); const l2 = far[3]; l2.explored = true; check('no Money, no landing', /costs/.test(A('send', { ship: 'P2', mission: 'colonize', planet: l2.id }).error || ''));
// the stage switch
CFG.lightStage = 19; check('stage 19: none of it', /Unknown request/.test(A('bizgrow', { biz: rc.id }).error || '') && !A('state').me.fares && !A('state').me.market.items.some(i => i.res === 'crystal'));
CFG.lightStage = 20;
for (const l of results) console.log(l);
const bad = results.filter(l => l.startsWith('FAIL')).length; console.log(`${results.length - bad} passed, ${bad} failed`);
fs.rmSync(DATA, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
