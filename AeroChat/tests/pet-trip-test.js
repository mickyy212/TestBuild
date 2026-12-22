// Stage 22b (CFG.stage 23): adventures, the sticker book, pet friends, food stats, adult forms. Rules first, then the server. Port 8835, throwaway data.
process.env.PORT = '8835';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-pettrip');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js'), P = require('../pet.js');
const out = []; const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + x}`);
const wait = ms => new Promise(r => setTimeout(r, ms)), H = P.HOUR, D = 24 * H;
let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T0 = new Date(2026, 11, 16, 12, 0).getTime();
const born = (ageH, x = {}) => { const p = { name: 'Pip', species: 'bubblet', color: 'aqua', hat: '' }; p.life = P.newLife(T0 - ageH * H, 1, rnd); p.life.last = T0; P.ensure(p, T0, rnd); Object.assign(p.life, { nextPoop: T0 + 5 * H }, x); return p; };
const act = (p, a, arg, t = T0, x = {}) => P.act(p, a, arg, { t, rnd, ...x });
const KEYS = Object.keys(P.STICKERS);

// ----- adventures -----
let p = born(30), r;
check('40 stickers: 8 in each of 5 places', KEYS.length === 40 && Object.keys(P.CATALOG.places).every(k => KEYS.filter(s => P.STICKERS[s].place === k).length === 8));
for (const bad of [null, {}, { to: 'constructor', h: 1 }, { to: 'beach', h: 2 }, { to: 'beach', h: 'x' }, 'beach']) check(`bad plan refused ${JSON.stringify(bad)}`, !!act(p, 'trip', bad).error && !p.life.trip);
p.life.food = 50; p.life.fun = 50; r = act(p, 'trip', { to: 'forest', h: 8 });
check('off it goes', r.ok && p.life.trip.until === T0 + 8 * H && P.view(p, T0).trip.name === 'The forest');
check('busy while it is away', ['meal', 'toy', 'play', 'pat', 'trip', 'unpack', 'return', 'hatch'].every(a => !!act(p, a, 'ball', T0 + H).error));
check('no snack from friends either, and no note', !!P.friendAct(p, 'snack', { key: 'zed', name: 'Zed' }, { t: T0 + H, rnd }).error && P.notice(p, T0 + H) === null);
check('the strip shows it is out', P.chatView(p, T0 + H).mood === 'trip');
P.tick(p, T0 + 7.9 * H, rnd); check('no needs on the road', p.life.food === 50 && p.life.trip && !p.life.back);
p = JSON.parse(JSON.stringify(p)); // the server was off
P.tick(p, T0 + 5 * D, rnd); check('it ended while the server was off; the find waits', !p.life.trip && p.life.back && p.life.back.at === T0 + 8 * H && !(p.book || []).length);
check('a new trip waits for the unpacking', !!act(p, 'trip', { to: 'city', h: 1 }, T0 + 5 * D).error);
p.life.back.find = { kind: 'sticker', key: 'owl' };
r = act(p, 'unpack', null, T0 + 5 * D); const again = act(p, 'unpack', null, T0 + 5 * D);
check('unpacking: story and find, once', r.ok && r.story.length === 3 && r.story.every(s => s && !/[{}]|undefined/.test(s)) && p.book.join() === 'owl' && !!again.error && p.book.length === 1 && !p.crumbs, JSON.stringify([r, again]));
act(p, 'trip', { to: 'city', h: 4 }, T0 + 5 * D); r = act(p, 'recall', null, T0 + 5 * D + H); check('called home early: no find, nothing lost', r.ok && !p.life.trip && !p.life.back && p.book.length === 1 && !!act(p, 'recall', null, T0 + 5 * D + H).error);
r = act(p, 'trip', { to: 'space', h: 1 }, T0 + 5 * D, { planets: ['$& Prime'] }); P.tick(p, T0 + 5 * D + H, rnd); check('a real planet in the story', p.life.back.story[0].includes('$& Prime'), p.life.back.story[0]);

// ----- the book always fills up -----
p = born(30); p.book = ['owl']; p.life.back = { place: 'forest', find: { kind: 'sticker', key: 'owl' }, story: ['a', 'b', 'c'] }; act(p, 'unpack'); check('a double is a crumb', p.crumbs === 1 && p.book.length === 1);
check('not enough crumbs', !!act(p, 'pick', 'fox').error); p.crumbs = 5;
check('only a real, missing sticker', !!act(p, 'pick', 'owl').error && !!act(p, 'pick', '__proto__').error && p.crumbs === 5); check('crumbs pick a missing one', act(p, 'pick', 'fox').ok && p.crumbs === 0 && p.book.includes('fox'));
let worst = 0; for (let k = 0; k < 60; k++) { p = born(30); let t = T0, n = 0; while ((p.book || []).length < 40 && n < 1000) { act(p, 'trip', { to: 'beach', h: 1 }, t); t += H + 1000; act(p, 'unpack', null, t); n++; const miss = KEYS.find(x => !(p.book || []).includes(x)); if (p.crumbs >= 5) act(p, 'pick', miss, t); } worst = Math.max(worst, n); }
check('even always the same place for an hour fills it', worst <= 240, worst);
let hats = 0; for (let k = 0; k < 400; k++) { p = born(30); p.hats = ['acorn', 'starfish']; p.toys = ['drum', 'duck', 'puzzle', 'plane']; act(p, 'trip', { to: 'city', h: 8 }); P.tick(p, T0 + 8 * H, rnd); if (p.life.back.find.kind !== 'sticker') hats++; }
check('never a second hat or toy', hats === 0, hats);
p = born(30); check('a found toy has to be found first', !!act(p, 'toy', 'duck').error); p.toys = ['duck']; check('then it works', act(p, 'toy', 'duck').ok); check('nobody’s secret favorite is a toy you can’t have', Array.from({ length: 200 }, () => born(1).life.tastes.toy).every(t => !P.CATALOG.toys[t].find));

// ----- stats -----
check('two foods per stat', ['speed', 'brains', 'charm', 'strength'].every(s => Object.values(P.CATALOG.foods).filter(f => f.stat === s).length === 2));
p = born(30); p.life.tastes = { fav: ['noodles', 'soup'], hate: 'cookie', toy: 'ball' };
const eat = (f, t = T0) => { p.life.food = 20; p.life.snacks = { day: '', n: 0 }; return act(p, P.CATALOG.foods[f].kind, f, t); };
check('a favorite counts a bit more', eat('noodles').up === 1.5 && eat('riceball').up === 1 && p.life.stats.speed === 1.5); check('three a day, no more', eat('riceball').up === .5 && eat('soup').up === undefined && p.life.stats.brains === 0);
check('tomorrow again, and nothing was lost', eat('soup', T0 + 3 * D).up === 1.5 && p.life.stats.speed === 1.5 && p.life.stats.strength === 1.5);

// ----- growing up -----
const FOOD = { speed: 'noodles', brains: 'soup', charm: 'icecream', strength: 'pancakes' }, WANT = { speed: ['explorer', 'racer'], brains: ['stargazer', 'gamer'], charm: ['popstar', 'partypet'], strength: ['guardian', 'chef'] }, seen = new Set();
for (const s of Object.keys(FOOD)) for (const side of [0, 1]) {
  p = born(1); let t = T0;
  for (let d = 0; d < 8; d++, t = T0 + d * D) { for (let i = 0; i < 3; i++) { p.life.food = 20; act(p, P.CATALOG.foods[FOOD[s]].kind, FOOD[s], t); } if (side) act(p, 'toy', 'ball', t); else { act(p, 'trip', { to: 'city', h: 1 }, t); act(p, 'unpack', null, t + H); } }
  P.tick(p, t, rnd); const v = P.view(p, t); seen.add(p.life.look);
  check(`${s}, mostly ${side ? 'play' : 'adventures'}: ${WANT[s][side]}`, p.life.look === WANT[s][side] && v.stageName === P.LOOKS[p.life.look].name && v.grew && P.chatView(p, t).form === p.life.look && ['scruffy', 'cheery', 'radiant'].includes(p.life.form), JSON.stringify([p.life.look, p.life.form, p.life.did]));
}
check('all eight forms can be reached', seen.size === 8);
p = born(1); P.tick(p, T0 + 9 * D, rnd); check('an adult that never ate keeps the plain look until it does', P.view(p, T0 + 9 * D).stage === 'adult' && p.life.look === '');
for (const form of ['scruffy', 'cheery', 'radiant']) {
  const q = born(300); for (const k of ['look', 'canGrow', 'stats', 'statDay', 'did', 'trip', 'back', 'grew', 'pals']) delete q.life[k]; Object.assign(q.life, { form, keepForm: true, bond: 1 }); P.ensure(q, T0, rnd); q.life.tastes = { fav: ['noodles', 'popcorn'], hate: 'cookie', toy: 'ball' }; p = q;
  for (let d = 0; d < 3; d++) eat('soup', T0 + d * D);
  check(`a ${form} adult from before keeps its form`, p.life.form === form && p.life.look === '' && P.view(p, T0 + 2 * D).canGrow);
  const L3 = { scruffy: 3, cheery: 4, radiant: 5 }; r = act(p, 'grow', null, T0 + 2 * D); check('it may grow into a new one once, and Star Colonies never gets less', r.ok && p.life.look === 'gamer' && L3[p.life.form] >= L3[form] && !!act(p, 'grow', null, T0 + 2 * D).error, JSON.stringify([r, p.life.form]));
}

// ----- friendship level -----
let last = 0, down = false; for (let d = 0; d <= 400; d++) { const n = P.bondLevel(d); if (n < last) down = true; last = n; } check('the friendship level only rises, without an end', !down && P.bondLevel(0) === 0 && P.bondLevel(5) === 3 && P.bondLevel(90) === 10 && P.bondLevel(120) === 11 && last > 18, last);

// ----- pet friends -----
let a = born(30), b = born(30); for (let d = 0; d < 2; d++) for (let i = 0; i < 9; i++) P.meet(a, 'ann', b, 'bob', T0 + d * D);
check('counts once a day', a.life.pals[0].n === 2 && P.palOf(a, 'ann', b, 'bob') === 'met'); P.meet(a, 'ann', b, 'bob', T0 + 2 * D, true); check('a trip counts one more: friends', P.palOf(a, 'ann', b, 'bob') === 'friend' && a.life.pals[0].n === 4);
for (let d = 3; d < 6; d++) P.meet(a, 'ann', b, 'bob', T0 + d * D); check('then best friends, both ways', P.palOf(a, 'ann', b, 'bob') === 'best' && P.palOf(b, 'bob', a, 'ann') === 'best');
let gifts = 0; for (let d = 6; d < 206; d++) for (let i = 0; i < 2; i++) if (P.giftFrom(a, 'ann', 'Ann', b, 'bob', { t: T0 + d * D, rnd })) gifts++; check('now and then a gift, into the book or as a crumb', gifts > 50 && gifts < 120 && b.book.length + b.crumbs === gifts, gifts);
check('strangers don’t give', Array.from({ length: 50 }, () => P.giftFrom(born(30), 'x', 'X', born(30), 'y', { t: T0, rnd: () => 0 })).every(x => x === null));
for (let i = 0; i < 60; i++) P.meet(a, 'ann', born(30), 'p' + i, T0); check('the list stays short and keeps the closest', a.life.pals.length === P.CFG.pal.kept && a.life.pals.some(x => x.k === 'bob'));

// ----- the switch -----
p = born(30); act(p, 'trip', { to: 'beach', h: 8 }); P.CFG.stage = 22; P.tick(p, T0 + H, rnd); check('stage 22 still runs on a stage 23 save', P.view(p, T0 + H).v === 22 && act(p, 'meal', 'soup', T0 + H).ok && act(p, 'trip', { to: 'beach', h: 1 }, T0 + H).error && !('form' in P.chatView(p, T0 + H))); P.CFG.stage = 23;
P.tick(p, T0 + 9 * H, rnd); check('and back', P.view(p, T0 + 9 * H).back === 'The beach');

const post = (p, body) => new Promise(res => { const q = http.request({ host: '127.0.0.1', port: 8835, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} res({ status: r.statusCode, body: j }); }); }); q.end(JSON.stringify(body)); });
async function join(name) {
  const r = await post('/login', { name, password: 'pw1234', create: true }), u = { name, s: r.body.session, ev: [] };
  http.get({ host: '127.0.0.1', port: 8835, path: '/events?s=' + u.s }, res => { let b = ''; res.on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const c = b.slice(0, i); b = b.slice(i + 2); const e = /event: (.*)/.exec(c), x = /data: (.*)/.exec(c); if (e) u.ev.push([e[1], JSON.parse(x[1])]); } }); });
  await wait(150);
  u.api = (type, data = {}) => post('/api', { s: u.s, type, ...data });
  u.got = (type, f = () => true) => u.ev.filter(([e, d]) => e === type && f(d)).map(x => x[1]);
  u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life;
  const L = u.life(); L.born -= 30 * P.HOUR; L.surprise = false; // past the egg
  return u;
}
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const a = await join('Ann'), b = await join('Bob'), c = await join('Cat'), care = u => u.acc.eco.pet;
  for (const [u, n] of [[a, 'Mochi'], [b, 'Comet'], [c, 'Twix']]) await u.api('petname', { name: n });
  let r = await a.api('petpal', { do: 'ask', name: 'Bob' }); check('asking needs a friend', r.status === 404);
  await a.api('friend', { action: 'request', name: 'Bob' }); await b.api('friend', { action: 'accept', name: 'Ann' });
  r = await a.api('care', { action: 'trip', arg: { to: 'beach', h: 1, pal: 'Bob' } }); check('no pet comes along without a yes', r.status === 400 && !a.life().trip && !b.life().trip);
  r = await a.api('petpal', { do: 'yes', name: 'Bob' }); check('you can’t say yes for someone else', r.status === 400 && !P.mayJoin(care(b), 'ann'));
  r = await a.api('petpal', { do: 'ask', name: 'Bob' }); await a.api('petpal', { do: 'ask', name: 'Bob' }); await wait(60);
  check('the friend sees the question once', r.status === 200 && b.got('eco').pop().care.asks.map(x => x.owner).join() === 'Ann' && b.got('eco').pop().care.alerts.length === 1);
  r = await b.api('petpal', { do: 'yes', name: 'Ann' }); check('yes once: both may ask each other along', r.body.eco.care.along[0].pet === 'Mochi' && !r.body.eco.care.asks.length);
  r = await a.api('care', { action: 'trip', arg: { to: 'beach', h: 1, pal: 'Bob' } }); await wait(80);
  check('off together', r.status === 200 && a.life().trip.pal.pet === 'Comet' && b.life().trip.pal.pet === 'Mochi' && r.body.eco.care.trip.pal === 'Comet', JSON.stringify(r.body.error));
  check('the room sees both leave', c.got('pet', d => d.do === 'look' && d.pet && d.pet.mood === 'trip').length === 2); check('can’t pat a pet that’s out', (await c.api('petdo', { to: 'Ann', do: 'pat' })).status === 400);
  for (const u of [a, b]) { u.life().trip.from -= H; u.life().trip.until -= H; }
  r = await a.api('care', { action: 'unpack' }); const r2 = await b.api('care', { action: 'unpack' }); check('both bring something of their own', r.status === 200 && r2.status === 200 && r.body.find.name && r2.body.find.name && /Comet/.test(r.body.story.join()) && /Mochi/.test(r2.body.story.join()), JSON.stringify([r.body.story, r2.body.story]));
  const two = await Promise.all([a.api('care', { action: 'unpack' }), a.api('care', { action: 'unpack' })]); check('two more clicks: nothing', two.every(x => x.status === 400));
  check('only the one who planned it counts it', a.life().did.trip === 1 && b.life().did.trip === 0);
  a.life().back = { place: 'beach', at: 1, find: { kind: 'hat', key: 'acorn' }, story: ['a', 'b', 'c'] }; r = await a.api('buy', { item: 'hat:acorn' }); const before = a.acc.eco.owned.includes('hat:acorn'); const u1 = await a.api('care', { action: 'unpack' }), eq = await a.api('equip', { item: 'hat:acorn' });
  check('a found hat can’t be bought, only found, then worn', r.status === 404 && !before && u1.status === 200 && eq.body.eco.pet.hat === 'acorn');
  r = await a.api('care', { action: 'book' }); check('the book has all 40, and only comes when asked', r.body.book.length === 40 && !JSON.stringify(a.got('eco').pop()).includes('unicorn'));
  // blocking ends it
  await b.api('settings', { settings: { blocked: ['Ann'] } }); r = await a.api('care', { action: 'trip', arg: { to: 'beach', h: 1, pal: 'Bob' } }); const ask = await a.api('petpal', { do: 'ask', name: 'Bob' }); check('blocked: no trips together, no questions', r.status === 400 && ask.status === 404 && !b.life().trip);
  await b.api('settings', { settings: {} }); r = await b.api('petpal', { do: 'stop', name: 'Ann' }); check('stopping works for both', !P.mayJoin(care(a), 'bob') && !P.mayJoin(care(b), 'ann') && !r.body.eco.care.along.length);
  // same room
  for (const u of [a, b, c]) { u.life().pals = []; u.life().asleep = false; } for (let i = 0; i < 9; i++) chat._petMinute(); const nine = a.life().pals.length; chat._petMinute(); for (let i = 0; i < 30; i++) chat._petMinute();
  check('ten minutes in one room: one day closer', nine === 0 && a.life().pals.length === 2 && a.life().pals.every(x => x.n === 1));
  for (const u of [a, b]) { const k = u === a ? 'bob' : 'ann'; u.life().pals.find(x => x.k === k).n = 7; } r = await a.api('care', { action: 'view' }); check('best friends on the card, by name', r.body.eco.care.pals[0].pet === 'Comet' && r.body.eco.care.pals[0].tier === 'best'); chat._petMinute(); await wait(80);
  check('and the strip knows', b.got('pet', d => d.do === 'look' && d.name === 'Ann').pop().pet.best === 'Bob');
  const played = a.life().did.play; for (let i = 0; i < 4; i++) await a.api('say', { text: 'hi ' + i }); check('talking counts, a little', a.life().did.play > played && a.life().did.play <= played + 2);
  // Star Colonies only ever sees the old names
  a.life().look = 'explorer'; a.life().born = Date.now() - 20 * D; a.life().form = 'cheery'; r = await c.api('info', { name: 'Ann' }); check('Get Info shows the form', /Explorer/.test(JSON.stringify(r.body)) && /"form":"explorer"/.test(JSON.stringify(r.body)), JSON.stringify(r.body).slice(0, 200));
  console.log(out.join('\n')); const bad = out.filter(x => x.startsWith('FAIL')).length; console.log(`${bad} failures`); process.exit(bad ? 1 : 0);
})();
