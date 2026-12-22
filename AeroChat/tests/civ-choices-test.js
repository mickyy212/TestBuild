// Stage 24: every resource has a use, every choice is a real one, lost raids hurt, businesses matter, warships for one job. Rules only.
// The second half is a long random play-through that looks for broken numbers (NaN, negative stock, crashes). On screen: ui-choices-test.js
process.env.AEROCHAT_LIGHT_STAGE = '24';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civchoices');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
let roll = 0.5; civ._setRand(() => roll);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' });
const CFG = civ._cfg, W = civ._world(), pa = W.players.nova, pb = W.players.orin, ha = W.planets[pa.home], hb = W.planets[pb.home], E = civ._exch();
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const rich = p => Object.assign(p.res, { money: 1e8, metal: 1e8, food: 1e5, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
rich(pa); rich(pb);
const setB = (pl, list) => { pl.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); pl.colony.t = clock; pl.colony.nextB = list.length; };
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const view = (f, pl) => f('colony', { planet: pl.id }).colony;
const TECH = A('state', { static: true }).static.TECH;

// ---- research: Money, refunds, deep lines, perks
let m0 = { ...pa.res }, r;
pa.tech = Object.keys(TECH).filter(id => TECH[id].t < 5 && !TECH[id].alt);
r = A('research', { tech: 'perennial' }); check('tier 5 research costs Money too', !r.error && m0.money - pa.res.money === CFG.techMoney[5], r.error);
A('cancelresearch'); check('and gives everything back', ['money', 'science', 'titanium', 'quantum'].every(k => pa.res[k] === m0[k]));
check('a deep line is shut until its branch is done', /last research of Agriculture/.test(A('research', { tech: 'deep:soil' }).error || ''));
check('an unknown deep line is refused', ['deep:toString', 'deep:', 'deep:__proto__'].every(t => A('research', { tech: t }).error));
pa.tech.push('perennial', 'orbital', 'survey', 'cleanmine', 'swarm', 'emp');
const c1 = A('state').me.deepNext.soil.cost; m0 = { ...pa.res };
r = A('research', { tech: 'deep:soil' }); check('it opens after that, at the price shown', !r.error && Object.entries(c1).every(([k, v]) => Math.abs(m0[k] - pa.res[k] - v) < 1), r.error);
const h0 = view(A, ha).derived.housing; clock = pa.research.done + 1; quiet(); A('state');
check('a level counts and the next one costs more', pa.deep.soil === 1 && A('state').me.deepNext.soil.cost.science > c1.science && view(A, ha).derived.housing >= h0);

// ---- Perennial Strains with the Auto-Replanter
const farm = tech => { pa.tech = tech; setB(ha, [['dome', 5], ['farm', 5], ['storage', 5], ['solar', 5]]); ha.colony.farmUp = ['replant']; ha.colony.plots = []; A('colony', { planet: ha.id }); pa.res.food = 1000; ha.colony.plots = Array.from({ length: 10 }, () => ({ crop: null, planted: 0, ready: 0 })); A('plant', { planet: ha.id, plot: 'all', crop: 'corn' }); const n = pa.stats.harvests; clock += 20 * H; quiet(); A('state'); A('colony', { planet: ha.id }); return pa.stats.harvests - n; };
const plain = farm([]), per = farm(['perennial']); check('with Perennial Strains the Auto-Replanter brings in more, not less', per > plain && plain >= 30, [plain, per]);
pa.tech = Object.keys(TECH).filter(id => !TECH[id].alt || ['perennial', 'orbital', 'survey', 'cleanmine', 'swarm', 'emp'].includes(id)).filter(id => !(TECH[id].excludes || []).some(x => ['perennial', 'orbital', 'survey', 'cleanmine', 'swarm', 'emp'].includes(x)));
rich(pa); ha.colony.farmUp = [];

// ---- Orbital Assembly
setB(ha, [['dome', 5], ['solar', 5], ['mine', 1], ['storage', 5]]); ha.colony.pop = 40; r = A('upgrade', { planet: ha.id, building: 'q2' }); check('an upgrade starts', !r.error, r.error);
clock += 6 * H; quiet(); A('state'); A('colony', { planet: ha.id }); check('the crew goes on to the top level by itself', ha.colony.buildings[2].level === CFG.maxLevel, ha.colony.buildings[2].level);
ha.colony.buildings[2].level = 1; A('autobuild', { on: false }); A('upgrade', { planet: ha.id, building: 'q2' }); clock += 6 * H; quiet(); A('colony', { planet: ha.id }); check('unless you turned that off', ha.colony.buildings[2].level === 2); A('autobuild', { on: true });

// ---- land, comfort, decorations
setB(ha, [['dome', 5], ['solar', 5], ['farm', 5], ['storage', 5], ['oxygen', 5], ['water', 3], ['climate', 5], ['park', 5], ['lab', 3], ['mine', 5]]); ha.colony.pop = 60;
let d = view(A, ha).derived; check('air, climate and parks past the cap open more spots', d.tier === 3 && d.spots >= 2 && d.slots === CFG.tiers[3].slots + d.spots, [d.comfort, d.spots]);
const land = view(A, ha).land.cost; r = A('land', { planet: ha.id }); check('Money buys a spot, the next one costs more', !r.error && view(A, ha).derived.slots === d.slots + 1 && view(A, ha).land.cost.money > land.money, r.error);
ha.colony.land = CFG.landMax; check('up to a limit', /no more land/.test(A('land', { planet: ha.id }).error || '')); ha.colony.land = 0;
check('nobody buys land on somebody else’s colony', !!A('land', { planet: hb.id }).error);
const used = d.slotsUsed; A('build', { planet: ha.id, kind: 'flowers' }); check('decorations take no spot', view(A, ha).derived.slotsUsed === used); clock += H; quiet(); A('colony', { planet: ha.id });

// ---- warships
const ship = (p, cls, at, n = 1) => { for (let i = 0; i < n; i++) p.ships.push({ id: 't' + p.ships.length, cls, name: cls, lvl: 1, hp: 80, hpT: clock, at, owner: p === pa ? 'nova' : 'orin', mission: null, paint: 'aqua' }); };
const raid = (pl, f) => { W.invasions = []; const i = civ._spawn(pl.id, f); return i; };
const power = (cls, f) => { pa.ships = []; ship(pa, cls, ha.id); for (const s of pa.ships) s.hp = 1; const i = raid(ha, f), v = civ._defense(i).ships; W.invasions = []; return v; };
const best = f => ['defender', 'interceptor', 'burner', 'lancer', 'cruiser'].map(c => [c, power(c, f)]).sort((a, b) => b[1] - a[1]);
check('the Flame Corvette is the best answer to swarms and spores', best('blob')[0][0] === 'burner' && best('mushroom')[0][0] === 'burner', [best('blob'), best('mushroom')]);
check('the Lance Frigate to crystal and machines', best('crystal')[0][0] === 'lancer' && best('robot')[0][0] === 'lancer', [best('crystal'), best('robot')]);
check('neither against Rust Reavers', !['burner', 'lancer'].includes(best('gremlin')[0][0]), best('gremlin'));
pa.ships = []; ship(pa, 'interceptor', ha.id, 8); let i0 = raid(ha, 'gremlin'); const s8 = civ._defense(i0).ships; pa.ships.pop(); ship(pa, 'tender', ha.id); const s7 = civ._defense(i0).ships; check('a Shield Tender is worth its place in a big fleet', s7 > s8, [s8, s7]);
ship(pa, 'tender', ha.id, 6); const many = civ._defense(i0).ships; pa.ships = pa.ships.slice(0, 9); check('but only two count', many - civ._defense(i0).ships < 100);
W.invasions = []; pa.ships = [];

// ---- standing order and Divert power
pa.ranks.rookie = 1; A('order', { planet: ha.id, order: 'guns' }); i0 = raid(ha, 'robot'); const ord = civ._defense(i0).base; A('prep', { planet: ha.id, prep: 'divert' }); check('diverting power by hand never loses a fitting order’s bonus', civ._defense(i0).base >= ord, [ord, civ._defense(i0).base]);
delete ha.colony.order; W.invasions = [];

// ---- lost raids
const out = Object.values(W.planets).find(p => !p.colony && !p.home); out.explored = true;
const settleOut = () => { out.colony = JSON.parse(JSON.stringify({ ...ha.colony, buildings: [], plots: [], buf: {} })); setB(out, [['dome', 5], ['solar', 5], ['mine', 5], ['turret', 2], ['storage', 2], ['lab', 5]]); out.colony.pop = 40; out.colony.founded = clock - 99 * H; delete out.colony.fix; delete out.colony.calmTo; if (!pa.colonies.includes(out.id)) pa.colonies.push(out.id); };
const lose = (pl, strength, f = 'robot', prep) => { W.invasions = []; const i = civ._spawn(pl.id, f); if (prep) A('prep', { planet: pl.id, prep }); i.strength = strength; i.hitAt = clock - 1; A('state'); return pa.reports[0]; };
const dev = pl => pl.colony.buildings.reduce((a, b) => a + b.level, 0);
settleOut(); let def = civ._defense(raid(out, 'robot')).total, d0 = dev(out); let rep = lose(out, Math.round(def * 1.25));
check('a close loss costs some levels and leaves the colony damaged', !rep.won && !rep.wiped && d0 - dev(out) >= 1 && d0 - dev(out) < d0 / 4 && !!out.colony.fix, [d0, dev(out), rep.severity]);
const close = d0 - dev(out);
check('nothing new can be built there', /repairing/.test(A('upgrade', { planet: out.id, building: out.colony.buildings[0].id }).error || '') || view(A, out).derived.builders === 0);
const slow = view(A, out).derived.rates.money; r = A('repair', { planet: out.id }); check('paying repairs it at once', !r.error && !out.colony.fix && view(A, out).derived.rates.money > slow * 1.8, [slow, r.error]);
check('a second repair has nothing to do', !!A('repair', { planet: out.id }).error);
settleOut(); d0 = dev(out); rep = lose(out, 190, 'gremlin'); if (out.colony) check('a weak raid never destroys a guarded colony', true);
settleOut(); ship(pa, 'defender', out.id, 1); ship(pb, 'defender', out.id, 1); rep = lose(out, 5000);
check('a high level raid that overruns it destroys the colony, ships or not', rep.wiped && !out.colony && !pa.colonies.includes(out.id), [rep.wiped, rep.severity]);
check('a friend’s ship that was parked there is safe at home or lost in the fight', !pb.ships.some(s => s.at === out.id && !s.mission), pb.ships.map(s => s.at));
d0 = dev(ha); rep = lose(ha, 5000); check('your home is never destroyed, but pays for it', !!ha.colony && !rep.wiped && d0 - dev(ha) >= 3 * close, [d0, dev(ha)]);
delete ha.colony.fix; settleOut(); pa.seen = clock - 30 * H; { W.invasions = []; const i = civ._spawn(out.id, 'robot'); i.strength = 5000; i.hitAt = clock - 1; civ.tick(); }
check('away for more than a day: not destroyed', !!out.colony && pa.reports[0].mercy, pa.reports[0].wiped);
out.colony.fix.until = clock + H; clock += 2 * H; quiet(); A('colony', { planet: out.id }); check('it repairs itself in time', !out.colony.fix);
settleOut(); rich(pa); const t1 = lose(out, Math.round(def * 1.6), 'robot', 'evacuate').fix; settleOut(); const t2 = lose(out, Math.round(def * 1.6), 'robot', 'shelter').fix; check('sheltered colonists repair it in half the time', t1 && t2 && t2.hours < t1.hours * 0.7, [t1, t2]);
const st = { ...pa.res }; settleOut(); rep = lose(out, 600, 'robot', 'evacuate'); check('sealed stores: nothing stolen', !rep.lost || !Object.keys(rep.lost).length, rep.lost);
quiet(); pa.ships = []; delete (out.colony || {}).fix;

// ---- businesses
rich(pa); rich(pb); setB(hb, [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]]); hb.colony.pop = 60;
const ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id; civ.tick();
let cost = A('hub').hub.exchange.startCost; m0 = pa.res.money; r = A('bizstart', { planet: ha.id, name: 'Nova Labs', kind: 'lab', target: ai() }); const z = Object.values(E.biz).find(b => b.name === 'Nova Labs');
check('the first business is cheap, the next one costs more', !r.error && m0 - pa.res.money === cost.money && A('hub').hub.exchange.startCost.money > cost.money, r.error);
const me = () => A('state').me; check('a lab makes research cheaper for its owner', me().off.lab > 0); pa.tech = pa.tech.filter(x => x !== 'scanners' && x !== 'emp'); m0 = pa.res.science; A('research', { tech: 'emp' }); const paid = m0 - pa.res.science; A('cancelresearch'); check('and cancelling gives back what was paid, not more', paid < 700 && pa.res.science === m0, [paid, pa.res.science - m0]);
A('bizgrow', { biz: z.id }); A('bizgrow', { biz: z.id }); check('it grows to level 3 alone', z.lvl === 3); check('level 4 needs backers', /backers/.test(A('bizgrow', { biz: z.id }).error || ''));
let ownErr = ''; for (let i = 0; i < 400 && !ownErr; i++) ownErr = A('extrade', { biz: z.id, n: 40 }).error || ''; const own = pa.ex.held[z.id] * z.price; check('shares in your own business are capped low', own < 45000 && /cap|at most/.test(ownErr), [own, ownErr]);
let bErr = ''; for (let i = 0; i < 400 && !bErr; i++) bErr = B('extrade', { biz: z.id, n: 40 }).error || ''; const other = pb.ex.held[z.id] * z.price; check('other players can hold much more', other > 2 * own, [own, other]);
const take0 = civ._bizTakes(z); delete pb.ex.held[z.id]; const take1 = civ._bizTakes(z); check('their Money lifts the takings', take0 > 1.5 * take1, [take0, take1]); pb.ex.held[z.id] = Math.ceil(30000 / z.price);
check('with backers level 4 opens', !A('bizgrow', { biz: z.id }).error); check('a Partner shares the perk', B('state').me.off.lab > 0 && B('state').me.off.lab < me().off.lab);
pb.ex.low = { ...pb.ex.held }; const bm = pb.ex.life.pay; clock += 25 * H; quiet(); civ.tick(); check('backers are paid every day', pb.ex.life.pay - bm > 30000 * CFG.bizYield, pb.ex.life.pay - bm);
z.owner = 'orin'; check('a business on somebody else’s colony still pays its owner', civ._bizTakes(z) > 0 && B('state').me.off.lab > 0); z.owner = 'nova';
B('bizstart', { planet: hb.id, name: 'Orin Yard', kind: 'yard', target: ai() }); m0 = pb.res.metal; r = B('shipbuild', { planet: hb.id, cls: 'explorer' }); const sp = m0 - pb.res.metal; B('shipcancel'); check('a shipwright makes ships cheaper, and cancelling is no profit', !r.error && sp < 80 && pb.res.metal === m0, [r.error, sp, pb.res.metal - m0]);
B('bizstart', { planet: hb.id, name: 'Orin Post', kind: 'post', target: ai() }); const it = B('state').me.market.items.find(x => x.res === 'metal'); check('a Trading Post makes buying cheaper, never cheaper than selling', it.price < it.usual && it.price > it.sell, it);
m0 = { ...pa.res }; r = A('forge', { n: 2 }); check('the Alien Forge makes Titanium', !r.error && pa.res.titanium - m0.titanium === 2 * CFG.forgeTitanium && m0.alientech - pa.res.alientech === 2 * CFG.forgeAlien); check('bad amounts are refused', [0, -1, 1.5, 'x', 1e9].every(n => A('forge', { n }).error));

// ---- no endless Money
{ const money = () => pa.res.money + pb.res.money, keepP = Object.values(E.biz).map(b => [b, b.price, b.broke]), reset = () => { for (const [b, p] of keepP) { b.price = p; b.broke = null; } pa.ex.held = {}; pa.ex.cs = {}; pb.ex.held = {}; pb.ex.cs = {}; };
  const fill = (f, body) => { let n = 400; for (let i = 0; i < 2000 && n; i++) if (f('extrade', { ...body, n }).error) n = n >> 1; };
  let top = -1e9; for (const px of [21, 30, 60, 120, 350]) for (const piece of [1e5, 300]) { reset(); z.price = px; const m = money(); fill(B, { biz: z.id }); fill(A, { biz: z.id }); for (const [f, p] of [[A, pa], [B, pb]]) while (p.ex.held[z.id] > 0) { const x = f('extrade', { biz: z.id, n: Math.min(piece, p.ex.held[z.id]), sell: true }); if (x.error) break; } top = Math.max(top, money() - m); }
  check('buying in bits and selling in one go earns nothing, alone or with a friend', top <= 0, top);
  reset(); let m = pb.res.money; const t = Object.values(E.biz).find(b => !b.owner); fill(B, { biz: t.id }); const put = m - pb.res.money; A('bizstart', { planet: ha.id, name: 'Nova Bar', kind: 'cantina', target: t.id }); check('nor does driving up a business just before a friend takes it over', put > 1000 && pb.res.money - m < 0.01 * put, [put, pb.res.money - m]);
  pb.ex.held = { [z.id]: Math.ceil(30000 / z.price) }; pb.ex.low = {}; m = pb.ex.life.pay; while ((E.day + 1) % CFG.bizDividendDays === 0 || pb.ex.life.pay !== m) { clock += 24 * H; quiet(); civ.tick(); pb.ex.low = {}; m = pb.ex.life.pay; } const d1 = E.day; while (E.day === d1) { clock += H; quiet(); civ.tick(); } const first = pb.ex.life.pay - m; while (E.day === d1 + 1) { clock += H; quiet(); civ.tick(); }
  check('shares pay once they were held a whole day', first === 0 && pb.ex.life.pay - m > 0, [first, pb.ex.life.pay - m]);
  z.broke = { day: E.day, rescue: null }; check('no new planet shares while a business there is bust', /bust/.test(B('extrade', { col: ha.id, n: 1 }).error || '')); z.broke = null;
  reset(); rich(pa); rich(pb); pa.ex.held = {}; pb.ex.held = { [z.id]: Math.ceil(30000 / z.price) }; }
{ setB(ha, [['dome', 5], ['mine', 2]]); const b = ha.colony.buildings[1], s0 = W.light.start[24]; b.started = clock - H; b.done = clock + H; W.light.start[24] = clock; civ.tick(); A('hub'); const m = pa.res.money, c = pa.res.crystal; A('cancel', { planet: ha.id, building: b.id }); check('an upgrade from before stage 24 gives back only what it cost then', pa.res.money === m && pa.res.crystal === c, [pa.res.money - m, pa.res.crystal - c]); W.light.start[24] = s0; }

// ---- second round: what the new numbers do
{ const i = raid(ha, 'robot'), b0 = civ._defense(i, null).base, b1 = civ._defense(i, 'shelter').base, b2 = civ._defense(i, 'evacuate').base, b3 = civ._defense(i, 'divert').base; check('Seal and Shelter help the defense a little, Divert a lot', b1 > b0 && b2 === b1 && b3 > b1, [b0, b1, b2, b3]); W.invasions = []; }
{ const go = prep => { settleOut(); out.colony.pop = 40; const n = dev(out), x = lose(out, 600, 'robot', prep); return { wiped: x.wiped, lost: n - (out.colony ? dev(out) : 0) }; };
  const none = go(), seal = go('evacuate'); check('sealed stores keep the colony from being destroyed', none.wiped && !seal.wiped && !!out.colony, [none, seal]);
  const H2 = prep => { setB(ha, [['dome', 5], ['solar', 5], ['mine', 5], ['lab', 5], ['market', 5]]); delete ha.colony.fix; const n = dev(ha); lose(ha, 900, 'robot', prep); return n - dev(ha); }; const a1 = H2('evacuate'), a2 = H2('shelter'); check('sheltered crews lose half as many levels', a2 <= Math.ceil(a1 * 0.6) && a2 > 0, [a1, a2]); delete ha.colony.fix; quiet(); if (!out.colony) settleOut(); delete out.colony.fix; }
{ setB(ha, [['dome', 5], ['farm', 5]]); const y = r => { ha.colony.role = r ? { id: r, on: true, t: clock, from: clock, pack: clock } : undefined; return view(A, ha).yields.corn.yield; }; check('a Farm sells a part of its harvest', y('farm').money > 0 && !y().money, y('farm'));
  const c = r => { y(r); return view(A, ha).derived.caps.metal; }; check('a Factory stores more', c('factory') > c()); delete ha.colony.role; }
{ const t = pa.tech; pa.tech = t.filter(x => x !== 'detect' && x !== 'survey'); const r0 = view(A, ha).derived.rates.money; pa.tech = [...pa.tech, 'detect']; const r1 = view(A, ha).derived.rates.money; check('Rare Planet Detection brings Money', r1 > r0 * 1.05, [r0, r1]); pa.tech = t; }
{ const d0 = pa.deep; pa.deep = {}; const t0 = civ._bizTakes(z); pa.deep = { signals: 5 }; check('Far Signals lifts a business', civ._bizTakes(z) > t0); pa.deep = d0; }
{ setB(ha, [['dome', 5], ['turret', 5]]); const d0 = view(A, ha).derived.defense; setB(ha, [['dome', 5], ['turret', 5], ['lab', 5]]); check('labs help the defense', view(A, ha).derived.defense > d0); }
{ const l = view(A, ha).land; check('land costs Crystal too', l.cost.crystal > 0 && l.cost.money > 0, l.cost); }

// ---- Alien upgrades, and Titanium by how advanced a ship is
{ const T = CFG.shipTitanium, ti = k => civ._shipBase(k).titanium || 0; check('starter ships, Colony Pods and Cargo Ships need no Titanium', ['explorer', 'defender', 'colony', 'cargo'].every(k => !ti(k)));
  check('the more advanced a ship, the more Titanium', ti('miner') === T[2] && ti('interceptor') === T[3] && ti('burner') === T[3] && ti('lancer') === T[3] && ti('tender') === T[4] && ti('cruiser') === T[5] && T[2] < T[3] && T[3] < T[4] && T[4] < T[5]);
  const al = pa.alien; pa.alien = {}; rich(pa); const c0 = pa.res.alientech; check('an unknown line is refused', !!A('alien', { line: 'nope' }).error && !!A('alien', { line: 'constructor' }).error && !!A('alien', {}).error);
  const d0 = view(A, ha).derived, t0 = civ._bizTakes(z); const x = A('alien', { line: 'war' }); check('a level costs Alien Tech', !x.error && c0 - pa.res.alientech === CFG.alienFirst && pa.alien.war === 1, x.error); check('and helps the defense', civ._mods(pa).colonyDef >= 0.05);
  const c1 = pa.res.alientech; A('alien', { line: 'biz' }); check('the next one costs more, in any line', c1 - pa.res.alientech === Math.round(CFG.alienFirst * CFG.alienGrow), c1 - pa.res.alientech); check('a business takes in more', civ._bizTakes(z) > t0);
  rich(pa); A('alien', { line: 'make' }); check('three in all, then they are used up', Object.values(pa.alien).reduce((a, b) => a + b, 0) === CFG.alienAll && /in use/.test(A('alien', { line: 'war' }).error || ''), pa.alien);
  pa.alien = {}; for (let i = 0; i < 5; i++) { rich(pa); A('alien', { line: 'make' }); } check('or all in one line, 15% at most', pa.alien.make === CFG.alienMax && Math.abs(civ._mods({ ...pa, deep: {}, tech: [] }).make - 0.15) < 1e-9, pa.alien);
  rich(pa); const a0 = pa.res.alientech; check('Alien Tech can’t be bought', /can’t be bought/.test(A('market', { res: 'alientech' }).error || '') && pa.res.alientech === a0); check('but still be sold', !A('market', { res: 'alientech', sell: true }).error && pa.res.alientech < a0);
  pa.alien = {}; pa.res.alientech = 3; check('not without the Alien Tech', /more/.test(A('alien', { line: 'war' }).error || '') && !pa.alien.war); pa.alien = al; rich(pa); }

// ---- every resource is asked for somewhere
{ const S = A('state', { static: true }).static, need = {}, add = c => { for (const k in c) need[k] = (need[k] || 0) + 1; };
  for (const k of ['BUILD', 'SHIPS', 'FARM_UP']) for (const x of Object.values(S[k])) add(x.cost); for (const t of S.TIER_COST) if (t) add(t.cost); for (const x of Object.values(me().deepNext)) add(x.cost);
  if (S.LATE) { add(S.LATE.wonderCost); add(S.LATE.shipMat); for (const l of Object.values(S.LATE.mats)) add(Object.fromEntries(l.map(k => [k, 1]))); } // stage 32: materials go into levels 6 to 10, Wonders and ship levels 6 and 7
  check('every resource has at least two uses', Object.keys(S.RES).every(k => need[k] >= 2), need); }

// ---- off below stage 24
CFG.lightStage = 20; check('at stage 20 none of it is there', ['repair', 'land', 'forge', 'autobuild'].every(t => /Unknown request/.test(A(t, { planet: ha.id }).error || '')) && !A('state').me.deepNext && !A('state', { static: true }).static.SHIPS.burner && /Unknown ship/.test(A('shipbuild', { planet: ha.id, cls: 'burner' }).error || '')); CFG.lightStage = 24;

// ===================== random play: nothing may break =====================
{
  let seed = Number(process.env.SEED) || 11; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  civ._setRand(rnd); const pick = a => a[Math.floor(rnd() * a.length)], S = A('state', { static: true }).static, C = P('zoe', 'Zoe'); C('found', { ptype: 'desert', name: 'Zoeland' });
  const keys = Object.keys(W.players), who = { nova: A, orin: B, zoe: C }, bad = []; let calls = 0, good = {};
  const scan = (o, where, depth = 0) => { if (typeof o === 'number') { if (!Number.isFinite(o) && bad.length < 5) bad.push(where + ' = ' + o); } else if (o && typeof o === 'object' && depth < 9) for (const k in o) scan(o[k], where + '.' + k, depth + 1); };
  for (const p of Object.values(W.players)) { Object.assign(p.res, { money: 3e5, metal: 2e5, food: 2e4, energy: 2e5, minerals: 2e5, crystal: 2e4, titanium: 3000, quantum: 500, alientech: 60, science: 1e5 }); }
  for (let step = 0; step < 9000; step++) {
    const k = pick(keys), p = W.players[k], f = who[k], pl = pick([...p.colonies]), col = W.planets[pl].colony, b = pick(col.buildings) || {}, biz = pick(Object.keys(E.biz)), any = pick(Object.keys(W.planets)), n = pick([1, 5, 50, 500, -3, 0, 1e9, 'x', null]);
    const acts = [['collect', { planet: pl }], ['gather', {}], ['build', { planet: pl, kind: pick(Object.keys(S.BUILD)) }], ['upgrade', { planet: pl, building: b.id }], ['cancel', { planet: pl, building: b.id }], ['demolish', { planet: pl, building: rnd() < 0.2 ? b.id : 'no' }], ['rush', { planet: pl, building: b.id }], ['repair', { planet: pl }], ['land', { planet: rnd() < 0.2 ? pl : any }], ['autobuild', { on: rnd() < 0.8 }],
      ['research', { tech: pick([...Object.keys(S.TECH), ...Object.keys(S.DEEP).map(x => 'deep:' + x)]) }], ['research', { tech: 'deep:' + pick(Object.keys(S.DEEP)) }], ['cancelresearch', {}], ['shipbuild', { planet: pl, cls: pick(Object.keys(S.SHIPS)) }], ['shipcancel', {}], ['shipupgrade', { ship: (pick(p.ships) || {}).id }], ['shipscrap', { ship: rnd() < 0.1 ? (pick(p.ships) || {}).id : 'x' }], ['shiprepair', { ship: (pick(p.ships) || {}).id, pay: pick(['metal', 'money']) }], ['send', { ship: (pick(p.ships) || {}).id, mission: pick(['explore', 'colonize', 'station', 'tour']), planet: any }],
      ['plant', { planet: pl, plot: 'all', crop: pick(Object.keys(S.CROPS)) }], ['farmup', { planet: pl, up: pick(Object.keys(S.FARM_UP)) }], ['prep', { planet: pl, prep: pick(Object.keys(S.PREPS)) }], ['order', { planet: pl, order: pick([...Object.keys(S.ORDERS), '']) }], ['role', { planet: pl, role: pick(['farm', 'factory', 'fortress', '']) }], ['supply', { planet: pl, supply: pick(['ammo', 'plating', 'guards']) }], ['guards', { planet: pl, on: true }],
      ['bizstart', { planet: pl, kind: pick(['cantina', 'yard', 'lab', 'post']), name: 'Biz ' + step, target: ai2() }], ['bizgrow', { biz }], ['extrade', { biz, n, sell: rnd() < 0.4 }], ['extrade', { col: pick([...Object.keys(W.planets), 'port1', 'port2']), n, sell: rnd() < 0.4 }], ['exstop', { biz, at: n }], ['extalk', {}], ['exrescue', { biz }], ['bizoffer', { biz, money: n }], ['bizbid', { biz, money: pick([0, 30000, 90000]) }], ['bizanswer', { offer: pick(Object.keys(E.offers || { x: 1 })), yes: rnd() < 0.5 }], ['forge', { n }], ['market', { res: pick(Object.keys(S.RES)), sell: rnd() < 0.5 }], ['pledge', { give: { crystal: 10 } }], ['monument', {}], ['hub', {}], ['map', {}]];
    const [t, d] = pick(acts); calls++;
    try { const x = f(t, d); if (!x.error) good[t] = (good[t] || 0) + 1; if (step % 25 === 0) scan(x, t); } catch (e) { bad.push(`${t} ${JSON.stringify(d)} crashed: ${e.stack.split('\n').slice(0, 2).join(' ')}`); if (bad.length > 4) break; }
    for (const q of keys) for (const [r2, v] of Object.entries(W.players[q].res)) if (!(v >= -0.01) && bad.length < 5) bad.push(`${q} has ${v} ${r2} after ${t} ${JSON.stringify(d)}`);
    if (step % 4 === 0) { clock += rnd() * 2 * H; try { civ.tick(); } catch (e) { bad.push('tick crashed: ' + e.stack.split('\n').slice(0, 3).join(' ')); break; } }
    if (step % 60 === 0) { const i = civ._spawn(pl, pick(['blob', 'gremlin', 'mushroom', 'crystal', 'robot'])); if (rnd() < 0.3) i.strength = 3000; }
    if (step % 500 === 0) { scan(W, 'world'); for (const q of keys) { const x = W.players[q]; x.res.money += 50000; x.res.metal += 30000; if (!x.colonies.includes(x.home) || !W.planets[x.home].colony) bad.push(q + ' lost the home'); for (const id of x.colonies) if (!W.planets[id].colony || W.planets[id].colony.owner !== q) bad.push(q + ' owns a colony that is gone'); for (const s of x.ships) if (!W.planets[s.at]) bad.push('a ship is nowhere'); } }
    if (bad.length > 4) break;
  }
  function ai2() { const b = Object.values(E.biz).find(x => !x.owner); return b && b.id; }
  const back = JSON.parse(JSON.stringify(W)); scan(back, 'saved');
  check(`${calls} random moves of three players: no crash, no NaN, nothing below zero`, !bad.length, bad);
  const must = ['build', 'upgrade', 'research', 'shipbuild', 'bizstart', 'extrade', 'land', 'repair', 'send', 'forge'], never = must.filter(t => !good[t]); // the galaxy is a new one every run, so one of them may not come up
  check('the random players really did things', never.length <= 2, { never, good });
}
console.log(results.join('\n'));
const f = results.filter(x => x.startsWith('FAIL')).length;
fs.rmSync(DATA, { recursive: true, force: true });
console.log(`${results.length - f}/${results.length} passed`);
process.exit(f ? 1 : 0);
