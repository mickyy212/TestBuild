// Star Colonies: expeditions, the museum, supply orders, bargain buys, the welcome-back card.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  homeward, expArrive, addReport, suppliesView, museum, signalsView, expView, recapView, expTick, recap, museumGift, orderTick, bargainTick, expDecide,
  bargainBuy, orderFill, addSignal,
});

// ---------- expeditions (stage 9) ----------
// Signals are for everyone, and each captain can go to each one once, so nobody has to race a friend.
// world.signals = [{ id, kind, lvl, x, y, end, by: { key: 1 } }]. world.expeditions = [{ id, sig, kind, lvl, x, y, lead, crew: { key: 1 }, arrive, here }].
// The ships of an expedition carry mission { type: 'exp', exp, xy }. They have no way back (back: null) until the lead chooses.
const expOf = id => (civ.on(9) && (civ.world.expeditions || []).find(x => x.id === id)) || null;
const expShips = (x, k) => (civ.world.players[k] ? civ.world.players[k].ships.filter(s => s.mission && s.mission.type === 'exp' && s.mission.exp === x.id) : []);
function homeward(s, t, extra = 0) { // turn round: the way back is as long as the way so far
  const ms = s.mission, out = Math.max(0, Math.min(t, ms.arrive) - ms.depart);
  ms.arrived = true; ms.arrive = Math.min(ms.arrive, t); ms.leave = t; ms.back = t + out + extra;
}
function skillsOf(s, m) {
  const a = civ.shipStats(s, m), fit = 0.5 + 0.5 * civ.clamp(s.hp / a.maxHp, 0, 1);
  return { fight: civ.round(a.power * fit, 1), haul: Math.round(a.cargo * fit), scout: civ.round(a.spd * (civ.SHIPS[s.cls].explore ? 2 : 1) * fit, 1) };
}
const expChance = (o, lvl, have, m) => (!o.skill ? 1 : civ.clamp(civ.CFG.expEven * have / civ.SKILLS[o.skill].need[lvl - 1] + (m.detect ? civ.CFG.expDetect : 0), civ.CFG.expMin, civ.CFG.expMax));
const expLoot = (o, lvl, m, f = 1) => civ.growAmt(civ.scaleAmt(o.loot, civ.CFG.expLevel[lvl - 1] * (1 + (m.exploreLoot || 0))), f);
const expOptions = kind => [...civ.SIGNALS[kind].options, civ.SAFE];
const expFly = (s, m, xy) => civ.travelMs(civ.dist(civ.world.planets[s.at], xy), civ.shipStats(s, m).spd * (1 + (m.exploreSpeed || 0)));
function addSignal(t = civ.now()) {
  const xs = civ.world.systems.map(s => s.x), ys = civ.world.systems.map(s => s.y), x0 = Math.min(...xs), y0 = Math.min(...ys), all = [...civ.world.systems, ...Object.values(civ.world.planets)];
  let best = null; // an open spot between the systems: the roomiest of a few tries
  for (let i = 0; i < 40; i++) {
    const q = { x: Math.round(x0 + civ.rand() * (Math.max(...xs) - x0)), y: Math.round(y0 + civ.rand() * (Math.max(...ys) - y0)) };
    q.room = Math.min(...all.map(p => civ.dist(p, q)), ...civ.world.signals.map(p => civ.dist(p, q) / 2));
    if (!best || q.room > best.room) best = q;
  }
  const kinds = Object.keys(civ.SIGNALS).filter(k => !civ.world.signals.some(s => s.kind === k)), kind = kinds[Math.floor(civ.rand() * kinds.length)] || 'wreck';
  const easy = civ.world.signals.some(s => s.lvl === 1 && s.end > t); // always one that a beginner can do
  const lvl = easy ? civ.pickW(civ.CFG.expStars.map((w, i) => [i + 1, w])) : 1, [a, b] = civ.CFG.signalHours;
  civ.world.nextSig = (civ.world.nextSig || 0) + 1;
  civ.world.signals.push({ id: 'g' + civ.world.nextSig, kind, lvl, x: best.x, y: best.y, end: t + Math.round((a + civ.rand() * (b - a)) * civ.H / civ.CFG.speed), by: {} });
  if (lvl === 3) civ.broadcast(`🛰️ A strong signal: ${civ.SIGNALS[kind].icon} ${civ.SIGNALS[kind].name} ★★★. Captains may want to team up for this one.`);
}
function expTick(t = civ.now()) { // signals come and go, and a captain who stays away gets the safe choice. True if anything changed
  if (!civ.on(9)) return false;
  civ.world.signals = civ.world.signals || []; civ.world.expeditions = civ.world.expeditions || [];
  let changed = false;
  for (const x of [...civ.world.expeditions]) if (x.arrive + civ.CFG.expWaitHours * civ.H / civ.CFG.speed <= t) { civ.settlePlayer(x.lead, t); expDecide(x, civ.SAFE, t, true); changed = true; }
  const n = civ.world.signals.length;
  civ.world.signals = civ.world.signals.filter(g => g.end > t || civ.world.expeditions.some(x => x.sig === g.id)); // a visited one is remembered until everybody is done there
  if (n !== civ.world.signals.length) changed = true;
  if (civ.activePlayers(t).length) while (civ.world.signals.filter(g => g.end > t).length < civ.CFG.signals) { addSignal(t); changed = true; }
  if (changed) for (const k of civ.activePlayers(t)) civ.notify(k, 'civ', { kind: 'exp' });
  return changed;
}
const expName = x => `${civ.SIGNALS[x.kind].name} ${'★'.repeat(x.lvl)}`;
function expArrive(p, key, s, ms) {
  const x = expOf(ms.exp); if (!x) return;
  if (key === x.lead) {
    if (x.here) return; // the first ship speaks for all of them: they fly together
    x.here = true;
    civ.logTo(key, civ.SIGNALS[x.kind].icon, `Your expedition reached the ${expName(x)}. Open the 🌟 Hub and choose what to do.`, true);
  } else if (expShips(x, key).every(q => q.mission.arrive <= ms.arrive)) civ.logTo(x.lead, '🤝', `${p.name} arrived at the ${expName(x)} to help you.`, true);
  for (const k of Object.keys(x.crew)) civ.notify(k, 'civ', { kind: 'exp' });
}
// what the ships that are there (or that fly with the lead) add up to
function expHave(x, t = civ.now()) {
  const sum = { fight: 0, haul: 0, scout: 0 };
  for (const k of Object.keys(x.crew)) for (const s of expShips(x, k)) if (s.mission.arrive <= Math.max(t, x.arrive)) for (const [q, v] of Object.entries(skillsOf(s, civ.mods(civ.world.players[k])))) sum[q] += v;
  return sum;
}
function expDecide(x, o, t = civ.now(), auto = false) {
  const have = expHave(x, t), chance = expChance(o, x.lvl, have[o.skill], civ.mods(civ.world.players[x.lead])), won = !o.skill || civ.rand() < chance, bad = !won && civ.SKILLS[o.skill].bad;
  const names = Object.keys(x.crew).map(k => civ.world.players[k].name);
  const find = civ.on(10) && won && o.skill ? addFind(x, names, t) : null;
  for (const k of Object.keys(x.crew)) { // everybody gets a full share: helping costs nobody anything
    const p = civ.world.players[k], m = civ.mods(p), f = civ.growOf(k), got = won ? expLoot(o, x.lvl, m, f) : civ.scaleAmt(expLoot(civ.SAFE, x.lvl, m, f), 0.5), bub = (won && o.skill ? civ.CFG.expBubbles * x.lvl : 0) + (find && find.full ? civ.CFG.findBubbles : 0), hurt = [];
    let rare = false;
    if (won && o.skill && civ.rand() < civ.CFG.expRare + (m.exploreRare || 0)) { const r = civ.rand() < 0.5 ? 'alientech' : 'quantum'; got[r] = (got[r] || 0) + x.lvl; rare = true; }
    for (const s of expShips(x, k)) {
      const there = s.mission.arrive <= t;
      if (bad === 'hurt' && there) { const a = civ.shipStats(s, m); s.hp = Math.max(1, Math.round(s.hp - a.maxHp * (civ.CFG.expHurt[0] + civ.rand() * civ.CFG.expHurt[1]))); s.hpT = t; hurt.push(s.name); }
      homeward(s, t, bad === 'lost' && there ? civ.CFG.expLostMin * 60000 / civ.CFG.speed : 0);
    }
    civ.gain(p.res, got); if (bub) civ.award(k, bub);
    const r = { ts: t, kind: x.kind, lvl: x.lvl, choice: o.name, safe: !o.skill, won, auto, got, bub, rare, hurt, lost: bad === 'lost', crew: names.filter(n => n !== p.name), ...(find ? { find } : {}) };
    p.expTrips = [r, ...(p.expTrips || [])].slice(0, 5); // p.trips is the count of exploring trips (stage 20)
    if (o.skill && won) civ.st(p).expeditions = (civ.st(p).expeditions || 0) + 1;
    civ.logTo(k, civ.SIGNALS[x.kind].icon, `${expName(x)}: ${!o.skill ? `${auto ? 'nobody chose in time, so your ships played it safe' : 'you played it safe'}. You got ${civ.amtText(got)}.`
      : won ? `“${o.name}” worked! You got ${civ.amtText(got)}${bub ? ` and 🫧 ${bub} Bubbles` : ''}.${rare ? ' A rare find!' : ''}${find && find.id ? ` For the museum: ${find.icon} ${find.name}!` : ''}`
      : `“${o.name}” went wrong. ${bad === 'lost' ? `Your ships got lost and come home ${civ.CFG.expLostMin} minutes later` : 'Your ships are damaged'}, with ${civ.amtText(got)}.`}`, true);
  }
  if (won && x.lvl === 3 && o.skill) civ.broadcast(`${civ.SIGNALS[x.kind].icon} ${names.join(', ')} came home from the ${expName(x)} with full holds.`);
  civ.world.expeditions.splice(civ.world.expeditions.indexOf(x), 1);
  for (const k of Object.keys(x.crew)) civ.notify(k, 'civ', { kind: 'exp' });
  return civ.world.players[x.lead].expTrips[0];
}
// ---------- the discovery museum (stage 10) ----------
// world.museum = { finds: { id: { by: [names], ts } }, done: { kind: ts } }. One find per expedition, for everyone who was on it. Missing ones come first.
function museum() { return (civ.world.museum = civ.world.museum || { finds: {}, done: {} }); }
function addFind(x, names, t) {
  if (civ.rand() >= civ.CFG.findChance[x.lvl - 1]) return null;
  const M = museum(), G = civ.SETS[x.kind], open = G.finds.filter(f => !M.finds[f.id]);
  if (!open.length) return { full: true };
  const f = open[Math.min(open.length - 1, Math.floor(civ.rand() * open.length))], n = G.finds.length - open.length + 1;
  if (open.length === 1) civ.settleAll(t); // what was made so far was made without the perk
  M.finds[f.id] = { by: names, ts: t };
  civ.broadcast(`🏛️ ${names.join(', ')} found ${f.icon} ${f.name} for the museum. ${G.name}: ${n} of ${G.finds.length}.`);
  if (open.length === 1) {
    M.done[x.kind] = t;
    const all = Object.keys(civ.SETS).every(k => M.done[k]);
    civ.broadcast(all ? '🏛️ The museum is complete! Everyone gets the Museum Flag and the Museum Night sky.' : `🏛️ The ${G.name} collection is complete! For everyone, for good: ${G.desc}`);
    for (const [k, p] of Object.entries(civ.world.players)) if (p.home) {
      civ.logTo(k, '🏛️', `The museum finished its ${G.name} collection. ${G.desc}`, true);
      if (museumGift(p)) civ.logTo(k, '🏛️', 'The museum is complete! You got the Museum Flag and the Museum Night sky. Use them from your colony’s Overview.', true);
    }
  }
  for (const k of civ.activePlayers(t)) civ.notify(k, 'civ', { kind: 'museum' });
  return { id: f.id, icon: f.icon, name: f.name, set: G.name };
}
const MUSEUM_GIFTS = ['flag:museum', 'sky:museum'];
function museumGift(p) { // also for who joins later
  if (!civ.world.museum || !Object.keys(civ.SETS).every(k => civ.world.museum.done[k])) return false;
  const add = MUSEUM_GIFTS.filter(id => !p.cosmetics.includes(id)); p.cosmetics.push(...add);
  return add.length > 0;
}
const cosOf = p => (civ.on(10) ? p.cosmetics : p.cosmetics.filter(id => !MUSEUM_GIFTS.includes(id)));
const museumCount = () => Object.fromEntries(Object.entries(civ.SETS).map(([k, g]) => [k, g.finds.filter(f => museum().finds[f.id]).length]));
// ---------- supply orders (stage 10) ----------
// p.orders = { day, given, list: [{ id, who, from, icon, text, need, got, by: { key: worth }, paid: { key: money }, end }] }. p.orderHelp = { day, ids }.
// Goods are paid for as they come in, so a half-filled order that runs out costs nobody anything.
const orderWorth = amt => Object.entries(amt).reduce((a, [k, v]) => a + v * civ.CFG.orderWorth[k], 0);
const orderLeft = o => Object.fromEntries(Object.entries(o.need).map(([k, v]) => [k, v - (o.got[k] || 0)]).filter(([, v]) => v > 0));
function orderTick(key, t = civ.now()) { // new ones turn up when the captain is here. True if anything changed
  const p = civ.world.players[key]; if (!p.home) return false;
  const q = p.orders = p.orders || { day: '', given: 0, list: [] }, n = q.list.length, today = civ.dayKey(t);
  q.list = q.list.filter(o => o.end > t);
  let changed = n !== q.list.length;
  if (q.day !== today) { q.day = today; q.given = 0; changed = true; }
  while (q.given < civ.CFG.ordersPerDay && q.list.length < civ.CFG.ordersPerDay) { q.list.push(newOrder(p, t, q.given === 0)); q.given++; changed = true; }
  return changed;
}
function newOrder(p, t, meal) {
  const make = {}, homes = p.colonies.map(id => civ.world.planets[id]).filter(pl => pl && pl.colony);
  for (const pl of homes) { const d = civ.derive(pl); make.food = (make.food || 0) + d.plots * 12; for (const [k, v] of Object.entries(d.rates)) if (civ.CFG.orderWorth[k]) make[k] = (make[k] || 0) + v; }
  let can = Object.keys(civ.CFG.orderWorth).filter(k => make[k] > 0);
  for (const k of ['food', 'metal', 'minerals']) if (can.length < 2 && !can.includes(k)) can.push(k); // a brand-new colony starts with these
  if (meal && !can.includes('food')) meal = false; // the first order of the day always wants Food, if you can grow it
  const fits = civ.SUPPLY_ASKS.filter(r => r.goods.filter(k => can.includes(k)).length >= 2 && (!meal || r.goods.includes('food'))), why = fits[Math.floor(civ.rand() * fits.length)];
  let goods = why.goods.filter(k => can.includes(k));
  while (goods.length > (civ.rand() < 0.5 ? 2 : 3)) { const drop = goods.filter(k => !meal || k !== 'food'); const d = drop[Math.floor(civ.rand() * drop.length)]; goods = goods.filter(k => k !== d); }
  const [a, b] = civ.CFG.orderAmount, need = Object.fromEntries(goods.map(k => [k, civ.clamp(Math.round((make[k] || 0) * civ.CFG.orderRateHours * (0.75 + civ.rand() * 0.5) / 5) * 5, a, b)]));
  const pl = homes[Math.floor(civ.rand() * homes.length)], people = civ.citizensOf(pl);
  civ.world.nextOrder = (civ.world.nextOrder || 0) + 1;
  return { id: 'o' + civ.world.nextOrder, who: people[Math.floor(civ.rand() * people.length)].name, from: pl.name, icon: why.icon, text: why.text, need, got: {}, by: {}, paid: {}, end: t + Math.round(civ.CFG.orderHours * civ.H / civ.CFG.speed) };
}
// ---------- bargain buys (stage 37): supply orders the other way round ----------
// p.bargains = { day, list: [{ id, tier, goods, worth, cost, got }] }. Every bundle once a day; prices are set when they turn up, from this player's own Market prices.
function bargainTick(key, t = civ.now()) { // true if there are new ones
  const p = civ.world.players[key], today = civ.dayKey(t); if (!civ.on(37) || !p || !p.home || (p.bargains && p.bargains.day === today)) return false;
  const f = civ.growOf(key);
  p.bargains = { day: today, list: civ.CFG.deals37.map((D, tier) => {
    const can = D.from.filter(k => Object.hasOwn(civ.goods(), k) && !civ.CFG.noBuy.includes(k)), pick = []; while (pick.length < D.n && can.length) pick.push(can.splice(Math.floor(civ.rand() * can.length), 1)[0]);
    const w = pick.map(() => 0.75 + civ.rand() * 0.5), sum = w.reduce((a, b) => a + b, 0), got = {};
    pick.forEach((k, i) => { const n = D.worth * f * w[i] / sum / civ.buyRate(p, k, t); got[k] = Math.max(1, n >= 50 ? Math.round(n / 5) * 5 : Math.round(n)); });
    const worth = Object.entries(got).reduce((a, [k, n]) => a + n * civ.buyRate(p, k, t), 0), back = Object.entries(got).reduce((a, [k, n]) => a + n * civ.goodsRate(k), 0);
    return { id: today + ':' + tier, tier, goods: got, worth: Math.round(worth), cost: Math.ceil(Math.max(worth * (1 - D.off), back * 1.1)), got: false }; // back: selling it on never pays
  }) };
  return true;
}
const bargainsView = key => ((civ.world.players[key].bargains || {}).list || []).map(d => ({ id: d.id, name: civ.CFG.deals37[d.tier].name, icon: civ.CFG.deals37[d.tier].icon, goods: d.goods, worth: d.worth, cost: d.cost, off: Math.round(100 * (1 - d.cost / d.worth)), got: d.got }));
function bargainBuy(key, id) {
  const p = civ.world.players[key], d = ((p.bargains || {}).list || []).find(x => x.id === id);
  if (!d) return { error: 'That bargain is gone. Look at today’s.' };
  if (d.got) return { error: 'You already bought that one today.' };
  if (!civ.canPay(p.res, { money: d.cost })) return { error: `The ${civ.CFG.deals37[d.tier].name} costs ${civ.amtText({ money: d.cost })}.` };
  civ.pay(p.res, { money: d.cost }); civ.gain(p.res, d.goods); d.got = true;
  return { bought: d.goods, money: d.cost };
}
const helpsLeft = p => Math.max(0, civ.CFG.orderHelps - (p.orderHelp && p.orderHelp.day === civ.dayKey() ? p.orderHelp.ids.length : 0));
function orderView(o, key, owner) {
  const me = civ.world.players[key];
  return { id: o.id, who: o.who, from: o.from, icon: o.icon, text: o.text, need: o.need, got: o.got, end: o.end, owner: owner === key ? null : civ.world.players[owner].name, money: Math.round(orderWorth(orderLeft(o)) * civ.CFG.orderMoney),
    helpers: Object.keys(o.by).filter(k => k !== owner && civ.world.players[k]).map(k => civ.world.players[k].name), can: owner === key || helpsLeft(me) > 0 || me.orderHelp.ids.includes(o.id) };
}
function suppliesView(key) { // stage 10 supply orders (ordersView is the standing orders of stage 11)
  const t = civ.now(), open = k => ((civ.world.players[k].orders || {}).list || []).filter(o => o.end > t).map(o => orderView(o, key, k));
  return { mine: open(key), friends: civ.activePlayers(t).filter(k => k !== key).flatMap(open), helps: helpsLeft(civ.world.players[key]) };
}
function orderFill(key, owner, o, give) {
  const me = civ.world.players[key], p = civ.world.players[owner], worth = orderWorth(give), t = civ.now(), full = orderWorth(o.need);
  const due = (k, w, f) => { const was = o.paid[k] || 0, m = Math.round(w * civ.CFG.orderMoney * f); o.paid[k] = m; return m - was; }; // rounded over the whole order, so small gifts don't pay more
  civ.pay(me.res, give);
  for (const [k, v] of Object.entries(give)) o.got[k] = (o.got[k] || 0) + v;
  o.by[key] = (o.by[key] || 0) + worth;
  const money = due(key, o.by[key], 1); let thanks = 0;
  civ.gain(me.res, { money });
  if (key !== owner) {
    const helped = Object.entries(o.by).filter(([k]) => k !== owner).reduce((a, [, v]) => a + v, 0);
    thanks = due('#thanks', helped, civ.CFG.orderThanks); civ.gain(p.res, { money: thanks });
    const today = civ.dayKey(); if (!me.orderHelp || me.orderHelp.day !== today) me.orderHelp = { day: today, ids: [] };
    if (!me.orderHelp.ids.includes(o.id)) me.orderHelp.ids.push(o.id);
    civ.logTo(owner, '🧺', `${me.name} brought ${civ.amtText(give)} for ${o.who}’s order.${thanks ? ` ${o.who} gave you 🪙 ${thanks} as a thank-you.` : ''}`, true);
  }
  const done = !Object.keys(orderLeft(o)).length; let bub = 0;
  if (done) {
    for (const [k, w] of Object.entries(o.by)) if (civ.world.players[k]) {
      const n = Math.max(1, Math.round(civ.CFG.orderBubbles * w / full)); civ.award(k, n); if (k === key) bub = n;
      civ.st(civ.world.players[k]).orders = (civ.st(civ.world.players[k]).orders || 0) + 1;
    }
    p.orders.list.splice(p.orders.list.indexOf(o), 1);
    civ.logTo(owner, o.icon, `${o.who} on ${o.from} has everything they asked for. Thank you!`);
  }
  if (key !== owner) civ.notify(owner, 'civ', { kind: 'orders' });
  return { money, bubbles: bub, done, who: o.who };
}
function expView(x, key) {
  const t = civ.now(), have = expHave(x, t), me = civ.world.players[key], lm = civ.mods(civ.world.players[x.lead]);
  return { id: x.id, sig: x.sig, kind: x.kind, lvl: x.lvl, x: x.x, y: x.y, lead: civ.world.players[x.lead].name, mine: x.lead === key, bonus: lm.detect ? civ.CFG.expDetect : 0, arrive: x.arrive, here: !!x.here, until: x.arrive + Math.round(civ.CFG.expWaitHours * civ.H / civ.CFG.speed),
    crew: Object.keys(x.crew).map(k => ({ name: civ.world.players[k].name, ships: expShips(x, k).map(s => s.name), arrive: Math.max(...expShips(x, k).map(s => s.mission.arrive)) })), have,
    options: expOptions(x.kind).map(o => ({ id: o.id, chance: Math.round(expChance(o, x.lvl, have[o.skill], lm) * 100), loot: expLoot(o, x.lvl, civ.mods(me), civ.growOf(key)) })) };
}
// the signals as one captain sees them: who is there, and who of their own could go
function signalsView(key) {
  const me = civ.world.players[key], m = civ.mods(me), t = civ.now(), f = civ.growOf(key);
  return (civ.world.signals || []).filter(g => g.end > t).map(g => ({ id: g.id, kind: g.kind, lvl: g.lvl, x: g.x, y: g.y, end: g.end, been: !!g.by[key],
    loot: Object.fromEntries(expOptions(g.kind).map(o => [o.id, expLoot(o, g.lvl, m, f)])), bonus: m.detect ? civ.CFG.expDetect : 0,
    join: (civ.world.expeditions || []).filter(x => x.sig === g.id && !x.crew[key] && Object.keys(x.crew).length < civ.CFG.expCrew).map(x => ({ ...expView(x, key) })),
    ships: g.by[key] ? [] : me.ships.filter(s => canExp(s) && !s.mission && s.hp > 0).map(s => ({ id: s.id, eta: expFly(s, m, g), ...skillsOf(s, m) })) }));
}
const canExp = s => !civ.SHIPS[s.cls].colonize && !civ.SHIPS[s.cls].tour;
// ---------- the welcome-back card (stage 9) ----------
// After a few hours away: what came in, what was raided, what finished. p.lastRes is the stockpile after their last move.
function recap(key, from, t = civ.now()) {
  const p = civ.world.players[key];
  if (!p.home || t - from < civ.CFG.recapHours * civ.H) return;
  const old = p.recap, start = old ? old.from : from, change = { ...(old ? old.change : {}) }; // not seen yet: the two absences become one
  if (p.lastRes) for (const k of civ.RES_KEYS) { const d = Math.round((p.res[k] || 0) - (p.lastRes[k] || 0)); if (d) change[k] = (change[k] || 0) + d; }
  const dead = civ.on(10) ? (old && old.starved || 0) + (p.starved || 0) - (p.lastStarved || 0) : 0;
  p.recap = { from: start, to: t, change, ...(dead >= 1 ? { starved: Math.round(dead) } : {}) };
}
function recapView(key) {
  const p = civ.world.players[key], r = p.recap, t = civ.now(); if (!r) return null;
  const wait = {}, crops = { ripe: 0, wilted: 0 };
  for (const id of p.colonies) {
    const pl = civ.world.planets[id], col = pl && pl.colony; if (!col) continue;
    for (const [k, v] of Object.entries(col.buf)) if (v >= 1) wait[k] = (wait[k] || 0) + Math.floor(v);
    for (const x of col.plots) if (x.crop && x.ready <= t) crops[t > civ.wiltAt(pl, x) ? 'wilted' : 'ripe']++;
  }
  const raids = p.reports.filter(x => x.ts > r.from && x.ts <= r.to).map(x => ({ name: civ.FACTIONS[x.faction] ? civ.FACTIONS[x.faction].name : 'raiders', faction: x.faction, planet: x.planet, won: !!x.won, helped: !!x.helped }));
  return { ...r, wait, crops, raids, coming: civ.world.invasions.filter(i => i.owner === key && i.status === 'coming').length,
    done: p.log.filter(e => e.ts > r.from && e.ts <= r.to && /^(Research finished|Your new )|( finished on | reached level )/.test(e.text)).map(e => ({ icon: e.icon, text: e.text.replace(/^(Research finished: [^!]+)!.*$/, '$1.') })).slice(0, 8),
    trips: (p.expTrips || []).filter(x => x.ts > r.from && x.ts <= r.to), choose: (civ.world.expeditions || []).filter(x => x.lead === key && x.here).length };
}
function addReport(key, r) {
  const p = civ.world.players[key];
  p.reports.unshift(r);
  p.reports.length = Math.min(p.reports.length, civ.CFG.reportsMax);
}

Object.assign(civ, {
  expOf, bargainsView, cosOf, museumCount, MUSEUM_GIFTS, canExp, expFly, expName, expOptions, expShips, orderLeft, helpsLeft,
});
