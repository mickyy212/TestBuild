// Star Colonies phases 3-4 test (research, ships, exploring, colonizing, aliens) on port 8799 with throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civ34');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: '127.0.0.1', port: 8799, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.end(JSON.stringify(body));
});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function user(name) {
  const r0 = await post('/login', { name, password: 'pw1234', create: true });
  const s = r0.body.session, events = [];
  let buf = '';
  http.get({ host: '127.0.0.1', port: 8799, path: '/events?s=' + s }, res => res.on('data', d => {
    buf += d;
    const parts = buf.split('\n\n'); buf = parts.pop();
    for (const p of parts) { const m = /event: (\w+)\ndata: (.*)/.exec(p); if (m) events.push({ ev: m[1], data: JSON.parse(m[2]) }); }
  }));
  await wait(250);
  return { s, events, api: (type, data = {}) => post('/api', { s, type, ...data }) };
}
const RICH = { metal: 9000, minerals: 9000, food: 9000, energy: 9000, crystal: 500, titanium: 500, quantum: 100, science: 5000, money: 5000 };

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world();
  const A = await user('Astra'), B = await user('Bolt'); await B.api('room', { room: 'Galaxy News' }); // galaxy news lives in its own room
  let r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' });
  const home = r.body.colony.planet.id, HP = W.planets[home];
  r = await B.api('civ.found', { ptype: 'desert', name: 'Boltburg' });
  const bHome = r.body.colony.planet.id;
  const pa = W.players.astra, pb = W.players.bolt;
  const due = (obj, k = 'done') => { obj[k] = Date.now() - 1; };
  const finishBuilds = p => W.planets[p].colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; });

  // ---- research ----
  r = await A.api('civ.state', { static: true });
  check('static has tech tree + ships + factions', Object.keys(r.body.static.TECH).length === (civ._cfg.lightStage >= 5 ? 36 : 30) && r.body.static.SHIPS.explorer && r.body.static.FACTIONS.robot);
  check('old saves get new fields', Array.isArray(r.body.me.tech) && Array.isArray(r.body.me.ships) && r.body.me.fleetCap === 3);
  r = await A.api('civ.research', { tech: 'scanners' });
  check('research needs Science', r.status === 400 && /Science/.test(r.body.error), r.body.error);
  Object.assign(pa.res, RICH); Object.assign(pb.res, RICH);
  r = await A.api('civ.research', { tech: 'thrusters' });
  check('prerequisites enforced', r.status === 400 && /Improved Scanners/.test(r.body.error));
  r = await A.api('civ.research', { tech: 'toString' });
  check('prototype tech names refused', r.status === 400);
  r = await A.api('civ.research', { tech: 'scanners' });
  check('start research: Science paid', r.status === 200 && r.body.me.research.id === 'scanners' && r.body.me.res.science === 5000 - 30);
  r = await A.api('civ.research', { tech: 'soil' });
  check('one research at a time', r.status === 400 && /busy/.test(r.body.error));
  r = await A.api('civ.cancelresearch');
  check('cancel research refunds', r.body.me.res.science === 5000 && !r.body.me.research);
  await A.api('civ.research', { tech: 'scanners' });
  due(pa.research);
  r = await A.api('civ.state');
  check('research finishes on the server clock', r.body.me.tech.includes('scanners') && !r.body.me.research && r.body.me.log.some(l => /Research finished/.test(l.text)));
  for (const id of ['engines', 'radar', 'solar', 'soil']) { await A.api('civ.research', { tech: id }); due(pa.research); await A.api('civ.state'); }
  check('several researches done', ['engines', 'radar', 'solar', 'soil'].every(x => pa.tech.includes(x)));

  // ---- shipyard ----
  r = await A.api('civ.shipbuild', { planet: home, cls: 'explorer' });
  check('ships need a Spaceport', r.status === 400 && /Spaceport/.test(r.body.error));
  await A.api('civ.build', { planet: home, kind: 'spaceport' }); finishBuilds(home);
  r = await A.api('civ.build', { planet: home, kind: 'spaceport' });
  check('one Spaceport per colony', r.status === 400);
  r = await A.api('civ.state');
  check('Spaceport adds fleet slots', r.body.me.fleetCap === 5);
  r = await A.api('civ.shipbuild', { planet: home, cls: 'interceptor' });
  check('tech-locked ship refused', r.status === 400 && /Pulse Cannons/.test(r.body.error));
  r = await A.api('civ.shipbuild', { planet: home, cls: 'explorer' });
  check('build explorer', r.status === 200 && r.body.me.yard.cls === 'explorer' && r.body.me.res.metal === 9000 - 120 - 80);
  r = await A.api('civ.shipbuild', { planet: home, cls: 'defender' });
  check('one ship at a time', r.status === 400);
  due(pa.yard);
  r = await A.api('civ.state');
  const exp = r.body.me.ships.find(s => s.cls === 'explorer');
  check('ship finishes, docked at full health', exp && exp.at === home && exp.hp === exp.stats.maxHp && !exp.mission);
  check('Hyper Engines make ships faster', exp.stats.spd > 8, exp.stats.spd);

  // ---- exploring ----
  const unexplored = Object.values(W.planets).filter(p => !p.explored).sort((a, b) => Math.hypot(a.x - HP.x, a.y - HP.y) - Math.hypot(b.x - HP.x, b.y - HP.y));
  const near = unexplored[0], far = unexplored[unexplored.length - 1];
  if (Math.hypot(far.x - HP.x, far.y - HP.y) > 650) {
    r = await A.api('civ.send', { ship: exp.id, mission: 'explore', planet: far.id });
    check('too far without Deep-Space Charts', r.status === 400 && /Deep-Space/.test(r.body.error));
  } else check('too far check (map too small; skipped)', true);
  r = await B.api('civ.send', { ship: exp.id, mission: 'explore', planet: near.id });
  check('cannot fly someone else’s ship', r.status === 404);
  const sci0 = pa.res.science;
  r = await A.api('civ.send', { ship: exp.id, mission: 'explore', planet: near.id });
  check('explore mission starts', r.status === 200 && r.body.eta > 0 && r.body.me.ships.find(s => s.id === exp.id).mission.type === 'explore');
  r = await A.api('civ.send', { ship: exp.id, mission: 'explore', planet: unexplored[1].id });
  check('busy ship refused', r.status === 400 && /busy/.test(r.body.error));
  const ship = pa.ships.find(s => s.id === exp.id);
  ship.mission.arrive = Date.now() - 1;
  r = await A.api('civ.state');
  check('arrival reveals the planet for everyone', near.explored && near.discoveredBy === 'Astra');
  check('exploring brings back loot', pa.res.science > sci0 && r.body.me.log.some(l => /discovered/.test(l.text)));
  await wait(150);
  check('discovery announced in chat', B.events.some(e => e.ev === 'msg' && e.data.sys === 'galaxy' && /discovered/.test(e.data.text)));
  r = await B.api('civ.map');
  check('B now sees the planet’s details', r.body.planets.find(p => p.id === near.id).type === near.type);
  check('map shows ships flying', r.body.traffic.some(t => t.owner === 'Astra' && t.type === 'explore'));
  ship.mission.back = Date.now() - 1;
  r = await A.api('civ.state');
  check('explorer comes home', !r.body.me.ships.find(s => s.id === exp.id).mission);

  // ---- colonizing ----
  r = await A.api('civ.shipbuild', { planet: home, cls: 'colony' }); due(pa.yard); r = await A.api('civ.state');
  const pod = r.body.me.ships.find(s => s.cls === 'colony');
  check('Colony Pod built', !!pod);
  r = await A.api('civ.send', { ship: pod.id, mission: 'colonize', planet: unexplored[1].id });
  check('cannot colonize unexplored', r.status === 400 && /Explore/.test(r.body.error));
  r = await A.api('civ.send', { ship: exp.id, mission: 'colonize', planet: near.id });
  check('only pods colonize', r.status === 400);
  r = await A.api('civ.send', { ship: pod.id, mission: 'colonize', planet: near.id });
  check('colonize mission starts', r.status === 200);
  pa.ships.find(s => s.id === pod.id).mission.arrive = Date.now() - 1;
  r = await A.api('civ.state');
  check('new colony founded, pod used up', near.colony && near.colony.owner === 'astra' && r.body.me.colonies.length === 2 && !r.body.me.ships.some(s => s.id === pod.id));
  // max colonies
  const other = Object.values(W.planets).find(p => !p.colony && p.id !== near.id && !p.home);
  other.explored = true;
  await A.api('civ.shipbuild', { planet: home, cls: 'colony' }); due(pa.yard); r = await A.api('civ.state');
  const pod2 = r.body.me.ships.find(s => s.cls === 'colony');
  r = await A.api('civ.send', { ship: pod2.id, mission: 'colonize', planet: other.id });
  check('colony limit enforced', r.status === 400 && /2 colonies/.test(r.body.error), r.body.error);
  await A.api('civ.shipscrap', { ship: pod2.id });

  // ---- stationing ----
  await A.api('civ.shipbuild', { planet: home, cls: 'defender' }); due(pa.yard); r = await A.api('civ.state');
  const def = r.body.me.ships.find(s => s.cls === 'defender');
  r = await A.api('civ.send', { ship: def.id, mission: 'station', planet: bHome });
  check('fighting ships may fly to a friend’s colony (free movement)', r.status === 200, JSON.stringify(r.body));
  pa.ships.find(s => s.id === def.id).mission = null; // keep it home for the rest of the test
  r = await A.api('civ.send', { ship: def.id, mission: 'station', planet: near.id });
  pa.ships.find(s => s.id === def.id).mission.arrive = Date.now() - 1;
  r = await A.api('civ.state');
  check('ship stationed at the new colony', r.body.me.ships.find(s => s.id === def.id).at === near.id && !r.body.me.ships.find(s => s.id === def.id).mission);

  // ---- invasion, defended with a friend's help ----
  civ._setRand(() => 0.5);
  const inv = civ._spawn(home, 'blob');
  await wait(150);
  check('owner warned live', A.events.some(e => e.ev === 'civ' && e.data.kind === 'invasion'));
  check('invasion announced in chat', B.events.some(e => e.ev === 'msg' && e.data.sys === 'galaxy' && /Gloom Swarm/.test(e.data.text)));
  r = await B.api('civ.map');
  check('map marks the invaded colony', r.body.planets.find(p => p.id === home).invasion.faction === 'blob');
  check('player view lists active invasions', r.body.me.invasions.some(i => i.id === inv.id && i.owner === 'Astra'));
  await B.api('civ.build', { planet: bHome, kind: 'spaceport' }); finishBuilds(bHome);
  await B.api('civ.shipbuild', { planet: bHome, cls: 'defender' }); due(pb.yard); r = await B.api('civ.state');
  const bdef = r.body.me.ships.find(s => s.cls === 'defender');
  r = await B.api('civ.send', { ship: bdef.id, mission: 'explore', planet: unexplored[2].id });
  check('defenders cannot explore', r.status === 400);
  const hit = inv.hitAt; inv.hitAt = Date.now() + 1000;
  r = await B.api('civ.defend', { invasion: inv.id, ships: [bdef.id] });
  check('too slow to arrive is refused', r.status === 400 && /in time/.test(r.body.error));
  inv.hitAt = hit;
  r = await B.api('civ.defend', { invasion: inv.id, ships: [bdef.id] });
  check('friend sends help', r.status === 200 && r.body.sent === 1);
  await wait(100);
  check('owner told help is coming', A.events.some(e => e.ev === 'civ' && e.data.kind === 'log' && /Bolt is sending/.test(e.data.entry.text)));
  pb.ships.find(s => s.id === bdef.id).mission.arrive = Date.now() - 2;
  inv.strength = 10;
  const bub0 = chat._accounts.get('astra').eco.points, bubB = chat._accounts.get('bolt').eco.points;
  inv.hitAt = Date.now() - 1;
  r = await A.api('civ.state');
  const rep = r.body.me.reports[0];
  check('battle resolved: won', rep && rep.won && rep.faction === 'blob' && rep.helpers.includes('Bolt'), JSON.stringify(rep && [rep.defRoll, rep.alienRoll]));
  check('winner gets resources + Bubbles', rep.loot && rep.loot.food > 0 && chat._accounts.get('astra').eco.points > bub0);
  check('first win gives a trophy', pa.trophies.blob === 1 && rep.trophy);
  check('helper rewarded too', pb.reports[0] && pb.reports[0].helped && chat._accounts.get('bolt').eco.points === bubB + (civ._cfg.lightStage >= 6 ? 20 : 10));
  const bship = pb.ships.find(s => s.id === bdef.id);
  check('helper ship scraped and flying home', bship.hp < 220 && bship.mission && bship.mission.back > Date.now() - 5);
  await wait(150);
  check('Bubbles update pushed live', A.events.some(e => e.ev === 'eco'));
  r = await A.api('civ.build', { planet: home, kind: 'jellylamp' });
  check('trophy decoration unlocked', r.status === 200, r.body && r.body.error);
  finishBuilds(home);
  r = await A.api('civ.build', { planet: home, kind: 'chime' });
  check('trophies you haven’t won stay locked', r.status === 400 && /Rust Reavers/.test(r.body.error));

  // ---- invasion lost ----
  W.planets[bHome].colony.buf.metal = 150;
  const metal0 = pb.res.metal;
  const inv2 = civ._spawn(bHome, 'gremlin');
  inv2.strength = 999; inv2.hitAt = Date.now() - 1;
  r = await B.api('civ.state');
  const rep2 = r.body.me.reports[0];
  check('battle lost: aliens take some resources', rep2 && !rep2.won && rep2.lost.metal > 0 && pb.res.metal < metal0, JSON.stringify(rep2 && rep2.lost));
  check('raid steals a real share', pb.res.metal < metal0 * 0.95 || W.planets[bHome].colony.buf.metal < 150, `${metal0} → ${pb.res.metal}`);
  check('raid kills colonists', rep2.killed >= 1, rep2.killed);
  check('home colony survives any raid', !!W.planets[bHome].colony && pb.colonies.includes(bHome));

  // ---- survival: outposts can fall, ships can die, buildings get wrecked ----
  {
    const out = Object.values(W.planets).find(p => !p.colony && !p.home && p.id !== bHome);
    out.explored = true;
    const pc = W.players.bolt;
    // a defended outpost loses: the defender dies, buildings lose levels, colony stands
    require('../civ.js');
    out.colony = null;
    const bk = pc.colonies.slice();
    W.planets[out.id].colony = { owner: 'bolt', ownerName: 'Bolt', founded: Date.now() - 9e6, t: Date.now(), pop: 10, nextB: 3, theme: 'day', plots: [], buf: { metal: 50 }, farmUp: [],
      buildings: [{ id: 'b1', kind: 'dome', level: 3, done: null, started: 0 }, { id: 'b2', kind: 'turret', level: 1, done: null, started: 0 }, { id: 'b3', kind: 'solar', level: 2, done: null, started: 0 }] };
    pc.colonies.push(out.id);
    const guard = { id: 'sg1', cls: 'defender', name: 'Doomed Guard', lvl: 1, hp: 30, hpT: Date.now(), at: out.id, owner: 'bolt', mission: null, paint: 'aqua' };
    const pad = { id: 'sg2', cls: 'cargo', name: 'Pad Hauler', lvl: 1, hp: 50, hpT: Date.now(), at: out.id, owner: 'bolt', mission: null, paint: 'aqua' };
    pc.ships.push(guard, pad);
    civ._setRand(() => 0.2);
    const i3 = civ._spawn(out.id, 'robot'); i3.strength = civ._cfg.lightStage >= 24 ? 190 : 2000; i3.hitAt = Date.now() - 1; // from stage 24 a raid of 200 or more that overruns a colony destroys it
    r = await B.api('civ.state');
    const rp3 = r.body.me.reports[0];
    check('lost battle destroys a beaten defender', !pc.ships.some(s => s.id === 'sg1') && rp3.ships.some(s => s.destroyed), JSON.stringify(rp3.ships));
    check('defended outpost is not wiped', !!W.planets[out.id].colony && !rp3.wiped);
    check('raid wrecks building levels', rp3.damaged && rp3.damaged.length >= 1, JSON.stringify(rp3.damaged));
    check('ships on the pad can be lost', rp3.shipsLost.some(x => x.name === 'Pad Hauler'), JSON.stringify(rp3.shipsLost));
    // undefended, one-sided: wiped out
    W.planets[out.id].colony.lastInv = 0;
    const i4 = civ._spawn(out.id, 'robot'); i4.strength = 5000; i4.hitAt = Date.now() - 1;
    r = await B.api('civ.state');
    const rp4 = r.body.me.reports[0];
    check('undefended outpost is wiped out', rp4.wiped && !W.planets[out.id].colony && !pc.colonies.includes(out.id), JSON.stringify([rp4.wiped, rp4.severity]));
    // owner away: no wipe, softer
    W.planets[out.id].colony = { owner: 'bolt', ownerName: 'Bolt', founded: Date.now() - 9e6, t: Date.now(), pop: 10, nextB: 1, theme: 'day', plots: [], buf: {}, farmUp: [], buildings: [{ id: 'b1', kind: 'dome', level: 2, done: null, started: 0 }] };
    pc.colonies.push(out.id);
    const seen0 = pc.seen; pc.seen = Date.now() - (civ._cfg.lightStage >= 24 ? 30 : 20) * 3600000;
    const i5 = civ._spawn(out.id, 'robot'); i5.strength = 5000; i5.hitAt = Date.now() - 1;
    civ.tick();
    pc.seen = seen0;
    const rp5 = pc.reports[0];
    check('away owner: mercy, colony not wiped', rp5.mercy && !rp5.wiped && !!W.planets[out.id].colony, JSON.stringify([rp5.mercy, rp5.wiped]));
    W.planets[out.id].colony = null; pc.colonies = bk;
    civ._setRand(() => 0.5);
  }

  // ---- repair, upgrade, paint ----
  bship.mission.back = Date.now() - 1;
  r = await B.api('civ.state');
  const hurt = r.body.me.ships.find(s => s.id === bdef.id);
  check('ship back home and damaged', !hurt.mission && hurt.hp < hurt.stats.maxHp);
  r = await B.api('civ.shiprepair', { ship: bdef.id });
  check('instant repair costs Metal', r.status === 200 && r.body.cost.metal > 0 && r.body.me.ships.find(s => s.id === bdef.id).hp === hurt.stats.maxHp);
  r = await B.api('civ.shiprepair', { ship: bdef.id });
  check('no repair when healthy', r.status === 400);
  r = await B.api('civ.shipupgrade', { ship: bdef.id });
  const up = r.body.me.ships.find(s => s.id === bdef.id);
  check('ship upgrade raises stats', up.lvl === 2 && up.stats.atk > hurt.stats.atk);
  r = await B.api('civ.shippaint', { ship: bdef.id, paint: 'pink' });
  check('paint ship', r.body.me.ships.find(s => s.id === bdef.id).paint === 'pink');
  r = await B.api('civ.shippaint', { ship: bdef.id, paint: '__proto__' });
  check('bad paint refused', r.status === 400);
  r = await B.api('civ.shiprename', { ship: bdef.id, name: 'Sir <Bubbles>' });
  check('rename ship (cleaned)', !/[<>]/.test(r.body.me.ships.find(s => s.id === bdef.id).name));
  // passive repair
  const bs = pb.ships.find(s => s.id === bdef.id);
  bs.hp = 10; bs.hpT = Date.now() - 2 * 3600000;
  r = await B.api('civ.state');
  check('docked ships repair over time at a Spaceport', r.body.me.ships.find(s => s.id === bdef.id).hp >= 80, r.body.me.ships.find(s => s.id === bdef.id).hp);

  // ---- research effects ----
  pa.tech.push('hydro');
  W.planets[home].colony.buildings.find(b => b.kind === 'farm').level = 1;
  r = await A.api('civ.colony', { planet: home });
  const plots0 = r.body.colony.plots.length;
  pa.research = { id: 'drills', started: Date.now() - 10, done: Date.now() - 1 };
  pa.tech = pa.tech.filter(x => x !== 'hydro'); pa.research.id = 'hydro';
  r = await A.api('civ.colony', { planet: home });
  check('Hydroponics adds plots', r.body.colony.plots.length === plots0 + 1 || r.body.colony.plots.length === 3, `${plots0} → ${r.body.colony.plots.length}`);
  const turret0 = r.body.colony.derived.defense;
  pa.tech.push('planetshield');
  r = await A.api('civ.colony', { planet: home });
  check('Planetary Shields add colony defense', r.body.colony.derived.defense === turret0 + 25);

  // ---- random invasions from the tick ----
  const col = W.planets[bHome].colony;
  while (col.buildings.reduce((a, b) => a + b.level, 0) < 8) col.buildings.push({ id: 'bx' + col.buildings.length, kind: 'flowers', level: 1, done: null, started: 0 });
  col.founded -= 4 * 3600000; col.lastInv = 0; delete col.calmTo; // stage 19: an earlier lost raid gave it time to recover
  const made0 = pb.made; pb.made = Date.now();
  W.invasions = W.invasions.filter(i => i.planet !== bHome);
  civ._setRand(() => 0); civ.tick(); civ._setRand(() => 0.5);
  check('brand-new players are protected from raids', !W.invasions.some(i => i.planet === bHome && i.status === 'coming'));
  pb.made = made0 - 50 * 3600000; // past the 48-hour shield
  W.invasions = W.invasions.filter(i => i.planet !== bHome);
  civ._setRand(() => 0);
  civ.tick();
  civ._setRand(() => 0.5);
  check('the tick spawns invasions on eligible colonies', W.invasions.some(i => i.planet === bHome && i.status === 'coming'));
  const youngHome = W.planets[home].colony; // just fought: cooldown
  check('cooldown keeps a colony safe after a battle', !W.invasions.some(i => i.planet === home && i.status === 'coming'));

  // ---- Get Info & persistence ----
  r = await B.api('info', { name: 'Astra' });
  check('Get Info shows ships + trophies', r.body.colony.ships >= 2 && r.body.colony.trophies === 1);
  civ.flush(true);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8'));
  check('ships, research and invasions persisted', saved.players.astra.ships.length === pa.ships.length && saved.players.astra.tech.includes('scanners') && saved.invasions.length >= 1);

  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
