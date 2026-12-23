// Stage 37 (BLOCK-3.md): every player's business has 100 shares, and each pays its holder every day, the owner too. Moving old holdings over,
// limits, payday, 20% against 40%, the slow price moves, upgrades, buying back, and CEO offers for any resource. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '36';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civshares');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const UI = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin'), C = P('vex', 'Vex');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' }); C('found', { ptype: 'lush', name: 'Vexhold' });
const CFG = civ._cfg, W = civ._world(), E = civ._exch(), pl = k => W.planets[W.players[k].home];
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const rich = p => Object.assign(p.res, { money: 1e8, metal: 1e8, food: 1e5, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
const setB = (p, list) => { p.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); p.colony.t = clock; p.colony.nextB = list.length; };
const lush = [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]];
for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = [];
const X = (f = A) => f('hub').hub.exchange, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id;
for (const k of ['nova', 'orin', 'vex']) { rich(W.players[k]); setB(pl(k), lush); pl(k).colony.pop = 60; }
civ.tick();
A('bizstart', { planet: pl('nova').id, name: 'Nova Labs', kind: 'lab', target: ai() });
const za = Object.values(E.biz).find(b => b.name === 'Nova Labs');
const S = k => W.players[k], U = 10, held = k => (S(k).ex.held[za.id] || 0) / U, mine = (f = A) => X(f).biz.find(b => b.id === za.id), near = (a, b, e = 1) => Math.abs(a - b) <= e;
X(A); X(B); X(C);

// ---------- old holdings become company shares ----------
za.price = 100; S('orin').ex.held[za.id] = 1204; S('vex').ex.held[za.id] = 803; S('nova').ex.held[za.id] = 7; // more than 1,000 of the market's shares in all
{ const m = k => S(k).res.money, a = m('orin'), n0 = m('nova'); CFG.lightStage = 37; civ._coInit();
  const o = held('orin'), v = held('vex'); check('old holdings fit in 100 shares, whole ones, in proportion', o + v <= 100 && o + v >= 97 && Number.isInteger(o) && Number.isInteger(v) && near(o / v, 1.5, 0.05), [o, v]);
  check('what does not fit is paid back at today’s price', near(m('orin') - a, (1204 - o * U) * 100), m('orin') - a); check('less than one share is paid back in full', held('nova') === 0 && near(m('nova') - n0, 700));
  const c = m('orin'); civ._coInit(); check('it happens once', m('orin') === c && held('orin') === o); }
for (const k of ['nova', 'orin', 'vex']) delete S(k).ex.held[za.id];

// ---------- buying: 100 shares, the owner may hold them all ----------
{ const v = mine(); check('the page shows company shares: 100 left at 1,000, 80 a day each', v.price === 1000 && v.co.left === 100 && v.co.day === 80 && v.held === 0, v); }
let r = A('extrade', { biz: za.id, n: 20 }); check('the owner buys 20 for 20,000', held('nova') === 20 && near(1e8 - S('nova').res.money, 0, 1e6)); check('the owner’s buying does not move the price', za.price === 100 && !za.win);
r = B('extrade', { biz: za.id, n: 81 }); check('nobody can buy more than are left', /Only 80/.test(r.error || JSON.stringify(r)), r);
r = A('extrade', { biz: za.id, max: true }); check('Buy max: the owner can hold all 100', held('nova') === 100 && mine().co.left === 0, held('nova'));
r = B('extrade', { biz: za.id, max: true }); check('then there are none for others', /taken/.test(JSON.stringify(r)), r);
r = A('extrade', { biz: za.id, n: 60, sell: true }); check('selling pays 97%', held('nova') === 40);

// ---------- payday: 0, 20 and 40 of 100 ----------
const pay = n => { S('nova').ex.held[za.id] = n * U; S('nova').ex.low = { ...S('nova').ex.held }; za.h = [100]; za.price = 100; const m = S('nova').res.money; civ._mkTake(za); return S('nova').res.money - m; };
const base = pay(0), p20 = pay(20), p40 = pay(40), p100 = pay(100);
check('owning the business pays without any shares', base > 2000, base); check('20 shares add 1,600 a day, 40 add 3,200, all add 8,000', p20 - base === 1600 && p40 - base === 3200 && p100 - base === 8000, [base, p20, p40, p100]);
S('nova').ex.held[za.id] = 200; S('nova').ex.low = {}; { const m = S('nova').res.money; za.h = [100]; civ._mkTake(za); check('shares bought today do not pay yet', S('nova').res.money - m === base); }
S('orin').ex.held[za.id] = 100; S('orin').ex.low = { ...S('orin').ex.held }; { const m = S('orin').res.money; civ._mkTake(za); check('another player gets the same 80 a share', S('orin').res.money - m === 800, S('orin').res.money - m); }
za.broke = { day: 1 }; check('bust: shares pay nothing', civ._coDay(za) === 0); za.broke = null;

// ---------- other players' buying lifts the price slowly ----------
const steps = n => { for (let i = 0; i < n; i++) { const M = E.mk; M.d++; for (const b of [za]) civ._coMoves(b, M.d); } };
const reset = () => { delete za.win; delete za.moves; za.price = 100; za.base = 100; for (const k of ['nova', 'orin', 'vex']) { delete S(k).ex.held[za.id]; delete S(k).ex.low; S(k).ex.low = {}; } };
for (const [n, days, name] of [[5, 1, 'small'], [20, 3, 'medium'], [60, 7, 'big']]) {
  reset(); B('extrade', { biz: za.id, n: Math.ceil(n / 2) }); C('extrade', { biz: za.id, n: Math.floor(n / 2) }); const p0 = za.price; steps(5);
  check(`${name}: nothing moves on the day itself`, p0 === 100 && za.price === 100); steps(1); const first = za.price; steps(days * 6 - 2); const before = za.moves; steps(1);
  check(`${name}: ${n} shares by two players count together: +${(n * 0.3).toFixed(1)}% over ${days} day(s)`, first > 100 && before && !za.moves && near(za.price, 100 * (1 + n * 0.003), 0.01), [first, za.price]); }
reset(); B('extrade', { biz: za.id, n: 20 }); B('extrade', { biz: za.id, n: 20, sell: true }); steps(40); check('buying and selling the same day moves nothing', za.price === 100 && !za.moves);
reset(); B('extrade', { biz: za.id, n: 20 }); steps(30); const up = za.price; B('extrade', { biz: za.id, n: 20, sell: true }); steps(30); check('selling later brings it back down', up > 105 && near(za.price, 100, 0.01), [up, za.price]);
check('a real market day runs with moves on the way', (() => { reset(); B('extrade', { biz: za.id, n: 30 }); for (let i = 0; i < 20; i++) civ._mkStep(); return za.price > 0 && za.price <= 500; })());

// ---------- upgrades ----------
reset(); { const d = civ._coDay(za), t = civ._bizTakes(za); A('bizgrow', { biz: za.id }); check('an upgrade: takings as before, shares pay 25% more, worth 10% more', za.lvl === 2 && near(za.price, 110, 0.01) && civ._coDay(za) === d * 1.25 && civ._bizTakes(za) > t * 1.5, [za.lvl, za.price, civ._coDay(za), t, civ._bizTakes(za)]); za.lvl = 1; }

// ---------- buying back ----------
reset(); B('extrade', { biz: za.id, n: 10 }); { const a = S('nova').res.money, b = S('orin').res.money, w = JSON.stringify(za.win); r = A('bizback', { biz: za.id, from: 'Orin', n: 4 });
  check('the owner buys back at 2.5 times the price, the player gets it all', held('nova') === 4 && held('orin') === 6 && a - S('nova').res.money === 10000 && S('orin').res.money - b === 10000, r); check('a buy-back does not move the price', JSON.stringify(za.win) === w); }
check('not more than they have, and only by the owner', !!A('bizback', { biz: za.id, from: 'Orin', n: 7 }).error && !!C('bizback', { biz: za.id, from: 'Orin', n: 1 }).error && !!A('bizback', { biz: za.id, from: 'Nova', n: 1 }).error && held('orin') === 6);
S('orin').ex.pitch = { [za.id]: { n: 60, until: clock + 99 * H, lock: clock + 99 * H } }; A('bizback', { biz: za.id, from: 'orin', n: 6 }); check('locked shares can be bought back too', held('orin') === 0 && !S('orin').ex.pitch[za.id]);

// ---------- CEO offers ----------
const liner = () => { const s = { id: 'L' + Math.random(), cls: 'tourist', name: 'Liner', lvl: 1, hp: 999, hpT: clock, at: pl('nova').id, owner: 'nova', mission: null, paint: 'aqua' }; S('nova').ships.push(s); return s; };
const land = () => { const q = Object.values(E.pitch).pop(); q.opens = clock - 1; q.ends = clock + H; return q; }, home = () => { E.pitch = {}; za.ceo.away = null; };
reset(); A('extrade', { biz: za.id, n: 30 });
const send = d => A('bizceo', { biz: za.id, ship: liner().id, planet: pl('orin').id, ...d });
check('the CEO can only offer shares the owner holds', !!send({ kind: 'swap', shares: 31, res: 'titanium', amt: 500 }).error); check('and only for a real resource', !!send({ kind: 'swap', shares: 5, res: 'bubbles', amt: 5 }).error && !!send({ kind: 'swap', shares: 5, res: 'metal', amt: 0 }).error);
r = send({ kind: 'swap', shares: 5, res: 'titanium', amt: 500 }); { const q = land(), a = S('nova').res.titanium, b = S('orin').res.titanium; check('an offer of 5 shares for 500 Titanium leaves', q && q.swap.n === 5, r);
  B('bizpitch', { pitch: q.id, yes: true }); check('taken: 5 shares go over, the Titanium goes to the owner', held('nova') === 25 && held('orin') === 5 && near(S('nova').res.titanium - a, 500) && near(b - S('orin').res.titanium, 500), [held('nova'), held('orin')]); check('it counts as buying for the price', za.win && za.win.n === 5); home(); }
send({ kind: 'swap', shares: 5, res: 'money', amt: 7000 }); { const q = land(), a = S('nova').res.money; B('bizpitch', { pitch: q.id, yes: true }); check('or for Money', held('orin') === 10 && S('nova').res.money - a === 7000); home(); }
send({ kind: 'swap', shares: 20, res: 'food', amt: 10 }); { const q = land(); A('extrade', { biz: za.id, n: 15, sell: true }); r = B('bizpitch', { pitch: q.id, yes: true }); check('gone if the owner sold them meanwhile', !!r.error && held('orin') === 10, r); home(); }
za.win = null; r = send({ money: 5000, lockH: 24 }); { const q = land(); r = B('bizpitch', { pitch: q.id, yes: true }); check('the old pitch still works, in whole shares, and counts for the price', held('orin') === 15 && za.win && za.win.n === 5, [r.error, held('orin'), za.win]); home(); }

{ // the owner calls the CEO and the offer back
  S('nova').ships = S('nova').ships.filter(x => !x.mission); clock += 1000;
  const go = () => { r = send({ kind: 'swap', shares: 2, res: 'titanium', amt: 50 }); return S('nova').ships.find(x => x.mission && x.mission.pitch === za.ceo.away); }, ho = held('orin');
  let s = go(), q = E.pitch[za.ceo.away]; check('an offer is out', !!s && !!q, r); check('only the owner can recall it', !!B('bizrecall', { biz: za.id }).error && !q.done); clock += 1000; r = A('bizrecall', { biz: za.id });
  check('recalled on the way: it turns around where it is', !r.error && q.done === 'recalled' && s.mission.back - clock <= 1001 && s.mission.leave <= clock, [r, s.mission]); check('not twice', !!A('bizrecall', { biz: za.id }).error);
  clock += 5000; civ.tick(); check('soon home, and the CEO is free again', !s.mission && !za.ceo.away && !E.pitch[q.id], s.mission);
  s = go(); q = E.pitch[za.ceo.away]; clock = s.mission.arrive + 1; civ.tick(); check('landed, the other player sees the offer and its business', B('hub').hub.exchange.ceo.open.some(o => o.biz === za.id && o.v), q);
  r = A('bizrecall', { biz: za.id }); check('recalled after landing: gone for the other player', !r.error && !B('hub').hub.exchange.ceo.open.length && !!B('bizpitch', { pitch: q.id, yes: true }).error && held('orin') === ho, r); check('it flies the whole way home', Math.abs(s.mission.back - clock - s.mission.fly) < 5);
  clock = s.mission.back + 1; civ.tick(); check('and can go out again', !za.ceo.away && !go().error && !!za.ceo.away, r); home(); S('nova').ships = S('nova').ships.filter(x => !x.mission);
}

{ // unsold shares for a resource
  S('nova').ships = S('nova').ships.filter(x => !x.mission); clock += 1000; reset(); const left = () => mine().co.left; check('the owner holds none', held('nova') === 0 && left() === 100);
  check('not more than are unsold', !!send({ kind: 'new', shares: 101, res: 'titanium', amt: 5 }).error); r = send({ kind: 'new', shares: 20, res: 'titanium', amt: 700 }); check('20 unsold shares can be offered without holding any', !r.error, r);
  let q = land(), a = S('nova').res.titanium, b = S('orin').res.titanium; r = B('bizpitch', { pitch: q.id, yes: true }); check('taken: 20 fresh shares, and the Titanium goes to the owner', !r.error && held('orin') === 20 && held('nova') === 0 && left() === 80 && near(S('nova').res.titanium - a, 700) && near(b - S('orin').res.titanium, 700), [r.error, held('orin'), left()]); check('it counts for the price', za.win && za.win.n === 20, za.win); home();
  clock += 1000; S('nova').ships = S('nova').ships.filter(x => !x.mission); r = send({ kind: 'new', shares: 80, res: 'food', amt: 9 }); q = land(); A('extrade', { biz: za.id, n: 5 }); r = B('bizpitch', { pitch: q.id, yes: true }); check('gone if they were sold meanwhile', /sold meanwhile/.test(r.error || '') && held('orin') === 20, r); home();
}

{ // cheering a friend's colony
  const pn = S('nova'), po = S('orin'), at = pl('orin'), G = CFG.cheer37, rate = () => civ._derive(at).rates.money; clock += 25 * H; civ.tick(); B('state'); const v0 = A('colony', { planet: at.id }).colony, r0 = rate(), m0 = pn.res.money, f0 = pn.res.food, o0 = po.res.money;
  check('the page says what a cheer gives', v0.cheerUp && v0.cheerUp.mine.food >= 40 && v0.cheerUp.theirs.money >= 30 && v0.cheerUp.n === 0, v0.cheerUp); r = A('cheer', { planet: at.id });
  check('both get what it said', !r.error && Math.round(pn.res.food - f0) === v0.cheerUp.mine.food && Math.round(po.res.money - o0) >= v0.cheerUp.theirs.money && Math.round(pn.res.money - m0) >= v0.cheerUp.mine.money, [r.got, v0.cheerUp]); check('at most 20 times the base gift', v0.cheerUp.mine.money <= G.mine.money * 20 && v0.cheerUp.theirs.food <= G.theirs.food * 20);
  const gain = rate() / r0; check('the colony makes more', gain > 1.03 && gain < 1.06, gain); check('once a day', !!A('cheer', { planet: at.id }).error); C('cheer', { planet: at.id }); check('a second friend adds to it', rate() / r0 > gain + .03 && at.colony.cheerUp.n === 2);
  at.colony.cheerUp.n = 3; const top = rate(); S('vex').cheered = {}; C('cheer', { planet: at.id }); check('never more than three cheers’ worth', at.colony.cheerUp.n === 3 && rate() === top);
  clock += 23 * H; civ._settle(at); check('it lasts a day', at.colony.cheerUp && at.colony.cheerUp.n === 3); clock += 2 * H; civ._settle(at); check('and then ends', !at.colony.cheerUp);
  check('own colony: no', !!A('cheer', { planet: pl('nova').id }).error);
}

{ // bargain buys
  clock += 24 * H; const L = A('hub').hub.bargains; check('three bargains a day, the better one costs more', L.length === 3 && L[0].cost < L[1].cost && L[1].cost < L[2].cost, L);
  const mk = k => A('state').me.market.items.find(i => i.res === k), at = d => Object.entries(d.goods).reduce((a, [k, n]) => a + n * mk(k).buyRate, 0), sold = d => Object.entries(d.goods).reduce((a, [k, n]) => a + n * mk(k).rate, 0);
  check('25 to 35% under the Market', L.every(d => d.cost <= at(d) * .76 && d.cost >= at(d) * .64), L.map(d => d.cost / at(d))); check('bigger ones save more', L[2].off > L[1].off && L[1].off > L[0].off, L.map(d => d.off)); check('selling one on never pays', L.every(d => d.cost > sold(d)));
  const n = S('nova'), k = Object.keys(L[2].goods)[0], had = n.res[k], m = n.res.money; r = A('dealbuy', { deal: L[2].id }); check('buying gives the goods for the price', !r.error && Math.round(n.res[k] - had) === L[2].goods[k] && Math.round(m - n.res.money) === L[2].cost, r); check('each one once', !!A('dealbuy', { deal: L[2].id }).error && r.hub.bargains[2].got);
  n.res.money = 1; check('not without the Money', !!A('dealbuy', { deal: L[0].id }).error); n.res.money = 1e8; const was = L[0].id; clock += 24 * H; A('state'); check('new ones the next day, the old ones are gone', A('hub').hub.bargains.every(d => !d.got) && !!A('dealbuy', { deal: was }).error);
}

CFG.lightStage = 36; check('stage 36: everything as before', !mine().co && mine().price === za.price && !!A('bizback', { biz: za.id, from: 'orin', n: 1 }).error);
check('What’s new has the note', !!NEWS.find(x => x.id === 'shares37-1') && NEWS.find(x => x.id === 'shares37-1').points.every(t => /^[A-Z].{20,}[.!]$/.test(t)));

console.log(results.join('\n'));
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
