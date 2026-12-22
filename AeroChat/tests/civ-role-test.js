// Month 1, stage 13 (ULTRALIGHT-UPDATE.md): colony roles (what they give and cost, changing, raids, the forecast), packs, week 3 goals, Commander, looks.
// Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '13';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civrole');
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

const role = (id, o = {}) => { if (id) home.colony.role = { id, t: clock - 99 * H, from: clock - 98 * H, on: true, pack: clock, ...o }; else delete home.colony.role; };
const col = (id = home.id) => N('colony', { planet: id }).colony, rates = () => civ._derive(home).rates, RICH = [['dome', 5], ['solar', 5], ['mine', 3], ['market', 3], ['turret', 3]];
const food = () => col().yields.carrot.yield.food;

// ---------- when ----------
set(); clock += 8 * DAY; set();
check('week 2: no roles yet, and the server says when', /week 3/.test(N('rolelook', { planet: home.id }).error) && /week 3/.test(N('role', { planet: home.id, role: 'farm' }).error) && !col().role.open);
clock += 7 * DAY; set(RICH);
check('week 3: open, with 3 goals', col().role.open && season().weeks[2].goals.length === 3);
check('only your own colony', !!N('role', { planet: pp.home, role: 'farm' }).error && !!N('rolelook', { planet: pp.home }).error);
check('unknown roles are refused', !!N('role', { planet: home.id, role: 'toString' }).error);

// ---------- looking changes nothing, and tells the truth ----------
const snap = JSON.stringify([home.colony, pn.res]), lk = N('rolelook', { planet: home.id }).look;
check('looking changes nothing', JSON.stringify([home.colony, pn.res]) === snap);
check('every raider, with the chance for no role and for all three', lk.raiders.length >= 2 && lk.raiders.every(x => ['none', 'farm', 'factory', 'fortress'].every(k => x.win[k] >= 0)), lk);
check('the first role is free and at once', lk.next.at === 0 && !Object.keys(lk.next.cost).length);

// ---------- what they make ----------
const r0 = rates(), y0 = food();
N('role', { planet: home.id, role: 'factory' }); const r1 = rates();
check('a factory: mines and markets +25%, the first time at once and free', near(r1.metal, r0.metal * 1.25, 0.1) && r1.money > r0.money && near(pn.res.metal, 9999), [r0, r1]);
check('a factory: harvests -25%, energy the same', near(food(), y0 * 0.75) && near(r1.energy, r0.energy, 0.01), [y0, food()]);
set(RICH); role('farm'); check('a farm: harvests +25%, mines -25%', near(food(), y0 * 1.25) && near(rates().metal, r0.metal * 0.75, 0.1));
set(RICH); role('fortress'); check('a fortress makes 25% less of everything', ['metal', 'energy', 'money'].every(k => near(rates()[k], r0[k] * 0.75, 0.1)) && near(food(), y0 * 0.75));
set(RICH); role(null); check('no role: exactly as before', JSON.stringify(rates()) === JSON.stringify(r0));

// ---------- changing ----------
set(RICH); role(null); N('role', { planet: home.id, role: 'farm' }); clock += H; pn.seen = clock;
check('not again within 2 days', /not long ago/.test(N('role', { planet: home.id, role: 'factory' }).error));
check('back to all-round is free and always possible', !N('role', { planet: home.id, role: '' }).error && !col().role.id);
check('…but it is no way around the 2 days', /not long ago/.test(N('role', { planet: home.id, role: 'factory' }).error));
clock += 48 * H; set(RICH); pn.res.metal = 10; check('a change costs metal and minerals', /need/.test(N('role', { planet: home.id, role: 'factory' }).error));
set(RICH); N('role', { planet: home.id, role: 'factory' });
check('paid: 1000 metal and 500 minerals, and all-round for 12 hours', near(pn.res.metal, 8999) && near(pn.res.minerals, 9499) && !col().role.on && col().role.from === clock + 12 * H, [pn.res.metal, col().role]);
home.colony.buf = {}; home.colony.t = clock; pn.res.food = 0; {
  home.colony.role.from = clock + H; const plain = rates().money; clock += 2 * H; civ._settle(home); const got = home.colony.buf.money, more = rates().money;
  check('it starts at exactly that moment, also when nobody looked', home.colony.role.on && near(got, plain + more, 0.5) && more > plain, [got, plain, more]); }
set(RICH); role('farm', { t: clock - 30 * H }); pn.ranks = { commander: clock }; check('a Commander may change every day', !N('role', { planet: home.id, role: 'factory' }).error); pn.ranks = {};
set(RICH); role('farm'); civ._spawn(home.id, 'blob'); check('no change while raiders are on their way', /Raiders/.test(N('role', { planet: home.id, role: '' }).error) && /Raiders/.test(N('role', { planet: home.id, role: 'factory' }).error));

// ---------- raids ----------
const power = (f, id) => { set(RICH); role(id); const i = civ._spawn(home.id, f); return [civ._attack(i), civ._defense(i).base, i]; };
for (const [id, foes] of [['farm', ['blob', 'mushroom']], ['factory', ['gremlin', 'robot']], ['fortress', ['crystal']]])
  check(`${id}: its own aliens hit 25% harder, the others don’t`, Object.keys(civ._factions).every(f => { const a = power(f, null), b = power(f, id); return foes.includes(f) ? b[0] > a[0] * 1.15 && b[0] < a[0] * 1.27 : b[0] === a[0]; }));
check('a fortress has 30% more colony defense, the others none', near(power('gremlin', 'fortress')[1], power('gremlin', null)[1] * 1.3, 2) && power('gremlin', 'farm')[1] === power('gremlin', null)[1]);
{ const [a0, d0, i] = power('crystal', 'fortress'); home.colony.role.on = false; home.colony.role.id = null; check('the role at the alarm counts for the whole raid', civ._attack(i) === a0 && civ._defense(i).base === d0); }
{ set(RICH); role('fortress'); offer('crystal', 'fronts'); const a = JSON.stringify(look()); role(null); check('elite raids don’t see roles', JSON.stringify(look()) === a); }

// ---------- a fortress draws raids ----------
{ const q = Object.values(W.planets).find(x => !x.colony && !x.home); set(RICH); role(null);
  q.colony = JSON.parse(JSON.stringify(home.colony)); pn.colonies.push(q.id); q.colony.role = { id: 'fortress', t: clock, from: clock, on: true, pack: clock }; home.colony.founded = q.colony.founded = clock - 99 * H;
  const to = { drawn: 0, home: 0, fort: 0 }; let x = 1; civ._setRand(() => (x = (x * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 400000; k++) { clock += 1; pn.seen = clock; home.colony.lastInv = q.colony.lastInv = 0; civ.tick(); if (!W.invasions.length) continue; for (const i of W.invasions) if (i.owner === 'nova') to[i.drawn ? 'drawn' : i.planet === home.id ? 'home' : 'fort']++; W.invasions = []; }
  civ._setRand(() => 0.5); const share = to.drawn / (to.drawn + to.home);
  check('about a third of the other colony’s raids go to the fortress', share > 0.26 && share < 0.41 && to.drawn + to.home > 150 && to.fort > 100, to);
  pn.colonies.pop(); q.colony = null; W.invasions = []; }

// ---------- packs ----------
pn.packs = { rations: 0, parts: 0 }; const step = h => { clock += h * H; pn.seen = clock; home.colony.lastInv = clock; W.invasions = []; civ.tick(); };
set(RICH); role('farm'); step(11); const none = pn.packs.rations; step(1.1);
check('a farm packs Rations every 12 hours, not sooner', none === 0 && pn.packs.rations === 1, [none, pn.packs]);
set(RICH); role('factory', { pack: clock - 13 * H }); pn.res.metal = 2900; civ.tick(); const poor = pn.packs.parts; pn.res.metal = 3100; civ.tick();
check('only while you have three times the price', poor === 0 && pn.packs.parts === 1 && near(pn.res.metal, 2100, 5), [poor, pn.packs, pn.res.metal]);
set(RICH); role('factory', { pack: clock - 99 * H }); pn.packs.parts = 3; civ.tick(); check('never more than 3', pn.packs.parts === 3);
{ const i = civ._spawn(home.id, 'gremlin'); N('state'); const a = civ._defense(i).base, pl = col().invasion.plan, r = N('pack', { planet: home.id, pack: 'parts' }), c = civ._defense(i).base;
  check('Spare Parts: +15% colony defense, shown before', !r.error && near(c / a, 1.45 / 1.3, 0.02) && pl.packs.parts.n === 3 && pl.packs.parts.win >= pl.packs.rations.win, [a, c, pl.packs]);
  check('once per raid, and a full store doesn’t refill at once', !!N('pack', { planet: home.id, pack: 'parts' }).error && pn.packs.parts === 2, pn.packs);
  pn.packs.rations = 1; check('Rations need ships', /ships/.test(N('pack', { planet: home.id, pack: 'rations' }).error)); }
const away = k => { set(RICH, { order: 'patrol' }); role('factory'); pn.packs = { rations: 1, parts: 1 }; pn.ranks = { rookie: clock }; const i = civ._spawn(home.id, 'gremlin'); i.strength = Math.max(5, Math.round(civ._defense(i).base * k)); clock = i.hitAt + MIN; civ.tick(); return pn.reports[0]; };
{ const r = away(0.8); check('away with an order: the pack is opened when it is needed', pn.packs.parts === 0 && pn.packs.rations === 1 && r.packs.join() === 'parts', [pn.packs, r.packs]); }
away(0); check('…and saved when it isn’t', pn.packs.parts === 1, pn.packs); delete home.colony.order;

// ---------- goals, Commander, looks ----------
pn.ranks = {}; pn.deeds = { prepared: 0, tough: 0 }; pn.season.w = {}; const wk = () => season().weeks[2].goals.map(g => g.have).join(), go = (id, f, o) => { set(RICH); role(id); return raid(f, o); };
go(null, 'blob'); check('without a role week 3 doesn’t count', wk() === '0,0,0', wk());
go('farm', 'gremlin'); check('a win in a role colony counts for the easy goal only', wk() === '1,0,0', wk());
go('farm', 'blob'); check('against its own aliens for all three', wk() === '2,1,1', wk());
{ const r = go('farm', 'blob', { win: false }); check('a lost one doesn’t, and the report says it was the weak spot', wk() === '2,1,1' && r.foe === true && r.role === 'farm', [wk(), r.foe]); }
go('factory', 'gremlin'); clock += DAY; go('fortress', 'crystal'); check('three roles: the heroic goal', wk() === '2,3,3', wk());
check('two days of it, but no Commander without a level II elite win', pn.deeds.foe === 2 && !pn.ranks.commander, pn.deeds);
check('looks are for Commanders', !!N('look', { planet: home.id, look: 'farm' }).error);
pn.ranks.captain = clock; set(); offer('gremlin', 'jam'); fight(true, { level: 2 });
check('with it: Commander', !!pn.ranks.commander && !!season().ranks[2].got, pn.deeds);
const seen = () => Q('colony', { planet: home.id }).colony.look;
N('look', { planet: home.id, look: 'farm' }); const l1 = seen(); N('look', { planet: home.id, look: '' }); check('any look on any colony, also for visitors', l1 === 'farm' && seen() === 'fortress', [l1, seen()]);
const b0 = purse.nova; check('the heroic goal pays 200 Bubbles and the sky', !N('goal', { goal: 'm1:3:heroic' }).error && purse.nova === b0 + 200 && pn.cosmetics.includes('sky:forge'));
civ.flush(true); boot(); hold(); check('a restart keeps role, packs and rank', home.colony.role.id === 'fortress' && !!pn.packs && !!pn.ranks.commander);
CFG.lightStage = 12; check('at stage 12 nothing of it works', !('role' in col()) && !seen() && /Unknown request/.test(N('role', { planet: home.id, role: 'farm' }).error)); CFG.lightStage = 13;

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
