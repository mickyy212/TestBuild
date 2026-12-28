'use strict';
/* Hands of god: input, powers, panels, saving. */
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let speed = 1, tool = 'hand', cat = 'shape', brushR = 9, sel = null, selT = null, selCell = null, selCiv = null, follow = false, tab = 'civ', running = false, mouse = { x: 0, y: 0, in: false, down: false }, soundOn = false, actx = null;

/* ---------- sound: small bursts of shaped noise ---------- */
let noiseB = null, lastS = 0;
function snd(k, r = 10) {
  if (!soundOn || !actx) return; const t = actx.currentTime; if (t - lastS < .05) return; lastS = t;
  if (!noiseB) { noiseB = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = noiseB; f.type = 'lowpass';
  const [f0, f1, v, l] = { boom: [900, 40, .5 + r * .012, .5 + r * .03], rumble: [120, 60, .5, 1.4], crack: [6000, 200, .4, .5], pour: [1400, 700, .05, .16], zap: [8000, 900, .25, .4], dig: [420, 160, .10, .12] }[k] || [800, 100, .2, .3];
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + l); g.gain.setValueAtTime(Math.min(.8, v), t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(f).connect(g).connect(actx.destination); s.start(t, Math.random()); s.stop(t + l);
}

/* ---------- icons, 12x12, drawn as text ---------- */
const PC = { k: '2c2530', w: 'f8f4e6', g: '5fae45', G: '33783a', b: '8a5a34', B: '5f3b26', s: 'a9a59b', S: '6d6b72', a: '4fb4dc', A: '2473a8', r: 'e8553e', R: '9c2f2a', o: 'ff9a3c', y: 'ffd95e', p: 'b98be0', P: '7a4fae', n: 'eac07a', N: 'c4934c', c: 'bfeaf2', l: 'a8e650', d: '4a4650' };
const IC = {
  hand: ['.....w......', '.....ww.....', '...w.ww.w...', '...wwwwww...', '...wwwwww.w.', '...wwwwwwww.', '.w.wwwwwwww.', '.wwwwwwwwww.', '..wwwwwwww..', '...wwwwwww..', '....rrrrr...', '....RRRRR...'],
  raise: ['............', '.....w......', '....ww......', '....wss.....', '...wssS.....', '...sssSS....', '..gssSSSg...', '..ggsSSgG...', '.gggggGGGG..', 'gggggGGGGGG.', 'bbbbbBBBBBBB', 'bbbbBBBBBBBB'],
  lower: ['............', '............', 'gg........gg', 'gggg....gGGG', 'bbbgg..gGBBB', 'bbbbB..BBBBB', '.bbbB..BBBB.', '.bbbbBBBBBB.', '..bbbBBBBB..', '...bbBBBB...', '....bBBB....', '............'],
  level: ['............', '............', '....kkkk....', '...k....k...', '............', 'yyyyyyyyyyyy', 'gggggggggggg', 'gGgGgGgGgGgG', 'bbbbbbbbbbbb', 'bBbbbBbbbBbb', 'BBBBBBBBBBBB', '............'],
  smooth: ['............', '............', '............', '...ggg......', '.gggGGgg....', 'gggGGGGGgg..', 'bbbbGGGGGGgg', 'bbbbbbBBGGGG', 'bbbbbbbBBBBB', 'bbbbbbBBBBBB', 'bbbbbBBBBBBB', '............'],
  forest: ['.....G......', '....gGG.....', '....gGG..G..', '...ggGGGgGG.', '...ggGGGgGG.', '..gggGGGGGGG', '..gggGGGGGGG', '.ggggGGGGgGG', '.....B..gGGG', '.....B...B..', '..ggggggggg.', '............'],
  grass: ['............', '............', '......l.....', '..l...l..l..', '..g..lg..g..', '.lg..gg.lg.l', '.gg.lgg.gg.g', '.gGggGg.gGgg', 'ggGgGGgggGGg', 'gGGGGGGGGGGG', 'bbbbbbbbbbbb', 'BBBBBBBBBBBB'],
  animal: ['.k.k........', '.kkk........', '..kb........', '.bbb........', '.kbbbbbbb.b.', '...bbbbbbb..', '...bbbbbbB..', '...bnnnnBB..', '...b.b.b.B..', '...b.b.b.B..', '...k.k.k.k..', '............'],
  people: ['............', '...kk...bb..', '..kkkk.bbbb.', '..nnnn.nnnn.', '...nn...nn..', '..rrrr.aaaa.', '.nrrrrnaaaan', '..rrrr.aaaa.', '..RRRR.AAAA.', '..k..k.k..k.', '..k..k.k..k.', '............'],
  bless: ['.....y......', '.y...y...y..', '..y.....y...', '....yyy.....', '...yywyy....', 'yy.ywwwy.yy.', '...yywyy....', '....yyy.....', '..y.....y...', '.y...y...y..', '.....y......', '............'],
  idea: ['....yyyy....', '...ywwyyy...', '..ywwyyyyy..', '..ywyyyyoy..', '..yyyyyyoy..', '..yyyyyooy..', '...yyyyoo...', '....yyoo....', '....ssss....', '....SSSS....', '....ssss....', '.....SS.....'],
  plague: ['....wwww....', '...wwwwww...', '..wwwwwwww..', '..wkkwwkkw..', '..wkkwwkkw..', '..wwwkkwww..', '...wwwwww...', '....wkwk....', '.w..wwww..w.', '..ww....ww..', '....wwww....', '.www....www.'],
  ore: ['............', '....sss.....', '..sssysSS...', '.ssysssSSS..', '.sssssaSSS..', 'ssassssSySS.', 'sssssysSSSS.', 'sysssssSaSS.', '.sssassSSS..', '..SSSSSSS...', '............', '............'],
  sea: ['aaaa....aaaa', 'AaAa.nn.aAaA', 'aAaA.nn.AaAa', 'AAAA.nN.AAAA', 'AaAA.nn.AAaA', 'aAA..nn..AAa', 'AAA.nNnn.AAA', 'AaA.nnnn.AaA', 'AA..nnNn..AA', 'aA.nnnnnn.Aa', 'AA.nNnnNn.AA', 'A..nnnnnn..A'],
  dragon: ['...G........', '..GG....k.k.', '..GGG...ggg.', '.GGGG..gyggg', '.GG.Ggggggg.', 'g.ggggggg..o', 'gggggggg.ooy', '..gnnngg..oo', '...nnng.....', '...G..G.....', '............', '............'],
  colossus: ['...gggg.....', '...ssss.....', '...ysys.....', '...ssss.....', '.gggggggg...', 's.ssssss.S..', 's.sssSss.S..', 's.ssssss.S..', 's.ssSSss.S..', '..ss..SS....', '..ss..SS....', '..ss..SS....'],
  eden: ['.....l......', '...gglgg....', '..ggggGGg...', '.gggrgGGGg..', '.ggggGGrGG..', '..gggGGGG...', '....bB......', '....bB...p..', '.y..bB..ppp.', 'yyy.bB...p..', 'gggggGGGGGGG', 'bbbbbBBBBBBB'],
  bolt: ['......yyyy..', '.....yyyy...', '....yyyy....', '...yyyy.....', '..yyyyyyy...', '....wyyy....', '....yyy.....', '...yyy......', '...yy.......', '..yy........', '..y.........', '............'],
  meteor: ['..........oo', '........ooy.', '......royo..', '.....rooy...', '...rrooy....', '..dSSoo.....', '.dSsSSr.....', '.dssSdS.....', '.dSSSSd.....', '..dSdS......', '............', '............'],
  asteroid: ['.........roo', '......rrooyy', '...dddrooyy.', '..dSSSdrooy.', '.dSssSSdroo.', 'dSssSSSSdo..', 'dSsSSdSSd...', 'dSSSSSSSd...', 'dSSdSSSSd...', '.dSSSSSd....', '..ddddd.....', '............'],
  volcano: ['...d..d.d...', '..ddd.ddd...', '...d.o.d....', '....oyo.....', '....ror.....', '...SrorS....', '...SSrSSd...', '..SSrSSrd...', '.SSSrSSrdd..', '.SSrSSSSddd.', 'SSSSSSSdddd.', '............'],
  quake: ['............', 'gggg..gggggg', 'GGGGg..GGGGG', 'bbbbB..bbbbb', 'bbbB..bbbbbb', 'bbBB.bbbbbbb', 'bbB..bbbbbbb', 'bbB...bbbbbb', 'bbbB..bbbbbb', 'bbB..bbbbbbb', 'bBB.bbbbbbbb', '............'],
  tornado: ['.wwwwwwwwww.', 'wssssssssssw', '.wwwwwwwwww.', '..sssssssS..', '...wwwwwS...', '...ssssS....', '....wwwS....', '....sssS....', '.....wS.....', '.....sS.....', '....wS......', '............'],
  wave: ['............', '......www...', '....wwaaaw..', '...waaAAaaw.', '..waaAA..aw.', '.waaAA....w.', '.waAAA......', 'waaAAAA.....', 'aaAAAAAA...a', 'aAAAAAAAAaaa', 'AAAAAAAAAAAA', '............'],
  storm: ['....sss.....', '..ssssssS...', '.sssssssSSS.', 'ssssssssSSSS', '.SSSSSSSSSS.', '............', '.a..a..a..a.', 'a..a..a..a..', '............', '..a..a..a..a', '.a..a..a..a.', '............'],
  blizzard: ['.....c......', '..c..c..c...', '...c.c.c....', '....ccc.....', '.cccccccccc.', '....ccc.....', '...c.c.c....', '..c..c..c...', '.....c......', '........w.w.', '.........w..', '........w.w.'],
  locust: ['............', '..l.........', '...l.....l..', '..gGg...l...', '.gGGGgggg...', 'kGGkGGGGGGg.', '.gGGGgGgGgG.', '..g.g..g.g..', '.g..g..g..g.', '............', '..k...k.....', '....k....k..'],
  hot: ['.....r......', '...r.r.r....', '....ooo.....', '.rrooyoorr..', '...oyyyo....', '....ooo.....', '...r.r.r....', '.....r......', '............', '.o..o..o..o.', 'o..o..o..o..', '............'],
  cold: ['.....a......', '...a.a.a....', '....ccc.....', '.aaccwccaa..', '...cwwwc....', '....ccc.....', '...a.a.a....', '.....a......', '............', '.c..c..c..c.', 'c..c..c..c..', '............'],
  nuke: ['...ooooo....', '.ooyyyyyoo..', 'ooyywwwyyoo.', 'oyywwwwwyyo.', '.roooyooor..', '...rrorr....', '.....o......', '.....o......', '....roo.....', '...rrooo....', '.dddrooddd..', '............'],
};
const TEX = { water: ['2473a8', '4fb4dc', '3b95c4', 'bfeaf2'], lava: ['9c2f2a', 'e8553e', 'ff9a3c', 'ffd95e'], soil: ['5f3b26', '7a5233', '8a6340', '6d4729'], sand: ['d8b26a', 'eac07a', 'f3d79a', 'cfa659'], rock: ['6d6b72', '8b8890', 'a9a59b', '7a7880'], snow: ['dcecf6', 'f8fbff', 'c6dced', 'ffffff'], ice: ['9fd0e6', 'c9ecf7', '7fb8d6', 'e8fbff'], oil: ['14111c', '241e33', '0c0a12', '3d3352'], acid: ['7fc62a', 'a8e650', '5e9c1c', 'd9ff8a'], fire: ['e8553e', 'ff9a3c', 'ffd95e', '9c2f2a'], ash: ['4a4650', '5d5862', '3a3740', '6e6973'] };
function icon(cvs, name) {
  cvs.width = cvs.height = 12; const c = cvs.getContext('2d'); if (TEX[name]) { for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) { if ((x === 1 || x === 10) && (y === 1 || y === 10)) continue; c.fillStyle = '#' + TEX[name][Math.min(3, (h2(x * 3 + name.length, y * 5) * 4) | 0)]; c.fillRect(x, y, 1, 1); } return; }
  (IC[name] || IC.hand).forEach((r, y) => [...r].forEach((k, x) => { if (PC[k]) { c.fillStyle = '#' + PC[k]; c.fillRect(x, y, 1, 1); } }));
}

/* ---------- powers ---------- */
const CATS = { shape: 'Shape', matter: 'Matter', life: 'Life', wrath: 'Wrath', miracle: 'Miracles', climate: 'Climate', lens: 'View' };
// [id, label, hint, one click only]
const TOOLS = {
  shape: [['hand', 'Look', 'Scroll to lean in. Click anything to look closer'], ['raise', 'Raise', 'Lift the land. Raise it from the sea to make islands'], ['lower', 'Lower', 'Press the land down. Dig below the sea and water rushes in'], ['level', 'Level', 'Flatten everything to the height where you start'], ['smooth', 'Smooth', 'Soften cliffs and ridges']],
  matter: [['water', 'Water', 'Flows downhill, fills basins, quenches lava, feeds plants'], ['lava', 'Lava', 'Burns what it touches, cools to basalt, shatters to obsidian in water'], ['fire', 'Fire', 'Spreads with the wind through dry plants and wooden homes'], ['soil', 'Soil', 'Lay down fertile ground'], ['sand', 'Sand', 'Slides into dunes. Lightning and lava fuse it to glass'], ['rock', 'Rock', 'Holds steep cliffs, resists the river'], ['snow', 'Snow', 'Smothers fire, melts into water'], ['ice', 'Ice', 'Freezes water into a bridge people can cross'], ['oil', 'Oil', 'Creeps, floats, and burns for a long time'], ['acid', 'Acid', 'Eats through ground, plants and walls. Water dilutes it'], ['ash', 'Ash', 'Looks dead, but plants love it'], ['ore', 'Ore', 'Metal veins for miners']],
  life: [['people', 'Tribe', 'Set a new tribe on the land', 1], ['forest', 'Forest', 'Seeds become whatever tree suits the climate'], ['grass', 'Meadow', 'Rich, moist, growing ground'], ['animal', 'Animals', 'Release a herd', 1], ['bless', 'Bless', 'Heal, feed and calm the people here. Answers prayers'], ['idea', 'Inspire', 'Give a people 20 years of quick invention', 1], ['plague', 'Plague', 'Sicken a town. Survivors pass on what they learned', 1]],
  wrath: [['bolt', 'Lightning', 'Strikes fire. Hold to keep striking'], ['meteor', 'Meteor', 'Leaves a crater and a ring of fire', 1], ['asteroid', 'Asteroid', 'Ends an age. Its dust chills the whole world', 1], ['volcano', 'Volcano', 'Builds its own mountain, then pours', 1], ['quake', 'Quake', 'Tears a fault: one side rises, the other drops', 1], ['wave', 'Tsunami', 'Click open sea to send a wall of water ashore', 1], ['tornado', 'Tornado', 'Wanders with the wind and rips up what it finds', 1], ['storm', 'Rainstorm', 'Heavy rain, floods and lightning', 1], ['blizzard', 'Blizzard', 'Buries the land in snow', 1], ['locust', 'Locusts', 'Strip fields and meadows bare', 1], ['nuke', 'Atom blast', 'Fire, then years of poisoned ground', 1]],
  miracle: [['sea', 'Part the sea', 'Click water between two shores to open a dry path for a while', 1], ['dragon', 'Dragon', 'Hunts towns and burns them. Enough brave people can bring it down', 1], ['colossus', 'Colossus', 'A walking mountain. If it falls, the mountain stays', 1], ['eden', 'Eden', 'Turn any land, even a wasteland, into a garden', 1]],
};
const CL = [['temp', 'Temperature', -30, 30, 1, v => (v > 0 ? '+' : '') + v + '°'], ['rain', 'Rainfall', 0, 3, .1, v => Math.round(v * 100) + '%'], ['sea', 'Sea level', -20, 30, 1, v => (v > 0 ? '+' : '') + v], ['wind', 'Wind', 0, 4, .1, v => v < .4 ? 'Still' : v < 1.6 ? 'Breeze' : v < 2.8 ? 'Gale' : 'Howling'], ['dir', 'Wind from', 0, 6.2, .1, v => ['west', 'northwest', 'north', 'northeast', 'east', 'southeast', 'south', 'southwest'][Math.round(v / .785) % 8]]];
const PRE = [['Gentle', { temp: 0, rain: 1, sea: 0, wind: 1 }], ['Ice age', { temp: -17, rain: .7, sea: -4, wind: 1.6 }], ['Greenhouse', { temp: 13, rain: 1.5, sea: 4, wind: 1.4 }], ['Endless drought', { temp: 7, rain: .08, sea: -5, wind: 1.8 }], ['Great flood', { temp: 2, rain: 3, sea: 18, wind: 2 }], ['Snowball', { temp: -30, rain: 1, sea: -8, wind: 2.4 }], ['Inferno', { temp: 30, rain: .2, sea: 6, wind: 2 }]];

let dock = false, lastCat = 'shape'; // the tray of powers stays shut until a group is chosen
function renderCats() { if (cat !== lastCat) { dock = true; lastCat = cat; } $('cats').innerHTML = `<button class="b${!dock && tool === 'hand' ? ' on' : ''}" data-c="look">Look</button>` + Object.entries(CATS).map(([k, v]) => `<button class="b${dock && k === cat ? ' on' : ''}" data-c="${k}" aria-expanded="${dock && k === cat}">${v}</button>`).join(''); }
const brushHTML = () => /shape|matter|life/.test(cat) ? `<label id="brush">Brush size<input type="range" id="size" min="2" max="40" value="${brushR}"></label>` : '';
function renderTools() {
  const el = $('tools'); el.hidden = !dock; $('stage').classList.toggle('dock', dock); if (!dock) { el.innerHTML = ''; return; }
  if (cat === 'climate') {
    el.innerHTML = '<div id="clim"><div class="pre">' + PRE.map((p, i) => `<button class="b" data-p="${i}">${p[0]}</button>`).join('') + `<button class="b${G.clim.seasons ? ' on' : ''}" id="seas">Seasons</button><button class="b${view.dayAuto ? ' on' : ''}" id="cyc">Day and night</button></div>` + CL.map(c => `<label><span>${c[1]} <b id="v_${c[0]}">${c[5](G.clim[c[0]])}</b></span><input type="range" id="c_${c[0]}" min="${c[2]}" max="${c[3]}" step="${c[4]}" value="${G.clim[c[0]]}"></label>`).join('') + '</div>';
    for (const c of CL) $('c_' + c[0]).oninput = e => { G.clim[c[0]] = +e.target.value; godTouch(null); $('v_' + c[0]).textContent = c[5](+e.target.value); };
    $('seas').onclick = () => { G.clim.seasons = !G.clim.seasons; renderTools(); }; $('cyc').onclick = () => { view.dayAuto = !view.dayAuto; view.dayT = view.dayAuto ? view.dayT : .42; renderTools(); };
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = PRE[b.dataset.p]; Object.assign(G.clim, p[1]); godTouch(null); if (p[0] === 'Gentle') { G.clim.co2 = 0; G.clim.dust = 0; } renderTools(); toast(p[0] === 'Gentle' ? 'The climate settles' : p[0] + ' begins', p[0] === 'Gentle' ? 'good' : 'bad'); log(p[0] === 'Gentle' ? 'You calmed the climate' : `You brought on: ${p[0].toLowerCase()}`, 'pray'); });
  } else if (cat === 'lens') { renderLens(); } else { el.innerHTML = TOOLS[cat].filter(t => t[0] !== 'hand').map(t => `<button class="t${t[0] === tool ? ' on' : ''}${cat === 'miracle' && rankOf(sg().belief) < NEED[t[0]] ? ' lock' : ''}" data-k="${t[0]}" aria-pressed="${t[0] === tool}"><canvas></canvas>${cat === 'miracle' && rankOf(sg().belief) < NEED[t[0]] ? `${RANKS[NEED[t[0]]][0]} belief` : t[1]}</button>`).join('') + brushHTML(); if ($('size')) $('size').oninput = e => brushR = +e.target.value; el.querySelectorAll('.t').forEach(b => { icon(b.firstChild, b.dataset.k); b.onclick = () => { if (b.classList.contains('lock')) { const r = RANKS[NEED[b.dataset.k]]; toast(`Opens at ${r[0]} belief. Answer prayers to get there`); setTab('deeds'); return; } tool = b.dataset.k; renderTools(); hint(); }; }); }
}
const tdef = () => Object.values(TOOLS).flat().find(t => t[0] === tool);
function setAngle(a) { view.angle = a; if (a !== 'above' && view.z < 2.2) { const t = townNear(CAM.x, CAM.y, 1e9); if (t && a === 'eye') flyTo(t.x, t.y, 6); } if (cat === 'lens' && dock) renderLens(); }
let hintT = 0; function hint() { const t = tdef(), h = $('hint'); h.textContent = t[2]; h.style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => h.style.opacity = 0, 5000); }

function disc(x, y, r, f) { const R = Math.ceil(r); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Math.hypot(a, b) / r; if (d > 1) continue; const X = (x | 0) + a, Y = (y | 0) + b; if (inW(X, Y)) f(Y * W + X, d, X, Y); } }
function touch(x, y, r) { for (let b = -r; b <= r + 15; b += 16) for (let a = -r; a <= r + 15; a += 16) { wake(x + a | 0, y + b | 0); slide(x + a | 0, y + b | 0); } G.hDirty = true; }
let lvlH = 30, lastGood = 0;
const inkOf = { soil: SOIL, sand: SAND, rock: ROCK, ash: ASH, ore: ORE };
function apply(x, y, first) {
  const r = brushR; if (!inW(x | 0, y | 0) && tool !== 'hand') return; if (tool !== 'hand') godTouch(x, y, first); const deep = tool === 'raise' && wat[(y | 0) * W + (x | 0)] > 0; if (deep && hgt[(y | 0) * W + (x | 0)] < G.sea - 4) sg().stat.wasDeep = (y >> 4) * 64 + (x >> 4); const i0 = (y | 0) * W + (x | 0);
  if (first && tool === 'level') lvlH = hgt[i0] + (wat[i0] > 1 ? 0 : 0);
  switch (tool) {
    case 'raise': case 'lower': { const s = tool === 'raise' ? 1 : -1; disc(x, y, r, (i, d, X, Y) => { const k = (1 - d * d) * .75 * s * (.75 + h2(X, Y) * .5); if (s > 0 && hgt[i] > 110) return; if (s < 0 && wat[i] > 0) { hgt[i] = Math.max(1, hgt[i] + k); } else setH(i, hgt[i] + k); if (hgt[i] > 74 && S1[i * 4] === SOIL && h2(X, Y) < .3) S1[i * 4] = ROCK; }); if (s > 0 && sg().stat.wasDeep === (y >> 4) * 64 + (x >> 4) && wat[i0] < .05 && hgt[i0] > G.sea) sg().stat.island = 1; touch(x, y, r); snd('dig'); break; }
    case 'level': disc(x, y, r, (i, d) => setH(i, hgt[i] + (lvlH - hgt[i]) * .14 * (1.1 - d))); touch(x, y, r); break;
    case 'smooth': disc(x, y, r, (i, d, X, Y) => { if (X > 1 && Y > 1 && X < W - 2 && Y < H - 2) setH(i, hgt[i] * .6 + (hgt[i - 1] + hgt[i + 1] + hgt[i - W] + hgt[i + W]) * .1); }); touch(x, y, r); break;
    case 'water': disc(x, y, r, (i, d) => { wat[i] = Math.min(60, wat[i] + .35 * (1.1 - d)); S1[i * 4 + 3] = 255; }); touch(x, y, r); snd('pour'); break;
    case 'lava': disc(x, y, Math.max(2, r * .6), (i, d, X, Y) => addLava(X, Y, .4 * (1.1 - d))); snd('dig'); break;
    case 'fire': disc(x, y, r * .7, i => { if (rnd() < .06) ignite(i, true); }); break;
    case 'soil': case 'sand': case 'rock': case 'ash': case 'ore': disc(x, y, r, (i, d, X, Y) => { if (bAt[i]) return; if (d < .75 + h2(X, Y) * .3) { S1[i * 4] = inkOf[tool]; if (tool !== 'soil') S1[i * 4 + 1] = Math.min(S1[i * 4 + 1], tool === 'sand' ? 30 : 60); if (tool !== 'ash' && rnd() < .35) setH(i, hgt[i] + .4 * (1 - d)); if (tool === 'rock' && tree[i]) setTree(i, 0); } }); touch(x, y, r); break;
    case 'snow': disc(x, y, r, (i, d) => { if (wat[i] < .1) S1[i * 4 + 2] = Math.min(255, S1[i * 4 + 2] + 30 * (1.2 - d)); if (S2[i * 4]) S2[i * 4] = 1; const g = gidx(i % W, i / W | 0); dT[g] = Math.max(-25, dT[g] - .02); }); break;
    case 'ice': disc(x, y, r, (i) => { if (wat[i] > .04) S2[i * 4 + 1] = 255; else S1[i * 4 + 2] = Math.min(255, S1[i * 4 + 2] + 20); const g = gidx(i % W, i / W | 0); dT[g] = Math.max(-34, dT[g] - .16); }); break;
    case 'oil': disc(x, y, r * .6, i => { const q = i * 4 + 2; if (S2[q] < 128) S2[q] = Math.min(126, S2[q] + 14); }); break;
    case 'acid': disc(x, y, r * .5, i => { S2[i * 4 + 2] = Math.min(250, Math.max(140, S2[i * 4 + 2]) + 12); }); break;
    case 'forest': disc(x, y, r, (i, d, X, Y) => { if (rnd() < .012) { S1[i * 4 + 3] = Math.max(S1[i * 4 + 3], 90); if (S1[i * 4] === SAND && Tc[gidx(X, Y)] < 25) S1[i * 4] = SOIL; if (trySeed(i, X, Y, ri(3))) lastGood++; } }); break;
    case 'grass': disc(x, y, r, (i, d) => { if (rnd() < .3 && wat[i] < .1 && !bAt[i]) { const q = i * 4; if (S1[q] !== PATH && S1[q] !== ROAD) S1[q] = SOIL; S1[q + 1] = Math.min(255, S1[q + 1] + 40); S1[q + 3] = Math.max(S1[q + 3], 170); if (S2[q + 3]) S2[q + 3] >>= 1; } }); { const g = gidx(x | 0, y | 0), k = Math.max(1, r >> 2); for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const j = g + b * GW + a; if (j >= 0 && j < GN) baseM[j] = Math.min(.85, baseM[j] + .008); } } break;
    case 'bless': for (const p of people) if (Math.hypot(p.x - x, p.y - y) < r + 6) { p.hp = Math.min(100, p.hp + 4); if (p.sick) { p.sick = 0; p.imm = 1; } p.hun = 0; } for (const t of towns) if (!t.dead && Math.hypot(t.x - x, t.y - y) < r + 26) { t.food += .5 + t.pop * .02; t.sickT = 0; } if (first || G.tick % 90 === 0) godAct(x, y, true, r); disc(x, y, r, (i, d, X, Y) => { if (S2[i * 4]) S2[i * 4] = 1; if (rnd() < .006) part(X, Y, 1, 0, 0, .16, 0xff80f0ff, 40, 2); }); { const g = gidx(x | 0, y | 0); dT[g] *= .9; } break;
    case 'bolt': if (first || rnd() < .10) { bolt(x + (first ? 0 : (rnd() - .5) * r * 2), y + (first ? 0 : (rnd() - .5) * r * 2)); if (first) godAct(x, y, false, 20); } break;
  }
  if (!first) return;
  const bad = m => { log(m, 'bad', null, x | 0, y | 0); godAct(x, y, false); };
  switch (tool) {
    case 'sea': case 'dragon': case 'colossus': case 'eden': miracle(tool, x, y); break;
    case 'people': { let ok = null; for (let k = 0; k < 60 && !ok; k++) { const X = x + (k ? (rnd() - .5) * k : 0) | 0, Y = y + (k ? (rnd() - .5) * k : 0) | 0; if (inW(X, Y) && X > 24 && Y > 40 && X < W - 24 && Y < H - 20 && wat[Y * W + X] < .1 && !lava[Y * W + X] && !bAt[Y * W + X]) ok = [X, Y]; } if (!ok) return toast('People need dry land', 'bad'); if (civs.filter(c => !c.dead).length >= 16) return toast('The world already holds sixteen peoples'); const c = seedTribe(ok[0], ok[1]); if (c) toast(`The ${c.name} wake to a new world`, 'good'); break; }
    case 'animal': for (let k = 0; k < 7; k++) spawnAnimal(clamp(x + ri(21) - 10 | 0, 3, W - 4), clamp(y + ri(15) - 7 | 0, 3, H - 4)); break;
    case 'idea': { const t = townNear(x, y, 90); if (!t) return toast('No town is close enough to hear you'); t.civ.bless = 400; godAct(t.x, t.y, true, 10); log(`You whispered to the ${t.civ.name}. Their minds race`, 'good', t.civ, t.x, t.y); toast(`The ${t.civ.name} are inspired`, 'great'); break; }
    case 'plague': { const t = townNear(x, y, 80); if (!t) return toast('Click near a town'); infect(t, 5); godAct(t.x, t.y, false, 10); break; }
    case 'meteor': meteor(x, y, 8 + brushR * .55); bad('You threw a meteor'); break;
    case 'asteroid': meteor(x, y, 38 + brushR * .5); bad('You dropped an asteroid. The sky went dark'); break;
    case 'volcano': volcano(x, y); bad('A volcano is rising'); break;
    case 'quake': quake(x, y, .7 + brushR * .025); bad('The earth split open'); break;
    case 'wave': if (gW[gidx(x | 0, y | 0)] < 2) return toast('Click on open water'); tsunami(x, y); bad('A great wave rose from the sea'); break;
    case 'tornado': tornado(x, y); bad('A tornado touched down'); break;
    case 'storm': storm(x, y, false); { const t = townNear(x, y, 90); if (t && cropFit(t.civ, t.x, t.y) < .3) { log('You sent rain to dry land', 'good', null, x | 0, y | 0); godAct(x, y, true); } else bad('You sent a storm'); } break;
    case 'blizzard': storm(x, y, true); bad('You sent a blizzard'); break;
    case 'locust': locusts(x, y); bad('Locusts darken the sky'); break;
    case 'nuke': boom(x, y, 22 + brushR * .4, 8, { rad: 1, fire: .9 }); G.clim.dust += 1.5; bad('You split the atom above the land'); break;
  }
}
function townNear(x, y, r) { let b = null, bd = r; for (const t of towns) if (!t.dead) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; b = t; } } return b; }

/* ---------- camera and pointer ---------- */
const cvs = $('view'), pts = new Map(); let pan = null, pinch = null, stroke = false, moved = 0, last = null;
const minZ = () => Math.max(.16, Math.min(cvs.clientWidth / 1700, cvs.clientHeight / 1180));
const toW = (sx, sy) => toWorld(sx, sy);
function clampCam() { const vw = cvs.clientWidth / view.z, vh = cvs.clientHeight / view.z, w = TB.x1 - TB.x0, h = TB.vy1 - TB.vy0; view.x = vw > w ? W / 2 - 75 - vw / 2 : clamp(view.x, TB.x0, TB.x1 - vw); view.y = vh > h ? (TB.vy0 + TB.vy1) / 2 - vh / 2 : clamp(view.y, TB.vy0, TB.vy1 - vh); }
function zoomAt(z, sx, sy) { z = clamp(z, minZ(), 16); const [a, b] = anchor(sx, sy); view.z = z; const [p, q] = anchor(sx, sy); view.x += a - p; view.y += b - q; clampCam(); }
let fly = null, zIdle = 9; function flyTo(x, y, z) { fly = { x, y, z: z || Math.max(Math.round(view.z), 5) }; }
const loc = e => { const r = cvs.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cvs.addEventListener('contextmenu', e => e.preventDefault());
cvs.addEventListener('pointerdown', e => {
  cvs.focus({ preventScroll: true }); cvs.setPointerCapture(e.pointerId); const p = loc(e); pts.set(e.pointerId, p); mouse.x = p[0]; mouse.y = p[1]; mouse.in = true; fly = null; moved = 0;
  if (pts.size === 2) { stroke = false; pan = null; const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
  if (e.button || tool === 'hand' || keys.has(' ') || propAt(...p)) { pan = [p[0], p[1], view.x, view.y, e.button]; return; }
  const [x, y] = toW(...p); stroke = true; last = [x, y]; if (e.pointerType === 'touch') { const id = e.pointerId; setTimeout(() => { if (stroke && pts.has(id) && pts.size === 1) apply(x, y, true); }, 70); } else apply(x, y, true);
});
cvs.addEventListener('pointermove', e => {
  const p = loc(e); mouse.x = p[0]; mouse.y = p[1]; mouse.in = e.pointerType !== 'touch'; if (pts.has(e.pointerId)) { const o = pts.get(e.pointerId); moved += Math.hypot(p[0] - o[0], p[1] - o[1]); pts.set(e.pointerId, p); }
  if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; view.x -= (m[0] - pinch.m[0]) / view.z; view.y -= (m[1] - pinch.m[1]) / view.z; pinch.m = m; zoomAt(pinch.z * d / pinch.d, m[0], m[1]); }
  else if (pan) { const q0 = anchor(pan[0], pan[1]), q1 = anchor(p[0], p[1]); view.x += q0[0] - q1[0]; view.y += q0[1] - q1[1]; pan[0] = p[0]; pan[1] = p[1]; if (moved > 6) { follow = false; setWatch(false); } clampCam(); }
});
const upP = e => { const tap = pan && moved < 7 && pan[4] === 0 && (tool === 'hand' || propAt(...loc(e))) && e.type === 'pointerup'; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { pan = null; stroke = false; } if (tap) { const q = loc(e), pr = propAt(...q); if (pr) { pr.act(); return; } const t = labelAt(...q); if (t) { selT = t; sel = selCell = selCiv = null; follow = false; if (view.far) flyTo(t.x, t.y, 4); $('side').hidden = false; setTab('look'); } else pick(...toW(...q), q); } };
cvs.addEventListener('pointerup', upP); cvs.addEventListener('pointercancel', upP); cvs.addEventListener('pointerleave', () => { mouse.in = false; });
cvs.addEventListener('wheel', e => { e.preventDefault(); fly = null; zIdle = 0; setWatch(false); const p = loc(e); zoomAt(view.z * Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? .012 : .0022)), p[0], p[1]); }, { passive: false });
const keys = new Set();
addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName) && e.target.type === 'text') return; const k = e.key.toLowerCase(); keys.add(k); if (k === ' ' && e.target === cvs) { e.preventDefault(); if (!e.repeat) setSpeed(speed ? 0 : 1); } if (k === 'escape') { $('menu').hidden = true; tool = 'hand'; dock = false; $('side').hidden = $('more').hidden = true; renderCats(); renderTools(); hint(); } if (k === '[') setBrush(-3); if (k === ']') setBrush(3); if ((k === '+' || k === '=') && e.target === cvs) zoomAt(view.z * 1.3, cvs.clientWidth / 2, cvs.clientHeight / 2); if (k === '-' && e.target === cvs) zoomAt(view.z / 1.3, cvs.clientWidth / 2, cvs.clientHeight / 2); if (e.target === cvs && k.startsWith('arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function setBrush(d) { brushR = clamp(brushR + d, 2, 40); if ($('size')) $('size').value = brushR; }

function pick(x, y, at) {
  let b = null, bd = Math.max(5, 9 / view.z * 2); for (const p of people) { const d = Math.hypot(p.x + .5 - x, p.y - 2 - y); if (d < bd) { bd = d; b = p; } }
  let hitB = null;
  if (CAM.k > .5 && at) { // leaning view: choose what is drawn under the pointer
    b = null; bd = 16; const u = (o, dx, h) => { const g = relief(o.x + dx, o.y), q = proj(o.x + dx, o.y + 1, g); return q[2] > 0 && !hiddenAt(o.x + dx, o.y, g + 3) ? Math.hypot(q[0] - at[0], q[1] - h * q[2] - at[1]) : 1e9; };
    for (const p of people) { const d = u(p, .5, 2.5); if (d < bd) { bd = d; b = p; } }
    if (!b) { let m = 26; for (const o of blds.values()) { const d = u(o, o.w / 2, 5); if (d < m) { m = d; hitB = o; } } if (hitB) { x = hitB.x + 4; y = hitB.y - 1; } }
  }
  sel = b; selT = null; selCell = null; selCiv = null; follow = false; if (!b) { const X = x | 0, Y = y | 0; if (!inW(X, Y)) return; const bl = blds.get(bAt[Y * W + X] || (Y + 4 < H ? bAt[(Y + 4) * W + X] : 0)); selT = bl ? bl.town : null; selCell = [X, Y, bl]; }
  setTab('look'); $('side').hidden = false;
}

/* ---------- panels ---------- */
function setTab(t) { tab = t; document.querySelectorAll('#tabs .b').forEach(b => b.classList.toggle('on', b.dataset.t === t)); renderPane(true); }
const col = c => `rgb(${c.col.join()})`;
const mt = (v, m = 100) => `<span class="mt"><i style="width:${clamp(v / m * 100, 0, 100)}%"></i></span>`, row = (a, b) => `<div class="row"><span>${a}</span>${b.startsWith('<') ? b : `<span>${b}</span>`}</div>`;
const STN = { cold: 'Cold', heat: 'Heat', drought: 'Drought', flood: 'Floods', quake: 'Earthquakes', fire: 'Fire', storm: 'Storms', plague: 'Plague', sky: 'Falling sky', famine: 'Hunger' };
const JOBN = { farm: 'Farmer', forage: 'Forager', wood: 'Woodcutter', stone: 'Miner', build: 'Builder', study: 'Scholar', pray: 'Priest', craft: 'Maker', trade: 'Trader', fight: 'Soldier', levee: 'Levee builder', '': 'Settling in' };
let paneKey = '', paneHeld = false; $('pane').addEventListener('pointerdown', () => paneHeld = true); addEventListener('pointerup', () => setTimeout(() => paneHeld = false, 60)); addEventListener('pointercancel', () => paneHeld = false);
function renderPane(force) {
  if ($('side').hidden || paneHeld && !force) return; const el = $('pane'); let h = '';
  if (tab === 'civ') {
    if (selCiv && !selCiv.dead) h = civCard(selCiv); else {
      const A = civs.filter(c => !c.dead).sort((a, b) => b.pop - a.pop);
      h = (A.length ? '' : '<p>No one lives here yet. Choose Life, then Tribe, and click dry land.</p>') + A.map(c => `<button class="civ" data-civ="${c.id}"><span class="sw" style="background:${col(c)}"></span><b>${esc(c.name)}</b><em>${c.pop}</em><small>${ERAS[c.era]} Age, ${c.towns || 1} town${c.towns === 1 ? '' : 's'}${Object.keys(c.war).length ? ', at war' : ''}</small></button>`).join('') + (hist.length > 2 ? '<h2>Population</h2><canvas id="graph"></canvas>' : '');
      const D = civs.filter(c => c.dead).slice(-5); if (D.length) h += '<h2>Lost peoples</h2><p>' + D.map(c => esc(c.name)).join(', ') + '</p>';
    }
  } else if (tab === 'log') h = chron.slice(0, 90).map((c, i) => `<button class="log ${c.kind}" data-log="${i}"><i>${c.y}</i><span>${esc(c.msg)}</span></button>`).join('') || '<p>Nothing has happened yet.</p>';
  else if (tab === 'deeds') h = deedsCard(); else h = lookCard();
  if (h !== paneKey || force) { paneKey = h; const s = el.scrollTop; el.innerHTML = h; el.scrollTop = force ? 0 : s; }
  const g = $('graph'); if (g) graph(g);
}
function civCard(c) {
  const st = Object.entries(c.st).filter(([k, v]) => STN[k] && v > 3).sort((a, b) => b[1] - a[1]).slice(0, 5), kn = TECH.filter(t => c.t[t.id]), cur = c.cur && TID[c.cur]; const rel = civs.filter(o => o !== c && !o.dead && (c.rel[o.id] != null));
  return `<button class="b" data-back="1">All peoples</button><h2><span class="sw" style="display:inline-block;background:${col(c)}"></span> ${esc(c.name)}</h2><p>${ERAS[c.era]} Age. ${c.pop} people in ${c.towns || 1} town${c.towns === 1 ? '' : 's'}, ${Math.round(year() - c.born)} years old.</p>` +
    (cur ? row('Working on', esc(cur.n)) + row('Progress', mt(c.rp, cur.c)) : '') + row('Faith in you', mt(c.faith)) + row('Fear of you', mt(c.fear)) +
    (st.length ? '<h2>What they have suffered</h2>' + st.map(([k, v]) => row(STN[k], mt(v))).join('') : '') +
    `<h2>How they adapted</h2><div class="tags">${kn.filter(t => t.ad).map(t => `<span class="ad" title="${esc(t.d)}">${t.n}</span>`).join('') || '<span class="no">Life has been easy so far</span>'}</div><h2>What they know</h2><div class="tags">${kn.filter(t => !t.ad).reverse().map(t => `<span title="${esc(t.d)}">${t.n}</span>`).join('') || '<span class="no">Only fire</span>'}</div>` +
    (rel.length ? '<h2>Neighbours</h2>' + rel.map(o => row(esc(o.name), c.war[o.id] ? 'War' : c.rel[o.id] > 35 ? 'Allies' : c.rel[o.id] > 5 ? 'Friendly' : c.rel[o.id] > -25 ? 'Wary' : 'Hostile')).join('') : '') +
    '<h2>Towns</h2>' + towns.filter(t => !t.dead && t.civ === c).sort((a, b) => b.pop - a.pop).map(t => `<button class="civ" data-town="${t.id}"><span></span><b>${esc(t.name)}</b><em>${t.pop}</em></button>`).join('');
}
function lookCard() {
  if (sel && sel.hp > 0) {
    const p = sel, a = Math.floor(age(p)); const doing = p.mig ? 'Travelling to a new home' : p.fgt > 0 ? 'Fighting' : !adult(p) ? 'Playing' : p.st === 3 ? `Carrying ${p.car} home` : p.st === 2 ? (p.job2 === 'walk' ? 'Resting' : 'Working') : 'On the way';
    return `<h2>${esc(heroName(p))}</h2><p>${a < 13 ? 'Child' : JOBN[p.job] || 'Forager'} of the ${esc(p.civ.name)}, living in ${esc(p.town.name)}. ${doing}.</p><div class="acts"><button class="b${follow ? ' on' : ''}" data-follow="1">Follow</button><button class="b" data-civ="${p.civ.id}">Their people</button></div>` + heroActs(p) +
      row('Age', String(a)) + row('Generation', String(p.gen)) + row('Health', mt(p.hp)) + row('Hunger', mt(p.hun, 12)) + (p.ma ? row('Parents', `${esc(p.ma)} and ${esc(p.pa)}`) : '') + (p.mate ? row('Partner', esc(p.mate.name)) : '') + row('Children', String(p.kids)) +
      '<h2>Inherited</h2>' + ['Bears cold', 'Bears heat', 'Vigour', 'Curiosity', 'Fertility'].map((n, k) => row(n, mt(p.g[k], 1.6))).join('') + '<p>Children mix their parents and change a little. Harsh climates decide who lives to pass it on.</p>';
  }
  if (sel) return `<h2>${esc(sel.name)}</h2><p>Died at ${Math.floor(age(sel))} of ${esc(sel.why || 'age')}, leaving ${sel.kids} child${sel.kids === 1 ? '' : 'ren'}.</p>`;
  let h = ''; const b = selCell && selCell[2];
  if (selT && !selT.dead) { const t = selT, c = t.civ, n = t.blds.length; const av = k => t.ppl.reduce((s, p) => s + p.g[k], 0) / Math.max(1, t.ppl.length); h += `<h2>${esc(t.name)}</h2><p>${b && blds.has(b.id) ? (b.k === 'house' ? HNAME[b.tier] : BNAME[b.k]) + (b.who ? ' of ' + esc(b.who) : '') + (b.prog < 1 ? ', under construction. ' : '. ') : ''}A town of the ${esc(c.name)}, founded in year ${Math.floor(t.born)}.</p><div class="acts"><button class="b" data-civ="${c.id}">Their people</button></div>` + row('People', String(t.pop)) + row('Room for', String(t.cap)) + row('Buildings', String(n)) + row('Food', String(t.food | 0)) + row('Wood', String(t.wood | 0)) + row('Stone', String(t.stone | 0)) + row('Metal', String(t.ore | 0)) + row('Soil yield', mt(cropFit(c, t.x, t.y) * 100)) + row('Bears cold', mt(av(0), 1.6)) + row('Bears heat', mt(av(1), 1.6)) + (t.sickT > 0 ? '<p>Plague is spreading here.</p>' : ''); }
  if (selCell) { const [x, y] = selCell, i = y * W + x, q = i * 4, g = gidx(x, y); h += `<h2>Ground</h2>` + row('Material', lava[i] > .02 ? 'Lava' : S2[q + 1] > 100 ? 'Ice' : wat[i] > .1 ? 'Water' : MATN[S1[q]]) + row('Temperature', Math.round(Tc[g]) + '°C') + (wat[i] > .1 ? row('Water depth', wat[i].toFixed(1)) : row('Moisture', mt(S1[q + 3], 255)) + row('Plants', mt(S1[q + 1], 255))) + row('Above sea', (hgt[i] - G.sea).toFixed(1)) + (tree[i] ? row('Tree', ['Oak', 'Pine', 'Palm', 'Cactus', 'Birch', 'Dead tree'][(tree[i] - 1) >> 2]) : '') + (S2[q + 3] > 5 ? row('Radiation', mt(S2[q + 3], 220)) : ''); }
  return h || '<p>Choose Look, then click a person, a town, or any patch of ground.</p>';
}
function graph(cv) {
  const w = cv.width = cv.clientWidth, h = cv.height = 84, c = cv.getContext('2d'); let mx = 20; for (const e of hist) mx = Math.max(mx, e.p.reduce((s, q) => s + q[1], 0)); const n = hist.length, bw = w / n;
  hist.forEach((e, i) => { let y = h; for (const [k, v] of e.p.slice().sort((a, b) => a[0] - b[0])) { const q = v / mx * (h - 8); c.fillStyle = `rgb(${CIVCOL[k].join()})`; c.fillRect(Math.floor(i * bw), Math.round(y - q), Math.ceil(bw), Math.ceil(q) + 1); y -= q; } });
}
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { if (b.dataset.t === 'civ') selCiv = null; setTab(b.dataset.t); } };
$('pane').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.civ) { selCiv = civs[d.civ]; const t = towns.filter(t => !t.dead && t.civ === selCiv).sort((a, b) => b.pop - a.pop)[0]; if (t && tab !== 'look') flyTo(t.x, t.y); setTab('civ'); }
  else if (d.back) { selCiv = null; renderPane(true); } else if (d.town) { selT = towns[d.town]; sel = null; selCell = null; flyTo(selT.x, selT.y); setTab('look'); }
  else if (d.log) { const l = chron[d.log]; if (l && l.x != null) flyTo(l.x, l.y2); } else if (d.follow) { follow = !follow; if (follow && view.z < 5) view.tz = 6; renderPane(true); }
});
function toast(m, k = '', x = null, y = null) { const d = document.createElement(x == null ? 'div' : 'button'); d.className = k; d.textContent = m; if (x != null) d.onclick = () => { setWatch(false); flyTo(x, y); d.remove(); }; $('toast').append(d); while ($('toast').children.length > 1) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
const LENS = ['Natural', 'Temperature', 'Moisture', 'Height', 'Nations'];
function renderLens() { $('tools').innerHTML = '<div id="lens">' + [['room', 'Whole room'], ['table', 'Table'], ['eye', 'Eye level'], ['above', 'From above']].map(a => `<button class="b${a[0] === view.angle ? ' on' : ''}" data-ang="${a[0]}">${a[1]}</button>`).join('') + '<button class="b" data-turn="1">Turn left</button><button class="b" data-turn="-1">Turn right</button><span style="flex:none;width:14px"></span>' + LENS.map((l, i) => `<button class="b${i === view.mode ? ' on' : ''}" data-l="${i}">${l}</button>`).join('') + `<button class="b${view.clouds ? ' on' : ''}" id="cl" aria-pressed="${view.clouds}">Clouds</button><button class="b${view.borders ? ' on' : ''}" id="bo" aria-pressed="${!!view.borders}">Borders</button><button class="b${OV.labels ? ' on' : ''}" id="nm" aria-pressed="${OV.labels}">Names</button></div>`; $('lens').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ang === 'room') { setWatch(false); follow = false; fly = { x: W / 2 - 75, y: (TB.vy0 + TB.vy1) / 2, z: minZ() }; } else if (b.dataset.ang) setAngle(b.dataset.ang); else if (b.dataset.turn) view.yaw = clamp(view.yaw + b.dataset.turn * .22, -.9, 1.3); else if (b.id === 'cl') view.clouds = !view.clouds; else if (b.id === 'nm') OV.labels = !OV.labels; else if (b.id === 'bo') view.borders = view.borders ? 0 : 1; else view.mode = +b.dataset.l; renderLens(); }; }
function setSpeed(s) { speed = s; rT = 0; $('sR').textContent = s ? '' : 'Paused'; document.querySelectorAll('[data-sp]').forEach(b => b.classList.toggle('on', +b.dataset.sp === s)); }
$('speed').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.sp) setSpeed(+b.dataset.sp); else if (b.id === 'snd') { soundOn = !soundOn; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch { soundOn = false; } b.textContent = soundOn ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', soundOn); b.classList.toggle('on', soundOn); } else if (b.id === 'menuB') { $('menu').hidden = false; $('seed').value = Math.random().toString(36).slice(2, 8); } else if (b.id === 'sideB') { $('side').hidden = !$('side').hidden; $('more').hidden = true; renderPane(true); } };
$('cats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c; if (c === 'look' || dock && c === cat) { dock = false; tool = 'hand'; } else { dock = true; cat = lastCat = c; if (!TOOLS[c] || !TOOLS[c].some(t => t[0] === tool)) tool = 'hand'; } renderCats(); renderTools(); hint(); });
$('moreB').onclick = e => { e.stopPropagation(); const m = $('more'); m.hidden = !m.hidden; $('moreB').setAttribute('aria-expanded', !m.hidden); };
cvs.addEventListener('pointerdown', () => { $('more').hidden = true; $('moreB').setAttribute('aria-expanded', false); });
$('mapB').onclick = e => { e.stopPropagation(); const v = $('stage').classList.toggle('map'); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-pressed', v); };
$('shut').onclick = () => { $('side').hidden = true; };
$('tribes').oninput = e => $('nT').textContent = e.target.value; $('close').onclick = () => $('menu').hidden = true;
$('mk').onclick = () => { const s = $('seed').value.trim() || 'genesis'; let n = 7; for (const c of s) n = Math.imul(n, 31) + c.charCodeAt(0) | 0; $('menu').hidden = true; create(Math.abs(n) % 1e6, +$('tribes').value); };

/* ---------- minimap ---------- */
const mini = $('mini'), mc = mini.getContext('2d'), mi = mc.createImageData(176, 110);
function drawMini() {
  for (let y = 0; y < 110; y++) for (let x = 0; x < 176; x++) { const i = ((y + .5) * H / 110 | 0) * W + ((x + .5) * W / 176 | 0), q = i * 4, g = gidx(i % W, i / W | 0), k = (y * 176 + x) * 4; let c; const w = wat[i];
    if (lava[i] > .05 || S2[q]) c = [255, 120, 40]; else if (S2[q + 1] > 120) c = [200, 226, 240]; else if (w > .3) c = w > 12 ? [20, 62, 104] : w > 4 ? [30, 100, 146] : [66, 160, 180]; else if (S1[q + 2] > 100) c = [236, 244, 250]; else if (S1[q + 1] > 110) { const m = S1[q + 3]; c = m > 90 ? [84, 142, 64] : [168, 160, 84]; } else c = [[126, 92, 60], [228, 200, 136], [126, 122, 124], [66, 62, 70], [92, 86, 86], [50, 44, 70], [170, 220, 210], [150, 140, 130]][S1[q]] || [150, 130, 110];
    if (terr[g] && w <= .3) { const t = CIVCOL[terr[g] - 1]; c = [c[0] * .6 + t[0] * .4, c[1] * .6 + t[1] * .4, c[2] * .6 + t[2] * .4]; }
    const s = 1 + clamp((hgt[i] - hgt[Math.max(0, i - 3)]) * .05, -.25, .25); mi.data[k] = c[0] * s; mi.data[k + 1] = c[1] * s; mi.data[k + 2] = c[2] * s; mi.data[k + 3] = 255; }
  mc.putImageData(mi, 0, 0); mc.fillStyle = '#fff'; for (const t of towns) if (!t.dead) mc.fillRect(t.x * 176 / W - 1 | 0, t.y * 110 / H - 1 | 0, 2, 2);
  const s = 176 / W; mc.strokeStyle = '#ff7d5c'; mc.lineWidth = 2; mc.strokeRect(view.x * s, view.y * s, cvs.clientWidth / view.z * s, cvs.clientHeight / view.z * s);
}
const mGo = e => { if (e.buttons || e.type === 'pointerdown') { const r = mini.getBoundingClientRect(); fly = null; follow = false; view.x = (e.clientX - r.left) / r.width * W - cvs.clientWidth / view.z / 2; view.y = (e.clientY - r.top) / r.height * H - cvs.clientHeight / view.z / 2; clampCam(); } };
mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); mGo(e); }); mini.addEventListener('pointermove', mGo);

/* ---------- saving, in this browser ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('tiny-genesis', 1); r.onupgradeneeded = () => r.result.createObjectStore('w'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const BIG = { hgt, wat, lava, S1, S2, tree, wear, bAt, cloud, smoke, rainA, dT, baseM, tN, terr };
async function saveW() { try { const d = await db(); const { parts, ...g } = G; const fl = FL.slice(0, G.nf); await new Promise((ok, no) => { const t = d.transaction('w', 'readwrite'); t.objectStore('w').put({ v: 1, big: BIG, fl, G: g, seaApplied, civs, towns, people, blds, chron, hist, bFree, bNext, pid }, 'auto'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); d.close(); return true; } catch { return false; } }
async function loadW() {
  let s; try { const d = await db(); s = await new Promise((ok, no) => { const r = d.transaction('w').objectStore('w').get('auto'); r.onsuccess = () => ok(r.result); r.onerror = no; }); d.close(); } catch { return false; } if (!s || s.v !== 1) return false;
  for (const k in BIG) BIG[k].set(s.big[k]); fx.fill(0); fy.fill(0); FL.set(s.fl); const cl = s.G.clim; delete s.G.clim; G.saga = null; Object.assign(G, s.G, { parts: [], hDirty: true, anyLava: true }); Object.assign(G.clim, cl); seaApplied = s.seaApplied; civs = s.civs; towns = s.towns; people = s.people; blds = s.blds; chron = s.chron; hist = s.hist; bFree = s.bFree; bNext = s.bNext; pid = s.pid;
  if (!s.G.lush) { for (let g = 0; g < GN; g++) baseM[g] = Math.min(1, baseM[g] + .2); G.lush = 1; } // older worlds were too dry; let them green over
  nseed = G.seed; bCache.clear(); awake.fill(20); wet.fill(1); lavaC.fill(1); sd.fill(1); all = true; for (let g = 0; g < GN; g++) { gridCell(g); Tc[g] = tempFor(g); } sel = selT = selCell = selCiv = null; follow = false; return true;
}
$('save').onclick = async () => { $('saveN').textContent = await saveW() ? 'Saved.' : 'This browser would not let the page save.'; };
$('load').onclick = async () => { if (await loadW()) { $('menu').hidden = true; home(); renderTools(); toast(`Back to year ${Math.floor(year())}`, 'good'); } else $('saveN').textContent = 'No saved world found in this browser.'; };

/* ---------- start ---------- */
function home() { tableView(); renderPane(true); if (cvs.clientWidth < 600) { const t = towns.filter(t => !t.dead).sort((a, b) => b.pop - a.pop)[0]; if (t) setTimeout(() => { if (running) flyTo(t.x, t.y, 3); }, 2200); } }
function create(seed, n) {
  running = false; $('boot').style.display = ''; $('bar').firstChild.style.width = '15%'; $('bootT').textContent = 'Raising the continents';
  setTimeout(() => { resetCivs(); genWorld(seed); seaApplied = 30; bCache.clear(); $('bar').firstChild.style.width = '60%'; $('bootT').textContent = 'Filling the rivers';
    setTimeout(() => { for (let k = 0; k < 90; k++) waterStep(); $('bar').firstChild.style.width = '90%'; $('bootT').textContent = 'Waking the first people';
      setTimeout(() => { seedTribes(n); territory(); for (const c of civs) govern(c); all = true; sd.fill(1); sel = selT = selCell = selCiv = null; follow = false; home(); renderTools(); $('boot').style.display = 'none'; running = true; }, 30); }, 30); }, 60);
}
let lt = 0, clock = 0, uiT = 0, miT = 0, svT = 0, nLog = null, owed = 0, pOwed = 0, physCost = 3, frameN = 0, rT = 0, rY = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (t - lt) / 1000 || .016); lt = t; clock += dt; if (!running) return;
  const pv = 340 / view.z * dt; const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0); const tn = (keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0); if (tn) view.yaw = clamp(view.yaw + tn * dt * 1.1, -.9, 1.3); if (kx || ky) { view.x += (kx * CAM.yc + ky * CAM.ys) * pv; view.y += (-kx * CAM.ys + ky * CAM.yc) * pv; follow = false; fly = null; clampCam(); }
  if (follow && sel) { if (sel.hp <= 0) follow = false; else { fly = null; const z = Math.max(view.z, 5); view.z += (z - view.z) * .08; view.x += (sel.x - cvs.clientWidth / view.z / 2 - view.x) * .12; view.y += (sel.y - cvs.clientHeight / view.z / 2 - view.y) * .12; clampCam(); } }
  if (fly) { view.z += (fly.z - view.z) * .1; const tx = fly.x - cvs.clientWidth / view.z / 2, ty = fly.y - cvs.clientHeight / view.z / 2; view.x += (tx - view.x) * .14; view.y += (ty - view.y) * .14; clampCam(); if (Math.abs(fly.z - view.z) < .02 && Math.hypot(tx - view.x, ty - view.y) < 1) fly = null; }
  // settle on a whole number of screen pixels per world pixel, so every pixel is the same size
  zIdle += dt; if (zIdle > .25 && !view.tilt && !pinch && !fly && !follow && view.z >= 1.75) { const rs = Math.min(view.rs, devicePixelRatio || 1), tz = Math.max(2, Math.round(view.z * rs) / rs), e = tz - view.z; if (Math.abs(e) > .0005) { const z = Math.abs(e) < .01 ? tz : view.z + e * .25, sx = mouse.in ? mouse.x : cvs.clientWidth / 2, sy = mouse.in ? mouse.y : cvs.clientHeight / 2; zoomAt(z, sx, sy); } }
  if (stroke && mouse) { const [x, y] = toW(mouse.x, mouse.y); if (!tdef()[3]) apply(x, y, false); }
  // time: people live every tick; weather and matter get as many steps as the frame can afford
  // Time follows the real clock, not the screen's refresh rate: 60 ticks a second at 1x, 600 ticks a year.
  const t0 = performance.now();
  if (speed) {
    owed = Math.min(owed + dt * 60 * speed, 60 * speed * .15); pOwed = Math.min(pOwed + dt * 60 * (speed > 1 ? 1.5 : 1), 2);
    const n = Math.floor(owed), budget = speed > 8 ? 32 : speed > 3 ? 24 : 18, heavies = speed > 3 ? 1 : 2; let k = 0; frameN++;
    G.sAmp = speed > 8 ? 0 : speed > 3 ? .4 : 1;
    // people come first; matter is rested on alternate frames if it is expensive while fast-forwarding
    if (speed < 8 || physCost < 7 || frameN & 1) while (pOwed >= 1) { physicsTick(); pOwed--; if (speed > 3) { pOwed = 0; } }
    const t1 = performance.now(); if (t1 - t0 > .2) physCost += (t1 - t0 - physCost) * .1;
    while (k < n) { worldTick(k < heavies, speed > 3 ? 2 : 1); civTick(); k++; if (performance.now() - t1 > budget) break; }
    owed -= k;
  }
  else if (stroke) { gridStep(); waterStep(); slideStep(); lavaStep(); partStep(); }
  const [bx, by] = toW(mouse.x, mouse.y); propHover = mouse.in && !pan ? propAt(mouse.x, mouse.y) : null; cvs.className = propHover ? 'prop' : tool === 'hand' ? '' : 'aim'; $('stage').classList.toggle('tv', view.tilt > .5 && view.z < 1.3); $('dof').style.opacity = view.angle === 'eye' ? smooth((view.z - 1.4) / 2) : 0; draw(clock, dt, sel, mouse.in && tool !== 'hand' && inW(bx | 0, by | 0) ? [bx, by, ['meteor', 'asteroid', 'nuke'].includes(tool) ? { meteor: 8 + brushR * .55, asteroid: 38 + brushR * .5, nuke: 22 + brushR * .4 }[tool] : tdef()[3] ? 4 : tool === 'lava' || tool === 'oil' ? brushR * .6 : tool === 'acid' ? brushR * .5 : brushR] : null); drawOver(clock);
  if (t - rT > 1500) { const s = (t - rT) / 1000, dy = (G.tick - rY) / YEAR; if (rT && speed && dy > 0 && s < 4) { const q = s / dy; $('sR').textContent = `1 year = ${q < 10 ? q.toFixed(1) : Math.round(q)} s`; } else if (!speed) $('sR').textContent = 'Paused'; rT = t; rY = G.tick; }
  if (t - uiT > 400) { uiT = t; $('sY').textContent = Math.floor(year()); $('sP').textContent = people.length; $('sT').textContent = towns.filter(t => !t.dead).length; const fr = chron[0]; if (fr && fr !== nLog) { const i = nLog ? chron.indexOf(nLog) : 0; for (const c of chron.slice(0, Math.max(0, Math.min(i, 4))).reverse()) if (/great|war/.test(c.kind) && !/^Your deed|^You woke|^A colossus climbed/.test(c.msg)) toast(c.msg, c.kind, c.x, c.y2); nLog = fr; } renderPane(); }
  sagaUI(dt);
  if (t - miT > 700) { miT = t; drawMini(); }
  if (t - svT > 120000) { if (svT) saveW(); svT = t; }
}
{
  const e = $('egg').getContext('2d'); [...'0011100001111100111121101211111011111110111112100111110000111000'].forEach((k, i) => { if (+k) { e.fillStyle = k > 1 ? '#5fae45' : '#4fb4dc'; e.fillRect((i % 8) * 2, (i / 8 | 0) * 2, 2, 2); } });
  
  OV.cv = $('over'); OV.c = OV.cv.getContext('2d'); renderCats(); renderTools(); hint();
  let ok = false; try { ok = initGL(cvs); } catch (err) { console.error(err); }
  if (!ok) { $('bootT').textContent = 'This browser cannot draw the world. It needs WebGL 2, which current versions of Chrome, Edge, Firefox and Safari have.'; $('bar').remove(); }
  else addEventListener('DOMContentLoaded', () => { requestAnimationFrame(frame); loadW().then(y => { if (y) { $('boot').style.display = 'none'; running = true; home(); renderTools(); toast(`Welcome back. It is year ${Math.floor(year())}`, 'good'); } else create(1 + ri(999999), 3); }); });
  addEventListener('resize', () => { if (running) clampCam(); });
  addEventListener('visibilitychange', () => { if (document.hidden && running) saveW(); });
}
