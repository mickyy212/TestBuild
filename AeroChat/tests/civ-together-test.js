// Stage 38: the crew goal, the first-day path and the evening line in the Lobby (civ/together.js). Rules only: no server, throwaway data.
const fs = require('fs'), path = require('path');
process.env.AEROCHAT_LIGHT_STAGE = '38';
const D = path.join(__dirname, 'testdata-civtogether'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const civ = require('../civ.js'), CFG = civ._cfg, H = 3600000, real = Date.now; let clock = Date.parse('2026-12-28T12:00:00Z'); Date.now = () => clock;
let bad = 0, n = 0; const check = (t, ok, x = '') => { n++; if (!ok) { bad++; console.log('FAIL ' + t + '  ' + x); } };
const purse = {}, news = [];
civ.init({ dataDir: D, award: (k, b) => { purse[k] = (purse[k] || 0) + b; }, broadcast: t => news.push(t) });
const N = (who, t, b = {}) => civ.api(who.toLowerCase(), who, { type: 'civ.' + t, ...b }), hub = who => N(who, 'hub').hub, W = () => civ._world(), P = k => W().players[k];
for (const w of ['Nova', 'Pip', 'Zed']) N(w, 'state');
check('no crew goal without a colony', hub('Nova').crew === null);
let F = hub('Nova').first; check('five first-day steps, none done', F.steps.length === 5 && F.steps.every(s => !s.done) && !F.ready);
for (const w of ['Nova', 'Pip']) N(w, 'found', { ptype: 'lush', name: w + 'ia' });
F = hub('Nova').first; check('landing is the first step', F.steps[0].done && F.steps.filter(s => s.done).length === 1, JSON.stringify(F.steps));

let c = hub('Nova').crew; check('a goal for two people', c && c.need === 24 && c.have === 0 && !c.done && c.name === 'Fill the pantry', JSON.stringify(c));
P('nova').stats.harvests += 10; P('pip').stats.harvests += 5; c = hub('Pip').crew;
check('counts add up, each with their own part', c.have === 15 && c.mine === 5 && c.by.join() === 'Nova,Pip');
const food = P('pip').res.food; P('pip').stats.harvests += 9; civ._crewTick(clock); c = hub('Pip').crew;
check('done: both are paid once', c.done && purse.nova === 15 && purse.pip === 15 && P('pip').res.food >= food + 120 && news.some(t => /Crew goal done.*Nova, Pip/.test(t)), JSON.stringify([purse, news]));
civ._crewTick(clock); check('not twice, and nobody who did nothing', purse.nova === 15 && !purse.zed);
clock += 47 * H; for (const k of ['nova', 'pip']) P(k).seen = clock; civ._crewTick(clock); check('the next one waits for its time', W().crew.done);
clock += 2 * H; civ._crewTick(clock); check('then a different one, from zero', W().crew.i === 1 && !W().crew.done && hub('Nova').crew.have === 0);
clock += 100 * H; const end = W().crew.end; civ._crewTick(clock); check('nobody around: nothing starts', W().crew.end === end);

check('the evening line: the first one only counts', civ.dayLine(clock) === '');
check('the same day: nothing', (P('nova').stats.wins += 2, civ.dayLine(clock + 60000)) === '');
let t = civ.dayLine(clock + 24 * H); check('the next day it says who did what', /Nova beat 2 raids/.test(t) && !/Pip/.test(t), t);
check('a quiet day has no line', civ.dayLine(clock + 48 * H) === '');
P('pip').stats.cheers += 1; const at23 = Date.parse('2027-01-10T22:59:00Z'); civ.dayLine(at23); P('pip').stats.cheers += 1;
check('it comes at 23:00 UTC', civ.dayLine(at23 + 30000) === '' && /Pip cheered once/.test(civ.dayLine(at23 + 90000)));

P('zed').made = clock; N('Zed', 'found', { ptype: 'lush', name: 'Zedia' }); check('not before it is done', /Not done/.test(N('Zed', 'first').error || ''));
const z = P('zed'); z.stats.harvests = 1; z.stats.cheers = 1; z.tech.push(Object.keys(N('Zed', 'state', { static: true }).static.TECH)[0]); W().planets[z.home].colony.buildings[0].level = 2;
F = hub('Zed').first; check('all five done', F.ready, JSON.stringify(F.steps)); const m = N('Zed', 'first'); check('the reward, once', !m.error && purse.zed === 30 && hub('Zed').first === null && !!N('Zed', 'first').error, JSON.stringify([m.error, purse]));
check('after a week the path is gone', (P('pip').made = clock - 8 * 24 * H, hub('Pip').first) === null);
CFG.lightStage = 37; check('stage 37: none of it', hub('Nova').crew === undefined && hub('Nova').first === undefined && civ.dayLine(clock + 999 * H) === '' && !!N('Zed', 'first').error && !civ._crewTick(clock + 999 * H));
Date.now = real; civ.flush(true); fs.rmSync(D, { recursive: true, force: true });
console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
