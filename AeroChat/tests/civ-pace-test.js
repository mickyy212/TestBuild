// Stage 25: exploring and settling take time (the first planet is quick), and the Market buys any amount at one set rate. Rules only.
process.env.AEROCHAT_LIGHT_STAGE = '25';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civpace');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, MIN = 60000; let clock = new Date(2026, 11, 21, 12).getTime(); const realNow = Date.now; Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5);
const api = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), N = api('nova', 'Nova'), O = api('orin', 'Orin');
N('found', { ptype: 'lush', name: 'Novaville' }); O('found', { ptype: 'crystal', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, po = W.players.orin, home = W.planets[pn.home]; W.nextEventAt = clock + 9999 * H;
const rich = p => Object.assign(p.res, { food: 1e6, metal: 1e6, minerals: 1e6, energy: 1e6, money: 1e6, science: 1e6, crystal: 1e5, quantum: 1e5, alientech: 1e4 }); rich(pn); rich(po);
const quiet = () => { W.invasions = []; for (const id in W.planets) if (W.planets[id].colony) W.planets[id].colony.lastInv = clock; pn.seen = po.seen = clock; };
const ship = (i, cls, p = pn) => ({ id: 's' + i, cls, name: cls + i, lvl: 1, hp: 100, hpT: clock, at: p.home, owner: p === pn ? 'nova' : 'orin', mission: null });
const D = p => Math.hypot(p.x - home.x, p.y - home.y), free = Object.values(W.planets).filter(p => !p.explored && !p.colony).sort((a, b) => D(a) - D(b)), far = free[free.length - 1];
const trip = (i, p = pn) => { const m = p.ships.find(s => s.id === 's' + i).mission; return m && { go: (m.arrive - m.depart) / MIN, back: (m.back - m.arrive) / MIN, fly: ((m.there || m.arrive) - m.depart) / MIN }; };
pn.tech = ['deepspace', 'terraform'];

// ---------- exploring ----------
pn.ships = [1, 2, 3].map(i => ship(i, 'explorer'));
const go = (i, p, mission = 'explore') => N('send', { ship: 's' + i, mission, planet: p.id });
let r = go(1, far), t = trip(1); check('the first trip is only the flight, even a far one', !r.error && t.go < 60 && t.go === t.fly, t);
r = go(2, free[0]); t = trip(2); check('the second trip surveys, also nearby', !r.error && t.go - t.fly >= CFG.surveyBase && t.go < 5 * 60, [D(free[0]), t]);
check('the way back is only the flight', Math.abs(t.back - t.fly) < 0.01, t);
r = go(3, free[1]); check('a third ship has to wait', /2 planets at once/.test(r.error || '') && !pn.ships[2].mission, r.error);
clock += 61 * MIN; quiet(); N('state'); const f = free[free.length - 2]; r = go(3, f); t = trip(3);
check('a far planet takes hours', !r.error && Math.abs(t.go - t.fly - CFG.surveyBase - (D(f) - CFG.surveyFrom) * CFG.surveyPer) < 0.1 && t.go > 6 * 60, [D(f), t]);
const there = N('map'); check('a surveying ship waits at the planet', (clock += 60 * MIN, quiet(), r = N('map').traffic || N('map').map.traffic, r.some(x => x.id === 's3' && x.pos.x === f.x && x.pos.y === f.y)), r);

// ---------- settling ----------
clock += 99 * H; quiet(); N('state'); for (const p of free) p.explored = true;
const pods = []; for (let n = 1; n <= 3; n++) {
  pn.ships = [ship(10, 'colony'), ship(11, 'colony')]; rich(pn); r = go(10, free[n], 'colonize'); t = trip(10); pods.push(r.error || Math.round((t.go - t.fly) / 60));
  if (n === 2) {
    check('one pod at a time', /one planet at a time/.test(go(11, free[9], 'colonize').error || '') && !pn.ships[1].mission);
    po.ships = [ship(20, 'colony', po)]; check('nobody else can land on a planet being settled', /already settling/.test(O('send', { ship: 's20', mission: 'colonize', planet: free[n].id }).error || '') && !po.ships[0].mission);
    check('the pod isn’t down before its time', (clock += 11 * H, quiet(), N('state'), pn.colonies.length === 2));
  }
  clock += 40 * H; quiet(); N('state');
}
check('the first landing is quick, then 12 and 24 hours', JSON.stringify(pods.slice(0, 3)) === '[0,12,24]', pods);
check('every pod landed', pn.colonies.length === 4, pn.colonies);

// ---------- selling ----------
const it = r => N('state').me.market.items.find(x => x.res === r), refill = () => { delete pn.mkt; delete W.goods; rich(pn); }, sell = (res, n) => { const m0 = pn.res.money, r = N('market', { res, sell: true, n }); return r.error || Math.round(pn.res.money - m0); };
refill(); const small = sell('metal', 100); refill(); const big = sell('metal', 1000);
check('1,000 metal pays 10 times what 100 does', small === 32 && big === 320, [small, big]);
refill(); const i0 = it('metal'); r = N('market', { res: 'metal', sell: true, n: 1234 }); check('any amount, at the rate on the page', r.sold === 1234 && r.money === Math.floor(1234 * i0.rate), [r.error, r.money]);
refill(); r = N('market', { res: 'metal', sell: true }); check('no amount still means one lot', r.sold === CFG.market.metal[0], r.error);
refill(); const max = it('metal').sellMax; check('the Market takes as much as before', max === CFG.market.metal[0] * CFG.market.metal[2], max);
check('not more than that', /takes/.test(sell('metal', max + 1)) && sell('metal', max) > 0 && /can’t take more/.test(sell('metal', 10)));
clock += 24 * H; quiet(); check('it takes more again a day later', it('metal').sellMax === max, it('metal').sellMax);
refill(); check('odd amounts are refused', ['x', -5, 0, 1.5, 1e300, null, NaN, '1e400'].every(n => typeof sell('metal', n) === 'string') && typeof sell('metal', 1) === 'string', 'one slipped through');
refill(); pn.res.metal = 50; check('not more than you have', /don’t have/.test(sell('metal', 51)) && pn.res.metal === 50);
refill(); let sum = 0; for (let i = 0; i < 50; i++) sum += sell('metal', 100); refill(); check('splitting a sale never pays more', sum <= sell('metal', 5000), sum);
check('buying is still by the lot', (refill(), !N('market', { res: 'metal' }).error) && pn.res.metal === 1e6 + CFG.market.metal[0]);

// ---------- stage 24 ----------
CFG.lightStage = 24; refill(); pn.ships = [1, 2, 3].map(i => ship(i, 'explorer')); for (const p of free) if (!p.colony) p.explored = false;
const left = free.filter(p => !p.colony).slice(-3); r = left.map((p, i) => go(i + 1, p).error); check('at stage 24: three trips, all quick', r.every(x => !x) && [1, 2, 3].every(i => trip(i).go < 60), r);
check('…and the Market sells by the lot', N('market', { res: 'metal', sell: true, n: 5 }) && pn.res.metal === 1e6 - CFG.market.metal[0] && !('rate' in it('metal')));

Date.now = realNow; civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
