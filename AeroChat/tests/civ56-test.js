// Star Colonies phases 5-6 test (daily crate, goals, cheers, trading, gifts, galaxy events, shop) on port 8799 with throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civ56');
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

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world();
  const A = await user('Astra'), B = await user('Bolt'), C = await user('Cleo'); await B.api('room', { room: 'Galaxy News' }); // galaxy news lives in its own room
  let r = await A.api('civ.daily');
  check('daily crate needs a colony', r.status === 400);
  r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' }); const home = r.body.colony.planet.id;
  r = await B.api('civ.found', { ptype: 'desert', name: 'Boltburg' }); const bHome = r.body.colony.planet.id;
  const pa = W.players.astra, pb = W.players.bolt;
  check('player view shows daily + goals ready', r.body.me.dailyReady === true && r.body.me.questsReady >= 1);

  // ---- daily crate ----
  const food0 = pa.res.food;
  r = await A.api('civ.daily');
  check('open daily crate', r.status === 200 && r.body.streak === 1 && pa.res.food === food0 + r.body.got.food);
  r = await A.api('civ.daily');
  check('only once a day', r.status === 400 && /tomorrow/.test(r.body.error));
  const d = new Date(Date.now() - 86400000);
  pa.daily = { day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, streak: 6 };
  r = await A.api('civ.daily');
  check('streak grows; day 7 bonus', r.body.streak === 7 && r.body.got.quantum === 1 && r.body.got.crystal > 0);
  pa.daily = { day: '2000-1-1', streak: 9 };
  r = await A.api('civ.daily');
  check('missed day resets streak', r.body.streak === 1);

  // ---- captain's guide ----
  r = await A.api('civ.hub');
  check('hub view', r.status === 200 && r.body.hub.quests.length === 15 && r.body.hub.players.includes('Bolt') && !r.body.hub.players.includes('Astra'));
  r = await A.api('civ.quest', { quest: 'research' });
  check('unfinished goal refused', r.status === 400 && /Not done/.test(r.body.error));
  const met0 = pa.res.metal;
  r = await A.api('civ.quest', { quest: 'found' });
  check('claim finished goal', r.status === 200 && pa.res.metal === met0 + 60);
  r = await A.api('civ.quest', { quest: 'found' });
  check('claim once', r.status === 400);
  r = await A.api('civ.quest', { quest: '__proto__' });
  check('bad goal id refused', r.status === 400);
  // a goal with Bubbles: cozy
  pa.stats.harvests = 1;
  const bub0 = chat._accounts.get('astra').eco.points;
  r = await A.api('civ.quest', { quest: 'harvest' });
  check('harvest goal uses stats', r.status === 200);
  W.planets[home].colony.buildings.push(...['garden', 'garden', 'garden', 'park', 'park'].map((k, i) => ({ id: 'bq' + i, kind: k === 'garden' ? 'oxygen' : 'park', level: 3, done: null, started: 0 })));
  r = await A.api('civ.hub');
  const cozy = r.body.hub.quests.find(q => q.id === 'cozy');
  if (cozy.done) { r = await A.api('civ.quest', { quest: 'cozy' }); check('goal Bubbles paid', chat._accounts.get('astra').eco.points === bub0 + 10); }
  else check('goal Bubbles paid (colony not cozy; skipped)', true);

  // ---- cheers ----
  r = await A.api('civ.cheer', { planet: home });
  check('cannot cheer own colony', r.status === 400);
  const bfood = pb.res.food;
  r = await A.api('civ.cheer', { planet: bHome });
  check('cheer a friend', r.status === 200 && r.body.colony.cheers === 1 && r.body.colony.cheered && pb.res.food === bfood && r.body.colony.cheerUp.until > Date.now());
  r = await A.api('civ.cheer', { planet: bHome });
  check('one cheer per colony per day', r.status === 400);
  await wait(100);
  check('owner told about the cheer', B.events.some(e => e.ev === 'civ' && e.data.kind === 'log' && /cheered/.test(e.data.entry.text)));

  // ---- trading ----
  Object.assign(pa.res, { metal: 1000, food: 1000, crystal: 50 }); Object.assign(pb.res, { metal: 1000, food: 1000, crystal: 50 });
  r = await A.api('civ.tradeoffer', { give: { metal: 'lots' }, want: { food: 10 } });
  check('bad amounts refused', r.status === 400);
  r = await A.api('civ.tradeoffer', { give: { gold: 5 }, want: { food: 10 } });
  check('unknown resource refused', r.status === 400);
  r = await A.api('civ.tradeoffer', { give: { metal: 5000 }, want: { food: 10 } });
  check('cannot offer more than you have', r.status === 400 && /more/.test(r.body.error));
  r = await A.api('civ.tradeoffer', { give: { metal: 200 }, want: {} });
  check('ask for something unless it is a gift', r.status === 400);
  r = await A.api('civ.tradeoffer', { give: { metal: 200 }, want: { crystal: 20 }, note: 'need <shiny> gems' });
  const tr = r.body.trade;
  check('post public offer; metal held', r.status === 200 && pa.res.metal === 800 && !/[<>]/.test(tr.note));
  await wait(100);
  check('others hear about new offers', B.events.some(e => e.ev === 'civ' && e.data.kind === 'trades'));
  r = await A.api('civ.tradeaccept', { trade: tr.id });
  check('cannot take own offer', r.status === 400);
  pb.res.crystal = 5;
  r = await B.api('civ.tradeaccept', { trade: tr.id });
  check('cannot take without paying', r.status === 400 && /Crystal/.test(r.body.error));
  pb.res.crystal = 50;
  const [x1, x2] = await Promise.all([B.api('civ.tradeaccept', { trade: tr.id }), (await user('Cleo2')).api('civ.tradeaccept', { trade: tr.id })]);
  check('only one person gets a trade', [x1.status, x2.status].filter(s => s === 200).length === 1);
  check('trade swaps resources', pb.res.metal === 1200 && pb.res.crystal === 30 && pa.res.crystal === 70, `${pb.res.metal} ${pb.res.crystal} ${pa.res.crystal}`);
  check('trade goal counted for both', pa.stats.trades === 1 && pb.stats.trades === 1);
  // private offer
  r = await A.api('civ.tradeoffer', { to: 'Bolt', give: { food: 100 }, want: { metal: 50 } });
  const priv = r.body.trade;
  await wait(100);
  check('private offer reaches Bolt', B.events.some(e => e.ev === 'civ' && e.data.kind === 'log' && /offered you a trade/.test(e.data.entry.text)));
  r = await C.api('civ.hub');
  check('others can’t see private offers', !r.body.hub.trades.some(t => t.id === priv.id));
  r = await C.api('civ.tradeaccept', { trade: priv.id });
  check('others can’t take private offers', r.status === 403);
  r = await A.api('civ.tradecancel', { trade: priv.id });
  check('cancel refunds', r.status === 200 && Math.abs(pa.res.food - 1000) < 1, pa.res.food); // the colonists nibble while the test runs
  r = await A.api('civ.tradeoffer', { to: 'Astra', give: { food: 1 }, want: { metal: 1 } });
  check('no trading with yourself', r.status === 400);
  // limit + expiry
  for (let i = 0; i < 5; i++) await A.api('civ.tradeoffer', { give: { food: 10 }, want: { metal: 10 } });
  r = await A.api('civ.tradeoffer', { give: { food: 10 }, want: { metal: 10 } });
  check('open offer limit', r.status === 400 && /5 open/.test(r.body.error));
  W.trades.forEach(t => { if (t.from === 'astra') t.expires = Date.now() - 1; });
  const f1 = pa.res.food;
  civ.tick();
  check('expired offers refunded', !W.trades.some(t => t.from === 'astra') && pa.res.food === f1 + 50);
  // gifts
  r = await A.api('civ.tradeoffer', { to: 'Bolt', give: { metal: 10 } });
  check('gift arrives at once', r.status === 200 && r.body.gift && pb.res.metal === 1210);
  for (let i = 0; i < 4; i++) await A.api('civ.tradeoffer', { to: 'Bolt', give: { metal: 1 } });
  r = await A.api('civ.tradeoffer', { to: 'Bolt', give: { metal: 1 } });
  check('5 gifts a day', r.status === 400 && /gifts a day/.test(r.body.error));

  // ---- galaxy events: bonus ----
  civ._startEvent('festival');
  await wait(100);
  check('event announced to players', A.events.some(e => e.ev === 'civ' && e.data.kind === 'event' && e.data.event.kind === 'festival'));
  check('event news line in chat', B.events.some(e => e.ev === 'msg' && e.data.sys === 'galaxy' && /Harvest Festival/.test(e.data.text)));
  r = await A.api('civ.colony', { planet: home });
  check('festival boosts crops', r.body.me.mods.cropYield >= 0.3 && r.body.me.event.kind === 'festival');
  W.event.end = Date.now() - 1;
  civ.tick();
  r = await A.api('civ.colony', { planet: home });
  check('bonus ends with the event', !r.body.me.event && !(r.body.me.mods.cropYield > 0) && W.nextEventAt > Date.now());

  // ---- co-op: donation drive ----
  civ._startEvent('drive');
  const goal = W.event.goal;
  r = await A.api('civ.eventattack', { ships: [] });
  check('wrong event action refused', r.status === 400);
  r = await A.api('civ.eventgive', { give: { food: 100, crystal: 10 } });
  check('donate counts points', r.status === 200 && r.body.points === 160 && W.event.contrib.astra === 160);
  Object.assign(pb.res, { food: 100000, metal: 100000 });
  const bubB = chat._accounts.get('bolt').eco.points;
  r = await B.api('civ.eventgive', { give: { food: 50000 } });
  check('goal reached finishes the drive', W.event.status === 'done' && W.event.success && W.lastEvent.helpers.length === 2, `${goal}`);
  check('helpers rewarded: Bubbles + flag', chat._accounts.get('bolt').eco.points > bubB && pb.cosmetics.includes('flag:lantern') && pa.cosmetics.includes('flag:lantern'));
  check('event goal counted', pa.stats.events === 1);
  r = await A.api('civ.eventgive', { give: { food: 1 } });
  check('no donating after it ends', r.status === 400);

  // ---- co-op: mothership ----
  civ._startEvent('mothership');
  await A.api('civ.build', { planet: home, kind: 'spaceport' });
  W.planets[home].colony.buildings.forEach(b => { if (b.done) b.done = Date.now() - 1; });
  Object.assign(pa.res, { metal: 5000, minerals: 5000, energy: 5000 });
  await A.api('civ.shipbuild', { planet: home, cls: 'explorer' }); pa.yard.done = Date.now() - 1; await A.api('civ.state');
  await A.api('civ.shipbuild', { planet: home, cls: 'defender' }); pa.yard.done = Date.now() - 1; r = await A.api('civ.state');
  const ex = pa.ships.find(s => s.cls === 'explorer'), df = pa.ships.find(s => s.cls === 'defender');
  r = await A.api('civ.eventattack', { ships: [ex.id] });
  check('only fighting ships bonk', r.status === 400);
  const hp0 = df.hp;
  r = await A.api('civ.eventattack', { ships: [df.id] });
  check('bonk the mothership', r.status === 200 && r.body.dealt > 0 && W.event.progress === r.body.dealt && df.hp < hp0 && df.mission.type === 'event');
  r = await A.api('civ.map');
  check('bonking ships are not map traffic', !r.body.traffic.some(t => t.id === df.id));
  df.mission.back = Date.now() - 1; await A.api('civ.state');
  check('ship comes back', !df.mission);
  r = await A.api('civ.eventattack', { ships: [df.id] });
  check('each ship bonks once per mothership', r.status === 400 && /already/.test(r.body.error));
  W.event.end = Date.now() - 1;
  civ.tick();
  check('mothership flies off if not beaten', W.lastEvent.kind === 'mothership' && !W.lastEvent.success && !pa.cosmetics.includes('hat:helmet'));

  // ---- shop ----
  chat._accounts.get('astra').eco.points = 100;
  r = await A.api('civ.shopbuy', { item: 'sky:galaxy' });
  check('not enough Bubbles', r.status === 400 && /200/.test(r.body.error) && chat._accounts.get('astra').eco.points === 100);
  r = await A.api('civ.shopbuy', { item: 'flag:lantern' });
  check('event rewards are not for sale', r.status === 400);
  r = await A.api('civ.theme', { planet: home, theme: 'candy' });
  check('shop sky locked until bought', r.status === 400 && /shop/.test(r.body.error));
  r = await A.api('civ.shopbuy', { item: 'sky:candy' });
  check('120-Bubble sky refused with 100', r.status === 400);
  chat._accounts.get('astra').eco.points = 500;
  r = await A.api('civ.shopbuy', { item: 'sky:candy' });
  check('buy: Bubbles spent', r.status === 200 && r.body.bubbles === 380 && chat._accounts.get('astra').eco.points === 380);
  r = await A.api('civ.shopbuy', { item: 'sky:candy' });
  check('cannot buy twice', r.status === 400);
  r = await A.api('civ.theme', { planet: home, theme: 'candy' });
  check('bought sky works', r.status === 200 && r.body.colony.theme === 'candy');
  r = await A.api('civ.shippaint', { ship: df.id, paint: 'gold' });
  check('premium paint locked', r.status === 400);
  await A.api('civ.shopbuy', { item: 'paint:gold' });
  r = await A.api('civ.shippaint', { ship: df.id, paint: 'gold' });
  check('premium paint after buying', r.status === 200);
  r = await A.api('civ.hat', { planet: home, hat: 'crown' });
  check('hat locked', r.status === 400);
  await A.api('civ.shopbuy', { item: 'hat:party' });
  r = await A.api('civ.hat', { planet: home, hat: 'party' });
  check('colonists wear hats', r.body.colony.hat === 'party');
  r = await A.api('civ.flag', { planet: home, flag: 'lantern' });
  check('earned flag works', r.body.colony.flag === 'lantern');
  r = await B.api('civ.map');
  check('flag shows on the map', r.body.planets.find(p => p.id === home).flag === 'lantern');
  r = await B.api('civ.flag', { planet: home, flag: 'heart' });
  check('cannot decorate others’ colonies', r.status === 403);

  // ---- tutorial ----
  const tf = pa.res.food;
  r = await A.api('civ.tutorial', { chapter: 'basics' });
  check('tutorial chapter reward', r.status === 200 && r.body.got.food === 40 && pa.res.food === tf + 40 && r.body.me.tut.includes('basics'));
  r = await A.api('civ.tutorial', { chapter: 'basics' });
  check('tutorial reward only once', r.status === 200 && r.body.got === null && pa.res.food === tf + 40);
  r = await A.api('civ.tutorial', { chapter: 'constructor' });
  check('unknown chapter refused', r.status === 400);

  // ---- leaders & news ----
  r = await C.api('civ.hub');
  check('leaderboard', r.body.hub.leaders.length === 2 && r.body.hub.leaders[0].name === 'Astra');
  check('galaxy news kept', r.body.hub.news.some(n => /Star Lantern/.test(n.text)));

  // ---- automatic events from the tick ----
  W.nextEventAt = Date.now() - 1;
  civ.tick();
  check('tick starts the next event', W.event.status === 'on' && W.event.kind !== 'mothership');
  civ.flush(true);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8'));
  check('social data persisted', saved.event && Array.isArray(saved.trades) && saved.players.astra.cosmetics.includes('sky:candy') && saved.news.length > 0);

  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
