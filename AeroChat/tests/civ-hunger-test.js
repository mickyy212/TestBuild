// Stage 30: colonists can go 12 hours without Food before anybody starves, instead of 2 (HUNGER-GRACE.md; 24 until 2026-12-19).
// Checks the 12 hours, the reminder and the messages, colonies that were already hungry when it goes live, a long break,
// recovering, stage 29 without it, the What's new note and the texts on the page. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '30';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civhunger');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const H = 3600000, realNow = Date.now; let clock = new Date(2026, 11, 22, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const told = [];
civ.init({ dataDir: DATA, notify: (k, t, d) => told.push([k, d]), broadcast: () => {}, award: () => {}, spend: () => true, petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, home = W.planets[pn.home];
for (const k in W.light.start) W.light.start[k] = clock - 900 * H; W.nextEventAt = clock + 99999 * H;
const lean = [['dome', 5], ['solar', 5]];
const fresh = (hungry = 0) => {
  Object.assign(home.colony, { buildings: lean.map(([kind, level], i) => ({ id: 'b' + i, kind, level, done: null, started: clock, dep: null })), pop: 30, t: clock, buf: {}, plots: [], farmUp: [], feast: 0, hungry, starved: 0, lastInv: clock });
  delete home.colony.folk; pn.seen = clock; pn.protectedUntil = clock + 9999 * H; pn.foodWarned = false; pn.res.food = 0; W.invasions = []; told.length = 0;
};
const pass = (h, step = 0.5, here = true) => { for (let i = 0; i < h / step; i++) { clock += step * H; if (here) pn.seen = clock; civ.tick(); } };
const logs = re => told.filter(([k, d]) => k === 'nova' && d.kind === 'log' && re.test(d.entry.text)).map(([, d]) => d.entry.text);
const near = (a, b, e = 1) => Math.abs(a - b) <= e;

// ---------- the 12 hours ----------
check('stage 30 is on, with 12 hours', CFG.lightStage === 30 && CFG.hungerGrace === 12 && CFG.hungerGraceOld === 2);
fresh(); N('state');
{ const v = N('colony', { planet: home.id }).colony.hunger, L = N('state', { static: true }).static.CFG.light; check('the colony screen and the rule book say 12 hours', v && v.grace === 12 && L.hungerGrace === 12, [v, L.hungerGrace]); }
fresh(); pass(11);
check('11 hours without Food: nobody starves', home.colony.pop >= 30 && near(home.colony.hungry, 11, 0.6), [home.colony.pop, home.colony.hungry]);
check('a message says they run out, and that starving starts after 12 hours', logs(/run out of Food\. They start to starve after 12 hours/).length === 1, told.map(x => x[1].entry && x[1].entry.text));
{ const r = logs(/start to starve in about/); check('one reminder, about 6 hours before', r.length === 1 && /no Food for 6 hours\. They start to starve in about 6 hours/.test(r[0]), r); }
{ const a0 = home.colony.pop; pass(7); const a = home.colony.pop; check('after 12 hours they starve, about 5% an hour', a < a0 * 0.87 && a > a0 * 0.7, [a0, a]);
  check('and a message says why', logs(/are starving after 12 hours without Food/).length === 1, logs(/starving/)); }
fresh(); pn.res.food = 3 * civ._derive(home).eats; pass(1);
check('the low Food warning says 12 hours too', logs(/Food for about \d+ hours? more\. If it runs out, they start to starve after 12 hours without any\./).length === 1, told.map(x => x[1].entry && x[1].entry.text));

// ---------- colonies that were already hungry when stage 30 goes live ----------
CFG.lightStage = 29; fresh(); pass(6);
const lost29 = home.colony.pop, hungry29 = home.colony.hungry;
check('stage 29 for comparison: 2 hours, then they starve', CFG.lightStage === 29 && lost29 < 28 && near(hungry29, 6, 0.6) && N('colony', { planet: home.id }).colony.hunger.grace === 2, [lost29, hungry29]);
CFG.lightStage = 30; pass(5);
check('stage 30 goes live: the 12 hours count from when the Food ran out, so starving stops until then', home.colony.pop === lost29 && near(home.colony.hungry, 11, 0.6), [lost29, home.colony.pop, home.colony.hungry]);
check('colonists already lost do not come back', home.colony.pop < 30);
pass(3); check('after 12 hours without Food they starve again', home.colony.pop < lost29, [lost29, home.colony.pop]);
fresh(40); pass(2); check('a colony past 12 hours keeps starving', home.colony.pop < 30, home.colony.pop);

// ---------- a long break, and recovering ----------
fresh(); pass(24 * 21, 4, false);
check('three weeks away with no Food: only the first day counts, so they starve for 12 hours and then stop', home.colony.pop < 30 * 0.6 && home.colony.pop > 30 * 0.5 && near(home.colony.hungry, 24, 0.6), [home.colony.pop, home.colony.hungry]);
fresh(); pass(10); pn.res.food = 1e5; pass(3);
check('with Food again they recover twice as fast: 10 hours hungry, 3 fed, 4 left', near(home.colony.hungry, 4, 0.6) && home.colony.pop >= 30, [home.colony.hungry, home.colony.pop]);
pass(2); check('then they are not hungry at all', home.colony.hungry === 0, home.colony.hungry);

// ---------- What's new and the page ----------
const top = NEWS.find(e => e.id === 'hunger12-1'), at = NEWS.indexOf(top);
check('a What’s new note about the 12 hours, newer than the ones under it', top && /12 hours/.test(top.title) && top.points.some(p => /12 hours/.test(p)) && top.at >= NEWS[at + 1].at && (at === 0 || NEWS[at - 1].at >= top.at), at);
check('the earlier notes keep their ids, so nobody sees them twice', ['hunger24-1', 'buyany-1', 'move-1', 'citizens-1', 'labs-1'].every(id => NEWS.some(e => e.id === id)));
check('the hunger point in the stage 26 note says 12 hours now', NEWS.find(e => e.id === 'labs-1').points.some(p => /starve after 12 hours/.test(p)));
check('every point is a whole sentence', NEWS.every(e => e.points.every(p => /^[A-Z🪙👪]/u.test(p) && /[.!?]$/.test(p))), NEWS.flatMap(e => e.points).filter(p => !/[.!?]$/.test(p)));
{ const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8'); check('the page has no fixed "2 hours" for starving left', !/2 hours without any they start to starve|At 0 Food they starve/.test(ui) && /LT\(\)\.hungerGrace/.test(ui)); }

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(q => q.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
