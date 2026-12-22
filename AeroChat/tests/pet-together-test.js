// Stage 23 (CFG.stage 24): races, two mini-games, the room pet in the Lobby, eggs from best friends. Rules first, then the server. Port 8838, throwaway data.
process.env.PORT = '8838';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-pettogether');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js'), P = require('C:/Users/Fekre/aero-chat/pet.js');
const out = []; const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + x}`);
const wait = ms => new Promise(r => setTimeout(r, ms)), H = P.HOUR, D = 24 * H;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T0 = new Date(2026, 11, 16, 12, 0).getTime();
const born = (ageH, name = 'Pip') => { const p = { name, species: 'bubblet', color: 'aqua', hat: '' }; p.life = P.newLife(T0 - ageH * H, 1, rnd); p.life.last = T0; P.ensure(p, T0, rnd); p.life.surprise = false; return p; };
const act = (p, a, arg, t = T0, x = {}) => P.act(p, a, arg, { t, rnd, ...x });

check('stage 23 is on by default', P.CFG.stage === 24 && P.on(24));

// ----- the two mini-games and the 15 Bubbles a day -----
let p = born(30), r, paid = 0; const award = n => { paid += n; };
check('the guessing game is gone', !!act(p, 'play', 'l').error);
r = act(p, 'game', { start: 'bubbles' }, T0, { award });
check('bubbles: the server picks them', r.ok && r.bubbles.length === P.CFG.bubbles.n && r.bubbles.every(b => b.x >= 0 && b.x <= 100 && b.d >= 0) && p.life.game.g === 'bubbles');
check('can’t finish before they fall', !!act(p, 'game', { caught: r.bubbles.map(b => b.id) }, T0 + 5000, { award }).error && paid === 0);
r = act(p, 'game', { caught: [0, 0, 1, 2, 99, -1, 'x'] }, T0 + 20000, { award });
check('fake and double catches don’t count', r.ok && r.caught === 3 && r.won === false && paid === 0 && !p.life.game);
check('no answers without a game', !!act(p, 'game', { caught: [1] }, T0 + 30000, { award }).error);
const winBubbles = t => { act(p, 'game', { start: 'bubbles' }, t, { award }); return act(p, 'game', { caught: [...Array(14).keys()] }, t + 20000, { award }); };
r = winBubbles(T0 + H); check('catch 14: a win and 3 Bubbles', r.won && r.bonus === 3 && paid === 3, JSON.stringify(r));
r = act(p, 'game', { start: 'pattern' }, T0 + 2 * H, { award }); let seq = r.seq;
check('pattern starts with 3 colors', r.ok && seq.length === 3 && seq.every(c => c >= 0 && c < 4));
for (let i = 0; i < 3; i++) { r = act(p, 'game', { pattern: seq }, T0 + 2 * H, { award }); seq = r.seq; }
check('right answers grow the pattern', r.right && seq.length === 6 && !r.done);
r = act(p, 'game', { pattern: seq.map(c => (c + 1) % 4) }, T0 + 2 * H, { award });
check('a wrong one ends it; 6 is a win', r.done && r.best === 5 && r.won === false && paid === 3, JSON.stringify(r));
for (let i = 0; i < 6; i++) winBubbles(T0 + 3 * H + i * H);
check('all games together pay 15 a day at most', paid === 15 && P.view(p, T0 + 9 * H).gamesLeft === 0, paid);
check('a race win pays nothing more today', P.raceDone(p, 0, T0 + 10 * H, award) === 0 && paid === 15);
check('tomorrow again', P.raceDone(p, 0, T0 + D + 10 * H, award) === 3 && paid === 18);
p.life.sick = true; check('a sick pet rests instead', !!act(p, 'game', { start: 'pattern' }, T0 + 2 * D).error); p.life.sick = false;

// ----- races: the server decides -----
const fed = (days, stat = 'speed') => { const q = born(30 + days * 24); for (const s of ['speed', 'strength', 'charm', 'brains']) q.life.stats[s] = s === stat ? days * 3 : 0; return q; };
const wins = (A, B, n = 4000, cheersA = 0) => { let w = 0; for (let i = 0; i < n; i++) if (P.race([{ k: 'a', pet: A, cheers: cheersA }, { k: 'b', pet: B }], rnd)[0].k === 'a') w++; return w / n; };
const even = wins(fed(7), fed(7)), wk = wins(fed(7), fed(0)), mo = wins(fed(30), fed(0)), cheer = wins(fed(7), fed(7), 4000, 3);
check('equal pets: a coin flip', even > .45 && even < .55, even);
check('a week of speed food helps, but anyone can win', wk > .58 && wk < .75, wk);
check('a month helps more, and still not always', mo > wk + .05 && mo < .92, mo);
check('cheers help a little', cheer > even + .04 && cheer < .7, cheer);
r = P.race([1, 2, 3, 4, 5, 6].map(i => ({ k: 'p' + i, pet: fed(i) })), rnd);
check('six racers, all finish inside the race time', r.length === 6 && r.every((x, i) => x.ms <= P.CFG.race.runSec * 1000 && (!i || x.ms >= r[i - 1].ms)));
check('an egg can’t race', !!P.canRace(born(0), T0));

// ----- the room pet -----
let R = P.roomNew(T0); const ann = { key: 'ann', name: 'Ann' }, bob = { key: 'bob', name: 'Bob' }, cat = { key: 'cat', name: 'Cat' };
check('feed once a day each', P.roomAct(R, ann, 'feed', T0).ok && !!P.roomAct(R, ann, 'feed', T0).error && P.roomAct(R, ann, 'play', T0).ok && P.roomAct(R, ann, 'feed', T0 + D).ok);
check('it remembers who helped', P.roomView(R, 'ann').top[0].name === 'Ann' && P.roomView(R, 'ann').top[0].n === 3 && P.roomView(R, 'ann').fed);
R = P.roomNew(T0); for (const w of [ann, bob, cat]) P.roomSeen(R, w.key); Object.assign(R, { sick: true, sickAt: T0, sickDay: R.day });
check('three people were here: three helpers', P.roomNeed(R) === 3 && P.roomAct(R, ann, 'cure', T0).ok && !!P.roomAct(R, ann, 'cure', T0).error && R.sick && P.roomAct(R, bob, 'cure', T0).ok && P.roomAct(R, cat, 'cure', T0).cured && !R.sick);
check('the scrapbook says who', R.page.some(x => /Ann, Bob and Cat made Pebble feel better/.test(x.text)));
R = P.roomNew(T0); for (const w of [ann, bob]) P.roomSeen(R, w.key); Object.assign(R, { sick: true, sickAt: T0, sickDay: R.day });
check('fewer than three came today: one is enough', P.roomAct(R, ann, 'cure', T0).cured);
R = P.roomNew(T0); for (const w of [ann, bob, cat]) P.roomSeen(R, w.key); Object.assign(R, { sick: true, sickAt: T0, sickDay: R.day, food: 0, fun: 0 });
P.roomAct(R, ann, 'cure', T0); const nextDay = T0 + D;
check('everyone else left: the next day the one who comes can cure it', P.roomAct(R, bob, 'cure', nextDay).cured);
R = P.roomNew(T0); Object.assign(R, { sick: true, sickAt: T0, sickDay: R.day }); P.roomTick(R, T0 + 49 * H, () => .99);
check('and nobody at all: it gets better by itself', !R.sick);
let sickDays = 0, twice = 0; R = P.roomNew(T0); for (let d = 1; d < 400; d++) { const was = R.sick; P.roomTick(R, T0 + d * D, rnd); if (R.sick && R.sickAt === T0 + d * D) { sickDays++; if (was) twice++; } if (R.sick) P.roomAct(R, ann, 'cure', T0 + d * D + 1); }
check('sick now and then, never two days in a row', sickDays > 25 && sickDays < 90 && twice === 0, `${sickDays} ${twice}`);
R = P.roomNew(T0); P.roomAct(R, ann, 'feed', T0); P.roomTick(R, T0 + 8 * D, rnd);
check('a new page each week, the old one in the book', R.book.length === 1 && R.book[0].meals === 1 && R.book[0].top[0].name === 'Ann' && !R.page.filter(x => /Ann/.test(x.text)).length);
check('it says something nice to its favorite', [...Array(40)].map(() => P.roomLine((() => { const X = P.roomNew(T0); P.roomAct(X, ann, 'feed', T0); return X; })(), [ann], rnd)).some(l => l.includes('Ann')));

// ----- eggs -----
const adult = (n, h = 24 * 12) => born(h, n);
let A = adult('Mochi'), B = adult('Comet');
check('only grown-ups', !!P.canEgg(born(30), T0) && P.canEgg(A, T0) === '');
const babyA = P.makeEgg(A, B, T0, rnd), babyB = P.makeEgg(B, A, T0, rnd);
check('each owner gets one, and the first pet stays', A.name === 'Mochi' && A.life.memorial.length === 1 && B.life.memorial.length === 1 && babyA.from.join() === 'Mochi,Comet' && babyB.from.join() === 'Comet,Mochi');
check('looks from both parents', [A.species, B.species].includes(babyA.species) && [A.color, B.color].includes(babyA.color));
check('once a week', /day/.test(P.canEgg(A, T0 + D)) && P.canEgg(A, T0 + 8 * D) === '');
const v = P.view(A, T0 + H); check('the card shows it as an egg from both', v.memorial[0].egg && v.memorial[0].from.join() === 'Mochi,Comet' && v.pets === 2);
r = act(A, 'return', babyA.at, T0 + 2 * D);
check('switch to it: it hatches now, and the first pet waits', r.ok && A.name === babyA.name && P.view(A, T0 + 2 * D).stage === 'egg' && A.life.memorial.some(x => x.name === 'Mochi'), JSON.stringify(P.view(A, T0 + 2 * D).stage));
P.tick(A, T0 + 2 * D + H, rnd); check('and it hatches', P.view(A, T0 + 2 * D + H).stage !== 'egg');
r = act(A, 'return', A.life.memorial.find(x => x.name === 'Mochi').at, T0 + 3 * D); check('and back again, nothing lost', r.ok && A.name === 'Mochi' && P.view(A, T0 + 3 * D).stage === 'adult');

// ----- old saves -----
const old = JSON.parse(JSON.stringify(born(30))); delete old.life.eggAt; P.CFG.stage = 23; P.tick(old, T0, rnd); check('stage 22b still runs', P.view(old, T0).v === 23 && act(old, 'play', 'l').ok !== undefined);
P.CFG.stage = 24; P.ensure(old, T0 + H, rnd); check('a 22b save works in stage 23', old.life.eggAt === 0 && P.view(old, T0 + H).v === 24 && act(old, 'game', { start: 'pattern' }, T0 + H).ok);

// ----- the server -----
P.CFG.race.joinSec = .4; P.CFG.race.runSec = .3;
const post = (p, body) => new Promise(res => { const q = http.request({ host: '127.0.0.1', port: 8838, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} res({ status: r.statusCode, body: j }); }); }); q.end(JSON.stringify(body)); });
async function join(name) {
  const r = await post('/login', { name, password: 'pw1234', create: true }), u = { name, s: r.body && r.body.session, ev: [] };
  http.get({ host: '127.0.0.1', port: 8838, path: '/events?s=' + u.s }, res => { let b = ''; res.on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const c = b.slice(0, i); b = b.slice(i + 2); const e = /event: (.*)/.exec(c), x = /data: (.*)/.exec(c); if (e) u.ev.push([e[1], JSON.parse(x[1])]); } }); });
  await wait(150);
  u.api = (type, data = {}) => post('/api', { s: u.s, type, ...data });
  u.got = (type, f = () => true) => u.ev.filter(([e, d]) => e === type && f(d)).map(x => x[1]);
  u.acc = chat._accounts.get(name.toLowerCase()); u.life = () => u.acc.eco.pet.life;
  const L = u.life(); L.born -= 12 * D; L.surprise = false; L.last = Date.now(); // grown up
  return u;
}
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const a = await join('Ann'), b = await join('Bob'), c = await join('Cat'), room = () => chat._rooms.get('Lobby').messages.length;
  for (const [u, n] of [[a, 'Mochi'], [b, 'Comet'], [c, 'Twix']]) await u.api('petname', { name: n });
  // races
  const log0 = room(), pts = { a: a.acc.eco.points, b: b.acc.eco.points };
  const okk = x => x.status >= 200 && x.status < 300;
  r = await a.api('say', { text: '/race' }); await wait(80); check('/race starts one', okk(r) && c.got('race', d => d.phase === 'open').length === 1);
  r = await a.api('say', { text: '/race' }); check('only once', r.status === 400);
  r = await a.api('say', { text: '/cheer Ann' }); check('no cheering for yourself', r.status === 400);
  r = await b.api('say', { text: '/race' }); const r2 = await c.api('say', { text: '/cheer Mochi' }), r3 = await c.api('say', { text: '/cheer Bob' }); await wait(80);
  check('join, and cheer once', okk(r) && okk(r2) && r3.status === 400 && b.got('race', d => d.phase === 'open' && d.racers.length === 2 && d.racers[0].cheers === 1).length === 1);
  await wait(500);
  const run = c.got('race', d => d.phase === 'run')[0];
  check('the server sends the result before they run', run && run.racers.length === 2 && run.winner === run.racers[0].name && run.racers[0].ms <= run.racers[1].ms && run.prize === 3);
  await wait(2000);
  const done = a.got('race', d => d.phase === 'done')[0], winner = run && (run.winner === 'Ann' ? a : b), loser = winner === a ? b : a;
  check('the winner gets 3 Bubbles, the other none', done && done.winner === run.winner && winner.acc.eco.points === pts[winner === a ? 'a' : 'b'] + 3 && loser.acc.eco.points === pts[loser === a ? 'a' : 'b']);
  check('nothing in the message log', room() === log0);
  r = await post('/api', { s: a.s, type: 'race', winner: 'Ann' }); check('no way to send a result in', r.status >= 400);
  await c.api('settings', { settings: { blocked: ['Ann'] } }); await a.api('say', { text: '/race' }); r = await c.api('say', { text: '/race' });
  check('blocked people can’t race each other', r.status === 400); await c.api('settings', { settings: {} }); await wait(600);
  check('one pet alone: no race', a.got('race', d => d.phase === 'off').length === 1);
  // the room pet
  r = await a.api('roompet', { do: 'feed' }); await wait(80); check('the room pet: feed it in the Lobby', r.status === 200 && r.body.room.fed && b.got('roompet', d => d.did && d.did.by === 'Ann').length === 1);
  r = await a.api('roompet', { do: 'feed' }); check('once a day', r.status === 400);
  const RP = () => JSON.parse(fs.readFileSync(path.join(DATA, 'roompet.json'), 'utf8'));
  chat._petMinute(); await wait(100); const RS = chat._roomPet(); Object.assign(RS, { sick: true, sickAt: Date.now(), cure: [] });
  check('everyone in the Lobby counts as here today', P.roomNeed(RS) === 3);
  for (const u of [a, b]) await u.api('roompet', { do: 'cure' }); check('two helpers: still sick', RS.sick);
  r = await c.api('roompet', { do: 'cure' }); check('the third cures it', r.status === 200 && !RS.sick && /well again/.test(r.body.msg));
  await c.api('room', { room: 'Elsewhere' }); r = await c.api('roompet', { do: 'play' }); check('only in the Lobby', r.status === 404); await c.api('room', { room: 'Lobby' });
  await wait(1200); check('it is saved', RP().count.meals >= 1);
  // eggs
  r = await a.api('petegg', { do: 'ask', name: 'Bob' }); check('eggs need pets that are best friends', r.status === 400);
  await a.api('friend', { action: 'request', name: 'Bob' }); await b.api('friend', { action: 'accept', name: 'Ann' });
  r = await a.api('petegg', { do: 'ask', name: 'Bob' }); check('and best friends', r.status === 400 && /best friends/.test(r.body.error));
  a.life().pals = [{ k: 'bob', g: b.life().gen, n: 9 }]; b.life().pals = [{ k: 'ann', g: a.life().gen, n: 9 }];
  r = await a.api('petegg', { do: 'ask', name: 'Bob' }); await wait(60);
  check('one asks: nothing happens yet', r.status === 200 && !(a.life().memorial || []).length && !(b.life().memorial || []).length && b.got('eco').pop().care.eggAsks[0].owner === 'Ann');
  r = await a.api('petegg', { do: 'yes', name: 'Bob' }); check('you can’t say yes for the other owner', r.status === 400 && !(a.life().memorial || []).length);
  r = await b.api('petegg', { do: 'yes', name: 'Ann' }); await wait(60);
  check('both say yes: each gets an egg, and the first pets stay', r.status === 200 && a.acc.eco.pet.name === 'Mochi' && b.acc.eco.pet.name === 'Comet' && a.life().memorial.length === 1 && b.life().memorial.length === 1 && a.got('toast', d => /egg/.test(d.text)).length === 1);
  r = await a.api('petegg', { do: 'ask', name: 'Bob' }); check('not again this week', r.status === 400);
  await b.api('settings', { settings: { blocked: ['Ann'] } }); a.life().eggAt = 0; b.life().eggAt = 0; r = await a.api('petegg', { do: 'ask', name: 'Bob' });
  check('blocked: no eggs', r.status === 404); await b.api('settings', { settings: {} });
  console.log(out.join('\n')); const bad = out.filter(x => x.startsWith('FAIL')).length; console.log(`${bad} failures`); process.exit(bad ? 1 : 0);
})();
