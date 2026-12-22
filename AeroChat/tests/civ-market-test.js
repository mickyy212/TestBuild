// Stage 16 (ULTRALIGHT-UPDATE.md): the Galaxy Market. Money buys one lot of a resource at a time, at prices from CFG.market,
// a few lots a day that pile up for marketDays days. Selling gives back marketSell of the price. Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '16';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civmarket');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
const CFG = civ._cfg;
check('before a home colony there is no market', !N('state').me.market && /home colony/.test(N('market', { res: 'metal' }).error || ''));
N('found', { ptype: 'lush', name: 'Novaville' });
const W = civ._world(), pn = W.players.nova;
W.nextEventAt = clock + 9999 * H;
const mk = () => N('state').me.market, item = r => mk().items.find(i => i.res === r);

check('every lot, price and daily number is in the rule book', JSON.stringify(N('state', { static: true }).static.MARKET.items) === JSON.stringify(CFG.market));
check('the market lists what the rule book trades: not Money, Crystal or Titanium', mk().items.map(i => i.res).sort().join() === Object.keys(CFG.market).sort().join() && !CFG.market.money && !CFG.market.crystal && !CFG.market.titanium);
check('Crystal and Titanium can’t be bought', /doesn’t trade/.test(N('market', { res: 'titanium' }).error || ''));
check('selling pays marketSell of the price, always less than buying', mk().items.every(i => i.sell === Math.round(i.price * CFG.marketSell) && i.sell < i.price));
check('a new player starts with one day of lots', mk().items.every(i => i.buyLeft === i.perDay && i.sellLeft === i.perDay));

// buying
pn.res.money = 100000; const [amt, price, perDay] = CFG.market.quantum, q0 = pn.res.quantum || 0;
let r = N('market', { res: 'quantum' });
check('a lot costs its price and gives its amount', !r.error && pn.res.money === 100000 - price && pn.res.quantum === q0 + amt, r.error);
check('and one lot fewer is left', item('quantum').buyLeft === perDay - 1);
for (let i = 1; i < perDay; i++) N('market', { res: 'quantum' });
r = N('market', { res: 'quantum' });
check('when none are left it says when the next one comes', /No Quantum Fragments left to buy.*about \d+ h/.test(r.error || ''), r.error);
check('the screen shows when the next lot comes', item('quantum').buyNext > clock && item('quantum').buyNext <= clock + Math.ceil(DAY / perDay) + 1000);
pn.res.money = 10;
check('not without the Money', /costs 🪙/.test(N('market', { res: 'metal' }).error || ''));
check('nothing outside the list', /doesn’t trade/.test(N('market', { res: 'money' }).error || '') && /doesn’t trade/.test(N('market', { res: 'toString' }).error || ''));

// lots come back and pile up
clock += DAY / perDay + 1000;
check('lots come back at the daily rate', item('quantum').buyLeft === 1);
clock += 10 * DAY;
check(`and pile up to ${CFG.marketDays} days' worth, no more`, mk().items.every(i => i.buyLeft === i.perDay * CFG.marketDays && i.buyNext === null));

// food over the food limit, like gifts
pn.res.money = 100000; pn.res.food = N('state').me.foodCap;
r = N('market', { res: 'food' });
check('bought food may go over the food limit', !r.error && pn.res.food === N('state').me.foodCap + CFG.market.food[0]);

// selling
const m0 = pn.res.money; pn.res.metal = 2500;
r = N('market', { res: 'metal', sell: true });
check('selling a lot gives Money back', !r.error && pn.res.metal === 1500 && pn.res.money === m0 + Math.round(CFG.market.metal[1] * CFG.marketSell));
pn.res.metal = 500;
check('only whole lots can be sold', /whole lot/.test(N('market', { res: 'metal', sell: true }).error || ''));
check('selling has its own lots', item('metal').sellLeft === CFG.market.metal[2] * CFG.marketDays - 1 && item('metal').buyLeft === CFG.market.metal[2] * CFG.marketDays);
check('buying then selling the same lot always loses Money', Object.values(CFG.market).every(([, p]) => Math.round(p * CFG.marketSell) < p));

// stages
CFG.lightStage = 15;
check('stage 15: no market', !N('state').me.market && /Unknown/.test(N('market', { res: 'metal' }).error || '') && !N('state', { static: true }).static.MARKET);
CFG.lightStage = 16;

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
const failed = results.filter(x => x.startsWith('FAIL'));
console.log(results.join('\n'));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
