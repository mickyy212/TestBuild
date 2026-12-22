// Business deals (owner, 2026-12-18): a new business takes over an AI business (it closes, shareholders paid out); once none are left a new one
// costs bizFoundX times, or you buy one: an offer the owner accepts, or a bidding war over one real day. Rules only.
process.env.AEROCHAT_LIGHT_STAGE = '20';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civdeals');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
let roll = 0.5; civ._setRand(() => roll);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin'), C = P('pip', 'Pip');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'crystal', name: 'Orinport' }); C('found', { ptype: 'lush', name: 'Pipton' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, pc = W.players.pip, E = civ._exch();
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
for (const p of [pa, pb, pc]) Object.assign(p.res, { money: 1e7, metal: 1e6, food: 1e6, energy: 1e6, minerals: 1e6, crystal: 1e5 });
const X = (f = A) => f('hub').hub.exchange, quiet = () => { for (const p of [pa, pb, pc]) W.planets[p.home].colony.lastInv = clock; W.invasions = []; };
const hours = h => { clock += h * H; quiet(); civ.tick(); };
civ.tick();

// ---- takeovers
let x = X();
check('13 AI businesses to take over, cheapest first', x.ai.length === 13 && x.ai[0].price <= x.ai[12].price && !x.full);
check('a new business must pick one', /Pick the AI business/.test(A('bizstart', { planet: pa.home, name: 'Rusty Comet', kind: 'cantina' }).error || ''));
B('extrade', { biz: 'port30', n: 100 }); B('extrade', { col: 'port3', n: 50 });
const px = E.biz.port30.price, m0 = pb.res.money, a0 = pa.res.money;
let r = A('bizstart', { planet: pa.home, name: 'Rusty Comet', kind: 'cantina', target: 'port30' });
check('a takeover opens it on your colony at the normal cost', !r.error && !E.biz.port30 && Object.values(E.biz).some(b => b.name === 'Rusty Comet' && b.planet === pa.home) && a0 - pa.res.money === CFG.bizCost.money, r.error);
check('the shareholders are paid out', !pb.ex.held.port30 && !pb.ex.cs.port3 && pb.res.money - m0 >= Math.floor(100 * px), pb.res.money - m0);
check('the traders there lose its column', E.mk.T.filter(t => t.c === 'port3').every(t => t.h.length === 3 && t.r.length === 3) && E.mk.c.port3.sh.length === 3);
check('news of the takeover', E.feed.some(f => /Hostile takeover/.test(f.text)));
check('an AI name can be reused by the one taking it over', !A('bizstart', { planet: pa.home, name: 'Oddity Labs', kind: 'lab', target: 'port31' }).error);
A('bizstart', { planet: pa.home, name: 'Nova Post', kind: 'post', target: 'port32' }); B('bizstart', { planet: pb.home, name: 'Orin Labs', kind: 'lab', target: 'port33' });
check('a trading planet with no businesses left closes its market', !E.mk.c.port3 && !E.mk.T.some(t => t.c === 'port3') && !X().cols.some(c => c.planet === 'port3'));
hours(CFG.mkHours * 3);
check('the market keeps running', E.mk.T.every(t => t.h.length === Object.values(E.biz).filter(b => b.planet === t.c).length) && Object.values(E.biz).every(b => b.price >= CFG.bizMin));
check('no offers or bidding wars while AI businesses are left', /once every AI/.test(B('bizoffer', { biz: Object.values(E.biz).find(b => b.owner === 'nova').id, money: 5000 }).error || ''));

// ---- every AI business taken: 3x, offers, bidding wars
W.players.zed = JSON.parse(JSON.stringify(pc)); W.players.zed.name = 'Zed'; for (const b of Object.values(E.biz)) if (!b.owner) b.owner = 'zed';
x = X(); check('all taken: a new one costs 3x', x.full && x.ai.length === 0 && x.startCost.money === 3 * CFG.bizCost.money);
const m1 = pb.res.money; r = B('bizstart', { planet: pb.home, name: 'Orin Yards', kind: 'yard' });
check('and opens without a takeover', !r.error && m1 - pb.res.money === 3 * CFG.bizCost.money, r.error);
const rc = Object.values(E.biz).find(b => b.name === 'Rusty Comet');
const b0 = pb.res.money; r = B('bizoffer', { biz: rc.id, money: 50000 });
check('an offer holds the Money', !r.error && b0 - pb.res.money === 50000 && X().offersIn.length === 1, r.error);
check('only the owner answers', /gone/.test(C('bizanswer', { offer: X().offersIn[0].id, yes: true }).error || ''));
A('bizanswer', { offer: X().offersIn[0].id, yes: false });
check('declined: Money back', pb.res.money === b0 && !X().offersIn.length);
B('bizoffer', { biz: rc.id, money: 50000 }); const n0 = pa.res.money; A('bizanswer', { offer: X().offersIn[0].id, yes: true });
check('accepted: the business changes hands, the seller is paid', rc.owner === 'orin' && pa.res.money - n0 === 50000);
// bidding war: Pip attacks Orin's Rusty Comet
const min = X(C).minBid[rc.id];
check('the opening stake has a floor that follows the price', min === Math.round(CFG.bizCost.money * Math.max(1, rc.price / 100)) && /at least/.test(C('bizbid', { biz: rc.id, money: min - 1 }).error || ''));
check('offers can be taken back', (() => { const c0 = pc.res.money; C('bizoffer', { biz: rc.id, money: 1000 }); C('bizofferback', { offer: X(C).offersOut[0].id }); return pc.res.money === c0; })());
const c0 = pc.res.money, o0 = pb.res.money; r = C('bizbid', { biz: rc.id, money: min });
check('a bidding war starts', !r.error && X().bw.length === 1 && c0 - pc.res.money === min, r.error);
A('bizoffer', { biz: rc.id, money: 1000 });
check('the owner can’t sell it during the war', /bidding war/.test(B('bizanswer', { offer: X(B).offersIn[0].id, yes: true }).error || ''));
A('bizofferback', { offer: X().offersOut[0].id });
B('bizbid', { biz: rc.id, money: min }); // owner puts in as much: the attacker needs 2x
hours(CFG.bizBidHours + 1);
const held = pb.ex.held[rc.id] || 0;
check('the owner holds on; the attacker gets half back', rc.owner === 'orin' && !X().bw.length && pc.res.money - (c0 - min) === Math.floor(min * CFG.bizBidBack));
check('the winner’s stake went into shares', held >= Math.floor(min / rc.price) - 1 && held > 0, held);
check('the attacker waits before trying again', /another bidding war in/.test(C('bizbid', { biz: rc.id, money: 1e6 }).error || ''));
pc.ex.bwNext = 0; C('bizbid', { biz: rc.id, money: 200000 }); B('bizbid', { biz: rc.id, money: 50000 }); hours(CFG.bizBidHours + 1);
check('with 2x the owner’s stake the attacker wins', rc.owner === 'pip' && (pc.ex.held[rc.id] || 0) > 0);
check('no broken numbers', !/NaN|undefined/.test(JSON.stringify(X())));

const fail = results.filter(l => l.startsWith('FAIL'));
console.log(results.join('\n')); console.log(`\n${results.length - fail.length}/${results.length} passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(fail.length ? 1 : 0);
