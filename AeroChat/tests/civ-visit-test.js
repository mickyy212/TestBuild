// Star Colonies visit test (Stage C: walk a friend's colony, greet/shoo aliens for a small Money tip, daily limits, never harms anyone) on port 8797 with throwaway data.
process.env.PORT = '8797';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata-civvisit');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: '127.0.0.1', port: 8797, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.end(JSON.stringify(body));
});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function user(name) {
  const r0 = await post('/login', { name, password: 'pw1234', create: true });
  const s = r0.body.session;
  http.get({ host: '127.0.0.1', port: 8797, path: '/events?s=' + s }, res => res.on('data', () => {})); // a live session needs its event stream
  await wait(250);
  return { s, api: (type, data = {}) => post('/api', { s, type, ...data }) };
}

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world(), C = civ._cfg.visit;
  const A = await user('Astra'), B = await user('Bolt'), Cc = await user('Comet');
  let r = await A.api('civ.found', { ptype: 'lush', name: 'Astraville' }); const home = r.body.colony.planet.id;
  r = await B.api('civ.found', { ptype: 'ocean', name: 'Boltburg' });
  const pa = W.players[Object.keys(W.players).find(k => W.players[k].name === 'Astra')];
  const pb = W.players[Object.keys(W.players).find(k => W.players[k].name === 'Bolt')];
  const colBefore = JSON.stringify(W.planets[home].colony.buildings), popBefore = W.planets[home].colony.pop;
  r = await A.api('civ.visit', { planet: home });
  check('cannot visit your own colony', r.status === 400, JSON.stringify(r.body));
  const aMoney0 = pa.res.money, bMoney0 = pb.res.money;
  r = await B.api('civ.visit', { planet: home });
  const v = r.body && r.body.visit;
  check('visit starts, not greeted yet, no aliens', v && v.greeted === false && !v.aliens, JSON.stringify(v));
  check('host gets a tourist tip', pa.res.money === aMoney0 + C.hostMoney, `${aMoney0} -> ${pa.res.money}`);
  check('host gets a log line', pa.log[0] && /Bolt/.test(pa.log[0].text) && pa.log[0].icon === '🎩', JSON.stringify(pa.log[0]));
  r = await B.api('civ.visit', { planet: home });
  check('second visit same day: no new tip', pa.res.money === aMoney0 + C.hostMoney);
  r = await Cc.api('civ.greet', { planet: home });
  check('greet without a visit refused', r.status === 400);
  r = await B.api('civ.greet', { planet: home });
  const want = Math.max(C.greetMin, Math.min(C.greetMax, Math.round(civ._moneyPerHour('astra') * C.greetHours)));
  check('shaking hands pays an hour of the host president\'s Money (100 to 1000)', want >= 100 && want <= 1000 && r.body && r.body.got.money === want && pb.res.money === bMoney0 + want && r.body.visit.greeted, JSON.stringify(r.body) + ' want ' + want);
  check('host is not charged for the handshake', pa.res.money === aMoney0 + C.hostMoney, `${aMoney0} -> ${pa.res.money}`);
  r = await B.api('civ.greet', { planet: home });
  check('only once per president every 24 hours', r.status === 400 && /Again in 24 h/.test(r.body.error), JSON.stringify(r.body));
  // talk / flirt / slap
  r = await B.api('civ.emote', { planet: home, kind: 'say', text: 'hi' });
  check('emote needs you to be walking there', r.status === 400);
  await B.api('civ.walk', { planet: home, f: .4, d: 100 });
  r = await B.api('civ.emote', { planet: home, kind: 'say', text: '  Hello <b>there</b>  ' });
  check('say works', r.status === 200, JSON.stringify(r.body));
  await wait(900);
  r = await B.api('civ.emote', { planet: home, kind: 'flirt', to: 'astra' });
  check('flirt with the owner works', r.status === 200, JSON.stringify(r.body));
  await wait(150);
  for (let i = 0; i < 3; i++) { r = await B.api('civ.emote', { planet: home, kind: 'slap', to: 'astra' }); await wait(150); }
  check('slap as often as you like', r.status === 200, JSON.stringify(r.body));
  await wait(900);
  r = await B.api('civ.emote', { planet: home, kind: 'slap', to: 'comet' });
  check('slapping someone not there refused', r.status === 400);
  r = await B.api('civ.emote', { planet: home, kind: 'slap' });
  check('slap needs a target', r.status === 400);
  r = await B.api('civ.emote', { planet: home, kind: 'kiss', to: 'astra' });
  check('unknown emote refused', r.status === 400);
  r = await A.api('civ.emote', { planet: home, kind: 'slap', to: 'bolt' });
  check('owner can slap a visitor back', r.status === 200, JSON.stringify(r.body));
  check('host colony unharmed', JSON.stringify(W.planets[home].colony.buildings) === colBefore && W.planets[home].colony.pop >= popBefore);
  // tomorrow: greet again
  pb.visits[home].day = 'yesterday';
  r = await B.api('civ.visit', { planet: home });
  check('next day, under 24 hours later: host tipped again, no handshake yet', r.body.visit.greeted === true && pa.res.money === aMoney0 + 2 * C.hostMoney);
  r = await B.api('civ.greet', { planet: home });
  check('same president within 24 hours: no second payout', r.status === 400, JSON.stringify(r.body));
  pb.shakes.astra -= 24 * 3600000;
  check('after 24 hours the Handshake is back', (await B.api('civ.visit', { planet: home })).body.visit.greeted === false);
  r = await B.api('civ.greet', { planet: home });
  check('next day pays again', r.body.got.money === want, JSON.stringify(r.body.got));
  r = await B.api('civ.visit', { planet: 'nope' });
  check('unknown planet refused', r.status === 404);
  // one president, one place: the owner walks at home, then visits, then comes back
  r = await A.api('civ.walk', { planet: home, f: .5, d: 100 });
  check('owner can walk their own colony', r.status === 200, JSON.stringify(r.body));
  check('president is at home', civ._presLoc('astra') === home);
  let bv = await B.api('civ.colony', { planet: home });
  check('visitor sees the owner walking, not standing', !bv.body.colony.ownerPres && bv.body.colony.walkers.some(w => w.id === 'astra'));
  await A.api('civ.walk', { planet: pb.home, f: .3, d: 100 });
  check('visiting moves the president', civ._presLoc('astra') === pb.home);
  bv = await B.api('civ.colony', { planet: home });
  check('gone from the home colony while away', !bv.body.colony.ownerPres && bv.body.colony.ownerHere === false && !bv.body.colony.walkers.some(w => w.id === 'astra'));
  await A.api('civ.walk', { planet: pb.home, leave: true });
  bv = await B.api('civ.colony', { planet: home });
  check('back home after leaving', civ._presLoc('astra') === home && !!bv.body.colony.ownerPres);
  // the page has the walk layer
  const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
  check('page calls civ.visit + greet + walk + emote', ['visit', 'greet', 'walk', 'emote'].every(k => ui.includes(`'civ.${k}'`)) && !ui.includes('cv-wander'));
  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
