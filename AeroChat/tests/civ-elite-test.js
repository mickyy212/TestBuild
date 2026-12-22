// Month 1, stage 12 (ULTRALIGHT-UPDATE.md): elite raids (chances, twists, odds, start, fight, report), Captain, week 2 goals, harvest and collect
// everywhere, nothing of it at stage 11. Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '12';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civelite');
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

const MIN = 60000, season = () => N('hub').hub.season, elite = () => N('state').me.elite, near = (a, b, d = 1) => Math.abs(a - b) <= d;
const D = (id, cls = 'defender', o = {}) => ({ id, cls, name: id, lvl: 1, hp: 148, hpT: clock, at: home.id, owner: 'nova', mission: null, paint: 'aqua', ...o });
const offer = (faction, twist, id = 'x1') => { pn.elite = { n: 8, t: clock, list: [{ id, faction, twist }], run: null }; return id; };
const ask = (d = {}) => ({ offer: 'x1', planet: home.id, ships: pn.ships.map(s => s.id), plan: 'guns', ...d });
const look = (d = {}) => N('elitelook', ask(d)).look;
const fight = (win, d = {}) => { const r = N('elitestart', ask(d)); if (r.error) return r; if (win != null) pn.elite.run.fights = pn.elite.run.fights.map(() => (win ? [100, 1] : [1, 100])); clock = r.hitAt + 1; pn.seen = clock; civ.tick(); return pn.reports[0]; };

// one raid from alarm to report. act = what the player does in the warning, win = how it ends
const raid = (faction, { act, win = true, open } = {}) => {
  W.invasions = []; pn.seen = clock; const i = civ._spawn(home.id, faction); if (open != null) i.open = open;
  if (act) act(i); i.strength = win ? 5 : 1e6; clock = i.hitAt + 1; pn.seen = clock; N('state'); return pn.reports[0];
};
const divert = () => N('prep', { planet: home.id, prep: 'divert' });

// ---------- chances ----------
set(); check('week 1: no elite raids, and the server says when they come', elite() === undefined && /week 2/.test(N('elitelook', ask()).error) && /week 2/.test(N('elitestart', ask()).error));
clock += 7 * DAY + MIN; set();
let e = elite(); check('week 2 opens: 2 chances to start with, the next within 12 hours', e && e.list.length === 2 && e.next > clock && e.next <= clock + 12 * H && !e.two && !e.run, e);
const first = JSON.stringify(e.list); check('asking again doesn’t change what is waiting', JSON.stringify(elite().list) === first);
civ.flush(true); boot(); hold(); check('a restart doesn’t either', JSON.stringify(elite().list) === first);
clock += 12 * H; e = elite(); check('12 hours later: one more, the old ones still there', e.list.length === 3 && JSON.stringify(e.list.slice(0, 2)) === first);
clock += 30 * DAY; e = elite(); check('a month away: never more than 4, and none has gone', e.list.length === 4 && e.next === null && JSON.stringify(e.list.slice(0, 2)) === first);
check('the four have four different twists', new Set(e.list.map(x => x.twist)).size === 4, e.list);
set(); pn.ships = [D('a')]; fight(null, { offer: e.list[0].id }); e = elite(); check('after using one, the clock starts then: no free refill', e.list.length === 3 && e.next > clock + 11 * H, e);

// ---------- the odds tell the truth ----------
const shipsOf = n => { pn.ships = Array.from({ length: n }, (_, i) => D('s' + i)); };
const base = (tw, d = {}) => { offer('gremlin', tw); return look(d); };
set(); shipsOf(4); let jam = base('jam').plans, storm = base('storm').plans, fast = base('fast').plans, fr = base('fronts').plans;
const plain = civ._derive(home).def, full = 1 + CFG.alertDefenseBonus;
check('jammed turrets: they count for a quarter', near(jam.patrol.base, (plain.core + plain.turret * 0.25 + plain.shield + plain.tech) * full), [jam.patrol.base, plain]);
check('ion storm: ships count for 40%, the colony for all of it', near(storm.guns.ships, fr.guns.ships * 0.4) && near(storm.patrol.base, (plain.core + plain.turret + plain.shield + plain.tech) * full), [storm, fr]);
check('fast raiders: a Defender counts for half', near(fast.guns.ships, fr.guns.ships * 0.5), [fast, fr]);
pn.ships = [D('i', 'interceptor', { hp: 100 })]; { const a = base('fronts').power.i, b = base('fast').power.i; check('…and an Interceptor for 150%', near(b, a * 1.5, 2), [a, b]); }
shipsOf(4); check('the plans do what they say: +60% colony, +60% ships', near(fr.guns.base, fr.patrol.base / full * (full + 0.6)) && near(fr.patrol.ships, fr.guns.ships * 1.6), fr);
check('Dig in halves the twist and adds 10%', near(storm.dig.ships, fr.guns.ships * 0.7 * 1.1) && near(jam.dig.base, (plain.core + plain.turret * 0.625 + plain.shield + plain.tech) * (full + 0.1)), [storm.dig, jam.dig]);
{ const L = base('fronts'), o = civ._odds, p = L.plans.guns; check('two fronts: you have to win both, so no ships means no chance', p.win === Math.round(o(p.base, L.strength / 2, 1).win * o(p.ships, L.strength / 2, 1).win / 100) && look({ ships: [] }).plans.guns.win === 0, p); }
{ const L = base('jam'), p = L.plans.guns; check('the others: the same odds as any raid with these numbers', p.win === civ._odds(p.base + p.ships, L.strength, 1).win, p); offer('crystal', 'jam'); check('the Shard Hive still comes in two waves', look().waves === 2); }
{ // the dice agree with the number on the button
  set([['dome', 5], ['solar', 5], ['turret', 4], ['shield', 2]]); let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647; civ._setRand(dice);
  for (const tw of ['jam', 'storm', 'fronts', 'fast']) { let won = 0, win; const n = 1500; shipsOf(4); offer('gremlin', tw); const was = CFG.eliteBase; for (CFG.eliteBase = 40; !((win = look().plans.guns.win) < 75); CFG.eliteBase += 5); // a fight that can go both ways
    for (let i = 0; i < n; i++) { for (const s of pn.ships) { s.hp = 148; s.mission = null; s.hpT = clock; } W.invasions = []; home.colony.lastInv = home.colony.t = clock; home.colony.pop = 40; offer('gremlin', tw); if (fight(null).won) won++; }
    CFG.eliteBase = was;
    check(`${tw}: promised ${win}%, held ${Math.round(won / n * 100)}% of ${n} fights`, win > 5 && win < 98 && near(won / n * 100, win, 4)); }
  civ._setRand(() => 0.5);
}
set(); shipsOf(1); { const a = base('jam').strength, out = { id: 'small' }; home.colony.buildings[0].level = 5; check('a bigger colony means a stronger raid', (() => { home.colony.buildings.push({ id: 'b9', kind: 'storage', level: 5, done: null, started: clock, dep: null }); const b = base('jam').strength; home.colony.buildings.pop(); return b > a; })(), out); }

// ---------- what you can't do ----------
set(); shipsOf(10); offer('blob', 'jam'); const all = pn.ships.map(s => s.id);
check('more than 8 ships: no', /8 ships at most/.test(N('elitestart', ask()).error) && !N('elitelook', ask({ ships: all.slice(0, 8) })).error);
check('the same ship twice counts once', N('elitelook', ask({ ships: ['s1', 's1', 's1'] })).look.plans.guns.ships === look({ ships: ['s1'] }).plans.guns.ships);
check('level II needs Captain', /Captain/.test(N('elitestart', ask({ ships: [], level: 2 })).error) && !!N('elitestart', ask({ ships: [], level: 3 })).error);
pn.ships.push(D('busy', 'defender', { mission: { type: 'station', from: home.id, to: home.id, depart: clock, arrive: clock + H } }), D('ex', 'explorer'), D('far', 'defender', { at: pp.home }), D('dead', 'defender', { hp: 0 }));
check('busy, unarmed, broken or far away ships can’t go', ['busy', 'ex', 'far', 'dead', 'nope'].every(id => N('elitestart', ask({ ships: [id] })).error));
check('nonsense is refused and nothing is used up', [{ offer: 'zz' }, { planet: pp.home }, { planet: 'none' }, { plan: 'x' }, { plan: 'constructor' }, { sup: ['gold'] }, { ships: [], sup: ['plating'] }].every(d => N('elitestart', ask({ ships: ['s1'], ...d })).error) && pn.elite.list.length === 1 && !pn.elite.run);
civ._spawn(home.id, 'blob'); check('not while a normal raid is on its way', /already on their way/.test(N('elitestart', ask({ ships: ['s1'] })).error)); W.invasions = [];
check('somebody else’s chances are not mine', (Q('state'), Q('elitestart', { offer: 'x1', planet: pp.home, ships: [], plan: 'guns' }).error));
Object.assign(pn.res, { metal: 0 }); check('supplies have to be paid', /more/.test(N('elitestart', ask({ ships: ['s1'], sup: ['ammo'] })).error)); Object.assign(pn.res, { metal: 9999 });

// ---------- starting, fighting, losing ----------
set(); shipsOf(2); offer('gremlin', 'storm'); { const c = look().cost.ammo, m = pn.res.metal, r = N('elitestart', ask({ sup: ['ammo'] }));
  check('it starts: paid, the chance is used, contact in 5 minutes, ships busy', !r.error && pn.res.metal === m - c.metal && !pn.elite.list.length && r.hitAt === clock + 5 * MIN && pn.ships.every(s => s.mission && s.mission.type === 'elite') && r.me.elite.run.win === r.win, r.error);
  offer.keep = pn.elite.run; pn.elite.list.push({ id: 'x2', faction: 'blob', twist: 'jam' }); check('one at a time', /One elite raid/.test(N('elitestart', ask({ offer: 'x2', ships: [] })).error));
  const i = civ._spawn(home.id, 'blob'); check('a normal raid can still come, 40 minutes after the elite one is over', i.hitAt - pn.elite.run.hitAt >= 40 * MIN); W.invasions = []; clock = pn.elite.run.hitAt + 1; civ.tick(); check('then the ships are free again', pn.ships.every(s => !s.mission) && !pn.elite.run); }
set(BASE, { buf: { metal: 50 }, pop: 40 }); shipsOf(2); offer('robot', 'jam'); civ._setRand(() => 0.999); { const before = JSON.stringify([home.colony.buildings, Object.values(pn.res), home.colony.order]), pop = home.colony.pop, w = pn.stats && pn.stats.wins, r = fight(false); civ._setRand(() => 0.5);
  check('losing: nothing stolen, nobody dead, no building hit, no nest', !r.won && JSON.stringify([home.colony.buildings, Object.values(pn.res), home.colony.order]) === before && home.colony.pop >= pop && !W.nest, r);
  check('…and a ship loses at most a quarter of its health', pn.ships.length === 2 && r.ships.every(s => s.dmg > 0 && s.dmg <= s.maxHp * CFG.eliteHurt + 1), r.ships);
  check('the report explains it: twist, plan, your chance and the other plans', r.elite && r.twist === 'jam' && r.plan === 'guns' && r.chance >= 0 && ['guns', 'patrol', 'dig'].every(k => r.plans[k] >= 0)); }
set(); pn.ships = [D('weak', 'defender', { hp: 3 })]; offer('blob', 'jam'); fight(false); check('even a wreck of a ship comes home', pn.ships.length === 1 && pn.ships[0].hp >= 1);
set(); shipsOf(2); offer('blob', 'jam'); N('elitestart', ask()); clock += 9 * H; { const r = N('state').me; check('leaving is fine: the report waits in the away window', r.away && r.away.ids.includes('x1') && r.reports[0].elite); delete pn.away; }

// ---------- what a win is worth ----------
set(); shipsOf(2); pn.deeds = { prepared: 0, tough: 0 }; pn.ranks = {}; pn.season.w = {}; pn.trophies = {}; offer('gremlin', 'jam'); const bub = purse.nova, wins = pn.stats.wins; let r = fight(true);
check('a win: half of what a normal raid leaves, 20 Bubbles', r.won && purse.nova === bub + 20 && r.loot.metal === Math.round(150 * 0.5 * r.strength / 35), [r.loot, r.strength]);
check('it is no tough win, no prepared raid, no trophy, and nothing for week 1', pn.deeds.tough === 0 && pn.deeds.prepared === 0 && !Object.keys(pn.trophies).length && pn.stats.wins === wins && season().weeks[0].goals.every(g => g.have === 0), season().weeks[0].goals);
check('it counts for week 2: one win, one twist', season().weeks[1].goals.map(g => g.have).join() === '1,1,0' && pn.deeds.elite === 1, season().weeks[1].goals);
offer('blob', 'jam'); fight(true); check('the same twist again is a win, but no new twist', season().weeks[1].goals.map(g => g.have).join() === '2,1,0');
check('no Captain without tough wins', !pn.ranks.captain && season().ranks[1].needs.map(n => n.have).join() === '0,1');
offer('blob', 'storm'); fight(false); check('a lost one counts for nothing', season().weeks[1].goals.map(g => g.have).join() === '2,1,0');
raid('blob', { act: divert, open: 50 }); clock += DAY; set(); raid('blob', { act: divert, open: 50 });
check('2 tough wins and 1 elite win: Captain, with the paint', pn.ranks.captain && pn.cosmetics.includes('paint:crimson') && N('state').me.rank === 'captain', [pn.deeds, pn.ranks]);
check('normal raids count for week 2’s easy goal too', season().weeks[1].goals[0].have === 4 && !N('goal', { goal: 'm1:2:easy' }).error && !!N('goal', { goal: 'm1:2:easy' }).error);
set(); shipsOf(2); check('the paint can be used now', !N('shippaint', { ship: 's0', paint: 'crimson' }).error && pn.ships[0].paint === 'crimson');
const at1 = base('storm').strength, at2 = look({ level: 2 }).strength; check('level II is open, and 25% stronger', elite().two && near(at2, at1 * 1.25, 2), [at1, at2]);
for (const tw of ['storm', 'fronts']) { shipsOf(2); offer('gremlin', tw); const b = purse.nova; fight(true, { level: 2 }); check(`level II, ${tw}: double Bubbles`, purse.nova === b + 40); }
check('three twists, two at level II: the hard and heroic goals are done', season().weeks[1].goals.map(g => g.have).join() === '4,3,2', season().weeks[1].goals);
N('goal', { goal: 'm1:2:hard' }); N('goal', { goal: 'm1:2:heroic' }); check('they give the flag and the sky', ['flag:storm', 'sky:ion'].every(x => pn.cosmetics.includes(x)));

// ---------- harvest and collect everywhere ----------
set([['dome', 5], ['farm', 2], ['solar', 2]], { buf: { metal: 30.5, energy: 10 }, plots: [{ crop: 'carrot', planted: clock - 2 * H, ready: clock - 1 }, { crop: 'carrot', planted: clock, ready: clock + 9 * H }, { crop: null, planted: 0, ready: 0 }] });
{ const save = JSON.stringify(W), shape = () => JSON.stringify([pn.res, home.colony.buf, home.colony.plots, pn.stats]); N('harvest', { planet: home.id, plot: 'all' }); N('collect', { planet: home.id }); const one = shape();
  fs.writeFileSync(path.join(DATA, 'world.json'), save); boot(); hold(); const g = N('gather', { planet: home.id });
  check('one button gives exactly what harvest and collect give', !g.error && shape() === one && g.harvested === 1 && g.spots === 1 && g.got.metal >= 30 && !!g.colony, [g.error, g.got]);
  check('nothing left: it says so without an error', !N('gather').error && !Object.keys(N('gather').got).length && !N('gather', { planet: pp.home }).colony); }

// ---------- battle reports only when they change ----------
{ offer('blob', 'storm', 'x0'); pn.ships = []; fight(true, { offer: 'x0' }); const me = N('state').me, rk = `${me.reports[0].id}:${me.reports[0].ts}:${me.reports.length}`; check('a page that has the newest report doesn’t get them again', N('state', { rk }).me.reports === undefined && !!N('state').me.reports); offer('blob', 'jam'); pn.ships = []; fight(true); check('…until there is a new one', N('state', { rk }).me.reports[0].id === 'x1'); }

// ---------- stage 11: nothing of this ----------
CFG.lightStage = 11; { const b = N('state', { static: true }).static, m = N('state').me; offer('blob', 'jam');
  check('at stage 11 there are no elite raids, no button, no week 2', m.elite === undefined && ['elitelook', 'elitestart', 'gather'].every(t => N(t, ask()).error === 'Unknown request.') && !season().weeks[1].open && !b.TWISTS && !b.ELITE);
  check('…and the new paint, flag and sky stay hidden, while stage 11’s own items are there', !b.PAINTS.crimson && !b.COSMETICS['paint:crimson'] && !b.COSMETICS['flag:storm'] && !b.COSMETICS['sky:ion'] && !b.THEMES.ion && !!b.COSMETICS['flag:scout'] && !!b.THEMES.dawn);
  shipsOf(1); check('the paint can’t be used there, not even for free', !!N('shippaint', { ship: 's0', paint: 'crimson' }).error); }
CFG.lightStage = 12; check('back at 12 the page gets them', !!N('state', { static: true }).static.PAINTS.crimson);

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true });
console.log(results.join('\n')); const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
