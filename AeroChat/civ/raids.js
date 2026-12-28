// Star Colonies: raids, ranks and weekly goals, standing orders, raider nests, the Hive Ark.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  seasonOf, activeInvasion, arkAuto, nestArrive, salvageArrive, devOf, raidEase, attackPower, defensePower, raidOdds, holding, rankUp, resolveInvasion,
  seasonView, invasionView, raidPlan, ordersPage, nestView, arkView, monumentView, usePrep, roleLook, defenders, arkStrike, arkSend, monumentGive,
  standDown, spawnInvasion, drawnTo, arkTick,
});

// ---------- aliens ----------
function devOf(col) { return col.buildings.reduce((a, b) => a + (civ.on(32) && b.level > civ.CFG.maxLevel ? civ.CFG.maxLevel + civ.CFG.devTop32 * (b.level - civ.CFG.maxLevel) : b.level), 0); }
function activeInvasion(planetId) { return civ.world.invasions.find(i => i.planet === planetId && i.status === 'coming'); }
const raidersOf = (planet, dev) => Object.entries(civ.FACTIONS).filter(([, f]) => dev >= f.minDev && !(civ.on(3) && f.immuneOn || []).includes(planet.type)).map(([k, f]) => [k, f.likes.includes(planet.type) ? 3 : 1]); // who can come here, and how likely
const orderBonus = () => (civ.on(18) ? [civ.CFG.orderMatch18, civ.CFG.orderOther18] : [civ.CFG.orderMatch, civ.CFG.orderOther]); // a standing order: against the aliens it is made for, against the rest
const raidStrength = (f, dev, sq = civ.CFG.raidPerLevelSq) => f.base * (1 + civ.CFG.raidPerLevel * dev + sq * dev * dev);
// stage 18: normal raids on this player follow the stronger curve from week raidWeek18 of their own month. Elite raids never use it
const raidSqOf = key => { const p = civ.world.players[key]; return civ.on(18) && p && civ.now() >= seasonOf(p).t + (civ.CFG.raidWeek18 - 1) * weekMs() ? (civ.on(24) ? civ.CFG.raidSq24 : civ.CFG.raidSq18) : civ.CFG.raidPerLevelSq; };
// stage 11: raids go easy on a small player and get serious with a big one. It looks at all colonies together, so a new outpost doesn't make anything easier.
function raidEase(key) {
  if (!civ.on(11)) return 1;
  let n = 0; for (const id of civ.world.players[key].colonies) { const pl = civ.world.planets[id]; if (pl && pl.colony) n += devOf(pl.colony); }
  return (civ.CFG.softRaid + (1 - civ.CFG.softRaid) * civ.clamp(n / civ.CFG.softLevels, 0, 1)) * (1 + civ.CFG.lateRaid * civ.clamp((n - civ.CFG.lateFrom) / (civ.CFG.lateFull - civ.CFG.lateFrom), 0, 1));
}
// a fortress draws a share of the raids that were meant for its owner's other colonies, unless it's already under attack
function drawnTo(planet) {
  if (!civ.on(13) || civ.roleOf(planet.colony) === 'fortress') return planet;
  const forts = civ.world.players[planet.colony.owner].colonies.map(id => civ.world.planets[id]).filter(x => x && x.colony && x !== planet && civ.roleOf(x.colony) === 'fortress' && !activeInvasion(x.id));
  return forts.length && civ.rand() < civ.CFG.roleDraw ? forts[Math.floor(civ.rand() * forts.length)] : planet;
}
function spawnInvasion(planet, factionKey, meant = planet) {
  const col = planet.colony, dev = devOf(col), m = civ.modsOf(col.owner);
  const fk = factionKey || civ.pickW(raidersOf(planet, dev));
  const f = civ.FACTIONS[fk];
  const t = civ.now();
  const inv = {
    id: 'i' + (civ.world.nextId++), planet: planet.id, faction: fk, owner: col.owner,
    strength: Math.round(raidStrength(f, dev, raidSqOf(col.owner)) * (0.85 + civ.rand() * 0.3) * raidEase(col.owner)),
    spawn: t, hitAt: t + Math.round((civ.CFG.invasionWarnMin * (1 + (m.warn || 0)) + (m.warnMin || 0) + (civ.petBonus(col.owner, planet.id).warnMin || 0)) * 60000 / civ.CFG.speed), status: 'coming',
  };
  if (civ.roleOf(col)) inv.role = civ.roleOf(col); // the role it had when the alarm went counts for the whole raid
  if (civ.on(11)) { const e = raidEase(col.owner); if (Math.abs(e - 1) > 0.02) inv.ease = civ.round(e, 2); }
  if (meant !== planet) inv.drawn = meant.name;
  civ.world.invasions.push(inv);
  col.lastInv = t;
  if (civ.on(11)) {
    inv.open = oddsOf(inv).win; // the chance to hold before anybody did anything
    if (hasOrders(civ.world.players[col.owner]) && civ.ORDERS[col.order]) { usePrep(planet, civ.ORDERS[col.order].as); inv.order = col.order; }
  }
  const mins = Math.round((inv.hitAt - t) / 60000);
  civ.logTo(col.owner, f.icon, `${f.name} inbound to ${planet.name}! Contact in ${mins} minutes. Strength about ${attackPower(inv)}; your defense is ${defensePower(inv).total}. ${inv.drawn ? `Your fortress drew them away from ${inv.drawn}. ` : ''}${civ.on(3) ? hintOf(f) : 'If they break through they will take supplies, kill colonists and wreck buildings.'} ${inv.order ? `Your standing order “${civ.ORDERS[inv.order].name}” is running. Open the colony to do more.` : civ.on(2) ? 'Open the colony to choose a preparation, station ships, or call for help.' : 'Station ships or call for help.'}`, true);
  civ.notify(col.owner, 'civ', { kind: 'invasion', inv: invasionView(inv) });
  civ.broadcast(`🚨 ${f.icon} ${f.name} inbound to ${planet.name}. Contact in ${mins} min; send ships from the Star Map to help.`, col.ownerName);
  civ.save();
  return inv;
}
// Ships that will fight: the owner's docked combat ships plus ships sent to defend in time.
function defenders(inv) {
  const list = [];
  for (const [key, p] of Object.entries(civ.world.players)) {
    for (const s of p.ships) {
      if (!civ.SHIPS[s.cls].combat || s.hp <= 0) continue;
      const home = s.at === inv.planet && !s.mission; // the owner's ships, and fighting ships friends parked there
      const sent = s.mission && s.mission.type === 'defend' && s.mission.inv === inv.id && s.mission.arrive <= inv.hitAt;
      if (home || sent) list.push({ key, p, s });
    }
  }
  return list;
}
// What this raid is worth against this colony, and what the colony's defense is worth against it. Profiles and counters are
// looked up by key on the faction, never by faction name, so a new faction is only a new FACTIONS entry.
const hintOf = f => !civ.on(3) ? undefined : civ.on(5) ? f.counterHint : f.counterHint.replace(', and the EMP Grid research hits it hard', ''); // that research comes with stage 5
// several 'what if' questions about one colony in a row: derive it once. Nothing may change inside f().
civ.held = null;
const derived = planet => (civ.held && civ.held.id === planet.id ? civ.held.v : civ.derive(planet));
function holding(planet, f) { const was = civ.held; civ.held = { id: planet.id, v: civ.derive(planet) }; try { return f(); } finally { civ.held = was; } }
const roleFoe = inv => !!(inv.role && civ.ROLES[inv.role].foes.includes(inv.faction)); // aliens that this colony's role is weak against
function attackPower(inv) {
  const pl = civ.world.planets[inv.planet], pr = civ.FACTIONS[inv.faction].profile || {};
  if (!civ.on(3) || !pl || !pl.colony) return inv.strength;
  let k = 1;
  if (pr.vsIndustry && pl.colony.buildings.some(b => b.kind === 'mine' && b.level >= 3)) k += pr.vsIndustry;
  if (pr.scaleHab) k += pr.scaleHab * derived(pl).habTotal;
  if (roleFoe(inv)) k += civ.CFG.roleFoe;
  return Math.round(inv.strength * k);
}
function defensePower(inv, prep = inv.prep, sup = inv.sup || {}) { // prep and sup can be given to ask 'what if'
  const planet = civ.world.planets[inv.planet], f = civ.FACTIONS[inv.faction], pr = civ.on(3) && f.profile || {}, ct = civ.on(3) && f.counters || {};
  const pk = inv.packs || {}; // stage 13
  let base = 0, parts = {};
  if (planet && planet.colony) {
    const dv = derived(planet), D = dv.def, m = civ.modsOf(planet.colony.owner), jam = inv.jam == null ? 1 : inv.jam; // jam and plan: elite raids only
    parts = { core: D.core, turret: D.turret * jam * (1 - (pr.ignoreTurret || 0)) * (ct.turret || 1), shield: D.shield * (1 - (pr.ignoreGuard || 0)) * (ct.shield || 1), tech: D.tech * (1 - (pr.ignoreGuard || 0)), special: 0 };
    for (const b of planet.colony.buildings) parts.special += (civ.on(3) && (f.buildDef || {})[b.kind] || 0) * civ.levelOf(b);
    const raw = D.core + D.turret * jam + D.shield + D.tech;
    base = (civ.on(3) ? Math.max(raw * civ.CFG.defenseFloor, Object.values(parts).reduce((a, b) => a + b, 0)) : dv.defense) * (1 + (m['vs_' + inv.faction] || 0));
    const a = civ.on(2) && inv.alert ? civ.CFG.alertDefenseBonus : 0, was = civ.on(24) && civ.ORDERS[inv.order || inv.was];
    const v = civ.on(2) && prep === 'divert' ? Math.max(civ.CFG.prepDivertBonus, was && was.as === 'divert' && was.vs.includes(inv.faction) ? orderBonus()[0] : 0) : 0; // stage 24: diverting power by hand keeps what a fitting order gave
    const ot = civ.on(24) && ['evacuate', 'shelter'].includes(prep || (inv.order && civ.ORDERS[inv.order].as)) ? civ.CFG.prepOther : 0; // Seal and Shelter help the defense a little too
    const od = !prep && inv.order && civ.ORDERS[inv.order].as === 'divert' ? (civ.ORDERS[inv.order].vs.includes(inv.faction) ? orderBonus()[0] : orderBonus()[1]) : 0; // a choice of your own takes its place
    if (civ.on(8)) base *= 1 + a + v + od + ot + (inv.plan || 0) + (sup.ammo ? civ.CFG.ammoDefenseBonus : 0) + (sup.guards ? civ.CFG.guardsBonus : 0) + (inv.role && civ.ROLES[inv.role].def ? civ.CFG.roleDef : 0) + (pk.parts ? civ.CFG.packPower : 0); // from stage 8 the bonuses add up instead of multiplying
    else { base *= 1 + a; base *= 1 + v; }
  }
  let ships = 0, who, m; const crew = defenders(inv);
  for (const { p, s } of crew) { if (p !== who) { who = p; m = civ.mods(p); } const st = civ.shipStats(s, m); ships += st.power * shipVs(s.cls, inv.faction) * (0.5 + 0.5 * s.hp / st.maxHp); } // research is the same for a whole fleet
  ships *= auraOf(crew.map(d => d.s));
  if (civ.on(8) && (sup.plating || pk.rations)) ships *= 1 + (sup.plating ? civ.CFG.platingPower : 0) + (pk.rations ? civ.CFG.packPower : 0);
  return { base: Math.round(base), ships: Math.round(ships), total: Math.round(base + ships), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)])) };
}
// ships on their way to (or waiting at) a raid that isn't happening any more fly home
function standDown(inv, t = civ.now()) {
  for (const p of Object.values(civ.world.players)) for (const s of p.ships) {
    const ms = s.mission;
    if (!ms || ms.type !== 'defend' || ms.inv !== inv.id) continue;
    const out = Math.min(t, ms.arrive) - ms.depart;
    ms.arrived = true; ms.arrive = Math.min(ms.arrive, t); ms.leave = t; ms.back = t + out;
  }
}
const shipVs = (cls, faction) => (civ.on(3) && (civ.FACTIONS[faction].counters || {})[cls] || 1) * ((civ.SHIPS[cls].vs || {})[faction] || 1);
const tenders = list => Math.min(civ.CFG.tenderMax, list.filter(s => civ.SHIPS[s.cls].aura && s.hp > 0).length);
const auraOf = list => 1 + civ.CFG.tenderAura * tenders(list); // what Shield Tenders make of the whole group
// the chance to hold, from the same rolls as resolveInvasion(): both sides ±15%, once per wave. part = some waves held, not all
function raidOdds(total, strength, waves) {
  const n = 60, k = total / Math.max(1, strength);
  let w = 0;
  for (let i = 0; i < n; i++) w += civ.clamp((k * (0.85 + 0.3 * (i + 0.5) / n) - 0.85) / 0.3, 0, 1) / n;
  const win = w ** waves, pct = x => Math.round(x * 100);
  return { win: pct(win), part: waves > 1 ? pct(1 - win - (1 - w) ** waves) : 0 };
}
const wavesOf = inv => civ.on(3) && (civ.FACTIONS[inv.faction].profile || {}).split || 1;
const oddsOf = (inv, prep = inv.prep, sup = inv.sup || {}) => raidOdds(defensePower(inv, prep, sup).total, attackPower(inv), wavesOf(inv));
const SUP24 = { plating: { metal: 1, titanium: 0.4 }, ammo: { metal: 2, crystal: 0.3 } }; // stage 24: what supplies cost per point of strength
const supplyCost = (inv, id) => civ.scaleAmt(id === 'guards' ? { money: civ.CFG.guardsMoney } : civ.on(24) ? SUP24[id] : civ.SUPPLIES[id].cost, attackPower(inv));
// for the owner's raid card: what each choice does to the odds, and the most that a lost raid can cost right now
// stage 24: the share of a stockpile that raiders can reach. Every Resource Storage level puts a bit of it behind thick walls
const reach = p => civ.CFG.raidWalletShare * (civ.on(24) ? 1 - Math.min(civ.CFG.vaultMax, civ.CFG.vaultPer * p.colonies.reduce((a, id) => a + (civ.world.planets[id] && civ.world.planets[id].colony ? civ.kindLevels(civ.world.planets[id], 'storage') : 0), 0)) : 1);
const stealCap = inv => { const [a, b] = civ.on(24) ? civ.CFG.lossSteal : civ.CFG.raidStealCap; return a + inv.strength * b; };
// stage 24: what a lost raid breaks. sev and soft are already cut for a raid that was partly held, an owner who is away, and Fortified Domes
const lossHits = (inv, col, sev, soft = 1) => Math.max(1, Math.round(devOf(col) * (civ.CFG.lossLevels[0] * soft + civ.CFG.lossLevels[1] * sev) * (civ.prepIs(inv) === 'shelter' ? civ.CFG.shelterHits : 1))); // sheltered crews put out the fires at once
const highLevel = strength => strength >= civ.CFG.wipeStrength;
function lossFix(inv, strength, sev, soft) { // { hours, cost } of the repairs. Colonists in shelters can start at once: half of both
  const k = civ.prepIs(inv) === 'shelter' ? 0.5 : 1, fast = 1 - (civ.mods(civ.world.players[inv.owner]).fixFast || 0), n = Math.round(civ.CFG.fixCost * strength * (0.25 * soft + sev) * k);
  return { hours: civ.round((civ.CFG.fixHours[0] * soft + civ.CFG.fixHours[1] * sev) * k * fast), cost: { minerals: n, energy: n, money: Math.round(n * civ.CFG.fixMoney / civ.CFG.fixCost) } };
}
function raidPlan(inv) {
  const pl = civ.world.planets[inv.planet], col = pl.colony, o = civ.world.players[inv.owner], soft = civ.mods(o).fortify ? 0.5 : 1, sup = inv.sup || {}, take = {};
  if (civ.prepIs(inv) !== 'evacuate') for (const r of civ.FACTIONS[inv.faction].steals) {
    const n = Math.floor(Math.min(stealCap(inv), (col.buf[r] || 0) + (o.res[r] || 0) * reach(o)) * soft);
    if (n > 0) take[r] = n;
  }
  return {
    preps: Object.fromEntries(Object.keys(civ.PREPS).map(k => [k, oddsOf(inv, k).win])),
    sup: Object.fromEntries(Object.keys(civ.SUPPLIES).map(k => [k, { has: !!sup[k], cost: supplyCost(inv, k), win: oddsOf(inv, inv.prep, { ...sup, [k]: 1 }).win }])),
    ...(civ.on(19) ? { guards: { has: !!sup.guards, cost: supplyCost(inv, 'guards'), win: oddsOf(inv, inv.prep, { ...sup, guards: 1 }).win } } : {}),
    ships: defenders(inv).length,
    ...(civ.on(13) && rolesOpen(inv.owner) ? { packs: Object.fromEntries(Object.keys(civ.PACKS).map(k => [k, { n: civ.packsOf(o)[k], has: !!(inv.packs || {})[k], win: oddsOf({ ...inv, packs: { ...inv.packs, [k]: 1 } }).win }])) } : {}),
    risk: { take, pop: civ.prepIs(inv) === 'shelter' ? 0 : Math.max(0, Math.min(Math.floor(col.pop) - 1, Math.floor(col.pop * (civ.CFG.raidPopLoss[0] + civ.CFG.raidPopLoss[1]) * soft))), levels: civ.on(24) ? lossHits(inv, col, worstSev(inv) * soft, soft) : Math.round(civ.CFG.raidBuildingHits * soft), wipe: o.home !== inv.planet && (civ.on(24) ? civ.prepIs(inv) !== 'evacuate' && worstSev(inv) >= (highLevel(attackPower(inv)) ? civ.CFG.wipe24 : defenders(inv).length ? 2 : civ.CFG.wipeSeverity) : !defenders(inv).length),
      ...(civ.on(24) ? { fix: lossFix(inv, attackPower(inv), worstSev(inv) * soft, soft) } : {}) },
  };
}
// the worst that the dice can do: their best roll against your worst one
const worstSev = inv => { const A = attackPower(inv) * 1.15, d = defensePower(inv).total * 0.85; return civ.clamp((A - d) / Math.max(1, A), 0.05, 1); };
function invasionView(inv) {
  const pl = civ.world.planets[inv.planet], f = civ.FACTIONS[inv.faction];
  return { id: inv.id, planet: inv.planet, planetName: pl ? pl.name : '?', owner: pl && pl.colony ? pl.colony.ownerName : '?', ownerKey: inv.owner, faction: inv.faction, name: f.name, icon: f.icon, strength: attackPower(inv), alert: !!inv.alert, prep: inv.prep || null, hitAt: inv.hitAt, spawn: inv.spawn, status: inv.status, wipeRisk: !!(pl && civ.world.players[inv.owner] && civ.world.players[inv.owner].home !== inv.planet && (!civ.on(24) || pl.colony && raidPlan(inv).risk.wipe)), defense: defensePower(inv), ...(civ.on(8) ? { odds: oddsOf(inv), waves: wavesOf(inv) } : {}), ...(civ.on(11) ? { order: inv.order || null, ease: inv.ease } : {}), ...(inv.role || inv.drawn ? { role: inv.role, foe: roleFoe(inv), drawn: inv.drawn } : {}), helpers: [...new Set(defenders(inv).filter(d => d.key !== inv.owner).map(d => d.p.name))] };
}
// stage 19: the standing purchase. Hires guards for a raid nobody is there for, when it helps, if the Money is there, at most guardsPerDay a day
function autoGuards(inv, col, owner) {
  if (!col.guards || inv.alert || (inv.sup || {}).guards || oddsOf(inv).win >= civ.CFG.guardsBelow) return;
  const d = civ.dayKey(inv.hitAt), g = owner.guardDay && owner.guardDay.d === d ? owner.guardDay : (owner.guardDay = { d, n: 0 });
  const cost = supplyCost(inv, 'guards');
  if (g.n >= civ.CFG.guardsPerDay || !civ.canPay(owner.res, cost)) return;
  civ.pay(owner.res, cost); g.n++;
  (inv.sup = inv.sup || {}).guards = 1; inv.guardsAuto = cost.money;
}
function resolveInvasion(inv) {
  const planet = civ.world.planets[inv.planet];
  if (planet && planet.colony) civ.settle(planet, inv.hitAt); // before the raid is done: a preparation still holds until now
  if (!planet || !planet.colony) { inv.status = 'done'; return; }
  const f = civ.FACTIONS[inv.faction], owner = civ.world.players[inv.owner], m = civ.mods(owner);
  if (civ.on(13) && !inv.alert && inv.order && civ.ORDERS[inv.order].as === 'divert') for (const k of Object.keys(civ.PACKS)) // nobody home: the standing order opens the packs that are needed
    if (civ.packsOf(owner)[k] > 0 && !(inv.packs || {})[k] && (civ.PACKS[k].base || defenders(inv).length) && oddsOf(inv).win < civ.CFG.packBelow) civ.takePack(owner, inv, k);
  if (civ.on(19)) autoGuards(inv, planet.colony, owner);
  const ds = defenders(inv), dp = defensePower(inv), why = civ.on(11) ? raidWhy(inv, ds) : null;
  // one roll each, or one per wave: every wave has to be held
  const waves = wavesOf(inv), strength = attackPower(inv);
  let defRoll = 0, alienRoll = 0, lostSev = 0, won = true, held = 0;
  for (let i = 0; i < waves; i++) {
    const dr = Math.round(dp.total / waves * (0.85 + civ.rand() * 0.3)), ar = Math.round(strength / waves * (0.85 + civ.rand() * 0.3));
    defRoll += dr; alienRoll += ar;
    if (ar > dr) { won = false; lostSev += (ar - dr) / Math.max(1, ar) / waves; } else held++;
  }
  const part = civ.on(8) && !won && held > 0, plated = civ.on(8) && !!(inv.sup || {}).plating; // part: some waves got through, not all
  inv.status = 'done';
  inv.won = won;
  // Survival rules: ships take real damage and a ship at 0 health after a lost battle is destroyed.
  const severity = won ? 0 : civ.clamp(lostSev, 0.05, 1);
  const mercy = t => t - (owner.seen || 0) >= (civ.on(24) ? civ.CFG.mercy24 : civ.CFG.mercyHours) * civ.H; // owner away: softer raid, no wipe-out
  const away = mercy(inv.hitAt);
  const shipsOut = [], destroyed = [], calmer = 1 - civ.CFG.tenderGuard * tenders(ds.map(d => d.s));
  for (const { key, p, s } of ds) {
    const sst = civ.shipStats(s, civ.mods(p));
    const dmg = Math.round(sst.maxHp * civ.clamp(strength / Math.max(1, dp.total), 0.15, 1.6) * (won ? 0.3 : part ? 0.5 : 0.7) * (0.6 + civ.rand() * 0.6) * (plated ? civ.CFG.platingDamage : 1) * calmer);
    s.hp = Math.max(0, s.hp - dmg);
    if ((won || part) && s.hp < 1) s.hp = 1; // a won battle never costs a ship, and neither does a half won one
    const lostShip = !won && s.hp <= 0;
    shipsOut.push({ owner: p.name, name: s.name, cls: s.cls, dmg, hp: Math.floor(s.hp), maxHp: sst.maxHp, destroyed: lostShip });
    if (lostShip) { p.ships.splice(p.ships.indexOf(s), 1); destroyed.push({ key, s }); continue; }
    if (s.mission && s.mission.type === 'defend') { // fly home
      const from = civ.world.planets[s.mission.from];
      s.mission.leave = inv.hitAt;
      s.mission.back = inv.hitAt + (from ? civ.travelMs(civ.dist(from, planet), sst.spd) : 0);
    }
  }
  const helpers = [...new Set(ds.filter(d => d.key !== inv.owner).map(d => d.key))];
  const report = { ...(why ? why.tell : {}), id: inv.id, ts: inv.hitAt, planet: planet.name, planetId: planet.id, owner: planet.colony.ownerName, faction: inv.faction, strength, parts: dp.parts, alert: !!inv.alert, prep: inv.prep || null, ...(civ.on(8) ? { sup: Object.keys(inv.sup || {}), partial: part, held } : {}), ...(civ.on(13) ? { role: inv.role, foe: roleFoe(inv), packs: Object.keys(inv.packs || {}), drawn: inv.drawn } : {}), waves, hint: hintOf(f), base: dp.base, shipPower: dp.ships, defRoll, alienRoll, won, ships: shipsOut, helpers: helpers.map(k => civ.world.players[k].name) };
  if (civ.on(18) && !won) report.reason = raidReason(inv, dp, strength, waves, why);
  if (inv.guardsAuto) report.guardsAuto = inv.guardsAuto;
  if (won) {
    const scale = inv.strength / f.base;
    const loot = civ.scaleAmt(f.reward, scale);
    loot.money = Math.round(25 * scale);
    civ.gain(owner.res, loot);
    civ.st(owner).wins++;
    const [bb, bd, bc] = (civ.on(6) ? civ.CFG : civ.CFG.before).raidBubbles, bub = Math.min(bc, bb + Math.round(inv.strength / bd)), hb = (civ.on(6) ? civ.CFG : civ.CFG.before).helperBubbles;
    civ.award(inv.owner, bub);
    report.loot = loot; report.bubbles = bub;
    let trophy = !owner.trophies[inv.faction] || civ.rand() < 0.35;
    if (trophy) owner.trophies[inv.faction] = (owner.trophies[inv.faction] || 0) + 1;
    report.trophy = trophy;
    for (const k of helpers) {
      const hp = civ.world.players[k], hl = civ.scaleAmt(f.reward, scale * 0.5);
      civ.gain(hp.res, hl); civ.award(k, hb); civ.st(hp).helped++;
      const ht = civ.rand() < 0.25 || !hp.trophies[inv.faction];
      if (ht) hp.trophies[inv.faction] = (hp.trophies[inv.faction] || 0) + 1;
      civ.addReport(k, { ...report, loot: hl, bubbles: hb, trophy: ht, helped: true });
      civ.logTo(k, '🛡️', `You helped ${planet.colony.ownerName} hold ${planet.name} against the ${f.name}. Got ${civ.amtText(hl)} and 🫧 ${hb} Bubbles${ht ? ', and a trophy' : ''}.`, true);
    }
    if (why) { seasonWin(inv.owner, inv, why); for (const k of helpers) seasonWin(k, inv, null); if (why.tough) report.tough = true; }
    civ.addReport(inv.owner, report);
    civ.logTo(inv.owner, '🛡️', `${planet.name} held against the ${f.name}. (${defRoll} vs ${alienRoll}) Salvage: ${civ.amtText(loot)} and 🫧 ${bub} Bubbles${trophy ? ', plus a trophy' : ''}. Repair your ships before the next wave.`, true);
    civ.broadcast(`🛡️ ${planet.name} held against the ${f.name}.${helpers.length ? ` ${helpers.map(k => civ.world.players[k].name).join(', ')} fought alongside.` : ''}`, planet.colony.ownerName);
  } else {
    const col = planet.colony, lost = {}, isHome = owner.home === planet.id;
    const soft = (m.fortify ? 0.5 : 1) * (away ? 0.5 : 1) * (part ? civ.CFG.partialLoss : 1), sev = severity * (away ? 0.5 : 1) * (part ? civ.CFG.partialLoss : 1);
    report.severity = Math.round(severity * 100); report.mercy = away;
    // 1) supplies stolen
    const capAmt = stealCap(inv);
    if (civ.prepIs(inv) !== 'evacuate') for (const r of f.steals) {
      let want = Math.min(capAmt, (col.buf[r] || 0) + (owner.res[r] || 0) * reach(owner)) * (0.5 + 0.5 * severity) * soft;
      const fromBuf = Math.min(col.buf[r] || 0, want); col.buf[r] = civ.round((col.buf[r] || 0) - fromBuf, 3); want -= fromBuf;
      const fromWallet = Math.min(owner.res[r] || 0, want); owner.res[r] = civ.round((owner.res[r] || 0) - fromWallet, 3);
      if (fromBuf + fromWallet >= 1) lost[r] = Math.round(fromBuf + fromWallet);
    }
    report.lost = lost;
    // 2) would they wipe the colony out? only undefended, one-sided raids on an outpost whose owner was around recently
    const wipe = !part && !isHome && !away && !(civ.on(24) && civ.prepIs(inv) === 'evacuate') && (!ds.length && severity >= civ.CFG.wipeSeverity || civ.on(24) && highLevel(strength) && severity >= civ.CFG.wipe24);
    if (wipe) {
      report.wiped = true; report.killed = Math.round(col.pop);
      for (const s of [...owner.ships]) {
        if (s.at !== planet.id) continue;
        if (!s.mission) { owner.ships.splice(owner.ships.indexOf(s), 1); destroyed.push({ key: inv.owner, s }); continue; }
        s.at = owner.home; if (s.mission.from === planet.id) s.mission.from = owner.home;
      }
      if (civ.on(24)) { // friends' ships that were parked here fly home, and the businesses here close their doors
        for (const p of Object.values(civ.world.players)) if (p !== owner) for (const s of p.ships) { if (s.at === planet.id) s.at = p.home; if (s.mission && s.mission.from === planet.id) s.mission.from = p.home; }
        if (civ.on(17)) for (const b of civ.bizIn(planet.id)) if (!b.broke) { b.price = civ.clampP(civ.CFG.bizBroke); b.broke = { day: civ.exch().day, rescue: null }; }
      }
      if (owner.yard && owner.yard.at === planet.id) { civ.gain(owner.res, civ.scaleAmt(owner.yard.paid || civ.SHIPS[owner.yard.cls].cost, 0.5)); owner.yard = null; }
      planet.colony = null;
      owner.colonies = owner.colonies.filter(id => id !== planet.id);
    } else {
      // 3) colonists killed
      const killed = civ.prepIs(inv) === 'shelter' ? 0 : Math.min(Math.max(0, col.pop - 1), Math.floor(col.pop * (civ.CFG.raidPopLoss[0] + civ.CFG.raidPopLoss[1] * sev) * (m.fortify ? 0.5 : 1)));
      const fk = civ.on(27) ? civ.folkKill(planet, killed, inv.faction) : { n: killed }; // stage 27: kids are safe, raids only take grown-ups
      col.pop = civ.round(col.pop - fk.n, 3);
      report.killed = fk.n;
      if (civ.on(27)) Object.assign(report, { lostFolk: fk.lost, kidsSafe: fk.kidsSafe, kidsMoved: fk.moved });
      // 4) buildings knocked down a level (outposts can lose them entirely; the home always keeps level 1)
      const hits = civ.on(24) ? lossHits(inv, col, sev * (m.fortify ? 0.5 : 1), soft) : (civ.on(2) && away) || part ? 0 : Math.max(1, Math.round(civ.CFG.raidBuildingHits * sev * (m.fortify ? 0.5 : 1)));
      const damaged = [];
      for (let i = 0; i < hits; i++) {
        const pool = col.buildings.filter(b => !b.done && b.level >= (isHome ? 2 : 1));
        if (!pool.length) break;
        // defenses get hit first
        const d = pool.filter(b => civ.BUILD[b.kind].defense || civ.BUILD[b.kind].guard);
        const from = d.length && civ.rand() < 0.5 ? d : pool;
        const b = from[Math.floor(civ.rand() * from.length)] || pool[0];
        if (civ.on(26)) b.top = Math.max(b.top || 0, b.level);
        b.level -= 1;
        damaged.push({ name: civ.BUILD[b.kind].name, icon: civ.BUILD[b.kind].icon, level: b.level });
        if (b.level <= 0) col.buildings.splice(col.buildings.indexOf(b), 1);
      }
      report.damaged = damaged;
      if (civ.on(24)) {
        const fx = lossFix(inv, strength, sev * (m.fortify ? 0.5 : 1), soft), until = inv.hitAt + Math.round(fx.hours * civ.H / civ.CFG.speed), old = col.fix;
        col.fix = { until: Math.max(until, old ? old.until : 0), from: inv.hitAt, cost: Object.fromEntries(Object.entries(fx.cost).map(([k, v]) => [k, v + (old ? old.cost[k] || 0 : 0)])) };
        report.fix = { hours: fx.hours, cost: fx.cost };
      }
      if (civ.on(19) && civ.CFG.lossShieldHours && !part) { col.calmTo = inv.hitAt + civ.CFG.lossShieldHours * civ.H / civ.CFG.speed; report.calm = civ.CFG.lossShieldHours; } // time to recover: no new raid here for a while
      civ.syncPlots(planet);
      // 5) unarmed ships docked here can be caught on the pad
      for (const s of [...owner.ships]) {
        if (s.at !== planet.id || s.mission || civ.SHIPS[s.cls].combat) continue;
        if (civ.rand() < 0.5 * sev) { owner.ships.splice(owner.ships.indexOf(s), 1); destroyed.push({ key: inv.owner, s }); }
      }
    }
    report.shipsLost = destroyed.map(d => ({ owner: civ.world.players[d.key].name, name: d.s.name, cls: d.s.cls }));
    civ.addReport(inv.owner, report);
    for (const k of helpers) {
      const mine = destroyed.filter(d => d.key === k).map(d => d.s.name);
      civ.addReport(k, { ...report, helped: true });
      civ.logTo(k, '💥', `The ${f.name} broke through at ${planet.name}.${mine.length ? ` Lost: ${mine.join(', ')}.` : ' Your surviving ships are limping home.'}`, true);
    }
    const parts = [];
    if (Object.keys(lost).length) parts.push(`took ${civ.amtText(lost)}`);
    if (report.killed) parts.push(`killed ${report.killed} colonist${report.killed === 1 ? '' : 's'}`);
    if (report.damaged && report.damaged.length) parts.push(`wrecked ${report.damaged.length} building level${report.damaged.length === 1 ? '' : 's'}`);
    const ownLost = destroyed.filter(d => d.key === inv.owner);
    if (ownLost.length) parts.push(`destroyed ${ownLost.length} ship${ownLost.length === 1 ? '' : 's'}`);
    if (wipe) {
      civ.logTo(inv.owner, '☠️', `${planet.name} has fallen. The ${f.name} overran the undefended colony (${defRoll} vs ${alienRoll}). Nothing is left but the planet; you can settle it again with a Colony Pod.`, true);
      civ.broadcast(`☠️ ${planet.name} was wiped out by the ${f.name}.`, col.ownerName);
    } else {
      civ.logTo(inv.owner, f.icon, `${part ? `You held ${held} of ${waves} waves. The rest of the ${f.name} got through at` : `The ${f.name} broke through at`} ${planet.name} (${defRoll} vs ${alienRoll}) and ${parts.join(', ') || 'found little to take'}.${away ? ' You were away, so the damage was limited.' : ''}${report.reason ? ` ${report.reason.text}` : ''} Rebuild and harden your defenses: turrets, shields, Defenders.`, true);
      civ.broadcast(`${f.icon} The ${f.name} raided ${planet.name}. They will be back.`, col.ownerName);
    }
  }
  civ.notify(inv.owner, 'civ', { kind: 'battle', report });
  for (const k of helpers) civ.notify(k, 'civ', { kind: 'battle', report });
  if (civ.on(17)) civ.exRaid(planet.id, won);
  if (civ.on(8)) openNest(inv, planet);
}

// stage 18: the one main reason a raid was lost, in this order: the standing order, the aliens' profile, bad luck, simply outnumbered
function raidReason(inv, dp, strength, waves, why) {
  const f = civ.FACTIONS[inv.faction], t = why ? why.tell : {}, c = t.could || {}, chance = t.chance != null ? t.chance : raidOdds(dp.total, strength, waves).win, O = civ.ORDERS;
  if (!inv.prep && c.order && c.order !== inv.order && c.orderWin - chance >= civ.CFG.reasonGap) {
    const had = inv.order && O[inv.order] ? `${O[inv.order].icon} ${O[inv.order].name} isn’t made for the ${f.name}.` : 'There was no standing order.';
    return { kind: 'order', order: c.order, win: c.orderWin, text: `${had} ${O[c.order].icon} ${O[c.order].name} would have given ${c.orderWin}% to hold instead of ${chance}%.` };
  }
  const planet = civ.world.planets[inv.planet], pr = civ.on(3) && f.profile || {};
  if (planet && planet.colony && (pr.ignoreTurret || pr.ignoreGuard)) {
    const D = derived(planet).def, raw = D.core + D.turret + D.shield + D.tech, full = pr.ignoreTurret ? D.turret : D.shield + D.tech, share = pr.ignoreTurret || pr.ignoreGuard;
    const cut = Math.min(full * share, raw * (1 - civ.CFG.defenseFloor)), counted = Math.round(full - cut);
    if (raw > 0 && cut / (dp.total + cut) >= civ.CFG.reasonCut) {
      const gone = Math.round(100 * cut / full), what = pr.ignoreTurret ? `slipped past ${gone === 50 ? 'half' : gone + '%'} of your turrets` : `went past ${gone === 100 ? 'all' : gone + '%'} of your shields`;
      return { kind: 'profile', counted, full: Math.round(full), text: `The ${f.name} ${what}: ${counted} of ${Math.round(full)} counted.` };
    }
  }
  if (chance >= civ.CFG.reasonLuck) return { kind: 'luck', win: chance, text: `Bad luck: you had ${chance}% to hold.` };
  let m = 1; while (m < 5 && raidOdds(dp.total * m, strength, waves).win < 50) m += 0.05;
  const more = Math.max(1, Math.round(dp.total * (m - 1)));
  return { kind: 'outnumbered', more, text: `Simply outnumbered: ${strength} against your ${dp.total}. About ${more} more defense would have given you even odds.` };
}
// ---------- month 1 (stage 11): ranks, weekly goals, standing orders ----------
// What a raid report tells: the chance before anybody did anything, the chance when they came, and what would have helped. The same odds as everywhere else.
function raidWhy(inv, ds) {
  const p = civ.world.players[inv.owner], mine = ds.some(d => d.key === inv.owner && d.s.mission && d.s.mission.type === 'defend'), o = civ.ORDERS[inv.order];
  const self = !!(inv.prep || Object.keys(inv.sup || {}).length || mine || inv.packSelf), planned = !inv.prep && !!o && o.vs.includes(inv.faction); // a fitting order is a plan too
  const bare = { ...inv, prep: null, order: null, sup: {}, packs: {} }, best = Object.keys(civ.ORDERS).find(k => civ.ORDERS[k].as === 'divert' && civ.ORDERS[k].vs.includes(inv.faction));
  return { self, tough: inv.open != null && inv.open <= civ.CFG.toughOdds && (self || planned), tell: { open: inv.open, chance: oddsOf(inv).win, order: inv.prep ? null : inv.order || null, ease: inv.ease,
    could: { order: hasOrders(p) ? best : null, orderWin: oddsOf({ ...bare, order: best }).win, thereWin: oddsOf({ ...bare, alert: true }, 'divert', { ammo: 1 }).win } } };
}
const hasOrders = p => civ.on(11) && !!(p && p.ranks && p.ranks.rookie);
const weekMs = () => civ.CFG.weekDays * 24 * civ.H / civ.CFG.speed;
// p.season = { t: when this player's week 1 began, w: { week: what was done since it opened }, got: { 'm1:1:easy': when } }
function seasonOf(p) {
  if (!p.season) p.season = { t: Math.max(civ.since(11) || civ.now(), Math.min(civ.now(), p.home && civ.world.planets[p.home] && civ.world.planets[p.home].colony ? civ.world.planets[p.home].colony.founded || 0 : civ.now())), w: {}, got: {} };
  if (!p.ranks) p.ranks = {};
  if (!p.deeds) p.deeds = { prepared: 0, tough: 0 };
  return p.season;
}
const weekOpen = (s, i) => civ.on(civ.weekAt(i).stage) && civ.now() >= s.t + i * weekMs();
const weekBox = (s, i) => (s.w[i + 1] = s.w[i + 1] || { wins: 0, foes: [], tough: [] }); // what was done in a week
const goalId = (i, g) => `${civ.MONTH.id}:${i + 1}:${g.level}`;
const goalHave = (s, i, g) => { const c = s.w[i + 1] || {}, v = c[g.of]; return Math.min(g.need, Array.isArray(v) ? v.length : v || 0); };
function seasonWin(key, inv, why) { // a won raid: your own (why), or one you helped with (null)
  const p = civ.world.players[key], s = seasonOf(p), day = civ.dayKey(inv.hitAt), add = (a, x) => { if (!a.includes(x)) a.push(x); };
  civ.weeksOf(s).forEach((w, i) => {
    if (!weekOpen(s, i)) return;
    const c = weekBox(s, i);
    if (why) c.wins++;
    if (why && inv.role && w.stage >= 13) {
      c.rolewins = (c.rolewins || 0) + 1;
      if (roleFoe(inv)) { c.foewins = (c.foewins || 0) + 1; add(c.foeroles = c.foeroles || [], inv.role); }
    }
    add(c.foes, inv.faction);
    if (why && why.tough) add(c.tough, day); // one a day, so faking bad odds over and over is no use
  });
  if (why && why.self) p.deeds.prepared++;
  if (why && why.tough && p.deeds.toughDay !== day) { p.deeds.toughDay = day; p.deeds.tough++; }
  if (why && roleFoe(inv) && p.deeds.foeDay !== day) { p.deeds.foeDay = day; p.deeds.foe = (p.deeds.foe || 0) + 1; }
  rankUp(key);
}
function rankUp(key) {
  const p = civ.world.players[key];
  for (const r of civ.RANKS) if (civ.on(r.stage) && r.needs.length && !p.ranks[r.id] && r.needs.every(n => (p.deeds[n.of] || 0) >= n.need)) {
    p.ranks[r.id] = civ.now();
    if (r.item && !p.cosmetics.includes(r.item)) p.cosmetics.push(r.item);
    civ.logTo(key, r.icon, `You are now a ${r.name}!${r.gives ? ` New: ${r.gives}.` : ''}${r.item ? ` You also got the ${civ.COSMETICS[r.item].name}.` : ''}`, true);
    civ.broadcast(`${r.icon} ${p.name} earned the rank of ${r.name}!`);
  }
}
const rankOf = p => { const r = civ.on(11) && p && p.ranks && [...civ.RANKS].reverse().find(x => p.ranks[x.id]); return r ? r.id : undefined; };
const seasonReady = p => { const s = p.season; return s ? civ.weeksOf(s).reduce((n, w, i) => n + (weekOpen(s, i) ? w.goals.filter(g => goalHave(s, i, g) >= g.need && !s.got[goalId(i, g)]).length : 0), 0) : 0; };
function seasonView(key) {
  const p = civ.world.players[key], s = seasonOf(p);
  return { name: civ.MONTH.name, weeks: civ.weeksOf(s).map((w, i) => { const opens = s.t + i * weekMs(), open = weekOpen(s, i);
    return { n: i + 1, patrol: w.patrol, name: w.name, desc: w.desc, opens, open, soon: !open && civ.now() >= opens, goals: open ? w.goals.map(g => ({ id: goalId(i, g), level: g.level, icon: g.icon, name: g.name, text: g.text, need: g.need, have: goalHave(s, i, g), bubbles: g.bubbles, item: g.item, got: !!s.got[goalId(i, g)] })) : [] }; }),
  ranks: civ.RANKS.map((r, i) => ({ id: r.id, name: r.name, icon: r.icon, week: i + 1, open: civ.on(r.stage) && r.needs.length > 0, got: p.ranks[r.id] || null, gives: r.gives, item: r.item, needs: civ.on(r.stage) ? r.needs.map(n => ({ text: n.text, need: n.need, have: Math.min(n.need, p.deeds[n.of] || 0) })) : [] })),
  toughOdds: civ.CFG.toughOdds, tough: p.deeds.tough };
}
// For the owner: who is likely to raid this colony, and the chance to hold an average raid with each standing order while you are away
function ordersView(planet, role = civ.roleOf(planet.colony)) {
  const col = planet.colony, p = civ.world.players[col.owner], dev = devOf(col), list = raidersOf(planet, dev), sum = list.reduce((a, [, n]) => a + n, 0), ease = raidEase(col.owner), sq = raidSqOf(col.owner);
  return { open: hasOrders(p), now: civ.ORDERS[col.order] ? col.order : null, raiders: list.map(([k, n]) => {
    const inv = { id: 'forecast', planet: planet.id, faction: k, owner: col.owner, strength: Math.round(raidStrength(civ.FACTIONS[k], dev, sq) * ease), role };
    return { faction: k, share: Math.round(100 * n / sum), win: Object.fromEntries([['none', null], ...Object.keys(civ.ORDERS).filter(o => civ.ORDERS[o].as === 'divert').map(o => [o, o])].map(([o, v]) => [o, oddsOf({ ...inv, order: v }).win])) };
  }) };
}
// stage 18: the page gets who comes here and the odds under the order of now. Which order is for which aliens is in ORDERS (the counter chart)
function ordersPage(planet) {
  const V = ordersView(planet); if (!civ.on(18)) return V;
  const k = V.now && civ.ORDERS[V.now].as === 'divert' ? V.now : 'none';
  return { open: V.open, now: V.now, chart: true, raiders: V.raiders.map(x => ({ faction: x.faction, share: x.share, win: { [k]: x.win[k] } })) };
}
const ROLE_WEEK = civ.MONTH.weeks.findIndex(w => w.stage === 13);
const rolesOpen = key => { const p = civ.world.players[key]; return civ.on(13) && !!p && !!p.home && weekOpen(seasonOf(p), ROLE_WEEK); };
const roleWait = p => (p.ranks && p.ranks.commander ? civ.CFG.roleHoursCommander : civ.CFG.roleHours) * civ.H / civ.CFG.speed;
// when this colony may take another role, and what that costs. The first one is free and starts at once
const roleNext = (p, col) => (col.role ? { at: col.role.t + roleWait(p), cost: civ.ROLE_COST } : { at: 0, cost: {} });
// For the owner, on request only (four forecasts): who comes here, and the chance to hold an average raid as it is now and with every role, under the standing order of now
function roleLook(planet) {
  const col = planet.colony, p = civ.world.players[col.owner], ids = ['none', ...Object.keys(civ.ROLES)], order = col.order && civ.ORDERS[col.order] && civ.ORDERS[col.order].as === 'divert' ? col.order : 'none';
  const V = holding(planet, () => Object.fromEntries(ids.map(id => [id, ordersView(planet, id === 'none' ? null : id).raiders])));
  return { order, raiders: V.none.map((x, i) => ({ faction: x.faction, share: x.share, win: Object.fromEntries(ids.map(id => [id, V[id][i].win[order]])) })), avg: Object.fromEntries(ids.map(id => [id, Math.round(V[id].reduce((a, x) => a + x.share * x.win[order], 0) / V[id].reduce((a, x) => a + x.share, 0))])), next: roleNext(p, col) };
}
// doing a preparation, by hand or by standing order
function usePrep(planet, id) {
  civ.settle(planet); // what was made so far was made at the old rates
  const col = planet.colony;
  if (id === 'evacuate') { const got = {}; for (const [k, v] of Object.entries(col.buf)) { const n = Math.floor(v); if (n > 0) { got[k] = n; col.buf[k] = civ.round(v - n, 3); } } civ.gain(civ.world.players[col.owner].res, got); }
  if (id === 'shelter') for (const p of col.plots) if (p.crop && p.ready > civ.now()) p.ready += civ.CFG.prepShelterMin * 60000 / civ.CFG.speed;
}

// ---------- raider nests (stage 8) ----------
// A raid gives away where it came from. For a few hours everybody can send fighting ships there. They really fly, so they can't guard a colony
// meanwhile. One nest at a time in the whole galaxy: world.nest = { id, faction, planet, hp, dmg, by: { key: damage }, end, dead, wreck }.
const liveNest = (t = civ.now()) => (civ.on(8) && civ.world.nest && civ.world.nest.end > t ? civ.world.nest : null);
function openNest(inv, from) {
  const t = civ.now();
  if (!civ.CFG.nestHours || liveNest(t)) return;
  const free = Object.values(civ.world.planets).filter(p => !p.colony && !p.home && p.id !== from.id).sort((a, b) => (b.explored ? 1 : 0) - (a.explored ? 1 : 0) || civ.dist(a, from) - civ.dist(b, from))[0];
  if (!free) return;
  const f = civ.FACTIONS[inv.faction];
  civ.world.nextNest = (civ.world.nextNest || 0) + 1;
  civ.world.nest = { id: 'n' + civ.world.nextNest, faction: inv.faction, planet: free.id, hp: Math.max(20, Math.round(inv.strength * civ.CFG.nestHealth * Math.min(1, civ.CFG.nestCrew[0] + civ.CFG.nestCrew[1] * civ.activePlayers(t).length))), dmg: 0, by: {}, end: t + civ.CFG.nestHours * civ.H / civ.CFG.speed, dead: false, wreck: null };
  civ.broadcast(`${f.icon} The trail of the ${f.name} leads to their nest. Strike it together from the 🌟 Hub in the next ${civ.CFG.nestHours} hours.`);
  for (const k of civ.activePlayers(t)) civ.notify(k, 'civ', { kind: 'nest', open: f.name, hours: civ.CFG.nestHours });
}
function nestArrive(p, key, s, ms) { // one strike per flight
  const n = civ.world.nest;
  if (!civ.on(8) || !n || n.id !== ms.nest || n.dead || ms.arrive > n.end) { civ.logTo(key, '👾', `${s.name} found the nest empty and is flying home.`); return; }
  const f = civ.FACTIONS[n.faction], sst = civ.shipStats(s, civ.mods(p));
  const hit = Math.max(1, Math.round(sst.power * shipVs(s.cls, n.faction) * (0.85 + civ.rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp)));
  s.hp = Math.max(1, Math.round(s.hp - sst.maxHp * (0.15 + civ.rand() * 0.15))); s.hpT = ms.arrive; // it comes home hurt, never destroyed
  const did = Math.min(hit, n.hp - n.dmg);
  n.dmg += did; n.by[key] = (n.by[key] || 0) + did;
  civ.logTo(key, '💥', `${s.name} hit the nest of the ${f.name} for ${hit} damage.`);
  if (n.dmg >= n.hp) clearNest(n, ms.arrive);
  for (const k of civ.activePlayers()) civ.notify(k, 'civ', { kind: 'nest' });
}
function clearNest(n, t) {
  const f = civ.FACTIONS[n.faction], pool = civ.scaleAmt(f.reward, n.hp / civ.CFG.nestHealth / f.base * civ.CFG.nestLoot), names = [];
  n.dead = true; n.end = Math.max(civ.now(), t) + civ.CFG.wreckHours * civ.H / civ.CFG.speed;
  n.wreck = { metal: Math.round(n.hp * civ.CFG.wreckMetal), titanium: Math.max(1, Math.round(n.hp * civ.CFG.wreckTitanium)) };
  for (const [k, d] of Object.entries(n.by)) {
    const p = civ.world.players[k]; if (!p) continue;
    const loot = civ.scaleAmt(pool, d / n.hp), bub = (civ.on(6) ? civ.CFG : civ.CFG.before).helperBubbles;
    civ.gain(p.res, loot); civ.award(k, bub); names.push(p.name);
    for (const id of p.colonies) if (civ.world.planets[id] && civ.world.planets[id].colony) civ.world.planets[id].colony.lastInv = Math.max(civ.world.planets[id].colony.lastInv || 0, t); // peace starts over
    civ.logTo(k, '🏴', `The nest of the ${f.name} is gone! Your share: ${civ.amtText(loot)} and 🫧 ${bub} Bubbles. Your colonies get ${civ.CFG.invasionCooldownHours} hours of peace. Send a Cargo Ship for the wreck.`, true);
  }
  civ.broadcast(`🏴 The nest of the ${f.name} was destroyed by ${names.join(', ')}.`);
}
function salvageArrive(p, key, s, ms) {
  const n = civ.world.nest, room = civ.shipStats(s, civ.mods(p)).cargo, got = {};
  if (civ.on(8) && n && n.id === ms.nest && n.wreck && ms.arrive <= n.end) {
    let left = room;
    for (const r of ['titanium', 'metal']) { const x = Math.min(left, n.wreck[r] || 0); if (x > 0) { got[r] = x; n.wreck[r] -= x; left -= x; } }
  }
  if (!Object.keys(got).length) { civ.logTo(key, '📦', `${s.name} found nothing left at the wreck.`); return; }
  civ.gain(p.res, got); ms.loot = got;
  civ.logTo(key, '📦', `${s.name} salvaged ${civ.amtText(got)} from the wreck.`);
  for (const k of civ.activePlayers()) civ.notify(k, 'civ', { kind: 'nest' });
}
function nestView(key) {
  const n = liveNest(); if (!n) return null;
  const f = civ.FACTIONS[n.faction], pl = civ.world.planets[n.planet], me = civ.world.players[key], m = civ.mods(me);
  return { id: n.id, faction: n.faction, name: f.name, planet: n.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, hp: n.hp, dmg: n.dmg, mine: n.by[key] || 0, helpers: Object.keys(n.by).length, end: n.end, dead: n.dead, wreck: n.wreck, best: Object.keys(f.counters || {}).filter(k => civ.SHIPS[k]),
    ships: me.ships.filter(s => !s.mission && s.hp > 0 && (n.dead ? civ.SHIPS[s.cls].cargo >= 100 : civ.SHIPS[s.cls].combat)).map(s => { // who could go now: flight time, and about how hard it would hit
      const sst = civ.shipStats(s, m); return { id: s.id, eta: civ.travelMs(civ.dist(civ.world.planets[s.at], pl), sst.spd), hit: Math.round(sst.power * shipVs(s.cls, n.faction) * (0.5 + 0.5 * s.hp / sst.maxHp)), cargo: sst.cargo };
    }) };
}
// ---------- the Hive Ark (stage 14): a boss for the whole galaxy, over several days ----------
// It comes when the first player's week 4 opens, and stays until it is beaten: its damage never heals. It has arkShields shields, each led by one kind
// of alien, and it can lose only one a day. A shield's health follows the fleets of the players active right now, so it shrinks when players drop out.
// Strikes (fighting ships), supplies (Rations, or food) and repairs (Spare Parts, or metal) all count as points. Everything is in the card: no hidden rules.
// world.ark = { n, planet, factions, shield, shields, faction, hp, dmg, at, up, by: { key: points }, sh: { key: { s, u, r } }, dead, fell, players }.
// world.arkNext: the next Ark comes no sooner. world.monument = { planet, pts, tier, by }. world.signal: when the mystery signal came.
const ARK_WEEK = civ.MONTH.weeks.findIndex(w => w.stage === 14);
// The ships that hit a shield harder (arkCounter), by the aliens who lead it. Every fighting ship is the answer to someone.
const ARK_COUNTERS = { blob: ['interceptor', 'cruiser'], gremlin: ['defender', 'interceptor'], mushroom: ['cruiser', 'defender'], crystal: ['defender', 'interceptor'], robot: ['cruiser', 'interceptor'] };
const arkCounters = f => [...(ARK_COUNTERS[f] || []), ...(civ.on(24) ? Object.keys(civ.SHIPS).filter(k => (civ.SHIPS[k].vs || {})[f]) : [])].filter(k => civ.SHIPS[k]);
const combatShips = p => p.ships.filter(s => civ.SHIPS[s.cls].combat);
const fleetPower = p => { const m = civ.mods(p); return combatShips(p).reduce((a, s) => a + civ.shipStats(s, m).power, 0); };
const avgShip = p => { const c = combatShips(p); return c.length ? fleetPower(p) / c.length : civ.CFG.arkPackFloor; };
const arkActive = (t = civ.now()) => Object.keys(civ.world.players).filter(k => { const p = civ.world.players[k]; return p.home && t - (p.seen || 0) < civ.CFG.arkActiveDays * 24 * civ.H / civ.CFG.speed; });
const liveArk = () => (civ.on(14) && civ.world.ark && !civ.world.ark.dead ? civ.world.ark : null);
const arkPack = p => Math.max(1, Math.round(avgShip(p) * civ.CFG.arkPackShips));
const arkReady = (s, t = civ.now()) => (s.arkT || 0) + civ.CFG.arkStrikeHours * civ.H / civ.CFG.speed;
function arkOpensAt() { // the first player's week 4, but never before world.arkNext
  let t = Infinity;
  for (const p of Object.values(civ.world.players)) if (p.home) t = Math.min(t, seasonOf(p).t + ARK_WEEK * weekMs());
  return Math.max(t, civ.world.arkNext || 0);
}
function arkWhen() { // the next moment the Ark changes by itself (tick, and the simulation)
  if (!civ.on(14)) return Infinity;
  const a = civ.world.ark;
  return a && !a.dead ? a.up || Infinity : arkOpensAt();
}
function arkTick(t) {
  if (!civ.on(14)) return false;
  const a = civ.world.ark;
  if (a && !a.dead) { if (a.up && a.up <= t) { raiseShield(a, a.up); return true; } return false; }
  if (t < arkOpensAt()) return false;
  openArk(t); return true;
}
function openArk(t) {
  const n = (civ.world.ark ? civ.world.ark.n : 0) + 1, pick = civ.rng(civ.hashStr(`${civ.world.seed}:ark${n}`));
  const taken = [civ.world.nest && civ.world.nest.planet, civ.world.monument && civ.world.monument.planet, civ.world.ark && civ.world.ark.planet];
  const free = Object.values(civ.world.planets).filter(p => !p.colony && !p.home && !taken.includes(p.id));
  if (!free.length) { civ.world.arkNext = t + civ.H / civ.CFG.speed; return; }
  const pl = free[Math.floor(pick() * free.length)];
  const factions = Object.keys(civ.FACTIONS).map(k => [pick(), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]).slice(0, civ.CFG.arkShields);
  civ.world.ark = { n, open: t, planet: pl.id, factions, shield: -1, shields: factions.length, faction: null, hp: 0, dmg: 0, at: t, up: t, by: {}, sh: {}, dead: false, fell: null, players: 0 };
  civ.broadcast(`⚔️ The Hive Ark has entered the galaxy! Break its ${factions.length} shields together, one a day. Open the 🌟 Hub in Star Colonies.`);
  raiseShield(civ.world.ark, t);
}
function raiseShield(a, t) {
  const act = arkActive(t), pow = act.reduce((x, k) => x + fleetPower(civ.world.players[k]), 0);
  a.shield++; a.faction = a.factions[a.shield]; a.at = t; a.up = null; a.dmg = 0; a.sh = {}; a.players = act.length;
  a.hp = Math.max(civ.CFG.arkFloor, Math.round(pow * civ.CFG.arkHealth));
  if (a.shield > 0) civ.broadcast(`⚔️ The Hive Ark raised shield ${a.shield + 1} of ${a.shields}, led by the ${civ.FACTIONS[a.faction].name}.`);
  for (const k of Object.keys(civ.world.players)) arkAuto(k);
  for (const k of arkActive(t)) civ.notify(k, 'civ', { kind: 'ark' });
}
function arkHit(key, pts, kind, counter) { // kind: s = strike, u = supplies, r = repairs
  const a = civ.world.ark, p = civ.world.players[key], t = civ.now(), did = Math.max(0, Math.min(pts, a.hp - a.dmg)), add = (x, v) => { if (!x.includes(v)) x.push(v); };
  a.dmg += did; a.by[key] = (a.by[key] || 0) + did;
  const sh = a.sh[key] = a.sh[key] || { s: 0, u: 0, r: 0 }; sh[kind]++;
  const s = seasonOf(p), day = civ.dayKey(t);
  civ.weeksOf(s).forEach((w, i) => {
    if (w.stage < 14 || !weekOpen(s, i)) return;
    const c = weekBox(s, i);
    c.arkhits = (c.arkhits || 0) + 1;
    if (counter) add(c.arkshields = c.arkshields || [], `${a.n}:${a.shield}`);
    const d = c.ahd && c.ahd.day === day ? c.ahd : (c.ahd = { day, s: 0, u: 0, r: 0 }); d[kind] = 1;
    if (d.s && d.u && d.r) add(c.allhands = c.allhands || [], day);
  });
  if (counter && p.deeds.arkDay !== day) { p.deeds.arkDay = day; p.deeds.arkday = (p.deeds.arkday || 0) + 1; rankUp(key); }
  if (a.dmg >= a.hp) shieldDown(a, t);
  for (const k of arkActive(t)) civ.notify(k, 'civ', { kind: 'ark' });
  return did;
}
function shieldDown(a, t) {
  if (a.shield + 1 >= a.shields) { arkFall(a, t); return; }
  a.up = Math.max(t, a.at + civ.CFG.arkShieldHours * civ.H / civ.CFG.speed);
  civ.broadcast(`⚔️ Shield ${a.shield + 1} of the Hive Ark is down! The next one goes up in ${fmtHours(a.up - t)}.`);
  if (a.up <= t) raiseShield(a, t);
}
const fmtHours = ms => { const h = Math.round(ms * civ.CFG.speed / civ.H); return h < 1 ? 'under an hour' : `${h} hour${h === 1 ? '' : 's'}`; };
function arkFall(a, t) {
  a.dead = true; a.fell = t; a.up = null; civ.world.arkNext = t + civ.CFG.arkNextDays * 24 * civ.H / civ.CFG.speed;
  const helpers = Object.keys(a.by).filter(k => a.by[k] > 0 && civ.world.players[k]), total = helpers.reduce((x, k) => x + a.by[k], 0);
  const share = total / Math.max(1, arkActive(t).length), avg = total / Math.max(1, helpers.length), [lo, hi, mid] = civ.CFG.arkBubbles;
  for (const k of helpers) {
    const p = civ.world.players[k], bub = Math.max(lo, Math.min(hi, Math.round(mid * a.by[k] / avg))), hero = a.by[k] >= civ.CFG.arkHeroShare * share;
    civ.award(k, bub);
    if (!p.cosmetics.includes('flag:ark')) p.cosmetics.push('flag:ark');
    if (hero) { seasonOf(p); p.deeds.ark = (p.deeds.ark || 0) + 1; }
    civ.logTo(k, '⚔️', `The Hive Ark is down! You did ${fmtN(a.by[k])} of its ${fmtN(total)} points: 🫧 ${bub} Bubbles and the Ark Buster Flag.${hero ? ' It counts for the Hero rank.' : ` The Hero rank needs ${fmtN(Math.ceil(civ.CFG.arkHeroShare * share))} points in one Ark.`}`, true);
    rankUp(k);
  }
  if (!civ.world.monument) civ.world.monument = { planet: a.planet, pts: 0, tier: 0, by: {} };
  civ.broadcast(`⚔️ The Hive Ark is down, thanks to ${helpers.map(k => civ.world.players[k].name).join(', ') || 'nobody'}! A monument can be built where it fell.`);
  if (!civ.world.signal) { civ.world.signal = t; civ.broadcast('📡 Something in the wreck of the Ark is still sending. A signal, from past the edge of the galaxy...'); }
}
const fmtN = n => Math.round(n).toLocaleString('en-US');
function arkSend(key, kind, byRes) { // a supply (Rations) or a repair (Spare Parts) for the Ark, from your store or paid in resources
  const a = liveArk(), p = civ.world.players[key], letter = kind === 'rations' ? 'u' : 'r';
  if (!a || a.up) return 'The Ark has no shield up right now.';
  if ((a.sh[key] || {})[letter] >= civ.CFG.arkPackMax) return `You already sent ${civ.CFG.arkPackMax} ${kind === 'rations' ? 'supplies' : 'repairs'} for this shield.`;
  if (byRes) { const cost = kind === 'rations' ? { food: civ.CFG.arkFood } : { metal: civ.CFG.arkMetal }; if (!civ.canPay(p.res, cost)) return `That needs ${civ.amtText(cost)}.`; civ.pay(p.res, cost); }
  else { if (civ.packsOf(p)[kind] < 1) return `You have no ${civ.PACKS[kind].name}.`; civ.usePack(p, kind); }
  const ap = p.arkp = p.arkp || {}, pts = arkPack(p);
  if (kind === 'rations') ap.fed = (ap.fed || 0) + 1; else ap.fix = (ap.fix || 0) + 1;
  arkHit(key, pts, letter, false);
  civ.logTo(key, civ.PACKS[kind].icon, `You sent ${byRes ? 'a load' : civ.PACKS[kind].name} to the Hive Ark: ${fmtN(pts)} points.`);
  return null;
}
function arkAuto(key) { // spare packs go to the Ark by themselves, if you asked for that
  const p = civ.world.players[key];
  if (!p || !(p.arkp || {}).auto || !p.packs) return;
  for (const k of ['rations', 'parts']) while (liveArk() && !civ.world.ark.up && p.packs[k] > civ.CFG.arkAutoKeep && !arkSend(key, k, false)) { /* sends one each time */ }
}
function arkStrike(key, ids) {
  const a = liveArk(), p = civ.world.players[key], m = civ.mods(p), t0 = civ.now(), ships = [];
  if (!a || a.up) return [null, 'The Ark has no shield up right now.'];
  for (const id of new Set(ids)) {
    const s = p.ships.find(x => x.id === id);
    if (!s) return [null, 'That ship isn’t in your fleet.'];
    if (!civ.SHIPS[s.cls].combat) return [null, `${s.name} isn’t a fighting ship.`];
    if (s.mission) return [null, `${s.name} is busy.`];
    if (s.hp <= 0) return [null, `${s.name} needs repairs first.`];
    if (arkReady(s) > t0) return [null, `${s.name} can strike again in ${fmtHours(arkReady(s) - t0)}.`];
    ships.push(s);
  }
  if (!ships.length) return [null, 'Pick at least one fighting ship.'];
  const ap = p.arkp = p.arkp || {}, fed = (ap.fed || 0) > 0, fix = (ap.fix || 0) > 0, best = arkCounters(a.faction);
  let dealt = 0, counter = false; const aura = auraOf(ships), calm = 1 - civ.CFG.tenderGuard * tenders(ships);
  for (const s of ships) {
    const sst = civ.shipStats(s, m), c = best.includes(s.cls); if (c) counter = true;
    dealt += Math.max(1, Math.round(sst.power * (c ? civ.CFG.arkCounter : 1) * (fed ? 1 + civ.CFG.packPower : 1) * aura * (1 + (m.elitePow || 0)) * (0.85 + civ.rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp)));
    if (!fix) s.hp = Math.max(1, Math.round(s.hp - sst.maxHp * calm * (civ.CFG.arkHurt[0] + civ.rand() * civ.CFG.arkHurt[1])));
    s.hpT = t0; s.arkT = t0;
    s.mission = { type: 'ark', from: s.at, to: s.at, depart: t0, arrive: t0, arrived: true, leave: t0, back: t0 + Math.round(civ.CFG.arkAwayMin * 60000 / civ.CFG.speed) };
  }
  if (fed) ap.fed--; if (fix) ap.fix--;
  const did = arkHit(key, dealt, 's', counter);
  civ.logTo(key, '⚔️', `Your ships hit the Hive Ark for ${fmtN(did)} points${counter ? ' (the right ships for these aliens)' : ''}. They’ll be back in ${civ.CFG.arkAwayMin} minutes.`);
  return [{ dealt: did, counter, back: t0 + Math.round(civ.CFG.arkAwayMin * 60000 / civ.CFG.speed) }, null];
}
function arkView(key) {
  const a = civ.on(14) && civ.world.ark; if (!a) return null;
  const p = civ.world.players[key], pl = civ.world.planets[a.planet], F = civ.FACTIONS[a.faction] || {}, ap = p.arkp || {}, t = civ.now();
  return { n: a.n, planet: a.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, shield: a.shield + 1, shields: a.shields,
    faction: a.faction, name: F.name, hp: a.hp, dmg: a.dmg, up: a.up, dead: a.dead, fell: a.fell, next: a.dead ? arkOpensAt() : null, players: a.players,
    mine: a.by[key] || 0, helpers: Object.keys(a.by).filter(k => a.by[k] > 0).length, best: arkCounters(a.faction), sent: a.sh[key] || { s: 0, u: 0, r: 0 },
    fed: ap.fed || 0, fix: ap.fix || 0, auto: !!ap.auto, pack: arkPack(p), packs: civ.packsOf(p),
    ready: combatShips(p).filter(s => !s.mission && s.hp > 0 && arkReady(s) <= t).length };
}
function monumentView(key) {
  const M = civ.on(14) && civ.world.monument; if (!M) return null;
  const pl = civ.world.planets[M.planet], goal = Math.round(civ.CFG.monFirst * civ.CFG.monStep ** M.tier), name = k => (civ.world.players[k] || {}).name;
  return { planet: M.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, tier: M.tier, pts: M.pts, goal, mine: M.by[key] || 0,
    chunk: civ.CFG.monChunk, statue: civ.CFG.monStatue, heroes: Object.keys(civ.world.players).filter(k => (civ.world.players[k].ranks || {}).hero).map(name),
    top: Object.entries(M.by).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => ({ name: name(k), pts: v })) };
}
function monumentGive(key) {
  const M = civ.world.monument, p = civ.world.players[key];
  if (!civ.on(14) || !M) return 'There’s no monument yet. It is built where the first Hive Ark falls.';
  if (!civ.canPay(p.res, civ.CFG.monChunk)) return `A gift is ${civ.amtText(civ.CFG.monChunk)}.`;
  civ.pay(p.res, civ.CFG.monChunk);
  const pts = Object.values(civ.CFG.monChunk).reduce((x, v) => x + v, 0);
  M.pts += pts; M.by[key] = (M.by[key] || 0) + pts;
  let up = 0;
  while (M.pts >= Math.round(civ.CFG.monFirst * civ.CFG.monStep ** M.tier)) { M.pts -= Math.round(civ.CFG.monFirst * civ.CFG.monStep ** M.tier); M.tier++; up++; }
  if (M.by[key] >= civ.CFG.monStatue && !p.cosmetics.includes('flag:monument')) { p.cosmetics.push('flag:monument'); civ.logTo(key, '🏛️', 'You got the Monument Flag for your colonies.', true); }
  if (up) civ.broadcast(`🏛️ The monument where the Hive Ark fell grew to tier ${M.tier}, thanks to ${p.name}.`, p.name);
  return null;
}

Object.assign(civ, {
  weekMs, fmtN, weekOpen, raidersOf, raidStrength, wavesOf, shipVs, auraOf, supplyCost, tenders, weekBox, rankOf, rolesOpen, roleNext, seasonReady,
  orderBonus, hintOf, hasOrders, goalId, goalHave, liveArk, arkCounters, combatShips, arkReady, liveNest, fleetPower,
});
