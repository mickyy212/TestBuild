// Stage 34 (STAGE-34-PLAN.md): a small buff to backing other players' businesses. Every stake gets a bigger cut (up to 25% of the takings
// at 50,000 Money, was 20%) and a bigger daily pay (1% of its worth, was 0.8%). And the Backer's bonus: your own businesses take in 2% more
// for each other player's business you back with at least 5,000 Money, up to 10%. Owning alone gets nothing new. Checks the numbers, the
// bonus and its cap, payday, the Exchange screen, the What's new note and the texts on the page. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '34';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civback');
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
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const X = (f = A) => f('hub').hub.exchange, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id, near = (a, b, e) => Math.abs(a - b) <= e;
for (const k of ['nova', 'orin', 'vex']) { rich(W.players[k]); setB(pl(k), lush); pl(k).colony.pop = 60; }
quiet(); civ.tick();
A('bizstart', { planet: pl('nova').id, name: 'Nova Labs', kind: 'lab', target: ai() });
B('bizstart', { planet: pl('orin').id, name: 'Orin Yard', kind: 'yard', target: ai() });
C('bizstart', { planet: pl('vex').id, name: 'Vex Bar', kind: 'cantina', target: ai() });
const by = n => Object.values(E.biz).find(b => b.name === n), za = by('Nova Labs'), zb = by('Orin Yard'), zc = by('Vex Bar'), pb = W.players.orin;
X(B); // opens Orin's Exchange account
const hold = (p, z, worth) => { p.ex.held[z.id] = worth / z.price; p.ex.low = { ...p.ex.held }; };

// ---------- the numbers ----------
check('stage 34 is on', CFG.lightStage === 34);
check('a stake gets up to 25% of the takings and pays 1% a day; the bonus is 2% a business from 5,000 Money, up to 10%',
  JSON.stringify(CFG.stakeCut34) === '[[0,0],[50000,0.25]]' && CFG.bizYield34 === 0.01 && CFG.backFrom34 === 5000 && CFG.backBoost34 === 0.02 && CFG.backBoostMax34 === 0.1);
check('the old stage 31 numbers are kept for lower stages', JSON.stringify(CFG.stakeCut31) === '[[0,0],[50000,0.2]]' && CFG.bizYield === 0.008);
{ const K = A('state', { static: true }).static.EXCH;
  check('the rule book carries the new cut, pay and bonus', K.stake.cut[1][1] === 0.25 && K.yield === 0.01 && K.back && K.back.from === 5000 && K.back.step === 0.02 && K.back.max === 0.1, [K.stake, K.yield, K.back]); }

// ---------- a bigger cut ----------
for (const [worth, cut] of [[10000, 0.05], [25000, 0.125], [50000, 0.25], [90000, 0.25]]) {
  hold(pb, za, worth); const v = X(B).biz.find(b => b.id === za.id);
  check(`${worth.toLocaleString('en')} Money of shares gets ${cut * 100}% of the takings`, near(v.cut, cut, 0.0006), v.cut);
}

// ---------- the Backer's bonus ----------
pb.ex.held = {}; pb.ex.low = {};
const plain = civ._bizTakes(zb);
check('backing nobody gives no bonus', civ._backBoost('orin') === 0 && X(B).backN === 0 && X(B).boost === 0, X(B).boost);
hold(pb, za, 4000);
check('a stake under 5,000 Money does not count', civ._backBoost('orin') === 0);
hold(pb, za, 5000);
check('5,000 Money in another player’s business gives a 2% bonus', civ._backBoost('orin') === 0.02 && X(B).backN === 1, civ._backBoost('orin'));
{ const site = civ._bizTakes(zb); check('the backer’s own business takes in more (2% of its base on top of its site share)', site > plain && site - plain <= Math.ceil(plain * 0.02 / 0.85) + 1, [plain, site]); }
hold(pb, zc, 8000); pb.ex.held[za.id] = 5000 / za.price; pb.ex.low = { ...pb.ex.held };
check('backing two businesses gives 4%', civ._backBoost('orin') === 0.04 && X(B).backN === 2, civ._backBoost('orin'));
pb.ex.held[zb.id] = 100000 / zb.price; pb.ex.low = { ...pb.ex.held };
check('shares in your own business don’t count', civ._backBoost('orin') === 0.04);
CFG.backBoostMax34 = 0.03; check('the bonus stops at its cap', civ._backBoost('orin') === 0.03); CFG.backBoostMax34 = 0.1;
check('the owners of the backed businesses get no bonus from it', civ._backBoost('nova') === 0 && civ._backBoost('vex') === 0);
pb.ex.low = {};
check('on payday only shares held all day count', civ._backBoost('orin', true) === 0 && civ._backBoost('orin') === 0.04);
zc.broke = { day: E.day }; check('a bust business doesn’t count', civ._backBoost('orin') === 0.02); delete zc.broke;

// ---------- payday ----------
pb.ex.held = { [za.id]: 10000 / za.price }; pb.ex.low = { ...pb.ex.held }; za.h = za.h.map(() => za.price);
const take = civ._bizTakes(za, true), pay0 = pb.ex.life.pay, want = take * 0.05 + 0.01 * 10000;
clock += 25 * H; quiet(); civ.tick(); const got = pb.ex.life.pay - pay0;
check('payday pays the bigger cut and 1% a day (roughly, prices move during the day)', got > want * 0.6 && got < want * 1.6, [got, Math.round(want)]);

// ---------- texts ----------
const n = NEWS.find(x => x.id === 'backers34-1');
check('What’s new has the stage 34 note at the top (under the My Galaxy shelf note)', n && NEWS.find(e => /34/.test(e.id)) === n && n.points.length >= 3);
check('every point of the note is a full sentence', n && n.points.every(t => /^[A-Z].{20,}[.!]$/.test(t)), n && n.points);
check('the Exchange screen explains the Backer’s bonus and shows it', /Backing others pays off at home too/.test(UI) && /your Backer’s bonus adds/.test(UI));

console.log(results.join('\n'));
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
