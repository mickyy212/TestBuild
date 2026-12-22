// Month 1, stage 14 (ULTRALIGHT-UPDATE.md): the Hive Ark. When it comes, its shields and their health, strikes, supplies and repairs,
// sending packs by themselves, a player who drops out, the fall and its rewards, the next Ark, the monument, week 4 goals, Hero, looks.
// Rules only: no server, throwaway data.
process.env.AEROCHAT_LIGHT_STAGE = '14';
const path = require('path'), fs = require('fs');
const DATA = path.join(__dirname, 'testdata-civark');
fs.rmSync(DATA, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
const civ = require('../civ.js');
const H = 3600000, DAY = 24 * H, realNow = Date.now; let clock = new Date(2026, 11, 21, 12).getTime(); Date.now = () => clock;
const results = [], check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x !== '' && !c ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : ''}`);
const purse = { nova: 0, pip: 0 }, news = [];
civ.init({ dataDir: DATA, notify: () => {}, broadcast: t => news.push(t), award: (k, n) => { purse[k] += n; }, spend: (k, n) => (purse[k] < n ? false : (purse[k] -= n)), petOf: () => null }); civ._setRand(() => 0.5);
const N = (t, d = {}) => civ.api('nova', 'Nova', { type: 'civ.' + t, ...d }), Q = (t, d = {}) => civ.api('pip', 'Pip', { type: 'civ.' + t, ...d });
N('found', { ptype: 'lush', name: 'Novaville' }); Q('found', { ptype: 'lush', name: 'Pipville' });
const CFG = civ._cfg, W = civ._world(), pn = W.players.nova, pp = W.players.pip, home = W.planets[pn.home];
W.nextEventAt = clock + 9999 * H;
const D = (id, cls = 'defender', o = {}) => ({ id, cls, name: id, lvl: 1, hp: 999, hpT: clock, at: home.id, owner: 'nova', mission: null, paint: 'aqua', ...o });
const quiet = () => { W.invasions = []; for (const id of [pn.home, pp.home]) W.planets[id].colony.lastInv = clock; pn.seen = pp.seen = clock; };
const fleet = (p, ...ships) => { p.ships = ships.map(s => ({ ...s, owner: p === pn ? 'nova' : 'pip', at: p.home })); };
const ark = () => N('state').me.ark, rich = p => Object.assign(p.res, { food: 50000, metal: 90000, minerals: 9999, energy: 9999, money: 90000 });
const week4 = () => { for (const p of [pn, pp]) { N('hub'); Q('hub'); p.season.t = clock - 21 * DAY - H; } };

// ---------- when ----------
quiet(); civ.tick();
check('no Ark before anybody is in week 4', !W.ark && !ark());
week4(); fleet(pn, D('a1'), D('a2', 'interceptor'), D('a3', 'cruiser')); fleet(pp, D('b1')); quiet(); civ.tick();
const A = W.ark, v = ark();
check('it comes when the first player’s week 4 opens, on a free planet', A && !A.dead && !W.planets[A.planet].colony && v.shield === 1 && v.shields === CFG.arkShields);
check('the shields are led by different aliens', new Set(A.factions).size === CFG.arkShields);
const pow = p => civ._fleetPower(p === pn ? 'nova' : 'pip');
check('a shield’s health: arkHealth × the strike power of the active fleets', A.hp === Math.max(CFG.arkFloor, Math.round(CFG.arkHealth * (pow(pn) + pow(pp)))), [A.hp, pow(pn), pow(pp)]);
check('the card names the ships that hit this shield harder', v.best.length > 0 && v.best.every(k => civ._ships[k].combat));

// ---------- strikes ----------
const look = N('arklook').ships, best = look.filter(x => x.counter).map(x => x.id), other = look.filter(x => !x.counter).map(x => x.id);
check('the forecast lists every fighting ship, changes nothing', look.length === 3 && A.dmg === 0);
const b4 = pn.ships.find(s => s.id === best[0]).hp, r1 = N('arkstrike', { ships: [best[0]] });
const s1 = pn.ships.find(s => s.id === best[0]);
check('a strike: points, the ship is away and comes home hurt', !r1.error && r1.dealt > 0 && A.dmg === r1.dealt && s1.mission && s1.mission.type === 'ark' && s1.hp < b4 && s1.hp > 0, r1.error || r1);
check('a counter ship hits arkCounter times harder (same dice)', (() => { const h = look.find(x => x.id === best[0]).hit; return Math.abs(r1.dealt - h) <= 1; })(), [r1.dealt, look]);
check('the same ship can’t strike again until it is back and rested', /busy|again/.test(N('arkstrike', { ships: [best[0]] }).error));
clock += CFG.arkAwayMin * 60000 + 1; N('state');
check('back home after arkAwayMin, still resting', !s1.mission && /again in/.test(N('arkstrike', { ships: [best[0]] }).error));
check('a cargo ship can’t strike', (() => { pn.ships.push(D('c1', 'cargo')); const e = N('arkstrike', { ships: ['c1'] }).error; pn.ships.pop(); return /fighting/.test(e); })());

// ---------- supplies and repairs ----------
rich(pn); pn.packs = { rations: 2, parts: 0 }; A.hp = 1e6; // a tough shield, so the packs below don't break it
const pts = N('state').me.ark.pack, d0 = A.dmg;
check('a pack is worth arkPackShips of your average fighting ships', pts === Math.round(pow(pn) / pn.ships.filter(s => civ._ships[s.cls].combat).length * CFG.arkPackShips));
let r = N('arksend', { kind: 'rations' });
check('supplies: a Rations pack counts', !r.error && A.dmg === d0 + pts && pn.packs.rations === 1 && ark().fed === 1, r.error);
r = N('arksend', { kind: 'parts' });
check('no Spare Parts: an error, nothing spent', /no Spare Parts/.test(r.error) && A.dmg === d0 + pts);
const m0 = pn.res.metal; r = N('arksend', { kind: 'parts', pay: 'res' });
check('repairs paid in metal instead (twice a pack’s price)', !r.error && pn.res.metal === m0 - CFG.arkMetal && ark().fix === 1);
N('arksend', { kind: 'rations', pay: 'res' }); N('arksend', { kind: 'rations', pay: 'res' });
check('at most arkPackMax supplies per shield', /already sent/.test(N('arksend', { kind: 'rations', pay: 'res' }).error) && ark().sent.u === CFG.arkPackMax);
const hp2 = pn.ships.find(s => s.id === other[0]).hp, r2 = N('arkstrike', { ships: [other[0]] });
check('fed: the next strike +packPower; repaired: it comes home unhurt', !r2.error && pn.ships.find(s => s.id === other[0]).hp === hp2 && ark().fed === 2 && ark().fix === 0
  && Math.abs(r2.dealt - Math.round(look.find(x => x.id === other[0]).hit * (1 + CFG.packPower))) <= 1, [r2, look]);

// ---------- one shield a day, and the next shield follows the players who are still here ----------
A.dmg = A.hp - 1; const at = A.at; N('arksend', { kind: 'parts', pay: 'res' });
check('a broken shield: the next one waits until a day after the last went up', A.shield === 0 && A.up === at + CFG.arkShieldHours * H && ark().up && /no shield up/.test(N('arkstrike', { ships: [other[1] || best[1]] }).error));
pp.seen = clock - 3 * DAY; clock = A.up; pn.seen = clock; civ.tick();
check('shield 2 goes up on time, with new aliens and only the active players’ fleets', A.shield === 1 && !A.up && A.faction === A.factions[1] && A.hp === Math.max(CFG.arkFloor, Math.round(CFG.arkHealth * pow(pn))) && A.players === 1, [A.hp, pow(pn)]);
check('the limits start over with a new shield', ark().sent.u === 0 && ark().sent.r === 0);

// ---------- sending packs by themselves ----------
pn.packs = { rations: 3, parts: 2 }; N('arkauto', { on: true });
check('spare packs go by themselves, arkAutoKeep of each stays for raids', pn.packs.rations === CFG.arkAutoKeep && pn.packs.parts === CFG.arkAutoKeep && ark().sent.u === 2 && ark().sent.r === 1, [pn.packs, ark().sent]);

// ---------- the fall ----------
A.dmg = A.hp - 1; N('arksend', { kind: 'rations', pay: 'res' }); clock = A.up; civ.tick();
check('shield 3', A.shield === 2 && !A.dead);
pp.seen = clock; A.by.pip = 1; purse.nova = purse.pip = 0;
A.dmg = A.hp - 1; N('arksend', { kind: 'parts', pay: 'res' });
check('the last shield falls: the Ark is down', A.dead && A.fell === clock && W.arkNext === clock + CFG.arkNextDays * DAY);
check('every helper gets Bubbles (within arkBubbles) and the Ark Buster Flag', purse.nova >= CFG.arkBubbles[0] && purse.nova <= CFG.arkBubbles[1] && purse.pip === CFG.arkBubbles[0] && pn.cosmetics.includes('flag:ark') && pp.cosmetics.includes('flag:ark'), purse);
check('a big share counts for Hero, a tiny one doesn’t', pn.deeds.ark === 1 && !pp.deeds.ark);
check('the mystery signal, once', W.signal === clock && news.some(t => /signal/.test(t)) && N('state').me.signal === clock);
check('the card says when the next Ark comes', ark().dead && ark().next === W.arkNext);
check('no strikes at a fallen Ark', /no shield up/.test(N('arkstrike', { ships: [best[0]] }).error));

// ---------- the monument ----------
const mon = () => N('state').me.monument, gift = Object.values(CFG.monChunk).reduce((a, x) => a + x, 0);
check('the monument opens where the Ark fell', mon() && mon().planet === A.planet && mon().tier === 0 && mon().goal === CFG.monFirst);
const mm = pn.res.money; N('monument');
check('a gift: monChunk of metal and money', pn.res.money === mm - CFG.monChunk.money && mon().mine === gift && mon().pts === gift);
N('monument');
check('enough gifts: the next tier, and the Monument Flag after monStatue', mon().tier === 1 && mon().goal === Math.round(CFG.monFirst * CFG.monStep) && pn.cosmetics.includes('flag:monument'), mon());
pn.res.money = 5; check('no money: no gift', /A gift is/.test(N('monument').error));

// ---------- the next Ark ----------
clock = W.arkNext - 1; civ.tick(); check('the next Ark waits arkNextDays', W.ark.n === 1);
clock = W.arkNext; quiet(); civ.tick();
check('then the next one comes, somewhere else', W.ark.n === 2 && !W.ark.dead && W.ark.planet !== A.planet && W.ark.planet !== W.monument.planet);

// ---------- week 4 goals and Hero ----------
const wk = () => N('hub').hub.season.weeks[3];
check('week 4 has an easy, a hard and a heroic goal', wk().open && wk().goals.map(g => g.level).join() === 'easy,hard,heroic');
const g = id => wk().goals.find(x => x.level === id);
check('easy: hits of any kind count', g('easy').have === g('easy').need);
check('hard: shields struck with counter ships', g('hard').have === 1, g('hard'));
check('heroic: a strike, supplies and repairs on the same day', g('heroic').have === 1, g('heroic'));
check('a claimed goal pays', !N('goal', { goal: g('easy').id }).error);
const hero = () => N('hub').hub.season.ranks.find(k => k.id === 'hero');
check('Hero: open, with two needs', hero().open && hero().needs.length === 2 && !hero().got);
pn.deeds.arkday = 2; pn.deeds.arkDay = 'x';
const B = W.ark; for (const s of pn.ships) { s.mission = null; s.arkT = 0; s.hp = 999; }
const c2 = N('arklook').ships.find(x => x.counter); N('arkstrike', { ships: [c2.id] });
check('Hero: a counter strike on a 3rd day, with an Ark down earlier', !!pn.ranks.hero && pn.cosmetics.includes('paint:hero') && N('state', { static: true }).static.PAINTS.hero, B.faction);
check('Hero’s name goes on the monument', mon().heroes.includes('Nova'));

// ---------- the rule book ----------
const S = N('state', { static: true }).static;
check('the page gets the Ark’s numbers and the new looks', S.ARK && S.ARK.packMax === CFG.arkPackMax && S.COSMETICS['flag:ark'] && S.COSMETICS['sky:starfall'] && S.THEMES.starfall);

civ.flush(true); fs.rmSync(DATA, { recursive: true, force: true }); Date.now = realNow;
console.log(results.join('\n'));
const bad = results.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
