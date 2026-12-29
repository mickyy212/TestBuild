// Pet life simulation (fast-forwards days). Usage: node tests/pet-sim-test.js C:/Users/Fekre/aero-chat/pet.js
const P = require(process.argv[2]);
const H = P.HOUR;
let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let pass = 0, fail = 0;
const check = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + x)); };
const T0 = new Date(2026, 11, 16, 12, 0).getTime(); // noon

// 1. egg hatches
let pet = { name: 'Egg', level: 1 }; pet.life = P.newLife(T0, 1, rnd);
P.tick(pet, T0 + 60000, rnd); check('egg at 1 min', P.view(pet, T0 + 60000).stage === 'egg');
check('egg refuses food', !!P.act(pet, 'meal', null, { t: T0 + 60000, rnd }).error);
P.tick(pet, T0 + 6 * 60000, rnd); check('hatched by 6 min', P.view(pet, T0 + 6 * 60000).stage === 'baby');

// 2. total neglect
let t = T0 + 6 * 60000, died = null;
for (let h = 0; h < 24 * 6 && !died; h++) { t += H; P.tick(pet, t, rnd); if (pet.life.dead) died = (t - T0) / H; }
check('neglected pet dies eventually', !!died, 'still alive');
console.log(`   neglect: died after ~${died} h, cause ${pet.life.dead && pet.life.dead.cause}, mistakes ${pet.life.mistakes}`);
check('neglect takes over a day', died > 24, died);
const r = P.act(pet, 'hatch', null, { t, rnd });
check('hatch new egg after death', r.ok && pet.life.gen === 2 && pet.life.memorial.length === 1, JSON.stringify(r));

// 3. good care for 8 days, checking every 2 hours while awake-ish (8:00-22:00)
pet = { name: 'Good' }; pet.life = P.newLife(T0, 1, rnd); t = T0; let bubbles = 0, games = 0;
const opts = () => ({ t, rnd, award: n => bubbles += n, spend: n => n });
for (let i = 0; i < 8 * 24 * 4; i++) {
  t += H / 4; P.tick(pet, t, rnd);
  const hr = new Date(t).getHours(); if (hr < 8 || hr >= 22 || i % 8) continue; // owner checks every 2h in the day
  const L = pet.life, v = P.view(pet, t);
  if (v.stage === 'egg') continue;
  if (L.sick) { P.act(pet, 'medicine', null, opts()); P.act(pet, 'medicine', null, opts()); }
  if (L.poops) P.act(pet, 'clean', null, opts());
  if (L.misbehave) P.act(pet, 'scold', null, opts());
  if (L.asleep && L.lights) P.act(pet, 'lights', null, opts());
  if (!L.asleep) {
    while (pet.life.food < 70) { const x = P.act(pet, 'meal', null, opts()); if (x.error) break; }
    if (pet.life.fun < 60) for (let k = 0; k < 5; k++) { const x = P.act(pet, 'play', 'l', opts()); if (x.error) break; if (x.done) games++; }
  }
  if (hr === 21) { /* lights off before bed */ if (pet.life.lights) P.act(pet, 'lights', null, opts()); }
}
const v = P.view(pet, t);
console.log(`   good care: ${v.stageName}, health ${v.health}, food ${v.food}, fun ${v.fun}, weight ${v.weight}, disc ${v.disc}, mistakes ${v.mistakes}, games ${games}, bubbles ${bubbles}, level ${pet.level}`);
check('well-kept pet alive after 8 days', !v.dead);
check('grew to adult', v.stage === 'adult');
check('few mistakes -> not scruffy', pet.life.form !== 'scruffy', pet.life.form);

// 4. daycare pauses everything
pet = { name: 'Day' }; pet.life = P.newLife(T0, 1, rnd); t = T0 + 10 * 60000; P.tick(pet, t, rnd);
const before = { ...P.view(pet, t) };
P.act(pet, 'daycare', null, { t, rnd });
t += 3 * 24 * H;
let paid = 0; const pr = P.act(pet, 'daycare', null, { t, rnd, spend: n => (paid = n) });
const after = P.view(pet, t);
check('daycare paused needs', after.food === before.food && after.health === before.health, `${before.food}->${after.food}`);
check('daycare paused aging', after.stage === before.stage && Math.abs(after.ageMs - before.ageMs) < 60000);
check('daycare fee 3 days = 45', paid === 45, paid);

// 5. old pets carry over
for (const [lvl, want] of [[1, 'baby'], [2, 'child'], [3, 'teen'], [4, 'adult'], [5, 'adult']]) {
  const p = P.ensure({ name: 'Old', level: lvl }, T0, rnd);
  check(`old level ${lvl} pet -> ${want}, level kept`, P.view(p, T0).stage === want && p.level === lvl, `${P.view(p, T0).stage} lvl ${p.level}`);
}

// 6. actions
pet = { name: 'Act' }; pet.life = P.newLife(T0 - H, 1, rnd); t = T0; P.tick(pet, t, rnd);
check('medicine when healthy refused', !!P.act(pet, 'medicine', null, { t, rnd }).error);
check('clean with no poop refused', !!P.act(pet, 'clean', null, { t, rnd }).error);
pet.life.food = 99; check('too full to eat', !!P.act(pet, 'meal', null, { t, rnd }).error);
pet.life.asleep = true; check('cannot feed sleeping pet', /asleep/.test(P.act(pet, 'meal', null, { t, rnd }).error || ''));
console.log(`\n${pass} passed, ${fail} failed`);
