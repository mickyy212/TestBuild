// Stage 17 (ULTRALIGHT-UPDATE.md): the Galaxy Exchange. Businesses with their own tickers, a colony ticker from 2 businesses, shares,
// stake tiers, dividends, booms and busts, bust and rescue, rumours, the paper, price wars with backing and the rally. Rules only.
process.env.AEROCHAT_LIGHT_STAGE = '17';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civexch');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
let roll = 0.5; civ._setRand(() => roll);
const A = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), B = (t, d = {}) => civ.api('orin', 'Orin', { type: 'civ.' + t, ...d });
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'crystal', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, ha = pa.home, hb = pb.home, E = civ._exch();
W.nextEventAt = clock + 9999 * H; E.warNext = 999; // the price war gets its own part below
const X = () => A('hub').hub.exchange, XB = () => B('hub').hub.exchange, biz = (x, name) => x.biz.find(b => b.name === name);
const rich = p => Object.assign(p.res, { money: 1e6, metal: 1e6 });
const day = () => { clock += DAY; civ.tick(); };

check('the rule book has the Exchange numbers', !!A('state', { static: true }).static.EXCH && A('state', { static: true }).static.EXCH.cost.money === CFG.bizCost.money);
check('no businesses yet: no rumours', /nothing to gossip/.test(A('extalk').error || ''));
// starting a business
check('it costs bizCost', /costs/.test(A('bizstart', { planet: ha, name: 'Rusty Comet', kind: 'cantina' }).error || ''));
rich(pa); rich(pb);
let r = A('bizstart', { planet: ha, name: 'Rusty Comet', kind: 'cantina' });
check('a business opens and gets its own ticker', !r.error && biz(X(), 'Rusty Comet').tick === 'RUST' && biz(X(), 'Rusty Comet').price === CFG.bizStart, r.error);
check('it took bizCost', pa.res.money === 1e6 - CFG.bizCost.money && pa.res.metal === 1e6 - CFG.bizCost.metal);
check('only on your own colony', /your colonies/.test(A('bizstart', { planet: hb, name: 'Nope', kind: 'lab' }).error || ''));
check('names are unique', /taken/.test(B('bizstart', { planet: hb, name: 'rusty comet', kind: 'lab' }).error || ''));
check('one business: no colony ticker yet', X().cols[0].tick === null && X().cols[0].index === null);
A('bizstart', { planet: ha, name: 'Nova Yards', kind: 'yard' });
check('two businesses: the colony gets a ticker that follows both', X().cols.find(c => c.planet === ha).tick === 'NOVA' && X().cols.find(c => c.planet === ha).index === 100);
A('bizstart', { planet: ha, name: 'Third One', kind: 'lab' });
check(`room for ${CFG.bizPerColony} a colony`, /room for/.test(A('bizstart', { planet: ha, name: 'Fourth', kind: 'post' }).error || ''));
B('bizstart', { planet: hb, name: 'Orin Labs', kind: 'lab' }); B('bizstart', { planet: hb, name: 'Orin Post', kind: 'post' });

// shares
const rc = () => E.biz[biz(X(), 'Rusty Comet').id], id = rc().id;
let m0 = pb.res.money; r = B('extrade', { biz: id, n: 50 });
check('anyone buys shares at the price', !r.error && pb.res.money === m0 - 50 * rc().price && pb.ex.held[id] === 50, r.error);
m0 = pb.res.money; B('extrade', { biz: id, n: 10, sell: true });
check('and sells at bizSell', pb.res.money === m0 + Math.floor(10 * rc().price * CFG.bizSell));
check('not more than you have', /You have/.test(B('extrade', { biz: id, n: 999, sell: true }).error || ''));
B('extrade', { biz: id, n: 100 });
check('140 shares at 100: Backer', XB().biz.find(b => b.id === id).tier === 1 && CFG.bizTiers[0] <= 14000);
m0 = pb.res.money; B('extrade', { biz: id, n: 10 });
check('a Backer gets bizTierOff off', pb.res.money === m0 - Math.ceil(10 * rc().price * (1 - CFG.bizTierOff[0])));
check(`at most ${CFG.bizCap} in one colony`, /cap/.test(B('extrade', { biz: id, n: 5000 }).error || ''));
const cIdx = X().cols.find(c => c.planet === ha).index; m0 = pb.res.money; B('extrade', { col: ha, n: 5 });
check('colony ticker shares too', pb.ex.cs[ha] === 5 && pb.res.money === m0 - Math.ceil(5 * cIdx));

// a day on the Exchange
const owner0 = pa.res.money, before = rc().price; rc().next = 0.02; day();
check('a day: the price moves by the rolled move', Math.abs(rc().price - before * 1.02) < 0.02, [before, rc().price]);
check('the owner gets the takings, while away too', pa.res.money > owner0 && Math.round(pa.res.money - owner0) >= Math.round(3 * CFG.bizTake * 0.9));
check('the screen shows the day’s change', Math.abs(biz(X(), 'Rusty Comet').ch - 2) < 0.2);
// raids move it
rc().next = 0; const p1 = rc().price; E.raids[ha] = [0, 1]; day();
check('a lost raid takes bizRaidLoss', Math.abs(rc().price - p1 * (1 - CFG.bizRaidLoss)) < 0.02, [p1, rc().price]);
// dividends every bizDividendDays
const d0 = E.day; while (E.day % CFG.bizDividendDays !== CFG.bizDividendDays - 1) day();
for (const b of Object.values(E.biz)) b.next = 0;
const take = CFG.bizTake; CFG.bizTake = 0; m0 = pb.res.money; const val = pb.ex.held[id] * rc().price; day(); CFG.bizTake = take;
check('weekly dividends: bizDividend of share value', Math.abs(pb.res.money - m0 - Math.floor(val * CFG.bizDividend)) <= 1, [pb.res.money - m0, val * CFG.bizDividend]);

// booms and busts
roll = CFG.bizBoom[0] / 2; for (const b of Object.values(E.biz)) { b.mood = null; b.next = 0; } day(); roll = 0.5;
check('a boom starts and is news', rc().mood && rc().mood.k === 'boom' && E.feed.some(f => /Boom on Novaville/.test(f.text)));
const pBoom = rc().price; rc().next = 0; day();
check('a boom adds its move each day', Math.abs(rc().price - pBoom * (1 + CFG.bizBoom[1])) < 0.02);

// bust and rescue
rc().mood = null; rc().price = CFG.bizBroke + 1; rc().next = -0.03; day();
check('at bizBroke a business goes bust, and it is news', !!rc().broke && E.feed.some(f => /gone bust/.test(f.text)));
check('no trading while bust', /bust/.test(B('extrade', { biz: id, n: 1 }).error || ''));
m0 = pb.res.money; r = B('exrescue', { biz: id });
check('anyone can rescue it for bizRescue', !r.error && pb.res.money === m0 - CFG.bizRescue.money, r.error);
check('only one rescue', /already/.test(A('exrescue', { biz: id }).error || ''));
for (let i = 0; i < CFG.bizRescueDays; i++) day();
check('help lands after bizRescueDays, at bizRescuePrice', !rc().broke && rc().price === CFG.bizRescuePrice, rc());
check('the rescuer can’t sell there for a while', /stand by/.test(B('extrade', { biz: id, n: 1, sell: true }).error || ''));
check('and their dividends are doubled', XB().dbl >= E.day);
const other = E.biz[biz(X(), 'Nova Yards').id]; other.price = CFG.bizBroke; other.next = 0; day();
for (let i = 0; i < CFG.bizSelfDays; i++) day();
check('unrescued, it pulls through by itself at bizSelfPrice', !other.broke && other.price >= CFG.bizSelfPrice * 0.85, other);

// rumours, the bar, the paper
pb.ex.savvy = 80; rc().next = 0.025; rc().mood = null;
let t = B('extalk');
check('a rumour about tomorrow, with detail at high Savvy', !t.error && /will (rise|fall) about/.test(t.rumour.text), t);
B('extalk'); B('extalk');
check(`${CFG.bizTalks} a day`, /run dry/.test(B('extalk').error || ''));
m0 = pb.res.money; r = B('exround');
check('a round: costs, adds Savvy, one more rumour', !r.error && pb.res.money === m0 - CFG.bizRoundCost && pb.ex.savvy === 80 + CFG.bizRound && !B('extalk').error);
check('one round a day', /already/.test(B('exround').error || ''));
pa.ex = pa.ex || undefined; A('hub'); W.players.nova.ex.savvy = 15;
const low = A('extalk'); check('low Savvy: only which colony looks bright or grim', !low.error && /Things look (bright|grim) on/.test(low.rumour.text), low);
m0 = pb.res.money; B('expaper');
check('the paper costs bizPaper and shows movers and a name to watch', pb.res.money === m0 - CFG.bizPaper && XB().paper && 'lead' in XB().paper && Array.isArray(XB().paper.up));
m0 = pb.res.money; B('expaper'); check('the same day’s paper is free again', pb.res.money === m0);
const rum = pb.ex.rum[0]; day();
check('the next day says if the rumour was right', rum.due === E.day && typeof rum.right === 'boolean');

// price war
E.warNext = E.day + 1; day();
const w = E.war;
check('a price war between the two colony tickers, and it is news', [w.a, w.b].sort().join() === [ha, hb].sort().join() && E.feed.some(f => /PRICE WAR/.test(f.text)));
check('no selling in either colony during it', /price war/.test(B('extrade', { col: ha, n: 1, sell: true }).error || ''));
r = B('exside', { side: ha });
check('backing a side adds a tenth of your shares there to its odds', !r.error && XB().war.side === ha && XB().war.backA + XB().war.backB > 0);
check('rally only once a day', !B('exrally', { score: 1 }).error && /already/.test(B('exrally', { score: 1 }).error || ''));
check('the rally adds bizRally to your side’s odds', (() => { const o = XB().war.odds; delete w.rally.orin; const n = XB().war.odds; w.rally.orin = 1; return Math.abs((o - n) * (w.a === ha ? 1 : -1) - 100 * CFG.bizRally) <= 1; })(), XB().war);
const win0 = rc().price; roll = 0; for (let i = 0; i < CFG.bizWarDays; i++) { for (const b of Object.values(E.biz)) b.next = 0; day(); }
check('after bizWarDays the war is over', !E.war && E.feed.some(f => /price war is over/.test(f.text)));
check('winners rise by bizWarWin each contest', rc().price > win0);
check('rally needs a side', /Back a side/.test(A('exrally', { score: 1 }).error || ''));

// stages
CFG.lightStage = 16;
check('stage 16: no Exchange', !A('hub').hub.exchange && /Unknown/.test(A('bizstart', {}).error || '') && !A('state', { static: true }).static.EXCH);
CFG.lightStage = 17;

{ // ticker names stay unique however many businesses share a start (this used to loop forever after ten)
  const taken = []; for (let i = 0; i < 120; i++) taken.push(civ._uniqTick('Orinport ' + i, taken));
  check('120 businesses called Orin... all get their own ticker', new Set(taken).size === 120 && taken.every(t => t.length === 4), taken.slice(0, 12));
}
civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
const failed = results.filter(x => x.startsWith('FAIL'));
console.log(results.join('\n'));
console.log(`\n${failed.length ? failed.length + ' FAILED, ' : ''}${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
