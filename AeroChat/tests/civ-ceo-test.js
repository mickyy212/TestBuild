// Stage 34 (STAGE-34-PLAN.md): a business's CEO flies on a Tourist Liner to another player's colony and asks them to invest. The pitch asks for
// 1,000 Money up to 10% of the business's share value, can lock the shares for up to 72 hours, and stays open 24 hours. Accepted shares pay
// the backer 2x and lift the owner's takings 1.5x as much, for 7 days or until sold. Also: Tourist Liners pay more, and the host sees
// tourists and the CEO in the colony. Rules only, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '34';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civceo');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const NEWS = require('../whatsnew.js');
const UI = fs.readFileSync(path.join(__dirname, '..', 'public', 'civ-ui.js'), 'utf8');
const H = 3600000; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
process.on('uncaughtException', e => { console.log(results.join('\n')); console.log('CRASH ' + e.stack); process.exit(1); });
const notes = []; civ.init({ dataDir: DATA, notify: (k, ch, ev) => notes.push([k, ev && ev.kind]), broadcast: () => {}, award: () => {}, spend: () => false, petOf: () => null });
civ._setRand(() => 0.5);
const P = (k, n) => (t, d = {}) => civ.api(k, n, { type: 'civ.' + t, ...d }), A = P('nova', 'Nova'), B = P('orin', 'Orin'), C = P('vex', 'Vex');
A('found', { ptype: 'lush', name: 'Novaville' }); B('found', { ptype: 'ocean', name: 'Orinport' }); C('found', { ptype: 'lush', name: 'Vexhold' });
const CFG = civ._cfg, W = civ._world(), E = civ._exch(), pl = k => W.planets[W.players[k].home], pa = W.players.nova, pb = W.players.orin;
W.nextEventAt = clock + 99999 * H; E.warNext = 1e9;
const rich = p => Object.assign(p.res, { money: 1e7, metal: 1e8, food: 1e6, energy: 1e8, minerals: 1e8, crystal: 1e7, titanium: 1e7, quantum: 1e6, alientech: 1e5, science: 1e8 });
const setB = (p, list) => { p.colony.buildings = list.map(([kind, level], i) => ({ id: 'q' + i, kind, level, done: null, started: clock, dep: kind === 'mine' ? 0 : null })); p.colony.t = clock; p.colony.nextB = list.length; };
const lush = [['dome', 5], ['solar', 5], ['market', 5], ['lab', 5], ['spaceport', 5], ['oxygen', 5], ['water', 5], ['climate', 5], ['farm', 5], ['park', 5]];
const quiet = () => { for (const p of Object.values(W.players)) for (const id of p.colonies) W.planets[id].colony.lastInv = clock; W.invasions = []; };
const X = (f = A) => f('hub').hub.exchange, ai = () => Object.values(E.biz).filter(b => !b.owner)[0].id;
const go = h => { clock += h * H; quiet(); civ.tick(); };
for (const k of ['nova', 'orin', 'vex']) { rich(W.players[k]); setB(pl(k), lush); pl(k).colony.pop = 60; }
quiet(); civ.tick();
A('bizstart', { planet: pa.home, name: 'Nova Labs', kind: 'lab', target: ai() });
const z = Object.values(E.biz).find(b => b.name === 'Nova Labs');
pa.ships.push({ id: 's90', cls: 'tourist', name: 'Sunny Liner', lvl: 1, hp: 64, hpT: clock, at: pa.home, owner: 'nova', mission: null });
X(B); // opens Orin's Exchange account

// ---------- the rule book and the screen data ----------
{ const K = A('state', { static: true }).static.EXCH;
  check('the rule book has the CEO numbers: 10%, at least 1,000, 24 hours open, a lock up to 72 hours, 2x and 1.5x for 7 days',
    K.ceo && K.ceo.share === 0.1 && K.ceo.floor === 1000 && K.ceo.stayH === 24 && K.ceo.lockMaxH === 72 && K.ceo.backerX === 2 && K.ceo.ownerX === 1.5 && K.ceo.boostDays === 7, K.ceo); }
let v = X().ceo;
check('the owner sees their business, its CEO and the most a pitch can ask for', v.mine.length === 1 && /\w+ \w+/.test(v.mine[0].ceo) && v.mine[0].max >= 1000 && !v.mine[0].away, v.mine);
check('the owner sees their idle Liner and the other players’ colonies', v.liners.length === 1 && v.to.some(c => c.id === pb.home) && !v.to.some(c => c.id === pa.home), v);
const max = v.mine[0].max;

// ---------- sending the CEO ----------
const send = (o = {}) => A('bizceo', { biz: z.id, ship: 's90', planet: pb.home, money: 5000, lockH: 48, ...o });
check('a pitch under 1,000 Money is refused', /1000 Money to/.test(send({ money: 900 }).error || ''));
check('a pitch over 10% of the share value is refused', /to /.test(send({ money: max + 100 }).error || ''), send({ money: max + 100 }).error);
check('a lock over 72 hours is refused', /0 to 72 hours/.test(send({ lockH: 80 }).error || ''));
check('the CEO can’t visit your own colony', /another player/.test(send({ planet: pa.home }).error || ''));
check('only a Tourist Liner carries the CEO', /Tourist Liner/.test(send({ ship: 'nope' }).error || ''));
let r = send(); check('a fair pitch sends the CEO off on the Liner', !r.error && pa.ships[0].mission && pa.ships[0].mission.type === 'ceo', r.error);
check('one pitch at a time', /already out on a trip/.test(A('bizceo', { biz: z.id, ship: 's90', planet: W.players.vex.home, money: 2000 }).error || ''));
check('the owner’s screen shows the CEO away', X().ceo.mine[0].away && X().ceo.mine[0].away.money === 5000);
const pid = pa.ships[0].mission.pitch;
check('nobody can accept before the CEO lands', /isn’t open/.test(B('bizpitch', { pitch: pid, yes: true }).error || ''));

// ---------- landing: the host sees the CEO ----------
go((pa.ships[0].mission.arrive - clock) / H + 0.01);
check('the host is told the CEO has landed', notes.some(([k, kind]) => k === 'orin' && kind === 'ceo'));
let vis = B('colony', { planet: pb.home }).colony.visitors || [];
const ceoV = vis.find(x => x.kind === 'ceo');
check('the host sees the CEO in their colony, with the pitch', ceoV && ceoV.pitch && ceoV.pitch.money === 5000 && ceoV.pitch.lockH === 48 && ceoV.biz === 'Nova Labs', vis);
vis = C('colony', { planet: pb.home }).colony.visitors || [];
check('another player looking at that colony sees the CEO but not the offer', vis.some(x => x.kind === 'ceo' && !x.pitch));
check('only the host can answer', /isn’t open/.test(C('bizpitch', { pitch: pid, yes: true }).error || ''));
check('the host’s Exchange lists the open offer', X(B).ceo.open.some(q => q.id === pid));

// ---------- accepting ----------
const m0 = pb.res.money, h0 = pb.ex.held[z.id] || 0;
r = B('bizpitch', { pitch: pid, yes: true });
const got = (pb.ex.held[z.id] || 0) - h0, q = pb.ex.pitch && pb.ex.pitch[z.id];
check('accepting buys about the Money the pitch asked for', !r.error && got > 0 && near(m0 - pb.res.money, 5000, 600), [r.error, m0 - pb.res.money]);
check('the shares are marked for 7 days and locked for 48 hours', q && q.n === got && near(q.until - clock, 7 * 24 * H, 1000) && near(q.lock - clock, 48 * H, 1000), q);
check('the CEO heads home after a yes', pa.ships[0].mission.leave <= clock);
check('the backer can’t sell the locked shares', /promised to hold/.test(B('extrade', { biz: z.id, n: 1, sell: true }).error || ''));
function near(a, b, e) { return Math.abs(a - b) <= e; }

// ---------- payday: 2x for the backer, 1.5x for the owner ----------
pb.ex.low = { ...pb.ex.held }; z.h = z.h.map(() => z.price);
const full = civ._bizTakes(z, true);
const keepO = CFG.ceo34.ownerX; CFG.ceo34.ownerX = 1; const plainT = civ._bizTakes(z, true); CFG.ceo34.ownerX = keepO;
check('the pitch shares lift the owner’s takings more than plain shares would', full > plainT, [full, plainT]);
const payOnce = x => { CFG.ceo34.backerX = x; const p0 = pb.ex.life.pay; civ._mkTake(z); CFG.ceo34.backerX = 2; return pb.ex.life.pay - p0; };
const plain = payOnce(1), boosted = payOnce(2);
check('the pitch shares pay the backer twice as much', plain > 0 && near(boosted, 2 * plain, 2), [plain, boosted]);

// ---------- the lock ends, selling ends the boost ----------
go(50);
r = B('extrade', { biz: z.id, n: 1, sell: true });
check('after the lock the backer can sell, and selling into the pitch shares ends the boost', !r.error && !(pb.ex.pitch || {})[z.id], r.error);

// ---------- declining, and the CEO coming home ----------
go(48); // the Liner is home by now
check('the CEO is home and free again', !X().ceo.mine[0].away && !pa.ships[0].mission, X().ceo.mine[0].away);
r = send({ money: 2000, lockH: 0 }); go((pa.ships[0].mission.arrive - clock) / H + 0.01);
const pid2 = pa.ships[0].mission.pitch; r = B('bizpitch', { pitch: pid2, yes: false });
check('the host can turn a pitch down, and the CEO flies home', !r.error && pa.ships[0].mission.leave <= clock);
go(48);
r = send({ money: 2000 }); go((pa.ships[0].mission.arrive - clock) / H + 25);
check('an unanswered pitch closes after 24 hours', /isn’t open/.test(B('bizpitch', { pitch: pa.ships[0].mission ? pa.ships[0].mission.pitch : 'x', yes: true }).error || 'isn’t open'));
go(48); check('and the CEO comes home', !X().ceo.mine[0].away);

// ---------- Tourist Liners pay more ----------
check('a holiday pays 6 hours of the host colony’s Money, 6 times a day', CFG.tourHours34 === 6 && CFG.tourTrips34 === 6);
r = A('send', { ship: 's90', mission: 'tour', planet: pb.home });
check('a tour still goes out', !r.error, r.error);
go((pa.ships[0].mission.arrive - clock) / H + 0.01);
vis = B('colony', { planet: pb.home }).colony.visitors || [];
check('the host sees the tourists in their colony', vis.some(x => x.kind === 'tour' && x.from === 'Nova' && x.n > 0), vis);

// ---------- texts ----------
const n = NEWS.find(x => x.id === 'backers34-1');
check('the What’s new note tells about the CEO and the Liners', n && n.points.some(t => /CEO/.test(t)) && n.points.some(t => /Tourist Liner/.test(t)));
check('every point of the note is a full sentence', n && n.points.every(t => /^[A-Z].{20,}[.!]$/.test(t)));
check('the page has the CEO screens: the pitch form, the offer popup and the CEO in the colony', /Send the CEO/.test(UI) && /cv-ceo-pop/.test(UI) && /cv-ceo-walk/.test(UI));

console.log(results.join('\n'));
const fails = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
