// Star Colonies: the Galaxy Market, the Exchange, CEO offers, shares, takeovers.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  perkOf, ceoReturn, ceoArrive, exch, exRaid, exchView, visitorsAt, marketView, exTick, bizStart, exTrade, ceoSend, pitchAnswer, ceoRecall, coBuyBack,
  bizGrow, bizOffer, bizAnswer, bizOfferBack, bizBid, exTalk, exRound, exPaperBuy, exRescue, marketTrade, coMoves, coDay, coInit, mkTake, upkeepDay,
  mkStep, mkInit, goodsPrice, exSettle, uniqTick,
});

// ---------- the Galaxy Market (stage 16) ----------
// p.mkt = { at, buy: { res: lots left }, sell: { res: lots left } }. Lots come back at the daily rate, up to marketDays days' worth.
const goods = () => civ.on(20) ? { ...civ.CFG.market, ...civ.CFG.goodsExtra } : civ.CFG.market;
// stage 20: world.goods = { res: { f, t } }: buying a lot lifts a price for everybody, selling one lowers it, and it drifts home
function goodsPrice(r, t = civ.now()) {
  const g = civ.on(20) && civ.world.goods && civ.world.goods[r];
  return g ? 1 + (g.f - 1) * (1 - civ.CFG.goodsHome) ** ((t - g.t) / (24 * civ.H)) : 1;
}
function goodsMove(r, side, lots = 1) {
  if (!civ.on(20)) return;
  const n = Object.values(civ.world.players).filter(p => p.home).length, st = civ.CFG.goodsStep / (1 + n), f = goodsPrice(r) * (side === 'buy' ? (1 + st) ** lots : (1 - st) ** lots); // lots can be a part of one (stage 25 selling, stage 29 buying)
  (civ.world.goods = civ.world.goods || {})[r] = { f: civ.round(Math.max(civ.CFG.goodsLow, Math.min(civ.CFG.goodsTop, f)), civ.on(25) ? 9 : 4), t: civ.now() };
}
const buyPrice = (p, r, t = civ.now()) => Math.round(goods()[r][1] * goodsPrice(r, t) * (1 - perkOf(p, 'post'))); // stage 24: a Trading Post of yours gets you better prices
// stage 25: any amount can be sold, at one set rate: twice as much pays twice as much. How much the Market takes stays the same: the lots left, counted in single pieces
const goodsRate = r => { const [amt, price] = goods()[r]; return price * civ.CFG.marketSell * goodsPrice(r) / amt; }; // Money for one piece
const sellMax = (r, m) => Math.floor(m.sell[r] * goods()[r][0] + 1e-6);
function marketSellAny(p, r, n) {
  if (!Number.isSafeInteger(n) || n < 1) return 'Type how much you want to sell, in whole numbers.';
  const m = marketFill(p), max = sellMax(r, m), back = Math.floor(n * goodsRate(r) + 1e-6);
  if (!civ.canPay(p.res, { [r]: n })) return `You don’t have ${civ.amtText({ [r]: n })}.`;
  if (n > max) return max ? `The Market takes ${civ.amtText({ [r]: max })} from you right now. It takes more every hour.` : `The Market can’t take more ${civ.RES[r].name} from you right now. It takes more every hour.`;
  if (back < 1) return `${civ.amtText({ [r]: n })} is worth less than 1 Money. Sell a bit more at once.`;
  civ.pay(p.res, { [r]: n }); civ.gain(p.res, { money: back });
  const x = n / goods()[r][0]; m.sell[r] = Math.max(0, m.sell[r] - x); goodsMove(r, 'sell', x);
  return { sold: n, money: back };
}
// stage 29: any amount can be bought too, at the lot's price split into single pieces. How much the Market sells stays the same: the lots left, counted in pieces.
// The price is rounded up on every buy and goes up a little after each one, so buying a lot in small pieces never costs less than buying it at once.
// A piece always costs more than selling it pays (marketSell is under 1 minus the best Trading Post perk), so buying and selling never loops.
const buyRate = (p, r, t = civ.now()) => { const [amt, price] = goods()[r]; return price * goodsPrice(r, t) * (1 - perkOf(p, 'post')) / amt; }; // Money for one piece
const buyMax = (r, m) => Math.floor(m.buy[r] * goods()[r][0] + 1e-6);
const buyCost = (p, r, n) => Math.max(1, Math.ceil(n * buyRate(p, r) - 1e-6));
function marketBuyAny(p, r, n) {
  if (!Number.isSafeInteger(n) || n < 1) return 'Type how much you want to buy, in whole numbers.';
  const m = marketFill(p), max = buyMax(r, m), cost = buyCost(p, r, n);
  if (n > max) return max ? `The Market sells you ${civ.amtText({ [r]: max })} right now. It has more every hour.` : `No ${civ.RES[r].name} left to buy for now. More comes in about ${Math.max(1, Math.round((marketNext(m, 'buy', r) - civ.now()) / civ.H))} h.`;
  if (!civ.canPay(p.res, { money: cost })) return `${civ.amtText({ [r]: n })} costs ${civ.amtText({ money: cost })}.`;
  civ.pay(p.res, { money: cost }); civ.gain(p.res, { [r]: n });
  const x = n / goods()[r][0]; m.buy[r] = Math.max(0, m.buy[r] - x); goodsMove(r, 'buy', x);
  return { bought: n, money: cost };
}
function marketFill(p, t = civ.now()) {
  const m = p.mkt = p.mkt || { at: t, buy: {}, sell: {} }, days = Math.max(0, (t - m.at) / (24 * civ.H));
  for (const [r, [, , n]] of Object.entries(goods())) for (const side of ['buy', 'sell']) {
    const v = m[side][r];
    m[side][r] = v === undefined ? n : Math.min(n * civ.CFG.marketDays, v + n * days);
  }
  m.at = t;
  return m;
}
// when the next whole lot comes, or null when it's full
function marketNext(m, side, r, t = civ.now()) {
  const n = goods()[r][2], v = m[side][r];
  return v >= n * civ.CFG.marketDays ? null : t + Math.ceil((1 - (v - Math.floor(v))) / n * 24 * civ.H);
}
function marketView(key) {
  const p = civ.world.players[key]; if (!civ.on(16) || !p.home) return null;
  const m = marketFill(p), t = civ.now();
  return { days: civ.CFG.marketDays, sellShare: civ.CFG.marketSell, items: Object.entries(goods()).map(([res, [amt, price, perDay]]) => ({
    res, amt, price: buyPrice(p, res, t), sell: Math.round(price * civ.CFG.marketSell * goodsPrice(res, t)), ...(civ.on(20) ? { usual: price } : {}), perDay, ...(civ.on(24) && civ.CFG.noBuy.includes(res) ? { noBuy: true } : {}), buyLeft: Math.floor(m.buy[res]), sellLeft: Math.floor(m.sell[res]), ...(civ.on(25) ? { rate: goodsRate(res), sellMax: sellMax(res, m) } : {}), ...(civ.on(29) && !(civ.on(24) && civ.CFG.noBuy.includes(res)) ? { buyRate: buyRate(p, res, t), buyMax: buyMax(res, m) } : {}),
    buyNext: marketNext(m, 'buy', res, t), sellNext: marketNext(m, 'sell', res, t) })) };
}
function marketTrade(key, r, side, n) {
  const p = civ.world.players[key], G = goods(), L = Object.hasOwn(G, r) && G[r];
  if (!L) return 'The market doesn’t trade that.';
  if (!p.home) return 'Settle a home colony first.';
  if (side === 'buy' && civ.on(24) && civ.CFG.noBuy.includes(r)) return `${civ.RES[r].name} can’t be bought. It is won from aliens, mined and found.`;
  if (side === 'sell' && civ.on(25)) return marketSellAny(p, r, n === undefined ? L[0] : Number(n)); // no amount = one lot, as before
  if (side === 'buy' && civ.on(29)) return marketBuyAny(p, r, n === undefined ? L[0] : Number(n)); // the same for buying, from stage 29
  const m = marketFill(p), amt = L[0], price = buyPrice(p, r), back = Math.round(L[1] * civ.CFG.marketSell * goodsPrice(r));
  if (m[side][r] < 1) return `No ${civ.RES[r].name} left to ${side} for now. Another lot comes in about ${Math.max(1, Math.round((marketNext(m, side, r) - civ.now()) / civ.H))} h.`;
  if (side === 'buy') {
    if (!civ.canPay(p.res, { money: price })) return `A lot of ${civ.RES[r].name} costs ${civ.amtText({ money: price })}.`;
    civ.pay(p.res, { money: price }); civ.gain(p.res, { [r]: amt });
  } else {
    if (!civ.canPay(p.res, { [r]: amt })) return `Selling takes a whole lot: ${civ.amtText({ [r]: amt })}.`;
    civ.pay(p.res, { [r]: amt }); civ.gain(p.res, { money: back });
  }
  m[side][r] -= 1; goodsMove(r, side);
  return null;
}
// ---------- the Galaxy Exchange (stage 17) ----------
// world.exch = { day, biz: { id: business }, feed, raids: { planet: [won, lost] }, war, warNext }. One settle a day (exchSettle), caught up in tick().
// A business: { id, owner, planet, name, kind, tick, price, p0, hist: closes, next: tomorrow's rolled move, mood: { k, left }, broke: { day, rescue } }.
// p.ex = { held: { id: shares }, cs: { planet: colony shares }, savvy, talk: [day, n], round, paper, dbl, lock: { id: day }, rum: [], traded }
const BIZ_KINDS = { cantina: { name: 'Cantina', icon: '🏮' }, yard: { name: 'Shipwright', icon: '🔧' }, lab: { name: 'Lab Supply', icon: '🧪' }, post: { name: 'Trading Post', icon: '📦' } }, BIZ_PORT_KINDS = { mine: { name: 'Mining Company', icon: '⛏️' } }; // mining companies only on the trading planets
const BIZ_TIER = ['', 'Backer', 'Partner', 'Co-owner'];
// stage 32: the material each kind of business makes
const MAT_OF = { yard: 'alloy', lab: 'cores', cantina: 'luxury', post: 'contracts', mine: 'alloy' };
function exch() { return civ.world.exch = civ.world.exch || { day: 0, n: 0, biz: {}, feed: [], raids: {}, war: null, warNext: civ.CFG.bizWarEvery }; }
const exDay = (t = civ.now()) => Math.floor((t - civ.since(17)) / (24 * civ.H));
const exAt = d => civ.since(17) + d * 24 * civ.H; // when day d's settle runs
function exNews(text, cls = '') { const E = exch(); E.feed.unshift({ d: E.day, text, cls, ...(civ.on(20) && E.mk ? { at: mkAt(E.mk.d) } : {}) }); E.feed.length = Math.min(E.feed.length, 60); }
function exMe(p) { return p.ex = p.ex || { held: {}, cs: {}, savvy: civ.CFG.bizSavvy, talk: [-1, 0], round: -1, paper: -1, dbl: -1, lock: {}, rum: [], traded: -1, side: null, ...(civ.on(24) ? { low: {} } : {}) }; }
// stage 24: shares pay once they were held a whole day (X.low = the fewest since the last payday), at the day's average price. Buying just before payday and selling right after pays nothing
const heldDay = (X, id) => (civ.on(24) && X.low ? Math.min(X.held[id] || 0, X.low[id] || 0) : X.held[id] || 0);
const payPrice = b => { const h = civ.on(24) && b.h ? b.h.slice(-Math.round(24 / civ.CFG.mkHours)) : []; return h.length ? h.reduce((a, x) => a + x, 0) / h.length : b.price; };
const bizIn = id => Object.values(exch().biz).filter(b => b.planet === id);
const clampP = x => Math.max(civ.CFG.bizMin, Math.min(civ.CFG.bizTop, Math.round(x * 100) / 100));
function colIndex(id, back = 0) { // the colony ticker: 100 x today's prices / their starting prices, like the mini game's city index
  const L = bizIn(id); if (L.length < 2) return null;
  let a = 0, b = 0; for (const z of L) { a += back ? z.hist[Math.max(0, z.hist.length - 1 - back)] : z.price; b += z.p0; }
  return Math.round(10000 * a / b) / 100;
}
function colStatus(id) {
  const L = bizIn(id); if (!L.length) return null;
  if (civ.on(20)) { const c = exch().mk && exch().mk.c[id]; return c && c.ral ? 'Booming' : c && c.bad ? 'Slow' : 'Steady'; }
  const i = L.length > 1 ? colIndex(id) : 100 * L[0].price / L[0].p0;
  return i >= civ.CFG.bizStatus[1] ? 'Booming' : i < civ.CFG.bizStatus[0] ? 'Slow' : 'Steady';
}
const sellRate = id => colStatus(id) === 'Booming' ? civ.CFG.bizSellBoom : civ.CFG.bizSell;
function heldIn(p, id) { // Money's worth of one player's shares in one colony
  const X = exMe(p); let v = 0;
  for (const b of bizIn(id)) v += (X.held[b.id] || 0) * b.price;
  return v + (X.cs[id] || 0) * (colIndex(id) || 0);
}
function tierIn(p, b) { const v = (exMe(p).held[b.id] || 0) * b.price; return civ.CFG.bizTiers.filter(t => v >= t).length; }
// stage 31: a part that grows in a straight line between the points [Money's worth, part], and stays at the last point after it
function stakeAt(pts, v) {
  if (!(v > 0)) return 0;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if (v < x1) return y0 + (y1 - y0) * (v - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
// the share of a business's daily takings a stake of this Money's worth gets on top, and its part of the perk. Before stage 31 they jump at the tiers
const stakeCut = v => (civ.on(34) ? stakeAt(civ.CFG.stakeCut34, v) : civ.on(31) ? stakeAt(civ.CFG.stakeCut31, v) : civ.CFG.bizCut[civ.CFG.bizTiers.filter(t => v >= t).length]);
const bizYield = () => (civ.on(34) ? civ.CFG.bizYield34 : civ.CFG.bizYield);
// stage 34: the Backer's bonus. How many other players' businesses this player backs with at least backFrom34 (on payday: what was held all day), and what that adds to the takings of their own businesses
function backCount(key, due) {
  const p = civ.world.players[key]; if (!civ.on(34) || !p || !p.ex || !civ.world.exch) return 0;
  let n = 0; for (const id in civ.world.exch.biz) { const b = civ.world.exch.biz[id]; if (!b.owner || b.owner === key || b.broke) continue; if ((due ? heldDay(p.ex, id) * payPrice(b) : (p.ex.held[id] || 0) * b.price) >= civ.CFG.backFrom34) n++; }
  return n;
}
const backBoost = (key, due) => Math.min(civ.CFG.backBoostMax34, civ.round(civ.CFG.backBoost34 * backCount(key, due), 3));
// ---------- stage 34: CEO pitches ----------
// b.ceo = { name, away: pitch id or null }; E.pitch = { id: { id, biz, owner, host, planet, money, lockH, opens, ends, ship, done } }; p.ex.pitch = { business id: { n, until, lock } }
const CEO_FIRST = ['Vela', 'Orrin', 'Marla', 'Juno', 'Cass', 'Teodor', 'Nyx', 'Rhea', 'Bram', 'Idris', 'Sola', 'Quill'], CEO_LAST = ['Sterling', 'Goldwyn', 'Marr', 'Ashcombe', 'Vantage', 'Prosper', 'Ledger', 'Crane', 'Holloway', 'Banks'];
const ceoOf = b => (b.ceo = b.ceo || { name: CEO_FIRST[Math.floor(civ.rand() * CEO_FIRST.length)] + ' ' + CEO_LAST[Math.floor(civ.rand() * CEO_LAST.length)], away: null });
const pitchMax = b => Math.max(civ.CFG.ceo34.floor, Math.round(civ.CFG.ceo34.share * stockValue(b) / 100) * 100);
function stockValue(b) { // the Money's worth of this business's shares that other players can hold: what a pitch's 10% is of
  const pl = civ.world.planets[b.planet]; if (!pl || !pl.colony) return 0;
  if (isCo(b)) return Math.round(coUnits() * b.price);
  return Math.round(civ.CFG.mkCap[civ.derive(pl).tier] * Math.max(1, b.lvl || 1) ** 0.5 * civ.CFG.capFriend24);
}
const pitchLive = (X, id, t = civ.now()) => { const q = X && X.pitch && X.pitch[id]; return q && q.until > t ? q : null; }; // a pitch's boost that still runs
// the part of a stake that came from an accepted pitch whose boost still runs (0 to 1); `have` is the shares that count
const pitchPart = (X, id, have) => { const q = pitchLive(X, id); return q && have > 0 ? Math.min(1, q.n / have) : 0; };
function ceoAsk(key, b, body) { // stage 37: the other kinds of offer: some of the owner's own shares ('swap') or of the shares nobody holds yet ('new'), for an amount of one resource (or Money) the owner names. null: fine
  const n = Math.floor(Number(body.shares) || 0), amt = Math.floor(Number(body.amt) || 0), X = exMe(civ.world.players[key]), fresh = body.kind === 'new', have = fresh ? coLeft(b) : Math.floor((X.held[b.id] || 0) / civ.CFG.co37.unit);
  if (!have) return fresh ? `All ${civ.CFG.co37.shares} shares of ${b.name} are taken.` : `You hold no shares of ${b.name} to offer. Buy some first.`;
  if (n < 1 || n > have) return `You can offer 1 to ${have} ${fresh ? 'unsold' : 'of your own'} shares.`;
  if (!civ.RES_KEYS.includes(body.res)) return 'Pick what you want for the shares.';
  if (amt < 1 || amt > 1e9) return `Say how much ${civ.RES[body.res].name} you want.`;
  return null;
}
function ceoSend(key, body) {
  const me = civ.world.players[key], E = exch(), b = civ.get(E.biz, String(body.biz || ''));
  if (!b || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  const fresh = body.kind === 'new', swap = isCo(b) && (body.kind === 'swap' || fresh); if (swap) { const e = ceoAsk(key, b, body); if (e) return e; }
  if (isCo(b) && !swap && !coLeft(b)) return `All ${civ.CFG.co37.shares} shares of ${b.name} are taken. You can still offer your own shares for something.`;
  const ceo = ceoOf(b); if (ceo.away) return `${ceo.name}, the CEO of ${b.name}, is already out on a trip. One pitch at a time.`;
  const ship = me.ships.find(x => x.id === String(body.ship || ''));
  if (!ship || ship.cls !== 'tourist') return 'Pick one of your Tourist Liners. The CEO travels on a Liner.';
  if (ship.mission) return `${ship.name} is busy.`;
  if (ship.hp <= 0) return `${ship.name} needs repairs first.`;
  const from = civ.world.planets[ship.at], to = civ.get(civ.world.planets, String(body.planet || ''));
  if (!from) return `${ship.name} has to be at a planet first.`;
  if (!to || !to.colony || to.colony.owner === key || !civ.world.players[to.colony.owner]) return 'Pick another player’s colony to visit.';
  const max = pitchMax(b), money = Math.floor(Number(body.money) || 0), lockH = swap ? 0 : Math.floor(Number(body.lockH) || 0);
  if (!swap && (money < civ.CFG.ceo34.floor || money > max)) return `A pitch can ask for ${civ.amtText({ money: civ.CFG.ceo34.floor })} to ${civ.amtText({ money: max })}.`;
  if (isCo(b) && !swap && money < civ.CFG.co37.unit * b.price) return `Ask for at least the price of one share: ${civ.amtText({ money: Math.ceil(civ.CFG.co37.unit * b.price) })}.`;
  if (lockH < 0 || lockH > civ.CFG.ceo34.lockMaxH) return `The lock can be 0 to ${civ.CFG.ceo34.lockMaxH} hours.`;
  const fly = civ.travelMs(civ.dist(from, to), civ.shipStats(ship, civ.mods(me)).spd), t0 = civ.now(), stay = civ.CFG.ceo34.stayH * civ.H, id = 'pi' + t0.toString(36) + Math.floor(civ.rand() * 1296).toString(36);
  E.pitch = E.pitch || {};
  E.pitch[id] = { id, biz: b.id, owner: key, host: to.colony.owner, planet: to.id, money, lockH, opens: t0 + fly, ends: t0 + fly + stay, ship: ship.id, done: null, ...(swap ? { swap: { n: Math.floor(Number(body.shares)), res: body.res, amt: Math.floor(Number(body.amt)), ...(fresh ? { fresh: 1 } : {}) } } : {}) };
  ship.mission = { type: 'ceo', pitch: id, from: ship.at, to: to.id, home: ship.at, fly, depart: t0, arrive: t0 + fly, leave: t0 + fly + stay, back: t0 + 2 * fly + stay };
  ceo.away = id;
  civ.logTo(key, '💼', `${ceo.name}, the CEO of ${b.name}, left on ${ship.name} for ${to.colony.ownerName}’s colony ${to.name}. ${swap ? `The offer: ${Math.floor(Number(body.shares))} ${fresh ? 'unsold' : 'of your'} shares for ${civ.amtText({ [body.res]: Math.floor(Number(body.amt)) })}` : `The pitch asks for ${civ.amtText({ money })}`}${lockH ? `, locked for ${lockH} hours` : ''}.`);
  return null;
}
function ceoArrive(p, key, s, ms, target) {
  const q = (exch().pitch || {})[ms.pitch], b = q && exch().biz[q.biz];
  if (!q || !b || !target.colony || target.colony.owner !== q.host) { ms.leave = civ.now(); ms.back = ms.leave + ms.fly; if (q) q.done = 'gone'; civ.logTo(key, '💼', `${s.name} found nobody to pitch to at ${target.name}. The CEO is flying home.`); return; }
  q.opens = civ.now(); q.ends = Math.min(q.ends, ms.leave);
  civ.logTo(q.host, '💼', `${ceoOf(b).name}, the CEO of ${p.name}’s ${b.name}, has landed on ${target.name} with an investment offer. Click the CEO in your colony to see it. It is open for ${civ.CFG.ceo34.stayH} hours.`, true);
  civ.notify(q.host, 'civ', { kind: 'ceo', planet: target.id });
}
function ceoReturn(p, key, s, ms) {
  const E = exch(), q = (E.pitch || {})[ms.pitch], b = q && E.biz[q.biz];
  if (b && b.ceo && b.ceo.away === ms.pitch) b.ceo.away = null;
  if (q) { if (!q.done) civ.logTo(key, '💼', `${b ? ceoOf(b).name : 'Your CEO'} is back home. Nobody took the pitch this time.`); delete E.pitch[ms.pitch]; }
}
function ceoRecall(key, biz) { // the owner calls the CEO home, on the way there or while the offer is open: nobody can take it any more
  const E = exch(), b = civ.get(E.biz, biz); if (!b || b.owner !== key) return 'That isn’t your business.';
  const ceo = ceoOf(b), q = ceo.away && (E.pitch || {})[ceo.away], t = civ.now(); if (!q) return `${ceo.name} is already home.`;
  if (q.done || q.ends <= t) return `${ceo.name} is already flying home.`;
  const ship = civ.world.players[key].ships.find(x => x.id === q.ship), ms = ship && ship.mission, seen = q.opens <= t && ms && ms.arrived;
  q.done = 'recalled';
  if (ms && ms.pitch === q.id) {
    if (ms.arrived) { ms.leave = t; ms.back = t + ms.fly; } // still flying: it turns around where it is
    else { const out = Math.max(1000, t - ms.depart); ms.arrived = true; ms.arrive = t; ms.back = t + out; ms.leave = Math.min(t, ms.back - ms.fly); }
  } else ceo.away = null;
  civ.logTo(key, '💼', `You called ${ceo.name} back. The offer for ${b.name} is off, and the CEO is flying home.`);
  if (seen) { civ.logTo(q.host, '💼', `${civ.world.players[key].name} took back the offer for ${b.name}. ${ceo.name} is flying home.`); civ.notify(q.host, 'civ', { kind: 'ceogone', planet: q.planet }); }
  return null;
}
function pitchAnswer(key, id, yes) {
  const E = exch(), q = (E.pitch || {})[String(id || '')], t = civ.now();
  if (!q || q.host !== key || q.done || !(q.opens <= t && q.ends > t)) return 'That offer isn’t open any more.';
  const b = E.biz[q.biz], o = civ.world.players[q.owner], ship = o && o.ships.find(x => x.id === q.ship);
  const home = () => { if (ship && ship.mission && ship.mission.pitch === q.id) { ship.mission.leave = t; ship.mission.back = t + ship.mission.fly; } };
  if (!b || b.broke || !o) { q.done = 'gone'; home(); return 'That business can’t take Money right now.'; }
  if (!yes) { q.done = 'no'; home(); civ.logTo(q.owner, '💼', `${civ.world.players[key].name} turned down ${ceoOf(b).name}’s pitch for ${b.name}. The CEO is flying home.`); return null; }
  if (q.swap) { // shares from the owner's own pile, or the ones nobody holds yet (fresh), and the payment goes to the owner
    const w = q.swap, me = civ.world.players[key], Y = exMe(me), Z = exMe(o), n = w.n * civ.CFG.co37.unit, cost = { [w.res]: w.amt };
    if (!isCo(b) || b.owner !== q.owner || (w.fresh ? coLeft(b) < w.n : (Z.held[b.id] || 0) < n)) { q.done = 'gone'; home(); return w.fresh ? `Those shares of ${b.name} have been sold meanwhile. The CEO is flying home.` : `${o.name} doesn’t have those shares any more. The CEO is flying home.`; }
    if (heldIn(me, b.planet) + n * b.price > exCap(key, b.planet)) return `That passes your ${civ.amtText({ money: exCap(key, b.planet) })} cap on ${exName(b.planet)}.`;
    if (!civ.canPay(me.res, cost)) return `The offer costs ${civ.amtText(cost)}.`;
    const worth = Math.round(n * b.price);
    civ.pay(me.res, cost); civ.gain(o.res, cost);
    if (!w.fresh) { Z.held[b.id] -= n; if (Z.low && Z.low[b.id] > Z.held[b.id]) Z.low[b.id] = Z.held[b.id]; if (!Z.held[b.id]) delete Z.held[b.id]; }
    Y.held[b.id] = (Y.held[b.id] || 0) + n; life(Y).put += w.res === 'money' ? w.amt : worth; life(Z).got += w.res === 'money' ? w.amt : worth; coNote(b, w.n);
    q.done = 'yes'; home();
    civ.logTo(q.owner, '💼', `${me.name} took ${ceoOf(b).name}’s offer: ${w.n} ${w.fresh ? 'unsold' : 'of your'} ${b.name} shares for ${civ.amtText(cost)}. The CEO is flying home.`, true);
    exNews(`💼 ${me.name} gets ${w.n} share${w.n === 1 ? '' : 's'} of ${b.name} (${b.tick}) from its CEO.`, 'good');
    return null;
  }
  const p = civ.world.players[key], X = exMe(p), n = isCo(b) ? coFit(b, q.money) : Math.floor(q.money / b.price);
  if (isCo(b) && !coLeft(b)) return `All ${civ.CFG.co37.shares} shares of ${b.name} are taken.`;
  if (n < 1) return 'The shares cost more than the pitch asks for.';
  const Q = mkQuote(b, b.planet, n, false);
  if (!civ.canPay(p.res, { money: Q.money })) return `Backing ${b.name} costs ${civ.amtText({ money: Q.money })}.`;
  civ.pay(p.res, { money: Q.money }); Q.go(); life(X).put += Q.money; X.held[b.id] = (X.held[b.id] || 0) + n; if (isCo(b)) coNote(b, n / civ.CFG.co37.unit); // a pitch may go past your usual cap on this colony
  X.pitch = X.pitch || {}; const was = pitchLive(X, b.id, t);
  X.pitch[b.id] = { n: (was ? was.n : 0) + n, until: t + civ.CFG.ceo34.boostDays * 24 * civ.H, lock: Math.max(was ? was.lock : 0, t + q.lockH * civ.H) };
  q.done = 'yes'; home();
  civ.logTo(q.owner, '💼', `${p.name} accepted ${ceoOf(b).name}’s pitch and put ${civ.amtText({ money: Q.money })} into ${b.name}. For ${civ.CFG.ceo34.boostDays} days their shares lift your takings 1.5 times as much. The CEO is flying home.`, true);
  exNews(`💼 ${p.name} backs ${b.name} (${b.tick}) after a visit from its CEO.`, 'good');
  return null;
}
function visitorsAt(pid, viewer) { // stage 34: tourists and CEOs who are on this colony right now
  const t = civ.now(), E = exch(), out = [];
  for (const [k, p] of Object.entries(civ.world.players)) for (const s of p.ships) {
    const ms = s.mission; if (!ms || ms.to !== pid || !ms.arrived || !(ms.leave > t)) continue;
    if (ms.type === 'tour') out.push({ kind: 'tour', id: s.id, from: p.name, n: ms.tourists });
    else if (ms.type === 'ceo') {
      const q = (E.pitch || {})[ms.pitch], b = q && E.biz[q.biz]; if (!b) continue;
      out.push({ kind: 'ceo', id: s.id, name: ceoOf(b).name, from: p.name, biz: b.name, tick: b.tick, bizKind: b.kind, lvl: b.lvl || 1, price: civ.round(b.price * (isCo(b) ? civ.CFG.co37.unit : 1), 2),
        ...(q.host === viewer && !q.done ? { pitch: { id: q.id, ...(q.swap ? { swap: q.swap } : {}), money: q.money, n: isCo(b) ? coFit(b, q.money) / civ.CFG.co37.unit : Math.floor(q.money / b.price), lockH: q.lockH, ends: q.ends, boostDays: civ.CFG.ceo34.boostDays, x: civ.CFG.ceo34.backerX, ownerX: civ.CFG.ceo34.ownerX } } : {}) });
    }
  }
  return out;
}
// ---------- stage 37: 100 shares in every player's business ----------
// X.held keeps counting the market's own small shares, co37.unit of them to one company share; only trades, pitches and the page speak in company shares.
const isCo = b => civ.on(37) && !!b && !!b.owner;
const coUnits = () => civ.CFG.co37.shares * civ.CFG.co37.unit;
const coOut = b => Object.values(civ.world.players).reduce((a, p) => a + ((p.ex && p.ex.held[b.id]) || 0), 0); // in players' hands
const coLeft = b => Math.max(0, Math.floor((coUnits() - coOut(b)) / civ.CFG.co37.unit)); // company shares nobody holds yet
function coDay(b) { // what one company share pays a day
  const pl = civ.world.planets[b.planet]; if (b.broke || !pl || !pl.colony) return 0;
  return civ.CFG.co37.pool / civ.CFG.co37.shares * (1 + civ.CFG.co37.lvl * ((b.lvl || 1) - 1)) * (bizLow(b) ? civ.CFG.bizLow31 : 1);
}
function coInit() { // once: old holdings become whole company shares, at most 100 in all. What doesn't fit is paid back at today's price
  const E = exch(); if (!civ.on(37)) { delete E.co37; return 0; }
  if (E.co37) return 0; E.co37 = 1;
  const U = civ.CFG.co37.unit;
  for (const b of Object.values(E.biz)) if (b.owner) {
    const f = Math.min(1, coUnits() / Math.max(1, coOut(b)));
    for (const [k, p] of Object.entries(civ.world.players)) {
      const X = p.ex, n = X && X.held[b.id]; if (!n) continue;
      const keep = Math.floor(n * f / U + 1e-9) * U, money = Math.round((n - keep) * b.price);
      if (keep) X.held[b.id] = keep; else delete X.held[b.id];
      if (X.low && X.low[b.id] > keep) X.low[b.id] = keep;
      if (X.pitch && X.pitch[b.id]) { X.pitch[b.id].n = Math.min(keep, Math.floor(X.pitch[b.id].n / U) * U); if (!X.pitch[b.id].n) delete X.pitch[b.id]; }
      if (money > 0) { civ.gain(p.res, { money }); life(X).got += money; }
      civ.logTo(k, '🎩', `${b.name} now has ${civ.CFG.co37.shares} shares in all. You hold ${keep / U}${money > 0 ? `, and got ${civ.amtText({ money })} back for the rest` : ''}.`);
    }
  }
  return 1;
}
// a trade by somebody who isn't the owner: n company shares, under 0 when sold. It moves the price later (coMoves), never at once
function coNote(b, n) {
  const M = exch().mk, day = Math.round(24 / civ.CFG.mkHours); if (!n || !M) return;
  if (!b.win) b.win = { end: M.d + day, n: 0 };
  b.win.n += n;
}
function coMoves(b, d) { // one market day: close the day's buying, then a step of every move that is on its way
  if (b.win && d >= b.win.end) {
    const n = Math.max(-civ.CFG.co37.shares, Math.min(civ.CFG.co37.shares, b.win.n)), size = civ.CFG.co37.moves.findIndex(([top]) => Math.abs(n) <= top); delete b.win;
    if (n) {
      const steps = Math.round(civ.CFG.co37.moves[size][1] * 24 / civ.CFG.mkHours), total = 1 + civ.CFG.co37.per * Math.abs(n);
      (b.moves = b.moves || []).push({ f: (n > 0 ? total : 1 / total) ** (1 / steps), left: steps, n, size });
    }
  }
  if (!b.moves) return;
  for (const v of b.moves) { v.left--; b.price *= v.f; b.base = Math.min(civ.CFG.bizTop, b.base * v.f); }
  b.moves = b.moves.filter(v => v.left > 0); if (!b.moves.length) delete b.moves;
}
function coBuyBack(key, id, from, n) { // the owner can always take shares back from a player, for back x today's price. Nobody can refuse
  const E = exch(), b = civ.get(E.biz, id), me = civ.world.players[key], U = civ.CFG.co37.unit; from = String(from || '').toLowerCase(); n = Math.floor(Number(n) || 0);
  if (!b || !isCo(b) || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  const p = from !== key && civ.get(civ.world.players, from), have = p && p.ex ? Math.floor((p.ex.held[id] || 0) / U) : 0;
  if (!have) return 'That player holds no shares in it.';
  if (n < 1 || n > have) return `Pick 1 to ${have} shares.`;
  const money = Math.ceil(n * U * b.price * civ.CFG.co37.back); if (!civ.canPay(me.res, { money })) return `Buying back ${n} share${n === 1 ? '' : 's'} costs ${civ.amtText({ money })}.`;
  civ.pay(me.res, { money }); civ.gain(p.res, { money }); const X = p.ex, mine = exMe(me), left = X.held[id] - n * U;
  if (left) X.held[id] = left; else delete X.held[id];
  if (X.low && X.low[id] > left) X.low[id] = left;
  if (X.pitch && X.pitch[id]) { X.pitch[id].n = Math.min(left, X.pitch[id].n); if (!left) delete X.pitch[id]; }
  life(X).got += money; life(mine).put += money; mine.held[id] = (mine.held[id] || 0) + n * U;
  civ.logTo(from, '🎩', `${me.name} bought back ${n} of your ${b.name} shares at ${civ.CFG.co37.back} times the price. You got ${civ.amtText({ money })}.`, true);
  civ.logTo(key, '🎩', `You bought back ${n} ${b.name} share${n === 1 ? '' : 's'} from ${p.name} for ${civ.amtText({ money })}.`);
  return null;
}
function coFit(b, money) { // the most of the market's shares, in whole company shares, that this Money buys and that are left
  const U = civ.CFG.co37.unit; let n = Math.min(coLeft(b), Math.floor(money / b.price / U)) * U;
  while (n > 0 && mkQuote(b, b.planet, n, false).money > money) n -= U;
  return n;
}
const stakePerk = v => (civ.on(31) ? stakeAt(civ.CFG.stakePerk31, v) : civ.CFG.perkPartner[civ.CFG.bizTiers.filter(t => v >= t).length]);
const warFreeze = id => { const w = exch().war; return !!w && (w.a === id || w.b === id); };
function uniqTick(name, taken) { // 4 letters from the name; on a clash a number takes the end (ORI2 ... ORI9, OR10 ... OR99, O100 ...)
  const base = (name.replace(/[^A-Za-z]/g, '').toUpperCase() + 'XXXX').slice(0, 4);
  if (!taken.includes(base)) return base;
  for (let i = 2; i < 10000; i++) { const n = String(i), t = base.slice(0, 4 - n.length) + n; if (!taken.includes(t)) return t; }
  return base;
}
function exRaid(planetId, won) { const E = exch(); if (!bizIn(planetId).length) return; if (civ.on(20)) return mkRaid(planetId, won); const r = E.raids[planetId] = E.raids[planetId] || [0, 0]; r[won ? 0 : 1]++; }
// ---------- business deals: takeovers, offers, bidding wars ----------
// E.offers = { id: { id, biz, from, money, at } } (the Money is held until answered); E.bw = { business id: { by, at, end, a, o } } (stakes)
const aiBiz = () => civ.on(20) ? Object.values(exch().biz).filter(b => !b.owner) : [];
const bizFull = () => civ.on(20) && !!exch().mk && !aiBiz().length; // every AI business has been taken over: buy one, or pay bizFoundX times
const bizCostNow = key => { // stage 24: your first business is cheap and each next one costs more
  const c = civ.on(24) ? civ.scaleAmt(civ.CFG.bizCost24, civ.CFG.bizCostX ** bizCount(key)) : civ.CFG.bizCost;
  return bizFull() ? Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * civ.CFG.bizFoundX])) : c;
};
const bizMinBid = b => Math.round(civ.CFG.bizCost.money * Math.max(1, b.price / civ.CFG.bizStart));
const bizCount = key => Object.values(exch().biz).filter(b => b.owner === key).length;
// stage 31: a player runs at most one business per colony, and opens one only in a Thriving colony or better. A business whose colony drops below Thriving keeps running, on less
const bizMineIn = (key, id) => Object.values(exch().biz).some(b => b.owner === key && b.planet === id);
const bizLow = b => { if (!civ.on(31) || !b.owner) return false; const pl = civ.world.planets[b.planet]; return !!(pl && pl.colony && civ.derive(pl).tier < civ.CFG.bizTier31); };
function bizNoRoom(key, id) { // why this colony of yours has no room for a new business of yours, or null
  const pl = civ.world.planets[id]; if (!pl || !pl.colony) return 'Pick one of your colonies.';
  if (bizIn(id).length >= civ.CFG.bizPerColony) return `A colony has room for ${civ.CFG.bizPerColony} businesses.`;
  if (!civ.on(31)) return null;
  if (bizMineIn(key, id)) return `You already run a business on ${pl.name}. You can run one business in each colony.`;
  const t = civ.derive(pl).tier; if (t < civ.CFG.bizTier31) return `A new business needs a ${civ.CFG.tiers[civ.CFG.bizTier31].name} colony (habitability ${civ.CFG.tiers[civ.CFG.bizTier31].min} or more). ${pl.name} is ${civ.CFG.tiers[t].name}.`;
  return null;
}
const bizOneMsg = b => `You already run a business on ${exName(b.planet)}. You can run one business in each colony.`;
function bizClose(b) { const b0 = b.price; // an AI business is taken over: everybody holding its shares is paid out, its traders and fund cash out, it leaves its planet
  const E = exch(), M = E.mk, id = b.planet, L = bizIn(id), i = L.indexOf(b), c = M && M.c[id], ci = colIndex(id);
  // stage 24: the pay-out is what all those shares would fetch together, so nobody drives a price up just before a friend's takeover
  const P = Object.values(civ.world.players).filter(p => p.ex), all = P.reduce((a, p) => a + (p.ex.held[b.id] || 0), 0), allC = ci === null ? 0 : P.reduce((a, p) => a + (p.ex.cs[id] || 0), 0); let fb = 1, fc = 1;
  if (civ.on(24) && c) { if (all) { const Q = mkQuote(b, id, all, true); fb = Q.money / civ.CFG.bizSell / (all * b.price); Q.go(); } if (allC) fc = mkQuote(null, id, allC, true).money / civ.CFG.bizSell / (allC * ci); }
  const px = all && civ.on(24) && c ? b0 : b.price;
  for (const [k, p] of Object.entries(civ.world.players)) {
    const X = p.ex; if (!X) continue;
    const n = X.held[b.id] || 0, cs = ci !== null ? X.cs[id] || 0 : 0, got = Math.floor(n * px * Math.min(1, fb)) + Math.floor(cs * ci * Math.min(1, fc));
    delete X.held[b.id]; delete X.lock[b.id]; if (cs) delete X.cs[id];
    if (got) { civ.gain(p.res, { money: got }); life(X).got += got; civ.logTo(k, '🎩', `${b.name} was taken over and closed: your ${n ? `${n} shares` : ''}${n && cs ? ' and ' : ''}${cs ? `${cs} ${exName(id)} planet shares` : ''} were bought out for ${civ.amtText({ money: got })}.`, true); }
  }
  if (c && i >= 0) {
    for (const t of M.T) if (t.c === id) { t.g = Math.round(t.g + (t.h[i] || 0) * b.price); t.R = Math.round(t.R + (t.r[i] || 0) * b.price); t.h.splice(i, 1); t.r.splice(i, 1); if (t.like >= t.h.length) t.like = 0; if (t.hate >= t.h.length) t.hate = -1; }
    c.cash = Math.round(c.cash + (c.sh[i] || 0) * b.price); c.sh.splice(i, 1);
    M.Q = M.Q.filter(q => !(q.c === id && q.i === i)).map(q => q.c === id && q.i > i ? { ...q, i: q.i - 1 } : q);
  }
  for (const [oid, o] of Object.entries(E.offers || {})) if (o.biz === b.id) bizOfferEnd(oid, true);
  delete E.biz[b.id];
  if (c && !bizIn(id).length) { delete M.c[id]; M.T = M.T.filter(t => t.c !== id); M.Q = M.Q.filter(q => q.c !== id); exNews(`🪐 ${exName(id)} has no businesses left and closes its market.`); }
}
function bizOfferEnd(oid, refund) {
  const E = exch(), o = E.offers[oid]; if (!o) return; delete E.offers[oid];
  const p = civ.world.players[o.from]; if (refund && p) civ.gain(p.res, { money: o.money });
}
function bizOffer(key, bizId, money) {
  const p = civ.world.players[key], E = exch(), b = civ.get(E.biz, bizId); money = Math.floor(Number(money) || 0);
  if (!bizFull()) return 'Players can buy each other’s businesses once every AI business has been taken over.';
  if (!b || !b.owner || b.owner === key) return 'Pick another player’s business.';
  if (bizCount(key) >= civ.CFG.bizMax) return `You can run ${civ.CFG.bizMax} businesses.`;
  if (civ.on(31) && bizMineIn(key, b.planet)) return bizOneMsg(b);
  if (money < 1) return 'Offer some Money.';
  if (Object.values(E.offers = E.offers || {}).some(o => o.biz === b.id && o.from === key)) return 'You already have an offer on it: take that one back first.';
  if (!civ.canPay(p.res, { money })) return `You don’t have ${civ.amtText({ money })}.`;
  civ.pay(p.res, { money });
  const id = 'o' + (++E.n); E.offers[id] = { id, biz: b.id, from: key, money, at: civ.now() };
  civ.logTo(b.owner, '💼', `${p.name} offers ${civ.amtText({ money })} for ${b.name}. Answer on the Exchange (Business deals).`, true);
  return null;
}
function bizAnswer(key, oid, yes) {
  const E = exch(), o = (E.offers || {})[oid], b = o && E.biz[o.biz];
  if (!o || !b || b.owner !== key) return 'That offer is gone.';
  const buyer = civ.world.players[o.from];
  if (!yes) { bizOfferEnd(oid, true); civ.logTo(o.from, '💼', `${civ.world.players[key].name} said no to your offer for ${b.name}. Your ${civ.amtText({ money: o.money })} is back.`, true); return null; }
  if ((E.bw || {})[b.id]) return 'A bidding war is on for it: wait until it ends.';
  if (!buyer || bizCount(o.from) >= civ.CFG.bizMax) { bizOfferEnd(oid, true); return `${buyer ? buyer.name : 'They'} already run${buyer ? 's' : ''} ${civ.CFG.bizMax} businesses. The offer was taken back.`; }
  if (civ.on(31) && bizMineIn(o.from, b.planet)) { bizOfferEnd(oid, true); return `${buyer.name} already runs a business on ${exName(b.planet)}, and a player can run one in each colony. The offer was taken back.`; }
  bizOfferEnd(oid, false); civ.gain(civ.world.players[key].res, { money: o.money });
  b.owner = o.from;
  for (const [id2, o2] of Object.entries(E.offers)) if (o2.biz === b.id && o2.from === o.from) bizOfferEnd(id2, true);
  exNews(`💼 ${buyer.name} buys ${b.name} (${b.tick}) from ${civ.world.players[key].name}.`, 'good');
  civ.logTo(o.from, '💼', `${civ.world.players[key].name} accepted: ${b.name} is yours for ${civ.amtText({ money: o.money })}.`, true);
  return null;
}
function bizOfferBack(key, oid) {
  const o = (exch().offers || {})[oid]; if (!o || o.from !== key) return 'That offer is gone.';
  bizOfferEnd(oid, true); return null;
}
function bizBid(key, bizId, money) { // start a bidding war, or add to your side of one
  const p = civ.world.players[key], X = exMe(p), E = exch(), b = civ.get(E.biz, bizId); money = Math.floor(Number(money) || 0);
  if (!b || !b.owner) return 'Pick another player’s business.';
  E.bw = E.bw || {}; const w = E.bw[b.id];
  if (w) {
    const side = w.by === key ? 'a' : b.owner === key ? 'o' : null;
    if (!side) return 'A bidding war is already on for it.';
    if (money < 1) return 'Put in some Money.';
    if (!civ.canPay(p.res, { money })) return `You don’t have ${civ.amtText({ money })}.`;
    civ.pay(p.res, { money }); w[side] += money;
    civ.logTo(side === 'a' ? b.owner : w.by, '⚔️', `${p.name} puts ${civ.amtText({ money })} more into the bidding war for ${b.name}.`, true);
    return null;
  }
  if (!bizFull()) return 'Bidding wars open once every AI business has been taken over.';
  if (b.owner === key) return 'That’s already yours.';
  if (X.bwNext > civ.now()) return `You can start another bidding war in ${Math.ceil((X.bwNext - civ.now()) / civ.H)} h.`;
  if (Object.values(E.bw).some(x => x.by === key)) return 'You already have a bidding war going.';
  if (bizCount(key) >= civ.CFG.bizMax) return `You can run ${civ.CFG.bizMax} businesses.`;
  if (civ.on(31) && bizMineIn(key, b.planet)) return bizOneMsg(b);
  const min = bizMinBid(b); if (money < min) return `To start a bidding war for ${b.name} put in at least ${civ.amtText({ money: min })}.`;
  if (!civ.canPay(p.res, { money })) return `You don’t have ${civ.amtText({ money })}.`;
  civ.pay(p.res, { money }); E.bw[b.id] = { by: key, at: civ.now(), end: civ.now() + civ.CFG.bizBidHours * civ.H, a: money, o: 0 };
  exNews(`⚔️ HOSTILE TAKEOVER: ${p.name} starts a bidding war for ${b.name} (${b.tick}). ${civ.world.players[b.owner].name} has ${civ.CFG.bizBidHours} hours to hold on.`, 'war');
  civ.logTo(b.owner, '⚔️', `${p.name} started a bidding war for ${b.name} with ${civ.amtText({ money })}! To keep it, put in more than half of what they put in, within ${civ.CFG.bizBidHours} hours (Exchange, Business deals).`, true);
  return null;
}
function bizDeals(t) { // offers run out, bidding wars end; how many things changed
  const E = exch(); let ch = 0;
  for (const [oid, o] of Object.entries(E.offers || {})) if (t - o.at >= civ.CFG.bizOfferDays * 24 * civ.H) { ch++; bizOfferEnd(oid, true); civ.logTo(o.from, '💼', `Your offer ran out after ${civ.CFG.bizOfferDays} days; the Money is back.`); }
  for (const [id, w] of Object.entries(E.bw || {})) {
    if (t < w.end) continue; delete E.bw[id]; ch++;
    const b = E.biz[id], A = civ.world.players[w.by], O = b && civ.world.players[b.owner];
    if (!b || !O) { if (A) civ.gain(A.res, { money: w.a }); if (O) civ.gain(O.res, { money: w.o }); continue; }
    const aWins = w.a >= civ.CFG.bizBidMul * w.o, wk = aWins ? w.by : b.owner, lk = aWins ? b.owner : w.by, ws = aWins ? w.a : w.o, ls = aWins ? w.o : w.a, W = civ.world.players[wk], Lp = civ.world.players[lk];
    const back = Math.floor(ls * civ.CFG.bizBidBack), co = isCo(b), n = co ? coFit(b, ws) : mkStake(b, ws); let spent = ws;
    if (co) { const Q = mkQuote(b, b.planet, n, false); spent = n ? Q.money : 0; if (n) Q.go(); if (W && ws > spent) civ.gain(W.res, { money: ws - spent }); } // only what the shares cost: the rest comes back
    if (back && Lp) civ.gain(Lp.res, { money: back });
    if (n && W) { const X = exMe(W); X.held[b.id] = (X.held[b.id] || 0) + n; life(X).put += spent; }
    if (aWins) b.owner = w.by;
    if (A) exMe(A).bwNext = t + civ.CFG.bizBidCool * 24 * civ.H;
    exNews(`⚔️ ${aWins ? `${A.name} wins the bidding war: ${b.name} (${b.tick}) is theirs.` : `${O.name} holds on to ${b.name} (${b.tick}).`}`, 'war');
    if (W) civ.logTo(wk, '⚔️', `You won the bidding war for ${b.name}${aWins ? ': it’s yours now' : ''}. ${co ? `You got ${n / civ.CFG.co37.unit} of its shares for ${civ.amtText({ money: spent })}${ws > spent ? `, and ${civ.amtText({ money: ws - spent })} back` : ''}.` : `Your ${civ.amtText({ money: ws })} went into ${n} of its shares.`}`, true);
    if (Lp) civ.logTo(lk, '⚔️', `You lost the bidding war for ${b.name}. You get half of your stake back: ${civ.amtText({ money: back })}.`, true);
  }
  return ch;
}
function bizStart(key, planetId, name, kind, target) {
  const p = civ.world.players[key], pl = civ.world.planets[planetId], E = exch();
  if (!pl || !pl.colony || pl.colony.owner !== key) return 'Pick one of your colonies.';
  if (!BIZ_KINDS[kind]) return 'Pick a kind of business.';
  name = String(name || '').replace(/[^\w '&.-]/g, '').trim().slice(0, 24);
  if (name.length < 3) return 'Give it a name of 3 letters or more.';
  if (Object.values(E.biz).some(b => b.name.toLowerCase() === name.toLowerCase() && !(civ.on(20) && !b.owner && b.id === String(target || '')))) return 'That name is taken.';
  const room = bizNoRoom(key, planetId); if (room) return room;
  if (Object.values(E.biz).filter(b => b.owner === key).length >= civ.CFG.bizMax) return `You can run ${civ.CFG.bizMax} businesses.`;
  const AI = aiBiz(), tgt = AI.length ? AI.find(b => b.id === String(target || '')) : null, cost = bizCostNow(key);
  if (AI.length && !tgt) return 'Pick the AI business your new one takes over.';
  if (!civ.canPay(p.res, cost)) return `A business costs ${civ.amtText(cost)}${bizFull() ? ` now: every AI business is taken, so a new one costs ${civ.CFG.bizFoundX}×` : ''}.`;
  civ.pay(p.res, cost);
  if (tgt) { exNews(`🦈 Hostile takeover: ${p.name} takes over ${tgt.name} (${tgt.tick}) on ${exName(tgt.planet)}. It closes, and its shareholders are paid out.`, 'war'); bizClose(tgt); }
  const id = 'z' + (++E.n), b = E.biz[id] = { id, owner: key, planet: planetId, name, kind, tick: uniqTick(name, Object.values(E.biz).map(x => x.tick)), price: civ.CFG.bizStart, p0: civ.CFG.bizStart, hist: [civ.CFG.bizStart], next: (civ.rand() * 2 - 1) * civ.CFG.bizMove, mood: null, broke: null, made: E.day };
  if (civ.on(24) && bizIn(planetId).length > 2) { const L = bizIn(planetId).filter(x => x !== b), was = L.reduce((a, x) => a + x.price, 0) / L.reduce((a, x) => a + x.p0, 0); if (was > 0) b.p0 = b.price / was; } // the planet ticker stays where it was
  if (civ.on(20)) mkJoin(b);
  exNews(`🎩 New on the Exchange: ${b.name} (${b.tick}), a ${BIZ_KINDS[kind].name} on ${pl.name}, at ${b.price}.`, 'good');
  if (bizIn(planetId).length === 2) { const L = bizIn(planetId); pl.colony.exTick = uniqTick(pl.name, Object.values(civ.world.planets).map(x => x.colony && x.colony.exTick).filter(Boolean)); exNews(`🎩 ${pl.name} now has its own planet ticker, ${pl.colony.exTick}, which follows ${L.map(z => z.name).join(' and ')}.`, 'good'); }
  civ.logTo(key, '🎩', `You opened ${b.name} on ${pl.name}. It pays you about ${civ.amtText({ money: civ.on(24) ? bizTakes(b) : civ.CFG.bizTake })} a day at its starting price.`);
  return null;
}
function exTrade(key, body) {
  const p = civ.world.players[key], X = exMe(p), E = exch(), n = Math.max(1, Math.min(100000, Math.floor(Number(body.n) || 1))), sell = !!body.sell;
  if (civ.on(20)) return mkTrade(key, body, n, sell);
  const b = body.biz ? E.biz[String(body.biz)] : null, col = body.col ? civ.world.planets[String(body.col)] : null;
  if (!b && !(col && col.colony && colIndex(col.id) !== null)) return 'Pick a business or a planet ticker.';
  const id = b ? b.planet : col.id, price = b ? b.price : colIndex(id), have = b ? X.held[b.id] || 0 : X.cs[id] || 0;
  if (b && b.broke) return `${b.name} is bust: no trading until it is rescued.`;
  if (sell) {
    if (warFreeze(id)) return 'A price war is on there: nobody can sell until it ends.';
    if (b && X.lock[b.id] > E.day) return `You promised to stand by ${b.name}: no selling until day ${X.lock[b.id]}.`;
    if (have < n) return `You have ${have} of those shares.`;
    const got = Math.floor(n * price * sellRate(id));
    civ.gain(p.res, { money: got });
    if (b) X.held[b.id] = have - n; else X.cs[id] = have - n;
  } else {
    const cost = Math.ceil(n * price * (b ? 1 - (civ.CFG.bizTierOff[tierIn(p, b) - 1] || 0) : 1));
    if (!civ.canPay(p.res, { money: cost })) return `${n} shares cost ${civ.amtText({ money: cost })}.`;
    if (heldIn(p, id) + n * price > civ.CFG.bizCap) return `That passes the ${civ.amtText({ money: civ.CFG.bizCap })} cap in one colony.`;
    civ.pay(p.res, { money: cost });
    if (b) X.held[b.id] = have + n; else X.cs[id] = have + n;
  }
  if (X.traded !== E.day) { X.traded = E.day; X.savvy = Math.min(100, X.savvy + 1); }
  return null;
}
function exTruth(sv) { return civ.CFG.bizTruth[civ.CFG.bizSavvyTiers.filter(t => sv >= t).length]; }
function exTalk(key) { // one rumour from the spaceport bar about tomorrow's move
  const p = civ.world.players[key], X = exMe(p), E = exch(), L = Object.values(E.biz).filter(b => !b.broke);
  if (X.talk[0] !== E.day) X.talk = [E.day, 0];
  if (X.talk[1] >= civ.CFG.bizTalks) return { error: 'The bar has run dry of gossip today. Come back tomorrow.' };
  if (!L.length) return { error: 'Nobody has opened a business yet: there is nothing to gossip about.' };
  X.talk[1]++;
  if (civ.on(20)) return mkTalk(X);
  const b = L[Math.floor(civ.rand() * L.length)], pl = civ.world.planets[b.planet], truth = civ.rand() < exTruth(X.savvy), up = (b.next + (b.mood ? (b.mood.k === 'boom' ? 1 : -1) * (b.mood.k === 'boom' ? civ.CFG.bizBoom[1] : civ.CFG.bizBust[1]) : 0)) >= 0;
  const say = truth ? up : !up, size = Math.round(Math.abs(b.next) * 1000) / 10, sv = X.savvy;
  const text = sv < civ.CFG.bizSavvyTiers[1] ? `Things look ${say ? 'bright' : 'grim'} on ${pl.name} tomorrow, if you ask me.`
    : sv < civ.CFG.bizSavvyTiers[3] ? `${b.name} (${b.tick}) will ${say ? 'rise' : 'fall'} tomorrow. Mark my words.`
    : `${b.name} (${b.tick}) will ${say ? 'rise' : 'fall'} about ${Math.max(0.5, size)}% tomorrow.`;
  const r = { d: E.day, biz: b.id, up: say, truth, text, who: ['Old Zed', 'Pip the Docker', 'Captain Mira', 'A Zorbian trader', 'The barbot'][Math.floor(civ.rand() * 5)], from: b.price };
  X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12);
  return { rumour: r };
}
function exRound(key) {
  const p = civ.world.players[key], X = exMe(p), E = exch();
  if (X.round === E.day) return 'You already bought a round today.';
  if (!civ.canPay(p.res, { money: civ.CFG.bizRoundCost })) return `A round costs ${civ.amtText({ money: civ.CFG.bizRoundCost })}.`;
  civ.pay(p.res, { money: civ.CFG.bizRoundCost }); X.round = E.day; X.savvy = Math.min(100, X.savvy + civ.CFG.bizRound);
  if (X.talk[0] === E.day) X.talk[1] = Math.max(0, X.talk[1] - 1);
  return null;
}
function exPaperBuy(key) {
  const p = civ.world.players[key], X = exMe(p), E = exch();
  if (X.paper === E.day) return null;
  if (!civ.canPay(p.res, { money: civ.CFG.bizPaper })) return `Today's paper costs ${civ.amtText({ money: civ.CFG.bizPaper })}.`;
  civ.pay(p.res, { money: civ.CFG.bizPaper }); X.paper = E.day;
  return null;
}
function exPaper() { // The Orbit Ledger: yesterday's biggest moves, the lead story, and one name to watch
  const E = exch(), L = Object.values(E.biz).filter(b => !b.broke && b.hist.length > 1), ch = b => 100 * (b.price / b.hist[b.hist.length - 2] - 1);
  const mv = L.map(b => ({ name: b.name, tick: b.tick, ch: Math.round(ch(b) * 10) / 10 })).sort((x, y) => y.ch - x.ch);
  const today = E.feed.filter(f => f.d === E.day), lead = today.find(f => f.cls === 'war') || today.find(f => /BREAKING|bust/i.test(f.text)) || today.find(f => /Boom|Bust/.test(f.text)) || today[0];
  const soon = civ.on(20) && E.mk.Q.filter(q => q.i >= 0).sort((x, y) => x.d - y.d)[0], watch = civ.on(20) ? soon && bizIn(soon.c)[soon.i] : L.slice().sort((x, y) => Math.abs(y.next) - Math.abs(x.next))[0];
  return { day: E.day, lead: lead ? lead.text : 'A quiet day on the Galaxy Exchange.', up: mv.slice(0, 3).filter(m => m.ch > 0), down: mv.slice(-3).reverse().filter(m => m.ch < 0), watch: watch ? `${watch.name} (${watch.tick}) is set for a big day ${civ.on(20) ? 'soon' : 'tomorrow'}.` : null };
}
function exRescue(key, id) {
  const p = civ.world.players[key], X = exMe(p), E = exch(), b = E.biz[id];
  if (!b || !b.broke) return 'Only a business that went bust can be rescued.';
  if (b.broke.rescue) return `${civ.world.players[b.broke.rescue.by].name} is already sending help.`;
  if (!civ.canPay(p.res, civ.CFG.bizRescue)) return `A rescue costs ${civ.amtText(civ.CFG.bizRescue)}.`;
  civ.pay(p.res, civ.CFG.bizRescue);
  b.broke.rescue = { by: key, lands: E.day + civ.CFG.bizRescueDays };
  X.dbl = E.day + civ.CFG.bizRescueBonus; X.lock[id] = E.day + civ.CFG.bizRescueLock;
  exNews(`🚀 ${p.name} sends help to ${b.name}. It lands in ${civ.CFG.bizRescueDays} days.`, 'good');
  civ.logTo(key, '🚀', `Help for ${b.name} lands in ${civ.CFG.bizRescueDays} days. Your dividends are doubled for ${civ.CFG.bizRescueBonus} days, and you can't sell ${b.name} shares for ${civ.CFG.bizRescueLock} days.`);
  return null;
}
function warBack(w, side) { // what one side's backers add to its chest: a tenth of their shares in that colony each, the side's total at most half a chest
  let v = 0; for (const [k, s] of Object.entries(w.back)) if (s === side && civ.world.players[k]) v += heldIn(civ.world.players[k], side) / 10;
  return Math.min(civ.CFG.bizWarChest / 2, v);
}
function warOdds(w) { // the chance side a wins today's contest
  const a = warBack(w, w.a), b = warBack(w, w.b), C = civ.CFG.bizWarChest, r = side => civ.CFG.bizRally * Math.max(0, ...Object.entries(w.rally || {}).filter(([k]) => w.back[k] === side).map(([, v]) => v));
  return Math.max(0.05, Math.min(0.95, (C + a) / (2 * C + a + b) + r(w.a) - r(w.b)));
}
function exSettle() { // one day on the Exchange
  const E = exch(), d = ++E.day, L = Object.values(E.biz), held = new Set();
  for (const b of L) {
    if (b.broke) {
      held.add(b);
      const r = b.broke.rescue;
      if (r && d >= r.lands) { b.broke = null; b.price = civ.CFG.bizRescuePrice; exNews(`✅ Help lands: ${b.name} trades again at ${b.price}.`, 'good'); }
      else if (!r && d - b.broke.day >= civ.CFG.bizSelfDays) { b.broke = null; b.price = civ.CFG.bizSelfPrice; exNews(`✅ ${b.name} pulled through on its own and trades again at ${b.price}.`, 'good'); }
      b.hist.push(b.price); b.hist.length > 15 && b.hist.shift();
      continue;
    }
    if (civ.on(20)) continue; // the living market moves prices by itself
    const [w, l] = E.raids[b.planet] || [0, 0];
    let m = b.next + w * civ.CFG.bizRaidWin - l * civ.CFG.bizRaidLoss;
    if (b.mood) { m += b.mood.k === 'boom' ? civ.CFG.bizBoom[1] : -civ.CFG.bizBust[1]; if (--b.mood.left <= 0) b.mood = null; }
    b.price = clampP(b.price * (1 + m));
    b.next = (civ.rand() * 2 - 1) * civ.CFG.bizMove;
  }
  E.raids = {};
  const w = E.war;
  if (w) { // today's contest
    const oa = warOdds(w), aWins = civ.rand() < oa, win = aWins ? w.a : w.b, lose = aWins ? w.b : w.a;
    for (const b of bizIn(win)) if (!b.broke) b.price = clampP(b.price * (1 + civ.CFG.bizWarWin));
    for (const b of bizIn(lose)) if (!b.broke) b.price = clampP(b.price * (1 - civ.CFG.bizWarLose));
    w.won.push(win); w.left--; w.rally = {};
    exNews(`⚔️ Price war, day ${w.won.length}: ${civ.world.planets[win].name} beats ${civ.world.planets[lose].name} (its odds were ${Math.round(100 * (aWins ? oa : 1 - oa))}%).`, 'war');
    if (w.left <= 0) { E.war = null; E.warNext = d + civ.CFG.bizWarEvery; exNews('⚔️ The price war is over. Shares there can be sold again.', 'war'); }
  }
  for (const b of L) if (!b.broke && !held.has(b)) {
    if (b.price <= civ.CFG.bizBroke) { b.broke = { day: d, rescue: null }; b.mood = null; exNews(`💥 BREAKING: ${b.name} (${b.tick}) has gone bust. Anyone can send help to rescue it.`, 'bad'); }
    else if (civ.on(20)) mkTake(b);
    else { const o = civ.world.players[b.owner]; if (o) civ.gain(o.res, { money: Math.round(civ.CFG.bizTake * b.price / 100) }); }
    b.hist.push(b.price); b.hist.length > 15 && b.hist.shift();
  }
  for (const id of new Set(L.map(b => b.planet))) { // booms and busts start tomorrow, so rumours and the paper can hear of them
    if (civ.on(20)) break;
    const B = bizIn(id).filter(b => !b.broke && !b.mood); if (!B.length) continue;
    const pl = civ.world.planets[id], r = civ.rand();
    if (r < civ.CFG.bizBoom[0]) { for (const b of B) b.mood = { k: 'boom', left: civ.CFG.bizBoom[2] }; exNews(`🚀 Boom on ${pl.name}: everyone wants in.`, 'good'); }
    else if (r < civ.CFG.bizBoom[0] + civ.CFG.bizBust[0]) { for (const b of B) b.mood = { k: 'bust', left: civ.CFG.bizBust[2] }; exNews(`🚨 Panic on ${pl.name}: everyone is selling.`, 'bad'); }
  }
  for (const [k, p] of Object.entries(civ.world.players)) {
    const X = p.ex; if (!X) continue;
    for (const r of X.rum) if (r.due === undefined && r.md === undefined && r.d < d) { const b = E.biz[r.biz]; r.due = d; r.right = !!b && (b.price >= r.from) === r.up; }
    if (d % civ.CFG.bizDividendDays) { if (civ.on(24)) X.low = { ...X.held }; continue; }
    let v = 0; for (const [id, n] of Object.entries(X.held)) { const b = E.biz[id]; if (b && !b.broke && n > 0 && !isCo(b)) v += heldDay(X, id) * payPrice(b); }
    let div = Math.floor(v * civ.CFG.bizDividend * (X.dbl >= d ? 2 : 1));
    if (div >= 1) { civ.gain(p.res, { money: div }); if (civ.on(20)) life(X).pay += div; civ.logTo(k, '🪙', `Dividends from the Galaxy Exchange: ${civ.amtText({ money: div })}${X.dbl >= d ? ' (doubled for your rescue)' : ''}.`); }
    if (civ.on(24)) X.low = { ...X.held };
  }
  if (civ.on(32)) upkeepDay(exAt(d));
  if (!E.war && d >= E.warNext) { // the two biggest colony tickers clash
    const C = Object.values(civ.world.planets).filter(pl => pl.colony && colIndex(pl.id) !== null).map(pl => [pl.id, bizIn(pl.id).reduce((a, b) => a + b.price, 0)]).sort((x, y) => y[1] - x[1]);
    if (C.length >= 2) { const [a, b] = [C[0][0], C[1][0]]; E.war = { a, b, left: civ.CFG.bizWarDays, won: [], back: {}, rally: {}, start: d }; exNews(`⚔️ PRICE WAR: ${civ.world.planets[a].name} and ${civ.world.planets[b].name} go head to head for ${civ.CFG.bizWarDays} days. Pick a side; nobody can sell shares there until it ends.`, 'war'); }
    else E.warNext = d + 1;
  }
}
// stage 32: every building level above 5 costs Money each day. Paid in full, or none of it: then those buildings work at level 5 until a payday is paid
function upkeepDay(t) {
  for (const [k, p] of Object.entries(civ.world.players)) {
    const cols = p.colonies.map(id => civ.world.planets[id]).filter(pl => pl && pl.colony && pl.colony.owner === k);
    const due = cols.reduce((a, pl) => a + civ.upkeepOf(pl.colony), 0);
    if (!due) continue;
    for (const pl of cols) civ.settle(pl, Math.min(t, civ.now())); // up to now at the old working levels
    const paid = (p.res.money || 0) >= due, was = cols.some(pl => pl.colony.buildings.some(b => b.lapse));
    if (paid) civ.pay(p.res, { money: due });
    for (const pl of cols) for (const b of pl.colony.buildings) if (b.level > civ.CFG.maxLevel) { if (paid) delete b.lapse; else b.lapse = true; }
    p.upkeep = { due, paid, d: exch().day };
    if (!paid) civ.logTo(k, '🏚️', `You couldn’t pay today’s upkeep of ${civ.amtText({ money: due })} for your buildings above level ${civ.CFG.maxLevel}, so they work at level ${civ.CFG.maxLevel} until a day it is paid.`);
    else if (was) civ.logTo(k, '🏗️', `Upkeep paid (${civ.amtText({ money: due })}): your buildings above level ${civ.CFG.maxLevel} work at full strength again.`);
  }
}
function exTick(t) {
  if (!civ.on(17) || !civ.since(17)) return false;
  const E = exch(), to = exDay(t); let n = 0, m = 0;
  if (civ.on(20)) mkInit(t);
  if (civ.on(20)) m += coInit();
  while (E.day < to && n++ < 60) { if (civ.on(20)) m += mkCatchUp(exAt(E.day + 1)); exSettle(); }
  if (E.day < to) E.day = to;
  if (civ.on(20)) m += mkCatchUp(t);
  const dl = civ.on(20) ? bizDeals(t) : 0;
  return n + m + dl > 0;
}
// ---------- the living market (stage 20) ----------
// world.exch.mk = { d: market day, c: { planet: city }, T: [traders], Q: [planned news] }. Prices sit on the businesses themselves:
// b.base = its usual price, b.h = its last closes, b.flow = shares bought minus sold today, b.lvl = its level.
// A city: { w: how wild, bad: in a panic, since, calm, ral: { end, peak, ups }, lastR, hang, step, ev, cash, sh: the fund's shares }.
// A trader: { c: planet, st: style, d: how eager, s: start purse, g: cash, R: savings, like, hate, out: pulled out, h / r: shares bought with each }.
// Every market day has its own dice (from the galaxy's seed), so catching up late gives the same prices as being there.
const MK_STYLES = ['momentum', 'value', 'loyal', 'spite', 'omens', 'show-off'];
const MK_NEWS = { cantina: ['a famous band books the season', 'a health scare empties the tables'], yard: ['it wins a fleet contract', 'a dry dock fire stops work'], lab: ['a new serum sells out', 'a bad batch is recalled'],
  post: ['it opens a new trade route', 'a convoy goes missing'], mine: ['a rich vein turns up', 'a shaft collapses'] };
const MK_PORT_BIZ = [[['The Soft Landing', 'SOFT', 'cantina'], ['Haven Drydock', 'DOCK', 'yard'], ['Clearwater Labs', 'CLRW', 'lab'], ['Harbor Exchange Co.', 'HARB', 'post'], ['Bluevein Mining', 'BLUV', 'mine']],
  [['The Ember Cup', 'EMBR', 'cantina'], ['Slagworks', 'SLAG', 'yard'], ['Brightcoil Supply', 'COIL', 'lab'], ['Cinder Freight', 'FRGT', 'post']],
  [['Last Light Salvage', 'LAST', 'yard'], ['Oddity Labs', 'ODDT', 'lab'], ['Rimrunner Post', 'RIMR', 'post'], ['Deep Frost Mining', 'FRST', 'mine']]];
const mkMs = () => civ.CFG.mkHours * civ.H, mkAt = d => civ.since(20) + d * mkMs(), mkDay = t => Math.floor((t - civ.since(20)) / mkMs());
const mkPort = id => civ.CFG.mkPorts.find(p => p[0] === id);
const exName = id => { const p = mkPort(id); return p ? p[1] : civ.world.planets[id] ? civ.world.planets[id].name : '?'; };
const life = X => X.life = X.life || { put: 0, got: 0, pay: 0 }; // Money put into shares, got for them, and paid by them since stage 20
const mkPct = m => `${m >= 1 ? 'up' : 'down'} ${Math.round(Math.abs(m - 1) * 100)}%`;
const mkUsual = b => b.h.slice(-31).reduce((a, x) => a + x, 0) / Math.min(31, b.h.length);
function mkDice(n) { return civ.rng(((civ.world.seed | 0) ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0); }
function mkCity(id, w) { // a planet joins the market, with its own traders and a fund
  const M = exch().mk, L = bizIn(id), r = mkDice(hashId(id)), c = M.c[id] = { w, bad: 0, since: 0, calm: -99, ral: null, lastR: -99, hang: 0, step: 1, ev: -9, cash: civ.CFG.mkFund[w] / 2, sh: [] };
  for (const b of L) { b.base = b.base || b.price; b.h = b.h || [b.price]; b.flow = 0; }
  for (let i = 0; i < civ.CFG.mkTraders; i++) {
    const s = Math.round(civ.CFG.mkPurse[0] * (civ.CFG.mkPurse[1] / civ.CFG.mkPurse[0]) ** r()), like = Math.floor(r() * L.length);
    const t = { c: id, st: i % 6, d: civ.round(0.2 + 0.7 * r(), 2), s, g: Math.round(s * 0.6), R: Math.round(s * 0.6), like, hate: L.length > 2 ? (like + 1) % L.length : -1, out: 0, h: L.map(() => 0), r: L.map(() => 0) };
    t.h[like] = Math.floor(s * 0.4 / L[like].price); M.T.push(t);
  }
  c.sh = L.map(b => Math.floor(c.cash / L.length / b.price));
}
function hashId(id) { let h = 7; for (const x of id) h = Math.imul(h, 31) + x.charCodeAt(0) | 0; return h; }
function mkJoin(b) { // a new business on a colony: its planet joins, or its traders get one more to trade
  const M = exch().mk, c = M.c[b.planet]; if (!c) return mkCity(b.planet, 1);
  b.base = b.price; b.h = [b.price]; b.flow = 0; c.sh.push(0);
  for (const t of M.T) if (t.c === b.planet) { t.h.push(0); t.r.push(0); }
}
function mkInit(t) {
  const E = exch(); if (E.mk) return;
  E.mk = { d: Math.max(0, mkDay(t)), c: {}, T: [], Q: [] };
  for (const b of Object.values(E.biz)) b.mood = null;
  for (const id of new Set(Object.values(E.biz).map(b => b.planet))) mkCity(id, 1);
  civ.CFG.mkPorts.forEach(([id], w) => {
    MK_PORT_BIZ[w].forEach(([name, tick, kind], i) => { const k = id + i; E.biz[k] = { id: k, owner: null, planet: id, name, kind, tick: uniqTick(tick, Object.values(E.biz).map(x => x.tick)), price: civ.CFG.bizStart, p0: civ.CFG.bizStart, hist: [civ.CFG.bizStart], next: 0, mood: null, broke: null, made: E.day }; });
    mkCity(id, w);
  });
  for (const p of Object.values(civ.world.players)) if (p.ex) { const X = p.ex; let v = 0; for (const [id, n] of Object.entries(X.held)) if (E.biz[id]) v += n * E.biz[id].price; for (const [id, n] of Object.entries(X.cs)) v += n * (colIndex(id) || 0); life(X).put = Math.round(v); }
  exNews(`🪐 The Galaxy Exchange opens its trading planets: ${civ.CFG.mkPorts.map(p => p[1]).join(', ')}. Traders there buy and sell day and night.`, 'good');
}
function mkCatchUp(t) {
  const M = exch().mk, to = mkDay(t); let n = 0;
  if (to - M.d > civ.CFG.mkCatch) { const skip = to - M.d - civ.CFG.mkCatch; M.d += skip; for (const q of M.Q) q.d += skip; for (const c of Object.values(M.c)) { c.since += skip; c.calm += skip; c.lastR += skip; if (c.ral) c.ral.end += skip; } }
  while (M.d < to) { mkStep(); n++; }
  return n;
}
function mkMove(b, w, q, k = 1) { // q shares bought (or sold, under 0) move the price
  if (!q || b.broke) return;
  b.price = Math.max(civ.CFG.bizMin, Math.min(civ.CFG.bizTop, b.price * Math.max(0.7, Math.min(1.3, 1 + k * civ.CFG.mkImpact[w] * q / (1 + b.price / 100))))); b.flow += q;
}
function mkStep() { // one market day: wobble, news, traders, panics and rallies, the fund, the crowd
  const E = exch(), M = E.mk, d = ++M.d, r = mkDice(d), ru = (a, b) => a + r() * (b - a), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[Math.floor(r() * a.length)], fee = civ.CFG.bizSell;
  const L = {}, T = {}, ids = Object.keys(M.c); for (const id of ids) { L[id] = []; T[id] = []; }
  for (const b of Object.values(E.biz)) if (L[b.planet]) { b.flow = 0; L[b.planet].push(b); }
  for (const t of M.T) T[t.c].push(t);
  const buy = (t, i, money, cash, sh) => { const b = L[t.c][i]; if (b.broke) return; const q = Math.floor(Math.min(t[cash], money) / b.price); if (q > 0) { t[cash] = Math.round(t[cash] - q * b.price); t[sh][i] += q; mkMove(b, M.c[t.c].w, q); } };
  const sell = (t, i, n, cash, sh) => { const b = L[t.c][i], q = Math.min(Math.floor(n), t[sh][i]); if (q > 0 && !b.broke) { t[sh][i] -= q; t[cash] = Math.round(t[cash] + q * b.price * fee); mkMove(b, M.c[t.c].w, -q); } };
  const idx = (id, back = 0) => { let a = 0; for (const b of L[id]) a += (back ? b.h[Math.max(0, b.h.length - back)] : b.price) / b.p0; return 100 * a / L[id].length; };
  const jump = (b, m) => { if (!b.broke) b.price = Math.max(civ.CFG.bizMin, Math.min(civ.CFG.bizTop, b.price * m)); };
  const panic = id => { const c = M.c[id]; c.bad = 1; c.since = d; c.ral = null; exNews(`🚨 Panic on ${exName(id)}: traders pull their Money out.`, 'bad'); for (const t of T[id]) { t.out = 1; L[id].forEach((_, i) => sell(t, i, t.r[i], 'R', 'r')); } };
  const bad = (b, m) => { // bad news for one business: the same kind on other planets picks up the trade
    const g = Math.min(civ.CFG.mkRivalMax, (1 - m) * civ.CFG.mkRival), out = [];
    for (const id of ids) if (id !== b.planet) { const S = L[id].filter(x => x.kind === b.kind && !x.broke); for (const x of S) { jump(x, 1 + g / S.length); out.push(x.name); } }
    return out.length ? ` Rivals gain: ${out.slice(0, 3).join(', ')}.` : '';
  };
  for (const id of ids) { const c = M.c[id]; for (const b of L[id]) { if (b.base < civ.CFG.mkGrowTop) b.base *= 1 + civ.CFG.mkGrow; if (b.broke) continue; b.price *= 1 + ru(-1, 1) * civ.CFG.mkNoise[c.w]; b.price += (b.base - b.price) * civ.CFG.mkPull; if (isCo(b)) coMoves(b, d); } }
  // news is fixed days ahead; insiders trade on it early, so a price creeps before the headline
  for (const id of ids) if (r() < civ.CFG.mkStory[M.c[id].w]) { const wide = r() < civ.CFG.mkWide && L[id].length > 1; M.Q.push({ d: d + civ.CFG.mkLead, c: id, i: wide ? -1 : ri(0, L[id].length - 1), m: pick(wide ? civ.CFG.mkWideMoves : civ.CFG.mkMoves) }); }
  for (const q of M.Q) if (q.i >= 0 && d < q.d && d >= q.d - civ.CFG.mkInsiders) for (const t of T[q.c]) if (r() < civ.CFG.mkInsShare) { if (q.m > 1) buy(t, q.i, t.g * 0.15, 'g', 'h'); else { sell(t, q.i, t.h[q.i] * 0.45, 'g', 'h'); sell(t, q.i, t.r[q.i] * 0.45, 'R', 'r'); } }
  for (const q of M.Q) if (q.d === d) {
    if (q.i < 0) { for (const b of L[q.c]) jump(b, q.m); exNews(`${q.m > 1 ? '🟢' : '🚩'} ${q.m > 1 ? 'Good' : 'Bad'} news across ${exName(q.c)}: every business is ${mkPct(q.m)}.`, q.m > 1 ? 'good' : 'bad'); }
    else { const b = L[q.c][q.i]; if (b.broke) continue; jump(b, q.m); exNews(`${q.m > 1 ? '🟢' : '🚩'} ${b.name} (${b.tick}): ${(MK_NEWS[b.kind] || MK_NEWS.post)[q.m > 1 ? 0 : 1]}, ${mkPct(q.m)}.${q.m < 1 ? bad(b, q.m) : ''}`, q.m > 1 ? 'good' : 'bad'); }
  }
  M.Q = M.Q.filter(q => q.d > d);
  for (const id of ids) if (r() < civ.CFG.mkShock[M.c[id].w] && r() < Math.min(1, L[id].length / 3)) { // big frontier news: the whole planet stampedes
    const i = ri(0, L[id].length - 1), b = L[id][i], up = r() < 0.65, big = r() < 0.15, m = up ? 1 + (big ? ru(0.35, 0.5) : ru(0.1, 0.25)) : 1 - (big ? ru(0.4, 0.55) : ru(0.18, 0.33)); if (b.broke) continue;
    jump(b, m); exNews(`${up ? '🚀' : '💥'} BREAKING: ${b.name} (${b.tick}): ${(MK_NEWS[b.kind] || MK_NEWS.post)[up ? 0 : 1]}, ${mkPct(m)} at once.${up ? '' : bad(b, m)}`, up ? 'good' : 'bad');
    for (const t of T[id]) if (r() < 0.6) { if (up) { buy(t, i, t.R * ru(0.2, 0.6), 'R', 'r'); buy(t, i, t.g * 0.3, 'g', 'h'); } else { const f = ru(0.5, 1); sell(t, i, t.r[i] * f, 'R', 'r'); sell(t, i, t.h[i] * f, 'g', 'h'); } }
  }
  for (const t of M.T) { // every trader follows their own style
    const B = L[t.c], wage = t.s / 100; if (t.g < t.s * 3) t.g = Math.round(t.g + wage);
    let save = t.R; B.forEach((b, i) => { save += t.r[i] * b.price; }); if (save < t.s * 1.5) t.R = Math.round(t.R + wage * 2);
    if (r() >= 0.15 + t.d * 0.6) continue;
    let best = -1e3, worst = 1e3, bi = -1, si = -1; const st = MK_STYLES[t.st];
    B.forEach((b, i) => {
      if (b.broke) return;
      const ratio = b.price / b.base, week = (b.price / b.h[Math.max(0, b.h.length - 8)] - 1) * 100; let x, y;
      if (st === 'momentum') x = y = week; else if (st === 'value') x = y = (1 - ratio) * 100;
      else if (st === 'loyal') { x = (1 - ratio) * 50 + (i === t.like ? 15 : 0); y = 50 - (ratio - 1) * 100; }
      else if (st === 'show-off') { x = b.price / 10; y = ru(-20, 40); } else if (st === 'omens') { x = ru(-20, 20); y = ru(-20, 20); }
      else { x = (1 - ratio) * 40 + (i === t.like ? 20 : 0); y = 10; if (i === t.hate) x = y = -1e3; }
      if (x > best) { best = x; bi = i; } if (t.h[i] > 0 && y < worst) { worst = y; si = i; }
    });
    const out = si >= 0 && (st === 'momentum' ? worst < -4 : st === 'value' ? worst < -8 : st === 'loyal' ? worst < 35 : st === 'spite' ? worst < -500 || r() < 0.15 : worst < 0 && r() < 0.5);
    if (out) sell(t, si, t.h[si] / 3 + 1, 'g', 'h');
    else if (bi >= 0 && (st === 'momentum' ? best > 3 : st === 'value' ? best > 6 : st === 'loyal' ? best > 10 : st === 'omens' ? best > 5 : st === 'spite' ? best > 12 : t.g > t.s / 2)) buy(t, bi, t.g * ru(0.1, 0.3), 'g', 'h');
  }
  for (const id of ids) {
    const c = M.c[id], B = L[id], R = T[id], i0 = idx(id), was = idx(id, 7), old = B[0].h.length >= 7;
    if (c.hang > 0) { c.hang--; for (const b of B) jump(b, 1 / c.step); }
    if (c.bad) { if (d - c.since >= 7 && r() < 0.1 * (d - c.since - 6)) { c.bad = 0; c.calm = d; exNews(`✨ Confidence returns to ${exName(id)}.`, 'good'); if (r() < civ.CFG.mkRelief) c.ev = d; } }
    else if (old && !c.ral && c.hang <= 0 && d - c.calm >= civ.CFG.mkCool && i0 < was * (1 - civ.CFG.mkPanic[c.w])) panic(id);
    if (!c.bad) for (const t of R) if (t.out && r() < 0.15) t.out = 0;
    if (c.ral) {
      c.ral.peak = Math.max(c.ral.peak, i0);
      if (d >= c.ral.end || i0 < c.ral.peak * 0.9) { c.hang = civ.CFG.mkHang; c.step = civ.round((1 + civ.CFG.mkRallyMove) ** (c.ral.ups * civ.CFG.mkGive / civ.CFG.mkHang), 6); c.ral = null; c.lastR = d; exNews(`🪐 The rally on ${exName(id)} is over. Prices cool off.`); for (const t of R) if (r() < 0.5) B.forEach((_, i) => sell(t, i, t.r[i] * 0.2, 'R', 'r')); }
      else { c.ral.ups++; for (const b of B) jump(b, 1 + civ.CFG.mkRallyMove); for (const t of R) if (!t.out) B.forEach((_, i) => buy(t, i, t.R * 0.15 / B.length, 'R', 'r')); }
    } else if (!c.bad && c.hang <= 0 && old && d - c.lastR >= civ.CFG.mkCool && (i0 > was * (1 + civ.CFG.mkRally[c.w]) || c.ev >= d - 1)) {
      c.ral = { end: d + ri(...civ.CFG.mkRallyDays), peak: i0, ups: 0 }; exNews(`🚀 Rally on ${exName(id)}: everyone wants in.`, 'good');
      for (const t of R) if (!t.out) B.forEach((_, i) => { buy(t, i, t.R * 0.35 / B.length, 'R', 'r'); buy(t, i, t.g * 0.2 / B.length, 'g', 'h'); });
    }
    let v = 0; B.forEach((b, i) => { v += c.sh[i] * b.price; }); c.cash += (c.cash + v) * 0.01 / 7; // the planet's fund leans in when prices are high, out when they're low
    const norm = B.reduce((a, b) => a + b.price / b.base, 0) / B.length, part = c.bad ? 0 : c.ral ? 0.75 : norm >= 1.04 ? 0.75 : norm < 0.97 ? 0.25 : 0.5, gap = (part * (c.cash + v) - v) * (c.bad ? 0.5 : 0.2) / B.length;
    B.forEach((b, i) => { if (b.broke) return; const q = gap > 0 ? Math.floor(Math.min(gap, c.cash) / b.price) : -Math.min(c.sh[i], Math.floor(-gap / b.price)); if (q) { c.sh[i] += q; c.cash -= q * b.price * (q < 0 ? fee : 1); mkMove(b, c.w, q); } });
    c.cash = Math.round(c.cash);
    const fl = B.map(b => b.flow), thr = c.ral ? 5 : 20; // the crowd follows big buying and selling
    for (const t of R) { if (t.out) continue; if (t.R > 500 && !c.bad) buy(t, r() < 0.5 ? t.like : ri(0, B.length - 1), t.R * 0.05, 'R', 'r'); fl.forEach((x, i) => { if (x >= thr) buy(t, i, t.R * Math.min(0.3, x / 600), 'R', 'r'); else if (x <= -thr) sell(t, i, t.r[i] * Math.min(0.3, -x / 600), 'R', 'r'); }); }
    for (const b of B) { b.price = clampP(b.price); b.base = civ.round(b.base, 3); b.h.push(b.price); if (b.h.length > 43) b.h.shift(); }
  }
  for (const [k, p] of Object.entries(civ.world.players)) if (p.ex) {
    for (const x of p.ex.rum) if (x.md !== undefined && x.due === undefined && x.md <= d) { x.due = E.day; x.right = x.truth; }
  }
}
function mkRaid(id, won) { // a raid on a colony moves its businesses at once
  const m = won ? 1 + civ.CFG.bizRaidWin : 1 - civ.CFG.bizRaidLoss;
  for (const b of bizIn(id)) if (!b.broke) b.price = clampP(b.price * m);
  if (!won) exNews(`🚩 Raiders hit ${exName(id)}: its businesses are ${mkPct(m)}.`, 'bad');
}
const exCap = (key, id) => { // Money's worth of shares one player can hold on a planet
  const P = civ.CFG.mkPorts.findIndex(p => p[0] === id); if (P >= 0) return civ.CFG.mkPortCap[P];
  const pl = civ.world.planets[id]; if (!pl || !pl.colony) return civ.CFG.mkCap[0];
  return Math.round(civ.CFG.mkCap[civ.derive(pl).tier] * Math.max(1, ...bizIn(id).map(b => b.lvl || 1)) ** 0.5 * (pl.colony.owner === key ? (civ.on(24) ? civ.CFG.capOwn24 : civ.CFG.mkCapOwn) : civ.on(24) ? civ.CFG.capFriend24 : 1));
};
const ownCap = b => { const pl = civ.world.planets[b.planet]; return Math.round(civ.CFG.mkCap[pl && pl.colony ? civ.derive(pl).tier : 0] * civ.CFG.capOwn24); }; // stage 24: shares in your own business, wherever it stands
// Stage 24: the price slides along one curve however a trade is cut up. With the old step rule (at most 30% a trade) buying in bits and selling in one go was endless Money
const mkSlope = w => civ.CFG.mkPlayer * civ.CFG.mkImpact[w];
function mkSlide(p0, kq) { // price after a trade; kq = slope x shares, under 0 when selling: ln(p1 / p0) + (p1 - p0) / 100 = kq
  const f = p => Math.log(p / p0) + (p - p0) / 100; if (kq >= f(civ.CFG.bizTop)) return civ.CFG.bizTop; if (kq <= f(civ.CFG.bizMin)) return civ.CFG.bizMin;
  let p = p0; for (let i = 0; i < 40; i++) { const d = (f(p) - kq) / (1 / p + 0.01); p = Math.max(civ.CFG.bizMin, Math.min(civ.CFG.bizTop, p - d)); if (Math.abs(d) < 1e-9) break; } return p;
}
function mkWorth(p0, k, q) { // [Money for q shares, the price after]; past the lowest and highest price the rest trades at that price
  const p1 = mkSlide(p0, k * q), used = (Math.log(p1 / p0) + (p1 - p0) / 100) / k; return [Math.abs((p1 - p0 + (p1 * p1 - p0 * p0) / 200) / k) + Math.max(0, Math.abs(q) - Math.abs(used)) * p1, p1];
}
function mkStake(b, money) { // the stake of a bidding war buys shares at what they really cost; how many
  const c = exch().mk && exch().mk.c[b.planet]; if (!civ.on(24) || !c) return Math.floor(money / b.price);
  const k = mkSlope(c.w), p0 = b.price, p1 = Math.min(civ.CFG.bizTop, Math.sqrt(10000 + 200 * (k * money + p0 + p0 * p0 / 200)) - 100), cost = (p1 - p0 + (p1 * p1 - p0 * p0) / 200) / k;
  const n = Math.floor((Math.log(p1 / p0) + (p1 - p0) / 100) / k + Math.max(0, money - cost) / p1); b.price = clampP(p1); b.flow = (b.flow || 0) + n; return n;
}
// What a trade would do: [Money paid or got, what to move]. Planet shares spread over every business there
function mkQuote(b, id, n, sell) {
  if (isCo(b)) return { money: sell ? Math.floor(n * b.price * civ.CFG.bizSell) : Math.ceil(n * b.price), go() {} }; // stage 37: today's price for every share; what others buy moves it later (coNote)
  const w = exch().mk.c[id].w, L = b ? [b] : bizIn(id).filter(x => !x.broke), sum = b ? 0 : bizIn(id).reduce((a, x) => a + x.price, 0), q = b ? n : n * colIndex(id) / sum; let v = b ? 0 : q * bizIn(id).filter(x => x.broke).reduce((a, x) => a + x.price, 0);
  if (civ.on(24)) { const to = L.map(x => { const [m, p1] = mkWorth(x.price, mkSlope(w), sell ? -q : q); v += m; return p1; }); return { money: sell ? Math.floor(v * civ.CFG.bizSell) : Math.ceil(v), go: () => L.forEach((x, i) => { x.flow = (x.flow || 0) + (sell ? -q : q); x.price = clampP(to[i]); }) }; }
  for (const x of L) { const p1 = Math.max(civ.CFG.bizMin, Math.min(civ.CFG.bizTop, x.price * Math.max(0.7, Math.min(1.3, 1 + (sell ? -1 : 1) * civ.CFG.mkPlayer * civ.CFG.mkImpact[w] * q / (1 + x.price / 100))))); v += q * (x.price + p1) / 2; }
  return { money: sell ? Math.floor(v * civ.CFG.bizSell) : Math.ceil(v), go: () => { for (const x of L) { mkMove(x, w, sell ? -q : q, civ.CFG.mkPlayer); x.price = clampP(x.price); } } };
}
// Block 2 stage 1: the most shares one "Buy max" can get: what your Money and the caps allow, with the price rising as you buy
function mkMaxBuy(key, b, id) {
  const p = civ.world.players[key], X = exMe(p), have = b ? X.held[b.id] || 0 : X.cs[id] || 0, co = isCo(b), cap = co && b.owner === key ? Infinity : exCap(key, id), used = heldIn(p, id);
  const fits = n => { const m = mkQuote(b, id, n, false).money; return civ.canPay(p.res, { money: m }) && used + m <= cap && !(civ.on(24) && !co && b && b.owner === key && have * b.price + m > ownCap(b)); };
  if (co) { let n = coLeft(b); while (n > 0 && !fits(n * civ.CFG.co37.unit)) n--; return n * civ.CFG.co37.unit; }
  let lo = 0, hi = 100000;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid - 1; }
  return lo;
}
function mkTrade(key, body, n, sell) {
  const p = civ.world.players[key], X = exMe(p), E = exch(), b = body.biz ? civ.get(E.biz, String(body.biz)) : null, id = b ? b.planet : String(body.col || ''), co = isCo(b), U = co ? civ.CFG.co37.unit : 1; // stage 37: n counts company shares
  n *= U;
  if (!b && !(Object.hasOwn(E.mk.c, id) && colIndex(id) !== null)) return 'Pick a business or a planet ticker.';
  const bag = b ? X.held : X.cs, k = b ? b.id : id, have = bag[k] || 0;
  if (b && b.broke) return `${b.name} is bust: no trading until it is rescued.`;
  if (body.max === true) { // sell: everything not held back by a promise to a CEO. buy: as many as you can
    const q = sell && civ.on(34) && b && X.pitch && X.pitch[k];
    n = sell ? have - (q && q.lock > civ.now() ? Math.min(have, q.n) : 0) : mkMaxBuy(key, b, id);
    if (n < 1) { if (!sell && co && !coLeft(b)) return `All ${civ.CFG.co37.shares} shares of ${b.name} are taken. Somebody has to sell first.`; if (!sell) return 'You can’t buy any more here: not enough Money, or you are at your cap.'; if (!have) return 'You have no shares there.'; n = U; } // n = 1 gets the promise message below
  }
  if (sell) {
    if (warFreeze(id)) return 'A price war is on there: nobody can sell until it ends.';
    if (b && X.lock[b.id] > E.day) return `You promised to stand by ${b.name}: no selling until day ${X.lock[b.id]}.`;
    if (have < n) return `You have ${have / U} of those shares.`;
    if (civ.on(34) && b && X.pitch && X.pitch[k]) { const q = X.pitch[k]; if (q.lock > civ.now() && have - n < q.n) return `You promised to hold ${civ.fmtN(q.n / U)} shares of ${b.name} until ${new Date(q.lock).toUTCString().slice(5, 22)} UTC. You can sell ${civ.fmtN(Math.max(0, have - q.n) / U)} now.`; if (have - n < q.n) delete X.pitch[k]; }
    const Q = mkQuote(b, id, n, true); Q.go(); civ.gain(p.res, { money: Q.money }); life(X).got += Q.money; bag[k] = have - n; if (co && b.owner !== key) coNote(b, -n / U); if (b && X.low && X.low[k] > have - n) X.low[k] = have - n;
    if (!bag[k]) delete bag[k];
  } else {
    if (civ.on(24) && !b && bizIn(id).some(x => x.broke)) return `A business on ${exName(id)} is bust: no new planet shares until it is rescued.`;
    if (co && n > coLeft(b) * U) { const l = coLeft(b); return l ? `Only ${l} of the ${civ.CFG.co37.shares} shares of ${b.name} ${l === 1 ? 'is' : 'are'} left.` : `All ${civ.CFG.co37.shares} shares of ${b.name} are taken. Somebody has to sell first.`; }
    const Q = mkQuote(b, id, n, false), cap = co && b.owner === key ? Infinity : exCap(key, id);
    if (!civ.canPay(p.res, { money: Q.money })) return `${n / U} shares cost ${civ.amtText({ money: Q.money })}.`;
    if (civ.on(24) && !co && b && b.owner === key) { const own = ownCap(b); if (have * b.price + Q.money > own) return `You can hold at most ${civ.amtText({ money: own })} in shares of your own business. Let other players back it, and put your Money into theirs.`; }
    if (heldIn(p, id) + Q.money > cap) return `That passes your ${civ.amtText({ money: cap })} cap on ${exName(id)}.`;
    civ.pay(p.res, { money: Q.money }); Q.go(); life(X).put += Q.money; bag[k] = have + n; if (co && b.owner !== key) coNote(b, n / U);
  }
  if (X.traded !== E.day) { X.traded = E.day; X.savvy = Math.min(100, X.savvy + 1); }
  return null;
}
function mkTalk(X) { // a rumour about news that is already on its way
  const E = exch(), M = E.mk, sv = X.savvy, reach = civ.CFG.mkReach[civ.CFG.bizSavvyTiers.filter(t => sv >= t).length], C = M.Q.filter(q => q.d - M.d <= reach), truth = civ.rand() < exTruth(sv), ids = Object.keys(M.c);
  let pl, b, up, md, m;
  if (truth && C.length) { const q = C[Math.floor(civ.rand() * C.length)]; pl = q.c; b = q.i < 0 ? null : bizIn(pl)[q.i]; up = q.m > 1; md = q.d; m = q.m; }
  else if (truth) { pl = ids[Math.floor(civ.rand() * ids.length)]; const c = M.c[pl]; const r = { d: E.day, biz: null, up: !c.bad, truth: true, right: true, due: E.day, who: 'The barbot', text: `${c.ral ? `They're piling in on ${exName(pl)}. It won't last for ever` : c.bad ? `Nobody dares to buy on ${exName(pl)} right now` : `Nothing big is coming on ${exName(pl)} that I know of`}.` }; X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12); return { rumour: r }; }
  else { pl = ids[Math.floor(civ.rand() * ids.length)]; const L = bizIn(pl); b = civ.rand() < civ.CFG.mkWide ? null : L[Math.floor(civ.rand() * L.length)]; const S = b ? civ.CFG.mkMoves : civ.CFG.mkWideMoves; m = S[Math.floor(civ.rand() * S.length)]; up = m > 1; md = M.d + 1 + Math.floor(civ.rand() * reach); }
  const what = b ? `${b.name} (${b.tick})` : `everything on ${exName(pl)}`, hrs = Math.max(1, Math.round((mkAt(md) - civ.now()) / civ.H));
  const text = sv < civ.CFG.bizSavvyTiers[1] ? `Things look ${up ? 'bright' : 'grim'} on ${exName(pl)}, if you ask me.` : sv < civ.CFG.bizSavvyTiers[3] ? `${up ? 'Good' : 'Bad'} news is coming for ${what}. Mark my words.`
    : `${up ? 'Good' : 'Bad'} news for ${what} in about ${hrs} h: ${mkPct(m)}.`;
  const r = { d: E.day, biz: b ? b.id : null, up, truth, text, md, who: ['Old Zed', 'Pip the Docker', 'Captain Mira', 'A Zorbian trader', 'The barbot'][Math.floor(civ.rand() * 5)] };
  X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12);
  return { rumour: r };
}
const bizOutside = (b, due) => Object.entries(civ.world.players).reduce((a, [k, p]) => { if (k === b.owner || !p.ex) return a; const n = due ? heldDay(p.ex, b.id) : p.ex.held[b.id] || 0, v = n * (due ? payPrice(b) : b.price); return a + v * (civ.on(34) ? 1 + (civ.CFG.ceo34.ownerX - 1) * pitchPart(p.ex, b.id, n) : 1); }, 0); // what other players hold in it (stage 34: shares from a CEO's pitch count ownerX)
const bizBonus = (b, due) => Math.min(civ.on(24) ? civ.CFG.bizBackMax24 : civ.CFG.bizBackMax, civ.CFG.bizBack * bizOutside(b, due) / civ.CFG.bizBackPer);
// stage 24: what a business is follows from where it stands: 85% of its takings for sure, and up to 35% more from the colony around it
const BIZ_SITE = {
  cantina: { per: 0.005, text: 'Earns more with more colonists.', of: (pl, d) => pl.colony.pop },
  yard: { per: 0.07, text: 'Earns more next to a big Spaceport.', of: pl => civ.spaceportLevel(pl) },
  lab: { per: 0.03, text: 'Earns more with more Research Lab levels.', of: pl => kindLevels(pl, 'lab') },
  post: { per: 0.04, text: 'Earns more with more Trade Market levels.', of: pl => kindLevels(pl, 'market') },
};
const kindLevels = (pl, kind) => pl.colony.buildings.reduce((a, b) => a + (b.kind === kind ? civ.levelOf(b) : 0), 0);
const bizSite = (pl, kind) => { const S = BIZ_SITE[kind]; return S && pl && pl.colony ? civ.round(0.85 + Math.min(0.35, S.per * S.of(pl)), 2) : 1; };
const bizTakes = (b, due) => { // due = today's payday: only what was held all day counts
  // a business whose colony fell makes nothing until somebody lives there again. Its owner can live somewhere else (business deals)
  const base = (civ.on(24) ? civ.CFG.bizTake24 : civ.CFG.bizTake) * payPrice(b) / 100 * (1 + civ.CFG.bizGrowTake * ((b.lvl || 1) - 1)) * (1 + bizBonus(b, due)), pl = civ.world.planets[b.planet];
  if (!civ.on(24) || !b.owner) return Math.round(base);
  return pl && pl.colony ? Math.round(base * (bizSite(pl, b.kind) + (civ.mods(civ.world.players[b.owner]).bizMore || 0) + (civ.on(34) ? backBoost(b.owner, due) : 0) + (civ.roleOf(pl.colony) === 'factory' ? civ.CFG.factoryBiz : 0) + civ.CFG.cargoBiz * Math.min(3, civ.dockedAt(pl).filter(s => s.cls === 'cargo').length)) * (bizLow(b) ? civ.CFG.bizLow31 : 1)) : 0;
};
function mkTake(b) { // a business's takings for the day: the owner, and a cut on top for Partners and Co-owners (from stage 31 for every stake, in proportion to its size)
  const o = civ.world.players[b.owner]; if (!o) return;
  const v = bizTakes(b, true), co = isCo(b), per = co ? coDay(b) / civ.CFG.co37.unit : 0; civ.gain(o.res, { money: v }); // per: stage 37, what one of the market's shares pays
  if (co && o.ex) { const m = Math.round(per * heldDay(o.ex, b.id)); if (m) { civ.gain(o.res, { money: m }); life(o.ex).pay += m; } }
  const mat = civ.on(32) && MAT_OF[b.kind], made = mat && v > 0 ? Math.max(b.lvl || 1, Math.round(v / civ.CFG.matPer32)) : 0; // stage 32: the owner keeps matOwn32 of what it makes, and every stake gets a part on top
  if (made) { const own = Math.max(1, Math.round(made * civ.CFG.matOwn32)); civ.gain(o.res, { [mat]: own }); life(o.ex || exMe(o)).made = (life(o.ex).made || 0) + own; }
  for (const [k, p] of Object.entries(civ.world.players)) if (k !== b.owner && p.ex) {
    if (made) { const w = heldDay(p.ex, b.id) * payPrice(b), m = civ.round(made * civ.CFG.matPart32 * stakePerk(w), 2); if (m > 0) { civ.gain(p.res, { [mat]: m }); life(p.ex).mat = civ.round((life(p.ex).mat || 0) + m, 2); } }
    const boost = civ.on(34) ? 1 + (civ.CFG.ceo34.backerX - 1) * pitchPart(p.ex, b.id, heldDay(p.ex, b.id)) : 1; // stage 34: shares from a CEO's pitch pay backerX
    const cut = Math.round(boost * (co ? per * heldDay(p.ex, b.id) : v * (civ.on(24) ? stakeCut(heldDay(p.ex, b.id) * payPrice(b)) * (made ? 1 - civ.CFG.matSwap32 : 1) : civ.CFG.bizCut[tierIn(p, b)]) + (civ.on(24) && v ? bizYield() * heldDay(p.ex, b.id) * payPrice(b) : 0))); if (cut) { civ.gain(p.res, { money: cut }); life(p.ex).pay += cut; }
  }
}
const BIZ_GROW = { cantina: { money: 12000, food: 1500 }, yard: { money: 12000, metal: 8000, titanium: 80 }, lab: { money: 12000, science: 2500, crystal: 150 }, post: { money: 12000, minerals: 5000, energy: 5000 } }; // stage 24: every kind grows on something else
const growCost = b => (civ.on(24) ? civ.scaleAmt(BIZ_GROW[b.kind] || BIZ_GROW.post, civ.CFG.bizGrowX24 ** ((b.lvl || 1) - 1)) : { money: Math.round(civ.CFG.bizGrow * civ.CFG.bizGrowX ** ((b.lvl || 1) - 1)) });
// what the next level still needs from other players' shares, or 0
const backNeed = b => { const n = civ.on(24) && civ.CFG.bizNeed[(b.lvl || 1) + 1] || 0; return n && Object.entries(civ.world.players).some(([k, p]) => k !== b.owner && p.home) ? Math.max(0, Math.ceil(n - bizOutside(b))) : 0; };
// stage 24: every kind of business has a perk for its owner, and a part of it for Partners and Co-owners: the best one you own plus the best one you back
const BIZ_PERK = { cantina: { step: 0.03, text: 'Money from your taxes and markets' }, yard: { step: 0.06, text: 'off building and upgrading ships' }, lab: { step: 0.04, text: 'off all research' }, post: { step: 0.04, text: 'off what you buy at the Galaxy Market' } };
function perkOf(p, kind) {
  if (!civ.on(24) || !p || !civ.world.exch) return 0;
  let own = 0, part = 0;
  for (const id in civ.world.exch.biz) {
    const b = civ.world.exch.biz[id]; if (b.kind !== kind || b.broke || !b.owner) continue;
    const pl = civ.world.planets[b.planet]; if (!pl || !pl.colony || !civ.world.players[b.owner]) continue;
    if (civ.world.players[b.owner] === p) own = Math.max(own, b.lvl || 1);
    else if (p.ex && p.ex.held[id]) part = Math.max(part, (b.lvl || 1) * (civ.on(31) ? stakePerk(p.ex.held[id] * b.price) : civ.CFG.perkPartner[tierIn(p, b)]));
  }
  return own || part ? Math.min(civ.CFG.perkMax, civ.round(BIZ_PERK[kind].step * (own + part), 3)) : 0;
}
function bizGrow(key, id) {
  const p = civ.world.players[key], b = civ.get(exch().biz, id);
  if (!b || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  if ((b.lvl || 1) >= civ.CFG.bizLevels) return 'It’s already at the top level.';
  const need = backNeed(b); if (need) return `Level ${(b.lvl || 1) + 1} needs backers: other players have to hold ${civ.amtText({ money: need })} more in shares of ${b.name}. They earn from it too.`;
  const cost = growCost(b); if (!civ.canPay(p.res, cost)) return `Its next level costs ${civ.amtText(cost)}.`;
  civ.pay(p.res, cost); b.lvl = (b.lvl || 1) + 1;
  if (isCo(b)) { const f = 1 + civ.CFG.co37.lvlWorth; b.price = clampP(b.price * f); if (b.base) b.base = Math.min(civ.CFG.bizTop, b.base * f); }
  exNews(`🏗️ ${b.name} (${b.tick}) grows to level ${b.lvl}.`, 'good');
  return null;
}
const coX = b => (isCo(b) ? civ.CFG.co37.unit : 1); // the page shows company shares and their price
function coTrend(b) { // what buying by other players is doing to the price: still to come in percent, and in how many hours
  const L = b.moves || []; return { pct: civ.round(100 * (L.reduce((a, v) => a * v.f ** v.left, 1) - 1), 1), hours: Math.max(0, ...L.map(v => v.left)) * civ.CFG.mkHours, size: L.length ? Math.max(...L.map(v => v.size)) : null, today: b.win ? b.win.n : 0 };
}
function mkView(key) { // what the living market adds to the Exchange screen
  const E = exch(), M = E.mk, p = civ.world.players[key], X = exMe(p), ids = Object.keys(M.c), r1 = x => Math.round(x * 10) / 10;
  const worth = ids.reduce((a, id) => a + heldIn(p, id), 0), l = life(X);
  return { md: M.d, next: mkAt(M.d + 1), start: civ.since(20), traders: M.T.length, worth: Math.round(worth), life: { ...l, profit: Math.round(worth + l.got + l.pay - l.put) },
    cities: Object.fromEntries(ids.map(id => { const c = M.c[id], L = bizIn(id), n = Math.min(...L.map(b => b.h.length)), P = L.reduce((a, b) => a + b.p0, 0);
      return [id, { mood: c.ral ? 'rally' : c.bad ? 'panic' : c.hang > 0 ? 'cooling' : 'steady', wild: c.w, port: !!mkPort(id), type: mkPort(id) ? mkPort(id)[3] : civ.world.planets[id].type, cap: exCap(key, id), hist: Array.from({ length: n }, (_, i) => r1(100 * L.reduce((a, b) => a + b.h[b.h.length - n + i], 0) / P)) }]; })),
    biz: Object.fromEntries(Object.values(E.biz).map(b => [b.id, { h: b.h.map(x => r1(x * coX(b))), usual: r1(mkUsual(b) * coX(b)), lvl: b.lvl || 1, grow: b.owner === key && (b.lvl || 1) < civ.CFG.bizLevels ? growCost(b) : null, bonus: Math.round(100 * bizBonus(b)), ...(civ.on(24) && b.owner ? { need: backNeed(b), out: Math.round(bizOutside(b)) } : {}) }])) };
}
function exchView(key) {
  if (!civ.on(17)) return undefined;
  const E = exch(), p = civ.world.players[key], X = exMe(p), d = E.day;
  const ch = (b, k) => b.hist.length > k ? Math.round(1000 * (b.price / b.hist[b.hist.length - 1 - k] - 1)) / 10 : 0;
  const cols = [...new Set(Object.values(E.biz).map(b => b.planet))].map(id => { const pl = civ.world.planets[id], i = colIndex(id), y = colIndex(id, 1);
    return { planet: id, name: exName(id), owner: pl ? (civ.world.players[pl.colony && pl.colony.owner] || {}).name : undefined, tick: i === null ? null : pl ? pl.colony && pl.colony.exTick : mkPort(id)[2], index: i, ch: i !== null && y ? Math.round(1000 * (i / y - 1)) / 10 : 0,
      status: colStatus(id), sell: sellRate(id), held: X.cs[id] || 0, worth: Math.round(heldIn(p, id)), war: warFreeze(id) }; });
  const w = E.war;
  return { day: d, next: exAt(d + 1), savvy: X.savvy, truth: exTruth(X.savvy), talks: civ.CFG.bizTalks - (X.talk[0] === d ? X.talk[1] : 0), round: X.round === d, dbl: X.dbl >= d ? X.dbl : null,
    paper: X.paper === d ? exPaper() : null, rumours: X.rum.slice(0, 6), feed: E.feed.slice(0, civ.on(20) ? 25 : 15), ...(civ.on(20) ? { mk: mkView(key) } : {}),
    biz: Object.values(E.biz).map(b => ({ id: b.id, name: b.name, kind: b.kind, tick: b.tick, planet: b.planet, where: exName(b.planet), owner: (civ.world.players[b.owner] || {}).name, mine: b.owner === key,
      price: civ.round(b.price * coX(b), 2), ch: ch(b, 1), wk: ch(b, 7), hist: isCo(b) ? b.hist.map(x => civ.round(x * coX(b), 2)) : b.hist, held: (X.held[b.id] || 0) / coX(b),
      ...(isCo(b) ? { co: { left: coLeft(b), ...(b.moves || b.win ? { move: coTrend(b) } : {}), day: civ.round(coDay(b), 2), next: civ.round(civ.CFG.co37.pool / civ.CFG.co37.shares * civ.CFG.co37.lvl, 2) } } : {}), tier: tierIn(p, b), ...(civ.on(31) && b.owner && b.owner !== key && X.held[b.id] ? { cut: civ.round(stakeCut(X.held[b.id] * b.price), 4), part: civ.round(stakePerk(X.held[b.id] * b.price), 3) } : {}), mood: b.mood && b.mood.k, take: b.broke ? 0 : civ.on(20) ? bizTakes(b) : Math.round(civ.CFG.bizTake * b.price / 100),
      broke: b.broke ? { day: b.broke.day, by: b.broke.rescue ? (civ.world.players[b.broke.rescue.by] || {}).name : null, lands: b.broke.rescue ? b.broke.rescue.lands : null, self: b.broke.day + civ.CFG.bizSelfDays } : null,
      lock: X.lock[b.id] > d ? X.lock[b.id] : null, ...(bizLow(b) ? { low: true } : {}), ...(civ.on(36) && b.owner === key ? { holders: holdersOf(b) } : {}) })),
    cols, war: w ? { a: w.a, b: w.b, an: civ.world.planets[w.a].name, bn: civ.world.planets[w.b].name, left: w.left, won: w.won, side: w.back[key] || null, odds: Math.round(100 * warOdds(w)), rallied: key in (w.rally || {}),
      backA: Math.round(warBack(w, w.a)), backB: Math.round(warBack(w, w.b)), mine: { [w.a]: Math.round(heldIn(p, w.a) / 10), [w.b]: Math.round(heldIn(p, w.b) / 10) } } : null,
    warNext: w ? null : exAt(E.warNext),
    room: p.colonies.filter(id => civ.world.planets[id] && civ.world.planets[id].colony && !bizNoRoom(key, id)).map(id => ({ id, name: civ.world.planets[id].name })),
    ...(civ.on(31) ? { noRoom: p.colonies.filter(id => civ.world.planets[id] && civ.world.planets[id].colony && bizNoRoom(key, id)).map(id => ({ id, name: civ.world.planets[id].name, why: bizNoRoom(key, id) })) } : {}),
    mineN: Object.values(E.biz).filter(b => b.owner === key).length, ...(civ.on(34) ? { backN: backCount(key), boost: backBoost(key), ceo: ceoView(key) } : {}), ...(civ.on(20) ? dealsView(key) : {}),
    ...(civ.on(24) ? { cost: bizCostNow(key), perks: Object.fromEntries(Object.keys(BIZ_PERK).map(k => [k, perkOf(p, k)])), sites: Object.fromEntries(p.colonies.map(id => [id, Object.fromEntries(Object.keys(BIZ_KINDS).map(k => [k, bizSite(civ.world.planets[id], k)]))])) } : {}) };
}
// stage 36: who holds shares in a business, for its owner only. Biggest stake first. part = their share of the business's perk
function holdersOf(b) {
  return Object.entries(civ.world.players).filter(([k, o]) => k !== b.owner && o.ex && (o.ex.held[b.id] || 0) > 0).map(([, o]) => { const n = o.ex.held[b.id], v = n * b.price;
    return { name: o.name, ...(isCo(b) ? { back: Math.ceil(civ.CFG.co37.unit * b.price * civ.CFG.co37.back) } : {}), n: n / coX(b), worth: Math.round(v), tier: tierIn(o, b), part: civ.round(stakePerk(v), 3) }; }).sort((x, y) => y.n - x.n || (x.name < y.name ? -1 : 1));
}
function ceoView(key) { // stage 34: your businesses' CEOs, your idle Liners, the colonies they can visit, and your boosted stakes
  const p = civ.world.players[key], E = exch(), t = civ.now(), pn = id => (civ.world.planets[id] || {}).name || '?';
  return {
    mine: Object.values(E.biz).filter(b => b.owner === key && !b.broke).map(b => { const c = ceoOf(b), q = c.away && (E.pitch || {})[c.away];
      return { biz: b.id, name: b.name, ceo: c.name, max: pitchMax(b), ...(isCo(b) ? { have: Math.floor((exMe(p).held[b.id] || 0) / civ.CFG.co37.unit), left: coLeft(b) } : {}), away: q ? { to: pn(q.planet), host: (civ.world.players[q.host] || {}).name, money: q.money, ...(q.swap ? { swap: q.swap } : {}), lockH: q.lockH, opens: q.opens, ends: q.ends, done: q.done, ...(civ.on(37) ? { back: ((p.ships.find(x => x.id === q.ship) || {}).mission || {}).back } : {}) } : null }; }),
    liners: p.ships.filter(s => s.cls === 'tourist' && !s.mission && s.hp > 0 && civ.world.planets[s.at]).map(s => ({ id: s.id, name: s.name, at: pn(s.at) })),
    to: Object.entries(civ.world.players).filter(([k]) => k !== key).flatMap(([k, o]) => o.colonies.filter(id => civ.world.planets[id] && civ.world.planets[id].colony).map(id => ({ id, name: pn(id), owner: o.name }))),
    held: Object.entries((p.ex && p.ex.pitch) || {}).filter(([id, q]) => q.until > t && E.biz[id]).map(([id, q]) => ({ biz: id, name: E.biz[id].name, n: q.n / (isCo(E.biz[id]) ? civ.CFG.co37.unit : 1), until: q.until, lock: q.lock > t ? q.lock : null })),
    open: Object.values(E.pitch || {}).filter(q => q.host === key && !q.done && q.opens <= t && q.ends > t && E.biz[q.biz]).map(q => ({ id: q.id, biz: q.biz, name: E.biz[q.biz].name, ceo: ceoOf(E.biz[q.biz]).name, planet: pn(q.planet), planetId: q.planet, ...(civ.on(37) ? { v: visitorsAt(q.planet, key).find(v => v.pitch && v.pitch.id === q.id) } : {}) })),
  };
}
function dealsView(key) { // the takeover picker, the cost of a new business, offers and bidding wars
  const E = exch(), X = exMe(civ.world.players[key]), nm = k => (civ.world.players[k] || {}).name || '?', bn = id => E.biz[id] ? E.biz[id].name : '?', full = bizFull();
  return { ai: aiBiz().map(b => ({ id: b.id, name: b.name, tick: b.tick, where: exName(b.planet), price: b.price })).sort((x, y) => x.price - y.price), full, startCost: bizCostNow(key),
    minBid: full ? Object.fromEntries(Object.values(E.biz).filter(b => b.owner && b.owner !== key).map(b => [b.id, bizMinBid(b)])) : {}, bwNext: X.bwNext > civ.now() ? X.bwNext : null,
    offersIn: Object.values(E.offers || {}).filter(o => E.biz[o.biz] && E.biz[o.biz].owner === key).map(o => ({ id: o.id, biz: o.biz, name: bn(o.biz), from: nm(o.from), money: o.money, ends: o.at + civ.CFG.bizOfferDays * 24 * civ.H })),
    offersOut: Object.values(E.offers || {}).filter(o => o.from === key).map(o => ({ id: o.id, biz: o.biz, name: bn(o.biz), owner: nm((E.biz[o.biz] || {}).owner), money: o.money, ends: o.at + civ.CFG.bizOfferDays * 24 * civ.H })),
    bw: Object.entries(E.bw || {}).filter(([id]) => E.biz[id]).map(([id, w]) => ({ biz: id, name: bn(id), by: nm(w.by), owner: nm(E.biz[id].owner), a: w.a, o: w.o, end: w.end, side: w.by === key ? 'a' : E.biz[id].owner === key ? 'o' : null })) };
}

Object.assign(civ, {
  kindLevels, bizIn, clampP, goods, buyRate, goodsRate, BIZ_KINDS, BIZ_PORT_KINDS, BIZ_TIER, MAT_OF, BIZ_PERK, bizYield, BIZ_SITE, coLeft, backBoost,
  bizTakes,
});
