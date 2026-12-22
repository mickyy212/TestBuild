// Pet rules (fast-forwards days). Usage: node tests/pet-sim-test.js [path to pet.js]
const P = require(process.argv[2] || '../pet.js');
const H = P.HOUR, MIN = 60000;
let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const out = []; const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + x}`);
const T0 = new Date(2026, 11, 16, 12, 0).getTime(); // noon
const day = t => new Date(t).toDateString();
const born = (ageH = 0, name = 'Pip') => { const p = { name, species: 'bubblet', color: 'aqua', hat: '' }; p.life = P.newLife(T0 - ageH * H, 1, rnd); p.life.last = T0; p.life.nextPoop = T0 + 5 * H; P.ensure(p, T0, rnd); return p; };
const act = (p, a, arg, t, x = {}) => P.act(p, a, arg, { t, rnd, ...x });

// ----- eggs -----
P.CFG.stage = 22;
let p = { name: 'Egg' }; p.life = P.newLife(T0, 1, rnd);
P.tick(p, T0 + MIN, rnd); check('egg at 1 min', P.view(p, T0 + MIN).stage === 'egg' && P.view(p, T0 + MIN).pers === null);
check('egg refuses food', !!act(p, 'meal', 'soup', T0 + MIN).error);
P.tick(p, T0 + 6 * MIN, rnd); let v = P.view(p, T0 + 6 * MIN);
check('hatched by 6 min, with a personality and a surprise', v.stage === 'baby' && !!v.pers.name && v.surprise);

// ----- nobody dies -----
let worst = 0, sad = 0;
for (let k = 0; k < 40; k++) {
  p = born(k * 5); let t = T0, dead = false;
  for (let h = 0; h < 30 * 24; h++) { t += H; P.tick(p, t, rnd); if (p.life.dead) dead = true; }
  if (dead) worst++;
  if (Math.min(p.life.food, p.life.fun) < 20) sad++;
  if (k === 0) {
    const noon = t - (new Date(t).getHours() - 12) * H + 24 * H; P.tick(p, noon, rnd); v = P.view(p, noon);
    check('left alone for a month: sleepy in the daytime, and waiting', v.asleep && v.waited && v.health === 100, JSON.stringify([v.asleep, v.waited, v.health]));
    const r = act(p, 'meal', 'riceball', noon); v = P.view(p, noon);
    check('one visit perks it up', r.ok && /happy to see you/.test(r.msg) && v.mood === 'happy' && !v.asleep && v.food >= 60 && v.fun >= 50, JSON.stringify([r, v.mood, v.food, v.fun]));
  }
}
check('40 pets alone for 30 days: all alive', worst === 0, worst); check('and they did get sad', sad === 40, sad);
p = born(200); P.tick(p, T0 + 400 * 24 * H, rnd); check('alone for over a year: alive', !p.life.dead && p.life.last <= T0 + 400 * 24 * H);

// ----- visiting twice a day is enough; alerts -----
for (const hours of [[8, 19], [18, 22]]) {
  let bad = 0, two = 0, notes = 0; const forms = new Set();
  for (let k = 0; k < 30; k++) {
    p = born(0); let last = '';
    for (let t = T0; t < T0 + 20 * 24 * H; t += H / 4) {
      P.tick(p, t, rnd); P.up(p, t);                       // signed on all day: the most notes anyone could get
      if (P.notice(p, t)) { notes++; if (last === day(t)) two++; last = day(t); }
      const d = new Date(t); if (!hours.includes(d.getHours()) || d.getMinutes() || P.view(p, t).stage === 'egg') continue;
      if (P.view(p, t).mood === 'sad') bad++;
      for (let i = 0; i < 3; i++) act(p, 'meal', p.life.tastes.hate === 'soup' ? 'noodles' : 'soup', t);
      act(p, 'toy', 'ball', t); act(p, 'toy', 'kite', t); act(p, 'toy', 'plush', t); act(p, 'toy', 'yoyo', t);
      v = P.view(p, t); if (v.food < 90 || (v.mood !== 'happy' && v.mood !== 'sick')) bad++;
    }
    forms.add(p.life.form);
  }
  check(`visits at ${hours.join(' and ')}: always full and happy`, bad === 0, bad);
  check(`visits at ${hours.join(' and ')}: never two notes on one day`, two === 0 && notes > 0, two);
  check(`visits at ${hours.join(' and ')}: grows up Radiant`, [...forms].join() === 'radiant', [...forms].join());
}

// ----- small things look after themselves -----
p = born(30); p.life.poops = 1; p.life.poopAt = T0; p.life.nextPoop = T0 + 99 * H;
P.tick(p, T0 + 3 * H, rnd); const still = p.life.poops; P.tick(p, T0 + 5 * H, rnd); check('mess tidies itself after a few hours', still === 1 && p.life.poops === 0);
p.life.poops = 1; let fun = p.life.fun = 50; check('cleaning it yourself gives Fun', act(p, 'clean', null, T0 + 5 * H).ok && p.life.fun > fun);
p = born(30); p.life.sick = 1; p.life.sickAt = T0; P.tick(p, T0 + 23 * H, rnd); const ill = p.life.sick; P.tick(p, T0 + 24.2 * H, rnd); check('sickness clears by itself after a day', ill === 1 && !p.life.sick);
p.life.sick = 1; p.life.sickAt = T0 + 25 * H; check('one dose cures', act(p, 'medicine', null, T0 + 25 * H).ok && !p.life.sick);
check('medicine when healthy refused', !!act(p, 'medicine', null, T0 + 25 * H).error);
for (const a of ['scold', 'lights', 'daycare']) check(`${a} is gone`, /any more/.test(act(p, a, null, T0 + 25 * H).error || ''));
check('weight and mistakes stay put', p.life.weight === 10 && p.life.mistakes === 0);

// ----- tastes -----
p = born(30); const T = p.life.tastes; p.life.food = 20; p.life.fun = 40;
check('two favorites and one hate, all different', new Set([...T.fav, T.hate]).size === 3);
const kind = f => P.CATALOG.foods[f].kind;
let r = act(p, kind(T.fav[0]), T.fav[0], T0); check('a favorite is noted on the card', r.taste === 'fav' && P.view(p, T0).known.foods[T.fav[0]] === 'fav');
p.life.food = 20; r = act(p, kind(T.hate), T.hate, T0); check('so is the hated one', r.taste === 'hate' && P.view(p, T0).known.foods[T.hate] === 'hate');
r = act(p, 'toy', T.toy, T0); check('so is the favorite toy', /favorite/.test(r.msg) && p.life.known.toy === T.toy);
check('the view keeps the secrets', !JSON.stringify(P.view(born(30), T0)).includes('tastes'));
for (const x of ['constructor', '__proto__', 'nope', 5, {}]) check(`made-up food ${String(x)} refused`, !!act(p, 'meal', x, T0).error && !!act(p, 'toy', x, T0).error);
p = born(30); let n = 0; while (act(p, 'snack', 'cookie', T0).ok) n++; check('four sweets a day, no tummy ache', n === P.CFG.snacksPerDay && !p.life.sick, n);
for (const [k, l] of Object.entries(P.LINES)) check(`15 lines for ${k}`, l.length === 15 && new Set(l).size === 15);

// ----- friends -----
p = born(30); const zed = { key: 'zed', name: 'Zed' }, ann = { key: 'constructor', name: 'Constructor' }, fr = (k, w, t) => P.friendAct(p, k, w, { t, rnd });
check('a friend can throw one snack a day', fr('snack', zed, T0).ok && !!fr('snack', zed, T0 + H).error && fr('snack', ann, T0).ok && fr('snack', zed, T0 + 24 * H).ok);
fr('pat', zed, T0 + 25 * H); fr('pat', ann, T0 + 25 * H); fr('pat', ann, T0 + 26 * H); check('it knows who pats it most', P.favoriteOf(p, ['zed', 'constructor']) === 'constructor' && P.favoriteOf(p, ['zed']) === 'zed' && P.favoriteOf(p, []) === null);
check('quick pats count once', fr('pat', ann, T0 + 26 * H + 1000).again && p.life.patBy.find(x => x.k === 'constructor').n === 2);
check('the owner sees who it was', P.view(p, T0).visits.some(x => x.who === 'Zed' && x.did === 'snack'));
check('a $& name is greeted as it is', P.greetLine(p, 'A$&', rnd).includes('A$&'));

// ----- pets from before -----
for (const [lvl, want] of [[1, 'baby'], [2, 'child'], [3, 'teen'], [4, 'adult'], [5, 'adult']]) {
  const q = P.ensure({ name: 'Old', level: lvl }, T0, rnd); check(`old level ${lvl} pet -> ${want}, level kept`, P.view(q, T0).stage === want && q.level === lvl, `${P.view(q, T0).stage} ${q.level}`);
}
const strip = L => { const o = JSON.parse(JSON.stringify(L)); for (const k of ['pers', 'tastes', 'known', 'surprise', 'bond', 'bondDay', 'keepForm', 'patBy', 'snackBy', 'visits', 'notice', 'show', 'upUntil', 'lowAt', 'poopAt', 'sickAt']) delete o[k]; return o; };
const before = (ageH, x) => { const q = born(ageH, 'Oldie'); q.life = { ...strip(q.life), ...x }; return q; };
p = before(200, { form: 'scruffy', sick: 2, misbehave: T0, poops: 4 }); P.tick(p, T0, rnd); for (let d = 0; d < 8; d++) act(p, 'pat', null, T0 + d * 24 * H);
check('an old adult keeps its form', p.life.form === 'scruffy' && p.life.sick <= 1 && !p.life.misbehave && p.life.poops <= P.CFG.mess.max);
p = before(200, { form: 'cheery', daycare: T0 - 72 * H }); P.tick(p, T0, rnd);
check('Daycare pets come home, no bill, and Daycare time doesn’t age them', !p.life.daycare && P.view(p, T0).ageMs === (200 - 72) * H, P.view(p, T0).ageMs / H);
p = before(200, { form: 'cheery', dead: { at: T0 - 100 * H, cause: 'hunger' }, health: 0, food: 0, memorial: [{ name: 'Granny', gen: 1, ageDays: 9.5, cause: 'illness', form: 'radiant', at: T0 - 900 * H }] });
P.tick(p, T0, rnd); check('a pet that died before waits in the Star Garden', P.view(p, T0).dead && P.chatView(p, T0) === null && !!act(p, 'meal', 'soup', T0).error);
const age = P.view(p, T0).ageMs; r = act(p, 'return', 'me', T0); v = P.view(p, T0);
check('it can come back, as old as it was', r.ok && !v.dead && v.ageMs === age && v.mood === 'happy' && p.life.form === 'cheery', JSON.stringify([r, v.ageMs / H, age / H]));
P.act(p, 'toy', 'ball', { t: T0, rnd }); const pers = p.life.pers;
r = act(p, 'return', T0 - 900 * H, T0 + H); v = P.view(p, T0 + H);
check('one at a time: the older one swaps in', r.ok && p.name === 'Granny' && p.life.form === 'radiant' && v.stage === 'adult' && v.memorial.length === 1 && v.memorial[0].name === 'Oldie' && !('life' in v.memorial[0]));
r = act(p, 'return', v.memorial[0].at, T0 + 50 * H); v = P.view(p, T0 + 50 * H);
check('and back again with nothing lost', r.ok && p.name === 'Oldie' && p.life.pers === pers && p.life.known.toys.includes('ball') && Math.abs(v.ageMs - age - H) < 1000 && v.memorial[0].name === 'Granny', JSON.stringify([p.name, v.ageMs / H]));
check('a pet that isn’t there can’t return', !!act(p, 'return', 123, T0 + 50 * H).error && !!act(p, 'return', 'me', T0 + 50 * H).error);
p = before(50, { dead: { at: T0, cause: 'hunger' } }); r = act(p, 'hatch', null, T0); check('or hatch a new egg; the old pet stays safe', r.ok && p.life.gen === 2 && act(p, 'return', P.view(p, T0).memorial[0].at, T0).ok && !p.life.dead);

// ----- Bubbles: still at most 15 a day -----
p = born(30); let got = 0; for (let i = 0; i < 400; i++) act(p, 'play', 'l', T0, { award: x => { got += x; } }); check('games still give at most 15 Bubbles a day', got === 15, got);

// ----- the switch: stage 21 is the old game, also with a save from stage 22 -----
p = born(30); P.CFG.stage = 21; let t = T0; for (let h = 0; h < 24 * 8 && !p.life.dead; h++) { t += H; P.tick(p, t, rnd); }
check('stage 21: the old rules still run on a stage 22 save', !!p.life.dead && P.view(p, t).v === undefined && P.chatView(p, t) === null);
P.CFG.stage = 22; check('and back at 22 the pet can come home', act(p, 'return', 'me', t).ok && !p.life.dead);

console.log(out.join('\n')); const bad = out.filter(x => x.startsWith('FAIL')).length; console.log(`\n${out.length - bad} passed, ${bad} failures`); process.exit(bad ? 1 : 0);
