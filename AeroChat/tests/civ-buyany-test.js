// Stage 29: buying any amount at the Galaxy Market, the way stage 25 sells any amount (MARKET-BUY-ANY.md).
// Checks the price per piece, rounding up, the allowance in pieces, price moves, Alien Tech, no loop with selling, and stage 28 without it. Rules only.
process.env.AEROCHAT_LIGHT_STAGE = '29';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civbuyany');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000; let clock = new Date(2026, 11, 22, 12).getTime(); const realNow = Date.now; Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova; W.nextEventAt = clock + 9999 * H;
const rich = () => Object.assign(pn.res, { food: 1e6, metal: 1e6, minerals: 1e6, energy: 1e6, money: 1e6, science: 1e6, quantum: 1e5, alientech: 1e4 });
const quiet = () => { W.invasions = []; for (const id in W.planets) if (W.planets[id].colony) W.planets[id].colony.lastInv = clock; pn.seen = clock; };
const it = r => N('state').me.market.items.find(x => x.res === r), refill = () => { delete pn.mkt; delete W.goods; rich(); };
const buy = (res, n) => { const m0 = pn.res.money, r0 = pn.res[res], r = N('market', { res, n }); return r.error || { cost: Math.round(m0 - pn.res.money), got: Math.round(pn.res[res] - r0) }; };
const sell = (res, n) => { const m0 = pn.res.money, r = N('market', { res, sell: true, n }); return r.error || Math.round(pn.res.money - m0); };
const [amt, price, perDay] = CFG.market.metal;

// ---------- the price ----------
refill(); const i0 = it('metal'); check('the page gives a price for one piece and how much it sells', i0.buyRate === price / amt && i0.buyMax === amt * perDay, [i0.buyRate, i0.buyMax]);
refill(); const small = buy('metal', 100); refill(); const big = buy('metal', 1000);
check('1,000 metal costs 10 times what 100 does', small.cost === 80 && big.cost === 800 && small.got === 100 && big.got === 1000, [small, big]);
refill(); let r = N('market', { res: 'metal', n: 1234 }); check('any amount, at the price on the page, rounded up', r.bought === 1234 && r.money === Math.ceil(1234 * i0.buyRate), [r.error, r.money]);
refill(); r = N('market', { res: 'metal' }); check('no amount still means one lot, at the lot’s price', r.bought === amt && r.money === price, [r.error, r.money]);
refill(); check('a tiny buy still costs at least 1 Money', buy('metal', 1).cost === 1);
const [qa, qp] = CFG.market.quantum; refill(); check('a few Quantum Cores cost their share of the lot', buy('quantum', 3).cost === Math.ceil(3 * qp / qa), buy('quantum', 3));

// ---------- how much ----------
refill(); const max = it('metal').buyMax; check('not more than the lots left, counted in pieces', /sells you/.test(buy('metal', max + 1)) && buy('metal', max).got === max && /left to buy/.test(buy('metal', 10)));
check('the lots left go down by the part of a lot bought', (refill(), buy('metal', 2500), it('metal').buyMax === max - 2500 && it('metal').buyLeft === perDay - 3), it('metal'));
clock += 24 * H; quiet(); check('a day later it has a day’s lots more', it('metal').buyMax === max - 2500 + amt * perDay, it('metal').buyMax);
refill(); check('odd amounts are refused', ['x', -5, 0, 1.5, 1e300, null, NaN, '1e400'].every(n => typeof buy('metal', n) === 'string') && pn.res.money === 1e6, 'one slipped through');
refill(); pn.res.money = 50; check('not more than you can pay', /costs 🪙/.test(buy('metal', 100)) && pn.res.money === 50 && pn.res.metal === 1e6);
refill(); check('Alien Tech still can’t be bought', /can’t be bought/.test(buy('alientech', 1)) && !('buyRate' in it('alientech')) && it('alientech').noBuy);

// ---------- never cheaper in pieces ----------
refill(); let sum = 0; for (let i = 0; i < 50; i++) sum += buy('metal', 100).cost; refill(); const once = buy('metal', 5000).cost;
check('splitting a buy never costs less', sum >= once, [sum, once]);
refill(); sum = 0; for (let i = 0; i < 20; i++) sum += buy('quantum', 1).cost; refill(); check('…not even one piece at a time', sum >= buy('quantum', 20).cost, sum);
refill(); buy('metal', 500); const f1 = it('metal').buyRate; refill(); buy('metal', 1000); const f2 = it('metal').buyRate;
check('buying lifts the price by the part of a lot bought', f1 > i0.buyRate && f2 > f1 && Math.abs((f1 / i0.buyRate) ** 2 - f2 / i0.buyRate) < 1e-6, [i0.buyRate, f1, f2]);
refill(); buy('metal', 1000); const lot = it('metal').buyRate; refill(); for (let i = 0; i < 10; i++) buy('metal', 100);
check('ten small buys lift it as much as one lot', Math.abs(it('metal').buyRate - lot) < 1e-6, [it('metal').buyRate, lot]);

// ---------- no loop with selling ----------
check('a piece always costs more than selling it pays, even with the best Trading Post', CFG.marketSell * (1 + CFG.goodsStep) < 1 - CFG.perkMax);
refill(); const m0 = pn.res.money, met0 = pn.res.metal; for (let i = 0; i < 30; i++) { buy('metal', 700); sell('metal', 700); }
check('buying and selling over and over only loses Money', pn.res.money < m0 && pn.res.metal === met0, [pn.res.money - m0]);
refill(); W.exch = W.exch || {}; W.exch.biz = W.exch.biz || {}; W.exch.biz.zz = { id: 'zz', kind: 'post', owner: 'nova', planet: pn.home, lvl: 1 };
const withPost = it('metal'); delete W.exch.biz.zz;
check('a Trading Post of yours makes every piece cheaper', withPost.buyRate < i0.buyRate && withPost.buyRate > i0.rate, [withPost.buyRate, i0.buyRate]);

// ---------- what's new ----------
{ const BA = NEWS.find(e => e.id === 'buyany-1'); check('a What’s new note about it (stage 30 put its own on top)', !!BA && /any amount/i.test(BA.title) && BA.points.length >= 2); }

// ---------- stage 28 ----------
CFG.lightStage = 28; refill(); r = N('market', { res: 'metal', n: 5 });
check('at stage 28: buying is still by the lot', !r.error && pn.res.metal === 1e6 + amt && pn.res.money === 1e6 - price && !('buyRate' in it('metal')), [r.error]);
check('…and selling any amount still works', sell('metal', 100) === 32);

Date.now = realNow; civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
