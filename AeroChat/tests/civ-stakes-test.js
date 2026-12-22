// Stage 31 (STAGE-31-PLAN.md): every stake in another player's business earns its part of the cut and the perk, in proportion to its size,
// instead of only from 25,000 Money. And a player runs one business per colony, opened only in a Thriving colony or better; below Thriving
// it keeps running on 60% of its takings. Checks the numbers, payday, the perk, the rule for new businesses, offers and bidding wars,
// businesses that already share a colony, stage 30 without any of it, the What's new note and the texts on the page. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '31';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civstakes');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, ha = W.planets[pa.home], hb = W.planets[pb.home], E = civ._exch();
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const rich = p => Object.assign(p.res, { money: 1e8, metal: 1e8, food: 1e5, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
rich(pa); rich(pb);
const setB = (pl, list) => { pl.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); pl.colony.t = clock; pl.colony.nextB = list.length; };
const lush = [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]], rough = [['dome', 1], ['solar', 1]];
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const tier = pl => civ._derive(pl).tier;
const X = (f = A) => f('hub').hub.exchange, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id, near = (a, b, e) => Math.abs(a - b) <= e;
civ.tick();

// ---------- the numbers ----------
check('stage 31 is on', CFG.lightStage === 31 && CFG.bizTier31 === 2 && CFG.bizLow31 === 0.6);
check('every old tier point is kept: 10% at 25,000 and 20% at 50,000; 50% and 75% of the perk', JSON.stringify(CFG.stakeCut31) === '[[0,0],[50000,0.2]]' && JSON.stringify(CFG.stakePerk31) === '[[0,0],[25000,0.5],[50000,0.75]]');
{ const K = A('state', { static: true }).static.EXCH; check('the rule book carries the points and the colony rule', K.stake && K.stake.cut.length === 2 && K.one && K.one.tier === 'Thriving' && K.one.hab === 65 && K.one.low === 0.6, [K.stake, K.one]); }

// ---------- one business per colony, Thriving or better ----------
setB(ha, rough); ha.colony.pop = 20; quiet(); civ.tick();
check('a fresh home colony is below Thriving', tier(ha) < 2, tier(ha));
let x = X(), r = A('bizstart', { planet: ha.id, name: 'Nova Labs', kind: 'lab', target: ai() });
check('no business in a colony below Thriving, and the reason says how to get there', /needs a Thriving colony \(habitability 65 or more\)\. Novaville is (Rough|Settled)\./.test(r.error || ''), r.error);
check('the business screen lists no room, and why', !x.room.some(c => c.id === ha.id) && x.noRoom.some(c => c.id === ha.id && /Thriving/.test(c.why)), [x.room, x.noRoom]);
setB(ha, lush); ha.colony.pop = 60; setB(hb, lush); hb.colony.pop = 60; quiet(); civ.tick();
check('with habitability buildings both homes are Thriving or better', tier(ha) >= 2 && tier(hb) >= 2, [tier(ha), tier(hb)]);
const cost = X().startCost, m0 = pa.res.money; r = A('bizstart', { planet: ha.id, name: 'Nova Labs', kind: 'lab', target: ai() });
const z = Object.values(E.biz).find(b => b.name === 'Nova Labs');
check('a Thriving colony opens one, at the same cost as before', !r.error && z && m0 - pa.res.money === cost.money, r.error);
r = A('bizstart', { planet: ha.id, name: 'Nova Post', kind: 'post', target: ai() });
check('a second one in the same colony is refused, and the reason says why', /already run a business on Novaville\. You can run one business in each colony\./.test(r.error || ''), r.error);
x = X(); check('the colony no longer shows as room, with the reason', !x.room.some(c => c.id === ha.id) && x.noRoom.some(c => c.id === ha.id && /one business in each colony/.test(c.why)));
r = B('bizstart', { planet: hb.id, name: 'Orin Yard', kind: 'yard', target: ai() }); const zb = Object.values(E.biz).find(b => b.name === 'Orin Yard');
check('another player opens one in their own colony', !r.error && zb, r.error);

// ---------- every stake earns its part ----------
for (let i = 0; i < 2; i++) A('bizgrow', { biz: z.id });
B('extrade', { biz: z.id, n: 1 }); const zp = z.price, small = Math.round(2000 / zp); pb.ex.held[z.id] = small; pb.ex.low = { ...pb.ex.held };
x = X(B); let v = x.biz.find(b => b.id === z.id);
check('2,000 Money of shares gets 0.8% of the takings and 4% of the perk', near(v.cut, 0.008, 0.0005) && near(v.part, 0.04, 0.003), [v.cut, v.part]);
check('a small stake now shares the perk (before stage 31 it got none below 25,000)', B('state').me.off.lab > 0 && B('state').me.off.lab < A('state').me.off.lab, B('state').me.off.lab);
for (const [worth, cut, part] of [[12500, 0.05, 0.25], [25000, 0.1, 0.5], [37500, 0.15, 0.625], [50000, 0.2, 0.75], [120000, 0.2, 0.75]]) {
  pb.ex.held[z.id] = worth / zp; v = X(B).biz.find(b => b.id === z.id);
  check(`${worth.toLocaleString('en')} Money of shares: ${cut * 100}% of the takings and ${part * 100}% of the perk`, near(v.cut, cut, 0.0006) && near(v.part, part, 0.003), [v.cut, v.part]);
}
check('the owner sees no cut for their own business', !('cut' in X(A).biz.find(b => b.id === z.id)));
// payday: the yield plus the cut, from the first share
pb.ex.held[z.id] = small; pb.ex.low = { ...pb.ex.held }; z.h = z.h.map(() => z.price);
const take = civ._bizTakes(z, true), want = Math.round(take * 0.2 * small * z.price / 50000 + CFG.bizYield * small * z.price), pay0 = pb.ex.life.pay;
clock += 25 * H; quiet(); civ.tick(); const got = pb.ex.life.pay - pay0, div = CFG.bizYield * small * Math.max(zp, z.price); // prices move during the day, so only roughly
check('payday pays a small stake its cut on top of the dividend (stage 30 paid only the dividend)', got > 2 * div && got < 3 * want, [got, want, div]);

// ---------- below Thriving: it keeps running, on 60% ----------
const full = civ._bizTakes(z); setB(ha, rough); ha.colony.pop = 20; quiet(); civ.tick();
check('the colony dropped below Thriving', tier(ha) < 2, tier(ha));
{ const low = civ._bizTakes(z); CFG.bizLow31 = 1; const same = civ._bizTakes(z); CFG.bizLow31 = 0.6; // the colony's own numbers drop too (fewer colonists, fewer labs): only the 60% is stage 31
  check('its business stays open and takes in 60% of what it would', E.biz[z.id] && low > 0 && near(low, same * 0.6, 2), [same, low]); }
x = X(); check('the business screen marks it', x.biz.find(b => b.id === z.id).low === true);
r = A('bizstart', { planet: ha.id, name: 'Nova Bar', kind: 'cantina', target: ai() }); check('and still no second business there', !!r.error);
const ownerPay = pa.res.money; clock += 25 * H; quiet(); civ.tick(); check('it is still paid every day', pa.res.money > ownerPay);
setB(ha, lush); ha.colony.pop = 60; quiet(); civ.tick();
{ const t = civ._bizTakes(z); CFG.bizLow31 = 0.1; const t2 = civ._bizTakes(z); CFG.bizLow31 = 0.6;
  check('Thriving again: full takings', tier(ha) >= 2 && !X().biz.find(b => b.id === z.id).low && t > 0 && t === t2, [t, t2]); }

// ---------- businesses that already share a colony (from before stage 31) ----------
const old = JSON.parse(JSON.stringify(z)); old.id = 'zz1'; old.name = 'Nova Old Post'; old.tick = 'NOLD'; old.kind = 'post'; E.biz.zz1 = old;
check('two businesses from before in one colony both keep running', civ._bizTakes(E.biz.zz1) > 0 && civ._bizTakes(z) > 0);
check('but you can’t open a third one there', /one business in each colony/.test(A('bizstart', { planet: ha.id, name: 'Nova Bar', kind: 'cantina', target: ai() }).error || ''));
delete E.biz.zz1;

// ---------- offers and bidding wars follow the same rule ----------
W.players.zed = JSON.parse(JSON.stringify(pb)); W.players.zed.name = 'Zed'; W.players.zed.colonies = []; for (const b of Object.values(E.biz)) if (!b.owner) b.owner = 'zed';
const zz = Object.values(E.biz).find(b => b.owner === 'zed'); const zzPlanet = zz.planet; zz.planet = ha.id; // somebody else's business on Nova's colony
check('no offer for a business in a colony where you already run one', /already run a business on Novaville/.test(A('bizoffer', { biz: zz.id, money: 5000 }).error || ''));
check('no bidding war for one either', /already run a business on Novaville/.test(A('bizbid', { biz: zz.id, money: 1e6 }).error || ''));
zz.planet = zzPlanet;
r = B('bizoffer', { biz: z.id, money: 50000 }); check('an offer for a business in another colony is fine', !r.error, r.error);
const oid = Object.keys(E.offers).find(k => E.offers[k].from === 'orin'); E.offers[oid].biz = z.id; zb.planet = ha.id; // Orin gets a business on Novaville meanwhile
check('an offer accepted later is taken back if the buyer now runs one in that colony', /already runs a business on Novaville/.test(A('bizanswer', { offer: oid, yes: true }).error || '') && z.owner === 'nova' && !E.offers[oid]);
zb.planet = hb.id;

// ---------- stage 30 for comparison ----------
CFG.lightStage = 30; pb.ex.held[z.id] = small; v = X(B).biz.find(b => b.id === z.id);
check('stage 30: a small stake gets no cut and no perk', !('cut' in v) && B('state').me.off.lab === 0, [v.cut, B('state').me.off.lab]);
r = A('bizstart', { planet: ha.id, name: 'Nova Post', kind: 'post' });
check('stage 30: a second business in the same colony is allowed', !r.error, r.error);
const n2 = Object.values(E.biz).find(b => b.name === 'Nova Post'); setB(ha, rough); quiet(); civ.tick(); const t30 = civ._bizTakes(n2);
CFG.lightStage = 31; const t31 = civ._bizTakes(n2);
check('switching stage 31 on keeps both, and only lowers the takings below Thriving', E.biz[n2.id] && E.biz[z.id] && near(t31, t30 * 0.6, Math.max(2, t30 * 0.05)), [t30, t31]);

// ---------- What's new and the page ----------
const top = NEWS.find(e => e.id === 'stakes31-1'), next = NEWS[NEWS.indexOf(top) + 1];
check('a What’s new note about stakes and one business per colony, newer than the one before', top && top.at > next.at && top.points.some(p => /0\.4% of the takings/.test(p)) && top.points.some(p => /one business in each of your colonies/.test(p)) && top.points.some(p => /60%/.test(p)) && top.points.some(p => /keep them all/.test(p)));
check('every point is a whole sentence', NEWS.every(e => e.points.every(p => /^[A-Z🪙👪]/u.test(p) && /[.!?]$/.test(p))), NEWS.flatMap(e => e.points).filter(p => !/[.!?]$/.test(p)));
{ const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
  check('the page says every share earns a part, and the colony rule', /Every share earns a part/.test(ui) && /One business of yours in each colony/.test(ui) && /takes in \$\{Math\.round\(K\.one\.low \* 100\)\}% of its usual takings/.test(ui) && /X\.noRoom/.test(ui)); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(q => q.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
