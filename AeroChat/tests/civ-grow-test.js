// Stage 34 (STAGE-34-PLAN.md, "Rewards grow with the player"): the daily crate, co-op events, expeditions, explorer finds and the visit
// tip were fixed numbers sized for day 1. From stage 34 they grow with the player's Money an hour (grow34.base = 1x, up to grow34.max),
// only for Money, Food, Metal, Energy and Minerals. Also: a construction can be finished with Science (rushSci34 Science per Money).
// Checks a new player gets the old numbers, a rich one gets up to 20x, rare resources don't grow, stage 32 is unchanged, the Science rush
// and the texts on the page. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '34';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civgrow');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const UI = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, pl = k => W.planets[W.players[k].home];
W.nextEventAt = clock + 99999 * H;
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const setB = (p, list) => { p.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); p.colony.t = clock; p.colony.nextB = list.length; };
const yday = () => new Date(clock - 24 * H).toISOString().slice(0, 10); // dayKey is UTC
const OLD7 = { food: 220, metal: 220, energy: 120, minerals: 120, science: 70, money: 50, crystal: 20, quantum: 1 };
quiet(); civ.tick();

check('stage 34 is on, with the dials', CFG.lightStage === 34 && CFG.grow34.base === 30 && CFG.grow34.max === 20 && CFG.rushSci34 === 2
  && JSON.stringify(CFG.grow34.res) === JSON.stringify(['money', 'food', 'metal', 'energy', 'minerals']));

// a new player earns less than grow34.base an hour: the crate is the old crate
const r0 = A('hub').hub.daily.reward;
check('a new player sees the old day-1 crate', r0.money === 20 && r0.metal === 100 && r0.food === 100 && r0.science === 10, r0);
pa.daily = { day: '1999-01-01', streak: 1 }; // no streak

// a rich colony: lots of Trade Markets and colonists
setB(pl('nova'), [['dome', 5], ['dome', 5], ['solar', 5], ['solar', 5], ['market', 5], ['market', 5], ['market', 5], ['market', 5], ['farm', 5], ['farm', 5]]);
pl('nova').colony.pop = 120; quiet(); civ.tick();
const v = A('hub').hub, mph = v && civ._moneyPerHour ? civ._moneyPerHour('nova') : null;
const f = v.daily.reward.money / 20; // streak 1 crate has 20 Money
check('a rich player gets a bigger crate, up to 20x', f > 1 && f <= 20, { f, reward: v.daily.reward });
check('Science, Crystal and Quantum in the crate don’t grow', v.daily.reward.science === 10 && !v.daily.reward.quantum, v.daily.reward);
const before = { ...pa.res };
const got = A('daily').got || A('hub').hub.daily;
check('opening the crate pays what it showed', pa.res.money - before.money === v.daily.reward.money && pa.res.metal - before.metal === v.daily.reward.metal, { got: pa.res.money - before.money, shown: v.daily.reward.money });

// the cap: a huge income still gives at most 20x
pl('nova').colony.pop = 5000; for (const b of pl('nova').colony.buildings) b.level = 5;
setB(pl('nova'), Array.from({ length: 10 }, () => ['market', 5])); pl('nova').colony.pop = 5000; quiet(); civ.tick();
pa.daily = { day: yday(), streak: 6 };
const r7 = A('hub').hub.daily.reward;
check('day 7 crate at the cap is 20x the old one for the five common resources', r7.money === 1000 && r7.metal === 4400 && r7.food === 4400 && r7.energy === 2400 && r7.minerals === 2400, r7);
check('day 7 crate at the cap keeps Science, Crystal and Quantum', r7.science === 70 && r7.crystal === 20 && r7.quantum === 1, r7);

// expeditions show grown loot too
const sig = (A('hub').hub.signals || [])[0];
if (sig) check('expedition loot shown grows for a rich player', Object.values(sig.loot).some(l => (l.money || 0) > 70 || (l.metal || 0) > 140), sig.loot);

// the visit tip grows with the host's income
W.planets[pl('nova').id].colony.lastInv = clock;
const tip0 = pa.res.money;
B('visit', { planet: pl('nova').id });
check('the visit tip grows with the host’s income (was 5 Money)', pa.res.money - tip0 > 5 && pa.res.money - tip0 <= 100, pa.res.money - tip0);

// Science rush
pa.res.money = 1e7; pa.res.science = 1e6; pa.res.metal = 1e8; pa.res.food = 1e8; pa.res.energy = 1e8; pa.res.minerals = 1e8; pa.res.crystal = 1e7; pa.res.quantum = 1e6;
const col = pl('nova').colony; col.buildings[0].level = 3;
const up = A('upgrade', { planet: pl('nova').id, building: col.buildings[0].id });
const b = col.buildings.find(x => x.done); pa.res.money = 0;
check('an upgrade is running', !!b, up && up.error);
if (b) {
  const noMoney = A('rush', { planet: pl('nova').id, building: b.id });
  check('without Money, a plain rush fails', !!noMoney.error, noMoney);
  const s0 = pa.res.science, r = A('rush', { planet: pl('nova').id, building: b.id, with: 'science' });
  check('a Science rush finishes it for Science only', !r.error && !b.done && s0 - pa.res.science > 0 && pa.res.money === 0, r.error || r);
  check('the Science rush costs rushSci34 Science per Money', r.cost && r.cost.science % CFG.rushSci34 === 0 && r.cost.science >= CFG.rushMin24 * CFG.rushSci34, r.cost);
}

// texts and notes
check('the page has the Science rush button', UI.includes("with: 'science'") && UI.includes('ST.CFG.rushSci'));
check('the tourist button no longer claims 3 Money a tourist from stage 24', UI.includes('h of the host colony’s Money'));
const note = NEWS.find(n => n.id === 'grow34-1');
check('What’s new note grow34-1 is there', !!note && /crate/i.test(note.points.join(' ')) && /Science/.test(note.points.join(' ')), note);

// stage 32 is unchanged
CFG.lightStage = 32;
pa.daily = { day: yday(), streak: 6 };
const r32 = A('hub').hub.daily.reward;
check('at stage 32 the crate is the old one, however rich', JSON.stringify(r32) === JSON.stringify(OLD7), r32);
pa.res.money = 1e7; col.buildings[1].level = 3; A('upgrade', { planet: pl('nova').id, building: col.buildings[1].id }); const b2 = col.buildings.find(x => x.done);
if (b2) { pa.res.money = 0; b2.done = clock + 5 * H; const r = A('rush', { planet: pl('nova').id, building: b2.id, with: 'science' }); check('at stage 32 a Science rush is a plain Money rush (fails without Money)', !!r.error, r); }
CFG.lightStage = 34;

console.log(results.join('\n'));
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(fails ? `${fails} of ${results.length} grow checks failed` : `all grow checks passed (${results.length})`);
process.exit(fails ? 1 : 0);
