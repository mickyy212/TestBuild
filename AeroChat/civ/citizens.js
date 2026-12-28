// Star Colonies: colonists: names, families, moving between colonies.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  folkFloor, folkStarve, moveArrive, folkTourBack, folkKill, hashStr, citizensOf, folkView, moveView, folkTourGo, movePick, movePrice, folkOrphans,
  syncFolk,
});

// ---------- named colonists (from the Legacy build: same names there, same people) ----------
const FIRST = ['Ada', 'Bram', 'Cleo', 'Dov', 'Esme', 'Finn', 'Greta', 'Hal', 'Iris', 'Jory', 'Kit', 'Lena', 'Milo', 'Nell', 'Oren', 'Pia', 'Quill', 'Rosa', 'Sol', 'Tova', 'Ugo', 'Vera', 'Wren', 'Xan', 'Yara', 'Zed', 'Ansel', 'Bea', 'Cass', 'Dara', 'Eli', 'Fern', 'Gus', 'Hana', 'Ivo', 'June'];
const LAST = ['Abara', 'Brightwater', 'Castell', 'Dunmore', 'Ekwe', 'Farrow', 'Gale', 'Holm', 'Ishida', 'Juno', 'Kestrel', 'Lark', 'Moreau', 'Nakai', 'Okafor', 'Pell', 'Quint', 'Rook', 'Sato', 'Teague', 'Underhill', 'Vance', 'Wilde', 'Yoon'];
const TRAITS = {
  green: { name: 'Green Thumb', desc: 'Grew up on a farm deck.' }, spark: { name: 'Sparky', desc: 'Can fix any generator.' },
  digger: { name: 'Digger', desc: 'Happiest underground.' }, cheer: { name: 'Cheerful', desc: 'Keeps everyone going.' },
  brave: { name: 'Steady Nerves', desc: 'Was there for the raids.' }, quiet: { name: 'Quiet', desc: 'Says little, sees a lot.' },
  sharp: { name: 'Sharp Eyes', desc: 'Spots things others miss.' }, builder: { name: 'Builder', desc: 'Raised half the old domes.' },
};
function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function citizensOf(pl, all = false) {
  const col = pl.colony, n = Math.max(1, Math.floor(col.pop)), r = civ.rng(hashStr(pl.id + ':' + col.founded)), keys = Object.keys(TRAITS);
  const out = [];
  for (let i = 0; i < (all ? n : Math.min(n, 30)); i++) out.push({ id: pl.id + '-' + i, name: FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)], trait: keys[Math.floor(r() * keys.length)], colony: pl.name });
  return out;
}
// ---------- citizen lives (stage 27) ----------
// Every colonist is a person with a home, a family and an age. Nobody arrives from nowhere any more: every new colonist
// is born, to a grown-up in a home with room. Kids grow 1 year an hour and start work at 12. Raids only take grown-ups.
// The numbers (pop, growth per hour, housing, crew) are exactly today's: this only names, sorts and ages them.
const FOLK = { workAge: 12, yearMs: 3600000, homeCap: 6 };
function folkHomes(pl) {
  const col = pl.colony, d = civ.derive(pl), out = [];
  const pods = Math.max(1, Math.ceil(civ.CFG.basePop / FOLK.homeCap));
  for (let i = 0; i < pods; i++) out.push({ label: 'Landing pod', icon: '🏠' });
  col.buildings.filter(b => b.kind === 'dome').forEach((b, n) => { for (let l = 1; l <= b.level; l++) out.push({ label: `Dome ${n + 1}, level ${l}`, icon: '🏠' }); });
  while (out.length * FOLK.homeCap < d.housing) out.push({ label: 'Spare rooms', icon: '🏠' });
  return out;
}
const folkAge = (p, t = civ.now()) => { const yrs = (t - p.t0) / FOLK.yearMs; return p.age0 < FOLK.workAge ? Math.floor(Math.min(p.age0 + yrs, FOLK.workAge + Math.max(0, p.age0 + yrs - FOLK.workAge) / 24)) : Math.floor(p.age0 + yrs / 24); };
const isKid = (p, t) => folkAge(p, t) < FOLK.workAge;
const fullName = p => `${p.first} ${p.last}`;
function folkPerson(r, home, last, age0, t) {
  const keys = Object.keys(TRAITS);
  return { id: 'f' + Math.floor(r() * 1e9).toString(36), first: FIRST[Math.floor(r() * FIRST.length)], last, age0, t0: t, home, trait: keys[Math.floor(r() * keys.length)], born: age0 === 0 ? t : null };
}
// a quiet line in the colony log: births happen about 3 times an hour, too often for a popup each
function folkLog(key, icon, text) { const p = civ.world.players[key]; if (!p) return; p.log.unshift({ ts: civ.now(), icon, text, alert: false }); p.log.length = Math.min(p.log.length, civ.CFG.logMax); }
function syncFolk(pl) {
  const col = pl.colony, t = civ.now(), homes = folkHomes(pl), r = civ.rng(hashStr(pl.id + ':folk:' + (col.folkN || 0) + ':' + (col.folk ? col.folk.length : 0)));
  const n = Math.max(1, Math.floor(col.pop));
  const inHome = h => col.folk.filter(p => p.home === h).length, bigsIn = h => col.folk.filter(p => p.home === h && !isKid(p, t));
  if (!col.folk) { // first time (a new colony, or one from before this feature): everyone here is a grown-up, in families
    col.folk = []; col.lost = col.lost || [];
    let h = 0;
    while (col.folk.length < n) {
      const last = LAST[Math.floor(r() * LAST.length)], size = Math.min(n - col.folk.length, 2 + Math.floor(r() * 3));
      for (let i = 0; i < size; i++) col.folk.push(folkPerson(r, Math.min(h, homes.length - 1), last, 20 + Math.floor(r() * 40), t));
      h++;
    }
  }
  for (const p of col.folk) if (p.home >= homes.length) p.home = homes.map((_, k) => k).find(k => inHome(k) < FOLK.homeCap) ?? 0; // a lost dome: move in where there's room
  // fewer colonists than people (housing shrank, a dome was knocked down): grown-ups without kids at home move away first, never kids
  while (col.folk.length > n) {
    const bigs = col.folk.filter(p => !isKid(p, t)), lone = bigs.filter(p => !col.folk.some(q => q.home === p.home && isKid(q, t)) || bigsIn(p.home).length > 1);
    const p = (lone.length ? lone : bigs.length ? bigs : col.folk).slice(-1)[0];
    col.folk.splice(col.folk.indexOf(p), 1); folkLog(col.owner, '🧳', `${fullName(p)} found no room on ${pl.name} and moved away.`);
  }
  // every new colonist is a baby, born to a grown-up in a home with room
  while (col.folk.length < n) {
    col.folkN = (col.folkN || 0) + 1;
    let fam = homes.map((_, h) => h).filter(h => inHome(h) < FOLK.homeCap && bigsIn(h).length);
    if (!fam.length) { // the grown-ups' homes are full: a couple (or one grown-up) moves into an empty home first
      const empty = homes.map((_, h) => h).find(h => inHome(h) === 0);
      if (empty == null) break; // no room at all: can't happen while pop < housing, but never make a baby with no home
      const from = homes.map((_, h) => h).filter(h => bigsIn(h).length).sort((a, b) => inHome(b) - inHome(a))[0];
      if (from == null) break; // every grown-up is away (on holiday, say): no baby until one is home. This used to crash the tick
      const movers = bigsIn(from).slice(-2);
      movers.forEach(p => { p.home = empty; }); folkLog(col.owner, '🏠', `${movers.map(fullName).join(' and ')} moved into a home of their own (${homes[empty].label}).`);
      fam = [empty];
    }
    const h = fam.sort((a, b) => inHome(a) - inHome(b))[0], parents = bigsIn(h).slice(0, 2), b = folkPerson(r, h, parents[0].last, 0, t);
    b.parents = parents.map(p => p.first);
    col.folk.push(b);
    folkLog(col.owner, '🍼', `${fullName(b)} was born on ${pl.name}, to ${b.parents.join(' and ')}.`);
  }
  for (const p of col.folk) if (p.age0 < FOLK.workAge && !p.grown && !isKid(p, t)) {
    p.grown = t;
    const job = folkJobs(pl)[p.id];
    civ.logTo(col.owner, '🎂', `${fullName(p)} turned ${FOLK.workAge} and started work${job ? ' at the ' + job : ''}.`);
    const empty = homes.map((_, k) => k).find(k => inHome(k) === 0);
    if (empty != null) { p.home = empty; folkLog(col.owner, '🏠', `${fullName(p)} moved into a home of their own (${homes[empty].label}).`); }
  }
  return homes;
}
function folkJobs(pl) {
  const col = pl.colony, t = civ.now(), out = {}, slots = [];
  for (const b of col.buildings) { const c = (civ.BUILD[b.kind].crew || 0) * b.level; for (let i = 0; i < c; i++) slots.push(civ.BUILD[b.kind].name); }
  let k = 0;
  for (const p of col.folk || []) if (!isKid(p, t) && k < slots.length) out[p.id] = slots[k++];
  return out;
}
// kids left with no grown-up at home move in with a family that has room
function folkOrphans(pl) {
  const col = pl.colony, t = civ.now(), homes = folkHomes(pl), moved = [];
  for (let h = 0; h < homes.length; h++) {
    const here = col.folk.filter(p => p.home === h);
    if (!here.length || here.some(p => !isKid(p, t))) continue;
    const to = homes.map((_, k) => k).filter(k => k !== h && col.folk.some(p => p.home === k && !isKid(p, t)) && col.folk.filter(p => p.home === k).length + here.length <= FOLK.homeCap)[0];
    if (to == null) continue;
    here.forEach(p => { p.home = to; });
    moved.push(`${here.map(p => p.first).join(' and ')} moved in with the ${col.folk.find(p => p.home === to && !isKid(p, t)).last} family`);
  }
  return moved;
}
// raids take grown-ups only; returns who was lost
function folkKill(pl, killed, faction) {
  const col = pl.colony, t = civ.now(); syncFolk(pl);
  const adults = col.folk.filter(p => !isKid(p, t)), take = [];
  const n = Math.min(killed, Math.max(0, adults.length - 1));
  for (let i = 0; i < n; i++) take.push(adults.splice(Math.floor(civ.rand() * adults.length), 1)[0]);
  col.folk = col.folk.filter(p => !take.includes(p));
  const lost = take.map(p => ({ name: fullName(p), trait: TRAITS[p.trait].name, age: folkAge(p, t), kids: col.folk.filter(q => isKid(q, t) && q.last === p.last && (q.parents || []).includes(p.first)).map(q => `${q.first} (${folkAge(q, t)})`), ts: t, faction: civ.FACTIONS[faction].name }));
  col.lost = [...lost, ...(col.lost || [])].slice(0, 12);
  return { n, lost, kidsSafe: col.folk.filter(p => isKid(p, t)).length, moved: folkOrphans(pl) };
}
// hunger (stage 10) takes grown-ups only: the kids and at least one grown-up are always left, as in raids
function folkFloor(pl) { const col = pl.colony, t = civ.now(); syncFolk(pl); const kids = col.folk.filter(p => isKid(p, t)).length; return kids + Math.min(1, col.folk.length - kids); }
function folkStarve(pl) {
  const col = pl.colony, t = civ.now(), n = Math.max(1, Math.floor(col.pop)), gone = [];
  while (col.folk.length > n) {
    const bigs = col.folk.filter(p => !isKid(p, t)); if (bigs.length <= 1) break;
    const lone = bigs.filter(p => !col.folk.some(q => q.home === p.home && isKid(q, t)) || bigs.filter(q => q.home === p.home).length > 1), p = (lone.length ? lone : bigs).slice(-1)[0];
    col.folk.splice(col.folk.indexOf(p), 1); gone.push(p);
  }
  if (!gone.length) return;
  const lost = gone.map(p => ({ name: fullName(p), trait: TRAITS[p.trait].name, age: folkAge(p, t), kids: col.folk.filter(q => isKid(q, t) && q.last === p.last && (q.parents || []).includes(p.first)).map(q => `${q.first} (${folkAge(q, t)})`), ts: t, cause: 'hunger' }));
  col.lost = [...lost, ...(col.lost || [])].slice(0, 12);
  folkLog(col.owner, '🕯️', `${gone.map(fullName).join(', ')} died of hunger on ${pl.name}. The kids were fed first.`);
  folkOrphans(pl);
}
// tourists: grown-ups go, kids stay home; a home with kids keeps at least one grown-up
function folkTourGo(pl, n) {
  const col = pl.colony, t = civ.now(); syncFolk(pl);
  const go = [];
  for (const p of [...col.folk].reverse()) {
    if (go.length >= n || isKid(p, t)) continue;
    const kids = col.folk.some(q => q.home === p.home && isKid(q, t)), bigs = col.folk.filter(q => q.home === p.home && !isKid(q, t) && !go.includes(q)).length;
    if (kids && bigs <= 1) continue;
    go.push(p);
  }
  while (go.length < n) { const p = col.folk.find(q => !isKid(q, t) && !go.includes(q)); if (!p) break; go.push(p); }
  col.folk = col.folk.filter(p => !go.includes(p));
  return go;
}
function folkTourBack(pl, people, back) {
  const col = pl.colony; syncFolk(pl);
  const homes = folkHomes(pl), list = (people || []).slice(0, back);
  for (const p of list) { const old = col.folk.filter(q => q.home === p.home).length < FOLK.homeCap ? p.home : null; p.home = old ?? homes.map((_, k) => k).find(k => col.folk.filter(q => q.home === k).length < FOLK.homeCap) ?? 0; col.folk.push(p); }
}
// ---------- moving between colonies (stage 28) ----------
// A shuttle takes a whole home (kids go with their family) or some grown-ups (never a home's last grown-up with kids) to another
// of your colonies. They pay on boarding, are away for the flight (no taxes, no work) and move into a home with room when they land.
const moveEach = key => Math.max(civ.CFG.move.money, Math.round(civ.moneyPerHour(key) * civ.CFG.move.hours)); // Money per grown-up
function movePrice(key, adults, kids) {
  const k = adults + kids * civ.CFG.move.kidShare;
  return { money: Math.round(moveEach(key) * k), food: Math.round(civ.CFG.move.food * k) };
}
const movesOf = p => p.moves || []; // read only: a view must not add an empty list to the save
const movingTo = (p, id) => movesOf(p).filter(m => m.to === id).reduce((a, m) => a + m.folk.length, 0);
const moveMs = (a, b) => civ.travelMs(civ.dist(a, b), civ.CFG.move.spd) + Math.round(civ.CFG.move.boardMin * 60000 / civ.CFG.speed);
const moveRoom = (p, pl) => Math.max(0, Math.floor(civ.derive(pl).housing - pl.colony.pop + 1e-9) - movingTo(p, pl.id)); // room left, after the shuttles already on the way
function movePick(pl, body) { // who boards: { go } or { e }
  const col = pl.colony, t = civ.now(), homes = syncFolk(pl);
  if (body.home != null && body.home !== '') {
    const h = Math.floor(Number(body.home));
    if (!(h >= 0 && h < homes.length)) return { e: 'No such home.' };
    const fam = col.folk.filter(p => p.home === h);
    if (!fam.length) return { e: 'Nobody lives in that home.' };
    if (fam.length > civ.CFG.move.seats) return { e: `A shuttle has ${civ.CFG.move.seats} seats.` };
    return { go: fam };
  }
  const n = Math.floor(Number(body.n));
  if (!(n >= 1 && n <= civ.CFG.move.seats)) return { e: `A shuttle takes 1 to ${civ.CFG.move.seats} grown-ups.` };
  const go = [];
  for (const p of [...col.folk].reverse()) { // the newest grown-ups first; a home with kids keeps one grown-up
    if (go.length >= n || isKid(p, t)) continue;
    const kids = col.folk.some(q => q.home === p.home && isKid(q, t)), bigs = col.folk.filter(q => q.home === p.home && !isKid(q, t) && !go.includes(q)).length;
    if (kids && bigs <= 1) continue;
    go.push(p);
  }
  if (go.length < n) return { e: go.length ? `Only ${go.length} grown-up${go.length === 1 ? '' : 's'} can go: every family with kids keeps a grown-up at home.` : 'Nobody can go: every grown-up here is the last one at home with kids. Move a whole family instead.' };
  return { go };
}
function folkMoveIn(pl, people, from) { // new neighbours: one home together if there is one with room, else wherever there is room
  if (!people.length) return;
  const col = pl.colony, t = civ.now(), homes = syncFolk(pl), inHome = h => col.folk.filter(q => q.home === h).length, ids = homes.map((_, h) => h);
  const whole = ids.filter(h => inHome(h) + people.length <= FOLK.homeCap).sort((a, b) => inHome(a) - inHome(b))[0];
  for (const x of people) {
    x.home = whole ?? ids.filter(h => inHome(h) < FOLK.homeCap).sort((a, b) => inHome(a) - inHome(b))[0] ?? 0;
    x.moved = t; x.from = from;
    col.folk.push(x);
  }
  col.pop = civ.round(col.pop + people.length, 3);
}
function moveArrive(p, key, mv, t) {
  p.moves.splice(p.moves.indexOf(mv), 1); if (!p.moves.length) delete p.moves;
  const to = civ.world.planets[mv.to], from = civ.world.planets[mv.from], mine = pl => pl && pl.colony && pl.colony.owner === key;
  const room = pl => { civ.settle(pl, t); return Math.max(0, Math.floor(civ.derive(pl).housing - pl.colony.pop + 1e-9)); };
  const fit = (pl, list) => { if (!list.length || !mine(pl)) return []; const r = room(pl); return r >= list.length ? list : list.some(x => isKid(x, t)) ? [] : list.slice(0, r); }; // a family with kids stays together
  const landed = fit(to, mv.folk), rest = mv.folk.filter(x => !landed.includes(x)), back = fit(from, rest), gone = rest.filter(x => !back.includes(x));
  folkMoveIn(to, landed, from ? from.name : '');
  if (mine(from)) folkMoveIn(from, back, from.name);
  const who = list => list.length <= 3 ? list.map(fullName).join(', ').replace(/, ([^,]*)$/, ' and $1') : `${list.length} people`;
  if (landed.length) civ.logTo(key, '🚚', `${who(landed)} moved in on ${to.name}${landed.length > 1 ? ', in a home together' : ''}. Welcome to the neighbourhood!`);
  if (back.length) civ.logTo(key, '🚚', `${to && to.colony ? to.name + ' had no room' : 'Their new colony is gone'}, so ${who(back)} flew back to ${from.name}.`, true);
  if (gone.length) civ.logTo(key, '🚚', `${who(gone)} found no room anywhere and settled on another world.`, true);
  civ.notify(key, 'civ', { kind: 'colony', planet: mv.to });
}
function moveView(planet) { // the People tab's shuttle box
  const col = planet.colony, p = civ.world.players[col.owner], t = civ.now(), M = civ.CFG.move;
  const name = id => (civ.world.planets[id] || {}).name || 'a lost colony';
  return {
    each: moveEach(col.owner), food: M.food, kidShare: M.kidShare, seats: M.seats, keep: M.keep, atOnce: M.atOnce, busy: movesOf(p).length, raid: !!civ.activeInvasion(planet.id),
    dests: p.colonies.filter(id => id !== planet.id && civ.world.planets[id] && civ.world.planets[id].colony).map(id => { const pl = civ.world.planets[id]; return { id, name: pl.name, room: moveRoom(p, pl), ms: moveMs(planet, pl), raid: !!civ.activeInvasion(id) }; }),
    trips: movesOf(p).filter(m => m.to === planet.id || m.from === planet.id).map(m => ({ n: m.folk.length, kids: m.folk.filter(x => isKid(x, t)).length, names: m.folk.map(fullName), out: m.from === planet.id, from: name(m.from), to: name(m.to), arrive: m.arrive })),
  };
}
function folkView(pl) {
  const col = pl.colony, t = civ.now(), homes = syncFolk(pl), jobs = folkJobs(pl);
  const person = p => ({ id: p.id, name: fullName(p), age: folkAge(p, t), kid: isKid(p, t), trait: p.trait, job: jobs[p.id] || null, home: p.home, inWork: isKid(p, t) ? Math.max(0, Math.round((FOLK.workAge - (p.age0 + (t - p.t0) / FOLK.yearMs)) * 60)) : 0, here: Math.max(0, Math.floor((t - (p.born || col.founded)) / 864e5)), born: p.born || null, moved: p.moved || null, from: p.from || null, parents: p.parents || null, grown: p.grown || null, tn: TRAITS[p.trait].name, td: TRAITS[p.trait].desc, suit: hashStr(p.last) % 6 }); // a family wears one suit colour
  const people = col.folk.map(person), d = civ.derive(pl);
  return {
    workAge: FOLK.workAge, cap: FOLK.homeCap,
    homes: homes.map((h, i) => { const m = people.filter(p => p.home === i), ln = {}; m.forEach(p => { const l = p.name.split(' ')[1]; ln[l] = (ln[l] || 0) + 1; }); const top = Object.entries(ln).sort((a, b) => b[1] - a[1])[0]; return { ...h, name: m.length ? (top && top[1] >= 2 ? `${top[0]} home` : 'Shared home') : 'Empty home', members: m }; }),
    kids: people.filter(p => p.kid).sort((a, b) => b.age - a.age), adults: people.filter(p => !p.kid).length, lost: col.lost || [],
    births: people.filter(p => p.born).sort((a, b) => b.born - a.born).slice(0, 4),
    nextBirth: Math.floor(col.pop) < d.housing ? Math.max(1, Math.round((1 - (col.pop % 1)) / Math.max(0.001, civ.CFG.popGrowthPerHour * Math.max(0.2, d.habTotal / 50) * (1 + civ.CFG.mealGrowth * (d.fed ? 1 : 0))) * 60)) : null,
    full: Math.floor(col.pop) >= d.housing,
  };
}
const petHome = key => { const p = civ.world.players[key]; return p.petAt && p.colonies.includes(p.petAt) ? p.petAt : p.home; };

Object.assign(civ, {
  petHome, movesOf, isKid, moveRoom, moveMs, fullName,
});
