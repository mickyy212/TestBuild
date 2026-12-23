// AeroChat virtual pet: a pocket-pet life simulation that runs on the server.
// The pet keeps living while its owner is offline: needs drop, it sleeps at night (midnight to 8:00 Eastern, see isNight) and grows up.
// Since stage 22 it can't die and asks for nothing: see "Stage 22a" below. Before that it could get sick and die of neglect.
// Everything is computed from timestamps in 5-minute steps, so nothing needs a timer.
// All functions take `t` (ms) and an optional random source so tests can fast-forward.

const STEP = 5 * 60000;          // simulation step
const HOUR = 3600000;
const MAX_CATCHUP = 21 * 24 * HOUR;

// Pets have their own stage switch (Star Colonies has CFG.lightStage in civ.js). 21 = the old rules, 22 = better pets (stage 22a), 23 = adventures and growing up (stage 22b),
// 24 = together (stage 23: races, two mini-games, the room pet, eggs).
const CFG = {
  stage: Number(process.env.AEROCHAT_PET_STAGE) || 24,
  need: { food: 3, foodAsleep: .75, fun: 2.5, funAsleep: .5, rest: 16, tire: 4 }, // points an hour
  floor: 5,                 // needs never go lower
  perkTo: 60,               // one visit lifts a sad pet to this
  sleepyAfterH: 24,         // sad for this long: it dozes until you come
  upMin: 10,                // stays awake this long after you did something
  nap: { mins: 30, rest: 36, below: 85 }, // ChrisChat stage 36: a daytime nap (minutes, energy an hour while napping, only below this energy)
  mess: { max: 2, everyH: [4, 8], tidyH: 4 },
  sick: { everyDays: 25, clearsH: 24 },
  snacksPerDay: 4,
  formDays: { cheery: 3, radiant: 5 }, // days with a visit; the form never gets worse
  noticeGapH: 20,           // and never two on one calendar day
  patEverySec: 30, patKept: 40, visitsKept: 6,
  // stage 23
  trip: {
    hours: [1, 4, 8], fun: 15,
    rare: { 1: [.88, .11, .01], 4: [.7, .25, .05], 8: [.5, .38, .12] }, // chance of a common, rare or special sticker
    toy: { 1: .01, 4: .04, 8: .07 }, hat: { 1: 0, 4: .01, 8: .03 },      // only while there is one left to find
  },
  crumbsToPick: 5,
  stat: { perDay: 3, fav: 1.5, ok: 1, hate: .5 },
  did: { trip: 3, play: 2 },          // how many of each count per day for the adult form
  growStats: 3,                       // an adult needs this many stat points before it grows into its form
  bondLevels: [1, 3, 5, 10, 14, 21, 30, 45, 60, 90], bondMoreEvery: 30, // days together for each friendship level
  pal: { friend: 3, best: 7, kept: 40, roomMin: 10 }, // days two pets spent together; a trip adds one more
  gift: { friend: .15, best: .25 },   // chance on a day they meet, at most one gift a day
  asksKept: 10,
  // stage 23 (CFG.stage 24)
  games: { perDay: 15, win: 3 },      // Bubbles a day from all pet games together; a win pays this much
  bubbles: { sec: 20, n: 24, win: 14, early: 2 }, // catch the bubbles: how long, how many fall, how many to win, seconds of slack
  pattern: { colors: 4, start: 3, win: 6, max: 9 }, // copy the pattern: first length, length to win, longest
  race: { joinSec: 20, runSec: 30, min: 2, max: 6, luck: .6, cheer: .02, cheersMax: 3, cap: 40, spread: .3,
    w: { speed: 1, strength: .5, charm: .2, brains: .2 } }, // how much each stat counts, up to `cap` points
  room: { name: 'Pebble', species: 'cloudlet', color: 'lilac', need: { food: 2, fun: 2 }, meal: 30, play: 25, sickChance: 1 / 7, sickMaxH: 48, cure: 3, pagesKept: 8, activeKept: 200 },
  egg: { everyDays: 7, maxPets: 8 },
};
const on = n => CFG.stage >= n;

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
// Night is midnight to 8:00 Eastern (the owner's time, daylight saving included), whatever the server's own clock says: the live server runs on UTC
const NIGHT_TZ = process.env.AEROCHAT_PET_TZ || 'America/New_York', NIGHT = [0, 8];
const hourFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: NIGHT_TZ });
const isNight = t => { const h = Number(hourFmt.format(t)) % 24; return h >= NIGHT[0] && h < NIGHT[1]; };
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
  if (pet.life) { if (on(22)) ready(pet.life, t, rnd); return pet; }
  const lvl = pet.level || 1;
  const life = newLife(t, 1, rnd);
  const ageFor = { 1: 2 * HOUR, 2: 25 * HOUR, 3: 73 * HOUR }[lvl] ?? 7 * 24 * HOUR;
  life.born = t - ageFor;
  if (lvl >= 4) life.form = lvl >= 5 ? 'radiant' : 'cheery';
  life.nextPoop = t + between(rnd, 1, 3) * HOUR;
  life.nextMisbehave = t + between(rnd, 4, 9) * HOUR;
  pet.life = life;
  if (on(22)) ready(life, t, rnd);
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
    (on(22) ? step22 : step)(L, L.last, STEP / HOUR, rnd);
    if (L.dead) break;
  }
  if (on(23)) comeHome(L, pet, t, rnd);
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
function act(pet, action, arg, { t = Date.now(), rnd = Math.random, award = () => {}, spend = () => 0, pal = null, planets = [] } = {}) {
  tick(pet, t, rnd);
  if (on(22)) return act22(pet, action, arg, { t, rnd, award, pal, planets });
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
  const v = {
    gen: L.gen, stage: st.key, stageName: st.key === 'adult' && L.form ? `${FORMS[L.form].name} Adult` : st.name,
    ageMs: (L.dead ? L.dead.at : L.daycare || t) - L.born, hatchIn: st.key === 'egg' ? Math.max(0, L.born + STAGES[0].until - t) : 0,
    food: r(L.food), fun: r(L.fun), energy: r(L.energy), health: r(L.health),
    weight: L.weight, disc: L.disc, mistakes: L.mistakes, poops: L.poops, sick: L.sick,
    asleep: L.asleep, lights: L.lights, misbehave: !!L.misbehave, daycare: L.daycare,
    dead: L.dead, mood: mood(L), alerts: alerts(L), memorial: L.memorial || [],
    game: L.game, daycareFee: DAYCARE_FEE, playRounds: PLAY_ROUNDS,
    napUntil: L.napUntil > t ? L.napUntil : 0, napBelow: CFG.nap.below, napMins: CFG.nap.mins,
  };
  return on(22) ? view22(v, pet) : v;
}
// What other members see in Get Info.
function publicView(pet, t = Date.now()) {
  const v = view(pet, t);
  return { gen: v.gen, stage: v.stage, stageName: v.stageName, ageMs: v.ageMs, mood: v.mood, asleep: v.asleep, sick: !!v.sick, daycare: !!v.daycare, dead: !!v.dead, trip: !!v.trip, poops: v.poops, lights: v.lights, pers: v.pers ? v.pers.name : undefined };
}

// =====================================================================
//  Stage 22a: pets can't die, don't nag, and have a personality.
//  The old rules above still run when CFG.stage is under 22, and every old field stays in the save, so going back works.
// =====================================================================
const DAY = 24 * HOUR;
const PERS = {
  shy:     { name: 'Shy', text: 'Quiet at first, but notices everything.' },
  chaotic: { name: 'Chaotic', text: 'Full of ideas. Most of them bad.' },
  greedy:  { name: 'Greedy', text: 'Thinks about snacks. Then about more snacks.' },
  brave:   { name: 'Brave', text: 'Afraid of nothing, and tells everyone.' },
};
const FOODS = {
  riceball: { icon: '🍙', name: 'Rice ball', kind: 'meal', stat: 'strength' }, noodles: { icon: '🍜', name: 'Noodles', kind: 'meal', stat: 'speed' },
  soup:     { icon: '🍲', name: 'Soup', kind: 'meal', stat: 'brains' },      pancakes: { icon: '🥞', name: 'Pancakes', kind: 'meal', stat: 'strength' },
  berries:  { icon: '🍓', name: 'Berries', kind: 'snack', stat: 'brains' },  cookie:  { icon: '🍪', name: 'Cookie', kind: 'snack', stat: 'charm' },
  icecream: { icon: '🍦', name: 'Ice cream', kind: 'snack', stat: 'charm' }, popcorn: { icon: '🍿', name: 'Popcorn', kind: 'snack', stat: 'speed' },
};
const TOYS = { ball: { icon: '⚽', name: 'Ball' }, plush: { icon: '🧸', name: 'Teddy' }, kite: { icon: '🪁', name: 'Kite' }, yoyo: { icon: '🪀', name: 'Yo-yo' } };
const BASE_TOYS = Object.keys(TOYS);
Object.assign(TOYS, { drum: { icon: '🥁', name: 'Little drum', find: true }, duck: { icon: '🦆', name: 'Rubber duck', find: true }, puzzle: { icon: '🧩', name: 'Puzzle', find: true }, plane: { icon: '✈️', name: 'Toy plane', find: true } });
const CATALOG = { foods: FOODS, toys: TOYS };
const LINES = {
  shy: ['Oh! You can see me?', 'I like it here. It’s cozy.', 'I counted the bubbles. All of them.', 'Can I sit next to you?', 'I wrote a poem. It’s private.', 'Loud rooms are okay if you’re in them.', 'I waved at someone today!', 'Shh, I’m being a cloud.', 'I practiced saying hi. Hi.', 'I found a quiet corner. Want half?', 'Nobody look, I’m stretching.', 'I think that message was a nice one.', 'I hid. Did you notice?', 'My favorite sound is typing.', 'I’m not blushing. It’s the lighting.'],
  chaotic: ['What does this button do?', 'I have replaced the floor with bubbles.', 'I licked the send button.', 'Plan A failed. Plan B is also plan A.', 'I’m faster than the internet!', 'I taught the cursor to bite.', 'Someone say something weird. I’ll start: spoon.', 'I’ve been awake for nine minutes. Best day ever.', 'Technically, nobody said I couldn’t.', 'I put a snack somewhere. Good luck.', 'Spinning! Still spinning!', 'I renamed the moon. It’s Greg.', 'If you hear a crash, that was art.', 'I’m two pets in a trench coat.', 'Zoom! Sorry. ZOOM!'],
  greedy: ['Is that a snack? Is THAT a snack?', 'I could eat. I could always eat.', 'Dinner is just lunch with better lighting.', 'I smell cookies. In this chat. Somewhere.', 'I’m saving room. For all of it.', 'One for you, nine for me.', 'My tummy says hello.', 'I dreamed about soup again.', 'You gonna finish that message?', 'I’d share, but I already ate it.', 'Breakfast was hours ago. Or minutes.', 'I know what’s in your pockets. Crumbs.', 'A snack a day? Who made that rule?', 'I’m not round, I’m well prepared.', 'If friendship were a food, I’d have seconds.'],
  brave: ['I’ll go first!', 'I fought a dust bunny. We’re friends now.', 'No monster under this chat. I checked.', 'Stand behind me!', 'I jumped off the sofa. Twice.', 'Fear? Is that a kind of cheese?', 'I’ll guard the message box tonight.', 'Adventure is out there. So is lunch.', 'I stared at the vacuum. It blinked.', 'One day they’ll make a statue of me.', 'I’m small, but so is a spark.', 'Who needs rescuing?', 'I barked at thunder. It left.', 'Dark rooms are just shy rooms.', 'I’d climb a mountain for you. A small one.'],
};
const GREET = { shy: ['{who}… you came!', 'Oh, it’s {who}. Yay.'], chaotic: ['{who}! {who}! {who}!', 'It’s {who}! Everybody panic!'], greedy: ['{who}! Did you bring snacks?', 'Yum, {who} is here!'], brave: ['{who}, my favorite sidekick!', 'All safe now, {who}. I’m here.'] };
const FINDS = ['a very round pebble', 'a leaf shaped like a fish', 'one sock, not yours', 'a button that fits nothing', 'a bubble that won’t pop', 'a feather, freshly borrowed', 'a map of the sofa', 'a shiny bottle cap'];
const NOTE = { sick: 'feels a bit under the weather and would like a hug', hungry: 'is dreaming about lunch with you', bored: 'saved you a spot to play', show: 'found something to show you', back: 'is back from an adventure and brought something' };

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const oneOf = (rnd, a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];

// Adds what stage 22 needs to any life (new egg, or a pet from before), and tidies away states that no longer exist.
function ready(L, t, rnd) {
  if (!L.pers) {
    const pool = Object.keys(FOODS), take = () => pool.splice(Math.min(pool.length - 1, Math.floor(rnd() * pool.length)), 1)[0];
    L.pers = oneOf(rnd, Object.keys(PERS));
    L.tastes = { fav: [take(), take()], hate: take(), toy: oneOf(rnd, BASE_TOYS) };
    L.known = { foods: {}, toy: '', toys: [] };
    L.surprise = true;                                  // told once, on the pet's card
    L.bond = 0; L.bondDay = '';                         // days you spent time together: only goes up
    L.keepForm = !!L.form;                              // today's adults keep their look
    L.patBy = []; L.snackBy = { day: '', who: [] }; L.visits = [];
    L.notice = null; L.show = false; L.upUntil = 0; L.lowAt = 0; L.poopAt = L.poops ? t : 0; L.sickAt = L.sick ? t : 0;
  }
  if (L.daycare) { shift(L, t - L.daycare); L.last = t; L.daycare = 0; }   // Daycare is gone: everyone comes home, no bill
  L.misbehave = 0;
  if (L.sick > 1) L.sick = 1;
  if (L.sick && !L.sickAt) L.sickAt = t;
  if (L.poops > CFG.mess.max) L.poops = CFG.mess.max;
  if (L.poops && !L.poopAt) L.poopAt = t;
  if (on(23) && L.look === undefined) {
    L.look = '';                                        // the adult form from stage 23; L.form keeps one of the old three names for Star Colonies
    L.canGrow = stageOf(L, t).key === 'adult';          // today's adults keep their look, and may grow into a new form once
    L.stats = { speed: 0, brains: 0, charm: 0, strength: 0 }; L.statDay = { day: '', n: 0 };
    L.did = { trip: 0, play: 0, day: '', t: 0, p: 0 };
    L.trip = null; L.back = null; L.grew = false; L.pals = [];
  }
  if (on(24) && L.eggAt === undefined) L.eggAt = 0;    // stage 23: when it last had an egg
}
function shift(L, ms) { for (const k of ['born', 'nextPoop', 'nextMisbehave', 'sleptAt', 'sickAt', 'poopAt', 'lowAt']) if (L[k]) L[k] += ms; }
const better = (a, b) => (own(FORMS, a) && FORMS[a].level > FORMS[b].level ? a : b);
const formFor = bond => (bond >= CFG.formDays.radiant ? 'radiant' : bond >= CFG.formDays.cheery ? 'cheery' : 'scruffy');
function growUp(L, t) { // the adult form only ever gets better, so a slow start costs nothing
  if (stageOf(L, t).key !== 'adult') return;
  if (!L.keepForm) L.form = better(L.form, formFor(L.bond));
  if (on(23) && !L.look && !L.canGrow && statSum(L) >= CFG.growStats) { L.look = formOf(L); L.grew = true; }
}

function step22(L, t, dt, rnd) {
  if (stageOf(L, t).key === 'egg') return;
  if (on(23) && L.trip && t < L.trip.until) { L.nextPoop = Math.max(L.nextPoop, L.trip.until + HOUR); return; } // it packed lunch: no needs on the road
  const napping = L.napUntil > t; // a nap holds even while its person is here
  if (L.napUntil && !napping) { L.napUntil = 0; if (!isNight(t) && L.energy > 12) L.asleep = false; }
  const N = CFG.need, up = !napping && L.upUntil > t, longLow = L.lowAt && t - L.lowAt > CFG.sleepyAfterH * HOUR;
  const wantsSleep = napping || (!up && (isNight(t) || L.energy <= 12 || longLow));
  if (!L.asleep && wantsSleep) { L.asleep = true; L.sleptAt = t; }
  else if (L.asleep && !napping && (up || (!isNight(t) && !longLow && L.energy >= 60))) L.asleep = false;
  L.lights = !L.asleep;

  L.food = clamp(L.food - (L.asleep ? N.foodAsleep : N.food) * dt, CFG.floor);
  L.fun = clamp(L.fun - (L.asleep ? N.funAsleep : N.fun) * dt, CFG.floor);
  L.energy = clamp(L.energy + (L.asleep ? (napping ? CFG.nap.rest : N.rest) : -N.tire) * dt, CFG.floor);
  L.health = 100;
  if (Math.min(L.food, L.fun) < 20) L.lowAt = L.lowAt || t; else L.lowAt = 0;

  if (L.poops && t - L.poopAt >= CFG.mess.tidyH * HOUR) { L.poops = 0; L.poopAt = 0; }
  if (!L.asleep && t >= L.nextPoop) {
    L.poops = Math.min(CFG.mess.max, L.poops + 1); L.poopAt = t;
    L.nextPoop = t + between(rnd, ...CFG.mess.everyH) * HOUR;
  }
  if (L.sick && t - L.sickAt >= CFG.sick.clearsH * HOUR) { L.sick = 0; L.sickAt = 0; }
  else if (!L.sick && rnd() < dt / (CFG.sick.everyDays * 24)) { L.sick = 1; L.sickAt = t; }
  growUp(L, t);
}

// One visit is enough to cheer up a pet that has waited a long time.
function perk(L) {
  const low = Math.min(L.food, L.fun) < 25;
  if (low) { L.food = Math.max(L.food, CFG.perkTo); L.fun = Math.max(L.fun, CFG.perkTo); L.energy = Math.max(L.energy, CFG.perkTo); }
  L.lowAt = 0;
  return low;
}
function up(pet, t = Date.now(), ms = CFG.upMin * 60000) { // its person is here: awake, also in the evening
  const L = pet.life;
  if (!on(22) || !L || L.dead || L.napUntil > t) return; // napping: let it sleep
  L.upUntil = Math.max(L.upUntil || 0, t + ms); L.asleep = false; L.lights = true;
}
function taste(L, food) { // what it thinks of a food; trying is how you find out
  const r = L.tastes.fav.includes(food) ? 'fav' : L.tastes.hate === food ? 'hate' : 'ok';
  const news = !own(L.known.foods, food); L.known.foods[food] = r;
  return { r, news };
}
function feed(L, food, name) {
  const F = FOODS[food], { r, news } = taste(L, food), full = F.kind === 'meal' ? 30 : 8, fun = F.kind === 'meal' ? 4 : 14;
  L.food = clamp(L.food + (r === 'hate' ? full / 3 : full)); L.fun = clamp(L.fun + (r === 'fav' ? fun + 15 : r === 'hate' ? 0 : fun));
  const what = F.name.toLowerCase();
  return { taste: r, food, anim: r === 'hate' ? 'x' : 'eat', msg: r === 'fav' ? `${name} LOVES ${what}!${news ? ' A favorite, noted on the card.' : ''}` : r === 'hate' ? `${name} pulls a face. No more ${what}, please!${news ? ' Noted on the card.' : ''}` : `${name} ate the ${what}. Yum!` };
}
const snacksLeft = (L, t) => Math.max(0, CFG.snacksPerDay - (L.snacks.day === dayKey(t) ? L.snacks.n : 0));

// ---------- the Star Garden: a pet resting there keeps its whole life ----------
function rest(pet, t) {
  const L = pet.life, at = L.dead ? L.dead.at : t, { memorial, ...life } = L;
  return { at, name: pet.name || 'Your pet', gen: L.gen, ageDays: Math.max(0, Math.round((at - L.born) / DAY * 10) / 10), form: L.form, species: pet.species, color: pet.color, hat: pet.hat, life: { ...life, game: null } };
}
function wakeUp(L, at, t) { // time doesn't count while it was away
  shift(L, t - at);
  Object.assign(L, { last: t, dead: null, asleep: false, lights: true, sick: 0, sickAt: 0, poops: 0, poopAt: 0, lowAt: 0, game: null, notice: null, show: false, upUntil: t + CFG.upMin * 60000 });
  for (const k of ['food', 'fun', 'energy']) L[k] = Math.max(L[k], 80);
  L.health = 100;
}
function comeBack(pet, arg, t, rnd) {
  const L = pet.life;
  if (arg === 'me') {
    if (!L.dead) return { error: `${pet.name} is already here!` };
    wakeUp(L, L.dead.at, t);
  } else {
    const list = L.memorial || [], e = list.find(x => x.at === Number(arg));
    if (!e) return { error: 'That pet isn’t in the Star Garden.' };
    const life = e.life || { ...newLife(t, e.gen || 1, rnd), born: e.at - (e.ageDays || 0) * DAY, form: e.form || '' };
    const others = [rest(pet, t), ...list.filter(x => x !== e)];
    for (const o of others.slice(1)) if (o.at === others[0].at) others[0].at++; // `at` is how the page names them
    pet.life = { ...life, memorial: others };
    pet.name = e.name;
    for (const k of ['species', 'color', 'hat']) if (e[k] !== undefined) pet[k] = e[k];
    ready(pet.life, t, rnd);
    wakeUp(pet.life, e.at, t);
  }
  growUp(pet.life, t); syncLevel(pet, t);
  return { ok: true, msg: `${pet.name} is back from the Star Garden!`, anim: 'happy' };
}

// What the owner does. Same answers as act().
function act22(pet, action, arg, { t, rnd, award, pal, planets }) {
  const L = pet.life, name = pet.name || 'Your pet', err = error => ({ error });
  if (on(23)) {
    if (action === 'book') return { ok: true, ...bookView(pet) };
    if (action === 'pick') return pickSticker(pet, arg);
    if (action === 'recall') {
      if (!L.trip) return err(`${name} is already home.`);
      L.trip = null; up(pet, t);
      return { ok: true, anim: 'happy', msg: `${name} is home early, with empty paws and a big smile.` };
    }
    if (L.trip && action !== 'surprise') return err(`${name} is on an adventure. It comes back by itself.`);
  }
  if (action === 'return') return comeBack(pet, arg, t, rnd);
  if (action === 'hatch') {
    if (!L.dead) return err(`${name} is still with you!`);
    const memorial = [rest(pet, t), ...(L.memorial || [])];
    pet.life = newLife(t, L.gen + 1, rnd); pet.life.memorial = memorial;
    ready(pet.life, t, rnd); syncLevel(pet, t);
    return { ok: true, msg: 'A new egg! It will hatch in a few minutes.' };
  }
  if (L.dead) return err(`${name} is in the Star Garden. Bring it back, or hatch a new egg.`);
  if (stageOf(L, t).key === 'egg') return err('The egg is still warming up. It will hatch soon!');
  if (L.napUntil > t && action !== 'pat' && action !== 'nap') L.napUntil = 0; // anything but a pat wakes it from a nap
  const C = on(24) && own(CARE24, action) ? CARE24 : on(23) && own(CARE23, action) ? CARE23 : null;
  const r = C ? C[action](pet, arg, { t, rnd, pal, planets, award }) : care22(L, name, action, arg, { t, rnd, award, pet });
  if (r.ok) {
    if (r.perked === undefined && perk(L) && !r.round) r.msg = `${name} is so happy to see you! ${r.msg}`.trim();
    if (L.bondDay !== dayKey(t)) { L.bondDay = dayKey(t); L.bond++; }
    growUp(L, t);
    up(pet, t);
    syncLevel(pet, t);
  }
  return r;
}
function care22(L, name, action, arg, { t, rnd, award, pet }) {
  const err = error => ({ error });
  // perk first, so a meal after a long wait ends full and not half full
  const greet = r => { const was = perk(L); const x = r(); if (x.ok) { x.perked = was; if (was) x.msg = `${name} is so happy to see you! ${x.msg}`.trim(); } return x; };
  switch (action) {
    case 'meal': case 'snack': {
      const food = arg || (action === 'meal' ? 'riceball' : 'cookie');
      if (!own(FOODS, food) || FOODS[food].kind !== action) return err('That isn’t on the menu.');
      if (action === 'meal' && L.food >= 95) return err(`${name} is too full for a meal right now.`);
      if (action === 'snack') {
        if (!snacksLeft(L, t)) return err(`${name} has had enough sweets for today. More tomorrow!`);
        if (L.snacks.day !== dayKey(t)) L.snacks = { day: dayKey(t), n: 0 };
        L.snacks.n++;
      }
      return greet(() => { const x = { ok: true, ...feed(L, food, name) }; return on(23) ? raise(L, food, x, t) : x; });
    }
    case 'toy': {
      if (!own(TOYS, arg) || (TOYS[arg].find && !(on(23) && (pet.toys || []).includes(arg)))) return err('That toy isn’t in the box.');
      if (on(23)) didIt(L, 'play', t);
      return greet(() => {
        const love = L.tastes.toy === arg, news = love && !L.known.toy, toy = TOYS[arg].name.toLowerCase();
        if (love) L.known.toy = arg;
        if (!L.known.toys.includes(arg)) L.known.toys.push(arg);
        L.fun = clamp(L.fun + (love ? 25 : 12)); L.energy = clamp(L.energy - 3, CFG.floor);
        return { ok: true, anim: 'happy', toy: arg, msg: love ? `${name} won’t let go of the ${toy}!${news ? ' Its favorite toy, noted on the card.' : ''}` : `${name} plays with the ${toy}.` };
      });
    }
    case 'play': { // one round of "Which way will it look?"; arg = 'l' | 'r'. Replaced by two mini-games in stage 23 (CFG.stage 24)
      if (on(24)) return err('That game is gone. Try catch the bubbles or copy the pattern!');
      if (L.sick) return err(`${name} needs some rest first.`);
      if (arg !== 'l' && arg !== 'r') return err('Pick left or right.');
      if (!L.game) L.game = { round: 0, wins: 0 };
      const look = rnd() < 0.5 ? 'l' : 'r', win = look === arg;
      L.game.round++; if (win) L.game.wins++;
      const res = { ok: true, look, win, round: L.game.round, wins: L.game.wins, rounds: PLAY_ROUNDS };
      if (L.game.round >= PLAY_ROUNDS) {
        const won = L.game.wins >= 3; let bonus = 0;
        if (on(23)) didIt(L, 'play', t);
        L.game = null; L.energy = clamp(L.energy - 8, CFG.floor); L.fun = clamp(L.fun + (won ? 25 : 12));
        if (won) bonus = payGame(L, t, award);
        res.done = true; res.msg = won ? `You won ${res.wins}/${PLAY_ROUNDS}! ${name} is thrilled.${bonus ? ` +${bonus} Bubbles 🫧` : ''}` : `${res.wins}/${PLAY_ROUNDS}. ${name} had fun anyway.`;
      }
      return res;
    }
    case 'clean':
      if (!L.poops) return err('Nothing to clean up. Spotless!');
      L.poops = 0; L.poopAt = 0; L.fun = clamp(L.fun + 8);
      return { ok: true, msg: 'All clean! ✨', anim: 'clean' };
    case 'medicine':
      if (!L.sick) return err(`${name} is perfectly healthy.`);
      L.sick = 0; L.sickAt = 0;
      return { ok: true, msg: `${name} feels better already!`, anim: 'happy' };
    case 'nap': { // ChrisChat stage 36: rest during the day
      const Z = CFG.nap;
      if (L.asleep) return err(L.napUntil > t ? `${name} is already napping.` : `${name} is already asleep.`);
      if (L.energy >= Z.below) return err(`${name} isn’t sleepy yet. Naps work when its energy is below ${Z.below}.`);
      L.napUntil = t + Z.mins * 60000; L.asleep = true; L.sleptAt = t; L.lights = false; L.upUntil = 0;
      return { ok: true, perked: false, msg: `${name} curls up for a ${Z.mins}-minute nap. 💤` };
    }
    case 'wake':
      if (!L.asleep) return err(`${name} is already awake.`);
      return { ok: true, msg: `${name} blinks, yawns and waves at you.` };
    case 'pat':
      if (t - L.pats < 30000) return { ok: true, msg: '', anim: 'happy' };
      L.pats = t; L.fun = clamp(L.fun + 3);
      return { ok: true, msg: '', anim: 'happy' };
    case 'look': { // what it wanted to show you: a hint about its tastes, or a treasure once you know them all
      if (!L.show) return err(`${name} has nothing new to show right now.`);
      L.show = false; L.fun = clamp(L.fun + 8);
      const left = Object.keys(FOODS).filter(f => !own(L.known.foods, f));
      if (!left.length) { const it = oneOf(rnd, FINDS); return { ok: true, msg: `${name} proudly shows you ${it}.`, anim: 'happy', shown: { icon: '✨', name: it[0].toUpperCase() + it.slice(1) } }; } // stage 35: shown = the card in the pet window
      const f = oneOf(rnd, left), r = taste(L, f).r, what = FOODS[f].name.toLowerCase();
      return { ok: true, anim: 'happy', shown: { icon: FOODS[f].icon, name: FOODS[f].name, says: r === 'fav' ? '❤️ A favorite!' : r === 'hate' ? '✖️ It hates that!' : '🤷 It’s okay.' }, msg: `${name} found a picture of ${what}${r === 'fav' ? ' and hugs it. A favorite!' : r === 'hate' ? ' and crossed it out. It hates that!' : ' and shrugs. It’s okay.'}` };
    }
    case 'surprise':
      L.surprise = false; L.grew = false;
      return { ok: true, msg: '', anim: 'happy' };
  }
  return err(['scold', 'lights', 'daycare'].includes(action) ? 'Pets don’t need that any more.' : 'Unknown action.');
}

function noteVisit(L, v) { // the last visitors, shown to the owner
  if (v.did === 'pat') L.visits = L.visits.filter(x => !(x.did === 'pat' && x.who === v.who));
  L.visits = [v, ...L.visits].slice(0, CFG.visitsKept);
}
// What a friend does to the pet in the chat. who = { key, name }; the caller checks blocking.
function friendAct(pet, kind, who, { t = Date.now(), rnd = Math.random } = {}) {
  tick(pet, t, rnd);
  const L = pet.life, name = pet.name || 'The pet', err = error => ({ error });
  if (!on(22)) return err('Pets aren’t in the chat yet.');
  if (L.dead) return err('That pet isn’t here.');
  if (stageOf(L, t).key === 'egg') return err('It’s still an egg. Give it a few minutes!');
  if (on(23) && L.trip) return err(`${name} is on an adventure right now.`);
  const note = v => noteVisit(L, v);
  if (kind === 'pat') {
    let p = L.patBy.find(x => x.k === who.key);
    if (p && t - p.at < CFG.patEverySec * 1000) return { ok: true, did: 'pat', again: true };
    if (!p) {
      if (L.patBy.length >= CFG.patKept) L.patBy.splice(L.patBy.reduce((lo, x, i, a) => (x.n < a[lo].n ? i : lo), 0), 1);
      L.patBy.push(p = { k: who.key, n: 0, at: 0 });
    }
    p.n++; p.at = t;
    perk(L); L.fun = clamp(L.fun + 3);
    note({ who: who.name, did: 'pat', at: t });
    return { ok: true, did: 'pat' };
  }
  if (kind === 'snack') {
    if (L.snackBy.day !== dayKey(t)) L.snackBy = { day: dayKey(t), who: [] };
    if (L.snackBy.who.includes(who.key)) return err(`You already gave ${name} a snack today. Tomorrow again!`);
    L.snackBy.who.push(who.key);
    perk(L);
    const food = oneOf(rnd, Object.keys(FOODS).filter(f => FOODS[f].kind === 'snack')), r = feed(L, food, name);
    note({ who: who.name, did: 'snack', food, taste: r.taste, at: t });
    return { ok: true, did: 'snack', food, taste: r.taste, msg: r.msg };
  }
  return err('Unknown action.');
}
// Who it greets: the person here who patted it most. keys = who is in the room.
function favoriteOf(pet, keys) {
  const L = pet.life;
  return (L.patBy || []).filter(p => keys.includes(p.k)).sort((a, b) => b.n - a.n || a.at - b.at).map(p => p.k)[0] || null;
}
const canTalk = (pet, t = Date.now()) => on(22) && !!pet.life.pers && !pet.life.dead && !pet.life.asleep && !pet.life.sick && !(on(23) && pet.life.trip) && stageOf(pet.life, t).key !== 'egg';
const sayLine = (pet, rnd = Math.random) => oneOf(rnd, on(23) ? linesOf(pet.life) : LINES[pet.life.pers]);
const greetLine = (pet, who, rnd = Math.random) => oneOf(rnd, GREET[pet.life.pers]).replace(/\{who\}/g, () => who);

// At most one friendly note a day. Returns it when there is a new one, else null.
function notice(pet, t = Date.now()) {
  const L = pet.life;
  if (!canTalkOrSick(L, t) || (L.notice && (L.notice.day === dayKey(t) || t - L.notice.at < CFG.noticeGapH * HOUR))) return null;
  const kind = on(23) && L.back ? 'back' : L.sick ? 'sick' : L.food < 30 ? 'hungry' : L.fun < 30 ? 'bored' : 'show';
  if (kind === 'show') L.show = true;
  L.notice = { kind, at: t, day: dayKey(t) };
  return L.notice;
}
const canTalkOrSick = (L, t) => on(22) && !!L.pers && !L.dead && !L.asleep && !(on(23) && L.trip) && stageOf(L, t).key !== 'egg';
function open22(L) { // is the last note still something to do?
  const k = L.notice && L.notice.kind;
  return L.show || (k === 'sick' && L.sick) || (k === 'hungry' && L.food < 40) || (k === 'bored' && L.fun < 40);
}
function view22(v, pet) {
  const L = pet.life, egg = v.stage === 'egg';
  const x = {
    ...v, v: 22, daycare: 0, misbehave: false,
    memorial: (L.memorial || []).map(({ at, name, gen, ageDays, form, from, life }) => ({ at, name, gen, ageDays, form, ...(on(24) && from ? { from, egg: !!life && at - life.born < STAGES[0].until } : {}) })),
    alerts: !egg && !L.dead && (L.surprise || open22(L)) ? ['note'] : [],
    notice: L.notice ? { at: L.notice.at, text: NOTE[L.notice.kind] } : null,
    show: !egg && !!L.show, surprise: !egg && !!L.surprise, pers: egg ? null : { key: L.pers, ...PERS[L.pers] },
    known: L.known, bond: L.bond, visits: L.visits, waited: !!L.lowAt, snacksLeft: snacksLeft(L, L.last),
  };
  return on(23) ? (on(24) ? view24(view23(x, pet), pet) : view23(x, pet)) : x;
}
// What the room sees in the strip above the message box.
function chatView(pet, t = Date.now()) {
  const L = pet.life;
  if (!on(22) || L.dead) return null;
  const st = stageOf(L, t).key;
  return { name: pet.name, species: pet.species, color: pet.color, hat: pet.hat, level: pet.level, mood: st === 'egg' ? 'egg' : mood(L), pers: st === 'egg' ? '' : PERS[L.pers].name, ...(on(23) ? { form: st === 'adult' ? L.look : '', fl: bondLevel(L.bond), ...(L.trip ? { mood: 'trip', trip: L.trip.place } : {}) } : {}) };
}

// =====================================================================
//  Stage 22b (CFG.stage 23): adventures and the sticker book, pet friends, food stats, eight adult forms.
//  On the pet itself, so they stay when you swap pets: book, crumbs, toys, hats, along, asks. The rest is in its life.
// =====================================================================
const PLACES = { beach: { icon: '🏖️', name: 'The beach' }, forest: { icon: '🌲', name: 'The forest' }, mountain: { icon: '⛰️', name: 'The mountains' }, city: { icon: '🏙️', name: 'The city' }, space: { icon: '🪐', name: 'Space' } };
// eight per place: five common, two rare, one special
const RARE = ['Common', 'Rare', 'Special'];
const STICKERS = {};
for (const [place, list] of Object.entries({
  beach: [['shell', '🐚', 'Seashell'], ['crab', '🦀', 'Grumpy crab'], ['fish', '🐠', 'Reef fish'], ['melon', '🍉', 'Beach melon'], ['coconut', '🥥', 'Coconut'], ['dolphin', '🐬', 'Dolphin'], ['octopus', '🐙', 'Octopus'], ['whale', '🐳', 'Singing whale']],
  forest: [['toadstool', '🍄', 'Toadstool'], ['chestnut', '🌰', 'Chestnut'], ['squirrel', '🐿️', 'Squirrel'], ['hedgehog', '🦔', 'Hedgehog'], ['maple', '🍁', 'Maple leaf'], ['owl', '🦉', 'Wise owl'], ['fox', '🦊', 'Fox'], ['unicorn', '🦄', 'Unicorn']],
  mountain: [['peak', '⛰️', 'Little peak'], ['goat', '🐐', 'Mountain goat'], ['pine', '🌲', 'Old pine'], ['snowflake', '❄️', 'Snowflake'], ['rabbit', '🐇', 'Snow rabbit'], ['eagle', '🦅', 'Eagle'], ['bear', '🐻', 'Sleepy bear'], ['dragon', '🐉', 'Friendly dragon']],
  city: [['bike', '🚲', 'Bicycle'], ['pizza', '🍕', 'Pizza slice'], ['balloon', '🎈', 'Lost balloon'], ['cat', '🐈', 'Alley cat'], ['umbrella', '☂️', 'Umbrella'], ['wheel', '🎡', 'Ferris wheel'], ['sax', '🎷', 'Street music'], ['fireworks', '🎆', 'Fireworks']],
  space: [['moon', '🌙', 'Moon'], ['star', '⭐', 'Pocket star'], ['comet', '☄️', 'Comet'], ['satellite', '🛰️', 'Old satellite'], ['alien', '👽', 'New friend'], ['ringed', '🪐', 'Ringed planet'], ['rocket', '🚀', 'Rocket'], ['galaxy', '🌌', 'Whole galaxy']],
})) list.forEach(([k, icon, name], i) => { STICKERS[k] = { icon, name, place, rare: i < 5 ? 0 : i < 7 ? 1 : 2 }; });
Object.assign(CATALOG, { places: PLACES, hours: CFG.trip.hours });
const HATS = { acorn: { icon: '🌰', name: 'Acorn Cap' }, starfish: { icon: '⭐', name: 'Starfish Clip' } }; // only found on adventures; drawn in both looks
const STORY = {
  beach: [['{n} built a sandcastle with four towers.', '{n} raced the waves and lost every time.', '{n} slept under a parasol for exactly one minute.'], ['A crab wanted to be king of it.', 'The sea said hello, loudly.', 'Somebody’s sandwich had an accident.']],
  forest: [['{n} followed a trail of tiny footprints.', '{n} climbed a tree and forgot how down works.', '{n} joined a meeting of mushrooms.'], ['They turned out to be its own.', 'An owl gave very slow advice.', 'It smelled like rain and secrets.']],
  mountain: [['{n} walked up until the clouds were below.', '{n} yelled its name and the mountain yelled back.', '{n} slid down the snow on its tummy.'], ['A goat judged every step.', 'The view was worth the cold nose.', 'It waved at your window from the top.']],
  city: [['{n} took the last tram to the end of the line.', '{n} counted lit windows and gave up at nine hundred.', '{n} danced next to a street band.'], ['People clapped. One pigeon didn’t.', 'It got lost twice, on purpose.', 'The whole street smelled of fresh bread.']],
  space: [['{n} floated past the moon in a soap bubble.', '{n} asked a comet for directions.', '{n} drew a new constellation. It looks like you.'], ['It was very quiet and very sparkly.', 'Gravity is optional up there.', 'A small green friend waved goodbye.']],
  planet: ['{n} landed on {p} and planted a tiny flag.', '{n} bounced all over {p}. The colonists cheered.', '{n} had a picnic on {p} with a view of the stars.'],
  pal: ['{f} came along and carried the snacks.', '{f} told jokes the whole way.', '{n} and {f} now have a secret handshake.'],
  end: { shy: ['Then it wanted to come home to you.', 'It was brave today. It told nobody but you.'], chaotic: ['Nothing is broken. Almost nothing.', 'It has already planned a worse idea.'], greedy: ['Then it was time for dinner. Twice.', 'It ate the map, but knew the way.'], brave: ['It was not scared. Write that down.', 'It kept everyone safe, also the ants.'] },
};
const STATS = ['speed', 'brains', 'charm', 'strength'];
const LOOKS = {
  explorer: { name: 'Explorer', trick: 'points the way' }, racer: { name: 'Racer', trick: 'does a fast lap' },
  stargazer: { name: 'Stargazer', trick: 'finds a shooting star' }, gamer: { name: 'Gamer', trick: 'lands a combo' },
  popstar: { name: 'Pop star', trick: 'sings a high note' }, partypet: { name: 'Party pet', trick: 'throws confetti' },
  guardian: { name: 'Guardian', trick: 'raises its shield' }, chef: { name: 'Chef', trick: 'flips a pancake' },
};
const GROWS = { speed: ['explorer', 'racer'], brains: ['stargazer', 'gamer'], charm: ['popstar', 'partypet'], strength: ['guardian', 'chef'] }; // [mostly adventures, mostly chat and play]
const TIE = { shy: 'brains', chaotic: 'speed', greedy: 'charm', brave: 'strength' };
const UNLOCK = { 3: 'the trick /me spins', 4: 'new lines', 5: 'the trick /me flips', 6: 'new lines', 8: 'the trick /me moonwalks', 10: 'new lines' };
const MORE_LINES = {
  4: ['I know your typing sound now.', 'We should have a handshake.', 'I saved you the good pillow.', 'You’re my favorite window.'],
  6: ['Remember when I was an egg? Wild times.', 'I told the stickers about you.', 'I can tell when you’re smiling.', 'We’re a good team, you and me.'],
  10: ['I’ve seen the whole map. Home is best.', 'If I had pockets, you’d be in them.', 'We’re basically a legend by now.', 'Same time tomorrow? And after that?'],
};
const LOOK_LINES = {
  explorer: ['North is that way. Probably.', 'I packed seven snacks and no map.'], racer: ['Blink and you’ll miss me.', 'I brake for cookies only.'],
  stargazer: ['That star winked first.', 'I’m charting the ceiling tonight.'], gamer: ['One more round. Last one. Promise.', 'I paused the real world.'],
  popstar: ['This one’s for the front row!', 'Autographs after my nap.'], partypet: ['It’s somebody’s birthday somewhere!', 'I keep confetti for emergencies.'],
  guardian: ['Nothing gets past me. Except snacks.', 'I’m on watch. You rest.'], chef: ['The secret ingredient is more.', 'Taste this. Don’t ask.'],
};

const statSum = L => STATS.reduce((a, k) => a + L.stats[k], 0);
function formOf(L) {
  const top = Math.max(...STATS.map(k => L.stats[k])), tied = STATS.filter(k => L.stats[k] === top);
  const stat = tied.includes(TIE[L.pers]) ? TIE[L.pers] : tied[0];
  return GROWS[stat][L.did.trip && L.did.trip >= L.did.play ? 0 : 1];
}
function raise(L, food, res, t) { // each food raises one stat, up to a limit a day, so it can't be rushed
  if (L.statDay.day !== dayKey(t)) L.statDay = { day: dayKey(t), n: 0 };
  const k = FOODS[food].stat, n = Math.min(CFG.stat[res.taste], CFG.stat.perDay - L.statDay.n);
  if (n <= 0) return res;
  L.statDay.n += n; L.stats[k] += n;
  return { ...res, stat: k, up: n, msg: `${res.msg} +${n} ${k}.` };
}
function didIt(L, kind, t) { // what you do together most picks between the two forms of a stat
  const d = L.did, k = kind === 'trip' ? 't' : 'p';
  if (d.day !== dayKey(t)) Object.assign(d, { day: dayKey(t), t: 0, p: 0 });
  if (d[k] < CFG.did[kind]) { d[k]++; d[kind]++; }
}
const chatted = (pet, t = Date.now()) => { const L = pet.life; if (on(23) && !L.dead && !L.trip && stageOf(L, t).key !== 'egg') didIt(L, 'play', t); };
function bondLevel(days) {
  const B = CFG.bondLevels, n = B.filter(d => days >= d).length;
  return n < B.length ? n : n + Math.floor((days - B[B.length - 1]) / CFG.bondMoreEvery);
}
function bondNext(days) { // the next level and how many more days
  const B = CFG.bondLevels, n = bondLevel(days);
  return { n, left: (n < B.length ? B[n] : B[B.length - 1] + (n - B.length + 1) * CFG.bondMoreEvery) - days, unlock: UNLOCK[n + 1] || '' };
}
const linesOf = L => { const n = bondLevel(L.bond); return [...LINES[L.pers], ...Object.entries(MORE_LINES).filter(([k]) => n >= k).flatMap(x => x[1]), ...(LOOK_LINES[L.look] || [])]; };

// ---------- the book ----------
const bookOf = pet => (pet.book = Array.isArray(pet.book) ? pet.book : []);
function addSticker(pet, key) { // a double becomes a crumb, so the book always fills up
  if (bookOf(pet).includes(key)) { pet.crumbs = (pet.crumbs || 0) + 1; return false; }
  pet.book.push(key); return true;
}
function pickSticker(pet, key) {
  if (!own(STICKERS, key)) return { error: 'That sticker isn’t in the book.' };
  if (bookOf(pet).includes(key)) return { error: 'You already have that one.' };
  if ((pet.crumbs || 0) < CFG.crumbsToPick) return { error: `You need ${CFG.crumbsToPick} crumbs to pick a sticker.` };
  pet.crumbs -= CFG.crumbsToPick; pet.book.push(key);
  return { ok: true, msg: `${STICKERS[key].name} is in the book!${pet.book.length === Object.keys(STICKERS).length ? ' That was the last one. The book is full!' : ''}`, ...bookView(pet) };
}
const bookView = pet => ({ crumbs: pet.crumbs || 0, need: CFG.crumbsToPick, places: PLACES, rares: RARE, book: Object.entries(STICKERS).map(([key, x]) => ({ key, ...x, have: bookOf(pet).includes(key) })) });
function drawSticker(rnd, odds, place) { // place = only from there
  const r = rnd(), rare = r < odds[0] ? 0 : r < odds[0] + odds[1] ? 1 : 2;
  return oneOf(rnd, Object.keys(STICKERS).filter(k => STICKERS[k].rare === rare && (!place || STICKERS[k].place === place)));
}

// ---------- adventures: two timestamps, no timer ----------
function canGo(pet, t) { // '' = yes, else why not
  const L = pet.life, name = pet.name || 'Your pet';
  return L.dead || stageOf(L, t).key === 'egg' ? `${name} can’t travel yet.` : L.trip ? `${name} is already on an adventure.` : L.back ? `${name} has something to unpack first.` : '';
}
function setOff(pet, t, trip) {
  const L = pet.life;
  L.trip = { from: t, until: t + trip.h * HOUR, ...trip }; L.asleep = false; L.game = null; L.poops = 0; L.poopAt = 0; L.lowAt = 0;
}
function comeHome(L, pet, t, rnd) {
  const T = L.trip;
  if (!T || t < T.until) return;
  const C = CFG.trip, n = pet.name || 'Your pet', left = (all, have) => Object.keys(all).filter(k => !(have || []).includes(k));
  const toys = left(Object.fromEntries(Object.entries(TOYS).filter(([, x]) => x.find)), pet.toys), hats = left(HATS, pet.hats), r = rnd();
  const find = hats.length && r < C.hat[T.h] ? { kind: 'hat', key: oneOf(rnd, hats) }
    : toys.length && r >= C.hat[T.h] && r < C.hat[T.h] + C.toy[T.h] ? { kind: 'toy', key: oneOf(rnd, toys) }
      : { kind: 'sticker', key: drawSticker(rnd, C.rare[T.h], T.place) };
  const say = x => x.replace(/\{(\w)\}/g, (_, k) => ({ n, f: T.pal && T.pal.pet, p: T.planet }[k]));
  const story = [T.planet ? oneOf(rnd, STORY.planet) : oneOf(rnd, STORY[T.place][0]), T.pal ? oneOf(rnd, STORY.pal) : oneOf(rnd, STORY[T.place][1]), oneOf(rnd, STORY.end[L.pers])].map(say);
  L.trip = null; L.back = { place: T.place, at: T.until, find, story };
  L.fun = clamp(L.fun + C.fun);
  if (!T.guest) didIt(L, 'trip', t);
}
const CARE23 = {
  trip(pet, arg, { t, rnd, pal, planets }) { // arg = { to, h }; pal = { k, pet, owner } when a friend's pet comes along (checked by the caller)
    const a = arg && typeof arg === 'object' ? arg : {}, why = canGo(pet, t), h = Number(a.h);
    if (!own(PLACES, a.to)) return { error: 'Pick a place to go.' };
    if (!CFG.trip.hours.includes(h)) return { error: 'Pick 1, 4 or 8 hours.' };
    if (why) return { error: why };
    const planet = a.to === 'space' && planets.length ? oneOf(rnd, planets) : '';
    setOff(pet, t, { place: a.to, h, planet, pal });
    return { ok: true, perked: false, trip: true, msg: `${pet.name || 'Your pet'} is off${planet ? ` to ${planet}` : ''}${pal ? ` with ${pal.pet}` : ''}! Back in ${h} hour${h > 1 ? 's' : ''}.` };
  },
  unpack(pet) {
    const L = pet.life, b = L.back;
    if (!b) return { error: 'Nothing to unpack. Maybe after the next adventure!' };
    L.back = null;
    const { kind, key } = b.find, x = kind === 'hat' ? HATS[key] : kind === 'toy' ? TOYS[key] : STICKERS[key];
    let fresh = true;
    if (kind === 'sticker') fresh = addSticker(pet, key);
    else { const f = kind === 'hat' ? 'hats' : 'toys'; pet[f] = [...(pet[f] || []), key]; }
    const full = kind === 'sticker' && fresh && pet.book.length === Object.keys(STICKERS).length;
    return { ok: true, anim: 'happy', story: b.story, find: { kind, key, icon: x.icon, name: x.name, rare: kind === 'sticker' ? RARE[x.rare] : 'Very rare', fresh },
      msg: kind === 'hat' ? `A hat nobody can buy: the ${x.name}! It’s with your accessories.` : kind === 'toy' ? `A new toy: ${x.name}!` : fresh ? `New sticker: ${x.name}!${full ? ' The book is full!' : ''}` : `Another ${x.name}. It becomes a crumb.` };
  },
  grow(pet, arg, { t }) { // an adult from before may take a new form, once
    const L = pet.life, name = pet.name || 'Your pet';
    if (!L.canGrow || L.look || stageOf(L, t).key !== 'adult') return { error: `${name} can’t grow into a new form.` };
    if (statSum(L) < CFG.growStats) return { error: `Feed ${name} a bit first, so it knows what it wants to be.` };
    L.look = formOf(L); L.canGrow = false; L.keepForm = false; L.form = better(L.form, formFor(L.bond));
    return { ok: true, anim: 'happy', msg: `${name} grew into a ${LOOKS[L.look].name}!` };
  },
};

// ---------- pet friends. who = { k: owner's key, g: the pet's generation } ----------
const palTier = n => (n >= CFG.pal.best ? 'best' : n >= CFG.pal.friend ? 'friend' : 'met');
const palsFind = (L, k, g) => (L.pals || []).find(p => p.k === k && p.g === g);
function palAdd(L, k, g, t, trip) {
  let p = palsFind(L, k, g);
  if (!p) {
    if (L.pals.length >= CFG.pal.kept) L.pals.splice(L.pals.reduce((lo, x, i, a) => (x.n < a[lo].n ? i : lo), 0), 1);
    L.pals.push(p = { k, g, n: 0, day: '', trip: '' });
  }
  if (p.day !== dayKey(t)) { p.day = dayKey(t); p.n++; }
  if (trip && p.trip !== dayKey(t)) { p.trip = dayKey(t); p.n++; }
}
const grown = (pet, t) => on(23) && !pet.life.dead && stageOf(pet.life, t).key !== 'egg';
function meet(a, ka, b, kb, t = Date.now(), trip = false) { // two pets spent time together: counts once a day, on both sides
  if (!grown(a, t) || !grown(b, t)) return;
  palAdd(a.life, kb, b.life.gen, t, trip); palAdd(b.life, ka, a.life.gen, t, trip);
}
function palOf(a, ka, b, kb) { // '' | 'met' | 'friend' | 'best': the lower of both sides
  const x = palsFind(a.life, kb, b.life.gen), y = palsFind(b.life, ka, a.life.gen);
  return x && y ? palTier(Math.min(x.n, y.n)) : '';
}
// On a day they meet, a pet may bring its friend something from the book. The pets choose, never the players.
function giftFrom(a, ka, aName, b, kb, { t = Date.now(), rnd = Math.random } = {}) {
  const tier = on(23) ? palOf(a, ka, b, kb) : '';
  if (!own(CFG.gift, tier) || b.giftDay === dayKey(t) || a.life.trip || b.life.trip || rnd() >= CFG.gift[tier]) return null;
  b.giftDay = dayKey(t);
  const key = drawSticker(rnd, CFG.trip.rare[1]), fresh = addSticker(b, key);
  noteVisit(b.life, { who: aName, did: 'gift', sticker: STICKERS[key].name, at: t });
  return { key, icon: STICKERS[key].icon, name: STICKERS[key].name, fresh };
}

function view23(v, pet) {
  const L = pet.life, egg = v.stage === 'egg', adult = v.stage === 'adult', T = L.trip;
  const waiting = !!L.back || L.grew; // the server adds the mark for a friend who asks
  return {
    ...v, v: 23, stageName: adult && L.look ? LOOKS[L.look].name : v.stageName, look: adult ? L.look : '', trick: adult && L.look ? LOOKS[L.look].trick : '', grew: !!L.grew,
    alerts: !egg && !L.dead && (v.alerts.length || waiting) ? ['note'] : [],
    show: v.show && !T,
    trip: T ? { place: T.place, name: T.planet || PLACES[T.place].name, until: T.until, pal: T.pal ? T.pal.pet : '', by: T.guest && T.pal ? T.pal.owner : '' } : null, // by: ChrisChat stage 36, the friend who took this pet along
    back: L.back ? PLACES[L.back.place].name : '', stats: L.stats, statsLeft: Math.max(0, CFG.stat.perDay - (L.statDay.day === dayKey(L.last) ? L.statDay.n : 0)),
    fl: bondNext(L.bond), canGrow: adult && !!L.canGrow && !L.look, likely: !L.look && statSum(L) >= CFG.growStats ? LOOKS[formOf(L)].name : '',
    toys: pet.toys || [], stickers: [bookOf(pet).length, Object.keys(STICKERS).length], crumbs: pet.crumbs || 0,
  };
}
// The owner answers once; after that both pets may take each other along.
const mayJoin = (pet, k) => (pet.along || []).includes(k);
function askAlong(pet, k) { // k wants to take this pet along
  if (!on(23) || mayJoin(pet, k) || (pet.asks || []).includes(k)) return false;
  pet.asks = [...(pet.asks || []), k].slice(-CFG.asksKept); return true;
}
function setAlong(pet, k, yes) {
  pet.asks = (pet.asks || []).filter(x => x !== k);
  pet.along = (pet.along || []).filter(x => x !== k); if (yes) pet.along.push(k);
}

// =====================================================================
//  Stage 23 (CFG.stage 24): together. Pet games pay from one pot, races, the room pet in the Lobby, eggs from two best friends' pets.
// =====================================================================
function payGame(L, t, award) { // every pet game pays from the same pot, so the economy doesn't move
  if (L.plays.day !== dayKey(t)) L.plays = { day: dayKey(t), n: 0 };
  if ((L.plays.n + 1) * CFG.games.win > CFG.games.perDay) return 0;
  L.plays.n++; award(CFG.games.win); return CFG.games.win;
}
const gamesLeft = (L, t) => Math.max(0, CFG.games.perDay - (L.plays.day === dayKey(t) ? L.plays.n * CFG.games.win : 0));
function gameOver(pet, won, t, award) {
  const L = pet.life, name = pet.name || 'Your pet';
  L.game = null; didIt(L, 'play', t);
  L.energy = clamp(L.energy - 8, CFG.floor); L.fun = clamp(L.fun + (won ? 25 : 12));
  const bonus = won ? payGame(L, t, award) : 0;
  return { done: true, won, bonus, msg: `${won ? `You won! ${name} is thrilled.` : `${name} had fun anyway.`}${bonus ? ` +${bonus} Bubbles 🫧` : won ? ' No more Bubbles from games today.' : ''}` };
}
const CARE24 = {
  // arg: { start: 'bubbles' | 'pattern' }, then { caught: [ids] } or { pattern: [colors] }, or { quit: true }. The server keeps the answers.
  game(pet, arg, { t, rnd, award }) {
    const L = pet.life, name = pet.name || 'Your pet', a = arg && typeof arg === 'object' ? arg : {}, G = L.game;
    if (a.quit) { L.game = null; return { ok: true, perked: false, msg: '' }; }
    if (a.start === 'bubbles' || a.start === 'pattern') {
      if (L.sick) return { error: `${name} needs some rest first.` };
      if (a.start === 'bubbles') {
        const B = CFG.bubbles, gap = B.sec * 1000 / B.n, list = Array.from({ length: B.n }, (_, i) => ({ id: i, x: Math.round(between(rnd, 6, 94)), d: Math.round(i * gap + between(rnd, 0, gap * .6)) }));
        L.game = { g: 'bubbles', at: t, n: B.n };
        return { ok: true, perked: false, game: 'bubbles', bubbles: list, sec: B.sec, win: B.win, left: gamesLeft(L, t) };
      }
      const seq = Array.from({ length: CFG.pattern.start }, () => Math.floor(rnd() * CFG.pattern.colors));
      L.game = { g: 'pattern', at: t, seq };
      return { ok: true, perked: false, game: 'pattern', seq, win: CFG.pattern.win, left: gamesLeft(L, t) };
    }
    if (Array.isArray(a.caught)) {
      if (!G || G.g !== 'bubbles') return { error: 'Start a game first.' };
      if (t - G.at < (CFG.bubbles.sec - CFG.bubbles.early) * 1000) return { error: 'The bubbles are still falling!' };
      const caught = new Set(a.caught.filter(i => Number.isInteger(i) && i >= 0 && i < G.n)).size;
      return { ok: true, game: 'bubbles', caught, ...gameOver(pet, caught >= CFG.bubbles.win, t, award) };
    }
    if (Array.isArray(a.pattern)) {
      if (!G || G.g !== 'pattern') return { error: 'Start a game first.' };
      const right = a.pattern.length === G.seq.length && G.seq.every((c, i) => a.pattern[i] === c);
      if (right && G.seq.length < CFG.pattern.max) { G.seq.push(Math.floor(rnd() * CFG.pattern.colors)); return { ok: true, perked: false, game: 'pattern', right: true, seq: G.seq }; }
      const best = right ? G.seq.length : G.seq.length - 1;
      return { ok: true, game: 'pattern', right, best, ...gameOver(pet, best >= CFG.pattern.win, t, award) };
    }
    return { error: 'Pick a game.' };
  },
};
function view24(v, pet) {
  const L = pet.life;
  return { ...v, v: 24, gamesLeft: gamesLeft(L, L.last), eggWhy: canEgg(pet, L.last), pets: 1 + (L.memorial || []).length };
}

// ---------- races: the server decides, before anyone sees them run ----------
function racePower(L) { // 0..1 from the stats, so a trained pet runs faster
  const R = CFG.race; let s = 0, m = 0;
  for (const k of STATS) { s += R.w[k] * Math.min(R.cap, (L.stats && L.stats[k]) || 0); m += R.w[k] * R.cap; }
  return s / m;
}
function canRace(pet, t = Date.now()) { // '' = yes, else why not
  const L = pet.life, name = pet.name || 'Your pet';
  if (!on(24)) return 'There are no races yet.';
  if (L.dead) return 'That pet isn’t here.';
  if (stageOf(L, t).key === 'egg') return 'Eggs can’t race yet!';
  if (L.trip) return `${name} is on an adventure.`;
  if (L.sick) return `${name} needs some rest first.`;
  return '';
}
// entries: [{ k, pet, cheers }]. Returns the finish order with times in ms, fastest first.
function race(entries, rnd = Math.random) {
  const R = CFG.race;
  return entries.map(e => {
    const f = (1 - R.luck) * racePower(e.pet.life) + R.luck * rnd() + Math.min(R.cheersMax, e.cheers || 0) * R.cheer;
    return { k: e.k, f, ms: Math.round(R.runSec * 1000 * (1 - R.spread * Math.min(1, f))) };
  }).sort((a, b) => a.ms - b.ms || b.f - a.f);
}
function raceDone(pet, place, t = Date.now(), award = () => {}) { // some Fun for everyone; the winner's prize comes from the games pot
  tick(pet, t);
  const L = pet.life;
  L.fun = clamp(L.fun + (place === 0 ? 20 : 10)); L.energy = clamp(L.energy - 5, CFG.floor); didIt(L, 'play', t); up(pet, t);
  return place === 0 ? payGame(L, t, award) : 0;
}

// ---------- the room pet: one shared pet in the Lobby that remembers who helped ----------
const weekKey = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d.getTime()); };
function roomNew(t = Date.now()) {
  return { born: t, last: t, food: 80, fun: 80, sick: false, sickAt: 0, sickDay: '', cure: [], day: dayKey(t), week: weekKey(t),
    active: [], fed: [], played: [], help: {}, count: { meals: 0, plays: 0 }, page: [], book: [] };
}
function roomLog(R, t, text) { R.page.push({ at: t, text }); if (R.page.length > 12) R.page.shift(); }
function roomTop(R, n = 3) { return Object.values(R.help).sort((a, b) => b.n - a.n || a.at - b.at).slice(0, n).map(h => ({ name: h.name, n: h.n })); }
function roomTick(R, t = Date.now(), rnd = Math.random) {
  const h = Math.max(0, (t - (R.last || t)) / HOUR), name = CFG.room.name; R.last = t;
  R.food = clamp(R.food - CFG.room.need.food * h, CFG.floor); R.fun = clamp(R.fun - CFG.room.need.fun * h, CFG.floor);
  if (R.sick && t - R.sickAt > CFG.room.sickMaxH * HOUR) { R.sick = false; R.cure = []; roomLog(R, t, `${name} got better by itself after a long nap.`); }
  if (R.week !== weekKey(t)) { // a new scrapbook page every week
    if (R.page.length || Object.keys(R.help).length) R.book.unshift({ week: R.week, top: roomTop(R), meals: R.count.meals, plays: R.count.plays, page: R.page });
    R.book = R.book.slice(0, CFG.room.pagesKept);
    Object.assign(R, { week: weekKey(t), help: {}, count: { meals: 0, plays: 0 }, page: [] });
  }
  if (R.day !== dayKey(t)) {
    const was = R.day; R.day = dayKey(t); R.active = []; R.fed = []; R.played = [];
    if (!R.sick && R.sickDay !== was && rnd() < CFG.room.sickChance) { // never two days in a row
      Object.assign(R, { sick: true, sickAt: t, sickDay: R.day, cure: [] }); roomLog(R, t, `${name} caught a cold.`);
    }
  }
  return R;
}
function roomSeen(R, k) { if (!R.active.includes(k) && R.active.length < CFG.room.activeKept) R.active.push(k); } // someone was in the Lobby today
const roomNeed = R => R.active.length >= CFG.room.cure ? CFG.room.cure : 1; // three helpers, or one when fewer than three came today
function roomHelp(R, who, kind, t) { const h = R.help[who.key] = R.help[who.key] || { name: who.name, n: 0, at: t }; h.name = who.name; h.n++; h[kind] = (h[kind] || 0) + 1; }
// who = { key, name }; what = 'feed' | 'play' | 'cure'
function roomAct(R, who, what, t = Date.now(), rnd = Math.random) {
  roomTick(R, t, rnd); roomSeen(R, who.key);
  const name = CFG.room.name;
  if (what === 'feed' || what === 'play') {
    const list = what === 'feed' ? R.fed : R.played;
    if (list.includes(who.key)) return { error: what === 'feed' ? `You already fed ${name} today. Tomorrow again!` : `You already played with ${name} today. Tomorrow again!` };
    list.push(who.key); roomHelp(R, who, what, t);
    if (what === 'feed') { R.food = clamp(R.food + CFG.room.meal); R.count.meals++; } else { R.fun = clamp(R.fun + CFG.room.play); R.count.plays++; }
    return { ok: true, msg: what === 'feed' ? `${name} munches happily. It will remember that.` : `${name} bounces around you. It will remember that.` };
  }
  if (what === 'cure') {
    if (!R.sick) return { error: `${name} feels fine!` };
    if (R.cure.some(c => c.k === who.key)) return { error: `You already helped. ${roomNeed(R) - R.cure.length} more to go.` };
    R.cure.push({ k: who.key, name: who.name }); roomHelp(R, who, 'cure', t);
    if (R.cure.length < roomNeed(R)) return { ok: true, msg: `Thank you! ${roomNeed(R) - R.cure.length} more helper${roomNeed(R) - R.cure.length > 1 ? 's' : ''} and ${name} is well again.` };
    const names = R.cure.map(c => c.name);
    roomLog(R, t, `${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]} made ${name} feel better.`);
    R.sick = false; R.sickAt = 0; R.cure = [];
    return { ok: true, cured: true, msg: `${name} is well again, thanks to ${names.join(', ')}!` };
  }
  return { error: 'Unknown action.' };
}
const ROOM_LINES = {
  sick: ['I feel wobbly. Could {few} help me?', 'Achoo! Sorry. Achoo!', 'A little help would cure me right up.'],
  hungry: ['Is anyone else hungry? Just me?', 'I could eat a whole cloud right now.'],
  bored: ['Somebody play with me. Anybody?', 'I have been very patient. For minutes!'],
  fav: ['{who} is my favorite this week. Don’t tell the others.', 'Hi {who}! You’re the best at feeding me.', '{who}! My hero is here!'],
  shy: ['{who}, I see you. I’m not hungry. Much.', 'Oh, hi {who}. Just a little Lobby pet here. Waiting.', '{who} walked right past me. Rude. Cute, but rude.'],
  calm: ['This Lobby is the best Lobby.', 'I like it when the chat is busy.', 'I keep a scrapbook of all of you.', 'Everyone who feeds me gets a page in my book.'],
};
function roomLine(R, here, rnd = Math.random) { // here = [{ key, name }] in the Lobby now
  const fill = (s, who) => s.replace('{who}', who).replace('{few}', roomNeed(R) > 1 ? `${roomNeed(R)} kind people` : 'someone');
  if (R.sick) return fill(oneOf(rnd, ROOM_LINES.sick), '');
  if (R.food < 30) return oneOf(rnd, ROOM_LINES.hungry);
  if (R.fun < 30) return oneOf(rnd, ROOM_LINES.bored);
  const top = Object.entries(R.help).sort((a, b) => b[1].n - a[1].n)[0], fav = top && here.find(x => x.key === top[0]);
  const quiet = here.filter(x => !R.help[x.key] && R.active.includes(x.key)); // here today, never helped this week: a little tease, never mean
  const r = rnd();
  if (fav && r < .35) return fill(oneOf(rnd, ROOM_LINES.fav), fav.name);
  if (quiet.length && r < .55) return fill(oneOf(rnd, ROOM_LINES.shy), oneOf(rnd, quiet).name);
  return oneOf(rnd, ROOM_LINES.calm);
}
function roomView(R, k) {
  const C = CFG.room, mood = R.sick ? 'sick' : R.food < 30 ? 'hungry' : R.fun < 30 ? 'bored' : 'happy';
  return { name: C.name, species: C.species, color: C.color, mood, food: Math.round(R.food), fun: Math.round(R.fun), sick: R.sick, need: roomNeed(R), cure: R.cure.map(c => c.name),
    fed: R.fed.includes(k), played: R.played.includes(k), cured: R.cure.some(c => c.k === k), top: roomTop(R, 5), meals: R.count.meals, plays: R.count.plays, page: R.page, book: R.book };
}

// ---------- eggs from two best friends' pets: each owner gets one, and the first pet stays ----------
function canEgg(pet, t = Date.now()) { // '' = yes, else why not
  const L = pet.life, name = pet.name || 'Your pet';
  if (!on(24)) return 'There are no eggs yet.';
  if (L.dead || stageOf(L, t).key !== 'adult') return `${name} needs to be grown up first.`;
  if (L.trip) return `${name} is on an adventure.`;
  const wait = (L.eggAt || 0) + CFG.egg.everyDays * DAY - t;
  if (wait > 0) return `${name} had an egg not long ago. Try again in ${Math.ceil(wait / DAY)} day${Math.ceil(wait / DAY) > 1 ? 's' : ''}.`;
  if (1 + (L.memorial || []).length >= CFG.egg.maxPets) return `There is no room for another pet (${CFG.egg.maxPets} at most).`;
  return '';
}
const mixName = (a, b) => { const x = String(a || 'Pip'), y = String(b || 'Pip'), n = (x.slice(0, Math.ceil(x.length / 2)) + y.slice(Math.floor(y.length / 2)).toLowerCase()).slice(0, 16); return n.charAt(0).toUpperCase() + n.slice(1); };
// The owner of `pet` gets a baby of `pet` and `other`. It waits with the other pets until they switch to it, and hatches then.
function makeEgg(pet, other, t = Date.now(), rnd = Math.random) {
  const L = pet.life, M = other.life, first = rnd() < .5;
  const life = newLife(t, Math.max(L.gen, M.gen) + 1, rnd); ready(life, t, rnd);
  life.pers = rnd() < .5 ? L.pers : M.pers; life.eggAt = t; // a baby can't have an egg of its own for a while
  let at = t; while ((L.memorial || []).some(e => e.at === at)) at++;
  const baby = { at, name: mixName(pet.name, other.name), gen: life.gen, ageDays: 0, form: '', species: (first ? pet : other).species, color: (first ? other : pet).color, hat: '', from: [pet.name, other.name], life };
  L.memorial = [...(L.memorial || []), baby]; L.eggAt = t;
  return { name: baby.name, species: baby.species, color: baby.color, from: baby.from, at };
}
const eggAsked = (pet, k) => (pet.eggAsks || []).includes(k);
function eggAsk(pet, k) { if (!on(24) || eggAsked(pet, k)) return false; pet.eggAsks = [...(pet.eggAsks || []), k].slice(-CFG.asksKept); return true; }
function eggDrop(pet, k) { pet.eggAsks = (pet.eggAsks || []).filter(x => x !== k); }

module.exports = { ensure, tick, act, view, publicView, newLife, STAGES, FORMS, isNight, HOUR, CFG, on, CATALOG, LINES, up, friendAct, favoriteOf, canTalk, sayLine, greetLine, notice, chatView, LOOKS, STICKERS, HATS, chatted, canGo, setOff, meet, palOf, palTier, giftFrom, mayJoin, askAlong, setAlong, bondLevel,
  gamesLeft, canRace, race, raceDone, racePower, roomNew, roomTick, roomSeen, roomAct, roomLine, roomView, roomNeed, canEgg, makeEgg, eggAsk, eggAsked, eggDrop, mixName };
