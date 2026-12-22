// Month 1, stage 15 (ULTRALIGHT-UPDATE.md): patrol weeks. After week 4 a new week with an easy, a hard and a heroic goal, every week,
// in turn from fixed lists. Wins, elite raids and the Hive Ark count there as in the month. Goals stay open. Elite raids keep coming.
// Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '15';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civpatrol');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0 };
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: (k, n) => (purse[k] < n ? false : (purse[k] -= n)), petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, home = W.planets[pn.home];
W.nextEventAt = clock + 9999 * H;
const quiet = () => { W.invasions = []; home.colony.lastInv = clock; pn.seen = clock; W.ark = null; W.arkNext = clock + 999 * DAY; };
const weeks = () => N('hub').hub.season.weeks, at = d => { pn.season.t = clock - d * DAY; quiet(); };
const win = () => { const i = civ._spawn(home.id, 'blob'); i.strength = 1; i.hitAt = clock - 1; civ.tick(); home.colony.lastInv = clock; };
N('hub');

at(20); let w = weeks();
check('in the month: weeks 1 to 4, and patrol 1 waits for week 5', w.length === 5 && !w[4].open && w[4].patrol === 1 && w[4].opens === pn.season.t + 28 * DAY, w.map(x => x.name));
at(29); w = weeks();
check('week 5 opens: patrol 1, and patrol 2 shows when it comes', w.length === 6 && w[4].open && !w[5].open && w[4].name === 'Patrol 1');
check('an easy, a hard and a heroic goal, with patrolBubbles', w[4].goals.map(g => g.level).join() === 'easy,hard,heroic' && w[4].goals.every(g => g.bubbles === CFG.patrolBubbles[g.level]));
const p1 = civ._patrol(0).goals.map(g => g.of), p2 = civ._patrol(1).goals.map(g => g.of), p5 = civ._patrol(4).goals.map(g => g.of);
check('each week takes the next goal of each list, so every kind comes back', p1.join() === 'wins,twists,allhands' && p2.join() === 'arkhits,foewins,foeroles' && p5.join() === 'arkhits,twists,allhands', [p1, p2, p5]);
check('the same week has the same goals for everybody and every time', JSON.stringify(civ._patrol(3)) === JSON.stringify(civ._patrol(3)));

// counting
const g1 = () => weeks()[4].goals.find(g => g.level === 'easy');
for (let k = 0; k < 4; k++) win();
check('raids won count in the patrol week', g1().have === 4, g1());
check('and still in the month’s open weeks (goals stay open)', weeks()[0].goals[0].have === 3 && weeks()[1].goals[0].have === 4);
check('a claimed patrol goal pays its Bubbles', (() => { const b = purse.nova, r = N('goal', { goal: g1().id }); return !r.error && purse.nova === b + CFG.patrolBubbles.easy; })());
check('not twice', /already/.test(N('goal', { goal: g1().id }).error));
check('an unfinished one can’t be claimed', /Not done/.test(N('goal', { goal: weeks()[4].goals[1].id }).error));

// the Ark counts in a patrol week too
at(36); W.arkNext = 0; pn.ships = [{ id: 's1', cls: 'defender', name: 'D', lvl: 1, hp: 999, hpT: clock, at: home.id, owner: 'nova', mission: null, paint: 'aqua' }]; civ.tick();
W.ark.hp = 1e6; N('arkstrike', { ships: ['s1'] }); Object.assign(pn.res, { food: 9999, metal: 9999 }); N('arksend', { kind: 'rations', pay: 'res' });
const p2w = weeks()[5].goals.find(g => g.level === 'easy');
check('Ark hits count in patrol 2', p2w.have === 2, p2w);
check('patrol 1’s goals are still there, and its open ones still count', weeks()[4].open && weeks()[4].goals.find(g => g.level === 'heroic').have === 0);

// elite raids keep coming after the month
at(60); delete pn.elite; const E = N('state').me.elite;
check('elite raids still come after the month', E && E.list.length >= CFG.eliteStart);
check('week 9 is patrol 5', weeks()[8].name === 'Patrol 5' && weeks()[8].open && weeks().length === 10);
check('the Hub’s goal dot counts patrol goals', N('state').me.seasonReady >= 0);

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
