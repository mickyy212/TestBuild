// Stage 9 (ULTRALIGHT-UPDATE.md): signals, expeditions alone and together, and the welcome-back card.
// Rules only: no server, throwaway data. Always stage 26 (stage 9 switches on with it), whatever CFG.lightStage says. On screen: ui-exp-test.js
process.env.AEROCHAT_LIGHT_STAGE = '26';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civexp');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, MIN = 60000, realNow = Date.now; let clock = realNow(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0, zed: 0, bo: 0 }, told = [];
const boot = () => civ.init({ dataDir: DATA, notify: (k, t, d) => told.push([k, d]), broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: () => true, petOf: () => null });
boot();
const as = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), N = as('nova', 'Nova'), P = as('pip', 'Pip'), Z = as('zed', 'Zed'), B = as('bo', 'Bo');
N('found', { ptype: 'lush', name: 'Bubbleton' }); P('found', { ptype: 'desert', name: 'Pipville' }); Z('found', { ptype: 'ocean', name: 'Zedhome' }); B('found', { ptype: 'crystal', name: 'Boport' });
const CFG = civ._cfg; CFG.findChance = [0, 0, 0]; CFG.findBubbles = 0; // museum finds (stage 10) are tested in civ-orders-test
let W = civ._world(); const pl = k => W.players[k];
for (const k in W.light.start) W.light.start[k] = clock - 900 * H; W.nextEventAt = clock + 99999 * H;
let dice = () => 0.5; civ._setRand(() => dice());
const MAXHP = { explorer: 46, defender: 148, interceptor: 100, cargo: 74, cruiser: 340 };
const ship = (id, cls, k, o = {}) => ({ id, cls, name: id, lvl: 1, hp: MAXHP[cls] || 50, hpT: clock, at: pl(k).home, owner: k, mission: null, paint: 'aqua', ...o });
const fresh = (kind = 'wreck', lvl = 1) => { // one known signal, full ships, an even die
  W.expeditions = []; dice = () => 0.5; W.signals = [{ id: 'gA', kind, lvl, x: 420, y: 330, end: clock + 20 * H, by: {} }, { id: 'gB', kind: 'comet', lvl: 1, x: 700, y: 500, end: clock + 20 * H, by: {} }, { id: 'gC', kind: 'camp', lvl: 3, x: 300, y: 600, end: clock + 20 * H, by: {} }];
  for (const k of Object.keys(purse)) { const p = pl(k); p.seen = clock; p.tech = []; p.trips = 0; p.expTrips = []; p.recap = null; p.ships = []; purse[k] = 0; for (const r of Object.keys(p.res)) p.res[r] = 1000; for (const id of p.colonies) Object.assign(W.planets[id].colony, { pop: 0, t: clock, lastInv: clock, buildings: [] }); }
  W.invasions = []; told.length = 0;
};
const fly = k => { clock = Math.max(...pl(k).ships.filter(s => s.mission).map(s => s.mission.arrive)) + 1; for (const p of Object.values(W.players)) p.seen = clock; civ.tick(); };
const sig = (me, id = 'gA') => me.signals.find(g => g.id === id);

// ---------- signals ----------
{ W.signals = []; let seed = 3; dice = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let min = 1e9, pair = 1e9, stars = [0, 0, 0], easy = true, kinds = true;
  for (let i = 0; i < 400; i++) { W.signals = []; civ.tick(); const g = W.signals; if (g.length !== 3) { min = -1; break; }
    easy = easy && g.some(q => q.lvl === 1); kinds = kinds && new Set(g.map(q => q.kind)).size === 3;
    for (const q of g) { stars[q.lvl - 1]++; min = Math.min(min, ...[...W.systems, ...Object.values(W.planets)].map(p => Math.hypot(p.x - q.x, p.y - q.y))); for (const o of g) if (o !== q) pair = Math.min(pair, Math.hypot(o.x - q.x, o.y - q.y)); } }
  check('always 3 signals, each a different kind, one of them easy', min > 0 && easy && kinds, [min, easy, kinds]);
  check('a signal never sits on a planet, a star or another signal', min >= 45 && pair >= 60, [min, pair]);
  check('more easy ones than hard ones, and some of each', stars[0] > stars[1] && stars[1] > stars[2] && stars[2] > 20, stars); dice = () => 0.5; }
{ fresh(); const g = W.signals[0]; g.end = clock + MIN; clock += 2 * MIN; civ.tick(); check('a faded signal makes room for a new one', !W.signals.includes(g) && W.signals.length === 3); }
{ fresh(); W.signals = []; for (const p of Object.values(W.players)) p.seen = clock - 100 * H; civ.tick(); check('nobody around: no new signals', W.signals.length === 0); }

// ---------- sending ----------
fresh(); pl('nova').ships = [ship('e1', 'explorer', 'nova'), ship('d1', 'defender', 'nova'), ship('p1', 'colony', 'nova'), ship('t1', 'tourist', 'nova'), ship('c1', 'cargo', 'nova'), ship('e2', 'explorer', 'nova'), ship('x1', 'explorer', 'nova', { hp: 0, hpT: clock })];
let me = N('state').me, g = sig(me);
check('the plan lists the ships that can go, with what they are good at', g.ships.map(s => s.id).join() === 'e1,d1,c1,e2,x1' || g.ships.map(s => s.id).join() === 'e1,d1,c1,e2', g.ships.map(s => s.id));
check('an Explorer scouts double, a Cargo Ship carries 250, a Defender has 19 firepower', g.ships[0].scout === 16 && g.ships.find(s => s.id === 'c1').haul === 250 && g.ships.find(s => s.id === 'd1').fight === 19, g.ships);
const no = (d, f = N) => f('expsend', { signal: 'gA', ...d }).error || '';
check('refused: no ships, a Colony Pod, a Tourist Liner, a broken ship, an unknown ship, a wrong signal', !!no({ ships: [] }) && !!no({ ships: 'e1' }) && !!no({ ships: ['p1'] }) && !!no({ ships: ['t1'] }) && !!no({ ships: ['zz'] }) && !!no({ signal: '__proto__', ships: ['e1'] }) && !!no({ join: 'x99', ships: ['e1'] }));
check('refused: more than 3 ships', /up to 3/.test(no({ ships: ['e1', 'd1', 'c1', 'e2'] })));
check('a refusal costs nothing', !pl('nova').ships.some(s => s.mission) && !W.expeditions.length && !W.signals[0].by.nova);
let r = N('expsend', { signal: 'gA', ships: ['e1', 'c1', 'c1'] });
check('they fly together, as fast as the slowest', !r.error && r.flying === 2 && r.eta === Math.max(...g.ships.filter(s => ['e1', 'c1'].includes(s.id)).map(s => s.eta)) && new Set(pl('nova').ships.filter(s => s.mission).map(s => s.mission.arrive)).size === 1, r.error || r);
check('each captain goes to a signal once', /already went/.test(no({ ships: ['d1'] })));
check('choosing before they arrive is refused', /aren’t there/.test(N('expchoose', { exp: W.expeditions[0].id, choice: 'bridge' }).error || ''));
check('the Star Map shows them on their way', (() => { const t = N('map').traffic.find(x => x.id === 'e1'); return t && t.to.x === 420 && t.type === 'exp'; })());
fly('nova'); let x = W.expeditions[0];
check('they arrive, and the lead hears about it', x.here && told.some(([k, d]) => k === 'nova' && d.kind === 'log' && /reached the Drifting Freighter ★/.test(d.entry.text)));
me = N('state').me; check('they wait there', pl('nova').ships[0].mission && me.exps[0].here && me.exps[0].mine && me.ships[0].pos.x === 420, me.exps);
check('the card’s chances: ¾ of what it asks = the sum', me.exps[0].options.find(o => o.id === 'hold').chance === Math.round(.75 * 270 / 200 * 100 > 95 ? 95 : .75 * 270 / 200 * 100) && me.exps[0].options.find(o => o.id === 'safe').chance === 100, me.exps[0].options);
check('only the lead chooses, and only a real choice', !!P('expchoose', { exp: x.id, choice: 'safe' }).error && !!N('expchoose', { exp: x.id, choice: 'song' }).error && !!N('expchoose', { exp: '__proto__', choice: 'safe' }).error);

// ---------- what happens ----------
const go = (kind, lvl, choice, classes, roll, o = {}) => { fresh(kind, lvl); if (o.tech) pl('nova').tech = o.tech; pl('nova').ships = classes.map((c, i) => ship('s' + i, c, 'nova')); const s = N('expsend', { signal: 'gA', ships: classes.map((c, i) => 's' + i) }); if (s.error) return s; fly('nova'); const before = { ...pl('nova').res }; N('state'); const t0 = clock; dice = () => roll; const v = N('expchoose', { exp: W.expeditions[0].id, choice }); dice = () => 0.5; return { ...v, before, t0, ships: pl('nova').ships }; };
r = go('wreck', 1, 'hold', ['cargo'], 0.5);
check('it works: the reward of the card and 5 Bubbles', r.result.won && pl('nova').res.metal === r.before.metal + 140 && pl('nova').res.titanium === r.before.titanium + 5 && purse.nova === 5 && !r.result.rare, r.result);
{ const s = r.ships[0]; check('then they fly home, as long as they flew out', s.mission.back - r.t0 === s.mission.arrive - s.mission.depart && s.mission.arrived, s.mission); clock = s.mission.back + 1; civ.tick(); check('and land there', !s.mission && s.at === pl('nova').home && s.hp > 70); }
check('the expedition is closed, and cannot be chosen twice', !W.expeditions.length && !!N('expchoose', { exp: 'x1', choice: 'hold' }).error);
r = go('wreck', 3, 'bridge', ['explorer', 'explorer', 'explorer'], 0.1); check('3 stars: 3 times the reward, 15 Bubbles, and here a rare extra', r.result.won && r.result.got.science === 180 && r.result.bub === 15 && r.result.rare && r.result.got.alientech === 3, r.result);
r = go('vault', 1, 'blast', ['defender'], 0.99); { const s = r.ships[0]; check('a fight that goes wrong: damaged, never destroyed, half the safe reward', !r.result.won && r.result.hurt.length === 1 && s.hp > 0 && s.hp < MAXHP.defender * .8 && r.result.got.science === 10 && !purse.nova, [r.result, s.hp]); }
{ fresh('vault', 1); pl('nova').ships = [ship('s0', 'defender', 'nova', { hp: 2 })]; N('expsend', { signal: 'gA', ships: ['s0'] }); fly('nova'); dice = () => 0.99; N('expchoose', { exp: W.expeditions[0].id, choice: 'blast' }); check('even a nearly broken ship comes home', pl('nova').ships[0].hp >= 1); }
r = go('wreck', 1, 'bridge', ['explorer'], 0.99); { const s = r.ships[0]; check('scouting that goes wrong: unharmed, home 90 minutes later', !r.result.won && r.result.lost && s.hp >= MAXHP.explorer && s.mission.back - r.t0 === s.mission.arrive - s.mission.depart + 90 * MIN, [s.hp, s.mission]); }
r = go('camp', 3, 'safe', ['explorer'], 0.999); check('playing it safe always works, without Bubbles', r.result.won && r.result.safe && r.result.got.science === 60 && !r.result.bub && !purse.nova && !r.result.rare, r.result);
{ const a = go('wreck', 1, 'hold', ['cargo'], 0.5).result.got.metal, b = go('wreck', 1, 'hold', ['cargo'], 0.5, { tech: ['survey'] }).result.got.metal; check('Long-Range Survey works here: +60%', b === Math.round(a * 1.6), [a, b]); }
{ fresh('camp', 3); pl('nova').ships = [ship('s0', 'interceptor', 'nova'), ship('s1', 'interceptor', 'nova')]; const ch = () => { N('expsend', { signal: 'gA', ships: ['s0', 's1'] }); return N('state').me.exps[0].options.find(o => o.id === 'ambush').chance; }; const a = ch(); fresh('camp', 3); pl('nova').tech = ['detect']; pl('nova').ships = [ship('s0', 'interceptor', 'nova'), ship('s1', 'interceptor', 'nova')]; check('Rare Planet Detection: +10%', ch() - a === 10, a); }

// ---------- the number on the card against 2,000 real ones ----------
for (const [kind, lvl, choice, classes] of [['wreck', 1, 'bridge', ['explorer']], ['camp', 3, 'ambush', ['interceptor', 'interceptor']], ['comet', 2, 'ice', ['cargo']]]) {
  let seed = 11, won = 0, said = 0; const runs = 2000, roll = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < runs; i++) { fresh(kind, lvl); pl('nova').ships = classes.map((c, j) => ship('s' + j, c, 'nova')); N('expsend', { signal: 'gA', ships: classes.map((c, j) => 's' + j) }); fly('nova'); const e = N('state').me.exps[0]; said = e.options.find(o => o.id === choice).chance; dice = roll; if (N('expchoose', { exp: e.id, choice }).result.won) won++; }
  check(`the chance on the card is the real one: ${choice} ${'★'.repeat(lvl)} (${said}%)`, Math.abs(won / runs * 100 - said) < 3.5, [said, won / runs * 100]);
}

// ---------- together ----------
fresh('camp', 3); pl('nova').ships = [ship('n1', 'interceptor', 'nova')]; pl('pip').ships = [ship('p1', 'interceptor', 'pip')]; pl('zed').ships = [ship('z1', 'explorer', 'zed')]; pl('bo').ships = [ship('b1', 'defender', 'bo')];
N('expsend', { signal: 'gA', ships: ['n1'] }); x = W.expeditions[0];
check('a friend sees that they can join', sig(P('state').me).join[0].lead === 'Nova');
const alone = N('state').me.exps[0].options.find(o => o.id === 'ambush').chance;
fly('nova'); r = P('expsend', { signal: 'gA', ships: ['p1'], join: x.id }); check('and joins, also when the lead is already there', !r.error && x.crew.pip === 1 && W.expeditions.length === 1 && told.some(([k, d]) => k === 'nova' && d.kind === 'log' && /Pip is joining/.test(d.entry.text)), r.error || x);
check('ships on their way do not count yet', N('state').me.exps[0].options.find(o => o.id === 'ambush').chance === alone);
fly('pip'); check('once they are there, they do', N('state').me.exps[0].options.find(o => o.id === 'ambush').chance > alone + 15);
check('a helper does not choose, and the lead cannot walk out', /leads this/.test(P('expchoose', { exp: x.id, choice: 'safe' }).error || '') && !!N('expleave', { exp: x.id }).error);
Z('expsend', { signal: 'gA', ships: ['z1'], join: x.id }); check('three captains at most', /full/.test(B('expsend', { signal: 'gA', ships: ['b1'], join: x.id }).error || ''));
{ const z = pl('zed').ships[0]; clock += MIN; for (const p of Object.values(W.players)) p.seen = clock; const a = { n: pl('nova').res.alientech, p: pl('pip').res.alientech, z: pl('zed').res.alientech }; N('state'); dice = () => 0.2; r = N('expchoose', { exp: x.id, choice: 'ambush' }); dice = () => 0.5;
  check('everybody gets a full share, also who was still on their way', r.result.won && pl('nova').res.alientech === a.n + 6 && pl('pip').res.alientech === a.p + 6 && pl('zed').res.alientech === a.z + 6 && purse.pip === 15 && purse.zed === 15, [r.result, purse]);
  check('that ship turns round right there', z.mission.back - clock <= MIN + 2 && z.mission.back > clock, z.mission); }
fresh('camp', 3); pl('nova').ships = [ship('n1', 'interceptor', 'nova')]; pl('pip').ships = [ship('p1', 'interceptor', 'pip')]; N('expsend', { signal: 'gA', ships: ['n1'] }); x = W.expeditions[0]; P('expsend', { signal: 'gA', ships: ['p1'], join: x.id }); r = P('expleave', { exp: x.id });
check('a helper can call their ships home', !r.error && !x.crew.pip && pl('pip').ships[0].mission.back >= clock && !P('state').me.exps.length, r.error || ''); civ.tick(); clock += MIN; civ.tick(); check('…and they get there', !pl('pip').ships[0].mission);

// ---------- nobody is left out there ----------
fresh('wreck', 1); pl('nova').ships = [ship('s0', 'cargo', 'nova')]; N('expsend', { signal: 'gA', ships: ['s0'] }); W.signals[0].end = clock + 1; { const a = pl('nova').ships[0].mission.arrive; clock = a + 1; civ.tick(); check('a signal that fades meanwhile still counts', W.expeditions[0].here); clock = a + CFG.expWaitHours * H - MIN; civ.tick(); check('ships wait 12 hours for a choice', !!W.expeditions.length); clock = a + CFG.expWaitHours * H + 1; const m = pl('nova').res.science; civ.tick(); check('then they play it safe by themselves', !W.expeditions.length && pl('nova').res.science === m + 20 && pl('nova').expTrips[0].auto && pl('nova').ships[0].mission.back > 0, pl('nova').expTrips); }
fresh('wreck', 1); pl('nova').ships = [ship('s0', 'defender', 'nova')]; N('expsend', { signal: 'gA', ships: ['s0'] }); { const i = civ._spawn(pl('nova').home, 'gremlin'); check('a ship out there does not guard the colony', civ._defense(i).ships === 0); W.invasions = []; }
fly('nova'); civ.flush(true); { const id = W.expeditions[0].id; boot(); W = civ._world(); check('an expedition survives a restart', N('state').me.exps[0].id === id && N('state').me.exps[0].here); }
CFG.lightStage = 25; civ.tick(); r = N('state'); check('stage 9 switched off: the ships fly home by themselves', !r.me.signals && !r.me.exps && pl('nova').ships[0].mission.back > 0, pl('nova').ships[0].mission); clock = pl('nova').ships[0].mission.back + 1; civ.tick(); check('…and land', !pl('nova').ships[0].mission); CFG.lightStage = 26;

// ---------- welcome back ----------
fresh(); const home = W.planets[pl('nova').home]; N('state'); clock += 2 * H; { const rr = N('state').me.recap; check('2 hours away: no card', !rr, [rr, pl('nova').seen, clock]); }
fresh(); pl('nova').res.food = 40; Object.assign(home.colony, { pop: 20, plots: [{ crop: 'corn', planted: clock, ready: clock + H }, { crop: 'carrot', planted: clock, ready: clock + MIN }], buildings: [['dome', 5], ['solar', 5], ['farm', 1], ['market', 3]].map(([kind, level], i) => ({ id: 'b' + i, kind, level, done: i === 2 ? clock + H : null, started: clock, dep: null })) }); pl('nova').research = { id: 'drills', start: clock, done: clock + H };
N('state'); const t0 = clock; { const i = civ._spawn(home.id, 'gremlin'); i.strength = 5; i.hitAt = clock + 2 * H; for (let k = 0; k < 10; k++) { clock += .45 * H; civ.tick(); } pl('nova').res.money += 77; }
me = N('state').me; let c = me.recap;
check('4.5 hours away: a card', c && Math.abs(c.to - c.from - 4.5 * H) < 2000, c);
check('it has what came in', c && c.change.metal === pl('nova').reports[0].loot.metal && c.change.money > 77 + pl('nova').reports[0].loot.money && !c.change.crystal, [c && c.change, pl('nova').reports[0]]);
check('the raid, what finished, and what is ready', c && c.raids.length === 1 && c.raids[0].won && c.raids[0].planet === home.name && c.done.some(d => /Better Drills\.$/.test(d.text)) && c.done.some(d => /Farming Station/.test(d.text)) && c.wait.energy > 0 && c.crops.ripe === 1 && c.crops.wilted === 1, c);
clock += 4 * H; pl('nova').res.money += 3; me = N('state').me; check('not seen yet: the next absence is added to it', me.recap.from === c.from && me.recap.change.money >= c.change.money + 3 && me.recap.to > c.to, me.recap);
N('recapok'); check('once closed, it is gone', !N('state').me.recap);
check('a new player gets none', (() => { const q = as('new', 'New'); q('state'); clock += 9 * H; return !q('state').me.recap; })());

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(q => q.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
