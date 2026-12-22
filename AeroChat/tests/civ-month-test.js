// Month 1, stage 11 (ULTRALIGHT-UPDATE.md): ranks, weekly goals, tough wins, standing orders, softer and late raids, the report of what you missed,
// the week timer over a restart. Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '11';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civmonth');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0 };
const boot = () => { civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: (k, n) => { purse[k] += n; }, spend: (k, n) => (purse[k] < n ? false : (purse[k] -= n)), petOf: () => null }); civ._setRand(() => 0.5); };
boot();
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), Q = (t, d = {}) => civ.api('pip', 'Pip', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' }); Q('found', { ptype: 'lush', name: 'Pipville' });
const CFG = civ._cfg; let W, pn, pp, home;
const hold = () => { W = civ._world(); pn = W.players.nova; pp = W.players.pip; home = W.planets[pn.home]; W.nextEventAt = clock + 9999 * H; };
hold();
const BASE = [['dome', 5], ['solar', 5], ['turret', 2], ['shield', 2]];
const set = (kinds = BASE, o = {}) => { // nothing but this colony and this raid counts
  home.colony.buildings = kinds.map(([kind, level], i) => ({ id: 'b' + (i + 1), kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null }));
  Object.assign(home.colony, { t: clock, pop: 40, buf: {}, farmUp: [], plots: [], lastInv: clock, ...o });
  W.invasions = []; W.nest = null; pn.ships = []; pn.tech = []; pn.seen = clock; pn.reports = []; Object.assign(pn.res, { food: 3000, metal: 9999, minerals: 9999, energy: 9999 });
};
const season = () => N('hub').hub.season, goal = n => season().weeks[0].goals[n], rank = n => season().ranks[n];
// one raid from alarm to report. act = what the player does in the warning, win = how it ends
const raid = (faction, { act, win = true, open } = {}) => {
  W.invasions = []; pn.seen = clock; const i = civ._spawn(home.id, faction); if (open != null) i.open = open;
  if (act) act(i); i.strength = win ? 5 : 1e6; clock = i.hitAt + 1; pn.seen = clock; N('state'); return pn.reports[0];
};
const divert = () => N('prep', { planet: home.id, prep: 'divert' });

// ---------- ranks ----------
set(); let r;
check('four ranks, only Rookie can be earned now', season().ranks.map(x => [x.id, x.open]).join() === 'rookie,true,captain,false,commander,false,hero,false', season().ranks.map(x => [x.id, x.open]));
r = N('order', { planet: home.id, order: 'guns' }); check('no standing orders before Rookie, and it says why', /Rookie/.test(r.error || '') && !home.colony.order, r.error);
raid('blob'); check('winning without doing anything earns no rank', pn.reports[0].won && !pn.ranks.rookie && !N('state').me.rank);
raid('blob', { act: divert, win: false }); check('losing a raid you prepared for earns no rank', !pn.reports[0].won && !pn.ranks.rookie);
set(); raid('blob', { act: divert }); check('winning a raid you prepared for makes you a Rookie', pn.reports[0].won && pn.ranks.rookie && N('state').me.rank === 'rookie' && rank(0).got > 0, rank(0));
check('…with the Rookie Flag, and the leaders list shows the rank', pn.cosmetics.includes('flag:rookie') && N('hub').hub.leaders.find(l => l.name === 'Nova').rank === 'rookie');

// ---------- goals ----------
check('easy goal: two won raids count 2 of 3', goal(0).have === 2 && goal(0).need === 3, goal(0));
let b0 = purse.nova; r = N('goal', { goal: goal(0).id }); check('a goal that is not done can’t be claimed', /Not done/.test(r.error || '') && purse.nova === b0, r.error);
const ready0 = N('state').me.seasonReady; raid('crystal'); check('a finished goal is ready to claim', ready0 === 0 && goal(0).have === 3 && N('state').me.seasonReady === 1, goal(0));
b0 = purse.nova; r = N('goal', { goal: goal(0).id }); check('claiming it pays 50 Bubbles', !r.error && r.bubbles === 50 && purse.nova - b0 === 50 && goal(0).got, r.error || r.bubbles);
b0 = purse.nova; r = N('goal', { goal: goal(0).id }); check('…only once', /already/.test(r.error || '') && purse.nova === b0 && N('state').me.seasonReady === 0, r.error);
check('unknown goals are refused', ['', 'm1:9:easy', '__proto__', { a: 1 }].every(g => /Unknown goal/.test(N('goal', { goal: g }).error || '')));
check('hard goal: the same aliens count once', goal(1).have === 2, goal(1));
raid('gremlin', { win: false }); check('…and only when you win', goal(1).have === 2, goal(1)); set();
raid('gremlin');
{ // helping: Pip sends a ship to Nova, Nova to Pip
  const hp = W.planets[pp.home]; W.invasions = []; pp.seen = clock; const have = season().weeks[0].goals.map(g => g.have), i = civ._spawn(hp.id, 'mushroom');
  pn.ships = [{ id: 's9', cls: 'defender', name: 'D', lvl: 5, hp: 100, hpT: clock, at: hp.id, owner: 'nova', mission: { type: 'defend', inv: i.id, planet: hp.id, arrive: clock, phase: 'there' } }];
  i.strength = 1; clock = i.hitAt + 1; N('state'); const now2 = season().weeks[0].goals.map(g => g.have), helped = pn.reports[0] && pn.reports[0].helped;
  check('helping a friend win counts for the kinds, not for your own wins', helped && now2[1] === have[1] + 1 && now2[0] === have[0], [helped, have, now2]); pn.ships = [];
}
b0 = purse.nova; r = N('goal', { goal: goal(1).id }); check('the hard goal pays 100 Bubbles and the Scout Flag', !r.error && purse.nova - b0 === 100 && r.item === 'flag:scout' && pn.cosmetics.includes('flag:scout'), r.error);

// ---------- tough wins ----------
set(); const day0 = () => goal(2).have;
check('no tough win so far', day0() === 0 && !pn.deeds.tough, pn.deeds);
raid('blob', { open: 60 }); check('bad odds without doing anything: not tough', !pn.reports[0].tough && day0() === 0);
raid('blob', { open: 61, act: divert }); check('odds over 60%: not tough', !pn.reports[0].tough && day0() === 0);
clock = new Date(2026, 11, 22, 8).getTime(); set(); raid('blob', { open: 60, act: divert }); check('60% or lower and you prepared: a tough win, and the report says so', pn.reports[0].tough && day0() === 1 && pn.deeds.tough === 1, pn.reports[0]);
raid('blob', { open: 20, act: divert }); check('a second one on the same day doesn’t count again', pn.reports[0].tough && day0() === 1 && pn.deeds.tough === 1, [day0(), pn.deeds]);
r = raid('blob', { open: 20, act: divert, win: false }); check('a lost raid is never tough', !r.tough);
{ set([['dome', 5], ['solar', 5], ['turret', 5]], { order: 'domes' }); pn.seen = clock - 2 * H; const i = civ._spawn(home.id, 'mushroom'), open = i.open;
  i.order = null; clock = i.hitAt + 1; civ.tick(); const x = pn.reports[0]; check('the chance at the alarm is the one without the standing order', x.open === open && x.chance === open, [open, x.chance]); }

// ---------- standing orders ----------
set(); const view = () => N('colony', { planet: home.id }).colony;
for (const bad of ['nope', '__proto__', 'constructor']) { r = N('order', { planet: home.id, order: bad }); check(`an unknown order (${bad}) is refused`, /Unknown order/.test(r.error || ''), r.error); }
check('only the owner gives orders', !!Q('order', { planet: home.id, order: 'guns' }).error);
const base = (order, faction) => { set(BASE, { order }); pn.seen = clock - 2 * H; const i = civ._spawn(home.id, faction), v = { i, total: civ._defense(i).base }; return v; };
const VS = { guns: ['crystal', 'robot'], domes: ['blob', 'mushroom'], patrol: ['gremlin', 'robot'] };
for (const [o, vs] of Object.entries(VS)) {
  const bad = []; for (const f of ['blob', 'crystal', 'gremlin', 'mushroom', 'robot']) { const a = base(undefined, f).total, v = base(o, f), k = v.total / a, want = vs.includes(f) ? 1.5 : 1.15; if (v.i.order !== o || Math.abs(k - want) > 0.03) bad.push([f, k.toFixed(2), want]); }
  check(`order ${o}: +50% against its aliens, +15% against the others, from the warning on`, !bad.length, bad);
}
{ const MINES = [...BASE, ['mine', 3], ['lab', 2]]; set(MINES, { order: 'guns' }); const rates = () => JSON.stringify(civ._derive(home).rates), e0 = rates(), i = civ._spawn(home.id, 'crystal'), e1 = rates();
  i.order = null; i.prep = 'divert'; check('…at the price of Divert power: mines and labs stop, the same as by hand', e0 !== e1 && e1 === rates(), [e0, e1, rates()]); }
const lose = order => { set(BASE, { order }); return raid('gremlin', { win: false }); };
{ const popOf = o => { lose(o); return home.colony.pop; }, resOf = o => { set(BASE, { order: o }); civ._spawn(home.id, 'gremlin'); const { risk } = view().invasion.plan; return { take: risk.take, pop: risk.pop }; };
  const free = resOf(undefined), seal = resOf('seal'), shel = resOf('shelter');
  check('order seal: nothing can be stolen', Object.keys(free.take || {}).length > 0 && !Object.keys(seal.take || {}).length, [free, seal]);
  check('order shelter: nobody dies', free.pop > 0 && shel.pop === 0 && popOf('shelter') > popOf(undefined), [free.pop, shel.pop]); }
{ set(BASE, { order: 'guns' }); const i = civ._spawn(home.id, 'crystal'), a = civ._defense(i).base; r = N('prep', { planet: home.id, prep: 'shelter' });
  check('a choice of your own replaces the running order', !r.error && i.prep === 'shelter' && !i.order && civ._defense(i).base < a, r.error || [i.prep, i.order]);
  check('…and the order stays for the next raid', home.colony.order === 'guns'); W.invasions = []; clock += H; pn.seen = clock; check('…where it runs again', civ._spawn(home.id, 'crystal').order === 'guns'); }
set(); r = N('order', { planet: home.id, order: 'domes' }); check('an order can be given and shows on the colony', !r.error && view().orders.now === 'domes' && view().orders.open, r.error);
{ const o = view().orders, b = o.raiders.find(x => x.faction === 'blob') || o.raiders[0]; check('the orders box gets the likely raiders and the chance per order', Math.abs(o.raiders.reduce((a, x) => a + x.share, 0) - 100) <= 3 && b.win.domes >= b.win.none, o); }
r = N('order', { planet: home.id, order: '' }); check('and taken back', !r.error && view().orders.now === null, r.error);
clock = new Date(2026, 11, 23, 8).getTime(); set(BASE, { order: 'domes' });
r = raid('blob', { open: 40 }); check('a fitting standing order counts as a plan: tough, on a second day', r.tough && r.order === 'domes' && day0() === 2, [r.tough, r.order, day0()]);
clock += DAY; set(BASE, { order: 'guns' }); r = raid('blob', { open: 40 }); check('an order for other aliens does not', !r.tough);
b0 = purse.nova; r = N('goal', { goal: goal(2).id }); check('the heroic goal pays 200 Bubbles and the Ember Dawn Sky', !r.error && purse.nova - b0 === 200 && pn.cosmetics.includes('sky:dawn'), r.error);

// ---------- raid strength ----------
{ const s = n => { set(); home.colony.buildings = Array.from({ length: n }, (_, i) => ({ id: 'b' + i, kind: 'dome', level: 1, done: null })); const i = civ._spawn(home.id, 'blob'); W.invasions = []; return i.ease || 1; };
  const e = [10, 50, 60, 110, 160, 400].map(s); check('raids: 60% strength at 10 levels, full at 50 to 60, up to 25% stronger from 160 on', [0.6, 1, 1, 1.125, 1.25, 1.25].every((x, i) => Math.abs(x - e[i]) < 0.011), e); }

// ---------- while you were away ----------
set(); delete pn.away; clock += 10 * 60000; N('state'); check('no away report without a raid', !N('state').me.away);
const missed = (hours, n = 1) => { const from = pn.seen; for (let k = 0; k < n; k++) { const i = civ._spawn(home.id, 'blob'); i.strength = 5; clock = i.hitAt + 1; civ.tick(); } clock = Math.max(clock, from + hours * H); home.colony.lastInv = clock; return from; };
set(); const from = missed(5, 2); let a = N('state').me.away;
check('two raids missed in 5 hours: one report with both', a && a.ids.length === 2 && a.from === from && a.ids.every(id => pn.reports.some(x => x.id === id)), a);
clock += 60000; check('it stays until you have read it', !!N('state').me.away);
civ.flush(true); boot(); hold(); check('…also over a restart', !!N('state').me.away);
r = N('awayseen'); check('read: it is gone', !r.error && !N('state').me.away); clock += 2 * H; check('…for good', !N('state').me.away);
{ set(); const i = civ._spawn(home.id, 'blob'); i.strength = 5; i.hitAt = clock + 20 * 60000; clock += 30 * 60000; check('away for less than an hour: no report', !N('state').me.away); }
r = pn.reports[0]; check('a raid report explains itself: the chance at the alarm, when they came, and what would have helped', r.open >= 0 && r.chance >= 0 && r.could && r.could.order === 'domes' && r.could.thereWin >= 0, r);

// ---------- the week timer ----------
{ const t = pn.season.t, deeds = JSON.stringify([pn.season, pn.ranks, pn.deeds]); civ.flush(true); clock += 6 * H; boot(); hold(); N('state');
  check('a restart keeps the week timer, goals and ranks', pn.season.t === t && JSON.stringify([pn.season, pn.ranks, pn.deeds]) === deeds, [t, pn.season.t]); }
{ const v = season().weeks; check('week 2 opens seven days after week 1, and is closed now', v[1].opens - v[0].opens === 7 * DAY && !v[1].open && !v[1].goals.length, v[1]);
  pp.season.w = { 1: { wins: 3, foes: ['blob'], tough: [] } }; pp.seen = clock = v[0].opens + 8 * DAY; hold(); const q = Q('hub').hub.season.weeks;
  check('in week 2 an unfinished week 1 is still open', q[0].open && q[0].goals.length === 3 && q[1].soon && !q[1].open, q.map(w => [w.open, w.soon]));
  const c = purse.pip; r = Q('goal', { goal: q[0].goals[0].id }); check('…and can still be claimed', !r.error && purse.pip - c === 50, r.error); }

// ---------- stages ----------
CFG.lightStage = 8; check('at stage 8 none of it is there', !N('state').me.rank && !N('hub').hub.season && !view().orders && ['order', 'goal', 'awayseen'].every(t => /Unknown request/.test(N(t, { planet: home.id, order: 'guns' }).error || '')) && !N('state', { static: true }).static.COSMETICS['flag:rookie']);
{ set(BASE, { order: 'guns' }); const i = civ._spawn(home.id, 'crystal'); check('…and a saved order does nothing', !i.order && !i.ease && i.open === undefined, [i.order, i.ease, i.open]); }

Date.now = realNow; civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
