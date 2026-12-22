// Stage 26, The long climb (ULTRALIGHT-UPDATE.md, from claude/aero-pacing): slow top building levels, quick repairs of what raiders broke.
// Its research and exploring parts went into stage 25. 
// Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '26';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civclimb');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, MIN = 60000; let clock = new Date(2026, 11, 21, 12).getTime(); const realNow = Date.now; Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const boot = () => { civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5); };
boot();
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg; let W, pn, home;
const hold = () => { W = civ._world(); pn = W.players.nova; home = W.planets[pn.home]; W.nextEventAt = clock + 9999 * H; }; hold();
const rich = () => Object.assign(pn.res, { food: 99999, metal: 99999, minerals: 99999, energy: 99999, money: 99999, science: 99999, crystal: 9999, titanium: 9999, quantum: 999, alientech: 999 });
const set = kinds => { home.colony.buildings = kinds.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: null })); Object.assign(home.colony, { t: clock, pop: 40, buf: {}, farmUp: [], plots: [], lastInv: clock, fix: null }); W.invasions = []; pn.tech = []; pn.research = null; pn.ships = []; pn.seen = clock; rich(); };
const took = level => { set([['dome', level - 1], ['solar', 5]]); const r = N('upgrade', { planet: home.id, building: 'b1' }), b = home.colony.buildings[0]; return r.error ? r.error : (b.done - b.started) / MIN; };

// ---------- levels ----------
const at = s => { CFG.lightStage = s; const r = [2, 3, 4, 5].map(took); CFG.lightStage = 26; return r; }, old = at(25), slow = at(26);
check('level 2 takes as long as before', slow[0] === old[0], [old, slow]);
check('levels 3, 4 and 5 take 4, 35 and 60 times as long', [4, 35, 60].every((k, i) => Math.abs(slow[i + 1] / old[i + 1] - k) < 0.01), [old, slow]);
check('a level 5 dome takes between half a day and two days', slow[3] > 12 * 60 && slow[3] < 48 * 60, slow[3]);
set([['dome', 4], ['solar', 5]]); const v = N('colony', { planet: home.id }).colony;
check('the page gets the same times', Math.abs(v.buildMs.dome[4] / MIN - slow[3]) < 0.01 && v.buildings[0].againMs === undefined, [v.buildMs.dome, v.buildings[0]]);

// ---------- what raiders break ----------
set([['turret', 5], ['solar', 2]]); { const i = civ._spawn(home.id, 'gremlin'); i.strength = 1e6; clock = i.hitAt + 1; pn.seen = clock; N('state'); }
let b = home.colony.buildings.find(x => x.top); check('a raid remembers the level it broke', !!b && b.kind === 'turret' && b.top === 5 && b.level < 5, home.colony.buildings);
set([['dome', 4], ['solar', 5]]); home.colony.buildings[0].top = 5; b = home.colony.buildings[0];
const quick = N('colony', { planet: home.id }).colony.buildings[0].againMs; N('upgrade', { planet: home.id, building: 'b1' });
check('a broken level goes back up at the old speed, and the page says so', Math.abs((b.done - b.started) / MIN - old[3]) < 0.01 && quick === b.done - b.started, [(b.done - b.started) / MIN, old[3], quick]);
civ.flush(true); boot(); hold(); check('…also after a restart', home.colony.buildings[0].top === 5);
set([['dome', 3], ['solar', 5]]); home.colony.buildings[0].top = 4; N('upgrade', { planet: home.id, building: 'b1' }); clock = home.colony.buildings[0].done + 1; N('state'); rich(); N('upgrade', { planet: home.id, building: 'b1' }); b = home.colony.buildings[0];
check('a level you never had is still slow', b.level === 4 && Math.abs((b.done - b.started) / MIN - slow[3]) < 0.01, b);

set([['dome', 4], ['solar', 5]]); home.colony.buildings[0].top = 5; CFG.lightStage = 25; N('upgrade', { planet: home.id, building: 'b1' }); b = home.colony.buildings[0];
check('at stage 25 every level takes the old time', Math.abs((b.done - b.started) / MIN - old[3]) < 0.01); CFG.lightStage = 26;

Date.now = realNow; civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
