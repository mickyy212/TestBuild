// Star Colonies: every request from the page, the clock, start-up.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  ownColony, ownShip,
});

// ---------- the API ----------
function ownColony(key, id) {
  const p = civ.get(civ.world.planets, id);
  if (!p || !p.colony) return [null, civ.err('That colony doesn’t exist.', 404)];
  if (p.colony.owner !== key) return [null, civ.err('That isn’t your colony.', 403)];
  civ.settle(p);
  return [p, null];
}
function ownShip(me, id) {
  const s = me.ships.find(x => x.id === String(id || ''));
  if (!s) return [null, civ.err('That ship isn’t in your fleet.', 404)];
  return [s, null];
}
const ok = (key, planet, extra = {}) => ({ me: civ.playerView(key), colony: planet ? civ.colonyView(planet, key) : undefined, ...extra });
// The rule book as the page gets it: whatever belongs to a later stage is left out, so nothing on screen talks about it.
const paintLive = k => { const c = civ.COSMETICS['paint:' + k]; return !c || !c.stage || civ.on(c.stage); };
function staticView() {
  const S = { ...civ.STATIC, CFG: { ...civ.STATIC.CFG, light: { ...civ.STATIC.CFG.light, stage: civ.CFG.lightStage, off: [...civ.CFG.stagesOff, ...Object.keys(civ.CFG.lateStages).map(Number).filter(n => civ.CFG.lightStage >= n && !civ.on(n))], order: civ.orderBonus()[0], orderOther: civ.orderBonus()[1] } } };
  if (!civ.on(32)) S.RES = Object.fromEntries(Object.entries(civ.RES).filter(([, v]) => !v.mat)); // stage 32's materials
  const each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  if (!civ.on(2)) S.PREPS = {};
  if (civ.on(8)) {
    S.SUPPLIES = civ.SUPPLIES;
    if (civ.on(19)) S.GUARDS = { ...civ.GUARDS, bonus: civ.CFG.guardsBonus, money: civ.CFG.guardsMoney, below: civ.CFG.guardsBelow, perDay: civ.CFG.guardsPerDay, calm: civ.CFG.lossShieldHours };
    S.BUILD = { ...civ.BUILD, storage: { ...civ.BUILD.storage, desc: civ.BUILD.storage.desc + ` Each level also makes room for ${civ.CFG.foodCapPerStorage} more Food from your harvests.` } };
  }
  if (civ.on(9)) {
    S.SIGNALS = each(civ.SIGNALS, g => ({ ...g, options: [...g.options, civ.SAFE].map(({ loot, ...o }) => o) })); S.SKILLS = civ.SKILLS;
    S.EXP = { ships: civ.CFG.expShips, crew: civ.CFG.expCrew, waitHours: civ.CFG.expWaitHours, even: civ.CFG.expEven, min: civ.CFG.expMin, max: civ.CFG.expMax, bubbles: civ.CFG.expBubbles, lostMin: civ.CFG.expLostMin };
  }
  if (civ.on(10)) {
    S.SETS = each(civ.SETS, ({ perk, ...g }) => g); S.FINDS = { chance: civ.CFG.findChance, bubbles: civ.CFG.findBubbles };
    S.ORDER = { helps: civ.CFG.orderHelps, bubbles: civ.CFG.orderBubbles, perDay: civ.CFG.ordersPerDay, worth: civ.CFG.orderWorth, money: civ.CFG.orderMoney };
    S.CROPS = each(civ.CROPS, c => ({ ...c })); for (const k of Object.keys(civ.CROPS)) if (civ.CROP_OLD[k]) S.CROPS[k].old = true; else S.CROPS[k].job = civ.CROP_JOB[k];
    S.CFG.light = { ...S.CFG.light, mealReserve: 0, hungerGrace: civ.hungerGrace() }; // from stage 10 they eat the last Food too, and starve after this many hours without
  } else {
    S.COSMETICS = Object.fromEntries(Object.entries(civ.COSMETICS).filter(([k]) => !civ.MUSEUM_GIFTS.includes(k)));
    const { museum: _, ...skies } = civ.THEMES; S.THEMES = skies;
  }
  S.FACTIONS = each(civ.FACTIONS, f => { const { profile, counters, buildDef, immuneOn, counterHint, ...old } = f; return civ.on(3) ? { ...f, counterHint: civ.hintOf(f) } : old; });
  if (civ.on(37)) S.FARM_UP = { ...civ.FARM_UP, replant: { ...civ.FARM_UP.replant, desc: 'Harvested plots plant themselves again with the crop you pick, and ripe crops are brought in just before they wilt.' } };
  if (!civ.on(4)) {
    S.CROPS = each(civ.CROPS, ({ window, ...c }) => c);
    S.BUILD = { ...civ.BUILD, storage: { ...civ.BUILD.storage, desc: 'Holds more between visits, so less goes to waste.' } };
    S.FARM_UP = { ...civ.FARM_UP, replant: { ...civ.FARM_UP.replant, desc: 'Harvested plots plant the same seed again by themselves.' } };
  }
  if (civ.on(11)) { S.ORDERS = civ.ORDERS; S.RANKS = civ.RANKS.map(({ id, name, icon }) => ({ id, name, icon })); }
  for (const k of ['COSMETICS', 'THEMES']) S[k] = Object.fromEntries(Object.entries(S[k]).filter(([, v]) => !v.stage || civ.on(v.stage)));
  S.PAINTS = Object.fromEntries(Object.entries(civ.PAINTS).filter(([k]) => paintLive(k))); // a paint without its shop item would look free to everybody
  if (civ.on(12)) Object.assign(S, { TWISTS: civ.TWISTS, ELITE_PLANS: civ.ELITE_PLANS, ELITE: { hours: civ.CFG.eliteHours, max: civ.CFG.eliteMax, mins: civ.CFG.eliteMins, ships: civ.CFG.eliteShips, two: civ.CFG.eliteTwo, hurt: civ.CFG.eliteHurt, bubbles: civ.CFG.eliteBubbles, ...(civ.on(18) ? { scout: [civ.CFG.eliteTough, civ.CFG.eliteEasy], loss: civ.CFG.eliteLossHours } : {}) } });
  if (civ.on(13)) Object.assign(S, { ROLES: civ.ROLES, PACKS: civ.PACKS, ROLE: { settle: civ.CFG.roleSettleHours, hours: civ.CFG.roleHours, commander: civ.CFG.roleHoursCommander, foe: civ.CFG.roleFoe, packHours: civ.CFG.packHours, packMax: civ.CFG.packMax, packKeep: civ.CFG.packKeep, below: civ.CFG.packBelow } });
  if (civ.on(17)) S.EXCH = { kinds: civ.BIZ_KINDS, portKinds: civ.BIZ_PORT_KINDS, cost: civ.CFG.bizCost, perColony: civ.CFG.bizPerColony, max: civ.CFG.bizMax, take: civ.CFG.bizTake, start: civ.CFG.bizStart, move: civ.CFG.bizMove, raidWin: civ.CFG.bizRaidWin, raidLoss: civ.CFG.bizRaidLoss, sell: civ.CFG.bizSell, sellBoom: civ.CFG.bizSellBoom, cap: civ.CFG.bizCap, tiers: civ.CFG.bizTiers, tierOff: civ.CFG.bizTierOff, tierNames: civ.BIZ_TIER, dividend: civ.CFG.bizDividend, dividendDays: civ.CFG.bizDividendDays, boom: civ.CFG.bizBoom, bust: civ.CFG.bizBust, status: civ.CFG.bizStatus, broke: civ.CFG.bizBroke, rescue: civ.CFG.bizRescue, rescueDays: civ.CFG.bizRescueDays, rescuePrice: civ.CFG.bizRescuePrice, rescueBonus: civ.CFG.bizRescueBonus, rescueLock: civ.CFG.bizRescueLock, selfDays: civ.CFG.bizSelfDays, selfPrice: civ.CFG.bizSelfPrice, talks: civ.CFG.bizTalks, savvyTiers: civ.CFG.bizSavvyTiers, truth: civ.CFG.bizTruth, roundCost: civ.CFG.bizRoundCost, round: civ.CFG.bizRound, paper: civ.CFG.bizPaper, warEvery: civ.CFG.bizWarEvery, warDays: civ.CFG.bizWarDays, warChest: civ.CFG.bizWarChest, warWin: civ.CFG.bizWarWin, warLose: civ.CFG.bizWarLose, rally: civ.CFG.bizRally };
  if (civ.on(20)) {
    S.CFG.upMoney = { build: civ.CFG.buildMoney, buildFrom: civ.CFG.buildMoneyFrom, ship: civ.CFG.shipMoney, shipFrom: civ.CFG.shipMoneyFrom };
    S.EXCH.deals = { foundX: civ.CFG.bizFoundX, offerDays: civ.CFG.bizOfferDays, bidHours: civ.CFG.bizBidHours, bidMul: civ.CFG.bizBidMul, bidBack: civ.CFG.bizBidBack, bidCool: civ.CFG.bizBidCool };
    S.EXCH.mk = { start: civ.since(20), hours: civ.CFG.mkHours, levels: civ.CFG.bizLevels, growTake: civ.CFG.bizGrowTake, back: civ.CFG.bizBack, backPer: civ.CFG.bizBackPer, backMax: civ.CFG.bizBackMax, cut: civ.CFG.bizCut, reach: civ.CFG.mkReach, goods: [civ.CFG.goodsLow, civ.CFG.goodsTop], goodsHome: civ.CFG.goodsHome };
  }
  if (civ.on(25)) S.CFG.pace = { base: civ.CFG.surveyBase, from: civ.CFG.surveyFrom, per: civ.CFG.surveyPer, max: civ.CFG.surveysAtOnce, settle: civ.CFG.settleHours };
  if (civ.on(16)) S.MARKET = { items: civ.goods(), days: civ.CFG.marketDays, sell: civ.CFG.marketSell };
  if (civ.on(14)) S.ARK = { shieldHours: civ.CFG.arkShieldHours, health: civ.CFG.arkHealth, activeDays: civ.CFG.arkActiveDays, counter: civ.CFG.arkCounter, strikeHours: civ.CFG.arkStrikeHours, awayMin: civ.CFG.arkAwayMin, hurt: civ.CFG.arkHurt, packShips: civ.CFG.arkPackShips, packMax: civ.CFG.arkPackMax, food: civ.CFG.arkFood, metal: civ.CFG.arkMetal, keep: civ.CFG.arkAutoKeep, nextDays: civ.CFG.arkNextDays, heroShare: civ.CFG.arkHeroShare, bubbles: civ.CFG.arkBubbles, packPower: civ.CFG.packPower, monChunk: civ.CFG.monChunk, monFirst: civ.CFG.monFirst, monStep: civ.CFG.monStep, monStatue: civ.CFG.monStatue };
  if (civ.on(24)) {
    S.TECH = Object.fromEntries(Object.entries(S.TECH).map(([k, t]) => [k, { ...t, ...(civ.TECH24[k] || {}) }]));
    S.PTYPES = Object.fromEntries(Object.entries(S.PTYPES).map(([k, t]) => [k, { ...t, ...(civ.PT24[k] || {}) }]));
    S.PREPS = { ...S.PREPS, divert: { ...civ.PREPS.divert, desc: '+50% colony defense. If your standing order fits these aliens, you keep its higher bonus.' },
      evacuate: { ...civ.PREPS.evacuate, desc: `+${civ.pc(civ.CFG.prepOther)} colony defense, raiders can steal nothing, and they can’t destroy the colony. Best for a young colony or a big stockpile when the fight looks lost.` },
      shelter: { ...civ.PREPS.shelter, desc: `+${civ.pc(civ.CFG.prepOther)} colony defense, nobody dies if they break through, half as many building levels are lost, and the repairs take half as long and cost half as much. Best for a big colony when the fight looks lost.` } };
    S.ORDERS = { ...civ.ORDERS, seal: { ...civ.ORDERS.seal, desc: `+${civ.pc(civ.CFG.prepOther)} colony defense. If they win, they can steal nothing and can’t destroy the colony.` }, shelter: { ...civ.ORDERS.shelter, desc: `+${civ.pc(civ.CFG.prepOther)} colony defense. If they win, nobody dies and half as much is wrecked.` } };
    const add = (k, t) => { S.BUILD[k] = { ...S.BUILD[k], desc: S.BUILD[k].desc + ' ' + t }; }; S.BUILD = { ...S.BUILD };
    add('storage', `Each level, in any colony, keeps ${civ.pc(civ.CFG.vaultPer)} more of your stockpile out of reach for raiders (up to ${civ.pc(civ.CFG.vaultMax)}).`);
    add('lab', `Its scientists study the raiders: +${Math.round(1000 * civ.CFG.labDef) / 10}% colony defense per level (up to ${civ.pc(civ.CFG.labDefMax)}).`);
    add('water', `Crops here grow ${civ.pc(civ.CFG.waterPer)} faster per level (up to ${civ.pc(civ.CFG.waterMax)}), and there is room for ${civ.CFG.waterRoom} more colonists per level.`);
    for (const k of ['oxygen', 'water', 'climate', 'park']) add(k, 'In a Paradise it adds Comfort, which opens more building spots.');
    for (const k of Object.keys(civ.BUILD)) if (civ.BUILD[k].decor) add(k, 'Takes no building spot and adds Comfort.');
    S.SHIPS = { ...civ.SHIPS, cargo: { ...civ.SHIPS.cargo, role: `Docked at a colony, adds 250 storage there and ${civ.pc(civ.CFG.cargoBiz)} to the takings of your businesses there. Hauls salvage.` } };
    for (const k of Object.keys(S.SHIPS)) S.SHIPS[k] = { ...S.SHIPS[k], cost: civ.shipBase(k) };
    S.ALIEN = { max: civ.CFG.alienMax, all: civ.CFG.alienAll, lines: Object.fromEntries(Object.entries(civ.ALIEN).map(([k, { name, icon, kind, desc }]) => [k, { name, icon, kind, desc }])) };
    S.ROLES = { ...civ.ROLES, farm: { ...civ.ROLES.farm, gives: `+${civ.pc(civ.CFG.roleMore)} harvests, which also sell for ${civ.CFG.farmSell} Money per Food, and ${civ.pc(civ.CFG.farmRoom)} more room for colonists. Packs Rations.` }, factory: { ...civ.ROLES.factory, gives: `+${civ.pc(civ.CFG.roleMore)} from mines and markets, ${civ.pc(civ.CFG.factoryCap)} more storage, ${civ.pc(civ.CFG.factoryBiz)} more from the businesses there, and one more construction at once. Packs Spare Parts.` } };
    S.DEEP = Object.fromEntries(Object.entries(civ.DEEP).map(([k, { name, icon, desc, step, step2, b }]) => [k, { name, icon, desc, step, step2, b }]));
    S.S24 = { forge: [civ.CFG.forgeAlien, civ.CFG.forgeTitanium], comfortPer: civ.CFG.comfortPer, comfortMax: civ.CFG.comfortMax, fixSlow: civ.CFG.fixSlow, wipe: civ.CFG.wipeStrength, tourHours: civ.on(34) ? civ.CFG.tourHours34 : civ.CFG.tourHours, tourHost: civ.CFG.tourHost };
    S.TIER_COST = civ.TIER_COST.map((x, i) => (x && civ.CFG.techMoney[i] ? { ...x, cost: { ...x.cost, money: civ.CFG.techMoney[i] } } : x));
    S.CFG.upMoney = { ...S.CFG.upMoney, build: civ.CFG.buildMoney24, buildFrom: civ.CFG.buildMoneyFrom24 }; S.CFG.upRare = { from: civ.CFG.buildRareFrom, crystal: civ.CFG.buildCrystal, quantum: civ.CFG.buildQuantum };
    if (civ.on(34)) { S.EXCH.back = { from: civ.CFG.backFrom34, step: civ.CFG.backBoost34, max: civ.CFG.backBoostMax34 }; S.EXCH.ceo = { ...civ.CFG.ceo34 }; S.TOUR34 = { hours: civ.CFG.tourHours34, trips: civ.CFG.tourTrips34 }; }
    if (civ.on(37)) S.CHEER = civ.CFG.cheer37;
    if (civ.on(37)) S.CO = { ...civ.CFG.co37, price: civ.CFG.bizStart * civ.CFG.co37.unit };
    if (civ.on(32)) S.LATE = { top: civ.CFG.top32, from: civ.CFG.maxLevel, upkeep: civ.CFG.upkeep32, matOf: civ.MAT_OF, part: civ.CFG.matPart32, swap: civ.CFG.matSwap32, per: civ.CFG.matPer32, wonders: civ.WONDERS, wonderCost: civ.CFG.wonder32, wonderHours: civ.CFG.wonderHours32, wonderMoney: civ.CFG.wonderMoney32, shipTop: civ.CFG.shipTop32, ships: civ.LATE_SHIPS, mats: civ.LATE_MAT, shipMat: civ.CFG.shipMat32 };
    S.EXCH = { ...S.EXCH, take: civ.CFG.bizTake24, mk: { ...S.EXCH.mk, backMax: civ.CFG.bizBackMax24 }, perks: civ.BIZ_PERK, perkPart: civ.CFG.perkPartner, ...(civ.on(31) ? { stake: { cut: civ.on(34) ? civ.CFG.stakeCut34 : civ.CFG.stakeCut31, perk: civ.CFG.stakePerk31 }, one: { tier: civ.CFG.tiers[civ.CFG.bizTier31].name, hab: civ.CFG.tiers[civ.CFG.bizTier31].min, low: civ.CFG.bizLow31 } } : {}), yield: civ.bizYield(), needs: civ.CFG.bizNeed, sites: Object.fromEntries(Object.entries(civ.BIZ_SITE).map(([k, v]) => [k, v.text])) };
  }
  if (civ.on(5)) { // descriptions that were no longer true (2026-12-18)
    S.CFG.industryHab = civ.CFG.industryHab; S.BUILD = { ...S.BUILD };
    if (civ.on(24)) { S.CFG.rushPerMin = civ.CFG.rushPerMin24; S.CFG.rushMin = civ.CFG.rushMin24; }
    if (civ.on(34)) S.CFG.rushSci = civ.CFG.rushSci34;
    // ChrisChat stage 36: say what each level adds and that the gain stops at the cap, while industry doesn't
    S.BUILD.mine = { ...S.BUILD.mine, desc: S.BUILD.mine.desc + ` Each level adds ${civ.BUILD.mine.hab.infra} Infrastructure (only while Infrastructure is under ${civ.CFG.habCaps.infra}) and takes away ${civ.CFG.industryHab.mine} for industry until you research Clean Extraction.` };
    S.BUILD.spaceport = { ...S.BUILD.spaceport, desc: S.BUILD.spaceport.desc + ` Each level adds ${civ.BUILD.spaceport.hab.tech} Technology (only while Technology is under ${civ.CFG.habCaps.tech}) and takes away ${civ.CFG.industryHab.spaceport} for industry until you research Clean Extraction.` };
    S.BUILD.turret = { ...S.BUILD.turret, desc: S.BUILD.turret.desc.replace(' Raiders target colonies without them.', '') };
  }
  if (civ.on(26)) S.BUILD = { ...S.BUILD, lab: { ...S.BUILD.lab, desc: S.BUILD.lab.desc + ` Every level, in any colony, also makes your research ${Math.round(1000 * civ.CFG.labSpeed) / 10}% faster (up to ${civ.pc(civ.CFG.labSpeedMax)}).` } };
  if (civ.on(25)) S.TIER_COST = S.TIER_COST.map((x, t) => x && { cost: civ.on(26) ? { ...x.cost, science: civ.CFG.techScience25[t] } : x.cost, mins: tierMins(t) });
  if (!civ.on(24)) S.SHIPS = Object.fromEntries(Object.entries(civ.SHIPS).filter(([, v]) => !v.stage));
  if (civ.on(9)) { S.TECH = { ...S.TECH }; for (const [id, x] of Object.entries({ scanners: 'They also bring back more from expeditions.', thrusters: 'Expeditions are faster too.', discovery: 'Rare finds on expeditions too.', detect: `Every risky choice on your expeditions is ${civ.CFG.expDetect * 100}% likelier to work.`, survey: 'Expeditions bring back more too.' })) if (S.TECH[id]) S.TECH[id] = { ...S.TECH[id], desc: S.TECH[id].desc + ' ' + x }; } // exploring never runs out now
  if (!civ.on(5)) S.TECH = Object.fromEntries(Object.entries(civ.TECH).filter(([, t]) => !t.alt).map(([k, { excludes, ...t }]) => [k, t]));
  return S;
}
const techCost = id => { const t = civ.TECH[id].t, c = tierCost(t), m = civ.on(24) ? civ.CFG.techMoney[t] : 0; return m ? { ...c, money: m } : c; };
// stage 25: what a tier costs and how long it takes
const tierCost = t => civ.on(26) ? { ...civ.TIER_COST[t].cost, science: civ.CFG.techScience25[t] } : civ.TIER_COST[t].cost;
const tierMins = t => civ.on(26) ? civ.CFG.techMins26[t] : civ.on(25) ? civ.CFG.techMins25[t] : civ.TIER_COST[t].mins; // stages 25 and 26
const techMs = id => Math.round(tierMins(civ.TECH[id].t) * 60000 / civ.CFG.speed);
function shipBuildMs(cls, planet, m) { return Math.round(civ.SHIPS[cls].mins * 60000 * (1 - 0.08 * (civ.spaceportLevel(planet) - 1)) * (1 + (m.shipBuild || 0)) / (1 + (m.haste || 0)) / civ.CFG.speed); }
const shipUpgradeCost = s => {
  const c = civ.scaleAmt(civ.shipBase(s.cls), 0.6 * civ.CFG.shipUpgradeGrowth ** (s.lvl - 1));
  if (civ.on(20) && s.lvl >= civ.CFG.shipMoneyFrom) c.money = (c.money || 0) + Math.round(civ.CFG.shipMoney * (c.metal || 0));
  return c;
};

function api(key, name, body) {
  const r = play(key, name, body), p = civ.on(9) && civ.world && civ.world.players[key];
  if (p) { p.lastRes = { ...p.res }; if (civ.on(10)) p.lastStarved = p.starved || 0; } // for the welcome-back card
  return r;
}
function play(key, name, body) {
  if (!civ.world) return civ.err('The galaxy is still loading.', 503);
  const t = String(body.type).slice(4);
  const me = civ.player(key, name);
  civ.pageHas = body.rk;
  if (civ.on(17) && civ.exTick(civ.now())) civ.save();
  if (civ.on(2) && civ.resolveDue()) civ.save(); // before me.seen moves: a raid that landed while you were away is an away raid
  if (civ.on(10)) civ.settleMeals([key]); // before me.seen moves (the night was spent without you), and before any colony is worked out on its own
  if (civ.on(4) && civ.now() - (me.seen || 0) > civ.H) for (const id of me.colonies) if (civ.world.planets[id] && civ.world.planets[id].colony) civ.settle(civ.world.planets[id]);
  const last = me.seen || civ.now();
  if (civ.on(11) && me.home && me.seen && civ.now() - me.seen >= civ.CFG.awayReportHours * civ.H) { // raids you missed: one report, kept until you have read it
    const ids = me.reports.filter(r => !r.helped && r.ts > me.seen).map(r => r.id);
    if (ids.length) me.away = { from: me.away ? me.away.from : me.seen, to: civ.now(), ids: [...ids, ...(me.away ? me.away.ids : [])].slice(0, civ.CFG.reportsMax) };
  }
  me.seen = civ.now();
  if (!civ.on(2) && civ.resolveDue()) civ.save();
  if (civ.on(2)) for (const inv of civ.world.invasions) if (inv.owner === key && inv.status === 'coming' && !inv.alert) { inv.alert = true; civ.save(); } // Garrison Alert: you're here for it
  civ.settlePlayer(key);
  if (civ.on(9)) { if (civ.expTick()) civ.save(); civ.recap(key, last); }
  if (civ.on(10)) { civ.museumGift(me); if (civ.orderTick(key)) civ.save(); }
  if (civ.bargainTick(key)) civ.save();
  let planet, e, ship;
  switch (t) {
    case 'state':
      return { me: civ.playerView(key), static: body.static ? staticView() : undefined, now: civ.now() };
    case 'map': {
      return {
        systems: civ.world.systems, planets: Object.values(civ.world.planets).map(p => civ.planetView(p, key)), me: civ.playerView(key),
        traffic: Object.entries(civ.world.players).flatMap(([k, p]) => p.ships.filter(s => s.mission && s.mission.type !== 'event' && s.mission.type !== 'elite' && s.mission.type !== 'ark' && civ.world.planets[s.mission.from] && (s.mission.xy || civ.world.planets[s.mission.to])).map(s => { const ms = s.mission, f = civ.world.planets[ms.from], to = ms.xy || civ.world.planets[ms.to]; return { id: s.id, cls: s.cls, name: s.name, owner: p.name, mine: k === key, paint: s.paint, type: ms.type, pos: civ.shipPos(s), from: { x: f.x, y: f.y }, to: { x: to.x, y: to.y }, depart: ms.depart, arrive: ms.arrive, leave: ms.leave, back: ms.back, there: ms.there }; })),
      };
    }
    case 'found': {
      if (me.home) return civ.err('You already have a home colony.');
      const type = String(body.ptype || '');
      if (!civ.get(civ.PTYPES, type) || !civ.PTYPES[type].home) return civ.err('Pick one of the home world types.');
      const nm = civ.clean(body.name, 20) || civ.makeName(Math.random);
      const counts = civ.world.systems.map(s => Object.values(civ.world.planets).filter(p => p.sys === s.id && p.home).length);
      let sys = counts.indexOf(Math.min(...counts));
      if (counts[sys] >= civ.CFG.homesPerSystem) { // the galaxy is full of homes: open a new system
        const r = civ.rng(civ.world.seed + civ.world.systems.length);
        const i = civ.world.systems.length, cols = 3;
        civ.world.systems.push({ id: i, name: civ.SYS_NAMES[i % civ.SYS_NAMES.length] + ' ' + (Math.floor(i / civ.SYS_NAMES.length) + 2), x: Math.round(200 + (i % cols) * 400 + (r() - 0.5) * 120), y: Math.round(170 + Math.floor(i / cols) * 330), star: civ.STAR_COLORS[i % 4] });
        sys = i; counts[sys] = 0;
      }
      const r = civ.rng(civ.world.seed ^ (civ.world.nextId * 7919));
      const p = civ.newPlanet(r, { type, sys, slot: civ.CFG.planetsPerSystem + counts[sys], home: true, name: nm });
      for (const res of ['metal', 'minerals']) if (!p.deposits.some(d => d.res === res)) p.deposits.unshift({ res, rich: 1 });
      for (const d of p.deposits) if (d.res === 'metal') d.rich = Math.max(d.rich, civ.CFG.homeMetalRich);
      p.deposits = p.deposits.slice(0, 4);
      p.discoveredBy = name;
      civ.newColony(p, key, name, ['dome', 'farm', 'solar', 'mine'], civ.CFG.startPop);
      me.home = p.id;
      me.colonies.push(p.id);
      civ.logTo(key, '🚀', `You landed on ${p.name} and founded your first colony!`);
      civ.save();
      return ok(key, p);
    }
    case 'colony': {
      const p = civ.get(civ.world.planets, body.planet);
      if (!p || !p.colony) return civ.err('No colony there.', 404);
      return { me: civ.playerView(key), colony: civ.colonyView(p, key) };
    }
    case 'collect': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const { got, find } = civ.collectAt(key, planet);
      civ.save();
      return ok(key, planet, { got, find });
    }
    case 'build': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const kind = String(body.kind || ''), d = civ.get(civ.BUILD, kind), col = planet.colony, m = civ.mods(me);
      if (!d) return civ.err('Unknown building.');
      const dv = civ.derive(planet);
      if ((d.tier || 0) > dv.tier) return civ.err(`Needs a ${civ.CFG.tiers[d.tier].name} colony (habitability ${civ.CFG.tiers[d.tier].min}+).`);
      if (d.trophy && !me.trophies[d.trophy]) return civ.err(`Win a battle against the ${civ.FACTIONS[d.trophy].name} to earn this trophy.`);
      if (dv.slotsUsed >= dv.slots && !(civ.on(24) && d.decor)) return civ.err('No room left. Raise habitability to unlock more building spots.');
      if ((d.decor || d.unique) && col.buildings.some(b => b.kind === kind)) return civ.err('You already have one of those here.');
      if (col.buildings.filter(b => b.done).length >= civ.crewsOf(col, m)) return civ.err(civ.damaged(col) ? 'Your builders are repairing the colony after the raid. Wait, or pay for the repairs.' : 'Your builders are busy. Wait for the current construction to finish.');
      const cost = civ.buildCost(d.cost, 1);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      const t0 = civ.now();
      col.buildings.push({ id: 'b' + (++col.nextB), kind, level: 0, started: t0, done: t0 + civ.buildMs(kind, 1, m), dep: null });
      civ.save();
      return ok(key, planet);
    }
    case 'upgrade': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, b = col.buildings.find(x => x.id === body.building), m = civ.mods(me);
      if (!b) return civ.err('That building isn’t there.', 404);
      const d = civ.BUILD[b.kind];
      if (d.decor) return civ.err('Decorations don’t have levels.');
      if (b.done) return civ.err('It’s already being built.');
      if (b.level >= civ.buildTop()) return civ.err('Already at the top level!');
      if (civ.on(32) && b.level >= civ.CFG.maxLevel && civ.tierFor(civ.derive(planet).habTotal) < civ.CFG.bizTier31) return civ.err(`Levels above ${civ.CFG.maxLevel} need a Thriving colony or better.`);
      if (col.buildings.filter(x => x.done).length >= civ.crewsOf(col, m)) return civ.err(civ.damaged(col) ? 'Your builders are repairing the colony after the raid. Wait, or pay for the repairs.' : 'Your builders are busy. Wait for the current construction to finish.');
      const cost = civ.upCost(b.kind, b.level + 1);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.${civ.on(32) && Object.keys(cost).some(k => civ.RES[k].mat) && Object.keys(cost).some(k => civ.RES[k].mat && (me.res[k] || 0) < cost[k]) ? ' Materials come from businesses: run one, or buy shares in other players’ businesses.' : ''}`);
      civ.pay(me.res, cost);
      b.started = civ.now(); b.done = b.started + civ.buildMs(b.kind, b.level + 1, m, b.top);
      civ.save();
      return ok(key, planet);
    }
    case 'wonder': { // stage 32: start this colony's Wonder
      if (!civ.on(32)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const w = civ.wonderStart(key, planet); if (w) return civ.err(w);
      civ.save();
      return ok(key, planet);
    }
    case 'cancel': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, i = col.buildings.findIndex(x => x.id === body.building), b = col.buildings[i];
      if (!b || !b.done) return civ.err('Nothing is being built there.');
      civ.gain(me.res, civ.on(24) && b.started < civ.since(24) ? civ.oldBuildCost(civ.BUILD[b.kind].cost, b.level + 1) : civ.upCost(b.kind, b.level + 1)); // a construction from before stage 24 gives back what it cost then
      if (b.level === 0) col.buildings.splice(i, 1); else b.done = null;
      civ.save();
      return ok(key, planet);
    }
    case 'pres': { // dress your president: colours and hair are free, styles must be owned
      const set = body.set && typeof body.set === 'object' ? body.set : {};
      const next = { ...civ.presOf(me) };
      for (const [k, n] of Object.entries(civ.PRES_PARTS)) {
        if (set[k] === undefined) continue;
        const v = set[k];
        if (!Number.isInteger(v) || v < 0 || v >= n) return civ.err('That outfit part doesn’t exist.');
        if (civ.presPrice(k, v) && !me.pres.owned.includes(k + ':' + v)) return civ.err('Buy that first.');
        next[k] = v;
      }
      Object.assign(me.pres, next);
      civ.save();
      return { me: civ.playerView(key) };
    }
    case 'presbuy': { // buy an outfit piece with Money, and put it on
      const [k, vs] = String(body.item || '').split(':'), v = Number(vs);
      if (!Object.hasOwn(civ.CFG.presPrices, k) || !Number.isInteger(v) || v < 0 || v >= civ.PRES_PARTS[k]) return civ.err('That isn’t for sale.');
      const price = civ.presPrice(k, v);
      if (!price) return civ.err('That one is free: just put it on.');
      if (me.pres.owned.includes(k + ':' + v)) return civ.err('You already own that.');
      const cost = { money: price };
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      me.pres.owned.push(k + ':' + v);
      me.pres[k] = v;
      civ.save();
      return { me: civ.playerView(key), cost };
    }
    case 'rush': { // finish a construction now, for Money
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const b = planet.colony.buildings.find(x => x.id === body.building);
      if (!b || !b.done) return civ.err('Nothing is being built there.');
      const cost = civ.on(34) && body.with === 'science' ? { science: civ.rushCost(b) * civ.CFG.rushSci34 } : { money: civ.rushCost(b) };
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      civ.finish(planet, b); civ.goOn(planet, b, civ.now());
      civ.save();
      return ok(key, planet, { cost });
    }
    case 'repair': { // stage 24: pay for the repairs after a lost raid, so the colony runs at full speed again
      if (!civ.on(24)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const fx = planet.colony.fix; if (!fx) return civ.err('Nothing needs repairs here.');
      if (!civ.canPay(me.res, fx.cost)) return civ.err(`You need ${civ.shortBy(me.res, fx.cost)} more.`);
      civ.pay(me.res, fx.cost); civ.repaired(planet);
      civ.save();
      return ok(key, planet, { cost: fx.cost });
    }
    case 'land': { // stage 24: buy land for one more building spot
      if (!civ.on(24)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, cost = civ.landPrice(col); if (!cost) return civ.err('There is no more land to buy here.');
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost); col.land = (col.land || 0) + 1;
      civ.save();
      return ok(key, planet, { cost });
    }
    case 'autobuild': { // Orbital Assembly: let the crews go on by themselves, or not
      if (!civ.on(24)) return civ.err('Unknown request.');
      if (body.on === false) me.noAuto = true; else delete me.noAuto;
      civ.save();
      return ok(key, null);
    }
    case 'alien': { // a permanent Alien upgrade
      const k = String(body.line || ''); if (!civ.on(24) || !me.home || !civ.has(civ.ALIEN, k)) return civ.err('Unknown upgrade.');
      const n = (me.alien || {})[k] || 0, cost = civ.alienCost(me);
      if (n >= civ.CFG.alienMax) return civ.err('Already at the top level!');
      if (civ.alienSum(me) >= civ.CFG.alienAll) return civ.err(`All ${civ.CFG.alienAll} Alien upgrades are in use. They are for good.`);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      for (const id of me.colonies) if (civ.world.planets[id]) civ.settle(civ.world.planets[id]); // what was made until now counts at the old rate
      civ.pay(me.res, cost); me.alien = { ...(me.alien || {}), [k]: n + 1 };
      civ.logTo(key, civ.ALIEN[k].icon, `${civ.ALIEN[k].name} level ${n + 1}, for good. ${civ.ALIEN[k].desc}`);
      civ.save();
      return ok(key, null);
    }
    case 'forge': { // the Alien Forge: Alien Tech into Titanium
      if (!civ.on(24) || !me.home) return civ.err('Unknown request.');
      const n = Number(body.n === undefined ? 1 : body.n); if (!Number.isInteger(n) || n < 1 || n > 1000) return civ.err('That amount doesn’t look right.');
      const cost = { alientech: civ.CFG.forgeAlien * n }; if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost); civ.gain(me.res, { titanium: civ.CFG.forgeTitanium * n });
      civ.save();
      return ok(key, null, { got: { titanium: civ.CFG.forgeTitanium * n } });
    }
    case 'demolish': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, i = col.buildings.findIndex(x => x.id === body.building), b = col.buildings[i];
      if (!b) return civ.err('That building isn’t there.', 404);
      if (b.done) return civ.err('Cancel the construction first.');
      if (b.kind === 'dome' && col.buildings.filter(x => x.kind === 'dome').length === 1) return civ.err('Your colonists need at least one dome.');
      if (b.kind === 'spaceport' && me.yard && me.yard.at === planet.id) return civ.err('A ship is being built here. Wait for it first.');
      const refund = {};
      for (let L = 1; L <= b.level; L++) for (const [k, v] of Object.entries(civ.scaleCost(civ.BUILD[b.kind].cost, L))) refund[k] = (refund[k] || 0) + Math.floor(v * civ.CFG.demolishRefund);
      civ.gain(me.res, refund);
      col.buildings.splice(i, 1);
      if (b.kind === 'farm') civ.syncPlots(planet);
      col.pop = Math.min(col.pop, civ.derive(planet).housing);
      civ.save();
      return ok(key, planet, { refund });
    }
    case 'mine': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const b = planet.colony.buildings.find(x => x.id === body.building && x.kind === 'mine');
      if (!b || !b.level) return civ.err('That mine isn’t ready.');
      const i = Number(body.deposit), dep = planet.deposits[i];
      if (!dep) return civ.err('No such deposit.');
      const need = civ.mineLevel(dep.res, civ.mods(me));
      if (b.level < need) return civ.err(`${civ.RES[dep.res].name} needs a level ${need} mine.`);
      b.dep = i;
      civ.save();
      return ok(key, planet);
    }
    case 'plant': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, crop = String(body.crop || '');
      if (!civ.get(civ.CROPS, crop)) return civ.err('Unknown seed.');
      const locked = civ.cropLocked(planet, crop);
      if (locked) return civ.err(locked);
      const idx = body.plot === 'all' ? col.plots.map((p, i) => p.crop ? -1 : i).filter(i => i >= 0) : [Number(body.plot)];
      if (!idx.length) return civ.err('All your plots are already planted.');
      let planted = 0;
      for (const i of idx) {
        const p = col.plots[i];
        if (!p) return civ.err('No such plot.');
        if (p.crop) { if (body.plot === 'all') continue; return civ.err('Something is already growing there.'); }
        if (!civ.canPay(me.res, civ.CROPS[crop].seed)) { if (planted) break; return civ.err(`Seeds cost ${civ.shortBy(me.res, civ.CROPS[crop].seed)} more.`); }
        civ.pay(me.res, civ.CROPS[crop].seed);
        p.crop = crop; p.planted = civ.now(); p.ready = p.planted + civ.growMs(planet, crop);
        planted++;
      }
      civ.save();
      return ok(key, planet, { planted });
    }
    case 'reseed': { // what the Auto-Replanter plants: { crop }, or no crop for the same one again
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, crop = String(body.crop || '');
      if (!civ.on(37)) return civ.err('Unknown request.');
      if (!col.farmUp.includes('replant')) return civ.err('This colony has no Auto-Replanter yet.');
      if (crop) { if (!civ.get(civ.CROPS, crop)) return civ.err('Unknown seed.'); const locked = civ.cropLocked(planet, crop); if (locked) return civ.err(locked); col.reseed = crop; } else delete col.reseed;
      civ.save(); return ok(key, planet, {});
    }
    case 'harvest': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const { got, n, replanted, foodLost } = civ.harvestAt(me, planet, body.plot === 'all' ? planet.colony.plots.map((p, i) => i) : [Number(body.plot)]);
      if (!n) return civ.err(body.plot === 'all' ? 'Nothing is ready to harvest yet.' : 'That crop isn’t ready yet.');
      civ.save();
      return ok(key, planet, { got, harvested: n, replanted, ...(foodLost ? { foodLost } : {}) });
    }
    case 'gather': { // harvest and collect in every colony at once: the same as pressing the two buttons in each of them
      if (!civ.on(12) || !me.home) return civ.err('Unknown request.');
      const got = {}; let n = 0, replanted = 0, foodLost = 0, spots = 0;
      for (const id of me.colonies) {
        const pl = civ.world.planets[id]; if (!pl || !pl.colony) continue;
        civ.settle(pl);
        const a = civ.harvestAt(me, pl, pl.colony.plots.map((p, i) => i)), b = civ.collectAt(key, pl);
        n += a.n; replanted += a.replanted; foodLost += a.foodLost; civ.gain(got, a.got); civ.gain(got, b.got);
        if (a.n || Object.keys(b.got).length) spots++;
      }
      civ.save();
      const here = civ.get(civ.world.planets, body.planet);
      return ok(key, here && here.colony && here.colony.owner === key ? here : null, { got, harvested: n, replanted, spots, ...(foodLost ? { foodLost } : {}) });
    }
    case 'elitelook': { // what a raid comes down to, before saying yes. Changes nothing
      if (!civ.on(12)) return civ.err('Unknown request.');
      const a = civ.eliteAsk(key, body); if (a.error) return civ.err(a.error, a.code);
      const pw = civ.eliteLook(key, a.offer, a.planet, me.ships.filter(s => civ.SHIPS[s.cls].combat && !s.mission && s.hp > 0 && me.colonies.includes(s.at))).power;
      if (civ.on(18)) return { look: { strength: a.look.strength, waves: a.look.waves, cost: a.look.cost, power: pw, rating: a.look.rating } }; // the scout's word, not the odds
      return { look: { strength: a.look.strength, waves: a.look.waves, cost: a.look.cost, power: pw, plans: Object.fromEntries(Object.entries(a.look.plans).map(([k, { fights, ...v }]) => [k, v])) } };
    }
    case 'elitestart': {
      if (!civ.on(12)) return civ.err('Unknown request.');
      const a = civ.eliteAsk(key, body); if (a.error) return civ.err(a.error, a.code);
      const plan = String(body.plan || ''), E = me.elite, t0 = civ.now(), cost = {};
      if (!civ.get(civ.ELITE_PLANS, plan)) return civ.err('Choose a battle plan.');
      if (E.run) return civ.err('One elite raid at a time.');
      if (civ.underRaid(me)) return civ.err('Raiders are already on their way to you. Deal with them first.');
      for (const k of Object.keys(a.sup)) civ.gain(cost, a.look.cost[k]);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      const L = a.look, w = L.plans[plan], hitAt = t0 + Math.round(civ.CFG.eliteMins * 60000 / civ.CFG.speed);
      E.list.splice(E.list.indexOf(a.offer), 1);
      E.run = { id: a.offer.id, faction: a.offer.faction, twist: a.offer.twist, planet: a.planet.id, plan, level: a.level, sup: a.sup, ships: a.ships.map(s => s.id), start: t0, hitAt, strength: L.strength, base: w.base, shipPower: w.ships, win: w.win, fights: w.fights,
        could: Object.fromEntries(Object.entries(L.plans).map(([k, v]) => [k, v.win])), ...(L.rating ? { rating: L.rating } : {}) };
      for (const s of a.ships) s.mission = { type: 'elite', from: s.at, to: a.planet.id, depart: t0, arrive: t0, arrived: true, leave: hitAt, back: hitAt };
      civ.save();
      return ok(key, null, civ.on(18) ? { hitAt } : { win: w.win, hitAt });
    }
    case 'farmup': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, id = String(body.up || ''), u = civ.get(civ.FARM_UP, id);
      if (!u) return civ.err('Unknown upgrade.');
      if (col.farmUp.includes(id)) return civ.err('You already have that.');
      if (u.need.farm && civ.maxFarm(col) < u.need.farm) return civ.err(`Needs a level ${u.need.farm} Farming Station.`);
      if (u.need.tier && civ.derive(planet).tier < u.need.tier) return civ.err(`Needs a ${civ.CFG.tiers[u.need.tier].name} colony.`);
      if (!civ.canPay(me.res, u.cost)) return civ.err(`You need ${civ.shortBy(me.res, u.cost)} more.`);
      civ.pay(me.res, u.cost);
      col.farmUp.push(id);
      if (u.grow) for (const p of col.plots) if (p.crop && p.ready > civ.now()) p.ready = civ.now() + Math.round((p.ready - civ.now()) * (1 - u.grow));
      civ.save();
      return ok(key, planet);
    }
    case 'rename': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const nm = civ.clean(body.name, 20);
      if (nm.length < 2) return civ.err('Planet names need 2–20 characters.');
      planet.name = nm;
      civ.save();
      return ok(key, planet);
    }
    case 'theme': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const th = civ.get(civ.THEMES, body.theme);
      if (!th) return civ.err('Unknown sky.');
      if (th.shop && !me.cosmetics.includes(th.shop)) return civ.err('Get this sky in the 🌟 Hub shop.');
      if (civ.derive(planet).tier < th.tier) return civ.err(`Unlocks when the colony is ${civ.CFG.tiers[th.tier].name}.`);
      planet.colony.theme = String(body.theme);
      civ.save();
      return ok(key, planet);
    }

    // ----- research -----
    case 'research': {
      const id = String(body.tech || ''), tc = civ.get(civ.TECH, id);
      if (civ.on(24) && id.startsWith('deep:') && civ.has(civ.DEEP, id.slice(5))) {
        if (me.research) return civ.err(`Your scientists are busy with ${civ.labName(me.research.id)}.`);
        const lock = civ.deepLocked(me, id.slice(5)); if (lock) return civ.err(lock);
        const cost = civ.labCost(me, id);
        if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
        civ.pay(me.res, cost);
        me.research = { id, started: civ.now(), done: civ.now() + civ.labMs(me, id), paid: cost };
        civ.save();
        return ok(key, null);
      }
      if (!tc || (tc.alt && !civ.on(5))) return civ.err('Unknown research.');
      if (me.tech.includes(id)) return civ.err('Already researched.');
      if (me.research) return civ.err(`Your scientists are busy with ${civ.labName(me.research.id)}.`);
      const rival = (civ.on(5) && tc.excludes || []).find(x => me.tech.includes(x));
      if (rival) return civ.err(`You chose ${civ.TECH[rival].name}, so ${tc.name} is closed to you.`);
      const missing = tc.req.filter(r => !me.tech.includes(r));
      if (missing.length) return civ.err(`Research ${missing.map(r => civ.TECH[r].name).join(' and ')} first.`);
      const cost = civ.labCost(me, id);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      const t0 = civ.now();
      me.research = { id, started: t0, done: t0 + civ.labMs(me, id), ...(civ.on(24) ? { paid: cost } : {}) };
      civ.save();
      return ok(key, null);
    }
    case 'cancelresearch': {
      if (!me.research) return civ.err('Nothing is being researched.');
      civ.gain(me.res, me.research.paid || civ.TIER_COST[civ.TECH[me.research.id].t].cost);
      me.research = null;
      civ.save();
      return ok(key, null);
    }

    // ----- ships -----
    case 'shipbuild': {
      const cls = String(body.cls || ''), c = civ.get(civ.SHIPS, cls), m = civ.mods(me);
      if (!c || c.stage && !civ.on(c.stage)) return civ.err('Unknown ship.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!civ.spaceportLevel(planet)) return civ.err('This colony needs a Spaceport to build ships.');
      if (c.tech && !me.tech.includes(c.tech)) return civ.err(`Needs the ${civ.TECH[c.tech].name} research.`);
      if (me.yard) return civ.err('Your shipyard is already building something.');
      if (me.ships.length >= civ.fleetCap(me)) return civ.err(`Your fleet is full (${civ.fleetCap(me)} ships). Upgrade a Spaceport for more room.`);
      const cost = civ.shipCost(me, cls);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      const t0 = civ.now();
      me.yard = { cls, at: planet.id, started: t0, done: t0 + shipBuildMs(cls, planet, m), ...(civ.on(24) ? { paid: cost } : {}) };
      civ.save();
      return ok(key, null);
    }
    case 'shipcancel': {
      if (!me.yard) return civ.err('Nothing is being built.');
      civ.gain(me.res, me.yard.paid || civ.SHIPS[me.yard.cls].cost);
      me.yard = null;
      civ.save();
      return ok(key, null);
    }
    case 'shipupgrade': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return civ.err('Wait until the ship is home.');
      if (ship.lvl >= civ.shipTop(ship)) return civ.err(civ.on(32) && !civ.LATE_SHIPS.includes(ship.cls) ? 'Only warships and Cargo Ships go above level 5.' : 'Already at the top level!');
      const cost = civ.shipUpCost(me, ship);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      const before = civ.shipStats(ship, civ.mods(me)).maxHp;
      ship.lvl++;
      ship.hp += civ.shipStats(ship, civ.mods(me)).maxHp - before;
      civ.save();
      return ok(key, null);
    }
    case 'shiprepair': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return civ.err('Wait until the ship is home.');
      const missing = Math.ceil(civ.shipStats(ship, civ.mods(me)).maxHp - ship.hp);
      if (missing <= 0) return civ.err('It’s already in perfect shape.');
      if (civ.on(6) && body.pay === 'bubbles') {
        const b = Math.max(1, Math.ceil(missing * civ.CFG.repairBubblesPerHp)), left = civ.spend(key, b);
        if (left === false) return civ.err(`You need 🫧 ${b} Bubbles for that.`);
        ship.hp = civ.shipStats(ship, civ.mods(me)).maxHp;
        civ.save();
        return ok(key, null, { cost: {}, bubbles: left });
      }
      const cost = body.pay === 'money' ? { money: Math.max(1, Math.ceil(missing * civ.CFG.repairMoneyPerHp)) } : { metal: missing * civ.CFG.repairCostPerHp };
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      ship.hp = civ.shipStats(ship, civ.mods(me)).maxHp;
      civ.save();
      return ok(key, null, { cost });
    }
    case 'shippaint': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (!civ.get(civ.PAINTS, body.paint) || !paintLive(body.paint)) return civ.err('Unknown paint.');
      if (civ.has(civ.COSMETICS, 'paint:' + body.paint) && !me.cosmetics.includes('paint:' + body.paint)) return civ.err('Get this paint in the 🌟 Hub shop.');
      ship.paint = String(body.paint);
      civ.save();
      return ok(key, null);
    }
    case 'shiprename': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      const nm = civ.clean(body.name, 20);
      if (nm.length < 2) return civ.err('Ship names need 2–20 characters.');
      ship.name = nm;
      civ.save();
      return ok(key, null);
    }
    case 'shipscrap': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return civ.err('Wait until the ship is home.');
      const refund = civ.scaleAmt(civ.shipBase(ship.cls), 0.25);
      civ.gain(me.res, refund);
      me.ships.splice(me.ships.indexOf(ship), 1);
      civ.save();
      return ok(key, null, { refund });
    }
    case 'send': { // explore | colonize | station | tour
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      const kind = String(body.mission || ''), c = civ.SHIPS[ship.cls], m = civ.mods(me), st = civ.shipStats(ship, m);
      const target = civ.get(civ.world.planets, body.planet), from = civ.world.planets[ship.at];
      if (!target) return civ.err('No such planet.', 404);
      if (ship.mission) return civ.err(`${ship.name} is busy.`);
      if (ship.hp <= 0) return civ.err(`${ship.name} needs repairs first.`);
      if (target.id === ship.at) return civ.err('It’s already there.');
      const d = civ.dist(from, target);
      let spd = st.spd;
      if (kind === 'explore') {
        if (!c.explore) return civ.err('Only Explorers and Star Cruisers can explore.');
        if (target.explored) return civ.err('That planet has already been explored.');
        if (!m.deepSpace && d > civ.CFG.exploreRange) return civ.err('Too far for now. Research Deep-Space Charts, or explore from a closer colony.');
        if (Object.values(civ.world.players).some(p => p.ships.some(s => s.mission && s.mission.type === 'explore' && s.mission.to === target.id && !s.mission.arrived) && p === me)) return civ.err('One of your ships is already on its way there.');
        if (civ.on(25) && me.ships.filter(s => s.mission && s.mission.type === 'explore' && !s.mission.arrived).length >= civ.CFG.surveysAtOnce) return civ.err(`You can explore ${civ.CFG.surveysAtOnce} planets at once. Wait until a ship is done.`);
        spd *= 1 + (m.exploreSpeed || 0);
      } else if (kind === 'colonize') {
        if (!c.colonize) return civ.err('You need a Colony Pod to found a colony.');
        if (!target.explored) return civ.err('Explore that planet first.');
        if (target.colony) return civ.err('Someone already lives there.');
        if (me.colonies.length >= civ.maxColonies(me)) return civ.err(`You can run ${civ.maxColonies(me)} colonies for now. Research Deep-Space Charts or Terraforming for more.`);
        if (civ.on(25) && me.ships.some(s => s.mission && s.mission.type === 'colonize' && !s.mission.arrived)) return civ.err('You can settle one planet at a time. Wait until your Colony Pod is done.');
        if (civ.on(25)) for (const p of Object.values(civ.world.players)) if (p.ships.some(s => s.mission && s.mission.type === 'colonize' && s.mission.to === target.id && !s.mission.arrived)) return civ.err(`${p.name} is already settling there.`);
      } else if (kind === 'station') {
        if (!target.colony || target.colony.owner !== key) { // fighting ships fly anywhere you know about (and guard friends' colonies)
          if (!c.combat) return civ.err('Only fighting ships can fly to other worlds. Other ships station at your own colonies.');
          if (!target.explored && !target.colony) return civ.err('Discover that world first.');
        }
      } else if (kind === 'tour') {
        if (!c.tour) return civ.err('Only a Tourist Liner can take tourists.');
        if (!target.colony || target.colony.owner === key) return civ.err('Tourists visit a friend’s colony, not your own.');
        if (!from || !from.colony || from.colony.owner !== key) return civ.err('Tourists board at one of your own colonies.');
        civ.settle(from);
      } else return civ.err('Unknown mission.');
      const fly = civ.travelMs(d, spd), go = fly + (kind === 'explore' ? civ.surveyMs(me, d, m) : kind === 'colonize' ? civ.settleMs(me) : 0), t0 = civ.now(), fare = civ.on(20) ? civ.tripCost(me, kind) : 0;
      if (!civ.canPay(me.res, { money: fare })) return civ.err(`${kind === 'explore' ? 'This trip' : 'Landing there'} costs ${civ.amtText({ money: fare })}.`);
      if (kind === 'tour') {
        const n = Math.min(civ.CFG.tour.seats, Math.floor(from.colony.pop - civ.CFG.tour.keepHome));
        if (n < 1) return civ.err(`${from.name} needs more than ${civ.CFG.tour.keepHome} colonists before anyone can go on holiday.`);
        const folkGo = civ.on(27) ? civ.folkTourGo(from, n) : undefined; // grown-ups go on holiday, kids stay home
        from.colony.pop = civ.round(from.colony.pop - n, 3);
        const stay = Math.round(civ.CFG.tour.stayMin * 60000 / civ.CFG.speed);
        ship.mission = { type: 'tour', folk: folkGo, from: ship.at, to: target.id, home: ship.at, tourists: n, depart: t0, arrive: t0 + go, leave: t0 + go + stay, back: t0 + 2 * go + stay };
        civ.logTo(key, '🛳️', `${ship.name} left ${from.name} with ${n} tourists for ${target.colony.ownerName}’s colony ${target.name}.`);
        civ.save();
        return ok(key, null, { eta: go, tourists: n });
      }
      ship.mission = { type: kind, from: ship.at, to: target.id, depart: t0, arrive: t0 + go, leave: t0 + go, back: kind === 'station' ? null : t0 + go + fly, ...(go > fly ? { there: t0 + fly } : {}) }; // the way back is only the flight; for a pod, only if it can't land
      if (civ.on(20) && kind === 'explore') me.trips = (me.trips || 0) + 1;
      if (fare) { civ.pay(me.res, { money: fare }); if (kind === 'colonize') ship.mission.paid = fare; } // paid back if it can't land
      civ.save();
      return ok(key, null, { eta: go });
    }
    case 'defend': {
      const inv = civ.world.invasions.find(i => i.id === String(body.invasion || '') && i.status === 'coming');
      if (!inv) return civ.err('That invasion is already over.');
      const target = civ.world.planets[inv.planet];
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [];
      if (!ids.length) return civ.err('Pick at least one ship.');
      const sent = [], t0 = civ.now(), m = civ.mods(me);
      for (const id of ids) {
        const s = me.ships.find(x => x.id === id);
        if (!s) return civ.err('That ship isn’t in your fleet.');
        if (!civ.SHIPS[s.cls].combat) return civ.err(`${s.name} isn’t a fighting ship.`);
        if (s.mission) return civ.err(`${s.name} is busy.`);
        if (s.hp <= 0) return civ.err(`${s.name} needs repairs first.`);
        if (s.at === inv.planet) return civ.err(`${s.name} is already there and will defend.`);
        const go = civ.travelMs(civ.dist(civ.world.planets[s.at], target), civ.shipStats(s, m).spd);
        if (t0 + go > inv.hitAt) return civ.err(`${s.name} can’t get there in time (needs ${Math.ceil(go / 60000)} min).`);
        sent.push([s, go]);
      }
      for (const [s, go] of sent) s.mission = { type: 'defend', inv: inv.id, from: s.at, to: inv.planet, depart: t0, arrive: t0 + go, leave: inv.hitAt, back: inv.hitAt + go };
      if (inv.owner !== key) { civ.logTo(inv.owner, '🤝', `${me.name} is sending ${sent.length} ship${sent.length > 1 ? 's' : ''} to help defend ${target.name}!`, true); }
      civ.save();
      return ok(key, null, { sent: sent.length });
    }

    case 'prep': { // one preparation per raid, while the warning runs
      if (!civ.on(2)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.prep || ''), pr = civ.get(civ.PREPS, id), inv = civ.activeInvasion(planet.id);
      if (!pr) return civ.err('Unknown preparation.');
      if (!inv || inv.hitAt <= civ.now()) return civ.err('There’s no raid coming here.');
      if (inv.prep) return civ.err(`You already chose: ${civ.PREPS[inv.prep].name}.`);
      if (civ.prepIs(inv) !== id || id === 'evacuate') civ.usePrep(planet, id); else civ.settle(planet); // the fields fall behind only once
      inv.prep = id;
      if (civ.on(24) && inv.order) inv.was = inv.order;
      delete inv.order;
      civ.logTo(key, pr.icon, `${planet.name}: ${pr.name}. ${pr.desc}`);
      civ.save();
      return ok(key, planet);
    }
    case 'order': { // the standing order of a colony: what it does when raiders come and you are not there
      if (!civ.on(11)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.order || '');
      if (!civ.hasOrders(me)) return civ.err('Standing orders come with the rank of Rookie. Win a raid you prepared for.');
      if (id && !civ.get(civ.ORDERS, id)) return civ.err('Unknown order.');
      if (id) planet.colony.order = id; else delete planet.colony.order;
      civ.save();
      return ok(key, planet);
    }
    case 'guards': { // stage 19: the standing purchase of Hired guards for this colony, on or off
      if (!civ.on(19)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!civ.hasOrders(me)) return civ.err('Standing orders come with the rank of Rookie. Win a raid you prepared for.');
      if (body.on === true) planet.colony.guards = true; else delete planet.colony.guards;
      civ.save();
      return ok(key, planet);
    }
    case 'rolelook': { // what every role would do here. Changes nothing
      if (!civ.on(13)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!civ.rolesOpen(key)) return civ.err('Colony roles start in week 3.');
      return { look: civ.roleLook(planet) };
    }
    case 'role': { // give a colony a role, or make it all-round again (role: '')
      if (!civ.on(13)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.role || ''), col = planet.colony, nx = civ.roleNext(me, col), t0 = civ.now();
      if (!civ.rolesOpen(key)) return civ.err('Colony roles start in week 3.');
      if (id && !civ.get(civ.ROLES, id)) return civ.err('Unknown role.');
      if (((col.role || {}).id || '') === id) return civ.err(id ? `It already is a ${civ.ROLES[id].name}.` : 'It already is all-round.');
      if (civ.activeInvasion(planet.id)) return civ.err('Raiders are on their way. Wait until the raid is over.');
      if (!id) { col.role.id = null; col.role.on = false; civ.logTo(key, '🏳️', `${planet.name} is all-round again.`); civ.save(); return ok(key, planet); }
      if (t0 < nx.at) return civ.err(`This colony changed its role not long ago. The next change is possible in ${Math.ceil((nx.at - t0) / civ.H)} hours.`);
      if (!civ.canPay(me.res, nx.cost)) return civ.err(`You need ${civ.shortBy(me.res, nx.cost)} more.`);
      civ.pay(me.res, nx.cost);
      const first = !col.role, from = first ? t0 : t0 + civ.CFG.roleSettleHours * civ.H / civ.CFG.speed;
      col.role = { id, t: t0, from, on: first, pack: from };
      civ.logTo(key, civ.ROLES[id].icon, first ? `${planet.name} is a ${civ.ROLES[id].name} now.` : `${planet.name} turns into a ${civ.ROLES[id].name}. That takes ${civ.CFG.roleSettleHours} hours, and until then it is all-round.`);
      civ.save();
      return ok(key, planet);
    }
    case 'look': { // Commander: the look of any role on any colony. '' = the look of its own role
      if (!civ.on(13)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.look || '');
      if (!(me.ranks && me.ranks.commander)) return civ.err('Colony looks come with the rank of Commander.');
      if (id && !civ.get(civ.ROLES, id)) return civ.err('Unknown look.');
      if (id) planet.colony.look = id; else delete planet.colony.look;
      civ.save();
      return ok(key, planet);
    }
    case 'pack': { // Rations or Spare Parts for one raid, while the warning runs
      if (!civ.on(13)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.pack || ''), P = civ.get(civ.PACKS, id), inv = civ.activeInvasion(planet.id);
      if (!P) return civ.err('Unknown pack.');
      if (!inv || inv.hitAt <= civ.now()) return civ.err('There’s no raid coming here.');
      if ((inv.packs || {})[id]) return civ.err(`${P.name} are already in use here.`);
      if (!(civ.packsOf(me)[id] > 0)) return civ.err(`You have no ${P.name}. A ${id === 'rations' ? 'Farm' : 'Factory'} makes them.`);
      if (P.ships && !civ.defenders(inv).length) return civ.err('There are no fighting ships here to feed.');
      civ.takePack(me, inv, id); inv.packSelf = true;
      civ.logTo(key, P.icon, `${planet.name}: ${P.name}. ${P.desc}`);
      civ.save();
      return ok(key, planet);
    }
    case 'goal': { // claim a weekly goal
      if (!civ.on(11) || !me.home) return civ.err('Unknown request.');
      const s = civ.seasonOf(me); let hit = null;
      civ.weeksOf(s).forEach((w, i) => { if (civ.weekOpen(s, i)) for (const g of w.goals) if (civ.goalId(i, g) === String(body.goal || '')) hit = [i, g]; });
      if (!hit) return civ.err('Unknown goal.');
      const [i, g] = hit, id = civ.goalId(i, g);
      if (s.got[id]) return civ.err('You already claimed that one.');
      if (civ.goalHave(s, i, g) < g.need) return civ.err('Not done yet!');
      s.got[id] = civ.now();
      if (g.item && !me.cosmetics.includes(g.item)) me.cosmetics.push(g.item);
      civ.award(key, g.bubbles);
      civ.save();
      return ok(key, null, { bubbles: g.bubbles, item: g.item || null, hub: civ.hubView(key) });
    }
    case 'awayseen': { // the report of what happened while you were away has been read
      if (!civ.on(11)) return civ.err('Unknown request.');
      delete me.away; civ.save();
      return ok(key, null);
    }
    case 'supply': { // raid supplies: each one once per raid, while the warning runs
      if (!civ.on(8)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.supply || ''), su = id === 'guards' ? (civ.on(19) ? civ.GUARDS : null) : civ.get(civ.SUPPLIES, id), inv = civ.activeInvasion(planet.id);
      if (!su) return civ.err('Unknown supplies.');
      if (!inv || inv.hitAt <= civ.now()) return civ.err('There’s no raid coming here.');
      if ((inv.sup || {})[id]) return civ.err(`${su.name} is already on its way.`);
      if (id === 'plating' && !civ.defenders(inv).length) return civ.err('There are no fighting ships here to plate.');
      const cost = civ.supplyCost(inv, id);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost);
      (inv.sup = inv.sup || {})[id] = 1;
      civ.logTo(key, su.icon, `${planet.name}: ${su.name} for ${civ.amtText(cost)}. ${su.desc}`);
      civ.save();
      return ok(key, planet, { cost });
    }
    case 'arklook': { // the fighting ships that could strike the Ark now, and about how hard. Changes nothing
      const a = civ.liveArk(); if (!a) return civ.err('There’s no Hive Ark right now.');
      const m = civ.mods(me), best = civ.arkCounters(a.faction), ap = me.arkp || {};
      return { ships: civ.combatShips(me).map(s => { const sst = civ.shipStats(s, m), c = best.includes(s.cls);
        return { id: s.id, counter: c, ready: civ.arkReady(s), busy: !!s.mission, hit: Math.round(sst.power * (c ? civ.CFG.arkCounter : 1) * ((ap.fed || 0) > 0 ? 1 + civ.CFG.packPower : 1) * (1 + (m.elitePow || 0)) * (0.5 + 0.5 * s.hp / sst.maxHp)) }; }) };
    }
    case 'arkstrike': { // strike the Hive Ark with fighting ships
      if (!civ.on(14)) return civ.err('Unknown request.');
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 40) : [];
      const [r, e] = civ.arkStrike(key, ids); if (e) return civ.err(e);
      civ.save(); return ok(key, null, r);
    }
    case 'arksend': { // supplies (Rations) or repairs (Spare Parts), from the store or paid in food or metal
      if (!civ.on(14)) return civ.err('Unknown request.');
      const kind = body.kind === 'rations' || body.kind === 'parts' ? body.kind : null; if (!kind) return civ.err('Send rations or parts.');
      const e = civ.arkSend(key, kind, body.pay === 'res'); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'arkauto': { // send spare packs to the Ark by themselves (keeps arkAutoKeep of each for raids)
      if (!civ.on(14)) return civ.err('Unknown request.');
      (me.arkp = me.arkp || {}).auto = !!body.on; if (me.arkp.auto) civ.arkAuto(key);
      civ.save(); return ok(key, null);
    }
    case 'bizstart': { // open a business on one of your colonies
      if (!civ.on(17)) return civ.err('Unknown request.');
      const e = civ.bizStart(key, String(body.planet || ''), body.name, String(body.kind || ''), body.target); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'extrade': { // buy or sell shares: { biz | col, n, sell }
      if (!civ.on(17)) return civ.err('Unknown request.');
      const e = civ.exTrade(key, body); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'bizceo': case 'bizpitch': { // stage 34: send your business's CEO on a Liner with a pitch: { biz, ship, planet, money, lockH } / answer one: { pitch, yes }
      if (!civ.on(34)) return civ.err('Unknown request.');
      const e = t === 'bizceo' ? civ.ceoSend(key, body) : civ.pitchAnswer(key, body.pitch, !!body.yes); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'bizrecall': { // call a CEO and the offer back: { biz }
      if (!civ.on(37)) return civ.err('Unknown request.');
      const e = civ.ceoRecall(key, String(body.biz || '')); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'bizback': { // stage 37: the owner buys shares back from a player: { biz, from, n }
      if (!civ.on(37)) return civ.err('Unknown request.');
      const e = civ.coBuyBack(key, String(body.biz || ''), body.from, body.n); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'bizgrow': { // stage 20: spend Money on your business's next level
      if (!civ.on(20)) return civ.err('Unknown request.');
      const e = civ.bizGrow(key, String(body.biz || '')); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'bizoffer': case 'bizanswer': case 'bizofferback': case 'bizbid': { // business deals: { biz, money } / { offer, yes } / { offer } / { biz, money }
      if (!civ.on(20)) return civ.err('Unknown request.');
      const e = t === 'bizoffer' ? civ.bizOffer(key, String(body.biz || ''), body.money) : t === 'bizanswer' ? civ.bizAnswer(key, String(body.offer || ''), !!body.yes)
        : t === 'bizofferback' ? civ.bizOfferBack(key, String(body.offer || '')) : civ.bizBid(key, String(body.biz || ''), body.money);
      if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'extalk': { // a rumour from the spaceport bar
      if (!civ.on(17)) return civ.err('Unknown request.');
      const r = civ.exTalk(key); if (r.error) return civ.err(r.error);
      civ.save(); return ok(key, null, { rumour: r.rumour });
    }
    case 'exround': case 'expaper': { // a round for the bar; today's paper
      if (!civ.on(17)) return civ.err('Unknown request.');
      const e = body.type === 'civ.exround' ? civ.exRound(key) : civ.exPaperBuy(key); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'exrescue': { // send help to a business that went bust
      if (!civ.on(17)) return civ.err('Unknown request.');
      const e = civ.exRescue(key, String(body.biz || '')); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'exside': { // back a side in the price war, or stay neutral (side: a planet id or '')
      if (!civ.on(17)) return civ.err('Unknown request.');
      const w = civ.exch().war; if (!w) return civ.err('There is no price war on.');
      const s = String(body.side || ''); if (s && s !== w.a && s !== w.b) return civ.err('Pick one of the two colonies.');
      if (s) w.back[key] = s; else delete w.back[key];
      civ.save(); return ok(key, null);
    }
    case 'exrally': { // the rhythm game before today's contest: score 0 to 1 adds up to bizRally to your side's odds. Once a day
      if (!civ.on(17)) return civ.err('Unknown request.');
      const w = civ.exch().war; if (!w || !w.back[key]) return civ.err('Back a side in a price war first.');
      if (key in (w.rally = w.rally || {})) return civ.err('You already rallied the crowd today.');
      w.rally[key] = Math.max(0, Math.min(1, Number(body.score) || 0));
      civ.save(); return ok(key, null);
    }
    case 'market': { // buy one lot at the Galaxy Market, or sell one (from stage 25: sell any amount, n; from stage 29: buy any amount too)
      if (!civ.on(16)) return civ.err('Unknown request.');
      const e = civ.marketTrade(key, String(body.res || ''), body.sell ? 'sell' : 'buy', body.n); if (typeof e === 'string') return civ.err(e);
      civ.save(); return ok(key, null, e || {});
    }
    case 'monument': { // give one gift of metal and money to the monument
      if (!civ.on(14)) return civ.err('Unknown request.');
      const e = civ.monumentGive(key); if (e) return civ.err(e);
      civ.save(); return ok(key, null);
    }
    case 'nestsend': { // strike the nest with fighting ships, or salvage its wreck with cargo ships
      if (!civ.on(8)) return civ.err('Unknown request.');
      const n = civ.liveNest(), salvage = !!(n && n.dead), m = civ.mods(me), t0 = civ.now(), go = [];
      if (!n) return civ.err('There’s no raider nest right now.');
      if (salvage && !Object.values(n.wreck).some(v => v > 0)) return civ.err('The wreck is empty.');
      for (const id of new Set(Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [])) {
        const [s, bad] = ownShip(me, id); if (bad) return bad;
        if (salvage ? civ.SHIPS[s.cls].cargo < 100 : !civ.SHIPS[s.cls].combat) return civ.err(salvage ? `${s.name} can’t carry salvage. Send a Cargo Ship or a Star Cruiser.` : `${s.name} isn’t a fighting ship.`);
        if (s.mission) return civ.err(`${s.name} is busy.`);
        if (s.hp <= 0) return civ.err(`${s.name} needs repairs first.`);
        const ms = civ.travelMs(civ.dist(civ.world.planets[s.at], civ.world.planets[n.planet]), civ.shipStats(s, m).spd);
        if (t0 + ms > n.end) return civ.err(`${s.name} can’t get there in time (needs ${Math.ceil(ms / 60000)} min).`);
        go.push([s, ms]);
      }
      if (!go.length) return civ.err('Pick at least one ship.');
      for (const [s, ms] of go) s.mission = { type: salvage ? 'salvage' : 'nest', nest: n.id, from: s.at, to: n.planet, depart: t0, arrive: t0 + ms, leave: t0 + ms, back: t0 + 2 * ms };
      civ.save();
      return ok(key, null, { flying: go.length, eta: Math.max(...go.map(x => x[1])), hub: civ.hubView(key) });
    }
    case 'expsend': { // start an expedition to a signal, or join a friend's
      if (!civ.on(9)) return civ.err('Unknown request.');
      const t0 = civ.now(), g = civ.world.signals.find(q => q.id === String(body.signal || '') && q.end > t0), m = civ.mods(me), go = [];
      if (!me.home) return civ.err('Found your colony first.');
      if (!g) return civ.err('That signal is gone.');
      if (g.by[key]) return civ.err('You already went there. Each captain can visit a signal once.');
      const x = body.join ? civ.world.expeditions.find(q => q.id === String(body.join) && q.sig === g.id) : null;
      if (body.join && !x) return civ.err('That expedition is already over.');
      if (x && Object.keys(x.crew).length >= civ.CFG.expCrew) return civ.err('That expedition is full.');
      const ids = new Set(Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : []);
      if (!ids.size) return civ.err('Pick at least one ship.');
      if (ids.size > civ.CFG.expShips) return civ.err(`You can bring up to ${civ.CFG.expShips} ships.`);
      for (const id of ids) {
        const [s, bad] = ownShip(me, id); if (bad) return bad;
        if (!civ.canExp(s)) return civ.err(`${s.name} isn’t built for expeditions.`);
        if (s.mission) return civ.err(`${s.name} is busy.`);
        if (s.hp <= 0) return civ.err(`${s.name} needs repairs first.`);
        go.push(s);
      }
      const eta = Math.max(...go.map(s => civ.expFly(s, m, g))); // they fly together, as fast as the slowest
      if (x ? t0 + eta > x.arrive + civ.CFG.expWaitHours * civ.H / civ.CFG.speed : t0 + eta > g.end) return civ.err('Your ships can’t get there in time.');
      let mine = x;
      if (!x) {
        civ.world.nextExp = (civ.world.nextExp || 0) + 1;
        mine = { id: 'x' + civ.world.nextExp, sig: g.id, kind: g.kind, lvl: g.lvl, x: g.x, y: g.y, lead: key, crew: {}, arrive: t0 + eta, here: false };
        civ.world.expeditions.push(mine);
      }
      g.by[key] = 1; mine.crew[key] = 1;
      for (const s of go) s.mission = { type: 'exp', exp: mine.id, xy: { x: g.x, y: g.y }, from: s.at, to: null, depart: t0, arrive: t0 + eta, leave: t0 + eta, back: null };
      if (x) civ.logTo(x.lead, '🤝', `${me.name} is joining your expedition to the ${civ.expName(x)}, and gets there in ${Math.ceil(eta / 60000)} min.`, true);
      for (const k of civ.activePlayers()) if (k !== key) civ.notify(k, 'civ', { kind: 'exp' });
      civ.save();
      return ok(key, null, { eta, flying: go.length });
    }
    case 'expchoose': {
      if (!civ.on(9)) return civ.err('Unknown request.');
      const x = civ.expOf(String(body.exp || ''));
      if (!x || !x.crew[key]) return civ.err('That expedition is already over.');
      if (x.lead !== key) return civ.err(`${civ.world.players[x.lead].name} leads this expedition, and chooses what to do.`);
      if (!x.here) return civ.err('Your ships aren’t there yet.');
      const o = civ.expOptions(x.kind).find(q => q.id === String(body.choice || ''));
      if (!o) return civ.err('Pick one of the choices.');
      for (const k of Object.keys(x.crew)) if (k !== key) civ.settlePlayer(k);
      const result = civ.expDecide(x, o);
      civ.save();
      return ok(key, null, { result });
    }
    case 'expleave': { // a helper can call their ships home. The lead can always play it safe instead
      if (!civ.on(9)) return civ.err('Unknown request.');
      const x = civ.expOf(String(body.exp || ''));
      if (!x || !x.crew[key]) return civ.err('That expedition is already over.');
      if (x.lead === key) return civ.err('You lead this one. Choose “Play it safe” to go home.');
      for (const s of civ.expShips(x, key)) civ.homeward(s, civ.now());
      delete x.crew[key];
      civ.logTo(x.lead, '↩️', `${me.name} called their ships home from the ${civ.expName(x)}.`);
      civ.notify(x.lead, 'civ', { kind: 'exp' });
      civ.save();
      return ok(key, null);
    }
    case 'dealbuy': { // one of today's bargains: { deal }
      if (!civ.on(37)) return civ.err('Unknown request.');
      const r = civ.bargainBuy(key, String(body.deal || '')); if (r.error) return civ.err(r.error);
      civ.save(); return ok(key, null, { ...r, hub: civ.hubView(key) });
    }
    case 'orderfill': { // bring goods for a supply order, your own or a friend's. Without `give`: everything you have that it still needs
      if (!civ.on(10)) return civ.err('Unknown request.');
      if (!me.home) return civ.err('Found your colony first.');
      const id = String(body.order || ''), owner = Object.keys(civ.world.players).find(k => ((civ.world.players[k].orders || {}).list || []).some(o => o.id === id && o.end > civ.now()));
      if (!owner) return civ.err('That order is already done.');
      const o = civ.world.players[owner].orders.list.find(q => q.id === id), left = civ.orderLeft(o), want = body.give == null ? left : civ.cleanAmt(body.give);
      if (owner !== key && !civ.helpsLeft(me) && !me.orderHelp.ids.includes(id)) return civ.err(`You can help with ${civ.CFG.orderHelps} orders a day. Come back tomorrow!`);
      if (!want || Object.keys(want).some(k => !civ.has(o.need, k))) return civ.err('They didn’t ask for that.');
      const give = {};
      for (const [k, v] of Object.entries(want)) { const n = Math.min(v, left[k] || 0, Math.floor(me.res[k] || 0)); if (n > 0) give[k] = n; }
      if (!Object.keys(give).length) return civ.err('You don’t have anything they still need.');
      const r = civ.orderFill(key, owner, o, give);
      civ.save();
      return ok(key, null, { ...r, gave: give, hub: civ.hubView(key) });
    }
    case 'move': { // stage 28: a family (body.home) or some grown-ups (body.n) take a shuttle to another of your colonies (body.to), for Money and Food
      if (!civ.on(28)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const to = civ.get(civ.world.planets, body.to), M = civ.CFG.move;
      if (!to || !to.colony || to.colony.owner !== key) return civ.err('Pick another of your own colonies.');
      if (to.id === planet.id) return civ.err('They already live there.');
      for (const x of [planet, to]) if (civ.activeInvasion(x.id)) return civ.err(`Raiders are on their way to ${x.name}. Nobody can move until the raid is over.`);
      if (civ.movesOf(me).length >= M.atOnce) return civ.err(`You can have ${M.atOnce} shuttles on the way at once. Wait until one lands.`);
      civ.settle(to);
      const pick = civ.movePick(planet, body); if (pick.e) return civ.err(pick.e);
      const col = planet.colony, t = civ.now(), go = pick.go, kids = go.filter(x => civ.isKid(x, t)).length, left = col.folk.filter(x => !go.includes(x));
      if (Math.floor(col.pop + 1e-9) - go.length < M.keep || !left.some(x => !civ.isKid(x, t))) return civ.err(`${planet.name} has to keep at least ${M.keep} colonists, with a grown-up among them.`);
      const room = civ.moveRoom(me, to);
      if (room < go.length) return civ.err(room ? `${to.name} has room for ${room} more. Build Habitat Dome levels there to make room for ${go.length}.` : `${to.name} has no room. Build Habitat Dome levels there first.`);
      const cost = civ.movePrice(key, go.length - kids, kids);
      if (!civ.canPay(me.res, cost)) return civ.err(`Moving ${go.length === 1 ? 'them' : 'these ' + go.length} costs ${civ.amtText(cost)}.`);
      civ.pay(me.res, cost);
      col.folk = left; col.pop = civ.round(col.pop - go.length, 3);
      civ.folkOrphans(planet);
      const ms = civ.moveMs(planet, to);
      (me.moves = me.moves || []).push({ id: 'mv' + t.toString(36) + civ.movesOf(me).length, from: planet.id, to: to.id, folk: go, depart: t, arrive: t + ms, cost });
      civ.st(me).moved = (civ.st(me).moved || 0) + go.length;
      civ.logTo(key, '🚚', `${go.length <= 3 ? go.map(civ.fullName).join(', ').replace(/, ([^,]*)$/, ' and $1') : go.length + ' colonists'} left ${planet.name} for ${to.name}${kids ? `, kids and all` : ''}. Paid ${civ.amtText(cost)}.`);
      civ.save();
      return ok(key, planet, { eta: ms, cost, moved: go.length });
    }
    case 'feast': { // Food for a while of extra production
      if (!civ.on(10)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony; civ.settle(planet);
      if (civ.feasting(col)) return civ.err('The party is still going!');
      if (col.pop < 1) return civ.err('Nobody lives here yet.');
      const cost = civ.feastCost(col);
      if (!civ.canPay(me.res, cost)) return civ.err(`You need ${civ.shortBy(me.res, cost)} more.`);
      civ.pay(me.res, cost); col.feast = civ.now() + Math.round(civ.CFG.feastHours * civ.H / civ.CFG.speed);
      civ.logTo(key, '🎉', `${planet.name} is having a feast! Everything is made ${Math.round(civ.CFG.feastBonus * 100)}% faster for ${civ.CFG.feastHours} hours.`);
      civ.save();
      return ok(key, planet);
    }
    case 'recapok': if (!civ.on(9)) return civ.err('Unknown request.'); me.recap = null; civ.save(); return ok(key, null);
    case 'galaxy2': { // Galaxy 2.0: the admin's button. Checked here, not just hidden on the page
      if (!civ.isAdmin(key)) return civ.err('Only the admin can start Galaxy 2.0.', 403);
      if (body.confirm !== 'RESET' || body.seed !== civ.world.seed) return civ.err('Galaxy 2.0 did not start: open the window and confirm again.'); // a second click, or one from an old screen, can't reset the new galaxy
      const bad = civ.galaxy2();
      if (bad) return civ.err(bad, 500);
      civ.player(key, name);
      return { done: true, me: civ.playerView(key) };
    }
    case 'bubbleshield': { // Emergency Shield: the raid turns back
      if (!civ.on(6)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const inv = civ.activeInvasion(planet.id), col = planet.colony;
      if (!inv || inv.hitAt <= civ.now()) return civ.err('There’s no raid coming here.');
      if (col.shieldUsed === civ.dayKey()) return civ.err('This colony already used its Emergency Shield today.');
      const left = civ.spend(key, civ.CFG.shieldBubbles);
      if (left === false) return civ.err(`You need 🫧 ${civ.CFG.shieldBubbles} Bubbles for that.`);
      civ.settle(planet);
      col.shieldUsed = civ.dayKey();
      inv.status = 'done'; inv.cancelled = true; inv.hitAt = civ.now();
      civ.standDown(inv);
      civ.logTo(key, '🫧', `Emergency Shield! The ${civ.FACTIONS[inv.faction].name} turned away from ${planet.name}.`, true);
      civ.broadcast(`🫧 ${planet.name} raised an Emergency Shield and the ${civ.FACTIONS[inv.faction].name} turned away.`, me.name);
      for (const k of Object.keys(civ.world.players)) civ.notify(k, 'civ', { kind: 'player' });
      civ.save();
      return ok(key, planet, { bubbles: left });
    }
    case 'petpost': { // the pet lives in one colony and helps out there
      if (!civ.on(6)) return civ.err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (civ.petHome(key) === planet.id) return civ.err('Your pet already lives here.');
      const wait = (me.petMoved || 0) + civ.CFG.petMoveHours * civ.H / civ.CFG.speed - civ.now();
      if (wait > 0) return civ.err(`Your pet just moved. Wait ${Math.ceil(wait / 60000)} more minutes.`);
      civ.settleAll();
      me.petAt = planet.id; me.petMoved = civ.now();
      civ.logTo(key, '🐾', `Your pet moved to ${planet.name}.`);
      civ.save();
      return ok(key, planet);
    }
    case 'pledge': { // the galaxy project: resources (weighted like the Lantern drive) or Bubbles
      if (!civ.on(7)) return civ.err('Unknown request.');
      if (!me.home) return civ.err('Found your colony first.');
      if (!civ.PROJECTS[civ.project().i]) return civ.err('Every galaxy project is finished.');
      const give = civ.cleanAmt(body.give), bub = Math.floor(Number(body.bubbles) || 0);
      if (give === null || bub < 0 || bub > 10000) return civ.err('Those amounts don’t look right.');
      for (const k of Object.keys(give)) if (!civ.EV_POINTS[k]) return civ.err(`The project can’t use ${civ.RES[k].name}.`);
      if (!Object.keys(give).length && !bub) return civ.err('Pick something to give.');
      if (!civ.canPay(me.res, give)) return civ.err(`You need ${civ.shortBy(me.res, give)} more.`);
      const room = civ.pledgeLeft(me), g = civ.trimPledge(give, bub, room);
      if (room < 1) return civ.err(`You’ve given all ${civ.CFG.projectDayPoints} project points you can today. Thank you! The builders will be ready for more tomorrow.`);
      if (!g.pts) return civ.err(`Only ${Math.floor(room)} more project points fit today, and one of those is worth more than that. Try something smaller, or come back tomorrow.`);
      let left;
      if (g.bub) { left = civ.spend(key, g.bub); if (left === false) return civ.err(`You need 🫧 ${g.bub} Bubbles for that.`); }
      civ.pay(me.res, g.give);
      me.pledged = { day: civ.dayKey(), n: civ.pledgedToday(me) + g.pts };
      civ.pledgePoints(key, g.pts);
      civ.save();
      const trimmed = g.bub < bub || Object.keys(give).some(k => (g.give[k] || 0) < give[k]);
      return ok(key, null, { points: g.pts, gave: g.give, gaveBubbles: g.bub, trimmed, leftToday: civ.pledgeLeft(me), hub: civ.hubView(key), ...(g.bub ? { bubbles: left } : {}) });
    }

    // ----- social -----
    case 'hub': return ok(key, null, { hub: civ.hubView(key) });
    case 'tutorial': {
      const ch = String(body.chapter || ''), reward = civ.get(civ.TUTORIAL, ch);
      if (!reward) return civ.err('Unknown tutorial chapter.');
      if (me.tut.includes(ch)) return ok(key, null, { got: null });
      me.tut.push(ch);
      civ.gain(me.res, reward);
      civ.save();
      return ok(key, null, { got: reward });
    }
    case 'daily': {
      if (!me.home) return civ.err('Found your colony first.');
      const today = civ.dayKey();
      if (me.daily && me.daily.day === today) return civ.err('You already opened today’s crate. Come back tomorrow!');
      const streak = civ.nextStreak(me), got = civ.dailyReward(streak, civ.growOf(key));
      me.daily = { day: today, streak };
      civ.gain(me.res, got);
      civ.save();
      return ok(key, null, { got, streak, hub: civ.hubView(key) });
    }
    case 'first': { // the first-day path is done
      const why = civ.firstClaim(key);
      if (why) return civ.err(why);
      civ.save();
      return ok(key, null, { got: civ.CFG.first38.loot, bubbles: civ.CFG.first38.bubbles, hub: civ.hubView(key) });
    }
    case 'quest': {
      const q = civ.QUESTS.find(x => x.id === String(body.quest || ''));
      if (!q) return civ.err('Unknown goal.');
      if (me.quests.includes(q.id)) return civ.err('You already claimed that one.');
      if (!q.test(me)) return civ.err('Not done yet!');
      me.quests.push(q.id);
      civ.gain(me.res, q.reward);
      if (q.bubbles) civ.award(key, q.bubbles);
      civ.save();
      return ok(key, null, { got: q.reward, bubbles: q.bubbles || 0, hub: civ.hubView(key) });
    }
    case 'cheer': {
      planet = civ.get(civ.world.planets, body.planet);
      if (!planet || !planet.colony) return civ.err('That colony doesn’t exist.', 404);
      const col = planet.colony;
      if (col.owner === key) return civ.err('You can’t cheer for your own colony (but it’s very nice).');
      const today = civ.dayKey();
      for (const [k, d] of Object.entries(me.cheered)) if (d !== today) delete me.cheered[k];
      if (me.cheered[planet.id] === today) return civ.err('You already cheered here today. Come back tomorrow!');
      me.cheered[planet.id] = today;
      civ.settle(planet);
      const mine = civ.on(37) ? {} : { food: 15, science: 5 }, theirs = civ.on(37) ? {} : { food: 25, energy: 15 }; // stage 37: a boost instead of gifts
      civ.gain(me.res, mine);
      const owner = civ.world.players[col.owner];
      if (owner) civ.gain(owner.res, theirs);
      col.cheers = (col.cheers || 0) + 1;
      if (civ.on(37)) col.cheerUp = { until: civ.now() + civ.CFG.cheer37.hours * civ.H, by: [...new Set([...(civ.cheersOn(col) ? col.cheerUp.by || [] : []), me.name])].slice(-5) };
      civ.st(me).cheers++;
      civ.logTo(col.owner, '💖', civ.on(37) ? `${me.name} cheered for ${planet.name}! It makes ${Math.round(100 * civ.CFG.cheer37.plus)}% more for ${civ.CFG.cheer37.hours} hours.` : `${me.name} visited ${planet.name} and cheered for your colonists! They left ${civ.amtText(theirs)}.`);
      civ.save();
      return ok(key, planet, { got: mine });
    }
    case 'visit': { // your president lands on a friend's colony: one encounter per colony per day
      planet = civ.get(civ.world.planets, body.planet);
      if (!planet || !planet.colony) return civ.err('That colony doesn’t exist.', 404);
      const col = planet.colony;
      if (col.owner === key) return civ.err('That’s your own colony: you live here!');
      const today = civ.dayKey();
      me.visits = me.visits || {};
      for (const [k, v] of Object.entries(me.visits)) if (!v || v.day !== today) delete me.visits[k];
      let v = me.visits[planet.id];
      if (!v) {
        v = me.visits[planet.id] = { day: today, greeted: false };
        civ.settle(planet);
        const owner = civ.world.players[col.owner], tip = civ.growAmt({ money: civ.CFG.visit.hostMoney }, civ.growOf(col.owner));
        if (owner) civ.gain(owner.res, tip);
        civ.st(me).visits = (civ.st(me).visits || 0) + 1;
        civ.logTo(col.owner, '🎩', `President ${me.name} came for a walk around ${planet.name} and waved at your colonists. Tourists spend money: ${civ.amtText(tip)}.`);
        civ.save();
      }
      return { me: civ.playerView(key), visit: civ.visitView(me, planet.id) };
    }
    case 'walk': { // where your president is on a friend's colony, so the owner and other visitors see you walk
      planet = civ.get(civ.world.planets, body.planet);
      if (!planet || !planet.colony) return civ.err('That colony doesn’t exist.', 404);
      const pid = planet.id;
      if (planet.colony.owner === key && !body.leave) civ.lastAt[key] = pid; // presidents are in one place: where you last walked at home
      if (body.leave) { if (civ.walkers[pid]) delete civ.walkers[pid][key]; }
      else {
        const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
        for (const [id, m] of Object.entries(civ.walkers)) if (id !== pid && m[key]) { delete m[key]; civ.pushWalkers(id); } // you can only be in one place
        (civ.walkers[pid] = civ.walkers[pid] || {})[key] = { name: me.name, pres: civ.presOf(me), f: civ.round(num(body.f, 0, 1), 4), d: Math.round(num(body.d, 0, 240)), wave: body.wave ? 1 : 0, t: civ.now() };
      }
      civ.pushWalkers(pid, key);
      return { ok: true };
    }
    case 'emote': { // presidents on the same colony: say something, flirt, or a (harmless) slap. Shown live to everyone there.
      planet = civ.get(civ.world.planets, body.planet);
      if (!planet || !planet.colony) return civ.err('That colony doesn’t exist.', 404);
      const pid = planet.id, owner = planet.colony.owner, here = k => k === owner || !!civ.walkersAt(pid).find(w => w.id === k);
      if (!here(key)) return civ.err('Walk around that colony first.');
      const kind = ['say', 'flirt', 'slap'].includes(body.kind) ? body.kind : null;
      if (!kind) return civ.err('Say, flirt or slap?');
      const to = body.to ? String(body.to) : null;
      if (kind !== 'say' && (!to || to === key || !here(to))) return civ.err('Walk up to another president first.');
      const text = kind === 'say' ? civ.clean(body.text, 60) : '';
      if (kind === 'say' && !text) return civ.err('Say something!');
      const t = civ.now();
      if (t - (civ.emoteAt[key] || 0) < 100) return { ok: true }; // only a flood guard: talk, flirt and slap as much as you like
      civ.emoteAt[key] = t;
      const who = new Set([owner, ...civ.walkersAt(pid).map(w => w.id)]);
      for (const k of who) civ.notify(k, 'civ', { kind: 'pact', planet: pid, act: kind, from: k === key ? 'me' : key, fromName: me.name, to: to && (k === to ? 'me' : to), text });
      return { ok: true };
    }
    case 'greet': { // the Handshake button next to a friend's president: Money, once per president every greetEveryH hours
      planet = civ.get(civ.world.planets, body.planet);
      const v = planet && (me.visits || {})[planet.id];
      if (!v || v.day !== civ.dayKey()) return civ.err('Start a visit first.');
      const host = planet.colony.owner, t = civ.now(), K = civ.CFG.visit;
      if (!civ.on(24)) { // the old handshake: walking up, greetShare of an hour, once per colony and president a day
        if (v.greeted) return civ.err('You already said hello here today.');
        v.greeted = true;
        const today = civ.dayKey();
        if (!me.visitPay || me.visitPay.day !== today) me.visitPay = { day: today, got: 0, from: [] };
        me.visitPay.from = me.visitPay.from || [];
        const first = !me.visitPay.from.includes(host), money = first ? Math.max(1, Math.round(civ.moneyPerHour(host) * K.greetShare)) : 0, got = money ? { money } : {};
        if (first) me.visitPay.from.push(host);
        me.visitPay.got += money; civ.gain(me.res, got); civ.save();
        return { me: civ.playerView(key), visit: civ.visitView(me, planet.id), got };
      }
      me.shakes = me.shakes || {};
      const next = (me.shakes[host] || 0) + K.greetEveryH * civ.H;
      if (t < next) return civ.err(`You already shook hands with President ${civ.world.players[host].name}. Again in ${Math.ceil((next - t) / civ.H)} h.`);
      const money = Math.max(K.greetMin, Math.min(K.greetMax, Math.round(civ.moneyPerHour(host) * K.greetHours))), got = { money };
      me.shakes[host] = t; v.greeted = true;
      const today = civ.dayKey();
      if (!me.visitPay || me.visitPay.day !== today) me.visitPay = { day: today, got: 0, from: [] };
      me.visitPay.got += money;
      civ.gain(me.res, got);
      civ.save();
      return { me: civ.playerView(key), visit: civ.visitView(me, planet.id), got };
    }
    case 'tradeoffer': {
      if (!me.home) return civ.err('Found your colony first.');
      const give = civ.cleanAmt(body.give), want = civ.cleanAmt(body.want);
      if (give === null || want === null) return civ.err('Those amounts don’t look right.');
      if (!Object.keys(give).length) return civ.err('Pick something to give.');
      const toKey = civ.clean(body.to, 24).toLowerCase();
      let to = null;
      if (toKey) {
        to = civ.get(civ.world.players, toKey);
        if (!to || !to.home) return civ.err('That player doesn’t have a colony yet.');
        if (toKey === key) return civ.err('You can’t trade with yourself.');
      }
      if (!civ.canPay(me.res, give)) return civ.err(`You need ${civ.shortBy(me.res, give)} more.`);
      const t0 = civ.now();
      if (!Object.keys(want).length) { // a gift
        if (!to) return civ.err('Ask for something in return, or pick a friend to gift it to.');
        const today = civ.dayKey(t0);
        if (!me.gifts || me.gifts.day !== today) me.gifts = { day: today, n: 0 };
        if (me.gifts.n >= civ.CFG.giftsPerDay) return civ.err(`You can send ${civ.CFG.giftsPerDay} gifts a day. Try again tomorrow!`);
        me.gifts.n++;
        civ.pay(me.res, give); civ.gain(to.res, give);
        civ.st(me).trades++;
        civ.logTo(toKey, '🎁', `${me.name} sent you a gift: ${civ.amtText(give)}!`, true);
        civ.logTo(key, '🎁', `You sent ${to.name} ${civ.amtText(give)}.`);
        civ.save();
        return ok(key, null, { gift: true });
      }
      if (civ.world.trades.filter(tr => tr.from === key).length >= civ.CFG.maxTrades) return civ.err(`You can have ${civ.CFG.maxTrades} open offers at a time.`);
      civ.pay(me.res, give); // held until someone accepts or it's cancelled
      civ.world.nextTrade = (civ.world.nextTrade || 0) + 1;
      const tr = { id: 't' + civ.world.nextTrade, from: key, fromName: me.name, to: toKey || null, toName: to ? to.name : null, give, want, note: civ.clean(body.note, 60), made: t0, expires: t0 + civ.CFG.tradeHours * civ.H };
      civ.world.trades.push(tr);
      if (to) civ.logTo(toKey, '🤝', `${me.name} offered you a trade: ${civ.amtText(give)} for ${civ.amtText(want)}. Open the 🌟 Hub to answer.`, true);
      else for (const k of civ.activePlayers()) if (k !== key) civ.notify(k, 'civ', { kind: 'trades' });
      civ.save();
      return ok(key, null, { trade: civ.tradeView(tr, key) });
    }
    case 'tradeaccept': {
      const i = civ.world.trades.findIndex(x => x.id === String(body.trade || ''));
      if (i < 0) return civ.err('That offer is gone. Someone may have taken it already.', 404);
      const tr = civ.world.trades[i];
      if (tr.from === key) return civ.err('That’s your own offer.');
      if (tr.to && tr.to !== key) return civ.err('That offer is for someone else.', 403);
      if (!civ.canPay(me.res, tr.want)) return civ.err(`You need ${civ.shortBy(me.res, tr.want)} more.`);
      const seller = civ.world.players[tr.from];
      civ.world.trades.splice(i, 1);
      civ.pay(me.res, tr.want); civ.gain(me.res, tr.give);
      if (seller) { civ.gain(seller.res, tr.want); civ.st(seller).trades++; }
      civ.st(me).trades++;
      civ.logTo(tr.from, '🤝', `${me.name} took your trade! You got ${civ.amtText(tr.want)}.`, true);
      civ.logTo(key, '🤝', `Trade done with ${tr.fromName}: you got ${civ.amtText(tr.give)}.`);
      civ.save();
      return ok(key, null, { got: tr.give });
    }
    case 'logistics': { // every colony's output per hour, storage, and contract flows
      const rateOf = k2 => { const out = {}; for (const id of (civ.world.players[k2] || {}).colonies || []) { const pl = civ.world.planets[id]; if (pl && pl.colony) for (const [r, v] of Object.entries(civ.derive(pl).rates)) out[r] = (out[r] || 0) + v; } return out; };
      const cols = me.colonies.map(id => civ.world.planets[id]).filter(pl => pl && pl.colony).map(pl => {
        civ.settle(pl); const d = civ.derive(pl);
        return { id: pl.id, name: pl.name, type: pl.type, pop: Math.floor(pl.colony.pop), rates: d.rates, buf: pl.colony.buf, caps: d.caps };
      });
      const t = civ.now(), run = c => c.status === 'active' && c.end > t;
      const flows = civ.world.contracts.filter(c => run(c) && (c.buyer === key || c.seller === key)).map(c => {
        const theirs = rateOf(c.seller)[c.res] || 0;
        return { id: c.id, res: c.res, share: c.share, out: c.seller === key, other: c.seller === key ? c.buyerName : c.sellerName, perHour: civ.round(theirs * c.share / 100, 2), started: t >= c.taxFrom, taxFrom: c.taxFrom, end: c.end };
      });
      return { me: civ.playerView(key), logistics: { colonies: cols, flows } };
    }
    case 'contractoffer': { // "I pay this now for share% of your <res> production for N hours"
      if (!me.home) return civ.err('Found your colony first.');
      const payAmt = civ.cleanAmt(body.pay);
      if (!payAmt || !Object.keys(payAmt).length) return civ.err('Pick what you pay upfront.');
      const res = String(body.res || ''), share = Math.floor(Number(body.share)), hours = Math.floor(Number(body.hours));
      if (!civ.has(civ.RES, res) || civ.RES[res].mat) return civ.err('Pick a resource.');
      if (!(share >= civ.CFG.contractMinShare && share <= civ.CFG.contractMaxShare)) return civ.err(`The share must be ${civ.CFG.contractMinShare}–${civ.CFG.contractMaxShare}%.`);
      if (!(hours >= civ.CFG.contractMinHours && hours <= civ.CFG.contractMaxHours)) return civ.err(`The contract must last ${civ.CFG.contractMinHours}–${civ.CFG.contractMaxHours} hours.`);
      const toKey = civ.clean(body.to, 24).toLowerCase();
      let to = null;
      if (toKey) {
        to = civ.get(civ.world.players, toKey);
        if (!to || !to.home) return civ.err('That player doesn’t have a colony yet.');
        if (toKey === key) return civ.err('You can’t make a contract with yourself.');
      }
      if (civ.world.contracts.filter(c => c.status === 'open' && c.buyer === key).length >= civ.CFG.maxTrades) return civ.err(`You can have ${civ.CFG.maxTrades} open contract offers at a time.`);
      if (!civ.canPay(me.res, payAmt)) return civ.err(`You need ${civ.shortBy(me.res, payAmt)} more.`);
      civ.pay(me.res, payAmt); // held until accepted or cancelled
      const t0 = civ.now();
      civ.world.nextTrade = (civ.world.nextTrade || 0) + 1;
      const c = { id: 'k' + civ.world.nextTrade, buyer: key, buyerName: me.name, to: toKey || null, toName: to ? to.name : null, pay: payAmt, res, share, hours, status: 'open', made: t0, expires: t0 + civ.CFG.tradeHours * civ.H, got: 0 };
      civ.world.contracts.push(c);
      if (to) civ.logTo(toKey, '📜', `${me.name} offers ${civ.amtText(payAmt)} now for ${share}% of your ${civ.RES[res].name} for ${hours}h. Open the 🌟 Hub > Trade to answer.`, true);
      else for (const k of civ.activePlayers()) if (k !== key) civ.notify(k, 'civ', { kind: 'trades' });
      civ.save();
      return ok(key, null, { contract: civ.contractView(c, key) });
    }
    case 'contractaccept': {
      const c = civ.world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'open');
      if (!c) return civ.err('That contract is gone. Someone may have taken it already.', 404);
      if (c.buyer === key) return civ.err('That’s your own contract.');
      if (c.to && c.to !== key) return civ.err('That contract is for someone else.', 403);
      if (!me.home) return civ.err('Found your colony first.');
      if (civ.soldShare(key, c.res) + c.share > civ.CFG.contractMaxTotal) return civ.err(`You can sell at most ${civ.CFG.contractMaxTotal}% of your ${civ.RES[c.res].name} at once (${civ.soldShare(key, c.res)}% sold now).`);
      civ.settlePlayer(key); // production before now stays all yours
      const t0 = civ.now();
      Object.assign(c, { status: 'active', seller: key, sellerName: me.name, start: t0, taxFrom: t0 + Math.round(civ.CFG.contractGraceMin * 60000 / civ.CFG.speed), end: t0 + Math.round(civ.CFG.contractGraceMin * 60000 / civ.CFG.speed) + Math.round(c.hours * civ.H / civ.CFG.speed) });
      civ.gain(me.res, c.pay);
      civ.st(me).trades++; if (civ.world.players[c.buyer]) civ.st(civ.world.players[c.buyer]).trades++;
      civ.logTo(c.buyer, '📜', `${me.name} signed your contract: you get ${c.share}% of their ${civ.RES[c.res].name} for ${c.hours}h, starting in ${civ.CFG.contractGraceMin} minutes.`, true);
      civ.logTo(key, '📜', `Contract signed with ${c.buyerName}: you got ${civ.amtText(c.pay)}. In ${civ.CFG.contractGraceMin} minutes ${c.share}% of your ${civ.RES[c.res].name} goes to them for ${c.hours}h.`);
      civ.save();
      return ok(key, null, { got: c.pay });
    }
    case 'contractcancelask': { // the signer asks the contract's creator to end it early
      const c = civ.world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'active');
      if (!c) return civ.err('That contract isn’t running.', 404);
      if (c.seller !== key) return civ.err('Only the player who signed it can ask to cancel.', 403);
      if (c.cancelReq) return civ.err('You already asked. Waiting for ' + c.buyerName + '.');
      c.cancelReq = { at: civ.now() };
      civ.logTo(c.buyer, '📜', `${me.name} asks to cancel your contract (${c.share}% of their ${civ.RES[c.res].name}). Agree or refuse in 🌟 Hub > Trade.`, true);
      civ.save();
      return ok(key, null);
    }
    case 'contractcancelanswer': { // the creator agrees (contract ends now: no more payments, nothing refunded) or refuses
      const c = civ.world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'active');
      if (!c) return civ.err('That contract isn’t running.', 404);
      if (c.buyer !== key) return civ.err('Only the player who made the contract can answer.', 403);
      if (!c.cancelReq) return civ.err('Nobody asked to cancel it.');
      c.cancelReq = null;
      if (!body.agree) {
        civ.logTo(c.seller, '📜', `${me.name} refused to cancel the contract. It keeps running.`, true);
        civ.save();
        return ok(key, null, { agreed: false });
      }
      const t = civ.now(), sp = civ.world.players[c.seller];
      if (sp && c.taxFrom <= t) for (const id of sp.colonies) if (civ.world.planets[id] && civ.world.planets[id].colony) civ.settle(civ.world.planets[id], Math.min(t, c.end)); // share owed up to now
      c.end = t; c.status = 'done'; c.cancelled = true;
      civ.world.contracts.splice(civ.world.contracts.indexOf(c), 1); // cancelled: gone from the list at once (both sides get a log line)
      civ.logTo(c.seller, '📜', `${me.name} agreed: the contract is cancelled. No more ${civ.RES[c.res].name} goes to them; what was already paid stays paid.`, true);
      civ.logTo(key, '📜', `Contract with ${c.sellerName} cancelled. You got ${Math.floor(c.got || 0)} ${civ.RES[c.res].name} in total; no refunds.`);
      civ.save();
      return ok(key, null, { agreed: true });
    }
    case 'contractcancel': {
      const c = civ.world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'open');
      if (!c) return civ.err('That contract offer is gone.', 404);
      if (c.buyer !== key) return civ.err('That isn’t your contract.', 403);
      civ.world.contracts.splice(civ.world.contracts.indexOf(c), 1);
      civ.gain(me.res, c.pay);
      civ.save();
      return ok(key, null, { refunded: c.pay });
    }
    case 'tradecancel': {
      const i = civ.world.trades.findIndex(x => x.id === String(body.trade || ''));
      if (i < 0) return civ.err('That offer is gone.', 404);
      const tr = civ.world.trades[i];
      if (tr.from !== key) return civ.err('That isn’t your offer.', 403);
      civ.world.trades.splice(i, 1);
      civ.gain(me.res, tr.give);
      civ.save();
      return ok(key, null, { refunded: tr.give });
    }
    case 'eventgive': {
      const ev = civ.activeEvent();
      if (!ev || ev.kind !== 'drive') return civ.err('There’s no donation drive right now.');
      const give = civ.cleanAmt(body.give);
      if (give === null) return civ.err('Those amounts don’t look right.');
      if (!Object.keys(give).length) return civ.err('Pick something to give.');
      if (!civ.canPay(me.res, give)) return civ.err(`You need ${civ.shortBy(me.res, give)} more.`);
      civ.pay(me.res, give);
      const pts = Object.entries(give).reduce((a, [k, v]) => a + v * (civ.EV_POINTS[k] || 1), 0);
      ev.progress += pts;
      ev.contrib[key] = (ev.contrib[key] || 0) + pts;
      if (ev.progress >= ev.goal) civ.finishEvent(true);
      else for (const k of civ.activePlayers()) civ.notify(k, 'civ', { kind: 'eventprogress', progress: Math.floor(ev.progress), goal: ev.goal });
      civ.save();
      return ok(key, null, { points: pts, hub: civ.hubView(key) });
    }
    case 'eventattack': {
      const ev = civ.activeEvent();
      if (!ev || ev.kind !== 'mothership') return civ.err('There’s no mothership to strike right now.');
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [];
      const m = civ.mods(me), t0 = civ.now(), ships = [];
      for (const id of new Set(ids)) {
        const s = me.ships.find(x => x.id === id);
        if (!s) return civ.err('That ship isn’t in your fleet.', 404);
        if (!civ.SHIPS[s.cls].combat) return civ.err(`${s.name} isn’t a fighting ship.`);
        if (s.mission) return civ.err(`${s.name} is busy.`);
        if (s.hp <= 0) return civ.err(`${s.name} needs repairs first.`);
        if (ev.attacked.includes(key + ':' + s.id)) return civ.err(`${s.name} already had a go at this mothership.`);
        ships.push(s);
      }
      if (!ships.length) return civ.err('Pick at least one fighting ship.');
      let dealt = 0;
      for (const s of ships) {
        const sst = civ.shipStats(s, m);
        dealt += Math.round(sst.power * (0.85 + civ.rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp));
        s.hp = Math.max(0, Math.round(s.hp - sst.maxHp * (0.15 + civ.rand() * 0.15)));
        s.hpT = t0;
        s.mission = { type: 'event', from: s.at, to: s.at, depart: t0, arrive: t0, arrived: true, leave: t0, back: t0 + Math.round(civ.CFG.eventAwayMin * 60000 / civ.CFG.speed) };
        ev.attacked.push(key + ':' + s.id);
      }
      ev.progress += dealt;
      ev.contrib[key] = (ev.contrib[key] || 0) + dealt;
      civ.logTo(key, '🛸', `Your ships hit the Harrower Mothership for ${dealt} damage. They’ll be back in ${civ.CFG.eventAwayMin} minutes.`);
      if (ev.progress >= ev.goal) civ.finishEvent(true);
      else for (const k of civ.activePlayers()) civ.notify(k, 'civ', { kind: 'eventprogress', progress: Math.floor(ev.progress), goal: ev.goal });
      civ.save();
      return ok(key, null, { dealt, hub: civ.hubView(key) });
    }
    case 'shopbuy': {
      const id = String(body.item || ''), it = civ.get(civ.COSMETICS, id);
      if (!it || !it.price) return civ.err('That isn’t in the shop.');
      if (me.cosmetics.includes(id)) return civ.err('You already have that one.');
      const left = civ.spend(key, it.price);
      if (left === false) return civ.err(`You need 🫧 ${it.price} Bubbles for that.`);
      me.cosmetics.push(id);
      civ.logTo(key, '🛍️', `You bought ${it.name}! Use it from ${it.kind === 'paint' ? 'the 🛸 Hangar' : 'your colony’s Overview'}.`);
      civ.save();
      return ok(key, null, { item: id, bubbles: left });
    }
    case 'hat':
    case 'flag': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const v = String(body[t] || '');
      if (v && !me.cosmetics.includes(`${t}:${v}`)) return civ.err('You don’t have that one yet. Find it in the 🌟 Hub shop.');
      planet.colony[t] = v || null;
      civ.save();
      return ok(key, planet);
    }
    default: return civ.err('Unknown request.');
  }
}

// Names of a player's colonies, for the pet's adventure stories.
function colonyNames(key) {
  const p = civ.world && civ.world.players[key];
  return p ? (p.colonies || []).map(id => civ.world.planets[id]).filter(x => x && x.name).map(x => x.name) : [];
}
// A short summary for Get Info.
function summary(key) {
  const p = civ.world && civ.world.players[key];
  if (!p || !p.home) return null;
  const home = civ.world.planets[p.home];
  if (!home || !home.colony) return null;
  civ.settle(home);
  const d = civ.derive(home);
  return { planet: home.id, name: home.name, type: home.type, hab: d.habTotal, tier: d.tier, pop: Math.floor(home.colony.pop), colonies: p.colonies.length, ships: (p.ships || []).length, trophies: Object.keys(p.trophies || {}).length };
}

// Every 30 s: battles, finished research/ships/missions, constructions, ripe crops, and new invasions.
function tick() {
  if (!civ.world) return;
  const t = civ.now();
  let changed = civ.resolveDue(t);
  if (civ.exTick(t)) changed = true;
  for (const [key, p] of Object.entries(civ.world.players)) {
    const due = (p.research && p.research.done <= t) || (p.yard && p.yard.done <= t) || (p.ships || []).some(s => s.mission && ((!s.mission.arrived && s.mission.arrive <= t) || (s.mission.back && s.mission.back <= t))) || (p.moves || []).some(m => m.arrive <= t);
    if (due) { civ.settlePlayer(key, t); changed = true; civ.notify(key, 'civ', { kind: 'player' }); }
  }
  for (const p of Object.values(civ.world.planets)) {
    const col = p.colony;
    if (!col) continue;
    if (civ.roleDue(col, t)) { civ.settle(p, t); changed = true; civ.notify(col.owner, 'civ', { kind: 'colony', planet: p.id }); }
    if (col.buildings.some(b => b.done && b.done <= t)) { civ.settle(p, t); changed = true; civ.notify(col.owner, 'civ', { kind: 'colony', planet: p.id }); }
    const ready = col.plots.filter(x => x.crop && x.ready <= t).length;
    if (ready && ready > (col.notifiedReady || 0)) {
      col.notifiedReady = ready; changed = true;
      civ.notify(col.owner, 'civ', { kind: 'crops', planet: p.id, name: p.name, ready });
    }
    if (civ.on(4) && ready && !col.farmUp.includes('replant')) { // halfway through the window: one reminder per batch
      const old = col.plots.filter(x => x.crop && x.ready <= t && t >= (Math.max(x.ready, civ.since(4)) + civ.wiltAt(p, x)) / 2).length;
      if (old > (col.wiltWarned || 0)) { col.wiltWarned = old; changed = true; civ.notify(col.owner, 'civ', { kind: 'wilt', planet: p.id, name: p.name, n: old }); }
    } else if (!ready) col.wiltWarned = 0;
    // maybe some aliens show up
    const owner = civ.world.players[col.owner];
    if (owner && civ.devOf(col) >= civ.CFG.invasionMinDev && t - col.founded >= civ.CFG.invasionGraceHours * civ.H / civ.CFG.speed && t - (col.lastInv || 0) >= (!civ.on(2) ? civ.CFG.before.invasionCooldownHours : t - (owner.seen || 0) >= civ.CFG.mercyHours * civ.H ? civ.CFG.absentCooldownHours : civ.CFG.invasionCooldownHours) * civ.H / civ.CFG.speed
      && t - (owner.seen || 0) < (civ.on(2) ? civ.CFG.absentMaxDays : civ.CFG.invasionActiveDays) * 24 * civ.H && t - (owner.made || 0) >= civ.CFG.newPlayerShieldHours * civ.H / civ.CFG.speed && t >= (col.calmTo || 0) && !civ.activeInvasion(p.id)) {
      const chance = (30 * civ.CFG.speed) / ((civ.on(2) ? civ.CFG : civ.CFG.before).invasionHours * 3600) * (1 + (civ.mods(owner).invFreq || 0));
      if (civ.rand() < chance) { civ.spawnInvasion(civ.drawnTo(p), null, p); changed = true; }
    }
  }
  // old trade offers go back to their owners
  for (const tr of [...civ.world.trades]) if (tr.expires <= t) {
    civ.world.trades.splice(civ.world.trades.indexOf(tr), 1);
    const p = civ.world.players[tr.from];
    if (p) { civ.gain(p.res, tr.give); civ.logTo(tr.from, '🤝', `Nobody took your trade offer, so ${civ.amtText(tr.give)} came back to you.`); }
    changed = true;
  }
  // contracts: unsigned offers go back; running ones pay out as the seller's colonies settle, and end on time
  for (const c of [...civ.world.contracts]) {
    if (c.status === 'open' && c.expires <= t) {
      civ.world.contracts.splice(civ.world.contracts.indexOf(c), 1);
      const p = civ.world.players[c.buyer];
      if (p) { civ.gain(p.res, c.pay); civ.logTo(c.buyer, '📜', `Nobody signed your contract, so ${civ.amtText(c.pay)} came back to you.`); }
      changed = true;
    } else if (c.status === 'active' && c.taxFrom <= t) {
      const sp = civ.world.players[c.seller];
      if (sp) for (const id of sp.colonies) if (civ.world.planets[id] && civ.world.planets[id].colony) civ.settle(civ.world.planets[id], Math.min(t, c.end));
      if (c.end <= t) {
        c.status = 'done';
        civ.logTo(c.buyer, '📜', `Your contract with ${c.sellerName} ended. You got ${Math.floor(c.got)} ${civ.RES[c.res].name} in total.`);
        civ.logTo(c.seller, '📜', `Your contract with ${c.buyerName} ended. Your ${civ.RES[c.res].name} is all yours again.`);
      }
      changed = true;
    }
  }
  civ.world.contracts = civ.world.contracts.filter(c => c.status !== 'done' || (!c.cancelled && !(c.seen && c.seen[c.buyer] && c.seen[c.seller]) && t - c.end < 24 * civ.H)); // ended: kept until both sides saw it (a day at most); cancelled: gone
  if (civ.expTick(t)) changed = true;
  if (civ.on(10) && civ.settleMeals(Object.keys(civ.world.players), t)) changed = true;
  if (civ.world.nest && civ.world.nest.end <= t) { // the nest moved on, or the wreck drifted apart
    const n = civ.world.nest; civ.world.nest = null; changed = true;
    if (!n.dead) for (const k of Object.keys(n.by)) if (civ.world.players[k]) civ.logTo(k, '👾', `The ${civ.FACTIONS[n.faction].name} moved their nest before it fell. Next time, bring more ships.`);
    for (const k of civ.activePlayers(t)) civ.notify(k, 'civ', { kind: 'nest' });
  }
  if (civ.arkTick(t)) changed = true; // stage 14: the Hive Ark
  // galaxy events
  if (civ.world.event && civ.world.event.status === 'on' && civ.world.event.end <= t) { civ.finishEvent(civ.world.event.progress >= civ.world.event.goal && civ.EVENTS[civ.world.event.kind].coop); changed = true; }
  if (!civ.world.nextEventAt) { civ.world.nextEventAt = t + Math.round(civ.CFG.eventFirstMin * 60000 / civ.CFG.speed); changed = true; }
  if (!civ.activeEvent(t) && t >= civ.world.nextEventAt) {
    if (civ.activePlayers(t).length) {
      const kinds = Object.keys(civ.EVENTS).filter(k => !civ.world.lastEvent || k !== civ.world.lastEvent.kind);
      civ.startEvent(kinds[Math.floor(civ.rand() * kinds.length)]);
    } else civ.world.nextEventAt = t + civ.H;
    changed = true;
  }
  if (civ.crewTick(t)) changed = true;
  if (changed) civ.save();
}

civ.tickTimer = null;
function init({ dataDir, notify: n, broadcast: b, award: a, spend: sp, petOf: po, isAdmin: ia, resetBubbles: rb, store: stl } = {}) {
  if (stl) civ.store = stl;
  if (dataDir) civ.DATA_DIR = dataDir;
  if (n) civ.notify = n;
  if (b) civ.broadcast = (text, who) => { civ.addNews(who ? `${who}: ${text}` : text); b(text, who); };
  if (a) civ.award = a;
  if (sp) civ.spend = sp;
  if (po) civ.petOf = po;
  if (ia) civ.isAdmin = ia;
  if (rb) civ.resetBubbles = rb;
  civ.load();
  clearInterval(civ.tickTimer);
  civ.tickTimer = setInterval(tick, 30000);
  civ.tickTimer.unref();
}


Object.assign(civ, {
  techCost, shipUpgradeCost, techMs,
});

module.exports = { dayLine: t => civ.dayLine(t), _crewTick: t => civ.crewTick(t), _coMoves: civ.coMoves, _coDay: civ.coDay, _coLeft: civ.coLeft, _coInit: civ.coInit, _mkTake: civ.mkTake, _backBoost: civ.backBoost, _upkeepDay: t => civ.upkeepDay(t), _upCost: civ.upCost, _devOf: civ.devOf, _folk: pl => civ.syncFolk(pl), _shipBase: civ.shipBase, _mods: civ.mods, _bizTakes: civ.bizTakes, _mkStep: civ.mkStep, _exRaid: civ.exRaid, _mkInit: civ.mkInit, _tripCost: civ.tripCost, _goodsPrice: civ.goodsPrice, _buildCost: civ.buildCost, _odds: civ.raidOdds, init, api, flush: civ.flush, summary, colonyNames, tick, _world: () => civ.world, _cfg: civ.CFG, _factions: civ.FACTIONS, _defense: civ.defensePower, _attack: civ.attackPower, _derive: civ.derive, _settle: civ.settle, _spawn: (id, f) => civ.spawnInvasion(civ.world.planets[id], f), _setRand: f => { civ.rand = f || Math.random; }, _startEvent: k => civ.startEvent(k), _finishEvent: ok => civ.finishEvent(ok), _moneyPerHour: k => civ.moneyPerHour(k), _presLoc: k => civ.presLoc(k), _fleetPower: k => civ.fleetPower(civ.world.players[k]), _ships: civ.SHIPS, _patrol: k => civ.patrolWeek(k), _exch: () => civ.exch(), _exSettle: () => civ.exSettle(), _uniqTick: civ.uniqTick, _signal: civ.addSignal, _sets: civ.SETS };
