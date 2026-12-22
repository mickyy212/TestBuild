// Stage 28, moving between colonies: a family (kids and all) or some grown-ups take a shuttle to another of your colonies,
// for Money and Food per person. Checks the price, who may go, room at the other end, raids, the landing, and stage 27 without it.
process.env.AEROCHAT_LIGHT_STAGE = '28';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civmove');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000; let clock = new Date(2026, 11, 22, 12).getTime(); const realNow = Date.now; Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + JSON.stringify(x) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg, M = CFG.move, W = civ._world(), pn = W.players.nova; W.nextEventAt = clock + 9999 * H;
const home = W.planets[pn.home], col = home.colony;
// a young second colony: one dome level, 3 grown-ups
const two = Object.values(W.planets).find(p => !p.colony && !p.home); two.explored = true;
two.colony = JSON.parse(JSON.stringify(col)); Object.assign(two.colony, { pop: 3, buildings: [{ id: 'b1', kind: 'dome', level: 1, done: null, started: clock, dep: null }], plots: [], buf: {}, founded: clock, t: clock });
delete two.colony.folk; pn.colonies.push(two.id);
const quiet = () => { W.invasions = []; col.lastInv = two.colony.lastInv = clock; pn.seen = clock; };
const view = (pl = home) => { quiet(); return N('colony', { planet: pl.id }).colony; };
const rich = () => Object.assign(pn.res, { money: 99999, food: 99999 });
const room = pl => Math.floor(civ._derive(pl).housing - pl.colony.pop + 1e-9);

// home: a big colony with two families with kids and a home of grown-ups
col.buildings.find(b => b.kind === 'dome').level = 3; col.pop = 12; let v = view();
col.folk.forEach((p, k) => Object.assign(p, { home: Math.floor(k / 4), last: ['Lark', 'Pell', 'Rook'][Math.floor(k / 4)] }, k % 4 === 3 && k < 8 ? { age0: 0, t0: clock, born: clock, parents: [] } : { age0: 30, t0: clock - H, born: null }));
v = view();
check('stage 28: your own colony view has the shuttle box', v.move && v.move.dests.length === 1 && v.move.dests[0].id === two.id, v.move);
check('stage 28: a friend sees no shuttle box', !civ.api('orin', 'Orin', { type: 'civ.colony', planet: home.id }).colony.move);
check('the box gives the price and the room at the other end', v.move.each === M.money && v.move.dests[0].room === room(two), [v.move.each, v.move.dests[0], room(two)]);

// the price
pn.res.money = 0; pn.res.food = 99999;
let r = N('move', { planet: home.id, to: two.id, n: 1 });
check('no Money: no shuttle', /costs/.test(r.error || '') && Math.floor(col.pop) === 12, r);
rich();
r = N('move', { planet: home.id, to: home.id, n: 1 });
check('not to the same colony', /already live/.test(r.error || ''), r);
r = N('move', { planet: home.id, to: Object.values(W.planets).find(p => !p.colony).id, n: 1 });
check('only to one of your own colonies', /own colonies/.test(r.error || ''), r);
r = N('move', { planet: home.id, to: two.id, n: 7 });
check('a shuttle has 6 seats', /1 to 6/.test(r.error || ''), r);

// room at the other end
two.colony.pop = civ._derive(two).housing - 2;
r = N('move', { planet: home.id, to: two.id, n: 3 });
check('no more than the other colony has room for', /has room for 2 more/.test(r.error || ''), r);
two.colony.pop = civ._derive(two).housing; r = N('move', { planet: home.id, to: two.id, n: 3 }); two.colony.pop = 3;
check('a full colony says to build domes', /no room. Build Habitat Dome/.test(r.error || '') && view(two).folk.homes.flatMap(h => h.members).length === 3, r);

// raids stop moving
civ._spawn(two.id, 'gremlin');
r = N('move', { planet: home.id, to: two.id, n: 1 });
check('nobody moves while raiders are coming to either colony', /Raiders/.test(r.error || ''), r);
W.invasions = [];

// a whole family, kids and all
two.colony.buildings[0].level = 3; v = view();
const fam = v.folk.homes[0].members, kidsIn = fam.filter(m => m.kid).length;
let m0 = pn.res.money, f0 = pn.res.food;
r = N('move', { planet: home.id, to: two.id, home: 0 });
const paid = { money: Math.round(m0 - pn.res.money), food: Math.round(f0 - pn.res.food) }, want = M.money * (fam.length - kidsIn + kidsIn * M.kidShare);
check('a family takes the shuttle, kids and all', !r.error && r.moved === fam.length && kidsIn === 1 && !col.folk.some(p => fam.some(m => m.id === p.id)), [r.error, r.moved, fam.length, kidsIn]);
check('each grown-up costs the Money and the Food, kids half', paid.money === Math.round(want) && paid.food === Math.round(M.food * (fam.length - kidsIn + kidsIn * M.kidShare)), [paid, want]);
check('they leave the colony at once: fewer colonists, no new babies in their place', Math.floor(col.pop) === 12 - fam.length && view().folk.homes.flatMap(h => h.members).length === 12 - fam.length, col.pop);
check('the shuttle is on its way, and the box shows it', pn.moves.length === 1 && view().move.trips.length === 1 && view(two).move.trips[0].out === false, pn.moves);
check('the room they need is taken while they fly', view().move.dests[0].room === room(two) - fam.length, [view().move.dests[0].room, room(two)]);
check('the log says who left and what it cost', pn.log.some(l => l.icon === '🚚' && /left Novaville/.test(l.text) && /kids and all/.test(l.text)), pn.log.slice(0, 3));

// grown-ups only: never a home's last grown-up with kids
const homesNow = view().folk.homes, withKid = homesNow.find(h => h.members.some(m => m.kid));
check('the other family with a kid is still here', !!withKid, homesNow.map(h => h.members.map(m => [m.name, m.age])));
r = N('move', { planet: home.id, to: two.id, n: 6 });
check('6 grown-ups go without kids, and the home with a kid keeps its grown-up', !r.error && r.moved === 6 && view().folk.homes.every(h => !h.members.some(m => m.kid) || h.members.some(m => !m.kid)), r.error || r.moved);
r = N('move', { planet: home.id, to: two.id, n: 1 });
check(`${M.atOnce} shuttles at once`, /shuttles on the way/.test(r.error || ''), r);

// landing
const popTwo = two.colony.pop, names = pn.moves[0].folk.map(p => p.first + ' ' + p.last);
clock = Math.max(...pn.moves.map(m => m.arrive)) + 1000; quiet(); civ.tick();
v = view(two);
const newcomers = v.folk.homes.flatMap(h => h.members).filter(m => m.moved);
check('they land and move in: the other colony has them', !(pn.moves || []).length && newcomers.length === fam.length + 6 && Math.floor(two.colony.pop) >= Math.floor(popTwo) + fam.length + 6, [(pn.moves || []).length, newcomers.length, two.colony.pop, popTwo]);
check('a family lands in one home together', new Set(newcomers.filter(m => names.includes(m.name)).map(m => m.home)).size === 1, newcomers.map(m => [m.name, m.home]));
check('they remember where they came from', newcomers.every(m => m.from === 'Novaville'), newcomers.map(m => m.from));
check('grown-ups who land work at once', newcomers.filter(m => !m.kid).length === fam.length - kidsIn + 6);
check('nobody is over 6 in a home, people = colonists', v.folk.homes.every(h => h.members.length <= 6) && v.folk.homes.flatMap(h => h.members).length === Math.floor(two.colony.pop), v.folk.homes.map(h => h.members.length));
check('the landing goes in the log', pn.log.some(l => l.icon === '🚚' && /moved in on/.test(l.text)), pn.log.slice(0, 3));

// a colony keeps 2 colonists, with a grown-up
two.colony.buildings[0].level = 5; col.pop = 3; v = view(); col.folk.forEach(p => Object.assign(p, { age0: 30, t0: clock - H, born: null }));
r = N('move', { planet: home.id, to: two.id, n: 2 });
check(`a colony keeps at least ${M.keep} colonists`, /keep at least/.test(r.error || ''), r);
Object.assign(col.folk[1], { home: col.folk[0].home, age0: 2, t0: clock, born: clock }); Object.assign(col.folk[2], { home: col.folk[0].home, age0: 2, t0: clock, born: clock });
r = N('move', { planet: home.id, to: two.id, n: 1 });
check('the last grown-up at home with kids stays', /Nobody can go/.test(r.error || ''), r);

// no room when they land (raiders knocked the domes down): a family flies back home together
col.pop = 12; col.buildings.find(b => b.kind === 'dome').level = 3; v = view(); rich();
const hv = view().folk.homes, fam2 = hv.find(h => h.members.length >= 2 && h.members.length <= 6);
r = N('move', { planet: home.id, to: two.id, home: hv.indexOf(fam2) });
check("one more family on the way", !r.error, r); if (r.error) { console.log(results.join("\n")); process.exit(1); }
two.colony.buildings[0].level = 1; two.colony.pop = Math.min(two.colony.pop, civ._derive(two).housing);
clock = pn.moves[0].arrive + 1000; quiet(); civ.tick();
check('no room when they land: they fly back to the colony they left', !(pn.moves || []).length && pn.log.some(l => /flew back to Novaville/.test(l.text)) && col.folk.filter(p => p.moved).length === fam2.members.length, [(pn.moves || []).length, pn.log.slice(0, 2)]);

// stage 27: no moving
CFG.lightStage = 27; v = view();
check('stage 27: no shuttle box, and no moving', !v.move && /Unknown request/.test(N('move', { planet: home.id, to: two.id, n: 1 }).error || ''));
CFG.lightStage = 28;
// What's new
const MV = NEWS.findIndex(e => e.id === 'move-1'); // stage 29 put its own note on top
check('whatsnew.js: a note about moving, newer than citizen lives, opens the People tab', MV >= 0 && NEWS[MV].open === 'people' && NEWS[MV].at >= NEWS[MV + 1].at && NEWS[MV + 1].id === 'citizens-1' && NEWS[MV].points.some(p => p.includes(String(M.money))));
fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
