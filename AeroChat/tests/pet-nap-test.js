// ChrisChat stage 36: daytime naps, and a friend taking your pet along is shown on its trip. Rules only, no server.
const P = require(__dirname + '/../pet.js');
const out = []; const check = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'} ${n}${c || x === '' ? '' : '  ' + JSON.stringify(x)}`);
const H = P.HOUR, M = 60000;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T0 = Date.UTC(2026, 11, 16, 18, 0); // 1 PM Eastern: daytime for pets
const born = (ageH) => { const p = { name: 'Pip', species: 'bubblet', color: 'aqua', hat: '' }; p.life = P.newLife(T0 - ageH * H, 1, rnd); p.life.last = T0; P.ensure(p, T0, rnd); Object.assign(p.life, { nextPoop: T0 + 5 * H, food: 80, fun: 80, sick: 0 }); return p; };
const act = (p, a, arg, t = T0) => P.act(p, a, arg, { t, rnd });
const Z = P.CFG.nap;

check('it is daytime at T0', !P.isNight(T0));
let p = born(30), r;
p.life.energy = 95; r = act(p, 'nap');
check('not sleepy at high energy', !!r.error && !p.life.asleep, r);
p.life.energy = 40; P.up(p, T0, 10 * M); r = act(p, 'nap');
check('naps below the limit, even right after its person was busy', r.ok && p.life.asleep && p.life.napUntil === T0 + Z.mins * M, r);
check('the view shows the nap', P.view(p, T0).napUntil === T0 + Z.mins * M && P.view(p, T0).napBelow === Z.below);
check('a second nap is refused', !!act(p, 'nap', null, T0 + M).error);
P.up(p, T0 + 5 * M, 6 * M); // its person is still here
P.tick(p, T0 + 15 * M, rnd);
check('its person being here does not wake it', p.life.asleep);
r = act(p, 'pat', null, T0 + 15 * M); P.tick(p, T0 + 16 * M, rnd);
check('a pat does not wake it', r.ok && p.life.asleep && p.life.napUntil > T0 + 16 * M);
P.tick(p, T0 + Z.mins * M + 2 * M, rnd);
check('it wakes by itself when the nap is over', !p.life.asleep && !p.life.napUntil, { asleep: p.life.asleep, nap: p.life.napUntil });
check('the nap gave back energy faster than the 4 an hour it loses', p.life.energy > 40 + Z.rest * Z.mins / 60 * 0.6, p.life.energy);

p = born(30); p.life.energy = 40; act(p, 'nap'); r = act(p, 'meal', 'riceball', T0 + 5 * M);
check('food wakes it early', r.ok && !p.life.asleep && !p.life.napUntil, r);
p = born(30); p.life.energy = 40; act(p, 'nap'); r = act(p, 'wake', null, T0 + 5 * M);
check('Wake up ends the nap', r.ok && !p.life.asleep && !p.life.napUntil, r);

// old saves have no napUntil
p = born(30); delete p.life.napUntil; P.tick(p, T0 + H, rnd); check('old saves still tick', !p.life.napUntil && typeof p.life.energy === 'number');

// a friend took the pet along: its owner sees who
p = born(30); P.setOff(p, T0, { place: 'beach', h: 4, pal: { k: 'zed', owner: 'Zed', pet: 'Bolt' }, guest: true });
let v = P.view(p, T0 + M); check('the trip card says who took it', v.trip && v.trip.by === 'Zed' && v.trip.pal === 'Bolt', v.trip);
p = born(30); act(p, 'trip', { to: 'beach', h: 1 }); v = P.view(p, T0 + M); check('your own trip has no "by"', v.trip && v.trip.by === '', v.trip);

console.log(out.join('\n')); const bad = out.filter(x => x.startsWith('FAIL')).length; console.log(`${bad} failures`); process.exit(bad ? 1 : 0);
