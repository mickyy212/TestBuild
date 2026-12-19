// Star Colonies President test (Stage B: default president, dress up, buy outfits with Money, bad input, old saves) on port 8799 with throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civpres');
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
const wait = ms => new Promise(r => setTimeout(r, ms));
async function user(name) {
  const r0 = await post('/login', { name, password: 'pw1234', create: true });
  const s = r0.body.session;
  http.get({ host: '127.0.0.1', port: 8799, path: '/events?s=' + s }, res => res.on('data', () => {})); // a live session needs its event stream
  await wait(250);
  return { s, api: (type, data = {}) => post('/api', { s, type, ...data }) };
}

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world();
  const A = await user('Astra'), B = await user('Bolt');
  let r = await A.api('civ.state', { static: true });
  if (!r.body || !r.body.static) { console.log(r); process.exit(1); }
  const S = r.body.static.PRES;
  check('president parts + prices sent to the page', S && S.parts.suit === 8 && S.prices.hat[4] === 150);
  const pageParts = fs.readFileSync(path.join(__dirname, '..', 'public', 'pres.js'), 'utf8').match(/const PARTS = \{([^}]*)\}/)[1];
  check('pres.js has the same parts', /suit: 8/.test(pageParts) && /hat: 8/.test(pageParts) && /acc: 6/.test(pageParts) && /hair: 6/.test(pageParts), pageParts);
  const p0 = r.body.me.pres;
  check('new player has a president', p0 && Number.isInteger(p0.skin) && p0.suit === 0 && p0.hat === 0 && Array.isArray(p0.owned) && p0.owned.length === 0, JSON.stringify(p0));
  const rb = await B.api('civ.state', {});
  check('presidents differ by name', JSON.stringify(rb.body.me.pres) !== JSON.stringify(p0));

  // free changes
  r = await A.api('civ.pres', { set: { skin: 3, hair: 2, hairC: 5, suitC: 7, suit: 1, hat: 1 } });
  check('free parts can be set', r.status === 200 && r.body.me.pres.skin === 3 && r.body.me.pres.suit === 1 && r.body.me.pres.hat === 1, JSON.stringify(r.body));
  r = await A.api('civ.pres', { set: { hat: 4 } });
  check('paid hat refused before buying', r.status === 400);
  r = await A.api('civ.pres', { set: { suit: 99 } });
  check('out-of-range part refused', r.status === 400);
  r = await A.api('civ.pres', { set: { skin: 'x' } });
  check('non-number part refused', r.status === 400);
  r = await A.api('civ.pres', { set: { skin: 1.5 } });
  check('fraction part refused', r.status === 400);

  // buying
  const pa = W.players.astra;
  pa.res.money = 100;
  r = await A.api('civ.presbuy', { item: 'hat:4' });
  check('crown too dear with 100 Money', r.status === 400 && pa.res.money === 100);
  r = await A.api('civ.presbuy', { item: 'hat:2' });
  check('top hat bought for 40', r.status === 200 && r.body.me.res.money === 60 && r.body.me.pres.hat === 2 && r.body.me.pres.owned.includes('hat:2'), JSON.stringify(r.body));
  r = await A.api('civ.presbuy', { item: 'hat:2' });
  check('cannot buy twice', r.status === 400 && pa.res.money === 60);
  r = await A.api('civ.presbuy', { item: 'hat:0' });
  check('free items are not sold', r.status === 400);
  r = await A.api('civ.presbuy', { item: 'skin:2' });
  check('colours are not sold', r.status === 400);
  r = await A.api('civ.presbuy', { item: 'hat:42' });
  check('unknown item refused', r.status === 400);
  r = await A.api('civ.presbuy', { item: 'constructor:0' });
  check('prototype key refused', r.status === 400 && /sale/.test(r.body.error));
  r = await A.api('civ.pres', { set: { hat: 1 } });
  r = await A.api('civ.pres', { set: { hat: 2 } });
  check('owned hat can be put back on', r.status === 200 && r.body.me.pres.hat === 2);

  // shows in the colony view, for visitors too
  r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' }); const home = r.body.colony.planet.id;
  check('colony view carries the owner president', r.body.colony.ownerPres && r.body.colony.ownerPres.hat === 2 && !('owned' in r.body.colony.ownerPres));
  r = await B.api('civ.colony', { planet: home });
  check('visitor sees the owner president', r.status === 200 && r.body.colony.ownerPres.hat === 2 && r.body.colony.ownerPres.skin === 3);

  // old saves: a player without pres gets one
  delete W.players.bolt.pres;
  r = await B.api('civ.state', {});
  check('old save gets a president', r.body.me.pres && r.body.me.pres.suit === 0 && Array.isArray(r.body.me.pres.owned));
  // a broken saved part falls back
  W.players.bolt.pres.hat = 77;
  r = await B.api('civ.state', {});
  check('broken saved part falls back to 0', r.body.me.pres.hat === 0);

  civ.flush(true); await wait(100);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'world.json'), 'utf8'));
  check('president saved to world.json', saved.players.astra.pres && saved.players.astra.pres.owned.includes('hat:2'));

  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
