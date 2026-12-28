// Star Colonies: elite raids.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  eliteView, resolveDue, eliteAsk, eliteLook,
});

// ---------- elite raids (stage 12) ----------
// p.elite = { n: chances made so far, t: when the clock for the next one started, list: [{ id, faction, twist }], run: the one going on }
// Kept apart from world.invasions on purpose: normal raids, nests, standing orders, trophies and tough wins never see them.
const ELITE_WEEK = civ.MONTH.weeks.findIndex(w => w.stage === 12);
const biggest = p => Math.max(1, ...p.colonies.map(id => civ.world.planets[id]).filter(pl => pl && pl.colony).map(pl => civ.devOf(pl.colony)));
function eliteOf(key) { // null until week 2 is open. Chances build up while you are away; with a full store the clock waits
  const p = civ.world.players[key];
  if (!civ.on(12) || !p || !p.home) return null;
  const s = civ.seasonOf(p), open = s.t + ELITE_WEEK * civ.weekMs(), step = civ.CFG.eliteHours * civ.H / civ.CFG.speed, t = civ.now();
  if (!civ.weekOpen(s, ELITE_WEEK)) return null;
  const E = p.elite = p.elite || { n: 0, t: Math.min(t, Math.max(open, civ.since(12) || open)), list: [], run: null };
  const add = () => { // every twist comes once in four, in an order of its own, so the goals never depend on luck
    const n = E.n++, r = civ.rng(civ.hashStr(`${civ.world.seed}:${key}:${Math.floor(n / 4)}`)), bag = Object.keys(civ.TWISTS).map(k => [r(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const q = civ.rng(civ.hashStr(`${civ.world.seed}:${key}:e${n}`)), dev = biggest(p), who = civ.raidersOf(civ.world.planets[p.home], dev); q();
    let x = q() * who.reduce((a, [, w]) => a + w, 0), f = who[0][0]; for (const [k, w] of who) { f = k; if ((x -= w) < 0) break; }
    E.list.push({ id: 'e' + E.n, faction: f, twist: bag[n % bag.length] });
  };
  while (E.n < civ.CFG.eliteStart) add();
  while (E.list.length < civ.CFG.eliteMax && t - E.t >= step) { add(); E.t += step; }
  if (E.list.length >= civ.CFG.eliteMax) E.t = t;
  return E;
}
// What an elite raid comes down to with these ships, supplies and level: the same sums for the preview, the start and the report.
function eliteLook(key, offer, planet, ships, sup = {}, level = 1) {
  const p = civ.world.players[key], m = civ.mods(p), T = civ.TWISTS[offer.twist];
  const inv = { id: 'elite', planet: planet.id, faction: offer.faction, owner: key, alert: true, strength: Math.round(civ.raidStrength({ base: civ.CFG.eliteBase }, biggest(p)) * civ.raidEase(key) * (level === 2 ? civ.CFG.eliteTwo : 1)) };
  const strength = civ.attackPower(inv), plans = {}, power = {}, waves = T.split ? 2 : civ.wavesOf(inv);
  for (const k of Object.keys(civ.ELITE_PLANS)) {
    const ease = x => (x < 1 && k === 'dig' ? x + (1 - x) * civ.CFG.eliteDig : x), all = k === 'dig' ? civ.CFG.eliteDigAll : 0;
    const base = civ.defensePower({ ...inv, jam: ease(T.turret == null ? 1 : T.turret), plan: all + (k === 'guns' ? civ.CFG.elitePlan : 0) }, null, sup).base;
    let fl = 0;
    for (const s of ships) {
      const st = civ.shipStats(s, m), v = st.power * civ.shipVs(s.cls, offer.faction) * (0.5 + 0.5 * s.hp / st.maxHp) * ease(T.ships == null ? 1 : T.ships) * ease(T.fast ? T.fast[s.cls] || T.fast.rest : 1);
      fl += v; if (k === 'guns') power[s.id] = Math.round(v);
    }
    fl = Math.round(fl * civ.auraOf(ships) * (1 + all + (k === 'patrol' ? civ.CFG.elitePlan : 0) + (sup.plating ? civ.CFG.platingPower : 0) + (m.elitePow || 0)));
    const fights = T.split ? [[base, strength * T.split], [fl, strength * T.split]] : Array.from({ length: waves }, () => [(base + fl) / waves, strength / waves]);
    const win = T.split ? Math.round(civ.raidOdds(...fights[0], 1).win * civ.raidOdds(...fights[1], 1).win / 100) : civ.raidOdds(base + fl, strength, waves).win;
    plans[k] = { base, ships: fl, win, fights };
  }
  const out = { strength, waves, plans, power, cost: Object.fromEntries(Object.keys(civ.SUPPLIES).map(k => [k, civ.supplyCost(inv, k)])) };
  if (civ.on(18)) out.rating = scoutOf(Math.max(...Object.values(plans).map(x => x.win)));
  return out;
}
const scoutOf = best => (best < civ.CFG.eliteTough ? 'tough' : best >= civ.CFG.eliteEasy ? 'easy' : 'even'); // stage 18: one word instead of each plan's odds
const eliteTwo = p => !!(p.ranks && p.ranks.captain);
const underRaid = p => p.colonies.some(id => civ.activeInvasion(id));
function eliteAsk(key, body) { // reads and checks what the player put together: { error } or { offer, planet, ships, sup, level, look }
  const p = civ.world.players[key], E = eliteOf(key);
  if (!E) return { error: 'Elite raids start in week 2.' };
  const offer = E.list.find(x => x.id === String(body.offer || '')); if (!offer) return { error: 'That elite raid is gone.' };
  const [planet, bad] = civ.ownColony(key, body.planet); if (bad) return bad;
  const level = Number(body.level || 1); if (level !== 1 && level !== 2) return { error: 'Unknown level.' };
  if (level === 2 && !eliteTwo(p)) return { error: 'Level II opens with the rank of Captain.' };
  const ids = [...new Set(Array.isArray(body.ships) ? body.ships.slice(0, 40).map(String) : [])]; if (ids.length > civ.CFG.eliteShips) return { error: `You can send ${civ.CFG.eliteShips} ships at most.` };
  const ships = [];
  for (const id of ids) {
    const [s, no] = civ.ownShip(p, id); if (no) return no;
    if (!civ.SHIPS[s.cls].combat) return { error: `${s.name} isn’t a fighting ship.` };
    if (s.mission || !p.colonies.includes(s.at)) return { error: `${s.name} isn’t docked at one of your colonies.` };
    if (s.hp <= 0) return { error: `${s.name} needs repairs first.` };
    ships.push(s);
  }
  const sup = {}; for (const k of Array.isArray(body.sup) ? body.sup.slice(0, 4).map(String) : []) { if (!civ.get(civ.SUPPLIES, k)) return { error: 'Unknown supplies.' }; sup[k] = 1; }
  if (sup.plating && !ships.length) return { error: 'There are no ships to plate.' };
  return { offer, planet, ships, sup, level, look: civ.holding(planet, () => eliteLook(key, offer, planet, ships, sup, level)) };
}
function eliteView(key) {
  const E = eliteOf(key), p = civ.world.players[key]; if (!E) return undefined;
  const r = E.run;
  return { list: E.list, next: E.list.length < civ.CFG.eliteMax ? E.t + civ.CFG.eliteHours * civ.H / civ.CFG.speed : null, two: eliteTwo(p), raid: underRaid(p),
    run: r ? { id: r.id, faction: r.faction, twist: r.twist, planet: r.planet, plan: r.plan, level: r.level, ...(civ.on(18) ? { rating: r.rating } : { win: r.win }), strength: r.strength, hitAt: r.hitAt, ships: r.ships.length } : null };
}
function resolveElite(key) {
  const p = civ.world.players[key], r = p.elite.run, f = civ.FACTIONS[r.faction], m = civ.mods(p), pl = civ.world.planets[r.planet], T = civ.TWISTS[r.twist];
  p.elite.run = null;
  let defRoll = 0, alienRoll = 0, held = 0;
  for (const [d, a] of r.fights) { const x = Math.round(d * (0.85 + civ.rand() * 0.3)), y = Math.round(a * (0.85 + civ.rand() * 0.3)); defRoll += x; alienRoll += y; if (x >= y) held++; }
  const won = held === r.fights.length, ships = [], calm = 1 - civ.CFG.tenderGuard * civ.tenders(r.ships.map(id => p.ships.find(x => x.id === id)).filter(Boolean));
  for (const id of r.ships) {
    const s = p.ships.find(x => x.id === id); if (!s) continue;
    const max = civ.shipStats(s, m).maxHp, dmg = Math.min(Math.max(0, Math.floor(s.hp) - 1), Math.round(max * civ.CFG.eliteHurt * (won ? 0.4 : 1) * (0.6 + civ.rand() * 0.4) * (r.sup.plating ? civ.CFG.platingDamage : 1) * calm));
    s.hp -= dmg; s.hpT = r.hitAt; if (s.mission && s.mission.type === 'elite') s.mission = null;
    ships.push({ owner: p.name, name: s.name, cls: s.cls, dmg, hp: Math.floor(s.hp), maxHp: max, destroyed: false });
  }
  const report = { elite: true, id: r.id, ts: r.hitAt, planet: pl ? pl.name : '?', planetId: r.planet, owner: p.name, faction: r.faction, twist: r.twist, plan: r.plan, level: r.level, strength: r.strength, base: r.base, shipPower: r.shipPower,
    defRoll, alienRoll, won, held, waves: r.fights.length, chance: r.win, plans: r.could, sup: Object.keys(r.sup), ships, helpers: [], ...(r.rating ? { rating: r.rating } : {}) };
  if (won) {
    const more = 1 + (m.eliteLoot || 0), loot = civ.scaleAmt(f.reward, civ.CFG.eliteLoot * more * r.strength / f.base), bub = Math.round(civ.CFG.eliteBubbles * more * r.level); civ.gain(p.res, loot); civ.award(key, bub);
    report.loot = loot; report.bubbles = bub;
    const s = civ.seasonOf(p), put = (c, k) => { c[k] = c[k] || []; if (!c[k].includes(r.twist)) c[k].push(r.twist); };
    civ.weeksOf(s).forEach((w, i) => { if (w.stage < 12 || !civ.weekOpen(s, i)) return; const c = civ.weekBox(s, i); c.wins++; put(c, 'twists'); if (r.level === 2) put(c, 'twists2'); }); // week 1 and tough wins are for raids that come by themselves
    p.deeds.elite = (p.deeds.elite || 0) + 1;
    if (civ.on(13) && r.level === 2) p.deeds.elite2 = (p.deeds.elite2 || 0) + 1;
    civ.logTo(key, '🛡️', `Elite raid won! ${pl ? pl.name : 'Your colony'} held against the ${f.name} (${T.name}). Got ${civ.amtText(loot)} and 🫧 ${report.bubbles} Bubbles.`, true);
    if (r.level === 2) civ.broadcast(`🛡️ ${p.name} went looking for trouble and beat a level II elite raid of the ${f.name}.`, p.name);
  } else if (civ.on(18)) {
    if (civ.CFG.eliteLossHours) { p.elite.t += civ.CFG.eliteLossHours * civ.H / civ.CFG.speed; report.delay = civ.CFG.eliteLossHours; }
    report.reason = eliteReason(r);
    civ.logTo(key, f.icon, `The elite raid of the ${f.name} got through (${T.name}). ${report.reason.text}${report.delay ? ` Your next chance comes ${report.delay} hours later.` : ''}`, true);
  } else civ.logTo(key, f.icon, `The elite raid of the ${f.name} got through (${T.name}). Nothing was stolen and nobody died. The battle report says what would have worked better.`, true);
  civ.addReport(key, report);
  if (won) civ.rankUp(key);
  civ.notify(key, 'civ', { kind: 'battle', report });
}
// stage 18: the one main reason an elite raid was lost
function eliteReason(r) {
  const top = Object.keys(r.could).sort((a, b) => r.could[b] - r.could[a])[0], P = civ.ELITE_PLANS[top];
  if (top !== r.plan && r.could[top] - r.win >= civ.CFG.reasonGap) return { kind: 'plan', plan: top, win: r.could[top], text: `The wrong plan for this twist: ${P.icon} ${P.name} would have given ${r.could[top]}% to hold instead of ${r.win}%.` };
  if (r.win >= civ.CFG.reasonLuck) return { kind: 'luck', text: `Bad luck: you had ${r.win}% to hold.` };
  return { kind: 'outnumbered', text: `Too strong for this setup: ${r.win}% to hold with the best plan. Stronger ships, another colony or supplies would have helped.` };
}
function resolveDue(t = civ.now()) {
  let changed = false;
  if (civ.on(12)) for (const [k, p] of Object.entries(civ.world.players)) if (p.elite && p.elite.run && p.elite.run.hitAt <= t) { resolveElite(k); changed = true; }
  for (const inv of civ.world.invasions) if (inv.status === 'coming' && inv.hitAt <= t) { civ.resolveInvasion(inv); changed = true; }
  const before = civ.world.invasions.length;
  civ.world.invasions = civ.world.invasions.filter(i => i.status === 'coming' || t - i.hitAt < 24 * civ.H);
  return changed || before !== civ.world.invasions.length;
}

Object.assign(civ, {
  underRaid,
});
