'use strict';
/* The world: every pixel is one cell with its own height, water, lava, material and life. */
const W = 1024, H = 640, N = W * H;
const CW = W >> 4, CH = H >> 4;              // 16px physics chunks
const GW = W >> 2, GH = H >> 2, GN = GW * GH; // 4px air / navigation grid
const YEAR = 600;                             // ticks per year

const SOIL = 0, SAND = 1, ROCK = 2, BASALT = 3, ASH = 4, OBSIDIAN = 5, GLASS = 6, ORE = 7,
  PATH = 8, ROAD = 9, RUBBLE = 10, FIELD = 11, STONEWALL = 12;
const MATN = ['Soil', 'Sand', 'Rock', 'Basalt', 'Ash', 'Obsidian', 'Glass', 'Ore vein', 'Trail', 'Road', 'Rubble', 'Tilled field', 'Levee'];
// steepest step each material holds before it slides
const TALUS = [2.4, 1.1, 9, 8, 0.9, 12, 12, 9, 2.4, 3, 2, 2.4, 7];

const hgt = new Float32Array(N), wat = new Float32Array(N), lava = new Float32Array(N);
const fx = new Float32Array(N), fy = new Float32Array(N);
const S1 = new Uint8Array(N * 4);  // material, plants, snow, moisture
const S2 = new Uint8Array(N * 4);  // fire, ice, goo (1-127 oil, 129-255 acid), radiation
const tree = new Uint8Array(N);    // 0 none, else 1 + species*4 + stage
const wear = new Uint8Array(N);    // footfall, turns grass into trails
const bAt = new Uint16Array(N);    // building id covering the cell

const awake = new Uint8Array(CW * CH), lavaC = new Uint8Array(CW * CH), wet = new Uint8Array(CW * CH).fill(1), slideC = new Uint8Array(CW * CH);
const cloud = new Float32Array(GN), smoke = new Float32Array(GN), rainA = new Float32Array(GN), rainN = new Float32Array(GN);
const Tc = new Float32Array(GN), dT = new Float32Array(GN), baseM = new Float32Array(GN), tN = new Float32Array(GN);
const gH = new Float32Array(GN), gW = new Float32Array(GN);
const navC = new Uint8Array(GN).fill(1), navW = new Uint8Array(GN), terr = new Uint8Array(GN), civic = new Uint8Array(GN); // civic: cleared town land
const tmpA = new Float32Array(GN), tmpB = new Float32Array(GN);
const FL = new Int32Array(60000);

const G = {
  tick: 0, seed: 1, name: '', nf: 0, sea: 30, springs: [], actors: [], parts: [], animals: [], shake: 0, flash: 0,
  hDirty: true, rain: 0,
  clim: { temp: 0, rain: 1, sea: 0, wind: 1, dir: 0, seasons: true, co2: 0, dust: 0 },
};

const rnd = Math.random, ri = n => (Math.random() * n) | 0;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const gidx = (x, y) => (y >> 2) * GW + (x >> 2);
const inW = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const year = () => G.tick / YEAR;

/* ---------- noise ---------- */
let nseed = 1;
function h2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(nseed, 1274126177) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const p = h2(xi, yi), q = h2(xi + 1, yi), r = h2(xi, yi + 1), s = h2(xi + 1, yi + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
}
function fbm(x, y, o) { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * vn(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; }

/* ---------- wake flags ---------- */
function wake(x, y) {
  const cx = clamp(x >> 4, 0, CW - 1), cy = clamp(y >> 4, 0, CH - 1);
  for (let j = Math.max(0, cy - 1); j <= Math.min(CH - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(CW - 1, cx + 1); i++) { awake[j * CW + i] = 12; wet[j * CW + i] = 1; }
}
function slide(x, y) {
  const cx = clamp(x >> 4, 0, CW - 1), cy = clamp(y >> 4, 0, CH - 1);
  for (let j = Math.max(0, cy - 1); j <= Math.min(CH - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(CW - 1, cx + 1); i++) slideC[j * CW + i] = 20;
}
// static sprites (trees, buildings) are cached; mark the 32px blocks they touch
const SDW = W >> 5, SDH = H >> 5, sd = new Uint8Array(SDW * SDH).fill(1);
function markS(x, y, up = 14, sideL = 5, sideR = 6) {
  const x0 = Math.max(0, x - sideL) >> 5, x1 = Math.min(W - 1, x + sideR) >> 5, y0 = Math.max(0, y - up) >> 5, y1 = Math.min(H - 1, y + 3) >> 5;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) sd[j * SDW + i] = 1;
}
function setTree(i, v) { if (tree[i] !== v) { tree[i] = v; markS(i % W, (i / W) | 0); } }

function setH(i, v) {
  v = clamp(v, 1, 200);
  const d = v - hgt[i]; hgt[i] = v;
  if (wat[i] > 0 && d > 0) wat[i] = Math.max(0, wat[i] - d);
  G.hDirty = true;
}

/* ---------- climate ---------- */
const effTemp = () => G.clim.temp + G.clim.co2 - G.clim.dust;
const seaTarget = () => clamp(30 + G.clim.sea + clamp(effTemp(), -30, 30) * .3, 2, 90);
function tempFor(g) {
  const y = (g / GW) | 0, lat = (y / GH - .5) * 2, al = Math.abs(lat);
  const s = G.clim.seasons ? Math.sin(year() * Math.PI * 2) * lat * 8 * (G.sAmp ?? 1) : 0;
  return 30 + tN[g] - 46 * Math.pow(al, 1.7) + effTemp() + s + dT[g] - Math.max(0, gH[g] - 32) * .3;
}

/* ---------- world generation ---------- */
function genWorld(seed) {
  G.seed = seed; nseed = seed;
  for (const a of [wat, lava, fx, fy, S1, S2, tree, wear, bAt, awake, lavaC, slideC, cloud, smoke, rainA, rainN, dT, terr]) a.fill(0);
  Object.assign(G, { tick: 0, nf: 0, sea: 30, springs: [], actors: [], parts: [], animals: [], shake: 0, flash: 0, hDirty: true, lush: 1 });
  Object.assign(G.clim, { temp: 0, rain: 1, sea: 0, wind: 1, dir: 0, seasons: true, co2: 0, dust: 0 });
  // continents, warped so coasts wander, with ridged mountain chains
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, u = x / 205, v = y / 205;
    const wx = fbm(u * 1.3 + 40, v * 1.3, 3) - .5, wy = fbm(u * 1.3, v * 1.3 + 70, 3) - .5;
    let c = fbm(u + wx * 1.2 + 5, v + wy * 1.2 + 8, 4);
    const ex = Math.min(x, W - 1 - x) / 90, ey = Math.min(y, H - 1 - y) / 60;
    c -= (1 - Math.min(1, ex)) * .22 + (1 - Math.min(1, ey)) * .2;
    let h = 30 + (c - .452) * 105;
    if (h > 30) h = 30 + (h - 30) * .55 + Math.max(0, h - 40) * .1;
    const r = 1 - Math.abs(2 * fbm(u * 1.7 + wx + 90, v * 1.7 + wy + 33, 3) - 1);
    const land = clamp((c - .452) * 9, 0, 1), rg = Math.max(0, r - .86) / .14;
    h += land * rg * rg * 62 * (.6 + .6 * fbm(x / 60, y / 60 + 200, 3));
    h += (fbm(x / 9, y / 9, 2) - .5) * (.6 + land * rg * 2.5);
    hgt[i] = clamp(h, 2, 140);
  }
  // drainage: fill basins from the sea upward, then follow the water back down
  const f = new Float32Array(GN), down = new Int32Array(GN).fill(-1), seen = new Uint8Array(GN), acc = new Float32Array(GN).fill(1), order = [];
  for (let g = 0; g < GN; g++) { const x = (g % GW) * 4 + 2, y = ((g / GW) | 0) * 4 + 2; f[g] = hgt[y * W + x]; }
  const hp = []; // binary heap of [height, cell]
  const push = (k, c) => { let i = hp.length; hp.push([k, c]); while (i) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break;[hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
  const pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (; ;) { let a = 2 * i + 1; if (a >= hp.length) break; if (a + 1 < hp.length && hp[a + 1][0] < hp[a][0]) a++; if (hp[a][0] >= hp[i][0]) break;[hp[a], hp[i]] = [hp[i], hp[a]]; i = a; } } return t; };
  const fill = f.slice();
  for (let g = 0; g < GN; g++) { const x = g % GW, y = (g / GW) | 0; if (f[g] <= 30 || !x || !y || x === GW - 1 || y === GH - 1) { seen[g] = 1; push(f[g], g); } }
  while (hp.length) {
    const [k, g] = pop(); order.push(g); const x = g % GW, y = (g / GW) | 0;
    for (let d = 0; d < 8; d++) {
      const a = x + [1, -1, 0, 0, 1, 1, -1, -1][d], b = y + [0, 0, 1, -1, 1, -1, 1, -1][d];
      if (a < 0 || b < 0 || a >= GW || b >= GH) continue; const n = b * GW + a; if (seen[n]) continue;
      seen[n] = 1; down[n] = g; fill[n] = Math.max(f[n], k + .012); push(fill[n], n);
    }
  }
  for (let k = order.length - 1; k >= 0; k--) { const g = order[k]; if (down[g] >= 0) acc[down[g]] += acc[g]; }
  const RV = 190; // only the larger rivers are drawn
  for (let k = 0; k < order.length; k++) {
    const g = order[k], dn = down[g]; if (dn < 0 || acc[g] < RV || f[g] <= 29) continue;
    let head = true; const x = (g % GW), y = (g / GW) | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = (y + b) * GW + x + a; if (n >= 0 && n < GN && down[n] === g && acc[n] >= RV) head = false; }
    const jx = c => (c % GW) * 4 + 2 + Math.round((h2(c, 5) - .5) * 4), jy = c => ((c / GW) | 0) * 4 + 2 + Math.round((h2(c, 9) - .5) * 4);
    const x0 = jx(g), y0 = jy(g), x1 = jx(dn), y1 = jy(dn), wd = Math.min(3.6, .9 + Math.sqrt(acc[g]) * .055);
    if (head) G.springs.push({ i: y0 * W + x0, r: .16 });
    else if (acc[g] > 300 && h2(g, 3) < .06) G.springs.push({ i: y0 * W + x0, r: .14 });
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, bed = fill[g] + (fill[dn] - fill[g]) * t - 1.3 - wd * .15;
      for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) {
        const X = Math.round(px) + a, Y = Math.round(py) + b; if (!inW(X, Y)) continue;
        const d = Math.hypot(X - px, Y - py), i = Y * W + X;
        if (d <= wd) { if (hgt[i] > bed) hgt[i] = bed; wat[i] = Math.max(wat[i], fill[g] + (fill[dn] - fill[g]) * t - .5 - hgt[i]); }
        else if (d < wd + 3.5) hgt[i] = Math.min(hgt[i], bed + 1.2 + (d - wd) * 1.6);
      }
    }
  }
  // oceans and lakes
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, g = gidx(x, y);
    if (hgt[i] < 30 && fill[g] < 31) wat[i] = 30 - hgt[i];
    else if (fill[g] > f[g] + 1.5 && hgt[i] < fill[g] - 1.3) wat[i] = Math.max(wat[i], fill[g] - 1.3 - hgt[i]);
    if (wat[i] < 0) wat[i] = 0;
  }
  for (let g = 0; g < GN; g++) { const x = g % GW, y = (g / GW) | 0; civic[g] = 0; baseM[g] = clamp((fbm(x / 30 + 11, y / 30 + 51, 4) - .28) * 2.1 + .2, 0, 1); tN[g] = (fbm(x / 18 + 210, y / 18 + 33, 3) - .5) * 17; gridCell(g); Tc[g] = tempFor(g); }
  // ground cover
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, q = i * 4, g = gidx(x, y), h = hgt[i], T = Tc[g];
    const sl = x && y && x < W - 1 && y < H - 1 ? Math.abs(hgt[i + 1] - hgt[i - 1]) + Math.abs(hgt[i + W] - hgt[i - W]) : 0;
    let m = SOIL; const n = vn(x / 7, y / 7), n2 = fbm(x / 26 + 300, y / 26, 3);
    let mo = baseM[g] * 190 + 10; if (T > 24) mo -= 22; mo += 45 * tropic(x, y);
    if (h < 31.6 + n * 1.6) m = SAND; else if (sl > 6 || h > 66 + n * 10) m = ROCK; else if (n2 > .79) m = ROCK;
    else if (mo < 50 + n * 22 && T > 13) m = SAND;
    if (m === ROCK && vn(x / 5 + 70, y / 5) > .8) m = ORE;
    S1[q] = m; S1[q + 3] = clamp(mo, 0, 255);
    if (wat[i] < .1) {
      const fit = growFit(T, mo); S1[q + 1] = m === ROCK || m === ORE ? fit * 60 : m === SAND ? fit * 50 : 255 * fit;
      if (T < 0) S1[q + 2] = clamp(-T * 34, 0, 255);
    } else if (T + (vn(x / 7 + 60, y / 7) - .5) * 7 + (n - .5) * 3 < -3) S2[q + 1] = 255;
  }
  for (let k = 0; k < 160000; k++) { const x = 4 + ri(W - 8), y = 4 + ri(H - 6), i = y * W + x; const d = fbm(x / 34 + 77, y / 34 + 13, 3); if (d > .56 || rnd() < .02) trySeed(i, x, y, ri(4)); }
  for (let k = 0; k < 80; k++) spawnAnimal();
  for (let g = 0; g < GN; g++) { cloud[g] = Math.max(0, fbm((g % GW) / 26, ((g / GW) | 0) / 18 + 400, 4) - .48) * 2.2; rainA[g] = baseM[g] * .4; }
  sd.fill(1); awake.fill(30); wet.fill(1);
  G.name = '';
}
const tropic = (x, y) => clamp((.27 - al(y) + (vn(x / 40 + 9, y / 40) - .5) * .16) / .2, 0, 1); // rain belt, fading at its edges
const al = y => Math.abs((y / H - .5) * 2);
function growFit(T, m) { return clamp((T + 4) / 11, 0, 1) * clamp((47 - T) / 12, 0, 1) * clamp((m - 24) / 62, 0, 1); }

function speciesFor(T, m) { return T < 7 ? 1 : T > 25 ? (m < 62 ? 3 : 2) : T > 15 || m > 110 ? 0 : 4; }
function trySeed(i, x, y, stage) {
  if (x < 4 || x > W - 5 || y < 10 || y > H - 4 || tree[i] || wat[i] > .1 || bAt[i] || lava[i] > 0 || civic[gidx(x, y)]) return false;
  const q = i * 4, m = S1[q], T = Tc[gidx(x, y)], mo = S1[q + 3];
  if (m > ASH || m === ROCK || m === BASALT) return false;
  if (T < -7 || T > 44) return false;
  const sp = speciesFor(T, mo);
  if (sp !== 3 && (m === SAND ? !(T > 22 && mo > 80 && rnd() < .3) : mo < 62)) return false;
  if (sp === 3 && rnd() < .8) return false;
  for (let b = -2; b <= 2; b++) for (let a = -3; a <= 3; a++) if (tree[i + b * W + a] || bAt[i + b * W + a]) return false;
  setTree(i, 1 + sp * 4 + stage); return true;
}

/* refresh one 4px block: average height, water, walkability */
function gridCell(g) {
  const x = (g % GW) * 4, y = ((g / GW) | 0) * 4, a = (y + 1) * W + x + 1, b = a + 2, c = a + 2 * W, d = c + 2;
  gH[g] = (hgt[a] + hgt[b] + hgt[c] + hgt[d]) * .25;
  const w = (wat[a] + wat[b] + wat[c] + wat[d]) * .25; gW[g] = w;
  const ice = S2[a * 4 + 1] + S2[d * 4 + 1] > 300;
  navW[g] = w > 1.35 && !ice ? 1 : 0;
  const sl = Math.max(hgt[a], hgt[b], hgt[c], hgt[d]) - Math.min(hgt[a], hgt[b], hgt[c], hgt[d]);
  const m = S1[a * 4], m2 = S1[d * 4];
  let k = 3 + Math.min(20, sl * 1.4) + (w > .3 && !ice ? 4 : 0);
  if (m === PATH || m === ROAD || m2 === PATH || m2 === ROAD) k = 2;
  if (lava[a] + lava[b] + lava[c] + lava[d] > .1 || S2[a * 4] || S2[d * 4]) k = 200;
  navC[g] = k;
}
