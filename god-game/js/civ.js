'use strict';
/* People, families, towns, technology, diplomacy, and how they adapt. */
const ERAS = ['Stone', 'Bronze', 'Iron', 'Feudal', 'Enlightened', 'Industrial', 'Modern', 'Information', 'Space'];
const T_ = (id, n, e, c, ad, d) => ({ id, n, e, c, ad, d });
// ad = the hardship that provokes this invention. No hardship, and it is rarely thought of.
const TECH = [
  T_('tools', 'Stone tools', 0, 14, 0, 'Faster gathering, sturdier cottages'), T_('farm', 'Agriculture', 0, 26, 0, 'Tilled fields'), T_('pottery', 'Pottery', 0, 26, 0, 'Granaries hold more food'),
  T_('furs', 'Fur clothing', 0, 16, 'cold', 'People survive 13° colder'), T_('shade', 'Woven shade', 0, 16, 'heat', 'People survive 7° hotter'),
  T_('masonry', 'Masonry', 1, 60, 0, 'Stone houses and temples'), T_('writing', 'Writing', 1, 60, 0, 'Libraries and scholars'), T_('bronze', 'Bronze casting', 1, 70, 0, 'Mines, better weapons'), T_('sail', 'Sailing', 1, 60, 0, 'Boats cross open water'),
  T_('irrig', 'Irrigation', 1, 36, 'drought', 'Farms work in dry land'), T_('stilts', 'Stilt houses', 1, 34, 'flood', 'Homes stand above floodwater'), T_('hearth', 'Hearths', 1, 36, 'cold', 'Homes hold off another 8° of cold'),
  T_('iron', 'Iron working', 2, 130, 0, 'Ploughs, tools, swords'), T_('roads', 'Paved roads', 2, 120, 0, 'Faster travel and trade'), T_('maths', 'Mathematics', 2, 140, 0, 'Sharper research'),
  T_('levee', 'Levees', 2, 80, 'flood', 'Workers raise walls of earth and stone against water'), T_('herbs', 'Herbalism', 2, 80, 'plague', 'Weakens sickness'), T_('firebrk', 'Fire brigades', 2, 80, 'fire', 'Buildings burn far less'),
  T_('frame', 'Timber framing', 3, 260, 0, 'Taller townhouses'), T_('mill', 'Windmills', 3, 260, 0, 'More food from every field'), T_('castle', 'Castles', 3, 280, 0, 'Keeps guard the town'), T_('brace', 'Braced foundations', 3, 150, 'quake', 'Earthquakes do far less harm'), T_('cellar', 'Storm cellars', 3, 150, 'storm', 'Storms and tornadoes do far less harm'),
  T_('print', 'Printing', 4, 480, 0, 'Knowledge spreads fast'), T_('powder', 'Gunpowder', 4, 480, 0, 'Muskets and cannon'), T_('science', 'Scientific method', 4, 520, 0, 'Universities'), T_('glassh', 'Glasshouses', 4, 260, 'cold', 'Food grows in any climate'), T_('vacc', 'Vaccines', 4, 280, 'plague', 'Plague barely spreads'),
  T_('steam', 'Steam power', 5, 850, 0, 'Factories, brick terraces, and smoke that warms the world'), T_('rail', 'Railways', 5, 850, 0, 'Fast roads'), T_('fert', 'Fertiliser', 5, 900, 0, 'Bumper crops'), T_('concrete', 'Seawalls', 5, 480, 'flood', 'Higher, stronger levees'),
  T_('electric', 'Electricity', 6, 1500, 0, 'Lit cities'), T_('steel', 'Steel towers', 6, 1500, 0, 'Apartment blocks'), T_('fission', 'Atomic power', 6, 1700, 0, 'Clean power, terrible weapons'), T_('aircon', 'Air conditioning', 6, 700, 'heat', 'People live 18° hotter'), T_('damper', 'Tuned dampers', 6, 700, 'quake', 'Quakes barely shake them'), T_('green', 'Desalination', 6, 700, 'drought', 'Drought no longer starves'),
  T_('computer', 'Computers', 7, 2700, 0, 'Glass towers'), T_('solar', 'Solar power', 7, 2600, 0, 'Industry stops smoking'), T_('robot', 'Robotics', 7, 2900, 0, 'Everyone works faster'), T_('shield', 'Sky shield', 7, 1100, 'sky', 'Lasers break up falling rocks'), T_('weather', 'Weather control', 7, 1400, 'climate', 'Towers hold the local climate steady'), T_('dome', 'Domed cities', 7, 1500, 'climate', 'Life under glass, whatever happens outside'),
  T_('orbit', 'Orbital flight', 8, 5200, 0, 'A rocket to leave the world'), T_('fusion', 'Fusion', 8, 5200, 0, 'Endless clean power'),
];
const TID = Object.fromEntries(TECH.map(t => [t.id, t]));
const CIVCOL = [[226, 75, 62], [58, 134, 222], [240, 190, 50], [150, 92, 205], [240, 132, 40], [40, 175, 160], [232, 110, 165], [130, 190, 60], [110, 78, 60], [235, 235, 230], [60, 72, 140], [170, 40, 80], [110, 210, 240], [90, 120, 60], [205, 160, 120], [90, 90, 100]];
let civs = [], towns = [], people = [], blds = new Map(), chron = [], hist = [], bFree = [], bNext = 1, pid = 1;
const MAXP = 1000, MAXT = 18;

const SY = [['ka', 'ro', 'ti', 'mo', 'shu', 'ne', 'ra', 'ko'], ['el', 'vi', 'ran', 'thea', 'lor', 'syl', 'ae', 'nor'], ['bru', 'gar', 'dun', 'hal', 'mok', 'ver', 'tor', 'ag'], ['zi', 'xo', 'cha', 'tla', 'que', 'pa', 'lan', 'mil'], ['sa', 'mi', 'ha', 'fa', 'ri', 'da', 'ya', 'zel'], ['ol', 'ska', 'fre', 'jo', 'vin', 'stig', 'ulf', 'bir']];
const cap1 = s => s[0].toUpperCase() + s.slice(1);
function word(l, n) { let s = ''; let p = -1; for (let k = 0; k < n; k++) { let q = ri(8); if (q === p) q = (q + 1 + ri(7)) % 8; p = q; s += SY[l][q]; } return cap1(s); }
function fresh(l, n, used) { for (let k = 0; k < 40; k++) { const w = word(l, n + (k > 14 ? 1 : 0)); if (!used.some(u => u.name === w)) return w; } return word(l, 4); }

function log(msg, kind = '', civ = null, x = null, y = null) { chron.unshift({ y: Math.floor(year()), msg, kind, c: civ ? civ.id : -1, x, y2: y }); if (chron.length > 260) chron.pop(); G.newLog = true; }

function newCiv(from, lang) {
  let id = civs.length; if (id >= 200) return null;
  let ci = 0; const used = civs.filter(c => !c.dead).map(c => c.ci); const free = CIVCOL.map((_, i) => i).filter(i => !used.includes(i)); ci = free.length ? free[from ? ri(free.length) : 0] : ri(CIVCOL.length);
  const l = lang ?? ri(SY.length);
  const c = { id, ci, col: CIVCOL[ci], lang: l, name: fresh(l, 2, civs), t: {}, era: 0, rp: 0, cur: null, st: { cold: 0, heat: 0, drought: 0, flood: 0, quake: 0, fire: 0, storm: 0, plague: 0, sky: 0, climate: 0, famine: 0 }, rel: {}, war: {}, faith: 30, fear: 0, agg: rnd(), born: year(), dead: false, pop: 0, lost: 0, gold: 0, peak: 0, first: {}, bless: 0 };
  if (from) { c.t = { ...from.t }; c.era = from.era; for (const k in from.st) c.st[k] = from.st[k] * .8; }
  civs.push(c); return c;
}
function newTown(civ, x, y, ppl) {
  const t = { id: towns.length, civ, name: fresh(civ.lang, 2 + ri(2), towns), x, y, food: 26 + ppl.length * 1.2, wood: 14, stone: 0, ore: 0, blds: [], ppl: [], pop: ppl.length, cap: 4, born: year(), dead: false, q: {}, jc: {}, R: 34, lastSplit: year(), bad: 0, dome: false, stiltRisk: 0, flooded: 0, sickT: 0, levee: [], tr: 0, taken: 0 };
  towns.push(t); for (const p of ppl) { p.town = t; p.job = ''; p.st = 0; p.path = null; }
  for (let b = -3; b <= 3; b++) for (let a = -4; a <= 4; a++) { const i = (y + b) * W + x + a; if (inW(x + a, y + b) && a * a + b * b * 1.6 < 16) { if (tree[i]) setTree(i, 0); wear[i] = 200; if (S1[i * 4] < PATH) S1[i * 4] = PATH; } }
  t.ppl = ppl.slice(); place(t, 'camp', 0, true); return t;
}
function newPerson(x, y, civ, town, ma, pa) {
  const mix = k => clamp((ma && pa ? (rnd() < .5 ? ma.g[k] : pa.g[k]) : ma ? ma.g[k] : .5 + (rnd() - .5) * .5) + (rnd() - .5) * .16, 0, 1.6);
  const p = { id: pid++, x, y, civ, town, sex: ri(2), born: G.tick, name: word(civ.lang, 1 + ri(2)), g: [mix(0), mix(1), mix(2), mix(3), mix(4)], gen: ma ? Math.max(ma.gen, pa ? pa.gen : 0) + 1 : 1, ma: ma ? ma.name : '', pa: pa ? pa.name : '', kids: 0, hp: 100, hun: 0, job: '', st: 0, tx: x, ty: y, path: null, pi: 0, wk: 0, car: '', amt: 0, sick: 0, imm: 0, skin: ma ? (rnd() < .5 || !pa ? ma.skin : pa.skin) : ri(5), hair: ma ? (rnd() < .5 || !pa ? ma.hair : pa.hair) : ri(5), mate: null, b: null, f: 1, slow: ri(60) };
  people.push(p); return p;
}
const age = p => (G.tick - p.born) / YEAR;
const adult = p => G.tick - p.born > 13 * YEAR;

/* ---------- pathfinding on the 4px grid ---------- */
const ag = new Float32Array(GN), afr = new Int32Array(GN), ast = new Int32Array(GN); let astN = 0;
const hK = new Float32Array(GN * 2), hV = new Int32Array(GN * 2); let hN = 0;
function hPush(k, v) { let i = hN++; while (i) { const p = (i - 1) >> 1; if (hK[p] <= k) break; hK[i] = hK[p]; hV[i] = hV[p]; i = p; } hK[i] = k; hV[i] = v; }
function hPop() { const v = hV[0], k = hK[--hN], w = hV[hN]; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= hN) break; if (c + 1 < hN && hK[c + 1] < hK[c]) c++; if (hK[c] >= k) break; hK[i] = hK[c]; hV[i] = hV[c]; i = c; } hK[i] = k; hV[i] = w; return v; }
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
// connected land, so people never search for a walk that cannot exist
const comp = new Int32Array(GN), acl = new Int32Array(GN), cq = new Int32Array(GN);
function regions() { comp.fill(0); let id = 0; for (let g = 0; g < GN; g++) { if (comp[g] || navW[g]) continue; id++; let a = 0, b = 0; cq[b++] = g; comp[g] = id; while (a < b) { const c = cq[a++], x = c % GW, y = (c / GW) | 0; for (let d = 0; d < 8; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const j = ny * GW + nx; if (!comp[j] && !navW[j]) { comp[j] = id; cq[b++] = j; } } } } }
function findPath(x0, y0, x1, y1, sail, lim) {
  const s = gidx(x0 | 0, y0 | 0), e = gidx(x1 | 0, y1 | 0); if (s === e) return []; if (!sail && comp[s] && comp[s] !== comp[e]) return null;
  const ex = e % GW, ey = (e / GW) | 0; astN++; hN = 0; ag[s] = 0; ast[s] = astN; afr[s] = -1; hPush(0, s); let n = 0;
  while (hN) {
    const g = hPop(); if (acl[g] === astN) continue; acl[g] = astN; if (g === e) { const p = []; let c = g; while (c !== s) { p.push(c); c = afr[c]; } p.reverse(); return p; }
    if (++n > lim) return null; const gx = g % GW, gy = (g / GW) | 0;
    for (let d = 0; d < 8; d++) {
      const nx = gx + DX[d], ny = gy + DY[d]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const j = ny * GW + nx;
      let c = navC[j]; if (navW[j]) { if (!sail) { if (navW[g] !== 1) continue; c = 30; } else c = navW[g] ? 2.2 : 9; }
      const v = ag[g] + c * (d > 3 ? 1.41 : 1); if (acl[j] === astN || ast[j] === astN && ag[j] <= v) continue;
      ast[j] = astN; ag[j] = v; afr[j] = g; const dx = Math.abs(nx - ex), dy = Math.abs(ny - ey); hPush(v + (Math.max(dx, dy) + .41 * Math.min(dx, dy)) * 3.6, j);
    }
  }
  return null;
}
let pathBudget = 0;
function goTo(p, x, y, lim = 1600) {
  p.tx = clamp(x, 1, W - 2); p.ty = clamp(y, 1, H - 2); p.path = null; p.pi = 0; const d = Math.hypot(p.tx - p.x, p.ty - p.y); if (d < 9) return true;
  if (pathBudget <= 0) return true; pathBudget -= lim > 3000 ? 3 : 1;
  const r = findPath(p.x, p.y, p.tx, p.ty, p.civ.t.sail, lim); if (!r) return false; p.path = r; return true;
}
function step(p) { // returns true on arrival
  let tx = p.tx, ty = p.ty; const pa = p.path;
  if (pa && p.pi < pa.length - 1) { const g = pa[p.pi]; tx = (g % GW) * 4 + 1.5 + (p.id & 1); ty = ((g / GW) | 0) * 4 + 1.5 + ((p.id >> 1) & 1); }
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 1.6) { if (pa && p.pi < pa.length - 1) { p.pi++; return false; } return true; }
  const i = (p.y | 0) * W + (p.x | 0), t = p.civ.t, m = S1[i * 4], w = wat[i], boat = w > 1.2 && S2[i * 4 + 1] < 120;
  let v = .27 * (.85 + p.g[2] * .3); if (boat) v *= t.sail ? (t.steam ? 2.2 : 1.35) : .3; else if (w > .4) v *= .6; else if (m === ROAD) v *= t.rail ? 2.6 : 1.8; else if (m === PATH) v *= 1.35; else if (S1[i * 4 + 2] > 110) v *= t.furs ? .85 : .65;
  if (t.robot) v *= 1.2; if (p.sick) v *= .6;
  const nx = p.x + dx / d * v, ny = p.y + dy / d * v, j = (ny | 0) * W + (nx | 0);
  if (lava[j] > .1 || (S2[j * 4] > 0 && p.hp < 90)) { p.x += (rnd() - .5) * 1.4; p.y += (rnd() - .5) * 1.4; p.path = null; if (rnd() < .06) { p.st = 0; } keepIn(p); return false; }
  if (Math.abs(dx) > .3) p.f = dx > 0 ? 1 : -1; p.x = nx; p.y = ny; p.walk = (p.walk || 0) + v;
  if (!boat && w < .3 && (G.tick & 7) === 0) { if (wear[j] < 245) wear[j] += 9; if (wear[j] > 90 && m !== PATH && m !== ROAD && m < PATH && !bAt[j]) { S1[j * 4] = t.roads ? ROAD : PATH; S1[j * 4 + 1] = 0; } else if (t.roads && m === PATH && wear[j] > 120) S1[j * 4] = ROAD; }
  return false;
}
function keepIn(p) { p.x = clamp(p.x, 1, W - 2); p.y = clamp(p.y, 1, H - 2); }

/* ---------- harm ---------- */
function stress(c, k, v) { if (!(k in c.st)) k = 'fire'; c.st[k] = Math.min(100, c.st[k] + v); if (k === 'cold' || k === 'heat' || k === 'drought' || k === 'flood' || k === 'storm') c.st.climate = Math.min(100, c.st.climate + v * .5); }
let toll = {};
function kill(p, why) { if (p.hp === -999) return; if (p.hero && typeof heroDied === 'function') heroDied(p, why); p.hp = -999; p.why = why; p.civ.lost++; toll[why] = (toll[why] || 0) + 1; if (G.parts.length < 4000) part(p.x, p.y, 2, 0, 0, .08, 0xfff4f4f4, 40, 1); }
function hurt(x, y, r, dmg, cause) {
  for (const p of people) { const d = Math.hypot(p.x - x, p.y - y); if (d < r) { let m = 1 - d / r * .7; if (cause === 'storm' && p.civ.t.cellar) m *= .25; if (cause === 'quake' && p.civ.t.brace) m *= .3; p.hp -= dmg * m; stress(p.civ, cause === 'war' ? 'fire' : cause, .7); if (p.hp <= 0) kill(p, cause); else { p.st = 0; p.path = null; } } }
  for (const a of G.animals) { const d = Math.hypot(a.x - x, a.y - y); if (d < r * .8 && dmg > 30) a.hp = 0; else if (d < r * 3) { a.f = 60; a.a = Math.atan2(a.y - y, a.x - x); } }
}
function wreck(x, y, r, dmg, cause) {
  for (const t of towns) { if (t.dead || Math.abs(t.x - x) > r + 150 || Math.abs(t.y - y) > r + 130) continue; const c = t.civ;
    for (const b of t.blds.slice()) { const d = Math.hypot(b.x + b.w / 2 - x, b.y - b.d / 2 - y); if (d < r + 4) { let m = 1; if (cause === 'quake') m = c.t.damper ? .12 : c.t.brace ? .35 : 1; if (cause === 'storm') m = c.t.cellar ? .45 : 1; if (cause === 'fire') m = c.t.firebrk ? .4 : 1; b.hp -= dmg * m; stress(c, cause === 'war' ? 'fire' : cause, .5); if (b.hp <= 0) raze(b, true); } } }
}
function skyShield(a) { for (const t of towns) if (!t.dead && t.blds.some(b => b.k === 'shield' && b.prog >= 1) && Math.hypot(t.x - a.x, t.y - a.y) < 120) { log(`${t.name}'s sky shield shattered a falling rock`, 'good', t.civ, t.x, t.y); snd('zap'); if (G.saga) G.saga.stat.defy = 1; return true; } return false; }

/* ---------- buildings ---------- */
const BK = { // footprint, height above ground, cost wood/stone/ore, work
  camp: [9, 6, 0, 0, 0, 0, 0], house: [9, 6, 8, 6, 0, 0, 90], farm: [13, 9, 0, 5, 0, 0, 80], store: [9, 6, 6, 12, 0, 0, 120], temple: [13, 7, 10, 10, 18, 0, 260], library: [11, 6, 8, 14, 14, 0, 220], mine: [9, 6, 5, 14, 4, 0, 160], forge: [11, 6, 10, 10, 14, 6, 200], market: [13, 7, 6, 18, 8, 0, 180],
  keep: [13, 7, 16, 14, 44, 8, 420], mill: [9, 6, 14, 18, 12, 0, 220], factory: [13, 7, 14, 10, 34, 20, 380], power: [13, 7, 14, 6, 40, 30, 420], glass: [13, 9, 3, 10, 14, 6, 200], shield: [9, 6, 18, 0, 40, 60, 460], tower: [9, 6, 20, 0, 40, 60, 460], pad: [13, 9, 26, 0, 90, 120, 1200], statue: [7, 5, 14, 0, 0, 0, 130],
};
const HCOST = [[6, 0, 0], [10, 0, 0], [6, 12, 0], [14, 10, 0], [8, 22, 4], [0, 32, 12], [0, 34, 30], [0, 44, 50]], HCAP = [4, 5, 7, 9, 12, 20, 34, 44];
const HNAME = ['Hut', 'Cottage', 'Stone house', 'Townhouse', 'Brick terrace', 'Apartment block', 'Glass tower', 'Domed tower'];
const BNAME = { camp: 'Town fire', farm: 'Farm', store: 'Granary', temple: 'Temple', library: 'Library', mine: 'Mine', forge: 'Forge', market: 'Market', keep: 'Castle', mill: 'Windmill', factory: 'Factory', power: 'Power station', glass: 'Glasshouse', shield: 'Sky shield', tower: 'Weather tower', pad: 'Launch pad', statue: 'Statue' };
const houseTier = c => { const t = c.t; return t.dome ? 7 : t.computer ? 6 : t.steel ? 5 : t.steam ? 4 : t.frame ? 3 : t.masonry ? 2 : t.tools ? 1 : 0; };
function freeSpot(t, w, d, far) {
  const c = t.civ; let best = null, bs = 1e9; const R = 9 + Math.min(4, c.era);
  for (let n = 0; n < 70; n++) {
    const a = ri(R * 2 + 1) - R, b = ri(R * 2 + 1) - R; if (!a && !b) continue;
    const x = t.x - 5 + a * 14 + ((b * 7 + t.id) & 3), y = t.y + 3 + b * 11 + ((a * 5 + t.id) & 1); if (x < 4 || y < 30 || x + w > W - 4 || y > H - 5) continue;
    let s = Math.hypot(a * 14, b * 11) * (far ? .5 : 1) + rnd() * 6; if (s > bs) continue;
    if (far && Math.hypot(a, b) < 2.2) s += 26;
    let lo = 1e9, hi = -1, bad = 0; for (let v = -d; v <= 1 && !bad; v++) for (let u = -1; u <= w; u++) { const i = (y + v) * W + x + u; if (bAt[i] || wat[i] > .12 || lava[i] || S2[i * 4]) { bad = 1; break; } const h = hgt[i]; if (h < lo) lo = h; if (h > hi) hi = h; }
    if (bad || hi - lo > 7) continue; s += (hi - lo) * 4; if (c.st.flood > 8) s -= clamp(lo - G.sea, 0, 14) * 3; if (far) s -= S1[(y * W + x) * 4 + 3] * .1;
    if (s < bs) { bs = s; best = [x, y]; }
  }
  return best;
}
function place(t, k, tier, free) {
  const s = BK[k]; let w = s[0], d = s[1], pos = k === 'camp' ? [t.x - 4, t.y + 2] : freeSpot(t, w, d, k === 'farm' || k === 'glass' || k === 'mine' || k === 'factory' || k === 'power' || k === 'pad' || k === 'mill'); if (!pos) return null;
  const [x, y] = pos; let id = bFree.pop() || bNext++; if (id > 60000) return null;
  const T = Tc[gidx(x, y)], c = t.civ;
  const b = { id, k, tier, x, y, w, d, town: t, hp: 100, prog: free ? 1 : 0, crop: 0, wk: 0, v: ri(4), sty: c.t.stilts && (c.st.flood > 10 || hgt[y * W + x] < G.sea + 4) ? 'w' : T < 5 ? 'c' : T > 23 ? 'h' : 't', need: s[6] * (k === 'house' ? 1 + tier * .4 : 1), born: year() };
  let sum = 0, n = 0; for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) { sum += hgt[(y - v) * W + x + u]; n++; } sum /= n;
  for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) { const i = (y - v) * W + x + u; bAt[i] = id; hgt[i] += (sum - hgt[i]) * .85; if (tree[i]) { setTree(i, 0); t.wood += 2; } S1[i * 4 + 1] = Math.min(S1[i * 4 + 1], k === 'farm' ? 0 : 90); if (k === 'farm') S1[i * 4] = FIELD; }
  G.hDirty = true; blds.set(id, b); t.blds.push(b); markB(b); return b;
}
const markB = b => markS(b.x, b.y, 38, 3, b.w + 5);
function raze(b, debris) {
  if (!blds.has(b.id)) return; blds.delete(b.id); bFree.push(b.id); const t = b.town; const j = t.blds.indexOf(b); if (j >= 0) t.blds.splice(j, 1);
  for (let v = 0; v < b.d; v++) for (let u = 0; u < b.w; u++) { const i = (b.y - v) * W + b.x + u; if (bAt[i] === b.id) bAt[i] = 0; if (debris && rnd() < .55 && b.k !== 'farm') S1[i * 4] = RUBBLE; else if (S1[i * 4] === FIELD) S1[i * 4] = SOIL; if (debris && rnd() < .35) part(b.x + u, b.y - v, rnd() * 8, (rnd() - .5) * .5, (rnd() - .5) * .3, .3 + rnd() * .5, 0xff506478, 200, 0, RUBBLE); }
  markB(b);
}
function burnCheck(b) {
  let f = 0, w = 0, l = 0, ac = 0; for (let v = 0; v < b.d; v += 2) for (let u = 0; u < b.w; u += 2) { const i = (b.y - v) * W + b.x + u; if (S2[i * 4]) f++; if (wat[i] > .55) w++; if (lava[i] > .1) l++; if (S2[i * 4 + 2] > 128) ac++; }
  const t = b.town, c = t.civ; let dmg = 0;
  if (f) { const stone = b.k === 'house' ? b.tier >= 2 : BK[b.k][4] > 10; dmg += f * (stone ? .5 : 1.2) * (c.t.firebrk ? .35 : 1); stress(c, 'fire', .16); if (c.t.firebrk && rnd() < .4) for (let v = 0; v < b.d; v++) for (let u = 0; u < b.w; u++) { const i = (b.y - v) * W + b.x + u; if (S2[i * 4]) S2[i * 4] = 1; } }
  if (w > 3) { dmg += b.sty === 'w' ? .3 : 1.7; t.flooded++; stress(c, 'flood', .5); if (b.k === 'farm') b.crop = 0; }
  if (l) dmg += 26; if (ac) dmg += 9;
  if (dmg) { b.hp -= dmg; if (b.hp <= 0) raze(b, true); } else if (b.hp < 100 && b.prog >= 1) b.hp = Math.min(100, b.hp + .3);
}

/* ---------- choosing where to live ---------- */
const comfort = c => { const t = c.t; return [-3 - (t.furs ? 13 : 0) - (t.hearth ? 8 : 0) - (t.electric ? 6 : 0), 32 + (t.shade ? 7 : 0) + (t.aircon ? 18 : 0)]; };
function cropFit(c, x, y) {
  const g = gidx(clamp(x, 0, W - 1), clamp(y, 0, H - 1)), T = Tc[g], t = c.t; let m = S1[(clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)) * 4 + 3];
  let f = clamp((T + 1) / 11, 0, 1) * clamp((44 - T) / 13, 0, 1); let w = clamp((m - 14) / 90, 0, 1); if (t.irrig) w = Math.max(w, .62); if (t.green) w = 1; if (smoke[g] > .8) f *= .5; return f * w;
}
function siteScore(c, x, y) {
  if (x < 24 || y < 40 || x > W - 24 || y > H - 20) return -99; const i = y * W + x, g = gidx(x, y); if (wat[i] > .1 || hgt[i] < G.sea + .8 || lava[i] || S2[i * 4 + 3] > 10 || S2[i * 4]) return -99;
  const [lo, hi] = comfort(c), T = Tc[g]; let s = cropFit(c, x, y) * 60; if (T < lo + 6) s -= (lo + 6 - T) * 5; if (T > hi - 4) s -= (T - hi + 4) * 5;
  for (const t of towns) if (!t.dead) { const d = Math.hypot(t.x - x, t.y - y); if (d < 104) return -99; if (d < 135) s -= 10; if (t.civ !== c && d < 170) s -= 8; }
  let land = 0, wa = 0, tr = 0, rk = 0; for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 6 + k * 1.7, X = x + Math.cos(a) * r | 0, Y = y + Math.sin(a) * r | 0; if (!inW(X, Y)) continue; const j = Y * W + X; if (wat[j] < .2 && Math.abs(hgt[j] - hgt[i]) < 9) land++; if (wat[j] > .5) wa++; if (S1[j * 4 + 1] > 120) tr++; if (S1[j * 4] === ROCK || S1[j * 4] === ORE) rk++; }
  if (land < 15) return -99; s += land + Math.min(wa, 6) * 2.4 + tr * .7 + Math.min(rk, 4) * 2; if (c.st.flood > 6) s += clamp(hgt[i] - G.sea, 0, 16) * c.st.flood * .06; else s -= Math.max(0, hgt[i] - 50) * .8;
  return s;
}
function findSite(c, x, y, rad, tries = 90) { let b = null, bs = 18; for (let k = 0; k < tries; k++) { const a = rnd() * 6.283, r = rad * (.25 + .75 * rnd()), X = x + Math.cos(a) * r | 0, Y = y + Math.sin(a) * r | 0; const s = siteScore(c, X, Y) - r * .02; if (s > bs) { bs = s; b = [X, Y, s]; } } return b; }

/* ---------- finding work ---------- */
function sample(t, p, n, test, R) { let b = null, bd = 1e9; for (let k = 0; k < n; k++) { const a = rnd() * 6.283, r = 5 + rnd() * R, x = t.x + Math.cos(a) * r | 0, y = t.y + Math.sin(a) * r | 0; if (x < 5 || y < 5 || x > W - 6 || y > H - 6) continue; const i = y * W + x; if (!test(i, x, y)) continue; const d = Math.hypot(x - p.x, y - p.y) + r * .4; if (d < bd) { bd = d; b = [x, y]; } } return b; }
const treeOK = i => tree[i] && ((tree[i] - 1) & 3) > 1, dry = i => wat[i] < .3 && !lava[i] && !S2[i * 4];
function chooseJob(p) {
  const t = p.town, q = t.q, jc = t.jc; let b = 'forage', bd = -1e9; for (const j in q) { const d = q[j] - (jc[j] || 0); if (d > 0 && d / (q[j] + 1) + rnd() * .3 > bd) { bd = d / (q[j] + 1); b = j; } }
  if (p.job !== b) { jc[p.job] = (jc[p.job] || 1) - 1; jc[b] = (jc[b] || 0) + 1; p.job = b; }
}
function wander(p, r) { const t = p.town; p.st = 1; p.job2 = 'walk'; const x = t.x + (rnd() - .5) * r * 2, y = t.y + (rnd() - .5) * r * 1.6; const i = clamp(y | 0, 1, H - 2) * W + clamp(x | 0, 1, W - 2); if (wat[i] > .5 || !goTo(p, x, y, 500)) { p.st = 2; p.wk = 60; } }
function decide(p) {
  const t = p.town, c = p.civ; p.b = null; p.job2 = '';
  if (p.car) { const s = p.dep && blds.has(p.dep.id) ? p.dep : null; p.st = 3; if (!goTo(p, s ? s.x + 4 : t.x + ri(5) - 2, s ? s.y + 2 : t.y + 4)) { p.x += (rnd() - .5) * 4; p.y += (rnd() - .5) * 4; keepIn(p); } return; }
  if (!adult(p)) { wander(p, 14); return; }
  if (p.mig) { p.st = 1; if (!goTo(p, p.mig.x + ri(9) - 4, p.mig.y + ri(9) - 4, 40000)) { p.mig.fail++; } if (Math.hypot(p.x - p.mig.x, p.y - p.mig.y) < 12) arrive(p); return; }
  chooseJob(p); const R = Math.min(120, t.R + 20 + (t.tr || 0)); let s;
  switch (p.job) {
    case 'farm': { let b = null, bs = 1e9; for (const f of t.blds) if ((f.k === 'farm' || f.k === 'glass') && f.prog >= 1 && f.wk < 3) { const d = Math.hypot(f.x - p.x, f.y - p.y) + f.wk * 20; if (d < bs) { bs = d; b = f; } } if (b) { p.b = b; b.wk++; if (go(p, b.x + 1 + ri(b.w - 2), b.y - ri(b.d))) return; b.wk--; p.b = null; } break; }
    case 'wood': s = sample(t, p, 50, i => treeOK(i) && dry(i), R + 14); if (s && go(p, s[0], s[1])) return; t.tr = Math.min(80, (t.tr || 0) + 1); break;
    case 'stone': { const m = t.blds.find(b => b.k === 'mine' && b.prog >= 1); if (m && rnd() < .7) { p.b = m; if (go(p, m.x + 4, m.y + 1)) return; } s = sample(t, p, 70, i => { const m = S1[i * 4]; return (m === ROCK || m === ORE || m === BASALT || m === RUBBLE || m === OBSIDIAN) && dry(i) && !bAt[i]; }, R + 24); if (s && go(p, s[0], s[1])) return; t.tr = Math.min(80, (t.tr || 0) + 1); break; }
    case 'build': { const b = t.blds.find(b => b.prog < 1) || t.blds.find(b => b.hp < 80); if (b) { p.b = b; if (go(p, b.x + ri(b.w), b.y + 1)) return; } break; }
    case 'levee': if (t.levee.length) { const l = t.levee.pop(); if (go(p, l % W, (l / W) | 0)) return; } break;
    case 'study': { const b = t.blds.find(b => b.k === 'library' && b.prog >= 1); if (b && go(p, b.x + ri(b.w), b.y + 1)) return; break; }
    case 'pray': { const b = t.blds.find(b => b.k === 'temple' && b.prog >= 1); if (b && go(p, b.x + ri(b.w), b.y + 2)) return; break; }
    case 'craft': { const b = t.blds.find(b => (b.k === 'factory' || b.k === 'forge' || b.k === 'market' || b.k === 'power' || b.k === 'mill') && b.prog >= 1 && rnd() < .5); if (b && go(p, b.x + ri(b.w), b.y + 1)) return; break; }
    case 'trade': { const o = towns.filter(o => !o.dead && o !== t && !p.civ.war[o.civ.id] && Math.hypot(o.x - t.x, o.y - t.y) < 260 && (o.civ === c || (c.rel[o.civ.id] || 0) > -20)); if (o.length) { p.to = o[ri(o.length)]; if (go(p, p.to.x + 3, p.to.y + 4, 12000)) return; } break; }
    case 'fight': { const foe = nearestFoe(t, c); if (foe) { p.foe = foe; if (go(p, foe.x + ri(17) - 8, foe.y + ri(17) - 8, 16000)) return; } wander(p, 18); return; }
  }
  // default: eat what the land offers. Fish, game, berries.
  p.job2 = 'forage'; const an = rnd() < .5 && G.animals.find(a => a.hp > 0 && Math.hypot(a.x - t.x, a.y - t.y) < R); if (an && go(p, an.x, an.y)) { p.prey = an; return; }
  p.prey = null; s = sample(t, p, 34, (i, x, y) => dry(i) && !bAt[i] && ((tree[i] && ((tree[i] - 1) >> 2) < 5) || S1[i * 4 + 1] > 130 || (wat[i + 4] > 1 || wat[i - 4] > 1 || wat[i + 4 * W] > 1)), R);
  if (s && go(p, s[0], s[1])) return; if (rnd() < .2) t.tr = Math.min(80, t.tr + 1); wander(p, 20);
}
function go(p, x, y, lim) { if (!goTo(p, x, y, lim)) return false; p.st = 1; return true; }
function nearestFoe(t, c) { let b = null, bd = 420; for (const o of towns) if (!o.dead && c.war[o.civ.id]) { const d = Math.hypot(o.x - t.x, o.y - t.y); if (d < bd) { bd = d; b = o; } } return b; }
const mult = c => { const t = c.t; return (t.tools ? 1.2 : 1) * (t.iron ? 1.25 : 1) * (t.steam ? 1.3 : 1) * (t.electric ? 1.25 : 1) * (t.robot ? 1.4 : 1); };
function arrived(p) {
  const t = p.town;
  if (p.st === 3) { t[p.car] = (t[p.car] || 0) + p.amt; p.car = ''; p.amt = 0; p.st = 0; return; }
  if (p.mig) { if (Math.hypot(p.x - p.mig.x, p.y - p.mig.y) < 14) arrive(p); else { p.st = 2; p.wk = 20; } return; }
  p.st = 2; p.wk = p.job2 === 'walk' ? 40 + ri(120) : p.job === 'farm' ? 70 : p.job === 'study' || p.job === 'pray' || p.job === 'craft' ? 220 : p.job === 'trade' ? 40 : p.job === 'levee' ? 18 : 55;
}
function worked(p) {
  const t = p.town, c = p.civ, i = clamp(p.y | 0, 1, H - 2) * W + clamp(p.x | 0, 1, W - 2), k = mult(c); p.st = 0; if (p.job2 === 'walk') return;
  if (p.job2 === 'forage') {
    if (p.prey && p.prey.hp > 0 && Math.hypot(p.prey.x - p.x, p.prey.y - p.y) < 16) { p.prey.hp = 0; p.car = 'food'; p.amt = 5; }
    else { let f = 0; if (tree[i]) f = 1.5; else if (S1[i * 4 + 1] > 90) { f = 1.1; S1[i * 4 + 1] -= 60; } for (const o of [4, -4, 4 * W, -4 * W, 5]) if (wat[clamp(i + o, 0, N - 1)] > .8) f = Math.max(f, c.t.sail ? 2.2 : 1.6); if (f) { p.car = 'food'; p.amt = f * (c.t.tools ? 1.25 : 1); } } return;
  }
  const b = p.b;
  switch (p.job) {
    case 'farm': if (b) { b.wk = Math.max(0, b.wk - 1); if (blds.has(b.id)) { const g = b.k === 'glass'; const fit = g ? .95 : cropFit(c, b.x + 6, b.y - 4) * (S2[i * 4 + 3] > 20 ? .3 : 1); b.crop = Math.min(4, (b.crop || 0) + fit * 1.3); if (fit < .3) stress(c, Tc[gidx(b.x, b.y)] < 6 ? 'cold' : Tc[gidx(b.x, b.y)] > 34 ? 'heat' : 'drought', .3); markB(b); if (b.crop >= 2 || g) { const tm = (c.t.iron ? 1.2 : 1) * (c.t.mill ? 1.25 : 1) * (c.t.fert ? 1.5 : 1) * (c.t.robot ? 1.3 : 1); p.car = 'food'; p.amt = (g ? 4 : 5.6 * Math.max(.1, fit)) * tm; if (!g) b.crop = Math.max(0, b.crop - 1.5); } } } break;
    case 'wood': if ([0, 1, -1, W, -W].some(o => treeOK(i + o))) { for (const o of [0, 1, -1, W, -W]) if (treeOK(i + o)) { setTree(i + o, 0); break; } p.car = 'wood'; p.amt = 4 * k; } break;
    case 'stone': if (b) { p.car = rnd() < .45 ? 'ore' : 'stone'; p.amt = 2.6 * k; } else { const m = S1[i * 4]; if (m === ROCK || m === ORE || m === BASALT || m === RUBBLE || m === OBSIDIAN) { p.car = m === ORE && c.t.bronze ? 'ore' : 'stone'; p.amt = 3 * k; setH(i, hgt[i] - .4); if (m === ORE && rnd() < .2) S1[i * 4] = ROCK; if (m === RUBBLE) S1[i * 4] = SOIL; } } break;
    case 'build': if (b && blds.has(b.id)) { if (b.prog < 1) { b.prog = Math.min(1, b.prog + 26 * k / b.need); if (b.prog >= 1) finished(b); markB(b); if (b.prog < 1) { p.st = 2; p.wk = 45; return; } } else b.hp = Math.min(100, b.hp + 18); } break;
    case 'levee': { const top = G.sea + (c.t.concrete ? 9 : 5); for (let v = -1; v <= 2; v++) for (let u = -1; u <= 2; u++) { const j = i + v * W + u; if (j > 0 && j < N && !bAt[j] && hgt[j] < top) { setH(j, Math.min(top, hgt[j] + 2.4)); S1[j * 4] = STONEWALL; S1[j * 4 + 1] = 0; if (tree[j]) setTree(j, 0); } } wake(p.x | 0, p.y | 0); break; }
    case 'study': c.rp += (1 + p.g[3]) * (c.t.science ? 2.4 : c.t.print ? 1.7 : 1) * .14; break;
    case 'pray': c.faith = Math.min(100, c.faith + .12); if (rnd() < .5) c.fear = Math.max(0, c.fear - .2); break;
    case 'craft': c.gold += .8 * k; c.rp += .05; if (c.t.steam && !c.t.solar && !c.t.fusion) { G.clim.co2 = Math.min(26, G.clim.co2 + .0012); } break;
    case 'trade': if (p.to && !p.to.dead && Math.hypot(p.x - p.to.x, p.y - p.to.y) < 20) { const o = p.to.civ; c.gold += 3; o.gold += 2; if (o !== c) { c.rel[o.id] = Math.min(100, (c.rel[o.id] || 0) + 2.5); o.rel[c.id] = Math.min(100, (o.rel[c.id] || 0) + 2.5); if (t.food > t.pop * 3 && p.to.food < p.to.pop) { t.food -= 8; p.to.food += 8; } const miss = TECH.find(x => o.t[x.id] && !c.t[x.id] && x.e <= c.era); if (miss) { c.rp += miss.c * .03; } } else if (t.food > p.to.food + 20) { t.food -= 12; p.to.food += 12; } if (p.sick) infect(p.to); else if (p.to.sickT > 0 && rnd() < .3) { p.sick = 1; } p.job2 = 'walk'; p.st = 1; goTo(p, t.x, t.y, 12000); } break;
    case 'fight': p.st = 0; break;
  }
}
function finished(b) {
  const t = b.town, c = t.civ; if (b.k === 'house') return; const f = c.first; if (!f[b.k]) { f[b.k] = 1; const m = { farm: `${c.name} sowed their first field at ${t.name}`, temple: `${t.name} raised a temple ${c.fear > c.faith ? 'to calm your anger' : 'in your honour'}`, library: `The first library of the ${c.name} opened in ${t.name}`, keep: `A castle now watches over ${t.name}`, factory: `Smoke rises from the first factory of the ${c.name}`, power: `${t.name} lit up the night`, shield: `${t.name} built a shield against the sky itself`, tower: `${t.name} raised a tower to hold back the weather`, glass: `${c.name} now grow food under glass` }[b.k]; if (m) log(m, 'good', c, t.x, t.y); }
  if (b.k === 'pad') { G.actors.push({ k: 'rocket', x: b.x + 6, y: b.y - 3, z: 2, v: 0, t: 0 }); c.space = (c.space || 0) + 1; c.faith = Math.max(0, c.faith - 10); log(`A rocket of the ${c.name} left the world from ${t.name}. They have reached your sky`, 'great', c, t.x, t.y); G.sat = (G.sat || 0) + 1; snd('rumble'); }
}

/* ---------- migration ---------- */
function sendOut(t, n, whole) {
  const c = t.civ, far = c.t.sail; const s = findSite(c, t.x, t.y, whole ? 460 : far && rnd() < .5 ? 520 : 230, whole ? 260 : 110); if (!s) return false;
  const path = findPath(t.x, t.y, s[0], s[1], far, 40000); if (!path) return false;
  let grp = t.ppl.filter(p => p.hp > 0 && !p.mig && (whole || adult(p) && age(p) < 40 && !p.car)); if (!whole) grp = grp.slice(0, n); if (grp.length < 4) return false;
  const m = { x: s[0], y: s[1], civ: c, town: null, from: t, fail: 0, food: Math.min(t.food * (whole ? 1 : .3), grp.length * 4), whole, born: G.tick };
  t.food -= m.food; for (const p of grp) { p.mig = m; p.st = 0; p.car = ''; p.path = null; } t.lastSplit = year();
  if (whole) { log(`Everyone in ${t.name} packed up and left ${whole}`, 'bad', c, t.x, t.y); } return true;
}
function arrive(p) {
  const m = p.mig; if (!m.town) { const ok = siteScore(p.civ, m.x, m.y) > -90; if (!ok && !m.whole || towns.filter(t => !t.dead).length >= MAXT) { for (const o of people) if (o.mig === m) { o.mig = null; o.st = 0; } return; } m.town = newTown(p.civ, m.x, m.y, []); m.town.food = m.food + 12; log(`${p.name} of the ${p.civ.name} founded ${m.town.name}`, 'good', p.civ, m.x, m.y); }
  p.town = m.town; m.town.ppl.push(p); m.town.pop++; p.mig = null; p.st = 0; p.job = '';
}

/* ---------- illness ---------- */
function infect(t, n = 2) { const h = t.ppl.filter(p => !p.sick && !p.imm); for (let k = 0; k < n && h.length; k++) h.splice(ri(h.length), 1)[0].sick = 1; if (t.sickT <= 0) log(`A plague has broken out in ${t.name}`, 'bad', t.civ, t.x, t.y); t.sickT = 8; }

/* ---------- one tenth of a year in a life ---------- */
function live(p) {
  const c = p.civ, t = p.town, a = age(p), tt = c.t, i = clamp(p.y | 0, 0, H - 1) * W + clamp(p.x | 0, 0, W - 1), g = gidx(clamp(p.x | 0, 0, W - 1), clamp(p.y | 0, 0, H - 1));
  // food
  if (p.mig) { if (p.mig.food > 0) { p.mig.food -= .1; p.hun = 0; } else p.hun += .5; if (p.mig.fail > 30 || G.tick - p.mig.born > 20 * YEAR) { p.mig = null; p.st = 0; } }
  else if (t.food > .1) { t.food -= a < 13 ? .055 : .1; p.hun = Math.max(0, p.hun - 2); } else p.hun += 1;
  if (p.hun > 7) { p.hp -= 5; if (rnd() < .4) stress(c, 'famine', .2); }
  // climate against genes and inventions
  const [lo0, hi0] = comfort(c), lo = lo0 - p.g[0] * 9 + 4, hi = hi0 + p.g[1] * 9 - 4, T = Tc[g]; let ex = 0;
  if (!(t.dome || t.held)) { if (T < lo) { ex = lo - T; stress(c, 'cold', .03 + ex * .004); } else if (T > hi) { ex = T - hi; stress(c, 'heat', .03 + ex * .004); } }
  if (ex) p.hp -= Math.min(14, ex * .75);
  const near = tt.stilts && !t.dead && Math.hypot(p.x - t.x, p.y - t.y) < 90; if (wat[i] > 1.3 && S2[i * 4 + 1] < 120 && !tt.sail) { p.hp -= near ? 5 : 26; stress(c, 'flood', .4); }
  if (S2[i * 4 + 3] > 25) p.hp -= 6; if (smoke[g] > 1.4) p.hp -= 2;
  if (p.sick) { p.sick++; p.hp -= tt.vacc ? 2 : tt.herbs ? 5 : 8; stress(c, 'plague', .12); t.sickT = 6; if (p.sick > 9) { p.sick = 0; p.imm = 1; } else if (!tt.vacc || rnd() < .15) { const o = t.ppl[ri(t.ppl.length)]; if (o && !o.sick && !o.imm && rnd() < (tt.herbs ? .28 : .5)) o.sick = 1; } }
  if (p.hp <= 0) { kill(p, p.hun > 7 ? 'hunger' : p.sick ? 'plague' : ex ? (T < lo ? 'cold' : 'heat') : wat[i] > 1 ? 'drowning' : 'hardship'); return; }
  if (!ex && p.hun < 4) p.hp = Math.min(100, p.hp + 7);
  const life = (p.hero ? 60 : 46) + p.g[2] * 12 + (tt.herbs ? 4 : 0) + (tt.vacc ? 7 : 0) + (tt.electric ? 6 : 0) + (tt.robot ? 8 : 0); if (a > life && rnd() < .05 + (a - life) * .012) { kill(p, 'old age'); return; }
  // family
  if (p.sex === 0 && a > 16 && a < 43 && !p.mig && people.length < MAXP && p.hun < 3 && !ex) {
    const per = t.food / Math.max(1, t.pop); let pr = .023 * (.6 + p.g[4] * .8); if (t.pop > t.cap * 1.15) pr *= .12; if (per < .6) pr *= .25; if (c.era > 5) pr *= .7; if (people.length > MAXP * .8) pr *= .4; if (t.pop < 16) pr *= 1.7;
    if (rnd() < pr) { if (!p.mate || p.mate.hp <= 0) { const m = t.ppl.filter(o => o.sex === 1 && o.hp > 0 && adult(o) && Math.abs(age(o) - a) < 14 && o.ma !== p.name && !(p.ma && o.ma === p.ma)); p.mate = m.length ? m[ri(m.length)] : null; if (p.mate) p.mate.mate = p; } if (p.mate) { const k = newPerson(p.x, p.y, c, t, p, p.mate); t.ppl.push(k); t.pop++; p.kids++; p.mate.kids++; } }
  }
}

/* ---------- town planning ---------- */
function plan(t) {
  const c = t.civ, tt = c.t, n = t.ppl.filter(p => adult(p) && !p.mig).length; t.pop = t.ppl.length; const cnt = {}; let cap = 0, sites = 0, dome = 0, dmg = 0;
  for (const b of t.blds.slice()) { if (b.k !== 'farm') for (let v = 1; v < 9; v++) for (let u = -2; u < b.w + 2; u++) { const X = b.x + u, Y = b.y + v; if (inW(X, Y) && tree[Y * W + X]) { setTree(Y * W + X, 0); t.wood += .5; } } burnCheck(b); if (b.prog < 1) sites++; else { cnt[b.k] = (cnt[b.k] || 0) + 1; if (b.k === 'house') { cap += HCAP[b.tier]; if (b.tier === 7) dome += 44; } if (b.k === 'camp') cap += 4; if (b.hp < 80) dmg++; } if (b.k !== 'camp') cnt['_' + b.k] = (cnt['_' + b.k] || 0) + 1; b.wk = 0; }
  for (const p of t.ppl) if (p.b && p.job === 'farm' && p.st) p.b.wk++;
  t.cap = cap; t.dome = dome >= t.pop * .7 && dome > 0; const g = gidx(t.x, t.y); t.held = !!cnt.tower;
  if (cnt.tower) for (let b = -16; b <= 16; b++) for (let a = -20; a <= 20; a++) { const j = g + b * GW + a; if (j >= 0 && j < GN && a * a + b * b < 330) { dT[j] += clamp(18 - Tc[j], -3, 3) * .5; } }
  for (let k = 0; k < 26; k++) { const a = rnd() * 6.283, r = rnd() * t.R * .72, x = t.x + Math.cos(a) * r | 0, y = t.y + Math.sin(a) * r | 0; if (inW(x, y) && tree[y * W + x] && ((x * 7 + y * 13) % 9)) { setTree(y * W + x, 0); t.wood += .5; } }
  t.R = 26 + Math.sqrt(t.pop) * 4.2; if (t.sickT > 0) t.sickT--; if (rnd() < .4 && t.tr > 0) t.tr--;
  const fc = t.pop * 5 + 40 + (cnt.store || 0) * (tt.pottery ? 160 : 70); if (t.food > fc) t.food += (fc - t.food) * .1;
  const per = t.food / Math.max(1, t.pop), farms = (cnt.farm || 0) + (cnt.glass || 0), era = c.era;
  const atWar = Object.keys(c.war).length > 0; const q = {}; let food = per < 1 ? .85 : per < 2 ? .62 : per < 4 ? .42 : per < 7 ? .25 : .12;
  const fw = Math.min(farms * 3, Math.ceil(n * food)); if (fw) q.farm = fw; q.forage = Math.max(0, Math.ceil(n * food) - fw); let rest = n - fw - q.forage;
  const give = (k, v) => { v = Math.min(rest, Math.ceil(v)); if (v > 0) { q[k] = v; rest -= v; } };
  if (sites || dmg) give('build', Math.min(8, n * .28)); if (atWar) give('fight', n * .3); if (t.levee.length) give('levee', n * .3);
  const lvl = houseTier(c); if (t.wood < 34 + era * 6) give('wood', n * (t.wood < 14 ? .3 : .14)); if (era > 0 || tt.masonry) if (t.stone < 50 + era * 20 || t.ore < era * 22) give('stone', n * .22);
  if (cnt.library) give('study', n * (.1 + era * .012)); if (cnt.temple) give('pray', n * (.02 + c.faith * .0008)); if (cnt.market || era > 1) give('trade', Math.min(5, n * .06)); if (cnt.forge || cnt.factory || cnt.power) give('craft', n * .14); if (rest > 0) q.forage += rest >> 1; t.q = q;
  t.jc = {}; for (const p of t.ppl) if (adult(p)) t.jc[p.job] = (t.jc[p.job] || 0) + 1;
  // what to build next
  const want = []; const H_ = cnt._house || 0;
  if (tt.farm && (cnt._farm || 0) * 6 + (cnt._glass || 0) * 7 < t.pop && (tt.glassh && cropFit(c, t.x, t.y) < .5 ? !want.push('glass') : cropFit(c, t.x, t.y) > .12)) want.push('farm');
  if (t.pop > cap * .85) want.push('house'); if (t.pop > 12 && (cnt._store || 0) < 1 + t.pop / 70) want.push('store'); if (tt.masonry && !cnt._temple && (t.pop > 20 || c.fear > 20)) want.push('temple'); if (tt.writing && !cnt._library && t.pop > 16) want.push('library'); if (tt.science && (cnt._library || 0) < 2 && t.pop > 50) want.push('library');
  if (tt.bronze && !cnt._mine) want.push('mine'); if (tt.bronze && !cnt._forge && t.pop > 24) want.push('forge'); if (era > 1 && !cnt._market && t.pop > 26) want.push('market'); if (tt.castle && !cnt._keep && t.pop > 34) want.push('keep'); if (tt.mill && !cnt._mill) want.push('mill'); if (tt.steam && (cnt._factory || 0) < 1 + (t.pop > 80)) want.push('factory'); if (tt.electric && !cnt._power && t.pop > 24) want.push('power');
  if (tt.shield && !cnt._shield) want.push('shield'); if (tt.weather && !cnt._tower) want.push('tower'); if (tt.orbit && !cnt._pad && t.pop > 60 && !t.launched) want.push('pad');
  if (sites < 1 + (t.pop > 40) + (t.pop > 90)) {
    let done = false; for (const k of want) { let w, s, o; if (k === 'house') [w, s, o] = HCOST[lvl]; else [, , , w, s, o] = BK[k]; let tier = lvl; if (k === 'house') while (tier > 0 && (t.wood < HCOST[tier][0] || t.stone < HCOST[tier][1] || t.ore < HCOST[tier][2])) tier--; if (k === 'house')[w, s, o] = HCOST[tier]; if (t.wood >= w && t.stone >= s && t.ore >= o) { const b = place(t, k, k === 'house' ? tier : era); if (b) { t.wood -= w; t.stone -= s; t.ore -= o; if (k === 'pad') t.launched = 1; done = true; break; } else t.full = (t.full || 0) + 1; } }
    if (!done) { // renew the oldest home in the newest style they know
      const b = t.blds.filter(b => b.prog >= 1 && (b.k === 'house' && b.tier < lvl || (b.k === 'temple' || b.k === 'library' || b.k === 'keep') && b.tier < era - 1)).sort((a, b) => a.tier - b.tier)[0];
      if (b) { const [w, s, o] = b.k === 'house' ? HCOST[lvl] : [6, 24, 4]; if (t.wood >= w && t.stone >= s && t.ore >= o) { t.wood -= w; t.stone -= s; t.ore -= o; b.tier = b.k === 'house' ? lvl : era; b.prog = .35; b.need = 160 + lvl * 30; if (tt.stilts && c.st.flood > 10 && b.k === 'house') b.sty = 'w'; markB(b); } }
    }
  }
  // levees around the town when water threatens
  if (tt.levee && c.st.flood > 5 && !t.levee.length && rnd() < .3) { const r = t.R + 22, top = G.sea + (tt.concrete ? 9 : 5); for (let k = 0; k < 6.283 * r; k += 2) { const a = k / r, x = t.x + Math.cos(a) * r | 0, y = t.y + Math.sin(a) * r * .86 | 0; if (!inW(x, y) || x < 3 || y < 3) continue; const i = y * W + x; if (hgt[i] < top - .6 && wat[i] < 2.5 && !bAt[i]) t.levee.push(i); } if (t.levee.length > 90) t.levee.sort(() => rnd() - .5).length = 90; }
  // leave, split, or grow outward
  const T = Tc[g], [lo, hi] = comfort(c), i0 = t.y * W + t.x; const harsh = !t.dome && !t.held && (T < lo - 4 || T > hi + 4), wet = wat[i0] > .8 || t.flooded > t.blds.length * .5, starve = per < .1; t.flooded = 0;
  t.bad = harsh || wet || starve || lava[i0] > 0 || S2[i0 * 4 + 3] > 40 ? t.bad + 1 : Math.max(0, t.bad - 1);
  if (t.bad > 16 && t.pop > 5 && year() - t.lastSplit > 5) { t.bad = 6; if (!sendOut(t, 0, wet ? 'as the water rose' : harsh ? (T < lo ? 'to escape the cold' : 'to escape the heat') : starve ? 'in search of food' : 'their ruined land')) t.lastSplit = year(); }
  else if (t.pop > 24 && per > 1.2 && year() - t.lastSplit > 9 + towns.length * .1 && n > 14 && rnd() < .08 && towns.filter(t => !t.dead).length < MAXT) { if (!sendOut(t, 6 + ri(4))) { t.lastSplit = year() - 5; c.agg = Math.min(1, c.agg + .02); } }
  if (t.pop === 0) { t.dead = true; log(`${t.name} stands empty`, 'bad', c, t.x, t.y); }
  // prayers tell you what they want (the story layer asks when it is running)
  if (typeof heroTick !== 'function' && rnd() < .012 && c.faith > 15 && c.era < 6 && !(year() - t.prayY < 14)) { const s = c.st; const w = starve || per < .5 ? 'food' : wet ? 'the waters to fall back' : harsh ? (T < lo ? 'warmth' : 'cool winds') : cropFit(c, t.x, t.y) < .25 && T > 3 ? 'rain' : t.sickT > 0 ? 'a cure' : s.storm > 30 ? 'calm skies' : null; if (w) { log(`${t.name} prays for ${w}`, 'pray', c, t.x, t.y); t.prays = G.tick; t.prayY = year(); } }
}
function deadTown(t) { for (const b of t.blds) if (rnd() < .02) { b.hp -= 25; if (b.hp <= 0) { raze(b, rnd() < .5); break; } } }

/* ---------- nations ---------- */
function govern(c) {
  const tw = towns.filter(t => t.civ === c && !t.dead); c.pop = tw.reduce((s, t) => s + t.pop, 0); c.peak = Math.max(c.peak, c.pop); c.towns = tw.length;
  if (!tw.length && !people.some(p => p.civ === c)) { c.dead = true; c.end = year(); for (const o of civs) { delete o.war[c.id]; } log(`The ${c.name} are gone after ${Math.max(1, Math.round(year() - c.born))} years`, 'bad', c); return; }
  for (const k in c.st) c.st[k] *= .994; c.fear *= .998; if (c.bless > 0) c.bless--;
  // research
  const tt = c.t; let bk = tw.reduce((s, t) => s + (t.blds.some(b => b.k === 'library' && b.prog >= 1) ? 1 : 0), 0);
  c.rp += (Math.pow(c.pop, .66) * .0105 + bk * .02) * (tt.writing ? 1.25 : 1) * (tt.maths ? 1.25 : 1) * (tt.print ? 1.35 : 1) * (tt.science ? 1.4 : 1) * (tt.computer ? 1.6 : 1) * (c.bless > 0 ? 3 : 1);
  if (!c.cur) { let b = null, bs = -1; for (const x of TECH) if (!tt[x.id] && x.e <= c.era) { let w = 1; if (x.ad) { const s = c.st[x.ad]; if (s < 5) continue; w = 1 + s * .3; } w = w * (.5 + rnd()) / x.c * 100 + .01; if (w > bs) { bs = w; b = x; } } c.cur = b ? b.id : null; }
  if (c.cur) { const x = TID[c.cur]; const known = civs.some(o => o !== c && !o.dead && o.t[x.id] && !c.war[o.id]); const cost = x.c * (known ? .6 : 1) * (x.ad ? clamp(1.1 - c.st[x.ad] * .01, .4, 1) : 1); if (c.rp >= cost) { c.rp -= cost; learn(c, x); } }
  const core = TECH.filter(x => x.e === c.era && !x.ad); if (core.every(x => tt[x.id]) && c.era < 8) { c.era++; log(`The ${c.name} entered the ${ERAS[c.era]} Age`, 'great', c, tw[0]?.x, tw[0]?.y); }
  // breakaway
  if (tw.length > 4 && rnd() < .0012 * (1 + c.st.famine * .03 + c.fear * .01) && civs.filter(o => !o.dead).length < 14) { const t = tw.slice().sort((a, b) => Math.hypot(b.x - tw[0].x, b.y - tw[0].y) - Math.hypot(a.x - tw[0].x, a.y - tw[0].y))[0]; const n = newCiv(c, c.lang); if (n) { take(t, n); for (const o of tw) if (o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 110 && rnd() < .6) take(o, n); n.rel[c.id] = c.rel[n.id] = -15; log(`${t.name} broke away from the ${c.name} and formed the ${n.name}`, 'war', n, t.x, t.y); } }
}
function learn(c, x) { c.t[x.id] = 1; c.cur = null; c.learned = x.id; const w = { cold: 'after bitter winters', heat: 'after burning summers', drought: 'after long droughts', flood: 'after the floods', quake: 'after the earthquakes', fire: 'after the fires', storm: 'after the storms', plague: 'after the plague', sky: 'after the sky fell', climate: 'as the climate turned on them' }[x.ad]; log(w ? `The ${c.name} adapted: ${x.n}, ${w}` : `The ${c.name} discovered ${x.n}`, w ? 'adapt' : 'tech', c); if (x.id === 'aircon' || x.id === 'electric') sd.fill(1); }
function take(t, c) { t.civ = c; for (const p of t.ppl) { p.civ = c; p.job = ''; p.st = 0; p.path = null; } for (const b of t.blds) markB(b); }
function diplomacy() {
  const A = civs.filter(c => !c.dead && c.pop > 0);
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j]; let d = 1e9; for (const s of towns) if (!s.dead && s.civ === a) for (const o of towns) if (!o.dead && o.civ === b) d = Math.min(d, Math.hypot(s.x - o.x, s.y - o.y)); if (d > 330) continue;
    let r = a.rel[b.id] || 0; const need = (a.st.famine + b.st.famine) * .02; r += (rnd() - .5) * 5 - (d < 150 ? 1.1 + (a.agg + b.agg) * .9 : 0) - need + (a.t.writing && b.t.writing ? .5 : 0) + (a.lang === b.lang ? .5 : 0) + (a.faith > 50 && b.faith > 50 ? .3 : 0); r = clamp(r, -100, 100);
    if (a.war[b.id]) {
      const w = a.war[b.id]; w.t++; const la = a.lost - w.a, lb = b.lost - w.b; if (w.t > 14 + ri(60) || la > a.pop * .5 || lb > b.pop * .5) { delete a.war[b.id]; delete b.war[a.id]; r = -10; log(`The ${a.name} and the ${b.name} made peace`, 'good', a); for (const p of people) if (p.job === 'fight') { p.st = 0; p.path = null; } }
      else if (a.t.fission && a.agg > .5 && rnd() < .012 * a.agg || b.t.fission && b.agg > .5 && rnd() < .012 * b.agg) { const from = a.t.fission && (rnd() < .5 || !b.t.fission) ? a : b, to = from === a ? b : a, f = towns.find(t => !t.dead && t.civ === from), tg = towns.filter(t => !t.dead && t.civ === to); if (f && tg.length) { const g = tg[ri(tg.length)]; G.actors.push({ k: 'missile', x: f.x, y: f.y, z: 0, tx: g.x, ty: g.y, d0: Math.hypot(g.x - f.x, g.y - f.y) + 1, t: 0 }); log(`The ${from.name} launched an atomic missile at ${g.name}`, 'war', from, g.x, g.y); } }
    } else if (r < -42 && rnd() < .16 && a.pop > 24 && b.pop > 24) { const w = { t: 0, a: a.lost, b: b.lost }; a.war[b.id] = w; b.war[a.id] = w; const at = a.agg > b.agg ? a : b, de = at === a ? b : a; const t = towns.find(t => t.civ === de && !t.dead); log(`The ${at.name} declared war on the ${de.name}`, 'war', at, t?.x, t?.y); }
    a.rel[b.id] = b.rel[a.id] = r;
  }
}
const cellP = new Map();
function hash() { cellP.clear(); for (const p of people) { const k = (p.y >> 4) * 64 + (p.x >> 4); const a = cellP.get(k); if (a) a.push(p); else cellP.set(k, [p]); } }
function battle(p) {
  const c = p.civ, e = c.era, rng = e >= 6 ? 26 : e >= 4 ? 18 : e >= 1 ? 9 : 4, cx = p.x >> 4, cy = p.y >> 4; let f = null, bd = rng;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const l = cellP.get((cy + b) * 64 + cx + a); if (l) for (const o of l) if (c.war[o.civ.id] && o.hp > 0) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; f = o; } } }
  if (f) { const dmg = (p.hero && (p.hero.k === 'warlord' || p.hero.k === 'slayer') ? 33 : 11) * (1 + e * .4) * (.7 + p.g[2] * .6) * rnd() * 1.6 / (1 + f.civ.era * .28); f.hp -= dmg; if (bd > 3) { const n = 8; part(p.x, p.y, 3, (f.x - p.x) / n, (f.y - p.y) / n, 0, e >= 4 ? 0xff60e0ff : 0xffb0c0d0, n, 4); } if (f.hp <= 0) kill(f, 'war'); p.fgt = 12; return true; }
  const t = p.foe; if (t && !t.dead && c.war[t.civ.id] && Math.hypot(t.x - p.x, t.y - p.y) < 34) {
    const b = t.blds[ri(t.blds.length)]; if (b && rnd() < .3) { b.hp -= 5 + e * 3; if (e >= 5 && rnd() < .06) { boom(b.x + 4, b.y - 2, 3, 1.2, { cause: 'war', fire: .3 }); } else if (rnd() < .06) ignite(b.y * W + b.x + ri(b.w)); if (b.hp <= 0) raze(b, true); }
    const df = t.ppl.filter(o => adult(o) && Math.hypot(o.x - t.x, o.y - t.y) < 40).length, at = people.filter(o => o.civ === c && o.job === 'fight' && Math.hypot(o.x - t.x, o.y - t.y) < 40).length;
    if (at > df * 1.1 && at > 2 && rnd() < .1) { const old = t.civ; log(`The ${c.name} captured ${t.name} from the ${old.name}`, 'war', c, t.x, t.y); take(t, c); t.taken = year(); }
    return true;
  } return false;
}
function territory() {
  terr.fill(0); civic.fill(0); const best = tmpA; best.fill(1e9);
  for (const t of towns) { if (t.dead) continue; const r = (t.R + 26) / 4 | 0, gx = t.x >> 2, gy = t.y >> 2; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = gx + a, y = gy + b; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; const g = y * GW + x, d = Math.hypot(a, b) / r + (h2(x, y) - .5) * .08; if (d < .5) civic[g] = 1; if (d < 1 && d < best[g]) { best[g] = d; terr[g] = t.civ.ci + 1; } } }
}

/* ---------- civ tick ---------- */
function civTick() {
  if (G.tick % 60 === 30 && typeof heroTick === 'function') heroTick();
  pathBudget = 14; const tk = G.tick; if (tk % 240 === 1) regions(); const any = civs.some(c => !c.dead && Object.keys(c.war).length);
  if (tk % 10 === 0 && any) hash();
  for (let k = 0; k < people.length; k++) {
    const p = people[k];
    if (p.hp > 0) {
      if ((tk + p.slow) % 60 === 0) live(p);
      if ((tk + p.id) % 10 === 0) { const i = clamp(p.y | 0, 0, H - 1) * W + clamp(p.x | 0, 0, W - 1); if (S2[i * 4]) { p.hp -= 13; stress(p.civ, 'fire', .1); if (p.hp <= 0) kill(p, 'fire'); } if (lava[i] > .1) { stress(p.civ, 'sky', 2); kill(p, 'lava'); } if (S2[i * 4 + 2] > 128) { p.hp -= 8; if (p.hp <= 0) kill(p, 'acid'); } }
      if (p.fgt > 0) p.fgt--; if (p.job === 'fight' && (tk + p.id) % 16 === 0 && battle(p)) { p.st = p.st || 2; }
      if (p.hp > 0 && !(p.fgt > 6)) {
        if (p.st === 0) { if (pathBudget > 0) decide(p); } else if (p.st === 2) { if (--p.wk <= 0) worked(p); } else if (step(p)) { if (p.mig && Math.hypot(p.x - p.mig.x, p.y - p.mig.y) < 14) arrive(p); else arrived(p); }
      }
    }
    if (p.hp <= 0) { if (p.hp !== -999) kill(p, 'hardship'); if (p.b && p.job === 'farm') p.b.wk = Math.max(0, p.b.wk - 1); const a = p.town.ppl, j = a.indexOf(p); if (j >= 0) a.splice(j, 1); if (p.mate) p.mate.mate = null; people[k] = people[people.length - 1]; people.pop(); k--; }
  }
  for (const t of towns) if ((tk + t.id * 7) % 60 === 0) { if (t.dead) { if (t.blds.length) deadTown(t); } else plan(t); }
  if (tk % 30 === 0) for (const c of civs) if (!c.dead) govern(c);
  if (tk % 300 === 77) diplomacy(); if (tk % 120 === 11) territory();
  if (tk % 300 === 0) { hist.push({ y: year(), p: civs.filter(c => !c.dead).map(c => [c.ci, c.pop]) }); if (hist.length > 400) hist = hist.filter((_, i) => i % 2 === 0 || i > 380); }
  if (tk % 480 === 45) { let n = 0, w = '', m = 0; for (const k in toll) { if (k === 'old age' || k === 'hardship') continue; n += toll[k]; if (toll[k] > m) { m = toll[k]; w = k; } } if (n >= 9) { const nm = { sky: 'The sky fell', lava: 'Lava swallowed', fire: 'Fire took', hunger: 'Famine took', plague: 'Plague took', drowning: 'Drowned', cold: 'The cold took', heat: 'The heat took', war: 'War took', beast: 'A beast took', quake: 'The earth shook and took', storm: 'Storms took' }[w] || 'Lost'; log(w === 'drowning' ? `${n} people drowned` : w === 'sky' ? `The sky fell on ${n} people` : `${nm} ${n} lives`, 'bad'); } toll = {}; }
}

/* ---------- tribes appear ---------- */
function seedTribe(x, y, n = 14) {
  const c = newCiv(null, civs.length % SY.length); if (!c) return null; const a = []; for (let k = 0; k < n; k++) { const p = newPerson(x + ri(13) - 6, y + ri(9) - 4, c, null); p.sex = k & 1; p.born = G.tick - (15 + ri(14)) * YEAR; if (k > n - 4) p.born = G.tick - ri(12) * YEAR; a.push(p); }
  const t = newTown(c, x, y, a); t.food = 60; log(`The ${c.name} lit their first fire at ${t.name}`, 'good', c, x, y); return c;
}
function seedTribes(n) {
  const got = []; for (let k = 0; k < n; k++) { let b = null, bs = 0; for (let j = 0; j < 900; j++) { const x = 40 + ri(W - 80), y = 50 + ri(H - 90); if (Tc[gidx(x, y)] < 4 || Tc[gidx(x, y)] > 27) continue; let s = siteScore({ t: {}, st: { flood: 0 } }, x, y); if (s < 10) continue; let d = 1e9; for (const g of got) d = Math.min(d, Math.hypot(g[0] - x, g[1] - y)); if (got.length) s += Math.min(d, 300) * .22; if (s > bs) { bs = s; b = [x, y]; } } if (b) { got.push(b); seedTribe(b[0], b[1]); } } return got;
}
function godAct(x, y, good, r = 60) {
  for (const t of towns) if (!t.dead && Math.hypot(t.x - x, t.y - y) < r + t.R) { const c = t.civ; if (good) { c.faith = Math.min(100, c.faith + 6); if (t.prays && G.tick - t.prays < YEAR * 6) { t.prays = 0; c.faith = Math.min(100, c.faith + 15); log(`${t.name} says you heard their prayer`, 'pray', c, t.x, t.y); } } else { c.fear = Math.min(100, c.fear + 9); c.faith = clamp(c.faith + (c.era < 4 ? 3 : -7), 0, 100); if (!c.cursed || year() - c.cursed > 12) { c.cursed = year(); log(c.era < 4 ? `The ${c.name} tremble and beg for your mercy` : `The ${c.name} are losing faith in you`, 'pray', c, t.x, t.y); } } }
}
function resetCivs() { civs = []; towns = []; people = []; blds = new Map(); chron = []; hist = []; bFree = []; bNext = 1; pid = 1; toll = {}; G.sat = 0; G.saga = null; }
