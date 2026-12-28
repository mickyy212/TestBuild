// Star Colonies: the galaxy project, and what the page gets to see.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  moneyPerHour, projectView, playerView, colonyView, planetView, project, trimPledge, pledgePoints, visitView, pushWalkers, walkersAt, presLoc,
});

// ---------- the galaxy project ----------
function project() {
  if (!civ.world.project) civ.world.project = { i: 0, stage: 1, given: 0, goal: projectGoal(0), by: {} };
  return civ.world.project;
}
const projectPts = k => civ.EV_POINTS[k] * (civ.CFG.projectWeight[k] ?? 1); // what one of these is worth to a project
const pledgedToday = p => p.pledged && p.pledged.day === civ.dayKey() ? p.pledged.n : 0;
const pledgeLeft = p => Math.max(0, civ.CFG.projectDayPoints - pledgedToday(p));
// Cuts a gift down to what still counts today, before anything is paid: common things go in first, rare ones and Bubbles last.
function trimPledge(give, bub, left) {
  const out = { give: {}, bub: 0, pts: 0 };
  for (const k of Object.keys(civ.EV_POINTS)) {
    const n = Math.min(give[k] || 0, Math.floor((left - out.pts) / projectPts(k)));
    if (n > 0) { out.give[k] = n; out.pts += n * projectPts(k); }
  }
  out.bub = Math.min(bub, Math.floor((left - out.pts) / civ.CFG.bubblePoints)); out.pts += out.bub * civ.CFG.bubblePoints;
  return out;
}
const projectGoal = i => civ.PROJECTS[i] ? Math.round(civ.PROJECTS[i].goal * (0.5 + 0.5 * Math.max(1, civ.activePlayers().length))) : 0; // fixed when a stage starts
function projectView(key) {
  const j = project(), P = civ.PROJECTS[j.i];
  return { done: civ.PROJECTS.slice(0, j.i).map(x => ({ name: x.name, icon: x.icon, desc: x.desc })), total: civ.PROJECTS.length, now: P ? { name: P.name, icon: P.icon, desc: P.desc, stage: j.stage, stages: P.stages, given: Math.floor(j.given), goal: j.goal, mine: Math.floor(j.by[key] || 0), helpers: Object.keys(j.by).length } : null };
}
function pledgePoints(key, pts) {
  const j = project();
  j.given += pts; j.by[key] = (j.by[key] || 0) + pts;
  while (civ.PROJECTS[j.i] && j.given >= j.goal) {
    const P = civ.PROJECTS[j.i], names = Object.keys(j.by).map(k => civ.world.players[k] && civ.world.players[k].name).filter(Boolean), last = j.stage >= P.stages;
    for (const k of Object.keys(j.by)) if (civ.world.players[k]) { civ.award(k, 15); civ.logTo(k, P.icon, `${P.name}: stage ${j.stage} of ${P.stages} is finished. Thanks for building it! 🫧 15 Bubbles.`); }
    civ.broadcast(last ? `${P.icon} The ${P.name} is complete! ${P.desc} Built by ${names.join(', ')}.` : `${P.icon} ${P.name}: stage ${j.stage} of ${P.stages} is finished.`);
    const extra = j.given - j.goal;
    if (last) { civ.settleAll(); civ.world.perks = civ.world.perks || {}; for (const [k, v] of Object.entries(P.perks)) civ.world.perks[k] = (civ.world.perks[k] || 0) + v; j.i++; j.stage = 1; } else j.stage++;
    j.by = {}; j.goal = projectGoal(j.i); j.given = civ.PROJECTS[j.i] ? extra : 0;
    if (extra > 0 && civ.PROJECTS[j.i]) j.by[key] = extra;
  }
}

// ---------- views ----------
function colonyView(planet, viewerKey) {
  civ.settle(planet);
  const col = planet.colony, own = col.owner === viewerKey;
  const d = civ.derive(planet);
  const inv = civ.activeInvasion(planet.id);
  const v = {
    planet: planetView(planet, viewerKey), own, owner: col.ownerName, ownerKey: col.owner, founded: col.founded, theme: col.theme || 'day',
    pop: civ.round(col.pop, 2), buildings: col.buildings.map(b => ({ id: b.id, kind: b.kind, level: b.level, done: b.done, started: b.started, dep: b.dep ?? null, ...(own && civ.on(26) && b.top > b.level ? { againMs: civ.buildMs(b.kind, b.level + 1, civ.modsOf(col.owner), b.top) } : {}), ...(own && civ.on(32) && !civ.BUILD[b.kind].decor && b.level >= civ.CFG.maxLevel ? { ...(b.level < civ.CFG.top32 ? { up: civ.upCost(b.kind, b.level + 1), upMs: civ.buildMs(b.kind, b.level + 1, civ.modsOf(col.owner)) } : {}), ...(b.lapse ? { lapse: 1 } : {}) } : {}) })),
    plots: col.plots.map(p => { const w = civ.wiltAt(planet, p); return { crop: p.crop, planted: p.planted, ready: p.ready, wilt: w === Infinity ? null : w }; }), farmUp: col.farmUp, ...(civ.on(37) ? { reseed: col.reseed || '' } : {}), derived: d, t: col.t,
    docked: civ.dockedAt(planet).map(s => ({ id: s.id, cls: s.cls, name: s.name, paint: s.paint })),
    invasion: inv ? { ...civ.invasionView(inv), ...(own && civ.on(8) ? { plan: civ.raidPlan(inv) } : {}) } : null,
    trophies: (civ.world.players[col.owner] || {}).trophies || {},
    cheers: col.cheers || 0, ...(civ.on(37) ? { cheerUp: { until: civ.cheersOn(col) ? col.cheerUp.until : 0, by: civ.cheersOn(col) ? col.cheerUp.by || [] : [], plus: civ.CFG.cheer37.plus, hours: civ.CFG.cheer37.hours } } : {}), hat: col.hat || null, flag: col.flag || null, ownerPres: presLoc(col.owner) === planet.id && !(walkers[planet.id] || {})[col.owner] ? civ.presOf(civ.world.players[col.owner]) : null, ownerHere: presLoc(col.owner) === planet.id, ...(civ.on(34) ? { visitors: civ.visitorsAt(planet.id, viewerKey) } : {}), walkers: walkersAt(planet.id, viewerKey), tourists: civ.toursAt(planet.id),
    cheered: !!viewerKey && !!civ.world.players[viewerKey] && (civ.world.players[viewerKey].cheered || {})[planet.id] === civ.dayKey(),
  };
  if (civ.on(13) && (civ.roleOf(col) || col.look)) v.look = col.look || civ.roleOf(col); // how it looks, for every visitor
  if (civ.on(32)) { v.wonder = col.wonder ? { on: !!col.wonder.on, at: col.wonder.at } : null; if (own) v.upkeep = civ.upkeepOf(col); }
  v.people = civ.citizensOf(planet).slice(0, 14).map(c => c.name);
  if (civ.on(27)) { // citizen lives: everyone has a home, a family and an age
    v.folk = civ.folkView(planet);
    const walk = v.folk.homes.flatMap(h => h.members).filter(m => m.age >= 4); // babies stay home in their bubble pods
    walk.sort((a, b) => (b.kid ? 1 : 0) - (a.kid ? 1 : 0)); // the kids are out playing, so they're in the sample you see
    v.people = walk.slice(0, 14).map(c => c.name);
    v.kidNames = v.folk.kids.filter(k => k.age >= 4).map(k => k.name);
    v.suits = Object.fromEntries(walk.slice(0, 14).map(m => [m.name, m.suit]));
  }
  if (own) {
    if (civ.on(28) && v.folk) v.move = civ.moveView(planet);
    if (civ.on(10)) v.feast = { until: civ.feasting(col) ? col.feast : 0, cost: civ.feastCost(col), hours: civ.CFG.feastHours, bonus: civ.CFG.feastBonus };
    if (civ.on(10)) v.hunger = { hours: col.hungry || 0, grace: civ.hungerGrace(), rate: civ.CFG.starveRate, floor: civ.CFG.starveFloor };
    if (civ.on(6)) { v.pet = civ.petHome(col.owner) === planet.id; v.shieldReady = (col.shieldUsed || '') !== civ.dayKey(); }
    if (civ.on(11)) v.orders = civ.holding(planet, () => civ.ordersPage(planet));
    if (civ.on(19)) { v.guards = !!col.guards; if (col.calmTo > civ.now()) v.calmTo = col.calmTo; }
    if (civ.on(13)) v.role = { open: civ.rolesOpen(col.owner), id: col.role && col.role.id || null, on: !!civ.roleOf(col), from: col.role && col.role.id ? col.role.from : null, look: col.look || null, next: civ.roleNext(civ.world.players[col.owner], col), looks: !!civ.world.players[col.owner].ranks && !!civ.world.players[col.owner].ranks.commander, packs: civ.packsOf(civ.world.players[col.owner]), packAt: civ.roleOf(col) && civ.ROLES[col.role.id].pack ? col.role.pack + civ.CFG.packHours * civ.H / civ.CFG.speed : null };
    v.buf = col.buf;
    if (civ.damaged(col)) v.fix = col.fix;
    if (civ.on(24)) v.land = { n: col.land || 0, max: civ.CFG.landMax, cost: civ.landPrice(col) };
    if (civ.on(24) && civ.modsOf(col.owner).autoBuild) v.autoBuild = !civ.world.players[col.owner].noAuto;
    v.yields = Object.fromEntries(Object.keys(civ.CROPS).map(k => [k, { yield: civ.cropYield(planet, k), ms: civ.growMs(planet, k), locked: civ.cropLocked(planet, k) }]));
    v.buildMs = Object.fromEntries(Object.keys(civ.BUILD).map(k => [k, [1, 2, 3, 4, 5].map(L => civ.buildMs(k, L, civ.modsOf(viewerKey)))]));
  }
  return v;
}
// who is walking around which colony right now (memory only, not saved): planetId -> { key: { name, pres, f, d, t } }
const walkers = {};
const emoteAt = {}; // key -> last emote time (memory)
const WALK_TTL = 30000; // a visitor who stops pinging for this long has left
function walkersAt(pid, except) {
  const m = walkers[pid]; if (!m) return [];
  const t = civ.now();
  for (const [k, w] of Object.entries(m)) if (t - w.t > WALK_TTL) delete m[k];
  if (!Object.keys(m).length) { delete walkers[pid]; return []; }
  return Object.entries(m).filter(([k]) => k !== except).map(([k, w]) => ({ id: k, name: w.name, pres: w.pres, f: w.f, d: w.d, wave: w.wave || 0 }));
}
function pushWalkers(pid, skip) { // the owner and every visitor there sees everyone else
  const pl = civ.world.planets[pid], to = new Set([pl && pl.colony && pl.colony.owner, ...Object.keys(walkers[pid] || {})]);
  const ownerHere = !!(pl && pl.colony && presLoc(pl.colony.owner) === pid);
  for (const k of to) if (k && k !== skip) civ.notify(k, 'civ', { kind: 'walkers', planet: pid, list: walkersAt(pid, k), ownerHere });
}
const lastAt = {}; // key -> own colony the president last walked (memory)
// where a president is right now: the colony they are walking, else the own colony they last walked, else their home
function presLoc(k) {
  const t = civ.now();
  for (const [id, m] of Object.entries(walkers)) if (m[k] && t - m[k].t <= WALK_TTL) return id;
  const p = civ.world.players[k], la = lastAt[k], pl = la && civ.world.planets[la];
  if (pl && pl.colony && pl.colony.owner === k) return la;
  return p ? p.home : null;
}
function visitView(p, planetId) {
  const pay = p.visitPay && p.visitPay.day === civ.dayKey() ? p.visitPay.got : 0, pl = civ.world.planets[planetId], host = pl && pl.colony && pl.colony.owner;
  if (!civ.on(24)) { const v = (p.visits || {})[planetId]; return { greeted: !!(v && v.greeted), paidToday: pay, share: civ.CFG.visit.greetShare }; }
  const shakeAt = host ? ((p.shakes || {})[host] || 0) + civ.CFG.visit.greetEveryH * civ.H : 0; // when the Handshake button comes back
  return { greeted: shakeAt > civ.now(), shakeAt, paidToday: pay };
}
// a player's Money per hour right now: colony taxes + markets, plus Money contracts coming in, minus the ones going out
function moneyPerHour(k) {
  const rateOf = k2 => { let m = 0; for (const id of (civ.world.players[k2] || {}).colonies || []) { const pl = civ.world.planets[id]; if (pl && pl.colony) m += civ.derive(pl).rates.money || 0; } return m; };
  const t = civ.now(); let m = rateOf(k);
  for (const c of civ.world.contracts || []) if (c.res === 'money' && c.status === 'active' && c.end > t && t >= (c.taxFrom || 0)) {
    const flow = rateOf(c.seller) * c.share / 100;
    if (c.buyer === k) m += flow; if (c.seller === k) m -= flow;
  }
  return Math.max(0, m);
}
function planetView(p, viewerKey) {
  const known = p.explored || (p.colony && p.colony.owner === viewerKey);
  const v = { id: p.id, sys: p.sys, x: p.x, y: p.y, size: p.size, hue: p.hue, ring: p.ring, moon: p.moon, explored: !!known, home: p.home };
  if (!known) { if (viewerKey && civ.modsOf(viewerKey).detect) v.type = p.type; return v; }
  Object.assign(v, { name: p.name, type: p.type, deposits: p.deposits, habBase: p.habBase, discoveredBy: p.discoveredBy });
  if (p.colony) {
    civ.settle(p);
    const d = civ.derive(p);
    Object.assign(v, { owner: p.colony.ownerName, ownerKey: p.colony.owner, rank: civ.rankOf(civ.world.players[p.colony.owner]), mine: p.colony.owner === viewerKey, flag: p.colony.flag || null, hab: d.habTotal, tier: d.tier, pop: Math.floor(p.colony.pop), dev: civ.devOf(p.colony), ...(civ.cheersOn(p.colony) ? { cheered: p.colony.cheerUp.until } : {}) });
  }
  const inv = civ.activeInvasion(p.id);
  if (inv) v.invasion = { id: inv.id, faction: inv.faction, hitAt: inv.hitAt };
  return v;
}
// The battle reports are most of every answer, so a page that says it has the newest ones (body.rk) doesn't get them again.
const repKey = p => (p.reports.length ? `${p.reports[0].id}:${p.reports[0].ts}:${p.reports.length}` : '');
civ.pageHas = undefined; // of the request that is being answered
function playerView(key) {
  const p = civ.world.players[key], m = civ.mods(p);
  return {
    res: p.res, home: p.home, colonies: p.colonies, log: p.log, tech: p.tech, research: p.research, yard: p.yard,
    ships: p.ships.map(s => civ.shipView(s, m)), reports: civ.pageHas && civ.pageHas === repKey(p) ? undefined : p.reports, trophies: p.trophies, mods: m,
    maxColonies: civ.maxColonies(p), fleetCap: civ.fleetCap(p), seen: p.seen, protectedUntil: (p.made || 0) + Math.round(civ.CFG.newPlayerShieldHours * civ.H / civ.CFG.speed),
    ...(civ.isAdmin(key) ? { admin: true, seed: civ.world.seed } : {}), cosmetics: civ.cosOf(p), tut: p.tut, pres: { ...civ.presOf(p), owned: p.pres.owned }, event: civ.eventView(key), dailyReady: !!p.home && !(p.daily && p.daily.day === civ.dayKey()),
    questsReady: civ.QUESTS.filter(q => !p.quests.includes(q.id) && q.test(p)).length,
    invasions: civ.world.invasions.filter(i => i.status === 'coming').map(i => civ.invasionView(i)), nest: civ.on(8) ? civ.nestView(key) : undefined, foodCap: civ.on(8) ? civ.foodCap(p) : undefined,
    ...(civ.on(11) && p.home ? { rank: civ.rankOf(p), seasonReady: civ.seasonReady(p), away: p.away } : {}),
    ...(civ.on(12) ? { elite: civ.eliteView(key) } : {}),
    ...(civ.on(14) ? { ark: civ.arkView(key), monument: civ.monumentView(key), signal: civ.world.signal || null } : {}),
    ...(civ.on(16) && p.home ? { market: civ.marketView(key) } : {}),
    ...(civ.on(24) ? { alien: { have: p.alien || {}, all: civ.alienSum(p), cost: civ.alienCost(p) }, deep: p.deep || {}, deepNext: Object.fromEntries(Object.keys(civ.DEEP).map(k => [k, { cost: civ.labCost(p, 'deep:' + k), ms: civ.labMs(p, 'deep:' + k), lock: civ.deepLocked(p, k) }])), off: { ship: civ.perkOf(p, 'yard'), lab: civ.perkOf(p, 'lab') } } : {}),
    ...(civ.on(26) ? { labFast: civ.round(civ.labFast(p), 3), labHaste: civ.round((civ.mods(p).haste || 0) + civ.labFast(p), 3) } : {}), // how much faster research goes: from labs, and in all
    ...(civ.on(20) ? { fares: { explore: civ.tripCost(p, 'explore'), colonize: civ.tripCost(p, 'colonize') } } : {}),
    ...(civ.on(9) ? { signals: civ.signalsView(key), trips: p.expTrips || [], exps: (civ.world.expeditions || []).filter(x => x.crew[key]).map(x => civ.expView(x, key)), recap: civ.recapView(key) } : {}), ...(civ.on(10) ? { museum: civ.museumCount() } : {}),
  };
}
const STATIC = {
  CFG: { tiers: civ.CFG.tiers, maxLevel: civ.CFG.maxLevel, costGrowth: civ.CFG.costGrowth, timeGrowth: civ.CFG.timeGrowth, builders: civ.CFG.builders, speed: civ.CFG.speed, tour: civ.CFG.tour, demolishRefund: civ.CFG.demolishRefund, exploreRange: civ.CFG.exploreRange, travelBaseMin: civ.CFG.travelBaseMin, travelUnit: civ.CFG.travelUnit, repairCostPerHp: civ.CFG.repairCostPerHp, repairMoneyPerHp: civ.CFG.repairMoneyPerHp, rushPerMin: civ.CFG.rushPerMin, rushMin: civ.CFG.rushMin, shipUpgradeGrowth: civ.CFG.shipUpgradeGrowth, turretDefense: civ.CFG.turretDefense, light: { alert: civ.CFG.alertDefenseBonus, overflowKeep: civ.CFG.overflowKeep, offlineHours: civ.CFG.offlineHours, wiltYield: civ.CFG.wiltYield, shieldBubbles: civ.CFG.shieldBubbles, repairBubblesPerHp: civ.CFG.repairBubblesPerHp, bubblePoints: civ.CFG.bubblePoints, mealBonus: civ.CFG.mealBonus, mealGrowth: civ.CFG.mealGrowth, mealReserve: civ.CFG.mealReserve, foodCapPerStorage: civ.CFG.foodCapPerStorage, projectDayPoints: civ.CFG.projectDayPoints, projectWeight: civ.CFG.projectWeight, shieldHours: civ.CFG.newPlayerShieldHours } },
  RES: civ.RES, PTYPES: civ.PTYPES, MINE: civ.MINE, RICH: civ.RICH, BUILD: civ.BUILD, CROPS: civ.CROPS, FARM_UP: civ.FARM_UP, THEMES: civ.THEMES, BRANCHES: civ.BRANCHES, TIER_COST: civ.TIER_COST, TECH: civ.TECH, SHIPS: civ.SHIPS, PAINTS: civ.PAINTS, FACTIONS: civ.FACTIONS, PREPS: civ.PREPS,
  COSMETICS: civ.COSMETICS, EVENTS: civ.EVENTS, EV_POINTS: civ.EV_POINTS, TUTORIAL: civ.TUTORIAL, PRES: { parts: civ.PRES_PARTS, prices: civ.CFG.presPrices }, giftsPerDay: civ.CFG.giftsPerDay, maxTrades: civ.CFG.maxTrades, tradeHours: civ.CFG.tradeHours,
  contract: { graceMin: civ.CFG.contractGraceMin, minShare: civ.CFG.contractMinShare, maxShare: civ.CFG.contractMaxShare, maxTotal: civ.CFG.contractMaxTotal, minHours: civ.CFG.contractMinHours, maxHours: civ.CFG.contractMaxHours },
};

Object.assign(civ, {
  pledgeLeft, STATIC, pledgedToday, lastAt, walkers, emoteAt,
});
