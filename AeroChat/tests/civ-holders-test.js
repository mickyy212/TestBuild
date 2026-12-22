// Stage 36: "Your shareholders". The owner of a business sees, on the Exchange, every other player who holds shares in it: name,
// shares, worth at today's price, tier and part of the perk, biggest stake first. Nobody else sees the list. Display only.
process.env.AEROCHAT_LIGHT_STAGE = '36';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civholders');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const UI = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
civ.init({ dataDir: DATA, notify: () => {}, broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin'), C = P('vex', 'Vex');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' }); C('found', { ptype: 'lush', name: 'Vexhold' });
const CFG = civ._cfg, W = civ._world(), E = civ._exch(), pl = k => W.planets[W.players[k].home];
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const rich = p => Object.assign(p.res, { money: 1e8, metal: 1e8, food: 1e5, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
const setB = (p, list) => { p.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); p.colony.t = clock; p.colony.nextB = list.length; };
const lush = [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]];
for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = [];
const X = (f = A) => f('hub').hub.exchange, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id;
for (const k of ['nova', 'orin', 'vex']) { rich(W.players[k]); setB(pl(k), lush); pl(k).colony.pop = 60; }
civ.tick();
A('bizstart', { planet: pl('nova').id, name: 'Nova Labs', kind: 'lab', target: ai() });
const za = Object.values(E.biz).find(b => b.name === 'Nova Labs');
const mine = (f = A) => X(f).biz.find(b => b.id === za.id);

check('stage 36 is on', CFG.lightStage === 36);
{ const v = mine(); check('with no shareholders the owner gets an empty list', Array.isArray(v.holders) && v.holders.length === 0, v.holders); }
X(B); X(C); // opens their Exchange accounts
const hold = (k, worth) => { W.players[k].ex.held[za.id] = Math.round(worth / za.price); };
hold('orin', 12000); hold('vex', 60000);
{ const h = mine().holders;
  check('one row per other player who holds shares', h.length === 2, h);
  check('biggest stake first', h[0].name === 'Vex' && h[1].name === 'Orin', h.map(x => x.name));
  check('shares, worth at today’s price, tier and part of the perk', h[0].n === W.players.vex.ex.held[za.id] && h[0].worth === Math.round(h[0].n * za.price) && h[0].tier === 3 && h[1].tier === 1 && h[0].part > h[1].part && h[1].part > 0, h);
  check('the owner is never listed', !h.some(x => x.name === 'Nova')); }
W.players.nova.ex = W.players.nova.ex || {}; X(A); W.players.nova.ex.held[za.id] = 5;
check('the owner’s own shares stay out of the list', !mine().holders.some(x => x.name === 'Nova'));
{ const vb = mine(B), vc = mine(C);
  check('a shareholder does not see the list', !('holders' in vb) && !('holders' in vc), Object.keys(vb));
  check('a shareholder still sees their own stake', vb.held === W.players.orin.ex.held[za.id]); }
hold('orin', 0); delete W.players.orin.ex.held[za.id];
check('a player who sold everything drops off the list', mine().holders.length === 1);
civ._cfg.lightStage = 35;
check('below stage 36 nobody gets the list', !('holders' in mine()));
civ._cfg.lightStage = 36;

const n = NEWS.find(x => x.id === 'holders36-1');
check('What’s new has the holders36-1 note', !!n && n.at > 0);
check('every point of the note is a full sentence', n && n.points.every(t => /^[A-Z].{20,}[.!]$/.test(t)), n && n.points);
check('the page shows the list, the empty text and a total line', /👥 Your shareholders/.test(UI) && UI.includes('Nobody holds shares in this business yet. When other players buy shares, you will see them here.') && /Total: /.test(UI) && /'Part of the perk'/.test(UI));
check('game sounds stay quiet while the window is hidden', /!muted\(\) && !document\.hidden/.test(UI));

console.log(results.join('\n'));
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
