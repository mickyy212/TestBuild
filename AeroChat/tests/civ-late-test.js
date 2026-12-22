// Stage 32 (STAGE-32-LATE-GAME.md): the late game. Every business makes a material each day (the owner keeps part, every stake gets a part on
// top, a quarter of a stake's Money cut is paid in it), building levels 6 to 10 need materials and a daily Money upkeep, one Wonder per colony,
// warships and Cargo Ships up to level 7. Materials can't be traded or bought. Checks the numbers, the refusals, stage 31 without any of it,
// the What's new note and the texts on the page. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '32';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civlate');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'crystal', name: 'Orinhold' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, ha = W.planets[pa.home], hb = W.planets[pb.home], E = civ._exch();
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const MATS = ['alloy', 'cores', 'luxury', 'contracts'], noMats = p => { for (const k of MATS) p.res[k] = 0; };
const rich = p => Object.assign(p.res, { money: 1e8, metal: 1e8, food: 1e5, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
rich(pa); rich(pb);
const setB = (pl, list) => { pl.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); pl.colony.t = clock; pl.colony.nextB = list.length + 1; };
const top = [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]];
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const tier = pl => civ._derive(pl).tier, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id, near = (a, b, e) => Math.abs(a - b) <= e;
const later = h => { clock += h * H; quiet(); civ.tick(); };
civ.tick();
setB(ha, top); ha.colony.pop = 60; setB(hb, top); hb.colony.pop = 60; quiet(); civ.tick();

// ---------- the switch and the materials ----------
check('stage 32 is on', CFG.lightStage === 32 && CFG.top32 === 10 && CFG.maxLevel === 5);
{ const S = A('state', { static: true }).static;
  check('four materials, marked as materials, and the rule book carries the late game', MATS.every(k => S.RES[k] && S.RES[k].mat) && S.LATE && S.LATE.top === 10 && S.LATE.matOf.lab === 'cores' && S.LATE.matOf.yard === 'alloy' && S.LATE.matOf.cantina === 'luxury' && S.LATE.matOf.post === 'contracts' && Object.keys(S.LATE.wonders).length === 7, S.LATE); }
check('both homes are Thriving or better', tier(ha) >= 2 && tier(hb) >= 2, [tier(ha), tier(hb)]);
check('a new player starts with no materials (they are not in the old resource list)', MATS.every(k => !(k in pa.res)));
check('materials can’t be bought at the Galaxy Market', /doesn’t trade/.test(A('market', { res: 'cores' }).error || ''));
check('materials can’t be traded between players', /don’t look right/.test(A('tradeoffer', { to: 'orin', give: { cores: 1 }, want: { money: 1 } }).error || ''));

// ---------- a business makes its material; every stake gets a part ----------
A('bizstart', { planet: ha.id, name: 'Nova Labs', kind: 'lab', target: ai() });
const z = Object.values(E.biz).find(b => b.name === 'Nova Labs'); for (let i = 0; i < 2; i++) A('bizgrow', { biz: z.id });
z.h = z.h.map(() => z.price);
const zp = z.price, stake = 10000; B('extrade', { biz: z.id, n: 1 }); pb.ex.held[z.id] = stake / zp; pb.ex.low = { ...pb.ex.held };
noMats(pa); noMats(pb);
const take = civ._bizTakes(z, true), made = Math.max(z.lvl || 1, Math.round(take / CFG.matPer32)), pay0 = pb.ex.life.pay;
civ._mkTake(z);
check('the owner keeps 60% of what the business makes, in its own material', take > 0 && pa.res.cores === Math.max(1, Math.round(made * 0.6)), [take, made, pa.res.cores]);
check('a 10,000 Money stake gets 20% of what the business makes, on top', near(pb.res.cores, made * 0.2, 0.01), [pb.res.cores, made]);
const want = Math.round(take * 0.04 * 0.75 + CFG.bizYield * stake);
check('a quarter of the stake’s Money cut is paid in the material instead', near(pb.ex.life.pay - pay0, want, 2), [pb.ex.life.pay - pay0, want]);
pb.ex.held[z.id] = 50000 / zp; pb.ex.low = { ...pb.ex.held }; noMats(pb); const made50 = Math.max(z.lvl || 1, Math.round(civ._bizTakes(z, true) / CFG.matPer32)); civ._mkTake(z);
check('a 50,000 Money stake gets 75% of what the business makes', near(pb.res.cores, made50 * 0.75, 0.01), [pb.res.cores, made50]);
{ const v = B('hub').hub.exchange.biz.find(b => b.id === z.id); check('the shareholder still sees the business with its takings and kind', v.kind === 'lab' && v.take > 0 && v.cut > 0); }

// ---------- building levels 6 to 10 ----------
noMats(pa); const solar = ha.colony.buildings.find(b => b.kind === 'solar');
let r = A('upgrade', { planet: ha.id, building: solar.id });
check('level 6 without materials is refused, and the reason says where materials come from', /Materials come from businesses/.test(r.error || ''), r.error);
const c6 = civ._upCost('solar', 6);
check('level 6 costs Money, the usual things and 10 of each material on its list', c6.alloy === 10 && c6.cores === 10 && c6.money > 0 && c6.metal > 0 && !c6.luxury, c6);
check('level 10 needs 50 of each', civ._upCost('solar', 10).alloy === 50);
{ const v = A('colony', { planet: ha.id }).colony, b = v.buildings.find(x => x.id === solar.id); check('the colony view shows the next level’s cost and time for the page', b.up && b.up.alloy === 10 && b.upMs > 0, b); }
Object.assign(pa.res, { alloy: 1000, cores: 1000, luxury: 1000, contracts: 1000 });
r = A('upgrade', { planet: ha.id, building: solar.id });
check('with the materials it starts, and they are paid', !r.error && pa.res.alloy === 990 && pa.res.cores === 990, r.error);
later(24 * 30); civ._settle(ha);
check('it finishes at level 6', solar.level === 6 && !solar.done, [solar.level, solar.done]);
check('a level above 5 counts half toward raid strength', civ._devOf(ha.colony) === ha.colony.buildings.reduce((a, b) => a + b.level, 0) - 0.5);
check('the colony view shows the upkeep: 50 Money a day for one level above 5', A('colony', { planet: ha.id }).colony.upkeep === 50);
solar.level = 10; check('level 10 is the top', /top level/.test(A('upgrade', { planet: ha.id, building: solar.id }).error || ''));
{ setB(hb, [['dome', 5], ['solar', 1]]); hb.colony.pop = 5; civ.tick(); const d = hb.colony.buildings[0];
  check('levels above 5 need a Thriving colony', tier(hb) < 2 && /Thriving colony or better/.test(B('upgrade', { planet: hb.id, building: d.id }).error || ''), tier(hb)); }

// ---------- upkeep ----------
solar.level = 8; const due = 3 * 50;
const full = civ._derive(ha).supply; pa.res.money = 100;
civ._upkeepDay(clock);
check('unpaid upkeep: the building works at level 5 until a day it is paid', solar.lapse && civ._derive(ha).supply < full && pa.res.money === 100, [solar.lapse, civ._derive(ha).supply, full]);
check('the player is told why, in a full sentence', pa.log.some(l => /couldn’t pay today’s upkeep of .*150 Money.* work at level 5 until a day it is paid\./.test(l.text)));
check('the page sees the lapse', A('colony', { planet: ha.id }).colony.buildings.find(x => x.id === solar.id).lapse === 1);
pa.res.money = 1e6; civ._upkeepDay(clock);
check('paid upkeep: full strength again, and the Money is taken', !solar.lapse && near(civ._derive(ha).supply, full, 0.01) && pa.res.money === 1e6 - due, [solar.lapse, pa.res.money]);
check('the player is told it works again', pa.log.some(l => /Upkeep paid .* full strength again\./.test(l.text)));
rich(pa);

// ---------- the Wonder ----------
noMats(pa); r = A('wonder', { planet: ha.id });
check('a Wonder without materials is refused, and the reason says how to get them', /Hanging Gardens needs .* back other players’ businesses/.test(r.error || ''), r.error);
r = B('wonder', { planet: hb.id }); check('a Wonder in a colony below Thriving is refused', /needs a Thriving colony/.test(r.error || ''), r.error);
Object.assign(pa.res, { alloy: 1000, cores: 1000, luxury: 1000, contracts: 1000 });
const room0 = civ._derive(ha).housing, m0 = pa.res.money; r = A('wonder', { planet: ha.id });
check('it starts and takes its cost', !r.error && m0 - pa.res.money === CFG.wonder32.money && pa.res.alloy === 1000 - CFG.wonder32.alloy && r.colony.wonder && !r.colony.wonder.on, r.error);
check('a second Wonder in the same colony is refused', /already being built/.test(A('wonder', { planet: ha.id }).error || ''));
later(CFG.wonderHours32 - 1); check('it isn’t done before its time', !ha.colony.wonder.on);
later(2); civ._settle(ha);
check('after three days it stands, and the Hanging Gardens give 25% more room', ha.colony.wonder.on && near(civ._derive(ha).housing, room0 * 1.25, room0 * 0.03), [civ._derive(ha).housing, room0]);
check('the owner is told what it does, in a full sentence', pa.log.some(l => /The Hanging Gardens on Novaville is finished\. The colony now has 25% more room for colonists and 10% more Money\./.test(l.text)));

// ---------- ships ----------
const ship = (cls, lvl) => { const s = { id: 'sx' + cls, cls, name: cls, lvl, hp: 9999, hpT: clock, at: pa.home, owner: 'nova', mission: null, paint: 'aqua' }; pa.ships.push(s); return s; };
const d5 = ship('defender', 5), x5 = ship('explorer', 5);
check('an Explorer stops at level 5', /Only warships and Cargo Ships go above level 5/.test(A('shipupgrade', { ship: x5.id }).error || ''));
noMats(pa); check('a warship above level 5 needs materials', !!A('shipupgrade', { ship: d5.id }).error);
Object.assign(pa.res, { alloy: 1000, cores: 1000 });
{ const v = A('state').me.ships.find(s => s.id === d5.id); check('the page sees the top level and the cost with materials', v.top === 7 && v.up.alloy === 30 && v.up.cores === 20, v); }
r = A('shipupgrade', { ship: d5.id }); A('shipupgrade', { ship: d5.id });
check('a Defender goes to level 7 with Alloy and Cores', !r.error && d5.lvl === 7 && pa.res.alloy === 1000 - 30 - 60, [r.error, d5.lvl, pa.res.alloy]);
check('and no further', /top level/.test(A('shipupgrade', { ship: d5.id }).error || ''));

// ---------- stage 31 has none of it ----------
CFG.lightStage = 31;
{ const b = ha.colony.buildings.find(x => x.kind === 'dome'); b.level = 5; noMats(pa); civ._mkTake(z);
  check('stage 31: level 5 is the top again, and businesses make no materials', /top level/.test(A('upgrade', { planet: ha.id, building: b.id }).error || '') && !pa.res.cores && !A('state', { static: true }).static.LATE); }
CFG.lightStage = 32;

// ---------- What's new and the page ----------
const note = NEWS.find(e => e.id === 'late32-1');
check('a What’s new note about the late game, newer than the ones under it', note && note.at > NEWS[NEWS.indexOf(note) + 1].at && note.points.some(p => /Alloy/.test(p) && /Cores/.test(p)) && note.points.some(p => /Wonder/.test(p)) && note.points.some(p => /upkeep/.test(p)));
check('every point is a whole sentence', NEWS.every(e => e.points.every(p => /^[A-Z🪙👪]/u.test(p) && /[.!?]$/.test(p))), NEWS.flatMap(e => e.points).filter(p => !/[.!?]$/.test(p)));
{ const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
  check('the page has the upkeep and Wonder box, the material line on the Exchange and tips for each material', /function lateBox/.test(ui) && /Every business also makes a material each day/.test(ui) && /alloy: 'A late-game material made by Shipwrights/.test(ui) && /Upkeep not paid/.test(ui)); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(q => q.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
