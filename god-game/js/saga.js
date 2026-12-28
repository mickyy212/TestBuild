'use strict';
/* The story layer: prayers to answer, deeds to earn, heroes to follow, beasts to unleash, and a world with a will of its own. */
const RANKS = [[0, 'Whispered name'], [30, 'Household god'], [90, 'Lord of the land'], [200, 'Maker and breaker'], [400, 'The eternal']];
const NEED = { sea: 0, dragon: 1, colossus: 2, eden: 3 }; // rank that opens each miracle
const sg = () => G.saga || (G.saga = { belief: 0, prayers: [], deeds: {}, heard: 0, stat: {}, fate: 1, nextP: 14, nextF: 95, coldY: 0, peaceY: null, peak: 0 });
const rankOf = b => { let r = 0; RANKS.forEach((k, i) => { if (b >= k[0]) r = i; }); return r; };
function believe(n) { const s = sg(), a = rankOf(s.belief); s.belief = Math.max(0, s.belief + n); const b = rankOf(s.belief); if (b > a) { const u = TOOLS.miracle.find(t => NEED[t[0]] === b); toast(`You are now known as: ${RANKS[b][1]}${u ? `. New miracle: ${u[1]}` : ''}`, 'great'); snd('zap'); renderTools(); } }
const lead = c => towns.filter(t => !t.dead && t.civ === c).sort((a, b) => b.pop - a.pop)[0];
function around(t, r, f) { let n = 0; for (let b = -r; b <= r; b += 3) for (let a = -r; a <= r; a += 3) { const x = t.x + a, y = t.y + b; if (a * a + b * b <= r * r && inW(x, y) && f(y * W + x)) n++; } return n * 9; }

/* ---------- prayers: a town asks, you answer however you like ---------- */
const metal = i => S1[i * 4] === ORE, treed = t => { let n = 0; for (let b = -48; b <= 48; b++) for (let a = -48; a <= 48; a++) { const x = t.x + a, y = t.y + b; if (inW(x, y) && tree[y * W + x]) n++; } return n; };
const herd = t => G.animals.filter(a => Math.hypot(a.x - t.x, a.y - t.y) < 70).length, sickN = t => t.ppl.filter(p => p.sick).length, wetN = t => t.blds.filter(b => wat[clamp(b.y - 2, 0, H - 1) * W + clamp(b.x + 4, 0, W - 1)] > .5).length;
// want: is it needed; done: is it granted; how: the tool to suggest
const PRAY = {
  rain: { w: 3, ask: t => 'begs for rain on dry fields', how: ['wrath', 'storm', 'Try Rainstorm, Water or Meadow'], want: t => cropFit(t.civ, t.x, t.y) < .35 && Tc[gidx(t.x, t.y)] > 6 && Tc[gidx(t.x, t.y)] < 34, done: t => around(t, 24, i => S1[i * 4 + 3] > 105) > 900 },
  food: { w: 4, ask: t => 'is starving', how: ['life', 'bless', 'Try Bless, Animals or Meadow'], want: t => t.food < t.pop * .5 && year() - t.born > 2, done: t => t.food > t.pop * 1.6 },
  warm: { w: 3, ask: t => 'is freezing and asks for warmth', how: ['climate', '', 'Raise the temperature, or light fires nearby'], want: t => !t.dome && Tc[gidx(t.x, t.y)] < comfort(t.civ)[0] + 3, done: t => Tc[gidx(t.x, t.y)] > comfort(t.civ)[0] + 6 },
  cool: { w: 3, ask: t => 'withers in the heat', how: ['wrath', 'blizzard', 'Try Blizzard, Ice, or a cooler climate'], want: t => !t.dome && Tc[gidx(t.x, t.y)] > comfort(t.civ)[1] - 4, done: t => Tc[gidx(t.x, t.y)] < comfort(t.civ)[1] - 7 },
  flood: { w: 5, ask: t => 'is drowning. They want the water gone', how: ['shape', 'raise', 'Raise the land or lower the sea'], want: t => wetN(t) > 1, done: t => wetN(t) === 0 },
  cure: { w: 5, ask: t => `has ${sickN(t)} sick and prays for a cure`, how: ['life', 'bless', 'Bless the town'], want: t => sickN(t) > 2, done: t => sickN(t) === 0 },
  fire: { w: 5, ask: t => 'is burning', how: ['matter', 'water', 'Try Water, Snow or Rainstorm'], want: t => around(t, 40, i => S2[i * 4]) > 90, done: t => around(t, 40, i => S2[i * 4]) === 0 },
  peace: { w: 3, ask: (t, o) => `prays the ${o.name} will leave them alone`, foe: 1, how: ['wrath', 'bolt', 'Punish their enemy, or wall them off'], want: t => Object.keys(t.civ.war).length > 0, done: (t, p) => !t.civ.war[p.foe.id] || p.foe.dead || p.foe.lost - p.lost0 > 9 },
  forest: { w: 1, ask: t => 'has cut its last trees and dreams of a forest', how: ['life', 'forest', 'Plant a forest close by'], want: t => treed(t) < 26 && Tc[gidx(t.x, t.y)] > 0, done: (t, p) => treed(t) > p.n0 + 45, n0: treed },
  ore: { w: 1, ask: t => 'has heard of metal and longs to find some', how: ['matter', 'ore', 'Lay an ore vein near the town'], want: t => t.civ.era > 0 && around(t, 60, metal) < 30, done: t => around(t, 60, metal) > 110 },
  herd: { w: 1, ask: t => 'has not seen a wild animal in years', how: ['life', 'animal', 'Release a herd nearby'], want: t => herd(t) === 0, done: t => herd(t) > 4 },
  sign: { w: 1.2, ask: t => 'doubts you exist and asks for a sign', how: ['wrath', 'bolt', 'Something loud nearby, but not on them'], want: t => t.civ.era < 6 && year() - t.born > 6, done: (t, p) => p.sign },
  smite: { w: .8, ask: (t, o) => `wants you to strike the ${o.name}`, foe: 2, how: ['wrath', 'meteor', 'It is up to you. Wrath will do it'], want: t => t.civ.agg > .55, done: (t, p) => p.foe.dead || p.foe.lost - p.lost0 > 11 },
};
function newPrayer() {
  const s = sg(), L = []; if (s.prayers.length >= 1) return;
  for (const t of towns) { if (t.dead || t.pop < 8 || s.prayers.some(p => p.t === t) || year() - (t.askY ?? -99) < 4) continue; for (const k in PRAY) { const d = PRAY[k]; if (s.prayers.some(p => p.k === k)) continue; let foe = null; if (d.foe === 1) { foe = civs[Object.keys(t.civ.war)[0]]; if (!foe) continue; } if (d.foe === 2) { foe = civs.find(o => !o.dead && o !== t.civ && o.pop > 12 && (t.civ.rel[o.id] ?? 0) < -20); if (!foe) continue; } if (d.want(t)) L.push([d.w * (.5 + rnd()), k, t, foe]); } }
  if (!L.length) return; L.sort((a, b) => b[0] - a[0]); const [, k, t, foe] = L[0], d = PRAY[k]; t.askY = year();
  s.prayers.push({ k, t, foe, lost0: foe ? foe.lost : 0, n0: d.n0 ? d.n0(t) : 0, text: d.ask(t, foe), left: 100, max: 100, touch: false, sign: false }); log(`${t.name} ${d.ask(t, foe)}`, 'pray', t.civ, t.x, t.y); t.prays = 0; renderTray(true);
}
const LOUD = new Set(['bolt', 'meteor', 'volcano', 'quake', 'tornado', 'asteroid', 'nuke', 'dragon', 'colossus', 'sea', 'eden']);
function godTouch(x, y, first) {
  for (const p of sg().prayers) { if (x == null) { p.touch = true; continue; } const d = Math.hypot(p.t.x - x, p.t.y - y); if (d < 150) p.touch = true; if (p.foe && towns.some(t => !t.dead && t.civ === p.foe && Math.hypot(t.x - x, t.y - y) < 150)) p.touch = true; if (first && LOUD.has(tool) && d > 22 && d < 150) p.sign = true; }
}
function runPrayers(dt) {
  const s = sg(); let ch = false;
  for (let i = s.prayers.length - 1; i >= 0; i--) {
    const p = s.prayers[i], t = p.t, c = t.civ; p.left -= dt; let out = null;
    if (t.dead) out = 'dead'; else if (PRAY[p.k].done(t, p)) out = p.touch ? 'yes' : 'passed'; else if (p.left <= 0) out = 'no'; if (!out) continue;
    s.prayers.splice(i, 1); ch = true;
    if (out === 'yes') { s.heard++; if (p.k === 'peace') s.stat.peace = 1; c.faith = Math.min(100, c.faith + 18); c.fear = Math.max(0, c.fear - 12); believe(12 + (PRAY[p.k].w > 2 ? 6 : 0)); log(`${t.name} says you heard their prayer`, 'great', c, t.x, t.y); snd('zap'); for (let k = 0; k < 60; k++) { const a = rnd() * 6.283, r = rnd() * 24; part(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 1, 0, 0, .12 + rnd() * .2, 0xff80f0ff, 70, 2); } }
    else if (out === 'no') { c.faith = Math.max(0, c.faith - 10); log(`${t.name} stopped waiting for an answer`, 'pray', c, t.x, t.y); }
  }
  if (ch) renderTray(true);
}
let trayK = '';
function renderTray(force) {
  const P = sg().prayers, k = P.map(p => p.t.id + p.k).join(); if (force || k !== trayK) { trayK = k; $('tray').innerHTML = P.map((p, i) => `<button data-pr="${i}" style="border-left-color:${col(p.t.civ)}"><b>${esc(p.t.name)}</b> ${esc(p.text)}<small>${esc(PRAY[p.k].how[2])}</small><i><u></u></i></button>`).join(''); }
  $('tray').querySelectorAll('u').forEach((u, i) => { if (P[i]) u.style.width = clamp(P[i].left / P[i].max * 100, 0, 100) + '%'; });
}
$('tray').onclick = e => { const b = e.target.closest('[data-pr]'); if (!b) return; const p = sg().prayers[b.dataset.pr]; if (!p) return; const [c, t] = PRAY[p.k].how; const at = p.k === 'smite' || p.k === 'peace' ? lead(p.foe) || p.t : p.t; setWatch(false); follow = false; flyTo(at.x, at.y, 4); cat = c; dock = true; if (t) tool = t; renderCats(); renderTools(); hint(); };

/* ---------- deeds ---------- */
const alive = () => civs.filter(c => !c.dead && c.pop > 0);
const DEEDS = [
  ['hear1', 'First answer', 'Grant a prayer', 6, s => [s.heard, 1]], ['hear10', 'Good listener', 'Grant ten prayers', 25, s => [s.heard, 10]],
  ['island', 'New ground', 'Raise land out of the deep sea', 8, s => [s.stat.island || 0, 1]], ['cross', 'Path through the sea', 'Have someone walk across a parted sea', 25, s => [s.stat.cross || 0, 1]],
  ['p300', 'A crowded world', 'Reach 300 people', 10, () => [people.length, 300]], ['p1000', 'Teeming', 'Reach 700 people', 25, () => [people.length, 700]], ['city', 'Great city', 'One town of 120 people', 15, () => [Math.max(0, ...towns.map(t => t.dead ? 0 : t.pop)), 120]],
  ['iron', 'Out of the stone', 'A people reach the Iron Age', 8, () => [Math.max(0, ...alive().map(c => c.era)), 2]], ['steam', 'Smoke on the wind', 'A people reach the Industrial Age', 18, () => [Math.max(0, ...alive().map(c => c.era)), 5]], ['orbit', 'They came to visit', 'A rocket reaches your sky', 50, () => [G.sat || 0, 1]],
  ['gen20', 'Long family tree', 'Reach the 20th generation', 15, () => [people.reduce((m, p) => Math.max(m, p.gen), 0), 20]], ['adapt', 'What does not kill them', 'One people adapt in six ways', 20, () => [Math.max(0, ...alive().map(c => TECH.filter(t => t.ad && c.t[t.id]).length)), 6]],
  ['cold', 'Children of winter', 'A people of 20 or more inherit great tolerance for cold', 25, s => [Math.round((s.stat.gc || 0) * 100), 95]], ['snow', 'Survived the snowball', '50 people outlast 30 years of deep ice age', 25, s => [Math.floor(s.stat.snow || 0), 30]],
  ['peace', 'Peacemaker', 'End a war someone prayed about', 15, s => [s.stat.peace || 0, 1]], ['golden', 'Golden age', '30 years with four peoples and no war', 20, s => [Math.floor(s.stat.golden || 0), 30]], ['statue', 'Carved in stone', 'A hero is remembered with a statue', 10, s => [s.stat.statue || 0, 1]],
  ['slay', 'Giant killers', 'Your people bring down a beast', 25, s => [s.stat.slain || 0, 1]], ['defy', 'They said no', 'A sky shield breaks one of your meteors', 20, s => [s.stat.defy || 0, 1]], ['drown', 'Sunken city', 'The sea swallows a town', 12, s => [s.stat.drown || 0, 1]], ['end', 'And then, silence', 'Lose everyone after 200 have lived at once', 20, s => [s.peak >= 200 && !people.length ? 1 : 0, 1]],
];
function runDeeds() {
  const s = sg(), y = year(), dy = Math.max(0, y - (s.lastY ?? y)); s.lastY = y; s.peak = Math.max(s.peak, people.length);
  s.stat.snow = effTemp() <= -13 && people.length >= 50 ? (s.stat.snow || 0) + dy : 0; const A = alive(); s.stat.golden = A.length >= 4 && !A.some(c => Object.keys(c.war).length) ? (s.stat.golden || 0) + dy : 0;
  s.stat.gc = 0; for (const c of A) if (c.pop >= 20) { let n = 0, g = 0; for (const p of people) if (p.civ === c) { n++; g += p.g[0]; } if (n) s.stat.gc = Math.max(s.stat.gc, g / n); }
  for (const t of towns) if (t.dead && !t.sunk && wat[t.y * W + t.x] > 1.5) { t.sunk = 1; if (t.born < y - 1) s.stat.drown = 1; }
  for (const a of G.actors) if (a.k === 'part' && !s.stat.cross && people.some(p => a.hit && Math.hypot(p.x - a.x, p.y - a.y) < a.len && a.hit.has((p.y | 0) * W + (p.x | 0)))) s.stat.cross = 1;
  for (const d of DEEDS) if (!s.deeds[d[0]]) { const [v, m] = d[4](s); if (v >= m) { s.deeds[d[0]] = Math.floor(y); toast(`Deed done: ${d[1]}`, 'great'); log(`Your deed: ${d[1]}`, 'great'); believe(d[3]); snd('zap'); } }
}
function deedsCard() {
  const s = sg(), r = rankOf(s.belief), nx = RANKS[r + 1], n = DEEDS.filter(d => s.deeds[d[0]]).length;
  return `<h2>${RANKS[r][1]}</h2>${row('Belief', mt(nx ? s.belief - RANKS[r][0] : 1, nx ? nx[0] - RANKS[r][0] : 1))}<p>${nx ? `${Math.ceil(nx[0] - s.belief)} more to become ${nx[1].toLowerCase()}. Answer prayers and complete deeds.` : 'There is no higher name.'}</p><h2>The world acts on its own</h2><div class="acts">${['Never', 'Sometimes', 'Often'].map((f, i) => `<button class="b${s.fate === i ? ' on' : ''}" data-fate="${i}">${f}</button>`).join('')}</div><h2>Deeds, ${n} of ${DEEDS.length}</h2>` +
    DEEDS.slice().sort((a, b) => (s.deeds[a[0]] != null) - (s.deeds[b[0]] != null)).map(d => { const [v, m] = d[4](s), ok = s.deeds[d[0]] != null; return `<div class="deed${ok ? ' ok' : ''}"><b>${d[1]}</b><em>${ok ? 'Year ' + s.deeds[d[0]] : '+' + d[3]}</em><span>${d[2]}</span>${!ok && m > 1 ? mt(v, m) : ''}</div>`; }).join('');
}

/* ---------- heroes ---------- */
const HERO = { prophet: ['the Prophet', 'Prophet', 'Deepens faith and cools old hatreds'], sage: ['the Wise', 'Sage', 'Speeds up invention'], warlord: ['the Fierce', 'Warlord', 'Fights like three, and looks for a fight'], explorer: ['the Wanderer', 'Explorer', 'Leads settlers to new land'], healer: ['the Kind', 'Healer', 'Cures the sick around them'], slayer: ['Beastslayer', 'Beastslayer', 'Brought down a monster'] };
const heroName = p => p.hero ? `${p.name} ${HERO[p.hero.k][0]}` : p.name;
function makeHero(p, k, you) { if (!p || p.hp <= 0) return; const old = people.find(o => o.hero && o.civ === p.civ && o !== p); if (old && you) old.hero = null; p.hero = { k, since: year(), n: 0 }; p.hp = 100; p.sick = 0; log(you ? `You chose ${heroName(p)} of the ${p.civ.name}` : `${heroName(p)} has risen among the ${p.civ.name}`, 'hero', p.civ, p.x | 0, p.y | 0); }
function heroTick() { // ten times a year
  for (const p of people) {
    const h = p.hero; if (!h || p.hp <= 0) continue; const c = p.civ, t = p.town; p.hp = Math.min(130, p.hp + 3);
    if (h.k === 'prophet') { c.faith = Math.min(100, c.faith + .35); c.fear = Math.max(0, c.fear - .3); for (const o of civs) if (o !== c && !o.dead && c.rel[o.id] != null) o.rel[c.id] = c.rel[o.id] = Math.min(100, c.rel[o.id] + .5); }
    else if (h.k === 'sage') { if (c.cur) { c.rp += TID[c.cur].c * .006; } }
    else if (h.k === 'warlord') { for (const o of civs) if (o !== c && !o.dead && c.rel[o.id] != null && !c.war[o.id]) o.rel[c.id] = c.rel[o.id] = Math.max(-100, c.rel[o.id] - .7); if (Object.keys(c.war).length) p.job = 'fight'; }
    else if (h.k === 'explorer') { if (t.pop > 15 && !p.mig && year() - (h.go ?? -99) > 11 && rnd() < .05 && towns.filter(t => !t.dead).length < MAXT) { h.go = year(); if (sendOut(t, 7)) { const m = t.ppl.find(o => o.mig); if (m) { p.mig = m.mig; p.st = 0; p.car = ''; } h.n++; } } }
    else if (h.k === 'healer') { for (const o of t.ppl) if (o.sick && rnd() < .25) { o.sick = 0; o.imm = 1; h.n++; } }
  }
  if (rnd() < .35) for (const c of alive()) { if (c.pop < 24 || rnd() > .010 || people.some(p => p.civ === c && p.hero)) continue; const L = people.filter(p => p.civ === c && !p.mig && age(p) > 16 && age(p) < 30); if (!L.length) continue; const sick = L.some(p => p.sick), war = Object.keys(c.war).length; const k = sick ? 'healer' : war ? 'warlord' : ['prophet', 'sage', 'sage', 'explorer', 'warlord'][ri(5)], q = k === 'sage' ? 3 : k === 'warlord' ? 2 : 4; makeHero(L.sort((a, b) => b.g[q] - a.g[q])[0], k); }
}
function heroDied(p, why) {
  const h = p.hero, t = p.town, how = { 'old age': 'of old age', war: 'in battle', hunger: 'of hunger', cold: 'in the cold', heat: 'in the heat', plague: 'of plague', fire: 'in a fire', drowning: 'by drowning', sky: 'when the sky fell', quake: 'in an earthquake', storm: 'in a storm', lava: 'in lava', beast: 'facing a beast' }[why] || 'too soon', did = h.n ? { sage: '', explorer: `, who founded ${h.n} settlement${h.n > 1 ? 's' : ''}`, healer: `, who cured ${h.n}` }[h.k] || '' : '';
  log(`${heroName(p)}${did}, died ${how} at ${Math.floor(age(p))}`, 'hero', p.civ, p.x | 0, p.y | 0);
  if (!t.dead && year() - h.since > 4 && t.blds.filter(b => b.k === 'statue').length < 3) { const b = place(t, 'statue', 0); if (b) { b.who = heroName(p); sg().stat.statue = 1; } }
}

/* ---------- beasts and miracles, moved along by the physics clock ---------- */
function shotAt(a, r) { // everyone near fights back with whatever their age gives them
  let d = 0, last = null; for (const p of people) if (p.hp > 0 && Math.hypot(p.x - a.x, p.y - a.y) < r && adult(p)) { const e = p.civ.era; d += (.5 + e * e * .16) * (p.hero && (p.hero.k === 'warlord' || p.hero.k === 'slayer') ? 14 : 1); last = p.hero || !last ? p : last; if (rnd() < .3) { const n = 12; part(p.x, p.y, 3, (a.x - p.x) / n, (a.y - p.y) / n, (a.z || 8) / n, e >= 4 ? 0xff60e0ff : 0xffc8d8e0, n, 4); } } a.hp -= d; if (last) a.last = last; if (d) a.hit = 6; return d;
}
function slain(a, nm) { const p = a.last; sg().stat.slain = 1; const c = p && p.hp > 0 ? p.civ : null; log(c ? `${p.name} and the ${c.name} brought down the ${nm}` : `The ${nm} has fallen`, 'great', c, a.x | 0, a.y | 0); if (c) { c.fear = Math.max(0, c.fear - 40); if (!p.hero) makeHero(p, 'slayer'); } }
function prey(a) { let b = null, bs = 1e9; for (const t of towns) if (!t.dead && t !== a.skip) { const d = Math.hypot(t.x - a.x, t.y - a.y) - t.pop * 1.5; if (d < bs) { bs = d; b = t; } } return b; }
const BEAST = {
  dragon(a) {
    if (a.hp <= 0) { a.z -= .5; a.x += a.f * .3; if (rnd() < .5) part(a.x, a.y, a.z, 0, 0, .1, 0xff404048, 40, 1); if (a.z <= 0) { boom(a.x, a.y, 7, 2, { fire: .5, cause: 'beast' }); slain(a, 'dragon'); return true; } return false; }
    if (!a.to || a.to.dead || a.wait-- < 0) { a.skip = a.to; a.to = prey(a) || null; a.skip = null; a.wait = 900; if (a.t > 4200 || !a.to) a.go = 1; }
    const tx = a.go ? a.x + a.f * 50 : a.to.x + Math.cos(a.t * .012) * 34, ty = a.go ? a.y - 30 : a.to.y + Math.sin(a.t * .017) * 20, d = Math.hypot(tx - a.x, ty - a.y) || 1, v = Math.min(.75, d * .03); a.x += (tx - a.x) / d * v; a.y += (ty - a.y) / d * v; if (Math.abs(tx - a.x) > 4) a.f = tx > a.x ? 1 : -1; a.z = 17 + Math.sin(a.t * .08) * 2;
    if (a.go && (a.x < 6 || a.x > W - 6 || a.y < 24)) { log('The dragon flew beyond the edge of the world', 'good'); return true; } if (a.hit > 0) a.hit--;
    const near = !a.go && Math.hypot(a.to.x - a.x, a.to.y - a.y) < 48; a.breath = near && a.t % 170 < 60;
    if (a.breath) { for (let k = 0; k < 4; k++) { const r = 6 + rnd() * 20, X = a.x + a.f * r + (rnd() - .5) * r * .5 | 0, Y = a.y + (rnd() - .5) * r * .7 | 0; if (inW(X, Y) && rnd() < .5) ignite(Y * W + X, rnd() < .25); part(a.x + a.f * 9, a.y, a.z - 2, a.f * (.5 + rnd() * .7), (rnd() - .5) * .5, -.45, rnd() < .5 ? 0xff30a0ff : 0xff5adcff, 32, 2); } if (a.t % 20 === 0) { hurt(a.x + a.f * 16, a.y, 11, 11, 'beast'); wreck(a.x + a.f * 16, a.y, 9, 9, 'fire'); snd('dig'); } }
    if (a.t % 30 === 0) shotAt(a, 46); return false;
  },
  colossus(a) {
    if (a.hp <= 0) { for (let b = -26; b <= 26; b++) for (let c = -30; c <= 30; c++) { const X = a.x + c | 0, Y = a.y + b | 0, d = Math.hypot(c / 30, b / 26); if (d < 1 && inW(X, Y)) { const i = Y * W + X; setH(i, hgt[i] + (1 - d) * (1 - d) * 40 * (.8 + h2(X, Y) * .4)); if (d < .85) { S1[i * 4] = h2(X, Y) < .07 ? ORE : ROCK; S1[i * 4 + 1] = 0; if (tree[i]) setTree(i, 0); } } } wreck(a.x, a.y, 24, 999, 'beast'); touch(a.x, a.y, 32); G.shake = 12; snd('boom', 34); slain(a, 'colossus'); log('Where the colossus fell, a mountain stands', 'good', null, a.x | 0, a.y | 0); return true; }
    if (!a.to || a.to.dead || a.wait-- < 0) { a.skip = a.to; a.to = prey(a); a.skip = null; a.wait = 1600; if (a.t > 7000 || !a.to) { log('The colossus sat down and became a hill', 'good', null, a.x | 0, a.y | 0); a.hp = 0; a.last = null; return false; } }
    const d = Math.hypot(a.to.x - a.x, a.to.y - a.y) || 1; if (d > 12) { a.x += (a.to.x - a.x) / d * .17; a.y += (a.to.y - a.y) / d * .17; a.f = a.to.x > a.x ? 1 : -1; } if (a.hit > 0) a.hit--;
    if (a.t % 34 === 0) { const s = (a.t / 34) & 1 ? 4 : -4; disc(a.x + s, a.y, 4, (i, q) => { if (!bAt[i]) { setH(i, hgt[i] - .7 * (1 - q)); S1[i * 4 + 1] >>= 1; } if (tree[i]) setTree(i, 0); }); touch(a.x, a.y, 5); hurt(a.x + s, a.y, 6, 60, 'beast'); wreck(a.x + s, a.y, 6, 55, 'beast'); G.shake = Math.max(G.shake, 3); snd('rumble'); for (let k = 0; k < 9; k++) part(a.x + s, a.y, 1, (rnd() - .5) * .7, (rnd() - .5) * .4, .2 + rnd() * .3, 0xff607890, 30, 1); }
    if (a.t % 30 === 0) shotAt(a, 44); return false;
  },
  part(a) { if (!a.hit) a.hit = new Set(a.cells); const open = Math.min(1, a.t / 90); for (const i of a.cells) { if (wat[i] > 0) wat[i] = a.t > a.life - 1 ? wat[i] : wat[i] * (1 - open * .8) - .02 * open; if (wat[i] < .02) wat[i] = 0; fx[i] *= 1 - open; fy[i] *= 1 - open; S2[i * 4 + 1] = 0; } if (a.t % 3 === 0) for (const w of a.wk) wake(w[0], w[1]); return a.t > a.life; },
  eden(a) {
    const r = Math.min(62, a.t * .35), n = 260; for (let k = 0; k < n; k++) { const t = rnd() * 6.283, q = r * (1 - rnd() * .16), X = a.x + Math.cos(t) * q | 0, Y = a.y + Math.sin(t) * q * .82 | 0; if (!inW(X, Y)) continue; const i = Y * W + X, p = i * 4; if (wat[i] > 7 || bAt[i]) continue; if (hgt[i] < G.sea + 2.4) { hgt[i] = G.sea + 2.4 + h2(X, Y); wat[i] = 0; G.hDirty = true; } lava[i] = 0; S2[p] = S2[p] ? 1 : 0; S2[p + 1] = S2[p + 2] = S2[p + 3] = 0; S1[p + 2] = 0; if (S1[p] !== ORE && S1[p] !== PATH && S1[p] !== ROAD) S1[p] = SOIL; S1[p + 1] = 235; S1[p + 3] = 190; const g = gidx(X, Y); baseM[g] = Math.max(baseM[g], .72); dT[g] += clamp(19 - Tc[g], -4, 4) * .4; if (rnd() < .06) trySeed(i, X, Y, 2 + ri(2)); if (rnd() < .06) part(X, Y, 1, 0, 0, .25, 0xff90ffc0, 50, 2); }
    if (a.t % 25 === 0) { wake(a.x | 0, a.y | 0); if (a.t < 180) spawnAnimal(clamp(a.x + ri(40) - 20 | 0, 3, W - 4), clamp(a.y + ri(30) - 15 | 0, 3, H - 4)); } return a.t > 230;
  },
};
function partSea(x, y) { // the shortest way across, through the point you chose
  let b = null; for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = []; for (const g of [1, -1]) { let r = 0; while (r < 170) { const X = x + c * r * g | 0, Y = y + s * r * g | 0; if (!inW(X, Y)) { r = 999; break; } if (wat[Y * W + X] < .3) break; r++; } e.push(r); } const L = e[0] + e[1]; if (e[0] < 170 && e[1] < 170 && (!b || L < b.L)) b = { L, c, s, e }; }
  if (!b || b.L < 8) return false; const cells = [], wk = []; const S = new Set(); for (let r = -b.e[1] - 5; r <= b.e[0] + 5; r++) { const px = x + b.c * r, py = y + b.s * r; if (!(r & 7)) wk.push([clamp(px | 0, 0, W - 1), clamp(py | 0, 0, H - 1)]); for (let q = -4; q <= 4; q += .7) { const X = px - b.s * q | 0, Y = py + b.c * q | 0; if (inW(X, Y)) S.add(Y * W + X); } } cells.push(...S); G.actors.push({ k: 'part', x, y, t: 0, life: 2400, L: b.L, len: b.L, cells, wk }); return true;
}
function miracle(k, x, y) {
  x |= 0; y |= 0; const s = sg(); if (rankOf(s.belief) < NEED[k]) return;
  if (k === 'dragon' || k === 'colossus') { if (G.actors.filter(a => a.k === 'dragon' || a.k === 'colossus').length > 2) return toast('Three beasts are enough for one world'); G.actors.push(k === 'dragon' ? { k, x, y, z: 60, t: 0, hp: 900, f: 1, wait: 0 } : { k, x, y, z: 0, t: 0, hp: 2600, f: 1, wait: 0 }); log(k === 'dragon' ? 'You woke a dragon' : 'A colossus climbed out of the ground', 'war', null, x, y); toast(k === 'dragon' ? 'A dragon is awake' : 'The colossus walks', 'war', x, y); G.shake = 8; snd('rumble'); godAct(x, y, false, 90); }
  else if (k === 'sea') { if (wat[y * W + x] < 1) return toast('Click on water that lies between two shores'); if (!partSea(x, y)) return toast('The shores are too far apart here'); G.shake = 6; snd('boom', 20); log('You parted the sea', 'great', null, x, y); godAct(x, y, true, 110); }
  else if (k === 'eden') { G.actors.push({ k, x, y, t: 0 }); log('You planted a garden where you wished it', 'great', null, x, y); godAct(x, y, true, 70); snd('zap'); }
}
const BSP = {}; {
  const K = { r: '3f9c6a', R: '2b6f56', n: 'e6c877', o: 'ff9a3c', y: 'ffe27a', k: '2a2430', w: 'f4ead2' };
  const D = [['......r.............', '.....rr.............', '....rrR.............', '...rrRR.......k..k..', '...rrRRR......rrrr..', '..rrrRRRr....rryrrr.', '..rrRRrrrr..rrrrrrrw', 'r..rr.rrrrrrrrrrr.w.', 'rr..rrrrrrrrrrr.....', '.rrrrrnnnnnnrr......', '..rr..nnnnn.........', '.....R....R.........'],
    ['....................', '....................', '..............k..k..', '..............rrrr..', '.............rryrrr.', '............rrrrrrrw', 'r....RRRRr.rrrrrr.w.', 'rr.rrrRRRRrrrrr.....', '.rrrrrRRRRRrrr......', '..rr..nRRRRn........', '.......RRRR.........', '.......RRr..........', '......RR............', '......R.............']];
  BSP.dragon = D.map(a => { const P = new Pix(20, 14); a.forEach((r, y) => [...r].forEach((c, x) => { if (K[c]) P.p(x, y, c === 'y' ? hx(K[c], 253) : hx(K[c])); })); return P; });
  BSP.colossus = [0, 1].map(f => { const P = new Pix(19, 30), s = hx('9a968e'), d = hx('77747a'), m = hx('5d9a4a'); P.wall(4, 19 - f, 4, 11, d).wall(11, 18 + f, 4, 12 - f, d); if (f) P.r(4, 29, 4, 1, 0); P.wall(3, 8, 13, 12, s).wall(0, 9 + f, 4, 13, d).wall(15, 10 - f, 4, 13, s); P.wall(6, 0, 7, 8, s); P.r(7, 3, 2, 1, GLOW).r(10, 3, 2, 1, GLOW).r(8, 6, 3, 1, DK); P.r(3, 8, 13, 1, m).r(4, 9, 3, 1, m).r(12, 9, 2, 2, m).r(6, 0, 5, 1, m).p(15, 10, m).p(1, 9 + f, m).r(8, 12, 1, 5, mul(s, .7)).r(9, 14, 3, 1, mul(s, .7)); return P; });
}
const beastPix = (a, time) => BSP[a.k][a.k === 'dragon' ? (time * 4 | 0) & 1 : a.hp > 0 && (a.t / 34 | 0) & 1];
function drawBeast(a, time) {
  if (!BSP[a.k]) { if (a.k === 'eden') { const r = Math.min(62, a.t * .35); for (let k = 0; k < 60; k++) { const t = k / 60 * 6.283 + time * .4; dp(a.x + Math.cos(t) * r, a.y + Math.sin(t) * r * .82, k & 1 ? hx('c8ffb0', 253) : GLOW); } } return; }
  const P = beastPix(a, time), x = Math.round(a.x - P.w / 2), y = Math.round(a.y - (a.z || 0)); for (let k = -7; k <= 7; k++) for (let j = -1; j <= 1; j++) if (Math.abs(k) + Math.abs(j) * 3 < 9) dp(a.x + k, a.y + 1 + j, 0x68000000);
  for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) { const c = P.d[j * P.w + (a.f < 0 ? P.w - 1 - i : i)]; if (c) dp(x + i, y - P.h + 1 + j, a.hit > 4 ? hx('ffe0c8', 253) : c); }
  if (a.hp > 0) { const m = a.k === 'dragon' ? 900 : 2600; for (let i = 0; i < 16; i++) dp(a.x - 8 + i, y - P.h - 2, i / 16 < a.hp / m ? hx('ff5a48', 253) : hx('2a1418')); }
}

/* ---------- fate: things you did not do ---------- */
function fateTurn() {
  const T = towns.filter(t => !t.dead); if (people.length < 70 || !T.length) return; const t = T[ri(T.length)], a = rnd() * 6.283, d = 45 + rnd() * 60, x = clamp(t.x + Math.cos(a) * d | 0, 30, W - 30), y = clamp(t.y + Math.sin(a) * d | 0, 45, H - 30), wet = wat[y * W + x] > 1; const L = [];
  L.push(['A falling star lit the sky near ' + t.name, 'bad', () => meteor(x, y, 5 + rnd() * 4)], ['Storm clouds gather over ' + t.name, 'bad', () => storm(x, y, false)], ['A rich harvest fills the stores of ' + t.name, 'good', () => t.food += t.pop * 4], ['Great herds came grazing near ' + t.name, 'good', () => { for (let k = 0; k < 9; k++) spawnAnimal(x + ri(12) - 6, y + ri(8) - 4); }]);
  if (people.length > 160) L.push(['The ground shook near ' + t.name, 'bad', () => quake(x, y, .45)], ['Travellers brought a sickness to ' + t.name, 'bad', () => infect(t, 3)], ['A tornado is heading past ' + t.name, 'bad', () => tornado(x, y)]);
  if (Tc[gidx(t.x, t.y)] > 12) L.push(['Locusts were seen near ' + t.name, 'bad', () => locusts(x, y)]); else L.push(['A hard blizzard closes in on ' + t.name, 'bad', () => storm(x, y, true)]);
  if (!wet && alive().length < 9 && siteScore({ t: {}, st: { flood: 0 } }, x, y) > 0) L.push(['', 'good', () => { const c = seedTribe(x, y, 12); if (c) toast(`Strangers have arrived: the ${c.name}`, 'good', x, y); }]);
  if (!wet && people.length > 250 && rnd() < .3) L.push(['A volcano is waking near ' + t.name, 'bad', () => volcano(x, y)]);
  const e = L[ri(L.length)]; if (e[0]) { log(e[0], e[1], t.civ, x, y); toast(e[0], e[1], x, y); } e[2]();
}

/* ---------- the watching eye: a camera that finds the story ---------- */
let watching = false, wT = 0, wSeen = null;
function setWatch(v) { if (watching === v) return; watching = v; wT = 0; $('watchB').classList.toggle('on', v); $('watchB').setAttribute('aria-pressed', v); if (v) { follow = false; toast('Following the story. Drag the map to take over'); } }
$('watchB').onclick = e => { e.stopPropagation(); setWatch(!watching); };
function watch(dt) {
  wT -= dt; if (wT > 0) return; const b = G.actors.find(a => (a.k === 'dragon' || a.k === 'colossus') && a.hp > 0); if (b) { fly = { x: b.x, y: b.y - 8, z: 4 }; wT = 2.5; return; }
  const v = { great: 6, war: 5, hero: 4, adapt: 3, bad: 3, pray: 2, good: 1.5, tech: 1 }; let best = null, bs = 0; for (const c of chron.slice(0, 25)) { if (c === wSeen) break; const l = c.x != null ? c : c.c >= 0 && lead(civs[c.c]) ? { ...c, x: lead(civs[c.c]).x, y2: lead(civs[c.c]).y } : null; if (l && (v[c.kind] || 0) > bs) { bs = v[c.kind]; best = l; } } wSeen = chron[0] || null;
  if (best) { flyTo(best.x, best.y2, 4); wT = 7; return; } const h = people.filter(p => p.hero), p = h.length ? h[ri(h.length)] : people[ri(people.length)]; if (p) { flyTo(p.x, p.y, 5); wT = 6; }
}

/* ---------- glue ---------- */
let sT = 0;
function sagaUI(dt) {
  const s = sg(); if (watching) watch(dt); if (speed) { runPrayers(dt); s.nextP -= dt; s.nextF -= dt * s.fate; if (s.nextP <= 0) { newPrayer(); s.nextP = 45 + rnd() * 30; } if (s.nextF <= 0) { fateTurn(); s.nextF = 75 + rnd() * 60; } }
  sT += dt; if (sT > 1) { sT = 0; if (speed) runDeeds(); renderTray(); }
}
$('pane').addEventListener('click', e => { const b = e.target.closest('[data-hero],[data-fate],[data-smite]'); if (!b) return; const d = b.dataset; if (d.fate) sg().fate = +d.fate; else if (sel && sel.hp > 0) { if (d.hero) { makeHero(sel, d.hero, true); believe(1); } else { bolt(sel.x | 0, sel.y | 0); if (sel.hp > 0) kill(sel, 'storm'); } } renderPane(true); });
const heroActs = p => p.hero ? row('Known as', HERO[p.hero.k][1]) + `<p>${HERO[p.hero.k][2]}.</p>` : adult(p) ? `<h2>Choose them</h2><div class="acts">${['prophet', 'sage', 'warlord', 'explorer', 'healer'].map(k => `<button class="b" data-hero="${k}" title="${HERO[k][2]}">${HERO[k][1]}</button>`).join('')}<button class="b" data-smite="1">Smite</button></div>` : '';
