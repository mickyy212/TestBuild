// AeroChat virtual pet: a pocket-pet life simulation that runs on the server.
// The pet keeps living while its owner is offline: needs drop, it poops, sleeps at
// night (host PC's clock), gets sick when neglected, grows up, and can die.
// Everything is computed from timestamps in 5-minute steps, so nothing needs a timer.
// All functions take `t` (ms) and an optional random source so tests can fast-forward.

const STEP = 5 * 60000;          // simulation step
const HOUR = 3600000;
const MAX_CATCHUP = 21 * 24 * HOUR;

// Life stages by age (time spent in daycare doesn't count).
const STAGES = [
  { key: 'egg', name: 'Egg', until: 5 * 60000 },
  { key: 'baby', name: 'Baby', until: 24 * HOUR },
  { key: 'child', name: 'Child', until: 3 * 24 * HOUR },
  { key: 'teen', name: 'Teen', until: 6 * 24 * HOUR },
  { key: 'adult', name: 'Adult', until: Infinity },
];
// Adult form depends on care mistakes made while growing up.
const FORMS = {
  radiant: { name: 'Radiant', level: 5, max: 3 },
  cheery: { name: 'Cheery', level: 4, max: 6 },
  scruffy: { name: 'Scruffy', level: 3, max: Infinity },
};
const DAYCARE_FEE = 15;          // Bubbles per started day
const PLAY_ROUNDS = 5, PLAY_REWARD = 3, PLAY_REWARDS_PER_DAY = 5;
const SNACKS_BEFORE_TUMMYACHE = 4;
const MAX_POOPS = 4;
const HEAVY = 40;                // weight where sickness risk starts

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const isNight = t => { const h = new Date(t).getHours(); return h >= 21 || h < 8; };
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const between = (rnd, a, b) => a + rnd() * (b - a);

function newLife(t, gen = 1, rnd = Math.random) {
  return {
    gen, born: t, last: t,
    food: 80, fun: 80, energy: 100, health: 100, weight: 10, disc: 0,
    poops: 0, sick: 0, asleep: false, lights: true,
    misbehave: 0, mistakes: 0, flags: {}, form: '',
    daycare: 0, dead: null, pats: 0,
    nextPoop: t + STAGES[0].until + between(rnd, 2, 3.5) * HOUR,
    nextMisbehave: t + STAGES[0].until + between(rnd, 6, 10) * HOUR,
    snacks: { day: '', n: 0 }, plays: { day: '', n: 0 }, game: null,
    memorial: [],
  };
}

// Gives older pets (from before the virtual-pet update) a life, already grown to their old level.
function ensure(pet, t = Date.now(), rnd = Math.random) {
  if (pet.life) return pet;
  const lvl = pet.level || 1;
  const life = newLife(t, 1, rnd);
  const ageFor = { 1: 2 * HOUR, 2: 25 * HOUR, 3: 73 * HOUR }[lvl] ?? 7 * 24 * HOUR;
  life.born = t - ageFor;
  if (lvl >= 4) life.form = lvl >= 5 ? 'radiant' : 'cheery';
  life.nextPoop = t + between(rnd, 1, 3) * HOUR;
  life.nextMisbehave = t + between(rnd, 4, 9) * HOUR;
  pet.life = life;
  syncLevel(pet, t);
  return pet;
}

function stageOf(life, t) {
  const age = t - life.born;
  return STAGES.find(s => age < s.until);
}
function syncLevel(pet, t) {
  const L = pet.life, st = stageOf(L, t).key;
  pet.level = st === 'egg' || st === 'baby' ? 1 : st === 'child' ? 2 : st === 'teen' ? 3 : FORMS[L.form || 'cheery'].level;
}

function mistake(L, flag) {
  if (L.flags[flag]) return;
  L.flags[flag] = true;
  L.mistakes++;
}

// Advance the simulation to time t.
function tick(pet, t = Date.now(), rnd = Math.random) {
  ensure(pet, t, rnd);
  const L = pet.life;
  if (L.dead) { L.last = t; return pet; }
  if (L.daycare) { L.last = t; return pet; } // looked after; time is settled on pick-up
  if (t - L.last > MAX_CATCHUP) L.last = t - MAX_CATCHUP;
  while (L.last + STEP <= t) {
    L.last += STEP;
    step(L, L.last, STEP / HOUR, rnd);
    if (L.dead) break;
  }
  syncLevel(pet, t);
  return pet;
}

function step(L, t, dt, rnd) {
  const stage = stageOf(L, t).key;
  if (stage === 'egg') return;
  const night = isNight(t);

  // sleep: at night on its own; naps in the day when worn out
  if (!L.asleep && (night || L.energy < 8)) { L.asleep = true; L.sleptAt = t; }
  if (L.asleep && !night && L.energy >= 95) { L.asleep = false; L.lights = true; L.flags.lights = false; }
  if (L.asleep && L.lights && t - (L.sleptAt || t) > 2 * HOUR) mistake(L, 'lights');

  // needs
  L.food = clamp(L.food - (L.asleep ? 1.5 : 6) * dt);
  L.fun = clamp(L.fun - ((L.asleep ? 1 : 4) + L.poops * 1.5 + (L.food < 15 ? 4 : 0) + (L.asleep && L.lights ? 2 : 0)) * dt);
  L.energy = clamp(L.energy + (L.asleep ? (L.lights ? 8 : 16) : -5) * dt);

  // poop (only while awake)
  if (!L.asleep && t >= L.nextPoop) {
    L.poops = Math.min(MAX_POOPS, L.poops + 1);
    L.nextPoop = t + between(rnd, 2.5, 4.5) * HOUR;
  }

  // getting sick
  if (!L.sick) {
    const p = (L.poops ? 0.004 * L.poops : 0) + (L.food <= 0 ? 0.01 : 0) + (L.weight > HEAVY ? 0.003 : 0);
    if (rnd() < p) L.sick = 2; // doses of medicine needed
  }

  // health
  let dh = 0;
  if (L.sick) dh -= 0.8;
  if (L.food <= 0) dh -= 0.8;
  if (L.fun <= 0) dh -= 0.5;
  if (!L.sick && L.food > 30 && !L.poops) dh += 2;
  L.health = clamp(L.health + dh * dt);

  // misbehaving (children and teens test you)
  if ((stage === 'child' || stage === 'teen') && !L.asleep && !L.misbehave && t >= L.nextMisbehave) {
    L.misbehave = t;
    L.nextMisbehave = t + between(rnd, 5, 9) * HOUR;
  }
  if (L.misbehave && t - L.misbehave > 3 * HOUR) { L.misbehave = 0; L.mistakes++; }
  if (stage === 'baby' || stage === 'adult') L.misbehave = 0;

  // care mistakes: a need left empty for an hour counts once per episode
  for (const k of ['food', 'fun']) {
    if (L[k] <= 0) { L.flags[k + 'At'] = L.flags[k + 'At'] || t; if (t - L.flags[k + 'At'] >= HOUR) mistake(L, k); }
    else { L.flags[k + 'At'] = 0; L.flags[k] = false; }
  }

  // growing up
  if (stage === 'adult' && !L.form) L.form = Object.keys(FORMS).find(f => L.mistakes <= FORMS[f].max);

  if (L.health <= 0) {
    L.dead = { at: t, cause: L.sick ? 'illness' : L.food <= 0 ? 'hunger' : 'neglect' };
    L.asleep = false;
  }
}

// ---------- actions ----------
// Returns { ok: true, msg, ...extra } or { error }. `award(n)` and `spend(n)` move Bubbles.
function act(pet, action, arg, { t = Date.now(), rnd = Math.random, award = () => {}, spend = () => 0 } = {}) {
  tick(pet, t, rnd);
  const L = pet.life, name = pet.name || 'Your pet';
  const stage = stageOf(L, t).key;
  const err = error => ({ error });

  if (action === 'hatch') {
    if (!L.dead) return err(`${name} is still with you!`);
    const ageDays = Math.max(0, Math.round((L.dead.at - L.born) / (24 * HOUR) * 10) / 10);
    const memorial = [{ name, gen: L.gen, ageDays, cause: L.dead.cause, form: L.form, at: L.dead.at }, ...(L.memorial || [])].slice(0, 12);
    pet.life = newLife(t, L.gen + 1, rnd);
    pet.life.memorial = memorial;
    syncLevel(pet, t);
    return { ok: true, msg: 'A new egg! It will hatch in a few minutes.' };
  }
  if (L.dead) return err(`${name} has floated off to the stars. Hatch a new egg to start again.`);

  if (action === 'daycare') {
    if (!L.daycare) {
      if (stage === 'egg') return err('Wait for the egg to hatch first.');
      L.daycare = t; L.game = null;
      return { ok: true, msg: `${name} is at Daycare. Needs are paused; it costs ${DAYCARE_FEE} Bubbles a day, paid at pick-up.` };
    }
    const span = t - L.daycare, days = Math.max(1, Math.ceil(span / (24 * HOUR)));
    const paid = spend(DAYCARE_FEE * days);
    L.born += span; L.nextPoop += span; L.nextMisbehave += span; L.last = t;
    if (L.misbehave) L.misbehave += span;
    if (L.sleptAt) L.sleptAt += span;
    L.daycare = 0;
    return { ok: true, msg: `Welcome back, ${name}! Daycare cost ${paid} Bubbles.` };
  }
  if (L.daycare) return err(`${name} is at Daycare. Pick it up first.`);
  if (stage === 'egg') return err('The egg is still warming up. It will hatch soon!');

  const awake = () => L.asleep ? err(`Shh… ${name} is asleep.`) : null;

  switch (action) {
    case 'meal': {
      if (awake()) return awake();
      if (L.food >= 95) return err(`${name} is too full to eat.`);
      if (L.misbehave && rnd() < 0.6 * (1 - L.disc / 100)) return err(`${name} refuses to eat and turns away! (Maybe it needs a scolding.)`);
      L.food = clamp(L.food + 30); L.weight += 1; L.fun = clamp(L.fun + 2);
      return { ok: true, msg: `${name} ate a meal. Yum!`, anim: 'eat' };
    }
    case 'snack': {
      if (awake()) return awake();
      const d = dayKey(t);
      if (L.snacks.day !== d) L.snacks = { day: d, n: 0 };
      L.snacks.n++;
      L.fun = clamp(L.fun + 15); L.food = clamp(L.food + 6); L.weight += 2;
      if (L.snacks.n > SNACKS_BEFORE_TUMMYACHE && !L.sick && rnd() < 0.35) { L.sick = 1; return { ok: true, msg: `Too many sweets! ${name} has a tummy ache.`, anim: 'sick' }; }
      return { ok: true, msg: `${name} loved the snack!`, anim: 'eat' };
    }
    case 'play': { // one round of "Which way will it look?"; arg = 'l' | 'r'
      if (awake()) return awake();
      if (L.sick) return err(`${name} is too sick to play.`);
      if (!L.game && L.energy < 10) return err(`${name} is too tired to play.`);
      if (arg !== 'l' && arg !== 'r') return err('Pick left or right.');
      if (!L.game) L.game = { round: 0, wins: 0 };
      const look = rnd() < 0.5 ? 'l' : 'r', win = look === arg;
      L.game.round++; if (win) L.game.wins++;
      const res = { ok: true, look, win, round: L.game.round, wins: L.game.wins, rounds: PLAY_ROUNDS };
      if (L.game.round >= PLAY_ROUNDS) {
        const won = L.game.wins >= 3;
        L.game = null;
        L.energy = clamp(L.energy - 8);
        if (won) {
          L.fun = clamp(L.fun + 25); L.weight = Math.max(5, L.weight - 1);
          const d = dayKey(t);
          if (L.plays.day !== d) L.plays = { day: d, n: 0 };
          let bonus = 0;
          if (L.plays.n < PLAY_REWARDS_PER_DAY) { L.plays.n++; bonus = PLAY_REWARD; award(bonus); }
          res.done = true; res.msg = `You won ${res.wins}/${PLAY_ROUNDS}! ${name} is thrilled.` + (bonus ? ` +${bonus} Bubbles 🫧` : '');
        } else {
          L.fun = clamp(L.fun + 5);
          res.done = true; res.msg = `${res.wins}/${PLAY_ROUNDS}. ${name} still had fun.`;
        }
      }
      return res;
    }
    case 'clean': {
      if (!L.poops) return err('Nothing to clean up. Spotless!');
      L.poops = 0; L.fun = clamp(L.fun + 3);
      return { ok: true, msg: 'All clean! ✨', anim: 'clean' };
    }
    case 'medicine': {
      if (!L.sick) { L.fun = clamp(L.fun - 5); return err(`${name} isn't sick and spits the medicine out. Yuck!`); }
      L.sick--;
      return { ok: true, msg: L.sick ? `${name} took the medicine. One more dose should do it.` : `${name} feels better!`, anim: L.sick ? 'sick' : 'happy' };
    }
    case 'lights': {
      L.lights = !L.lights;
      if (!L.lights && !L.asleep) {
        if (L.energy < 70) { L.asleep = true; L.sleptAt = t; return { ok: true, msg: `Lights off. ${name} curls up for a nap.` }; }
        return { ok: true, msg: `Lights off… but ${name} isn't sleepy.` };
      }
      if (L.lights && L.asleep) return { ok: true, msg: `Lights on. ${name} is still sleeping.` };
      if (!L.lights) L.flags.lights = false;
      return { ok: true, msg: L.lights ? 'Lights on.' : 'Lights off. Sleep tight!' };
    }
    case 'wake': {
      if (!L.asleep) return err(`${name} is already awake.`);
      if (isNight(t)) return err(`It's night-time. Let ${name} sleep!`);
      L.asleep = false; L.lights = true; L.fun = clamp(L.fun - 5);
      return { ok: true, msg: `${name} wakes up, a bit grumpy.` };
    }
    case 'scold': {
      if (awake()) return awake();
      if (L.misbehave) { L.misbehave = 0; L.disc = clamp(L.disc + 25); return { ok: true, msg: `${name} knows that wasn't OK. Discipline up!`, anim: 'scold' }; }
      L.fun = clamp(L.fun - 15);
      return { ok: true, msg: `${name} didn't do anything wrong and is upset.`, anim: 'sad' };
    }
    case 'pat': {
      if (L.asleep) return err(`Shh… ${name} is asleep.`);
      if (t - L.pats < 30000) return { ok: true, msg: '', anim: 'happy' };
      L.pats = t; L.fun = clamp(L.fun + 3);
      return { ok: true, msg: '', anim: 'happy' };
    }
  }
  return err('Unknown action.');
}

// ---------- what the page sees ----------
function mood(L) {
  if (L.dead) return 'gone';
  if (L.asleep) return 'sleep';
  if (L.sick) return 'sick';
  if (L.misbehave) return 'naughty';
  const low = Math.min(L.food, L.fun);
  return low < 20 ? 'sad' : low < 50 ? 'ok' : 'happy';
}
function alerts(L) {
  if (L.dead || L.daycare) return [];
  const a = [];
  if (L.sick) a.push('sick');
  if (L.food < 25) a.push('hungry');
  if (L.fun < 25) a.push('bored');
  if (L.poops) a.push('poop');
  if (L.misbehave) a.push('naughty');
  if (L.asleep && L.lights) a.push('lights');
  if (L.energy < 15 && !L.asleep) a.push('tired');
  return a;
}
function view(pet, t = Date.now()) {
  const L = pet.life, st = stageOf(L, t);
  const r = n => Math.round(n);
  return {
    gen: L.gen, stage: st.key, stageName: st.key === 'adult' && L.form ? `${FORMS[L.form].name} Adult` : st.name,
    ageMs: (L.dead ? L.dead.at : L.daycare || t) - L.born, hatchIn: st.key === 'egg' ? Math.max(0, L.born + STAGES[0].until - t) : 0,
    food: r(L.food), fun: r(L.fun), energy: r(L.energy), health: r(L.health),
    weight: L.weight, disc: L.disc, mistakes: L.mistakes, poops: L.poops, sick: L.sick,
    asleep: L.asleep, lights: L.lights, misbehave: !!L.misbehave, daycare: L.daycare,
    dead: L.dead, mood: mood(L), alerts: alerts(L), memorial: L.memorial || [],
    game: L.game, daycareFee: DAYCARE_FEE, playRounds: PLAY_ROUNDS,
  };
}
// What other members see in Get Info.
function publicView(pet, t = Date.now()) {
  const v = view(pet, t);
  return { gen: v.gen, stage: v.stage, stageName: v.stageName, ageMs: v.ageMs, mood: v.mood, asleep: v.asleep, sick: !!v.sick, daycare: !!v.daycare, dead: !!v.dead, poops: v.poops, lights: v.lights };
}

module.exports = { ensure, tick, act, view, publicView, newLife, STAGES, FORMS, isNight, HOUR };
