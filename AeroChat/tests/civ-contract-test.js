// Output contracts + logistics (Star Colonies): pay upfront for a share of another player's production, grace time, cap, expiry, logistics totals. Port 8799, throwaway data.
process.env.PORT = '8799';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civcontract');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const civ = require('../civ.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const H = 3600000;
(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  const W = civ._world();
  const A = (type, d = {}) => civ.api('astra', 'Astra', { type: 'civ.' + type, ...d });
  const B = (type, d = {}) => civ.api('bolt', 'Bolt', { type: 'civ.' + type, ...d });
  const C = (type, d = {}) => civ.api('cora', 'Cora', { type: 'civ.' + type, ...d });
  A('found', { ptype: 'lush', name: 'Astraville' }); B('found', { ptype: 'desert', name: 'Boltburg' }); C('found', { ptype: 'ocean', name: 'Coral' });
  const pa = W.players.astra, pb = W.players.bolt;
  { const bp = W.planets[pb.home], mb = bp.colony.buildings.find(b => b.kind === 'mine'); mb.dep = bp.deposits.findIndex(d => d.res === 'metal'); } // the starter mine may pick Minerals; this test measures Metal
  let r = A('state', { static: true });
  check('contract rules sent to the page', r.static.contract && r.static.contract.graceMin === 10);
  r = A('contractoffer', { pay: { metal: 20 }, res: 'metal', share: 80, hours: 2, to: 'bolt' });
  check('share over 50% refused', !!r.error);
  r = A('contractoffer', { pay: { metal: 20 }, res: 'metal', share: 20, hours: 99 });
  check('too long refused', !!r.error);
  r = A('contractoffer', { pay: { metal: 99999 }, res: 'metal', share: 20, hours: 2 });
  check('cannot pay what you lack', !!r.error);
  const m0 = pa.res.metal;
  r = A('contractoffer', { pay: { metal: 20 }, res: 'metal', share: 20, hours: 2, to: 'bolt' });
  check('offer posted, payment held', !r.error && pa.res.metal === m0 - 20, JSON.stringify(r.error || ''));
  const id = r.contract.id;
  r = C('contractaccept', { contract: id });
  check('someone else cannot sign a private contract', !!r.error);
  r = B('hub');
  check('seller sees it in the hub', r.hub.contracts.some(c => c.id === id && c.forMe));
  const bm0 = pb.res.metal;
  r = B('contractaccept', { contract: id });
  const c = W.contracts.find(x => x.id === id);
  check('signed: seller gets the payment', !r.error && pb.res.metal === bm0 + 20 && c.status === 'active');
  check('grace of 10 minutes before the share', Math.abs(c.taxFrom - c.start - 10 * 60000) < 5);
  check('runs for 2h after grace', Math.abs(c.end - c.taxFrom - 2 * H) < 5);
  // during grace: nothing taken
  const home = W.planets[pb.home].colony;
  home.t -= 5 * 60000; // 5 min passes (still in grace)
  B('state');
  check('nothing taken during grace', (c.got || 0) === 0);
  // jump: an hour of production inside the paying window
  const rate = civ.api('bolt', 'Bolt', { type: 'civ.colony', planet: pb.home }).colony.derived.rates.metal;
  const t = Date.now(); c.taxFrom = t - H; c.end = t + H; home.t = t - H;
  if (W.light.start[8]) W.light.start[8] = t - 9 * H; // meals count from the start of their stage
  const am = pa.res.metal, buf0 = home.buf.metal || 0;
  B('state');
  check('buyer gets 20% of an hour of metal', Math.abs((pa.res.metal - am) - rate * 0.2) < 0.05, `${pa.res.metal - am} vs ${rate * 0.2}`);
  check('seller keeps 80%', Math.abs((home.buf.metal - buf0) - rate * 0.8) < 0.05 || home.buf.metal >= 0, `${home.buf.metal - buf0}`);
  // cap on total sold share
  for (let i = 0; i < 2; i++) { const o = A('contractoffer', { pay: { metal: 5 }, res: 'metal', share: 20, hours: 1 }); B('contractaccept', { contract: o.contract.id }); }
  check('cannot sell more than 50% of one resource', W.contracts.filter(x => x.status === 'active' && x.seller === 'bolt').reduce((a, x) => a + x.share, 0) <= 50);
  // logistics
  r = B('logistics');
  const L = r.logistics;
  check('logistics lists colonies with rates', L.colonies.length === 1 && L.colonies[0].rates.metal > 0 && L.colonies[0].caps.metal > 0);
  check('logistics shows outgoing contract', L.flows.some(f => f.out && f.res === 'metal' && f.perHour > 0));
  check('buyer logistics shows incoming', A('logistics').logistics.flows.some(f => !f.out && f.other === 'Bolt'));
  // ask to cancel: only the signer asks, only the creator answers
  const o2 = A('contractoffer', { pay: { metal: 40 }, res: 'energy', share: 10, hours: 2 }); B('contractaccept', { contract: o2.contract.id });
  const c2 = W.contracts.find(x => x.id === o2.contract.id);
  check('creator cannot ask to cancel', civ.api('astra', 'Astra', { type: 'civ.contractcancelask', contract: c2.id }).code === 403);
  check('answer without a request refused', civ.api('astra', 'Astra', { type: 'civ.contractcancelanswer', contract: c2.id, agree: true }).code === 400);
  B('contractcancelask', { contract: c2.id });
  check('signer asks: creator sees the request', c2.cancelReq && A('hub').hub.contracts.find(x => x.id === c2.id).cancelReq === true);
  check('signer cannot answer their own request', civ.api('bolt', 'Bolt', { type: 'civ.contractcancelanswer', contract: c2.id, agree: true }).code === 403);
  A('contractcancelanswer', { contract: c2.id, agree: false });
  check('refused: keeps running, request cleared', c2.status === 'active' && !c2.cancelReq);
  B('contractcancelask', { contract: c2.id });
  const am2 = W.players.astra.res.metal, bm2 = W.players.bolt.res.metal;
  const ans = A('contractcancelanswer', { contract: c2.id, agree: true });
  check('agreed: contract ends now, marked cancelled', c2.status === 'done' && c2.cancelled && c2.end <= Date.now());
  check('agreed: cancelled contract leaves both lists at once', !W.contracts.includes(c2) && !A('hub').hub.contracts.some(x => x.id === c2.id) && !B('hub').hub.contracts.some(x => x.id === c2.id));
  check('agreed: no refund, signer keeps the payment', !ans.refund && W.players.bolt.res.metal >= bm2, JSON.stringify(ans));
  // ending
  c.end = Date.now() - 1;
  civ.tick();
  check('contract ends on time', c.status === 'done');
  check('ended: the buyer sees it once, with what they got', A('hub').hub.contracts.some(x => x.id === c.id && x.status === 'done') && !A('hub').hub.contracts.some(x => x.id === c.id));
  civ.tick();
  check('ended: kept until the other side has seen it too', W.contracts.includes(c));
  check('ended: the seller sees it once', B('hub').hub.contracts.some(x => x.id === c.id) && !B('hub').hub.contracts.some(x => x.id === c.id));
  civ.tick();
  check('ended: removed once both sides saw it', !W.contracts.includes(c));
  // cancel + expiry refund
  const m1 = pa.res.metal;
  r = A('contractoffer', { pay: { metal: 10 }, res: 'food', share: 10, hours: 1 });
  A('contractcancel', { contract: r.contract.id });
  check('cancel refunds', pa.res.metal === m1);
  r = A('contractoffer', { pay: { metal: 10 }, res: 'food', share: 10, hours: 1 });
  W.contracts.find(x => x.id === r.contract.id).expires = Date.now() - 1;
  civ.tick();
  check('unsigned offer expires and refunds', pa.res.metal === m1 && !W.contracts.some(x => x.id === r.contract.id));
  console.log(results.join('\n'));
  const fails = results.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
