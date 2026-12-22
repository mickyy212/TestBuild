// Economy test on port 8799 with throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs'), http = require('http');
const DATA = path.join(__dirname, 'testdata3');
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'admin.json'), JSON.stringify({ shelf: { galaxy: false } })); // My Galaxy is shelved on live; keep its shop tested for when it comes back
const chat = require('../server.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const post = (p, body) => new Promise(resolve => {
  const req = http.request({ host: '127.0.0.1', port: 8799, path: p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, body: j }); });
  });
  req.end(JSON.stringify(body));
});
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const r0 = await post('/login', { name: 'Petra', password: 'pw1234', create: true });
  const s = r0.body.session;
  const stream = http.get({ host: '127.0.0.1', port: 8799, path: '/events?s=' + s });
  let hello = null, buf = '';
  stream.on('response', res => res.on('data', d => { buf += d; const m = /event: hello\ndata: (.*)\n/.exec(buf); if (m && !hello) hello = JSON.parse(m[1]); }));
  await new Promise(r => setTimeout(r, 300));
  const api = (type, data = {}) => post('/api', { s, type, ...data });

  check('hello has eco + shop', hello.me.eco.points === 100 && hello.shop['planet:ringed'].price === 220);
  let r = await api('daily');
  check('daily bonus first time', r.body.awarded && r.body.amount === 50 && r.body.eco.points === 150);
  r = await api('daily');
  check('daily bonus only once a day', !r.body.awarded && r.body.eco.points === 150);
  // streak: pretend last claim was yesterday
  const acc = chat._accounts.get('petra');
  const y = new Date(); y.setDate(y.getDate() - 1);
  acc.eco.daily.last = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  acc.eco.daily.streak = 3;
  r = await api('daily');
  check('streak bonus', r.body.awarded && r.body.streak === 4 && r.body.amount === 80, JSON.stringify([r.body.streak, r.body.amount]));
  r = await api('buy', { item: 'sun:twin' });
  check('cannot buy without enough points', r.status === 400 && /more Bubbles/.test(r.body.error));
  r = await api('buy', { item: 'fake:thing' });
  check('unknown item refused', r.status === 404);
  acc.eco.points = 3000;
  r = await api('buy', { item: 'hat:crown' });
  check('buy auto-wears hat', r.body.eco.pet.hat === 'crown' && r.body.eco.points === 2800);
  r = await api('buy', { item: 'hat:crown' });
  check('no double buy', r.status === 400);
  r = await api('equip', { item: 'hat:crown' });
  check('take hat off', r.body.eco.pet.hat === '');
  r = await api('equip', { item: 'hat:halo' });
  check('cannot equip unowned', r.status === 400);
  for (const p of ['bubble', 'meadow', 'ocean']) r = await api('buy', { item: 'planet:' + p });
  check('2 orbits to start: 3rd planet goes to storage', JSON.stringify(r.body.eco.galaxy.planets) === '["bubble","meadow"]');
  r = await api('equip', { item: 'planet:ocean' });
  check('full orbits refuse showing', r.status === 400);
  r = await api('buy', { item: 'upgrade:orbits' });
  check('orbit upgrade', r.body.eco.galaxy.orbits === 2 && r.body.price === 100);
  r = await api('equip', { item: 'planet:ocean' });
  check('now it fits', r.body.eco.galaxy.planets.includes('ocean'));
  r = await api('buy', { item: 'upgrade:grow' });
  check('Grow Up is no longer sold (pets grow with age and care)', r.status === 404);
  r = await api('petname', { name: 'Sir Wobbles' });
  check('rename pet', r.body.eco.pet.name === 'Sir Wobbles');
  r = await api('info', { name: 'Petra' });
  check('info shows pet + galaxy', r.body.pet.name === 'Sir Wobbles' && r.body.galaxy.planets.length === 3);
  console.log(results.join('\n'));
  console.log(results.filter(x => x.startsWith('FAIL')).length + ' failures');
  process.exit(0);
})();
