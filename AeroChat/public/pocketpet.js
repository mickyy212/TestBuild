// From ChrisChat, loaded by pcextras.js: "Bubble Pocket", a classic virtual-pet LCD for your real pet, in the pet corner of the chat.
// It took the place of My Pet: the My Pet buttons lead here (AeroPocket.show), and More opens the old window for what this screen doesn't have
// (adventures, sticker book, picking foods and toys, growing, the other games, switching pets). Runs on phones too, in the Rooms & Pet tab.
// An original design (no other product's name or characters). Click the icons and the choices on the screen.
// Real: your pet, its Food/Fun/Energy, sleep and sickness come from the server; Feed, Play (wins give a toy),
// Medicine, Clean and Wake are real care actions; Visit pats or treats the pets of people in your room (real too).
// Window-only extras, kept in this window and never sent: poops that pile up, lights at bedtime, attention calls
// with a beep, care mistakes, scolding and discipline. Nothing here can hurt the real pet.
(() => {
  if (window.__ccPocket) return;
  window.__ccPocket = true;
  const KEY = 'ccPocket', MIN = 60000, H = 60 * MIN;
  const st = Object.assign({ open: true, x: null, y: null, sound: true, lights: true, poops: 0, poopAt: Date.now(), poopFrom: 0,
    sickAt: 0, call: null, mistakes: 0, disc: 0, naughty: false, born: Date.now() }, (() => { try { return JSON.parse(localStorage[KEY] || '{}'); } catch { return {}; } })());
  const shown = () => !window.AeroExtrasPC || AeroExtrasPC.on('pocket'); // the switch in Preferences
  const save = () => { try { localStorage[KEY] = JSON.stringify(st); } catch { /* private mode */ } };

  // ---------- the real pet: session and live updates from the page's own connection ----------
  let session = null, eco = null, petCat = null, myName = '', room = '', people = [], roomPet = null;
  const take = (ev, fn) => e => { try { fn(JSON.parse(e.data)); } catch { /* ignore */ } };
  const OrigES = window.EventSource;
  let heard = false; // is it listening to the page's connection yet?
  const listen = es => {
    heard = true;
    es.addEventListener('hello', take('hello', d => { if (d.me && d.me.eco) eco = d.me.eco; petCat = d.petCat || petCat; draw(); }));
    es.addEventListener('eco', take('eco', d => { eco = d; draw(); }));
    es.addEventListener('hello', take('hello', d => { if (d.me) myName = d.me.name || myName; }));
    es.addEventListener('room', take('room', d => { room = d.room; people = []; }));
    es.addEventListener('roompet', take('roompet', d => { roomPet = { ...(roomPet || {}), ...d }; if (d.name && (!st.pebble || st.pebble.name !== d.name)) { st.pebble = { name: d.name, species: d.species, color: d.color }; save(); } }));
    es.addEventListener('people', take('people', d => { if (!room || d.room === room) people = d.list || []; }));
  };
  const ES = function (url, opts) {
    const es = new OrigES(url, opts), m = /[?&]s=([^&]+)/.exec(String(url));
    if (m) session = decodeURIComponent(m[1]);
    listen(es);
    return es;
  };
  ES.prototype = OrigES.prototype; ES.CONNECTING = 0; ES.OPEN = 1; ES.CLOSED = 2;
  window.EventSource = ES;
  const origFetch = window.fetch.bind(window);
  window.fetch = (u, o) => { // also learn the session from the page's own requests, in case the connection was made first
    try { if (!session && String(u) === '/api' && o && o.body) { const b = JSON.parse(o.body); if (b.s) session = b.s; } } catch { /* not JSON */ }
    return origFetch(u, o);
  };
  async function care(action, arg) {
    if (!session) return { error: 'Sign in first.' };
    try {
      const r = await origFetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: session, type: 'care', action, arg }) });
      const b = await r.json().catch(() => ({}));
      if (b.eco) eco = b.eco;
      return r.ok ? b : { error: b.error || 'It didn’t work.' };
    } catch { return { error: 'Can’t reach the chat.' }; }
  }
  const C = () => (eco && eco.care) || null;
  const usable = () => { const c = C(); return c && !c.dead && c.stage !== 'egg' && !c.back && !(c.trip || c.away); };
  const inBed = () => !!(st.bed && st.bed > Date.now());
  const asleep = () => { const c = C(); return !!(c && (c.asleep || c.napUntil)) || inBed(); };
  // energy on this screen: the real Energy, plus rest from the bed here (it wears off slowly afterwards)
  const myEnergy = () => { const c = C(); return Math.min(100, Math.round(((c && c.energy) || 0) + (st.boost || 0))); };

  // ---------- the window-only classic rules ----------
  function tick() {
    const now = Date.now(), c = C();
    friendsTick();
    { // the bed: about +4 energy a minute while resting; afterwards the extra wears off, 1 every 6 minutes
      const dt = Math.min(60, (now - (st.boostAt || now)) / MIN), real = (c && c.energy) || 0; st.boostAt = now;
      if (inBed()) st.boost = Math.min(Math.max(0, 100 - real), (st.boost || 0) + 4 * dt);
      else st.boost = Math.max(0, (st.boost || 0) - dt / 6);
      if (st.bed && !inBed()) { st.bed = 0; st.lights = true; save(); beep(2); note(`${me().name} woke up rested! Energy ${myEnergy()}.`); }
    }
    if (!usable() || (st.away && st.away.until > now)) return;
    // a poop about every 3 hours awake (catches up after a break, at most 4 on screen)
    if (!asleep()) { while (now - st.poopAt > 3 * H && st.poops < 4) { st.poops++; st.poopAt += 3 * H; if (!st.poopFrom) st.poopFrom = st.poopAt; } if (st.poops >= 4) st.poopAt = now; }
    // poop left 2 hours or more makes it sick here
    if (st.poops && st.poopFrom && now - st.poopFrom > 2 * H && !st.sickAt) st.sickAt = now;
    // now and then it calls for nothing: that's when to scold it
    if (!st.naughty && !asleep() && Math.random() < 1 / (240 * (1 + st.disc / 25))) st.naughty = true;
    const need = c.food < 25 ? 'hungry' : c.fun < 25 ? 'bored' : myEnergy() < 20 && !asleep() ? 'tired' : st.poops ? 'poop' : (st.sickAt || c.sick) ? 'sick' : asleep() && st.lights ? 'lights' : st.naughty ? 'naughty' : null;
    if (need && (!st.call || st.call.why !== need)) { st.call = { why: need, at: now, missed: false }; beep(3); }
    if (!need) st.call = null;
    // a call not answered within 15 minutes is a care mistake (scolding calls don't count)
    if (st.call && !st.call.missed && now - st.call.at > 15 * MIN && st.call.why !== 'naughty') { st.call.missed = true; st.mistakes++; }
    save();
  }
  let actx = null;
  function beep(n = 1) {
    if (!st.sound || document.hidden || (window.AeroExtrasPC && AeroExtrasPC.muted)) return; // quiet when the chat is muted or not on screen
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < n; i++) {
        const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.16;
        o.type = 'square'; o.frequency.value = 2400; g.gain.value = 0.04;
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.08);
      }
    } catch { /* no sound */ }
  }

  // ---------- the screen ----------
  const css = document.createElement('style');
  css.textContent = `
  #ccPocket{position:relative;width:100%;box-sizing:border-box;margin:0 0 4px;user-select:none;font:11px/1.2 Tahoma,Verdana,sans-serif}
  #ccPocket .cc-lcd{position:relative;background:#a7b98f;border-radius:8px;padding:3px 4px;box-shadow:inset 0 2px 6px #0006;border:3px solid #3d6f99}
  #ccPocket .cc-icons{display:flex;justify-content:space-around;height:20px}
  #ccPocket .cc-icons button{all:unset;cursor:pointer;width:20px;height:20px;text-align:center;font-size:13px;line-height:20px;border-radius:4px;
    filter:grayscale(1) brightness(.35) contrast(1.4);opacity:.75}
  #ccPocket .cc-icons button:hover{opacity:1;background:#0000000f}
  #ccPocket .cc-icons button.on{opacity:1;outline:2px solid #1f2a17;outline-offset:-2px}
  #ccPocket .cc-icons .bell{cursor:default;opacity:.25}
  #ccPocket .cc-icons .bell.lit{opacity:1;animation:ccBlink 1s steps(2) infinite}
  @keyframes ccBlink{50%{opacity:.2}}
  #ccPocket canvas{display:block;width:100% !important;height:auto !important;aspect-ratio:64/36;image-rendering:pixelated;cursor:pointer}
  #ccPocket .cc-scr{position:relative;container-type:inline-size}
  #ccPocket .cc-say{position:absolute;inset:0;overflow:hidden;pointer-events:none;color:#1f2a17;font-family:Tahoma,Verdana,sans-serif;font-weight:bold;text-align:center}
  #ccPocket .cc-say.light{color:#dfe9cf}
  #ccPocket .cc-say span{position:absolute;left:0;right:0;line-height:1;white-space:nowrap}
  #ccPocket .cc-say .msg{inset:0;display:flex;align-items:center;justify-content:center;padding:4px 8px;white-space:normal;line-height:1.2;font-size:clamp(15px,10cqw,22px)}
  #ccPocket .cc-menu{position:absolute;inset:0;background:#a7b98f;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;
    font:bold 13px/1.2 Tahoma,Verdana,sans-serif;color:#1f2a17;text-align:center;overflow:auto}
  #ccPocket .cc-menu:empty{display:none}
  #ccPocket .cc-menu{justify-content:safe center}
  #ccPocket .cc-menu .sub{font:bold 11px/1.2 Tahoma,Verdana,sans-serif;padding:0 4px}
  #ccPocket .cc-menu .note{font:bold 12px/1.3 Tahoma,Verdana,sans-serif;padding:2px 6px}
  #ccPocket .cc-menu .lock{opacity:.75;padding:1px 6px;font-size:11px}
  #ccPocket .cc-menu.see{background:transparent;padding-bottom:1px}
  #ccPocket .cc-menu.see .row{flex-wrap:nowrap;gap:4px;font-size:12px;background:#a7b98ff2;border-radius:3px}
  #ccPocket .cc-menu button{all:unset;white-space:nowrap;cursor:pointer;padding:1px 8px;border-radius:3px;border:2px solid transparent}
  #ccPocket .cc-menu button:hover{border-color:#1f2a17}
  #ccPocket .cc-menu .row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
  #ccPocket .cc-menu .hearts{letter-spacing:2px}
  #ccPocket .cc-menu .back{position:absolute;top:0;right:0;padding:0 4px;font-size:14px}
  #ccPocket .cc-snd{all:unset;position:absolute;top:-1px;right:-1px;cursor:pointer;font-size:10px;padding:0 3px;color:#1f2a17;opacity:.7}
  #ccPocket .cc-more{all:unset;display:block;width:100%;box-sizing:border-box;cursor:pointer;margin-top:2px;padding:2px 0;text-align:center;font:bold 11px/1.2 Tahoma,Verdana,sans-serif;color:#1f2a17;border-top:1px solid #56663f}
  #ccPocket .cc-more:hover{background:#0000000f}
  #ccPocket button:focus-visible{outline:2px solid #1f2a17;outline-offset:-2px}
  #ccPocket.look .cc-lcd{animation:ccLook .5s 3}
  @keyframes ccLook{50%{box-shadow:inset 0 2px 6px #0006,0 0 0 4px #ffd75e}}
  html.phone.phone #ccPocket{max-width:300px;margin:0 auto 4px}
  html.phone.phone #ccPocket .cc-icons{height:36px}
  html.phone.phone #ccPocket .cc-icons button{width:44px;height:36px;line-height:36px;font-size:20px}
  html.phone.phone #ccPocket .cc-menu{font-size:16px;gap:4px}
  html.phone.phone #ccPocket .cc-menu button{padding:5px 10px}
  html.phone.phone #ccPocket .cc-menu .back{font-size:18px}
  html.phone.phone #ccPocket .cc-menu .sub{font-size:13px}
  html.phone.phone #ccPocket .cc-menu .note{font-size:14px}
  html.phone.phone #ccPocket .cc-more{height:32px;padding:0;font-size:14px;line-height:31px}
  html.phone.phone #ccPocket .cc-snd{font-size:14px;padding:4px 7px;z-index:1}
  @media (max-height:650px){
    html.phone.phone #ccPocket{max-width:200px}
    html.phone.phone #ccPocket .cc-icons{height:26px}
    html.phone.phone #ccPocket .cc-icons button{width:36px;height:26px;line-height:26px}
    html.phone.phone #ccPocket .cc-menu{font-size:14px;gap:2px}
    html.phone.phone #ccPocket .cc-menu button{padding:3px 8px}
    html.phone.phone #ccPocket .cc-more{height:26px;line-height:25px}
    html.phone.phone.cc-pocket #app .col #rooms{min-height:60px}
  }
  html.cc-pocket #habitat{display:none !important}`;
  document.head.appendChild(css);
  const box = document.createElement('div');
  box.id = 'ccPocket';
  box.className = 'emo-ok'; // the hand-drawn look leaves its icons alone
  box.innerHTML = `<div class="cc-lcd"><button class="cc-snd" title="Beeps on or off">♪</button><div class="cc-icons" data-row="0"></div><div class="cc-scr"><canvas width="64" height="36" title="Pat your pet"></canvas><div class="cc-say" aria-live="polite"></div><div class="cc-menu"></div></div><div class="cc-icons" data-row="1"></div><button class="cc-more" title="Adventures, sticker book, foods, toys, games and your other pets">More ▸</button></div>`;
  const ICONS = [['feed', '🍙', 'Feed'], ['light', '💡', 'Lights'], ['play', '🎮', 'Play'], ['med', '💊', 'Medicine'], ['bed', '🛏', 'Bed: rest to get energy back'],
    ['clean', '🧽', 'Clean'], ['stats', '📊', 'Stats'], ['scold', '📢', 'Scold'], ['visit', '🤝', 'Friends'], ['bell', '🔔', 'Needs you']];
  ICONS.forEach(([k, ic, lb], i) => {
    const b = document.createElement('button'); b.dataset.k = k; b.textContent = ic; b.title = lb; if (k === 'bell') b.className = 'bell';
    box.querySelector(`[data-row="${i < 5 ? 0 : 1}"]`).appendChild(b);
  });
  const cv = box.querySelector('canvas'), g = cv.getContext('2d'), menu = box.querySelector('.cc-menu');
  const DARK = '#1f2a17', MID = '#56663f', OFF = '#9aad82', LW = 64, LH = 36;

  let screen = 'pet', page = 0, game = null, flash = null, frame = 0;
  const say = (text, ms = 2600) => { flash = { text, until: Date.now() + ms }; screen = 'pet'; draw(); };
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); kids.forEach(k => e.append(k)); return e; };
  const opt = (label, fn, cls) => el('button', { textContent: label, className: cls || '', onclick: e => { e.stopPropagation(); beep(1); fn(); } });
  const back = () => opt('✕', () => { screen = 'pet'; game = null; draw(); }, 'back');

  async function pick(k) {
    const c = C();
    if (k === 'bell' || race) return;
    if (!usable()) return say(!c ? 'Sign in first' : c.stage === 'egg' ? 'Still an egg…' : 'Not home now');
    if (st.away && st.away.until > Date.now() && k !== 'stats' && k !== 'light') return note(`${me().name} is away with ${st.away.name}. Back in ${left(st.away.until)}.`);
    if (k === 'feed' && inBed()) { st.bed = 0; st.lights = true; save(); }
    if (k === 'feed' || k === 'stats' || k === 'visit') { screen = screen === k ? 'pet' : k; page = 0; return draw(); }
    if (k === 'bed') {
      if (inBed()) { st.bed = 0; st.lights = true; save(); return say('Up and about!'); }
      if (c.asleep || c.napUntil) return say('Already asleep');
      const r = await care('nap'); // a real nap, where the chat server has them
      if (!r.error) return say('Napping…');
      if (myEnergy() >= 95) return note(`${me().name} isn’t tired. Energy ${myEnergy()}.`);
      const mins = Math.max(5, Math.min(30, Math.ceil((100 - myEnergy()) / 4)));
      st.bed = Date.now() + mins * MIN; st.boostAt = Date.now(); st.lights = false; save(); // into bed, lights out
      return note(`${me().name} went to bed for ${mins} minutes. Lights out! Feeding or playing wakes it early.`);
    }
    if (k === 'light') { st.lights = !st.lights; save(); return say(st.lights ? 'Lights on' : 'Lights off'); }
    if (k === 'play') {
      if (inBed()) { st.bed = 0; st.lights = true; save(); return say('Awake!'); }
      if (asleep()) { const r = await care('wake'); return say(r.error ? 'Zzz…' : 'Awake!'); }
      if (c.sick || st.sickAt) return say('Too sick to play');
      game = { round: 0, wins: 0, show: null }; screen = 'game'; return draw();
    }
    if (k === 'med') {
      if (!c.sick && !st.sickAt) return say('Not sick!');
      let ok = true;
      if (c.sick) ok = !(await care('medicine')).error;
      if (ok) { st.sickAt = 0; save(); }
      return say(ok ? 'All better!' : 'It spat it out');
    }
    if (k === 'clean') {
      if (!st.poops && !c.poops) return say('Already clean');
      if (c.poops) await care('clean');
      st.poops = 0; st.poopFrom = 0; st.poopAt = Date.now(); save();
      return say('Squeaky clean!');
    }
    if (k === 'scold') {
      if (st.naughty) { st.naughty = false; st.disc = Math.min(100, st.disc + 25); save(); return say('Behaving now'); }
      st.mistakes++; save(); return say('It did nothing!'); // scolding for nothing is a mistake, as in the classics
    }
  }
  async function feed(kind) {
    const c = C(), foods = petCat ? Object.entries(petCat.foods).filter(([, f]) => f.kind === kind) : [];
    const known = k => c.known && c.known.foods[k], key = ((foods.find(([k]) => known(k) === 'fav') || foods.find(([k]) => known(k) !== 'hate') || [kind === 'meal' ? 'riceball' : 'cookie'])[0]);
    const r = await care(kind, key);
    say(r.error ? (/full/i.test(r.error) ? 'Too full!' : /enough|sweets/i.test(r.error) ? 'No more sweets' : 'Not hungry') : kind === 'meal' ? 'Munch munch' : 'Yum!');
  }
  function playRound(guess) {
    const look = Math.random() < 0.5 ? 'l' : 'r', win = look === guess;
    game.round++; if (win) game.wins++; game.show = { look, win, until: Date.now() + 1100 };
    draw();
    if (game.round < 5) return setTimeout(draw, 1150);
    const won = game.wins >= 3, wins = game.wins;
    setTimeout(async () => {
      game = null;
      if (won) { const c = C(); await care('toy', (c.known && c.known.toy) || (petCat ? Object.keys(petCat.toys)[0] : 'ball')); } // a win counts for real
      say(`${wins}/5 ${won ? 'You win!' : 'Nice try'}`);
    }, 1200);
  }
  // ---------- friends (window-only): visits, hang outs, adventures, vacations, eggs ----------
  // Friendship runs from -100 to 100, like the Sims: every visit is a random activity that moves it up or down,
  // mostly up (more so when things are going well). Levels unlock more: adventures at Good friend, vacations at
  // Best friend, and an egg at Soulmates. The baby replaces your pet on this screen; the parent joins the family.
  // All of it is kept in this window only. Nothing is sent, and nobody's real pet changes.
  const LEVELS = [[-100, 'Rival', '✗'], [-30, 'Acquaintance', '·'], [10, 'Friend', '♥'], [35, 'Good friend', '♥♥'], [60, 'Best friend', '♥♥♥'], [85, 'Soulmates', '♥♥♥♥']];
  const levelOf = sc => { let L = LEVELS[0]; for (const x of LEVELS) if (sc >= x[0]) L = x; return L; };
  const ADV_AT = 35, VAC_AT = 60, EGG_AT = 85, ADV_MS = 30 * MIN, VAC_MS = 3 * H, EGG_MS = 10 * MIN;
  const PEBBLE_HOME = 'Lobby', PEBBLE = 'room:' + PEBBLE_HOME;
  st.rel = st.rel || {};
  if (st.friends) { for (const [k, n] of Object.entries(st.friends)) st.rel[k] = { score: Math.min(40, n * 8), ...(st.rel[k] || {}) }; delete st.friends; save(); } // older saves
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rel = key => (st.rel[key] = st.rel[key] || { score: 0 });
  function friendList() { // Pebble, everyone met before, and the pets in this room now
    const list = new Map(), pb = roomPet && roomPet.name ? roomPet : st.pebble;
    list.set(PEBBLE, { key: PEBBLE, name: pb ? pb.name : 'Lobby pet', look: pb ? { species: pb.species, color: pb.color, level: 3 } : null, here: room === PEBBLE_HOME, roomPet: true });
    for (const [k, r] of Object.entries(st.rel)) if (k !== PEBBLE && r.name) list.set(k, { key: k, name: r.name, owner: r.owner, look: r.look, here: false });
    for (const p of people) if (p.pet && p.name && p.name.toLowerCase() !== myName.toLowerCase() && p.pet.mood !== 'egg') {
      const k = p.name.toLowerCase(), look = { species: p.pet.species, color: p.pet.color, level: p.pet.level, hat: p.pet.hat, form: p.pet.form };
      Object.assign(rel(k), { name: p.pet.name || p.name, owner: p.name, look });
      list.set(k, { key: k, name: st.rel[k].name, owner: p.name, look, here: true, person: p });
    }
    return [...list.values()];
  }
  const friend = key => friendList().find(f => f.key === key);
  function shift(key, base, bias = 0) { // a Sims-style roll: mostly good, better when the friendship is good, worse when your pet is unhappy
    const r = rel(key), c = C(), sad = c && (c.food < 25 || c.fun < 25) ? .1 : 0;
    const pGood = Math.max(.55, Math.min(.93, .75 + r.score / 400 + bias - sad));
    const d = Math.random() < pGood ? rnd(Math.ceil(base / 2), base) : -rnd(1, Math.ceil(base / 2));
    const before = levelOf(r.score)[1];
    r.score = Math.max(-100, Math.min(100, r.score + d)); r.times = (r.times || 0) + 1; r.last = Date.now(); save();
    const after = levelOf(r.score)[1];
    return { d, up: after !== before ? after : '' };
  }
  const delta = r => `${r.d > 0 ? '+' : ''}${r.d} friendship${r.up ? `. You’re ${/^[AEIOU]/.test(r.up) ? 'an' : 'a'} ${r.up.toLowerCase()} now!` : ''}`.replace('a soulmates', 'soulmates').replace('a rival', 'rivals');
  const VISITS = [['chatted for ages', 'got into an argument'], ['played tag', 'bumped heads'], ['shared a snack', 'fought over the last bite'], ['danced', 'stepped on each other’s toes'],
    ['blew bubbles', 'popped each other’s bubbles'], ['told jokes', 'didn’t get each other’s jokes'], ['swapped hats', 'didn’t like each other’s hats'], ['napped in the sun', 'kept each other awake snoring']];
  const HANGS = { games: ['🎮', 'Video games', 'won the boss fight as a team', 'argued about who lost'], hike: ['⛰', 'Hiking', 'saw the whole valley from the top', 'got lost and blamed each other'],
    draw: ['✎', 'Drawing', 'drew each other, and both loved it', 'spilled paint on each other'], movies: ['▶', 'Movies', 'laughed all the way through the film', 'talked all through the movie'] };
  const PLACES = ['the beach', 'the forest', 'the mountains', 'the city', 'space', 'a lake', 'a theme park', 'the snow'];
  let scene = null; // two pets doing something together for a few seconds: { key, look, prop, until }
  const busy = () => st.away && st.away.until > Date.now() ? 'You’re away right now.' : (scene && scene.until > Date.now()) || race ? 'Busy!' : '';
  function together(f, prop, ms, then) { scene = { key: f.key, look: f.look, prop, until: Date.now() + ms }; screen = 'pet'; draw(); setTimeout(() => { scene = null; then(); }, ms); }
  function doVisit(f) {
    if (busy()) return note(busy());
    const [good, bad] = VISITS[rnd(0, VISITS.length - 1)];
    together(f, '♥', 3000, () => { const r = shift(f.key, 8); note(`${me().name} and ${f.name} ${r.d > 0 ? good : bad}. ${delta(r)}`); });
  }
  function hangOut(f, k) {
    if (busy()) return note(busy());
    const [prop, , good, bad] = HANGS[k];
    together(f, prop, 4500, () => { const r = shift(f.key, 10, .05); note(`${HANGS[k][1]}: they ${r.d > 0 ? good : bad}. ${delta(r)}`); });
  }
  function goAway(f, kind) {
    if (busy()) return note(busy());
    const need = kind === 'vac' ? VAC_AT : ADV_AT;
    if (rel(f.key).score < need) return note(`${f.name} needs to be your ${levelOf(need)[1].toLowerCase()} first.`);
    st.away = { kind, key: f.key, name: f.name, look: f.look, place: PLACES[rnd(0, PLACES.length - 1)], until: Date.now() + (kind === 'vac' ? VAC_MS : ADV_MS) };
    save();
    note(`${me().name} and ${f.name} left for ${kind === 'vac' ? 'a vacation at' : 'an adventure in'} ${st.away.place}. Back in ${kind === 'vac' ? '3 hours' : '30 minutes'}.`);
  }
  const childName = (a, b) => (a.slice(0, Math.max(2, Math.floor(a.length / 2))) + b.slice(Math.floor(b.length / 2))).replace(/^./, x => x.toUpperCase()).slice(0, 12);
  function haveEgg(f) {
    if (busy()) return note(busy());
    if (st.egg) return note('There’s already an egg!');
    if (rel(f.key).score < EGG_AT) return note(`${f.name} needs to be ${me().name}’s soulmate first.`);
    if (myLevel() < 3) return note(`${me().name} is too young. Wait until it’s grown up.`);
    const a = me(), b = f.look || {}, pickOne = (x, y) => (Math.random() < .5 ? x : y) || x || y;
    st.egg = { until: Date.now() + EGG_MS, partner: f.name, name: childName(a.name || 'Bubbles', f.name || 'Pal'), species: pickOne(a.species, b.species), color: pickOne(a.color, b.color) };
    save();
    note(`${a.name} and ${f.name} have an egg! It hatches in 10 minutes.`);
  }
  // your pet as this screen shows it: the real pet, or the newest baby of the family
  const myLevel = () => st.look ? Math.min(5, 1 + Math.floor((Date.now() - st.look.born) / (24 * H))) : (eco && eco.pet && eco.pet.level) || 1;
  const me = () => st.look ? { ...(eco && eco.pet), species: st.look.species, color: st.look.color, hat: null, form: null, level: myLevel(), name: st.look.name } : { ...(eco && eco.pet), name: (eco && eco.pet && eco.pet.name) || 'Your pet' };
  function friendsTick() {
    const now = Date.now();
    if (st.away && now >= st.away.until) {
      const a = st.away, r = shift(a.key, a.kind === 'vac' ? 24 : 14, .12);
      st.away = null; st.poopAt = now; save(); beep(2);
      note(`${me().name} and ${a.name} are back from ${a.place}! ${a.kind === 'vac' ? 'What a vacation.' : 'What an adventure.'} ${delta(r)}`);
    }
    if (st.egg && now >= st.egg.until) {
      const e = st.egg, old = me();
      st.family = [...(st.family || []), { name: old.name, species: old.species, color: old.color, gen: st.gen || 1 }].slice(-20);
      st.gen = (st.gen || 1) + 1;
      st.look = { name: e.name, species: e.species, color: e.color, born: now };
      for (const r of Object.values(st.rel)) r.score = Math.round(r.score / 2); // a new generation starts its own friendships
      st.egg = null; st.disc = 0; st.mistakes = 0; save(); beep(3);
      note(`${e.name} hatched! ${old.name} passed the torch and joins the family album. Generation ${st.gen}.`);
    }
  }

  // ---------- the Bubble Pocket race (window-only): your pet, Pebble and up to two more friends ----------
  // Like the chat's /race but on this screen, so Pebble can run too. Your pet's real energy helps, and cheering
  // (3 times at most) gives it a push. No Bubbles are won: it's just for fun and friendship.
  // bring this screen into view: on a phone it lives in the Rooms & Pet tab. False when it isn't on the page (switched off, or Star Colonies is open)
  function show() {
    const gal = document.getElementById('galaxy');
    if (!shown() || !box.isConnected || (gal && gal.classList.contains('on'))) return false;
    if (document.documentElement.classList.contains('phone')) {
      if (document.activeElement) document.activeElement.blur(); // the keyboard would cover it
      const t = document.querySelector('#phoneTabs [data-tab="rooms"]'); if (t) t.click();
    }
    box.scrollIntoView({ block: 'nearest' });
    box.classList.remove('look'); void box.offsetWidth; box.classList.add('look');
    return true;
  }
  window.AeroPocket = { show, sync: e => { eco = e; draw(); } };
  const more = () => { if (window.AeroPetMore) AeroPetMore(); };
  async function pat() {
    if (st.away && st.away.until > Date.now()) return note(`${me().name} is away with ${st.away.name}. Back in ${left(st.away.until)}.`);
    const r = await care('pat');
    if (r.error) return say('Not now');
    say('♥ ♥ ♥', 1200);
  }

  let race = null; // { racers: [{ key, name, look, mine, x, v, at }], start, cheers, order }
  function startRace() {
    if (busy()) return note(busy());
    if (asleep()) return note(`${me().name} is asleep. Races are for awake pets!`);
    const fr = friendList().filter(f => f.look && rel(f.key).score > -30); // rivals won't race with you
    const pb = fr.find(f => f.roomPet), others = fr.filter(f => !f.roomPet).sort((a, b) => (b.here - a.here) || (rel(b.key).score - rel(a.key).score));
    const pick = [pb, ...others].filter(Boolean).slice(0, 3);
    if (!pick.length) return note('No friends to race yet. Visit the Lobby to meet Pebble!');
    const c = C(), speed = () => 1 / (6 + Math.random() * 2.5); // about 6 to 8½ seconds to the finish
    race = { start: Date.now() + 3200, cheers: 0, order: [], racers: [
      { key: 'me', name: me().name, look: me(), mine: true, x: 0, v: speed() * (0.92 + Math.min(100, myEnergy() || 50) / 800) },
      ...pick.map(f => ({ key: f.key, name: f.name, look: f.look, x: 0, v: speed() }))] };
    screen = 'race'; draw();
    let last = Date.now();
    const run = setInterval(() => {
      const now = Date.now(), dt = (now - last) / 1000; last = now;
      if (!race) return clearInterval(run);
      if (now >= race.start) for (const r of race.racers) if (r.at == null) {
        r.x = Math.min(1, r.x + r.v * dt * (0.75 + Math.random() * 0.5));
        if (r.x >= 1) { r.at = now; race.order.push(r); }
      }
      if (race.order.length === race.racers.length || now - race.start > 15000) { clearInterval(run); return setTimeout(finishRace, 900); }
      draw();
    }, 100);
  }
  // Typing /race with no other pets in the room: the chat's race can't start (it needs two players' pets, and
  // Pebble isn't a player's), so race Pebble and friends here instead. With other players here, /race is the real race.
  const othersHere = () => people.some(p => p.pet && p.name && p.name.toLowerCase() !== myName.toLowerCase() && p.pet.mood !== 'egg' && p.pet.mood !== 'trip');
  function raceInstead(e) {
    const box = document.getElementById('msgIn');
    if (!box || !box.isConnected || box.value.trim().toLowerCase() !== '/race' || othersHere() || !usable()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    box.value = '';
    show(); // on a phone the race is in the other tab
    startRace();
  }
  document.addEventListener('keydown', e => { if (e.target && e.target.id === 'msgIn' && e.key === 'Enter' && !e.shiftKey) raceInstead(e); }, true);
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#sendBtn')) raceInstead(e); }, true);
  function cheer() { if (!race || race.cheers >= 3 || Date.now() < race.start) return; race.cheers++; const m = race.racers[0]; m.v *= 1.07; beep(1); draw(); }
  function finishRace() {
    if (!race) return;
    const R = race; race = null; screen = 'pet';
    const order = [...R.order, ...R.racers.filter(r => r.at == null).sort((a, b) => b.x - a.x)];
    const place = order.findIndex(r => r.mine), th = ['1st', '2nd', '3rd', '4th'];
    const moves = R.racers.filter(r => !r.mine).map(r => { const d = shift(r.key, 5, place === 0 ? .05 : .1).d; return `${r.name} ${d > 0 ? '+' : ''}${d}`; });
    beep(place === 0 ? 3 : 1);
    note(`🏁 ${order.map((r, i) => `${th[i]} ${r.name}`).join(', ')}. ${place === 0 ? `${me().name} won!` : `${me().name} came ${th[place]}.`} Friendship: ${moves.join(', ')}.`);
  }
  function drawRace() {
    const R = race, now = Date.now(), lane = Math.floor(LH / R.racers.length);
    g.fillStyle = MID; for (let y = 0; y < LH; y += 2) g.fillRect(LW - 5, y, 1, 1); // the finish line
    R.racers.forEach((r, i) => {
      const p = lcdPet({ level: 2, ...r.look, mood: 'happy' }, Math.max(7, lane - 1)), y = i * lane + lane - (p ? p.height : 0);
      if (r.mine) { g.fillStyle = DARK; g.fillRect(0, i * lane + Math.floor(lane / 2), 1, 2); }
      if (p) blit(p, 2 + r.x * (LW - 8 - p.width) + (now >= R.start && r.at == null ? (Math.floor(now / 150) + i) % 2 : 0), y);
    });
    if (now < R.start) { const n = Math.ceil((R.start - now) / 1000); g.fillStyle = OFF; g.fillRect(LW / 2 - 9, 10, 18, 14); text(n > 0 ? String(n) : 'GO', 12, 11); }
    else if (now - R.start < 700) { g.fillStyle = OFF; g.fillRect(LW / 2 - 9, 10, 18, 14); text('GO!', 12, 11); }
  }

  // the real extras with friends who are here: a pat or a treat (their owner sees it), or Pebble's daily feed and play
  async function realTreat(f, what) {
    if (f.roomPet) {
      if (room !== PEBBLE_HOME) { // Pebble lives in the Lobby: go there first, as clicking the room would
        note('Off to the Lobby…');
        try { await origFetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: session, type: 'room', room: PEBBLE_HOME }) }); } catch { /* checked below */ }
        for (let i = 0; i < 20 && room !== PEBBLE_HOME; i++) await new Promise(r => setTimeout(r, 200));
        if (room !== PEBBLE_HOME) return note('Couldn’t get to the Lobby.');
      }
      const r = await api('roompet', { do: what === 'pat' ? 'play' : 'feed' });
      if (r.room) roomPet = { ...(roomPet || {}), ...r.room };
      if (r.error) return note(/today|already|once/i.test(r.error) ? `${f.name} already had that from you today.` : r.error);
    } else {
      const r = await api('petdo', { to: f.owner, do: what === 'pat' ? 'pat' : 'snack' });
      if (r.error) return note(r.error);
    }
    together(f, what === 'pat' ? '♥' : '★', 2500, () => { const r = shift(f.key, 4, .15); note(`${f.name} loved the ${what}! ${delta(r)}`); });
  }
  async function api(type, data) {
    try {
      const res = await origFetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: session, type, ...data }) });
      const b = await res.json().catch(() => ({}));
      return res.ok ? b : { ...b, error: b.error || 'Not now.' };
    } catch { return { error: 'Can’t reach the chat.' }; }
  }
  let noteText = '', noteAt = 0;
  function note(t) { noteText = t; noteAt = Date.now(); screen = 'note'; draw(); setTimeout(() => { if (screen === 'note' && Date.now() - noteAt >= 6900) { screen = 'pet'; draw(); } }, 7000); }
  let fkey = '';

  // the clickable choices drawn over the LCD
  const left = t => { const m = Math.max(0, Math.ceil((t - Date.now()) / MIN)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  let menuSig = '';
  function drawMenu() {
    const real = menu, m = el('div'); // built aside, and swapped in only when it changed, so a click is never lost
    const c = C(); if (!c) { real.textContent = ''; menuSig = ''; return; }
    drawMenuInto(m, c);
    const sig = screen + '|' + m.textContent + '|' + m.style.justifyContent;
    if (sig === menuSig) return;
    menuSig = sig; real.replaceChildren(...m.childNodes); real.style.justifyContent = m.style.justifyContent; real.classList.toggle('see', screen === 'game' || screen === 'race');
  }
  function drawMenuInto(menu, c) {
    const hearts = v => { const n = Math.round(Math.max(0, Math.min(100, v)) / 25); return '♥'.repeat(n) + '♡'.repeat(4 - n); };
    if (screen === 'feed') menu.append(back(), opt('Meal', () => feed('meal')), opt('Snack', () => feed('snack')));
    else if (screen === 'stats') {
      const pages = [
        () => [el('div', { textContent: `Age ${Math.floor((st.look ? Date.now() - st.look.born : c.ageMs || 0) / 864e5)}d` }), el('div', { textContent: st.look ? ['Baby', 'Child', 'Teen', 'Adult', 'Adult'][myLevel() - 1] : c.stageName || '' })],
        () => [el('div', { textContent: 'Hungry' }), el('div', { className: 'hearts', textContent: hearts(c.food) })],
        () => [el('div', { textContent: 'Happy' }), el('div', { className: 'hearts', textContent: hearts(c.fun) })],
        () => [el('div', { textContent: `Energy ${myEnergy()}${inBed() ? ' ↑' : ''}` }), el('div', { className: 'hearts', textContent: hearts(myEnergy()) })],
        () => [el('div', { textContent: 'Discipline' }), el('div', { className: 'hearts', textContent: hearts(st.disc) })],
        () => [el('div', { textContent: 'Care mistakes' }), el('div', { textContent: String(st.mistakes) })],
        () => [el('div', { textContent: `${me().name} · Gen ${st.gen || 1}` }), el('div', { className: 'sub', textContent: (st.family || []).length ? 'Family: ' + st.family.map(x => x.name).join(', ') : 'No family yet' })],
      ];
      menu.append(back(), ...pages[page % pages.length](), opt('next ▸', () => { page++; draw(); }));
    } else if (screen === 'note') {
      menu.append(el('div', { className: 'note', textContent: noteText }), opt('ok', () => { screen = 'pet'; draw(); }));
    } else if (screen === 'visit') {
      menu.append(back(), el('div', { className: 'row' }, el('span', { className: 'sub', textContent: 'Friends' }), opt('🏁 race', startRace)));
      for (const f of friendList().slice(0, 12)) {
        const L = levelOf(rel(f.key).score);
        menu.append(opt(`${f.name.slice(0, 10)} ${L[2]}${f.here ? ' •' : ''}`, () => { fkey = f.key; screen = 'friend'; draw(); }));
      }
      menu.append(el('div', { className: 'sub', textContent: '• here now. Pets you meet in rooms join the list.' }));
    } else if (screen === 'friend' || screen === 'hang') {
      const f = friend(fkey); if (!f) { screen = 'visit'; return drawMenuInto(menu, c); }
      const sc = rel(f.key).score, L = levelOf(sc);
      menu.append(opt('‹', () => { screen = screen === 'hang' ? 'friend' : 'visit'; draw(); }, 'back'), el('div', { textContent: `${f.name} ${L[2]}` }), el('div', { className: 'sub', textContent: `${L[1]} · ${sc}` }));
      const lock = (label, at, fn) => sc >= at ? opt(label, fn) : el('span', { className: 'lock', textContent: '🔒' + label, title: `At ${levelOf(at)[1]}` });
      if (screen === 'hang') for (const k of Object.keys(HANGS)) menu.append(opt(`${HANGS[k][0]} ${HANGS[k][1]}`, () => hangOut(f, k)));
      else {
        menu.append(el('div', { className: 'row' }, opt('visit', () => doVisit(f)), opt('hang out ›', () => { screen = 'hang'; draw(); })));
        menu.append(el('div', { className: 'row' }, lock('adventure', ADV_AT, () => goAway(f, 'adv')), lock('vacation', VAC_AT, () => goAway(f, 'vac'))));
        menu.append(el('div', { className: 'row' }, lock('egg', EGG_AT, () => haveEgg(f)), ...(f.here || f.roomPet ? [opt('pat', () => realTreat(f, 'pat')), opt('treat', () => realTreat(f, 'treat'))] : [])));
      }
    } else if (screen === 'race') {
      if (!race) return;
      menu.style.justifyContent = 'flex-end';
      if (Date.now() >= race.start) menu.append(el('div', { className: 'row' }, opt(race.cheers < 3 ? `cheer! (${3 - race.cheers})` : 'cheered', cheer)));
      return;
    } else if (screen === 'game' && !(game.show && game.show.until > Date.now())) {
      menu.style.justifyContent = 'flex-end';
      menu.append(back(), el('div', { className: 'row' }, opt('◀ left', () => playRound('l')), el('span', { textContent: `${game.round}/5` }), opt('right ▶', () => playRound('r'))));
      return;
    }
    menu.style.justifyContent = '';
  }

  // ---------- drawing the LCD: 64 x 36 pixels ----------
  const petCache = new Map();
  function lcdPet(pet, size) { // a pixel pet, turned into two LCD shades, scaled to its size whatever the screen scaling
    const key = JSON.stringify([pet.species, pet.color, pet.level, pet.mood, pet.hat, pet.form, size]);
    if (petCache.has(key)) return petCache.get(key);
    let out = null;
    try {
      const src = window.AeroPxPet.draw(pet, size, ['#d8ecff', '#7cbbe8', '#2d6a9a']);
      const lvl = Math.max(1, Math.min(5, pet.level || 1)), want = Math.round(size * (0.8 + lvl * 0.05) * 1.15), k = Math.min(want / src.width, (LH - 4) / src.height);
      const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), o = document.createElement('canvas'); o.width = w; o.height = h;
      const x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        if (p[i + 3] < 100) { p[i + 3] = 0; continue; }
        const lum = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, c = lum < 150 ? [0x1f, 0x2a, 0x17] : lum < 225 ? [0x56, 0x66, 0x3f] : null;
        if (!c) { p[i + 3] = 0; continue; }
        p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255;
      }
      x.putImageData(d, 0, 0); out = o;
    } catch { /* no pixel pet on this page */ }
    if (petCache.size > 60) petCache.clear();
    petCache.set(key, out);
    return out;
  }
  const dot = (x, y, c = DARK) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const poopAt = (x, y) => { [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2]].forEach(([a, b]) => dot(x + a, y + b)); dot(x + 1 + frame % 2, y - 2, MID); };
  const text = (s, y, size = 8) => { words.push([s, y, size]); };
  const blit = (p, x, y, flip) => { if (!p) return; g.save(); if (flip) { g.translate(x * 2 + p.width, 0); g.scale(-1, 1); } g.drawImage(p, Math.round(x), Math.round(y)); g.restore(); };

  // Words are page text over the canvas: drawn on 64 pixels and blown up, they were a blur. Places and sizes are in LCD pixels, as for text().
  const sayBox = box.querySelector('.cc-say');
  let words = [], message = '', sayLight = false, saySig = '';
  function draw() {
    if (!box.isConnected) return;
    words = []; message = ''; sayLight = false;
    paint();
    const sig = JSON.stringify([words, message]);
    sayBox.classList.toggle('light', sayLight);
    if (sig === saySig) return;
    saySig = sig;
    sayBox.replaceChildren(...(message ? [el('span', { className: 'msg', textContent: message })] : words.map(([s, y, size]) => {
      const w = el('span', { textContent: s }); w.style.top = y / LH * 100 + '%'; w.style.fontSize = size / LW * 100 + 'cqw'; return w;
    })));
  }
  function paint() {
    const c = C();
        const snd = box.querySelector('.cc-snd'); snd.style.textDecoration = st.sound ? '' : 'line-through'; snd.style.opacity = st.sound ? '.7' : '.35';
    box.querySelectorAll('.cc-icons button').forEach(b => b.classList.toggle('on', b.dataset.k === screen));
    box.querySelector('.bell').classList.toggle('lit', !!st.call);
    box.querySelector('.bell').title = st.call ? { hungry: 'It’s hungry', bored: 'It’s bored: play with it', poop: 'It needs cleaning up', sick: 'It’s sick: medicine', tired: 'It’s tired: put it to bed', lights: 'It’s asleep with the lights on', naughty: 'It’s calling for no reason: scold it' }[st.call.why] : 'Needs you';
    drawMenu();
    g.imageSmoothingEnabled = false;
    g.fillStyle = OFF; g.fillRect(0, 0, LW, LH);
    if (menu.childElementCount && screen !== 'game' && screen !== 'race') return;
    if (screen === 'race' && race) return drawRace();
    if (flash && flash.until > Date.now()) { message = flash.text; return; }
    if (!c) { text('Sign in', 8); text('to start', 19); return; }
    if (c.dead) { text('Resting', 8); text('in stars', 19); return; }
    if (c.stage === 'egg') { const p = lcdPet({ ...eco.pet, mood: 'egg' }, 26); if (p) blit(p, LW / 2 - p.width / 2 + (frame % 2 ? 1 : -1), LH - p.height); return; }
    if (c.back || c.trip || c.away) { text('Out on an', 8); text('adventure', 19); return; }
    if (screen === 'game') {
      const sh = game && game.show && game.show.until > Date.now() ? game.show : null, p = lcdPet({ ...me(), mood: 'happy' }, 17);
      if (p) blit(p, LW / 2 - p.width / 2, sh ? LH - p.height : 2, sh && sh.look === 'l');
      if (sh) text(sh.win ? '♥' : '✗', 1, 9);
      return;
    }
    if (st.away && st.away.until > Date.now()) { // off with a friend: only a note on the screen
      text(st.away.kind === 'vac' ? 'On vacation' : 'Adventure!', 6); text(left(st.away.until), 18, 8);
      g.fillStyle = MID; for (let i = 0; i < 4; i++) g.fillRect(8 + ((frame * 3 + i * 14) % 48), 31, 3, 1);
      return;
    }
    // the pet screen: it steps left and right, poops sit on the right, it sleeps with the lights; a friend can join it
    const sleeping = asleep(), sick = c.sick || st.sickAt, together = scene && scene.until > Date.now() ? scene : null;
    const mood = together ? 'happy' : sleeping ? 'sleepy' : sick ? 'sad' : c.food < 25 || c.fun < 25 ? 'sad' : (eco.pet && eco.pet.mood) || 'happy';
    const p = lcdPet({ ...me(), mood }, 26);
    const steps = [0, 5, 10, 5, 0, -5, -10, -5], dx = sleeping || together ? 0 : steps[frame % 8];
    const room = LW - st.poops * 7 - (st.egg ? 12 : 0);
    if (together) {
      const q = together.look ? lcdPet({ level: 3, ...together.look, mood: 'happy' }, 22) : null;
      if (p) blit(p, 4, LH - p.height + (frame % 2 ? 0 : -1));
      if (q) blit(q, LW - 4 - q.width, LH - q.height + (frame % 2 ? -1 : 0), true);
      text(together.prop, 1 + frame % 2, 10);
      return;
    }
    if (st.egg) { const e = lcdPet({ species: st.egg.species, color: st.egg.color, level: 1, mood: 'egg' }, 12); if (e) blit(e, LW - 2 - e.width + (frame % 2), LH - e.height); }
    if (p) {
      const x = Math.max(0, Math.min(room - p.width, (room - p.width) / 2 + dx)), y = LH - p.height + (sleeping || frame % 2 ? 0 : -1);
      blit(p, x, y, !sleeping && steps[(frame + 1) % 8] < steps[frame % 8]);
    }
    for (let i = 0; i < st.poops; i++) poopAt(LW - 6 - i * 7, LH - 5);
    if (sick) text('✚', 1, 9);
    sayLight = !st.lights;
    if (sleeping) { text(frame % 2 ? 'z Z' : 'Z z', 1, 7); if (!st.lights) { g.fillStyle = 'rgba(31,42,23,.82)'; g.fillRect(0, 0, LW, LH); } }
    else if (!st.lights) { g.fillStyle = 'rgba(31,42,23,.55)'; g.fillRect(0, 0, LW, LH); }
  }

  // ---------- clicks, and where it lives: the pet corner of the chat, in place of the habitat picture ----------
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && b.classList.contains('cc-snd')) { st.sound = !st.sound; save(); return draw(); }
    if (b && b.classList.contains('cc-more')) { beep(1); return more(); }
    if (b && b.dataset.k) { beep(1); return pick(b.dataset.k); }
    if (e.target === cv && screen === 'pet') { if (usable()) pat(); else more(); } // an egg, a trip or a pet to bring home: the My Pet window has the buttons for that
  });
  function live() {
    { // switched on in Preferences after the sign-on: take over what the page already knows
      const S = window.AeroExtrasPC && AeroExtrasPC.state;
      if (S && S.es && !heard) { session = S.session; petCat = petCat || S.petCat || null; myName = myName || (S.me && S.me.name) || ''; room = room || S.room || ''; if (!people.length) people = S.peopleList || []; roomPet = roomPet || S.roomPet || null; listen(S.es); care('view').then(draw); }
    }
    const pod = document.querySelector('.pet-pod'), so = document.getElementById('signon');
    const inChat = !!(shown() && pod && C() && session && so && getComputedStyle(so).display === 'none');
    if (shown() && !eco && session && frame % 15 === 0) care('view').then(draw); // the connection was made before this mod loaded
    if (inChat && box.parentNode !== pod) { pod.prepend(box); document.documentElement.classList.add('cc-pocket'); }
    if (!inChat && box.isConnected) { box.remove(); document.documentElement.classList.remove('cc-pocket'); }
    frame++;
    if (inChat && frame % 10 === 0) tick();
    draw();
  }
  setInterval(live, 1000);
  addEventListener('aero-pcextras', live);
})();
