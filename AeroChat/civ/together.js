// Star Colonies: things a group of two or three can finish: the crew goal, the first-day path, and the evening line in the Lobby (stage 38).
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
const H = 3600000;

// ---------- the crew goal: one small thing everybody works on ----------
// It counts what people do anyway (p.stats), from the moment it starts. need = per x the players who were around lately, so two people can finish it.
const CREW = [
  { id: 'harvest', icon: '🌾', name: 'Fill the pantry', stat: 'harvests', per: 12, what: 'crops harvested', how: 'Harvest crops on any of your colonies.' },
  { id: 'raids', icon: '🛡️', name: 'Hold the line', stat: 'wins', per: 1, what: 'raids beaten', how: 'Beat a raid on one of your colonies.' },
  { id: 'cheer', icon: '💖', name: 'Good neighbors', stat: 'cheers', per: 2, what: 'cheers given', how: 'Cheer for a friend’s colony from the Star Map.' },
  { id: 'trade', icon: '🤝', name: 'Share the wealth', stat: 'trades', per: 1, what: 'trades and gifts', how: 'Trade with a friend or send a gift, on the Hub’s Trade page.' },
];
const statOf = (k, s) => (civ.st(civ.world.players[k])[s] || 0);
function startCrew(t) {
  const last = civ.world.crew, i = last ? (last.i + 1) % CREW.length : 0, g = CREW[i], base = {};
  for (const k of Object.keys(civ.world.players)) base[k] = statOf(k, g.stat);
  civ.world.crew = { i, start: t, end: t + civ.CFG.crew38.hours * H, need: g.per * Math.max(2, civ.activePlayers(t).length), base, done: null };
}
const crewGave = () => { // key -> how much, of those who did something. Somebody who joined later starts from nothing
  const c = civ.world.crew, g = CREW[c.i], out = {};
  for (const k of Object.keys(civ.world.players)) { const n = statOf(k, g.stat) - (c.base[k] || 0); if (n > 0) out[k] = n; }
  return out;
};
function crewTick(t = Date.now()) { // true when something changed
  if (!civ.on(38)) return false;
  let c = civ.world.crew;
  if (c && t < c.end && c.done) return false;
  if (c && !c.done) {
    const gave = crewGave(), have = Object.values(gave).reduce((a, b) => a + b, 0);
    if (have >= c.need) {
      const g = CREW[c.i], who = Object.keys(gave), C = civ.CFG.crew38;
      c.done = { at: t, by: who, have };
      for (const k of who) {
        const loot = civ.growAmt(C.loot, civ.growOf(k));
        civ.gain(civ.world.players[k].res, loot); civ.award(k, C.bubbles);
        civ.logTo(k, g.icon, `Crew goal done: ${g.name}! You got ${civ.amtText(loot)} and 🫧 ${C.bubbles} Bubbles.`, true);
      }
      civ.broadcast(`${g.icon} Crew goal done: ${g.name}! Thanks to ${who.map(k => civ.world.players[k].name).join(', ')}.`);
      return true;
    }
    if (t < c.end) return false;
  }
  if (!civ.activePlayers(t).length) return false; // nobody around: the next one waits for somebody
  startCrew(t);
  return true;
}
function crewView(key) {
  if (crewTick()) civ.save();
  const c = civ.world.crew; if (!c) return null;
  const g = CREW[c.i], gave = c.done ? null : crewGave();
  return { icon: g.icon, name: g.name, what: g.what, how: g.how, need: c.need, end: c.end, done: !!c.done,
    have: c.done ? c.need : Math.min(c.need, Object.values(gave).reduce((a, b) => a + b, 0)), mine: c.done ? c.done.by.includes(key) : (gave[key] || 0),
    by: (c.done ? c.done.by : Object.keys(gave)).map(k => civ.world.players[k] && civ.world.players[k].name).filter(Boolean),
    bubbles: civ.CFG.crew38.bubbles, loot: civ.growAmt(civ.CFG.crew38.loot, civ.growOf(key)) };
}

// ---------- the first day: five short steps, one at a time ----------
const FIRST = [ // go: the tutorial chapter that shows how, or 'map'
  { id: 'land', icon: '🚀', name: 'Land on your home world', go: 'basics', test: p => !!p.home },
  { id: 'build', icon: '🔨', name: 'Build something, or upgrade a building', go: 'build', test: p => { const pl = civ.world.planets[p.home]; return p.colonies.length > 1 || !!(pl && pl.colony && (pl.colony.buildings.length > 4 || pl.colony.buildings.some(b => b.level > 1))); } },
  { id: 'harvest', icon: '🌾', name: 'Plant a crop and harvest it', go: 'farm', test: p => civ.st(p).harvests >= 1 },
  { id: 'research', icon: '🧪', name: 'Start your first research', go: 'research', test: p => p.tech.length >= 1 || !!p.research },
  { id: 'cheer', icon: '💖', name: 'Cheer for a friend’s colony', go: 'map', test: p => civ.st(p).cheers >= 1 },
];
const newHere = p => civ.on(38) && !p.first38 && Date.now() - (p.made || 0) < civ.CFG.first38.days * 24 * H;
function firstView(p) {
  if (!newHere(p)) return null;
  const steps = FIRST.map(s => ({ id: s.id, icon: s.icon, name: s.name, go: s.go, done: !!s.test(p) }));
  return { steps, ready: steps.every(s => s.done), bubbles: civ.CFG.first38.bubbles, loot: civ.CFG.first38.loot };
}
function firstClaim(key) { // '' or why not
  const p = civ.world.players[key];
  if (!newHere(p)) return 'You already have that one.';
  if (!FIRST.every(s => s.test(p))) return 'Not done yet!';
  p.first38 = Date.now(); civ.gain(p.res, civ.CFG.first38.loot); civ.award(key, civ.CFG.first38.bubbles);
  return '';
}

// ---------- the evening line in the Lobby ----------
// Once a day, after recap38.hour (UTC): what people did since the last one. Nothing happened: no line. Returns the text or ''.
const COUNTS = [['wins', n => `beat ${n} raid${n === 1 ? '' : 's'}`], ['discoveries', n => `discovered ${n} planet${n === 1 ? '' : 's'}`], ['colonies', n => `settled ${n} new colon${n === 1 ? 'y' : 'ies'}`], ['tech', n => `finished ${n} research${n === 1 ? '' : 'es'}`],
  ['shipsBuilt', n => `built ${n} ship${n === 1 ? '' : 's'}`], ['helped', n => `helped in ${n} fight${n === 1 ? '' : 's'}`], ['cheers', n => `cheered ${n === 1 ? 'once' : n + ' times'}`], ['harvests', n => `harvested ${n} crop${n === 1 ? '' : 's'}`]];
const snap = () => Object.fromEntries(Object.entries(civ.world.players).filter(([, p]) => p.home).map(([k, p]) => [k, Object.fromEntries(COUNTS.map(([c]) => [c, c === 'colonies' ? p.colonies.length : c === 'tech' ? p.tech.length : civ.st(p)[c] || 0]))]));
function dayLine(t = Date.now()) {
  if (!civ.on(38)) return '';
  const day = new Date(t - civ.CFG.recap38.hour * H).toISOString().slice(0, 10), old = civ.world.recap38;
  if (old && old.day === day) return '';
  const p = snap(); civ.world.recap38 = { day, p }; civ.save();
  if (!old) return ''; // the first one only starts the count
  const said = [];
  for (const [k, now] of Object.entries(p)) {
    const was = old.p[k] || {}, did = COUNTS.map(([c, say]) => [now[c] - (was[c] || 0), say]).filter(([n]) => n > 0).slice(0, 2).map(([n, say]) => say(n));
    if (did.length) said.push(`${civ.world.players[k].name} ${did.join(' and ')}`);
  }
  if (!said.length) return '';
  const c = civ.world.crew, g = c && !c.done && t < c.end && CREW[c.i], have = g ? Math.min(c.need, Object.values(crewGave()).reduce((a, b) => a + b, 0)) : 0;
  return `🌌 Star Colonies today: ${said.slice(0, 6).join('. ')}${said.length > 6 ? `. ${said.length - 6} more were busy too` : ''}.${g ? ` Crew goal ${g.icon} ${g.name}: ${have} of ${c.need} ${g.what}.` : ''}`;
}

Object.assign(civ, { crewTick, crewView, firstView, firstClaim, dayLine });
