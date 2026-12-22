// Stage 27, citizen lives: every colonist has a home, a family and an age. New colonists are born (no arrivals from nowhere),
// kids grow 1 year an hour and work at 12, raids only take grown-ups, and stage 25 plays exactly as before. Also checks whatsnew.js.
process.env.AEROCHAT_LIGHT_STAGE = '27';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civcitizens');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); const realNow = Date.now; Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + JSON.stringify(x) : ''}`);
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova; W.nextEventAt = clock + 9999 * H;
const pl = W.planets[pn.home], col = pl.colony;
const quiet = () => { W.invasions = []; col.lastInv = clock; pn.seen = clock; };
const view = () => { quiet(); return N('colony', { planet: pl.id }).colony; };

let v = view();
check('stage 27: the colony view has people', v.folk && v.folk.homes.length > 0, v.folk);
check('a new colony starts with grown-ups only', v.folk.kids.length === 0 && v.folk.adults === Math.floor(col.pop), [v.folk.kids.length, v.folk.adults, col.pop]);
// room for more, then three new colonists
col.buildings.find(b => b.kind === 'dome').level = 3;
const had = Math.floor(col.pop); col.pop = had + 3.2; v = view();
const babies = v.folk.homes.flatMap(h => h.members).filter(m => m.born);
check('every new colonist is a baby', babies.length === 3 && babies.every(b => b.age === 0 && b.kid), babies.map(b => [b.name, b.age]));
check('each baby has parents in its home', babies.every(b => b.parents && b.parents.length && v.folk.homes[b.home].members.some(m => !m.kid && b.parents.includes(m.name.split(' ')[0]))), babies.map(b => b.parents));
check('people = colonists, and no home is over 6', v.folk.homes.flatMap(h => h.members).length === Math.floor(col.pop) && v.folk.homes.every(h => h.members.length <= 6));
check('births go in the log', pn.log.filter(l => l.icon === '🍼').length === 3, pn.log.slice(0, 5));
check('births are counted the same as before: pop is not changed by the feature', Math.floor(col.pop) === had + 3);
// raids only take grown-ups
const kidsBefore = v.folk.kids.length;
const inv = civ._spawn(pl.id, 'gremlin'); inv.strength = 999; inv.hitAt = clock - 1000; pn.seen = clock; civ.tick();
const rep = pn.reports[0];
check('a lost raid names who died', rep && !rep.won && rep.lostFolk && rep.lostFolk.length === rep.killed && rep.killed > 0, rep && [rep.won, rep.killed, rep.lostFolk]);
v = view();
check('kids are safe in raids', v.folk.kids.length === kidsBefore && rep.kidsSafe === kidsBefore, [v.folk.kids.length, kidsBefore]);
check('at least one grown-up is left', v.folk.adults >= 1, v.folk.adults);
check('the lost are remembered', v.folk.lost.length === rep.killed);
// growing up
const kidIds = v.folk.kids.map(k => k.id);
clock += 12 * H + 60000; v = view();
const grown = v.folk.homes.flatMap(h => h.members).filter(m => kidIds.includes(m.id));
check('kids start work at 12', kidIds.length > 0 && grown.every(m => !m.kid && m.age === 12) && pn.log.some(l => l.icon === '🎂'), grown.map(m => [m.name, m.age]));
check('ages follow the 1-hour colony year only: grown-ups who were here keep their age', v.folk.homes.flatMap(h => h.members).filter(m => !m.born).every(m => m.age >= 20), v.folk.homes.flatMap(h => h.members).filter(m => !m.born).map(m => m.age));
// a lost dome: people move to homes with room, nobody is over 6
col.buildings.find(b => b.kind === 'dome').level = 1; clock += H; v = view();
check('after losing dome levels nobody is over 6 and people = colonists', v.folk.homes.every(h => h.members.length <= 6) && v.folk.homes.flatMap(h => h.members).length === Math.floor(col.pop), v.folk.homes.map(h => h.members.length));
// hunger (stage 10) takes grown-ups only: kids are fed first and the last grown-up holds on
{
  col.buildings.find(b => b.kind === 'dome').level = 3; col.pop = 8; v = view();
  col.folk.forEach((p, k) => Object.assign(p, k % 2 ? { age0: 0, t0: clock, born: clock, parents: [] } : { age0: 30, t0: clock, born: null })); // 4 grown-ups, 4 babies
  v = view(); const kids0 = v.folk.kids.length, lost0 = (col.lost || []).length;
  if (W.light.start[10]) W.light.start[10] = clock - 99 * H;
  for (let i = 0; i < 12; i++) { pn.res.food = 0; pn.seen = clock; col.lastInv = clock; W.invasions = []; col.t = clock - 3 * H; civ._settle(pl); }
  v = view(); const died = (col.lost || []).slice(0, (col.lost || []).length - lost0);
  check('hunger: kids are safe', kids0 >= 3 && v.folk.kids.length === kids0, [kids0, v.folk.kids.length, col.pop]);
  check('hunger: grown-ups die, named and remembered as lost to hunger, and one is left', died.length > 0 && died.every(x => x.cause === 'hunger') && v.folk.adults >= 1 && pn.log.some(l => l.icon === '🕯️'), [died.length, v.folk.adults, col.pop]);
  col.hungry = 0; pn.res.food = 9999;
}
// stage 25 plays as before
CFG.lightStage = 25; v = view();
check('stage 25: no people in the colony view', !v.folk && Array.isArray(v.people));
const inv2 = civ._spawn(pl.id, 'gremlin'); inv2.strength = 999; inv2.hitAt = clock - 1000; col.lastInv = 0; pn.seen = clock; civ.tick();
check('stage 25: raid reports stay as they were', pn.reports[0] && pn.reports[0].id === inv2.id && !('lostFolk' in pn.reports[0]), pn.reports[0] && Object.keys(pn.reports[0]));
// What's new notes
check('whatsnew.js: newest first, unique ids, a date, a title and points', NEWS.length > 0 && NEWS.every((e, i) => e.id && typeof e.at === 'number' && e.title && e.points.length && (!i || NEWS[i - 1].at >= e.at)) && new Set(NEWS.map(e => e.id)).size === NEWS.length);
fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
