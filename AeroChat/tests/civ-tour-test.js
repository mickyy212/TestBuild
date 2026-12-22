// Star Colonies tourist ships test (Stage D) on port 8793 with throwaway data.
process.env.PORT = '8793';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civtour');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: '127.0.0.1', port: 8793, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.end(JSON.stringify(body));
});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function user(name) {
  const r0 = await post('/login', { name, password: 'pw1234', create: true });
  const s = r0.body.session;
  http.get({ host: '127.0.0.1', port: 8793, path: '/events?s=' + s }, res => res.on('data', () => {})); // a live session needs its event stream
  await wait(250);
  return { s, api: (type, data = {}) => post('/api', { s, type, ...data }) };
}


(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world(), C0 = civ._cfg, T = C0.lightStage >= 34 ? { ...C0.tour, paidTrips: C0.tourTrips34 } : C0.tour; // stage 34: 6 paid holidays a day
  const A = await user('Astra'), B = await user('Bolt');
  let r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' }); const ah = r.body.colony.planet.id;
  r = await B.api('civ.found', { ptype: 'ocean', name: 'Boltburg' }); const bh = r.body.colony.planet.id;
  const pa = W.players.astra, pb = W.players.bolt, ca = W.planets[ah].colony;
  r = await A.api('civ.state', { static: true });
  check('Tourist Liner is a ship class + tour CFG sent', r.body.static.SHIPS.tourist && r.body.static.SHIPS.tourist.tour && r.body.static.CFG.tour.seats === T.seats);
  const mk = (p, key, at, cls) => { const s = { id: 's' + (++p.nextShip), cls, name: cls + ' ' + p.nextShip, lvl: 1, hp: 50, hpT: Date.now(), at, owner: key, mission: null, paint: 'aqua' }; p.ships.push(s); return s; };
  const ex = mk(pa, 'astra', ah, 'explorer'), liner = mk(pa, 'astra', ah, 'tourist');
  r = await A.api('civ.send', { ship: ex.id, mission: 'tour', planet: bh });
  check('only a Tourist Liner can tour', r.status === 400, JSON.stringify(r.body));
  r = await A.api('civ.send', { ship: liner.id, mission: 'tour', planet: ah });
  check('cannot tour your own colony', r.status === 400);
  ca.pop = 2.5;
  r = await A.api('civ.send', { ship: liner.id, mission: 'tour', planet: bh });
  check('needs more than keepHome colonists', r.status === 400, JSON.stringify(r.body));
  ca.pop = 10; // exactly full: more than there is room for gets trimmed, but not within the same millisecond
  r = await A.api('civ.send', { ship: liner.id, mission: 'tour', planet: bh });
  check('tour leaves with up to seats colonists', r.status === 200 && r.body.tourists === T.seats && liner.mission.type === 'tour', JSON.stringify(r.body));
  check('colonists leave home', ca.pop <= 10 - T.seats + 0.05 && ca.pop >= 1, ca.pop);
  r = await A.api('civ.send', { ship: liner.id, mission: 'tour', planet: bh });
  check('busy ship refused', r.status === 400);
  const am0 = pa.res.money, bm0 = pb.res.money;
  liner.mission.arrive = Date.now() - 1;
  await B.api('civ.state');
  await A.api('civ.state');
  const ms = liner.mission;
  check('arrived and fares paid (at least the base fare: from stage 24 a holiday follows what the host colony makes)', ms.arrived && pa.res.money - am0 >= T.seats * T.farePer && pa.res.money - am0 === ms.fare, [pa.res.money - am0, ms.fare]);
  check('host earns tourist spending', pb.res.money >= bm0 + T.seats * T.spendPer && ms.spend > 0, pb.res.money - bm0);
  check('host log line', pb.log.some(l => /tourists from Astra/.test(l.text)));
  r = await B.api('civ.colony', { planet: bh });
  const tv = r.body && (r.body.colony || r.body).tourists;
  check('host colony view shows the tourists', Array.isArray(tv) && tv[0] && tv[0].n === T.seats && tv[0].owner === 'Astra', JSON.stringify(tv));
  const popHome = ca.pop;
  ms.back = Date.now() - 1; ms.leave = Date.now() - 2;
  await A.api('civ.state');
  check('tourists come home, ship docked', !liner.mission && Math.abs(ca.pop - (popHome + T.seats)) < 0.5, ca.pop + ' was ' + popHome);
  // daily caps
  pa.tourPay = { day: 'x', trips: 0 }; pa.tourPay.day = Object.values(W.players)[0].tourPay ? pa.tourPay.day : pa.tourPay.day;
  const today = (await A.api('civ.state')) && pa.tourPay && pa.tourPay.day;
  pa.tourPay = { day: new Date().getFullYear() + '-' + (new Date().getMonth() + 1) + '-' + new Date().getDate(), trips: T.paidTrips };
  ca.pop = 10; // exactly full: more than there is room for gets trimmed, but not within the same millisecond
  r = await A.api('civ.send', { ship: liner.id, mission: 'tour', planet: bh });
  const am1 = pa.res.money; liner.mission.arrive = Date.now() - 1; await A.api('civ.state');
  check('no fares past the daily paid trips', pa.res.money === am1, pa.res.money - am1);
  // colony gone while away: tourists lost, no crash
  liner.mission.back = Date.now() - 1; liner.mission.leave = Date.now() - 2; liner.mission.home = 'nope';
  r = await A.api('civ.state');
  check('home gone: ship still lands', r.status === 200 && !liner.mission);
  // fighting ships fly to any known world and guard friends there
  const def = mk(pa, 'astra', ah, 'defender'), ex2 = mk(pa, 'astra', ah, 'explorer');
  r = await A.api('civ.send', { ship: ex2.id, mission: 'station', planet: bh });
  check('non-fighting ships still only station at home', r.status === 400, JSON.stringify(r.body));
  const unknown = Object.values(W.planets).find(p => !p.explored && !p.colony);
  r = await A.api('civ.send', { ship: def.id, mission: 'station', planet: unknown.id });
  check('undiscovered world refused', r.status === 400, JSON.stringify(r.body));
  r = await A.api('civ.send', { ship: def.id, mission: 'station', planet: bh });
  check('defender flies to a friend colony', r.status === 200 && def.mission && def.mission.type === 'station', JSON.stringify(r.body));
  def.mission.arrive = Date.now() - 1; await A.api('civ.state');
  check('defender parked at the friend colony', def.at === bh && !def.mission);
  const inv = civ._spawn(bh, 'blob'); inv.hitAt = Date.now() - 1;
  await B.api('civ.state');
  const rep = (pb.reports || [])[0] || {};
  check('parked defender joins the friend battle', JSON.stringify(rep).includes(def.name), JSON.stringify(rep).slice(0, 300));
  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(fails ? fails + ' FAILED' : 'ALL ' + results.length + ' PASSED');
  fs.rmSync(DATA, { recursive: true, force: true });
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
