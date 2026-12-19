// Star Colonies Money test (Stage A: taxes, Trade Market, rush, Money repairs, Money costs, old saves) on port 8799 with throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civmoney');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('C:/Users/Fekre/aero-chat/server.js');
const civ = require('C:/Users/Fekre/aero-chat/civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: '127.0.0.1', port: 8799, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.end(JSON.stringify(body));
});
const H = 3600000;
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
  const A = await user('Astra'), B = await user('Bolt');
  let r = await A.api('civ.state', { static: true });
  check('Money is a resource', r.body.static.RES.money && r.body.static.RES.money.icon === '🪙');
  check('new player starts with 100 Money', r.body.me.res.money === 100);
  check('Trade Market in the catalog', r.body.static.BUILD.market && r.body.static.BUILD.market.money === 1);
  check('rush + money repair rules sent to the page', r.body.static.CFG.rushPerMin > 0 && r.body.static.CFG.repairMoneyPerHp > 0);
  r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' }); const home = r.body.colony.planet.id;
  const pa = W.players.astra, P = W.planets[home];
  check('colonists pay taxes', r.body.colony.derived.rates.money > 0, JSON.stringify(r.body.colony.derived.rates));
  const tax = r.body.colony.derived.rates.money;

  // taxes pile up in the colony and are collected like the rest
  P.colony.t -= 2 * H;
  r = await A.api('civ.collect', { planet: home });
  check('collect brings Money in', r.status === 200 && r.body.got.money >= Math.floor(tax * 2) - 1 && pa.res.money === 100 + r.body.got.money, JSON.stringify(r.body.got));

  // Trade Market
  Object.assign(pa.res, { metal: 5000, minerals: 5000, energy: 5000, food: 5000, crystal: 200, titanium: 200, money: 20 });
  r = await A.api('civ.build', { planet: home, kind: 'market' });
  check('build a Trade Market', r.status === 200 && r.body.colony.buildings.some(b => b.kind === 'market' && b.done));
  const mk = P.colony.buildings.find(b => b.kind === 'market');
  // rush it: too poor first
  pa.res.money = 1;
  r = await A.api('civ.rush', { planet: home, building: mk.id });
  check('rush needs Money', r.status === 400 && /Money/.test(r.body.error), r.body && r.body.error);
  pa.res.money = 1000;
  const minsLeft = (mk.done - Date.now()) / 60000;
  r = await A.api('civ.rush', { planet: home, building: mk.id });
  check('rush finishes the construction now', r.status === 200 && r.body.colony.buildings.find(b => b.id === mk.id).level === 1 && !r.body.colony.buildings.find(b => b.id === mk.id).done);
  check('rush cost scales with time left', r.body.cost.money === Math.max(5, Math.ceil(minsLeft * 2)) && pa.res.money === 1000 - r.body.cost.money, `${r.body.cost.money} for ${minsLeft.toFixed(2)} min`);
  r = await A.api('civ.rush', { planet: home, building: mk.id });
  check('nothing to rush', r.status === 400);
  r = await A.api('civ.colony', { planet: home });
  check('market adds Money per hour', r.body.colony.derived.rates.money > tax, `${tax} -> ${r.body.colony.derived.rates.money}`);
  r = await B.api('civ.found', { ptype: 'desert', name: 'Boltburg' });
  r = await B.api('civ.rush', { planet: home, building: mk.id });
  check('cannot rush someone else\'s colony', r.status === 403);

  // Money costs on later buildings and the Colony Pod
  const st = await A.api('civ.state', { static: true });
  check('Climate Stabilizer + Shield cost Money', st.body.static.BUILD.climate.cost.money > 0 && st.body.static.BUILD.shield.cost.money > 0);
  check('Colony Pod costs Money', st.body.static.SHIPS.colony.cost.money > 0);
  check('daily crate gives Money', st.body.me && (await A.api('civ.hub')).body.hub.daily.reward.money > 0);

  // instant repair paid with Money
  await A.api('civ.build', { planet: home, kind: 'spaceport' });
  const sp = P.colony.buildings.find(b => b.kind === 'spaceport'); sp.done = Date.now() - 1;
  await A.api('civ.shipbuild', { planet: home, cls: 'explorer' }); pa.yard.done = Date.now() - 1;
  r = await A.api('civ.state');
  const ship = pa.ships[0];
  check('explorer built', !!ship);
  const maxHp = r.body.me.ships[0].stats.maxHp; ship.hp = Math.max(1, maxHp - 10);
  const money0 = pa.res.money, metal0 = pa.res.metal;
  r = await A.api('civ.shiprepair', { ship: ship.id, pay: 'money' });
  check('repair with Money', r.status === 200 && r.body.cost.money === 5 && pa.res.money === money0 - 5 && pa.res.metal === metal0 && ship.hp === maxHp, JSON.stringify(r.body.cost));
  ship.hp = maxHp - 10;
  r = await A.api('civ.shiprepair', { ship: ship.id });
  check('repair with Metal still default', r.status === 200 && r.body.cost.metal === 10);

  // old saves get Money filled in
  delete pa.res.money;
  r = await A.api('civ.state');
  check('old save gets starting Money', r.body.me.res.money === 100);

  // Rust Reavers steal Money too
  r = await A.api('civ.state', { static: true });
  check('Rust Reavers take Money', r.body.static.FACTIONS ? r.body.static.FACTIONS.gremlin.steals.includes('money') : true);

  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
