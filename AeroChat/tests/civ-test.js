// Star Colonies test (phases 1-2) on port 8799 with throwaway data. Never touches the live chat.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civ');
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
const get = p => new Promise(resolve => http.get({ host: '127.0.0.1', port: 8799, path: p }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve({ status: res.statusCode, body: d })); }));
const H = 3600000;

async function user(name) {
  const r0 = await post('/login', { name, password: 'pw1234', create: true });
  const s = r0.body.session;
  const events = [];
  let buf = '';
  http.get({ host: '127.0.0.1', port: 8799, path: '/events?s=' + s }, res => res.on('data', d => {
    buf += d;
    let m; const re = /event: (\w+)\ndata: (.*)\n\n/g;
    while ((m = re.exec(buf))) events.push({ ev: m[1], data: JSON.parse(m[2]) });
    buf = buf.slice(buf.lastIndexOf('\n\n') + 2);
  }));
  await new Promise(r => setTimeout(r, 250));
  return { s, events, api: (type, data = {}) => post('/api', { s, type, ...data }) };
}

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world();
  const A = await user('Astra'), B = await user('Bolt');

  // ---- Phase 1: world, resources, founding ----
  check('world generated', W.systems.length === 9 && Object.keys(W.planets).length === 36);
  check('world saved to world.json', await new Promise(r => setTimeout(() => r(fs.existsSync(path.join(DATA, 'world.json'))), 1300)));
  let r = await A.api('civ.state', { static: true });
  check('state has static catalogs', r.status === 200 && r.body.static.BUILD.dome && r.body.static.CROPS.carrot && r.body.static.PTYPES.lush);
  check('new player gets starting resources', r.body.me.res.metal === 160 && r.body.me.res.food === 120 && r.body.me.home === null);
  r = await A.api('civ.found', { ptype: 'volcanic', name: 'Nope' });
  check('frontier types not allowed as home', r.status === 400);
  r = await A.api('civ.found', { ptype: 'lush', name: 'Astra <b>Home</b>' });
  check('found home colony', r.status === 200 && r.body.colony.own && r.body.colony.buildings.length === 4, r.body && r.body.error);
  const home = r.body.colony.planet.id; W.planets[home].habBase = 20; // not left to chance: with the pet's +2 a lucky home starts out Settled
  check('planet name cleaned', !/[<>]/.test(r.body.colony.planet.name), r.body.colony.planet.name);
  check('home has metal + minerals', ['metal', 'minerals'].every(x => r.body.colony.planet.deposits.some(d => d.res === x)));
  check('starter farm gives 2 plots', r.body.colony.plots.length === 2);
  r = await A.api('civ.found', { ptype: 'ocean' });
  check('only one home', r.status === 400);
  r = await B.api('civ.found', { ptype: 'ocean', name: 'Wave' });
  const bHome = r.body.colony.planet.id;
  r = await A.api('civ.map');
  const mine = r.body.planets.find(p => p.id === home), theirs = r.body.planets.find(p => p.id === bHome), unexplored = r.body.planets.find(p => !p.home);
  check('map shows own + others colonies', mine.mine && theirs.owner === 'Bolt' && !theirs.mine);
  check('unexplored planets hide details', unexplored && !unexplored.explored && unexplored.type === undefined && unexplored.deposits === undefined);

  // ---- Phase 2: building ----
  r = await A.api('civ.build', { planet: bHome, kind: 'dome' });
  check('cannot build on someone else’s colony', r.status === 403);
  r = await A.api('civ.build', { planet: home, kind: 'lab' });
  check('tier-locked building refused', r.status === 400 && /Settled/.test(r.body.error), r.body.error);
  r = await A.api('civ.build', { planet: home, kind: 'dome' });
  const res0 = r.body.me.res;
  check('build a dome: cost paid', r.status === 200 && res0.food === 80 && res0.metal === 100, JSON.stringify(res0));
  const dome2 = r.body.colony.buildings.find(b => b.level === 0);
  check('under construction with server timer', dome2 && dome2.done > Date.now());
  r = await A.api('civ.build', { planet: home, kind: 'solar' });
  check('one builder at a time', r.status === 400 && /busy/.test(r.body.error));
  r = await A.api('civ.upgrade', { planet: home, building: dome2.id });
  check('cannot upgrade while building', r.status === 400);
  r = await A.api('civ.cancel', { planet: home, building: dome2.id });
  check('cancel refunds in full', r.body.me.res.food === 120 && r.body.me.res.metal === 160 && r.body.colony.buildings.length === 4);
  r = await A.api('civ.build', { planet: home, kind: 'dome' });
  const dId = r.body.colony.buildings.find(b => b.level === 0).id;

  // fast-forward: pretend the construction was due an hour ago
  const P = W.planets[home];
  P.colony.buildings.find(b => b.id === dId).done = Date.now() - 1;
  r = await A.api('civ.colony', { planet: home });
  const built = r.body.colony.buildings.find(b => b.id === dId);
  check('construction finishes from server clock', built.level === 1 && !built.done);
  check('dome raises housing', r.body.colony.derived.housing === (civ._cfg.lightStage >= 24 ? 18 : 4 + 12), // stage 24: 15% more room on a Lush world
    r.body.colony.derived.housing);
  check('finish is logged', r.body.me.log.some(l => /Habitat Dome finished/.test(l.text)));

  // ---- production & idempotent collect ----
  P.colony.t -= 2 * H; // two hours of production
  r = await A.api('civ.colony', { planet: home });
  const buf = r.body.colony.buf;
  check('production accumulates while away', buf.energy > 10 && (buf.metal > 10 || buf.minerals > 10), JSON.stringify(buf));
  check('population grew', r.body.colony.pop > 4, r.body.colony.pop);
  const before = { ...r.body.me.res };
  const [c1, c2] = await Promise.all([A.api('civ.collect', { planet: home }), A.api('civ.collect', { planet: home })]);
  const total = k => (c1.body.got[k] || 0) + (c2.body.got[k] || 0);
  check('collect twice at once pays once', total('energy') === Math.floor(buf.energy) && c2.body.me.res.energy === before.energy + Math.floor(buf.energy), JSON.stringify([c1.body.got, c2.body.got]));
  r = await A.api('civ.collect', { planet: home });
  check('collecting again gives nothing new', !r.body.got.energy || r.body.got.energy <= 1, JSON.stringify(r.body.got));
  P.colony.t -= 500 * H;
  r = await A.api('civ.colony', { planet: home });
  check('storage cap holds production', Object.values(r.body.colony.buf).every(v => v <= 200), JSON.stringify(r.body.colony.buf));
  await A.api('civ.collect', { planet: home });

  // ---- farming ----
  r = await A.api('civ.plant', { planet: home, plot: 0, crop: 'corn' });
  check('locked seed refused', r.status === 400 && /level 2/.test(r.body.error), r.body.error);
  r = await A.api('civ.plant', { planet: home, plot: 0, crop: 'kelp' });
  check('ocean-only crop refused on lush', r.status === 400 && /Ocean|sells/.test(r.body.error));
  r = await A.api('civ.plant', { planet: home, plot: 'all', crop: 'carrot' });
  check('plant all', r.body.planted === 2 && r.body.colony.plots.every(p => p.crop === 'carrot'));
  r = await A.api('civ.harvest', { planet: home, plot: 'all' });
  check('cannot harvest early', r.status === 400);
  P.colony.plots.forEach(p => { p.ready = Date.now() - 1; });
  const food0 = (await A.api('civ.state')).body.me.res.food;
  const [h1, h2] = await Promise.all([A.api('civ.harvest', { planet: home, plot: 'all' }), A.api('civ.harvest', { planet: home, plot: 'all' })]);
  const okH = [h1, h2].filter(x => x.status === 200);
  check('harvest pays once even if sent twice', okH.length === 1 && okH[0].body.harvested === 2);
  const gotFood = okH[0].body.got.food;
  check('lush likes carrots: yield boosted', gotFood >= 2 * Math.round(24 * 1.3 * 1.5) - 2, gotFood);
  const food1 = okH[0].body.me.res.food; // colonists may eat a fraction between the two reads when the PC is busy
  check('food added', food1 <= food0 + gotFood + 1e-6 && food1 > food0 + gotFood - 1, JSON.stringify([food0, gotFood, food1]));
  check('plots empty after harvest', okH[0].body.colony.plots.every(p => !p.crop));

  // farm upgrade + auto replant
  P.colony.buildings.find(b => b.kind === 'farm').level = 3; // as if upgraded
  r = await A.api('civ.colony', { planet: home });
  W.players.astra.res.metal = 5000; W.players.astra.res.energy = 5000; W.players.astra.res.crystal = 50; W.players.astra.res.minerals = 5000; W.players.astra.res.food = 5000;
  r = await A.api('civ.farmup', { planet: home, up: 'replant' });
  check('buy auto-replanter', r.status === 200 && r.body.colony.farmUp.includes('replant'), r.body && r.body.error);
  r = await A.api('civ.farmup', { planet: home, up: 'replant' });
  check('no double upgrade', r.status === 400);
  // the farm level was changed by hand; plots follow on the next farm finish, so sync by building another level
  const farmB = P.colony.buildings.find(b => b.kind === 'farm');
  r = await A.api('civ.upgrade', { planet: home, building: farmB.id });
  check('upgrade costs scale', r.status === 200, r.body && r.body.error);
  farmB.done = Date.now() - 1;
  r = await A.api('civ.colony', { planet: home });
  check('farm level 4 → 8 plots', r.body.colony.plots.length === 8, r.body.colony.plots.length);
  r = await A.api('civ.plant', { planet: home, plot: 'all', crop: 'wheat' });
  P.colony.plots.forEach(p => { if (p.crop) p.ready = Date.now() - 1; });
  r = await A.api('civ.harvest', { planet: home, plot: 'all' });
  check('auto-replanter replants', r.body.replanted === 8 && r.body.colony.plots.every(p => p.crop === 'wheat' && p.ready > Date.now()));
  check('wheat gives minerals too', r.body.got.minerals > 0);

  // ---- mining ----
  const mineB = P.colony.buildings.find(b => b.kind === 'mine');
  const rareIdx = P.deposits.findIndex(d => ['crystal', 'titanium', 'quantum', 'alientech'].includes(d.res));
  if (rareIdx >= 0) {
    r = await A.api('civ.mine', { planet: home, building: mineB.id, deposit: rareIdx });
    check('rare deposit needs a better mine', r.status === 400 && /level/.test(r.body.error), r.body.error);
  } else check('rare deposit needs a better mine (no rare deposit here; skipped)', true);
  const mIdx = P.deposits.findIndex(d => d.res === 'minerals');
  r = await A.api('civ.mine', { planet: home, building: mineB.id, deposit: mIdx });
  check('retarget mine', r.status === 200 && r.body.colony.derived.rates.minerals > 0, JSON.stringify(r.body.colony.derived.rates));

  // ---- habitability ----
  const hab0 = r.body.colony.derived.habTotal;
  const kinds = ['oxygen', 'water', 'storage'];
  for (const k of kinds) {
    r = await A.api('civ.build', { planet: home, kind: k });
    P.colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; });
  }
  r = await A.api('civ.colony', { planet: home });
  check('buildings raise habitability', r.body.colony.derived.habTotal > hab0, `${hab0} → ${r.body.colony.derived.habTotal}`);
  check('habitability ≥ 40 unlocks Settled', r.body.colony.derived.habTotal < 40 || r.body.colony.derived.tier >= 1);
  check('power shortage lowers efficiency', (() => { const d = r.body.colony.derived; return d.demand <= d.supply ? d.powerEff === 1 : d.powerEff < 1; })(), JSON.stringify([r.body.colony.derived.supply, r.body.colony.derived.demand]));
  r = await A.api('civ.theme', { planet: home, theme: 'starry' });
  check('sky themes locked by tier', r.status === 400);

  // ---- social & safety ----
  r = await B.api('civ.colony', { planet: home });
  check('visitor sees colony, not its stockpile', r.status === 200 && !r.body.colony.own && r.body.colony.buf === undefined && r.body.colony.owner === 'Astra');
  r = await B.api('civ.collect', { planet: home });
  check('visitor cannot collect', r.status === 403);
  r = await B.api('civ.harvest', { planet: home, plot: 'all' });
  check('visitor cannot harvest', r.status === 403);
  r = await A.api('info', { name: 'Bolt' });
  check('Get Info shows colony summary', r.body.colony && r.body.colony.name === 'Wave' && r.body.colony.type === 'ocean');
  r = await A.api('civ.nope');
  check('unknown civ request refused', r.status === 400);
  r = await A.api('civ.build', { planet: home, kind: '__proto__' });
  check('prototype names refused', r.status === 400);
  r = await get('/civ-ui.js');
  check('page script served', r.status === 200 && r.body.length > 1000);

  // notifications from the tick
  P.colony.plots.forEach(p => { if (p.crop) p.ready = Date.now() - 1; });
  P.colony.notifiedReady = 0;
  civ.tick();
  await new Promise(res => setTimeout(res, 200));
  check('crop-ready alert sent live', A.events.some(e => e.ev === 'civ' && e.data.kind === 'crops'));
  check('alerts only go to the owner', !B.events.some(e => e.ev === 'civ' && e.data.kind === 'crops'));

  // persistence
  civ.flush(true);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8'));
  check('colony persisted', saved.planets[home].colony.buildings.length === P.colony.buildings.length && saved.players.astra.home === home);

  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
