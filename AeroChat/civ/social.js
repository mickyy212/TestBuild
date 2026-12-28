// Star Colonies: cosmetics, the Captain’s Guide, daily crates, trades, galaxy events.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  addNews, st, activeEvent, dayKey, activePlayers, settleAll, eventView, hubView, cleanAmt, nextStreak, dailyReward, tradeView, contractView,
  finishEvent, startEvent,
});

// ---------- social: shop cosmetics, quests, daily crates, trading, cheers, galaxy events ----------
// Cosmetics never change how the game plays.
const COSMETICS = {
  'sky:candy': { kind: 'sky', name: 'Cotton Candy Sky', icon: '🍭', price: 120, desc: 'Pink and blue swirls over your colony.' },
  'sky:sakura': { kind: 'sky', name: 'Petal Breeze Sky', icon: '🌸', price: 150, desc: 'A soft spring sky with drifting petals.' },
  'sky:galaxy': { kind: 'sky', name: 'Galaxy Sky', icon: '🌌', price: 200, desc: 'Swirling purple nebulas, day and night.' },
  'paint:rainbow': { kind: 'paint', name: 'Rainbow Paint', icon: '🌈', price: 150, desc: 'Every color at once, for any ship.' },
  'paint:gold': { kind: 'paint', name: 'Gold Paint', icon: '🥇', price: 200, desc: 'Shiny! For ships that mean business.' },
  'paint:galaxy': { kind: 'paint', name: 'Galaxy Paint', icon: '🌌', price: 180, desc: 'Deep purple with a starry shine.' },
  'hat:party': { kind: 'hat', name: 'Party Hats', icon: '🥳', price: 80, desc: 'Every colonist gets a party hat.' },
  'hat:flower': { kind: 'hat', name: 'Flower Crowns', icon: '🌼', price: 80, desc: 'Daisy crowns for the whole colony.' },
  'hat:cowboy': { kind: 'hat', name: 'Space Cowboy Hats', icon: '🤠', price: 120, desc: 'Yee-haw, in zero gravity.' },
  'hat:crown': { kind: 'hat', name: 'Tiny Crowns', icon: '👑', price: 160, desc: 'Royalty, every last one of them.' },
  'flag:heart': { kind: 'flag', name: 'Heart Flag', icon: '💖', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:star': { kind: 'flag', name: 'Star Flag', icon: '⭐', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:moon': { kind: 'flag', name: 'Moon Flag', icon: '🌙', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:paw': { kind: 'flag', name: 'Paw Flag', icon: '🐾', price: 60, desc: 'A flag for your colony and your map tag.' },
  // earned with ranks and weekly goals
  'flag:rookie': { kind: 'flag', name: 'Rookie Flag', icon: '🎖️', stage: 11, from: 'Rookie rank', desc: 'You won a raid because you were ready for it.' },
  'flag:scout': { kind: 'flag', name: 'Scout Flag', icon: '🧭', stage: 11, from: 'Weekly goal', desc: 'For those who know their enemy.' },
  'sky:dawn': { kind: 'sky', name: 'Ember Dawn Sky', icon: '🌅', stage: 11, from: 'Heroic goal', desc: 'The first light after a night you should have lost.' },
  'paint:crimson': { kind: 'paint', name: 'Captain’s Crimson', icon: '⭐', stage: 12, from: 'Captain rank', desc: 'Raiders know this red, and they don’t like it.' },
  'flag:storm': { kind: 'flag', name: 'Storm Flag', icon: '⚡', stage: 12, from: 'Weekly goal', desc: 'For those who have an answer to everything.' },
  'sky:ion': { kind: 'sky', name: 'Ion Storm Sky', icon: '⚡', stage: 12, from: 'Heroic goal', desc: 'You asked for this weather.' },
  'flag:guild': { kind: 'flag', name: 'Guild Flag', icon: '🎯', stage: 13, from: 'Weekly goal', desc: 'You know your weak spot, and you held it.' },
  'sky:forge': { kind: 'sky', name: 'Forge Light Sky', icon: '🔥', stage: 13, from: 'Heroic goal', desc: 'The warm glow of a colony that can do every job.' },
  'paint:hero': { kind: 'paint', name: 'Hero’s Violet', icon: '👑', stage: 14, from: 'Hero rank', desc: 'Worn by those who brought down the Hive Ark.' },
  'flag:ark': { kind: 'flag', name: 'Ark Buster Flag', icon: '⚔️', stage: 14, from: 'The Hive Ark', desc: 'You helped bring down the Hive Ark.' },
  'flag:monument': { kind: 'flag', name: 'Monument Flag', icon: '🏛️', stage: 14, from: 'The monument', desc: 'You helped build the monument where the Ark fell.' },
  'sky:starfall': { kind: 'sky', name: 'Starfall Sky', icon: '🌠', stage: 14, from: 'Heroic goal', desc: 'The night the Ark came down.' },
  // earned in co-op events, not sold
  'flag:lantern': { kind: 'flag', name: 'Star Lantern Flag', icon: '🏮', desc: 'Earned by helping light the Great Star Lantern.' },
  'flag:museum': { kind: 'flag', name: 'Museum Flag', icon: '🏛️', desc: 'For everyone, once the museum is complete.' },
  'sky:museum': { kind: 'sky', name: 'Museum Night Sky', icon: '🏛️', desc: 'For everyone, once the museum is complete.' },
  'hat:helmet': { kind: 'hat', name: 'Mothership Buster Helmets', icon: '⛑️', desc: 'Earned by helping bring down the Harrower Mothership.' },
};
const EVENTS = {
  festival: { name: 'Harvest Festival', icon: '🌾', desc: 'Crops come out 30% bigger everywhere!', hours: 4, eff: { cropYield: 0.3 } },
  meteor: { name: 'Meteor Shower', icon: '☄️', desc: 'Explorers bring back 60% more, and rare finds are likelier.', hours: 4, eff: { exploreLoot: 0.6, exploreRare: 0.15 } },
  orerush: { name: 'Comet Ore Rush', icon: '🌠', desc: 'Mines dig 30% faster everywhere.', hours: 4, eff: { mineRate: 0.3 } },
  drive: { name: 'Star Lantern Drive', icon: '🏮', desc: 'Everyone chips in resources to light the Great Star Lantern. Reach the goal together and every helper gets Bubbles, a reward crate and the Lantern flag.', hours: 8, coop: true },
  mothership: { name: 'Harrower Mothership', icon: '🛸', desc: 'A Harrower mothership has entered the galaxy and is stripping it bare. Send fighting ships to strike it together. Bring it down in time and every pilot gets Bubbles, salvage and Buster helmets.', hours: 6, coop: true },
};
// small thank-yous for finishing a tutorial chapter (once each)
const TUTORIAL = { basics: { food: 40, metal: 40 }, build: { metal: 60, minerals: 40 }, farm: { food: 60 }, collect: { energy: 40, metal: 40 }, hab: { minerals: 60 }, research: { science: 30 }, ships: { metal: 80, energy: 40 }, hub: { food: 50, metal: 50 }, enemy: { metal: 60, energy: 40 }, market: { minerals: 50, energy: 50 }, alien: { science: 40, titanium: 10 }, pets: { food: 60 } };
const EV_POINTS = { food: 1, energy: 1, metal: 1, minerals: 1, science: 2, crystal: 6, titanium: 6, quantum: 25, alientech: 40 };
const QUESTS = [
  { id: 'found', icon: '🚀', name: 'Land your first colony', reward: { metal: 60, food: 60 }, test: p => !!p.home },
  { id: 'harvest', icon: '🌾', name: 'Harvest a crop', reward: { food: 80, energy: 40 }, test: p => st(p).harvests >= 1 },
  { id: 'research', icon: '🧪', name: 'Finish your first research', reward: { science: 40 }, test: p => p.tech.length >= 1 },
  { id: 'cozy', icon: '🏘️', name: 'Make a colony Settled (habitability 40)', reward: { metal: 150, minerals: 100 }, bubbles: 10, test: p => bestTier(p) >= 1 },
  { id: 'spaceport', icon: '🛰️', name: 'Build a Spaceport', reward: { metal: 120, energy: 60 }, test: p => civ.fleetCap(p) > civ.CFG.fleetBase },
  { id: 'ship', icon: '🚀', name: 'Build your first ship', reward: { metal: 80, energy: 60 }, test: p => st(p).shipsBuilt >= 1 || p.ships.length >= 1 },
  { id: 'explore', icon: '🔭', name: 'Discover a planet', reward: { science: 40, crystal: 10 }, bubbles: 10, test: p => st(p).discoveries >= 1 },
  { id: 'cheer', icon: '💖', name: 'Cheer for a friend’s colony', reward: { food: 60, science: 10 }, test: p => st(p).cheers >= 1 },
  { id: 'trade', icon: '🤝', name: 'Trade with someone or send a gift', reward: { metal: 80, minerals: 80 }, test: p => st(p).trades >= 1 },
  { id: 'colony2', icon: '🏳️', name: 'Settle a second colony', reward: { food: 200, metal: 200 }, bubbles: 20, test: p => p.colonies.length >= 2 },
  { id: 'defend', icon: '🛡️', name: 'Repel an alien raid', reward: { metal: 150, energy: 100 }, bubbles: 10, test: p => st(p).wins >= 1 },
  { id: 'helper', icon: '🤗', name: 'Help defend a friend’s colony', reward: { titanium: 10, science: 40 }, bubbles: 10, test: p => st(p).helped >= 1 },
  { id: 'event', icon: '🌟', name: 'Help in a co-op galaxy event', reward: { science: 60 }, bubbles: 10, test: p => st(p).events >= 1 },
  { id: 'thriving', icon: '🌈', name: 'Make a colony Thriving (habitability 65)', reward: { crystal: 25, titanium: 20 }, bubbles: 20, test: p => bestTier(p) >= 2 },
  { id: 'tech10', icon: '🎓', name: 'Finish 10 researches', reward: { quantum: 3, science: 100 }, bubbles: 20, test: p => p.tech.length >= 10 },
];
function st(p) { return (p.stats = p.stats || { harvests: 0, shipsBuilt: 0, discoveries: 0, wins: 0, helped: 0, trades: 0, cheers: 0, events: 0 }); }
function bestTier(p) {
  let t = 0;
  for (const id of p.colonies) { const pl = civ.world.planets[id]; if (pl && pl.colony) { civ.settle(pl); t = Math.max(t, civ.derive(pl).tier); } }
  return t;
}
function dayKey(t = civ.now()) { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function dailyReward(streak, f = 1) {
  const s = civ.clamp(streak, 1, 7);
  const r = { food: 80 + 20 * s, metal: 80 + 20 * s, energy: 50 + 10 * s, minerals: 50 + 10 * s, science: 10 * s, money: 15 + 5 * s };
  if (s >= 4) r.crystal = 5 * (s - 3);
  if (streak % 7 === 0) r.quantum = 1;
  return civ.growAmt(r, f);
}
function nextStreak(p, t = civ.now()) {
  const y = dayKey(t - 24 * civ.H);
  return p.daily && p.daily.day === y ? p.daily.streak + 1 : 1;
}
function cleanAmt(o) {
  if (!o || typeof o !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (!civ.has(civ.RES, k) || civ.RES[k].mat) return null;
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
    if (n > 0) out[k] = n;
  }
  return out;
}
function activePlayers(t = civ.now()) { return Object.entries(civ.world.players).filter(([, p]) => p.home && t - (p.seen || 0) < civ.CFG.invasionActiveDays * 24 * civ.H).map(([k]) => k); }
function activeEvent(t = civ.now()) { const e = civ.world && civ.world.event; return e && e.status === 'on' && e.end > t ? e : null; }
function settleAll(t = civ.now()) { for (const p of Object.values(civ.world.planets)) if (p.colony) civ.settle(p, t); }
function addNews(text) {
  if (!civ.world) return;
  civ.world.news = civ.world.news || [];
  civ.world.news.unshift({ ts: civ.now(), text });
  civ.world.news.length = Math.min(civ.world.news.length, 25);
}
function startEvent(kind) {
  const t = civ.now(), E = EVENTS[kind], n = Math.max(1, activePlayers(t).length);
  settleAll(t); // bonuses only count from now on
  civ.world.nextEv = (civ.world.nextEv || 0) + 1;
  civ.world.event = { id: 'e' + civ.world.nextEv, kind, start: t, end: t + Math.round(E.hours * civ.H / civ.CFG.speed), status: 'on', goal: kind === 'drive' ? 2000 + 1500 * n : kind === 'mothership' ? 250 + 300 * n : 0, progress: 0, contrib: {}, attacked: [] };
  civ.broadcast(`${E.icon} Galaxy event: ${E.name}! ${E.desc} Open the 🌟 Hub in Star Colonies.`);
  for (const k of Object.keys(civ.world.players)) civ.notify(k, 'civ', { kind: 'event', event: eventView(k) });
  civ.save();
  return civ.world.event;
}
function finishEvent(success) {
  const ev = civ.world.event, E = EVENTS[ev.kind], t = civ.now();
  if (!ev || ev.status !== 'on') return;
  settleAll(Math.min(t, ev.end));
  ev.status = 'done'; ev.success = !!success; ev.ended = Math.min(t, ev.end);
  const helpers = Object.keys(ev.contrib);
  if (E.coop) {
    for (const k of helpers) {
      const p = civ.world.players[k];
      if (!p) continue;
      const c = ev.contrib[k];
      if (success) {
        st(p).events++;
        let loot, bub;
        if (ev.kind === 'drive') { loot = { science: 40 + Math.round(c / 20), crystal: 10, quantum: 1, money: 40 }; bub = 10 + Math.min(20, Math.round(c / 100)); }
        else { loot = { metal: 150, crystal: 15, alientech: 1 + (c >= 100 ? 1 : 0), money: 60 }; bub = 10 + Math.min(25, Math.round(c / 15)); }
        loot = civ.growAmt(loot, civ.growOf(k));
        civ.gain(p.res, loot); civ.award(k, bub);
        const cos = ev.kind === 'drive' ? 'flag:lantern' : 'hat:helmet';
        const newCos = !p.cosmetics.includes(cos);
        if (newCos) p.cosmetics.push(cos);
        civ.logTo(k, E.icon, `${E.name} complete! Thanks for helping. You got ${civ.amtText(loot)}, 🫧 ${bub} Bubbles${newCos ? ` and the ${COSMETICS[cos].name}` : ''}.`, true);
      } else {
        const loot = { science: 15 };
        civ.gain(p.res, loot);
        civ.logTo(k, E.icon, `${E.name} ended before the goal (${Math.floor(ev.progress)}/${ev.goal}). Thanks for trying! Here’s ${civ.amtText(loot)}.`);
      }
    }
    civ.broadcast(success ? `${E.icon} The galaxy did it! ${ev.kind === 'drive' ? 'The Great Star Lantern is shining' : 'The Harrower Mothership is wreckage'}, thanks to ${helpers.map(k => civ.world.players[k].name).join(', ')}.`
      : `${E.icon} ${E.name} is over. The galaxy got ${Math.round(ev.progress / ev.goal * 100)}% of the way there.`);
  } else civ.broadcast(`${E.icon} The ${E.name} is over. Thanks for playing!`);
  civ.world.lastEvent = { kind: ev.kind, success: ev.success, ended: ev.ended, helpers: helpers.map(k => civ.world.players[k] && civ.world.players[k].name).filter(Boolean) };
  civ.world.nextEventAt = t + Math.round((civ.CFG.eventGapHours[0] + civ.rand() * (civ.CFG.eventGapHours[1] - civ.CFG.eventGapHours[0])) * civ.H / civ.CFG.speed);
  for (const k of Object.keys(civ.world.players)) civ.notify(k, 'civ', { kind: 'event', event: null });
}
function eventView(key) {
  const ev = activeEvent();
  if (!ev) return null;
  const E = EVENTS[ev.kind];
  return { id: ev.id, kind: ev.kind, name: E.name, icon: E.icon, desc: civ.on(9) && ev.kind === 'meteor' ? 'Explorers and expeditions bring back 60% more, and rare finds are likelier.' : E.desc, coop: !!E.coop, start: ev.start, end: ev.end, goal: ev.goal, progress: Math.floor(ev.progress), mine: Math.floor(ev.contrib[key] || 0), helpers: Object.keys(ev.contrib).length, attacked: ev.attacked };
}
function tradeView(tr, key) { return { id: tr.id, fromName: tr.fromName, toName: tr.toName || null, give: tr.give, want: tr.want, note: tr.note, made: tr.made, expires: tr.expires, mine: tr.from === key, forMe: tr.to === key }; }
function contractView(c, key) { return { id: c.id, buyerName: c.buyerName, sellerName: c.sellerName || null, toName: c.toName || null, pay: c.pay, res: c.res, share: c.share, hours: c.hours, status: c.status, made: c.made, expires: c.expires, start: c.start || null, taxFrom: c.taxFrom || null, end: c.end || null, got: Math.floor(c.got || 0), cancelReq: !!c.cancelReq, cancelled: !!c.cancelled, mine: c.buyer === key, selling: c.seller === key, forMe: c.status === 'open' && c.to === key }; }
function contractsFor(key) { // an ended contract shows once to each side ("ended · you got N"), then it is gone for them
  const out = civ.world.contracts.filter(c => (c.buyer === key || c.seller === key || (c.status === 'open' && (!c.to || c.to === key))) && !(c.status === 'done' && (c.seen || {})[key]));
  for (const c of out) if (c.status === 'done') (c.seen = c.seen || {})[key] = 1;
  return out.map(c => contractView(c, key));
}
const soldShare = (key, res) => civ.world.contracts.filter(c => c.status === 'active' && c.seller === key && c.res === res).reduce((a, c) => a + c.share, 0);
function tradesFor(key) { return civ.world.trades.filter(tr => !tr.to || tr.to === key || tr.from === key).map(tr => tradeView(tr, key)); }
function leaders() {
  return Object.values(civ.world.players).filter(p => p.home).map(p => {
    let dev = 0, cheers = 0;
    for (const id of p.colonies) { const pl = civ.world.planets[id]; if (pl && pl.colony) { dev += civ.devOf(pl.colony); cheers += pl.colony.cheers || 0; } }
    return { name: p.name, rank: civ.rankOf(p), dev, colonies: p.colonies.length, tech: p.tech.length, trophies: Object.values(p.trophies).reduce((a, b) => a + b, 0), discoveries: st(p).discoveries, cheers };
  }).sort((a, b) => b.dev - a.dev || b.tech - a.tech).slice(0, 20);
}
function hubView(key) {
  const p = civ.world.players[key], today = dayKey();
  const opened = !!p.daily && p.daily.day === today;
  return {
    project: civ.on(7) ? { ...civ.projectView(key), leftToday: civ.pledgeLeft(p) } : undefined,
    season: civ.on(11) && p.home ? civ.seasonView(key) : undefined,
    exchange: civ.on(17) && p.home ? civ.exchView(key) : undefined,
    ...(civ.on(37) ? { bargains: civ.bargainsView(key) } : {}), ...(civ.on(10) ? { orders: civ.suppliesView(key), museum: civ.museum() } : {}),
    daily: { opened, streak: opened ? p.daily.streak : nextStreak(p), reward: dailyReward(opened ? p.daily.streak + 1 : nextStreak(p), civ.growOf(key)) },
    quests: QUESTS.map(q => ({ id: q.id, icon: q.icon, name: q.name, reward: q.reward, bubbles: q.bubbles || 0, done: !!q.test(p), claimed: p.quests.includes(q.id) })),
    trades: tradesFor(key), contracts: contractsFor(key), event: eventView(key), lastEvent: civ.world.lastEvent || null, nextEventAt: civ.world.nextEventAt || null,
    ...(civ.on(38) ? { crew: p.home ? civ.crewView(key) : null, first: civ.firstView(p) } : {}),
    leaders: leaders(), news: civ.world.news || [], cosmetics: civ.cosOf(p),
    players: Object.entries(civ.world.players).filter(([k, x]) => k !== key && x.home).map(([, x]) => x.name).sort(),
  };
}

Object.assign(civ, {
  EVENTS, COSMETICS, EV_POINTS, QUESTS, TUTORIAL, soldShare,
});
