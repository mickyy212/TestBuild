'use strict';
/* Pixel physics: water, lava, sliding ground, fire, weather, growth, disasters. */

/* ---------- water: momentum-carrying shallow water, sleeping where calm ---------- */
let wList = new Int32Array(CW * CH); // wet: chunks that may hold water, so dry ones cost nothing
function waterStep() {
  let n = 0; for (let c = 0; c < awake.length; c++) if (awake[c]) { awake[c]--; if (wet[c] || (c % CW < CW - 1 && wet[c + 1]) || (c + CW < wet.length && wet[c + CW])) wList[n++] = c; }
  const er = (G.tick & 3) === 0;
  for (let k = 0; k < n; k++) {
    const c = wList[k], x0 = (c % CW) << 4, y0 = ((c / CW) | 0) << 4;
    for (let y = y0; y < y0 + 16; y++) {
      const dn = y < H - 1;
      for (let i = y * W + x0, e = i + 16; i < e; i++) {
        const w = wat[i], r = i + 1, d = i + W, wr = i + 1 < (y + 1) * W ? wat[r] : -1, wd = dn ? wat[d] : -1;
        if (w < .008 && wr < .008 && wd < .008) { fx[i] = 0; fy[i] = 0; continue; }
        const s = hgt[i] + w;
        if (wr >= 0) {
          let f = fx[i] * .982 + .2 * (s - hgt[r] - wr);
          const a = w < .012 ? 0 : w * .24, b = wr < .012 ? 0 : -wr * .24;
          fx[i] = f > a ? a : f < b ? b : f < 1e-5 && f > -1e-5 ? 0 : f;
        }
        if (wd >= 0) {
          let f = fy[i] * .982 + .2 * (s - hgt[d] - wd);
          const a = w < .012 ? 0 : w * .24, b = wd < .012 ? 0 : -wd * .24;
          fy[i] = f > a ? a : f < b ? b : f < 1e-5 && f > -1e-5 ? 0 : f;
        }
      }
    }
  }
  const sea = G.sea;
  for (let k = 0; k < n; k++) {
    const c = wList[k], cx = c % CW, cy = (c / CW) | 0, x0 = cx << 4, y0 = cy << 4; let mx = 0, any = 0;
    for (let y = y0; y < y0 + 16; y++) for (let i = y * W + x0, e = i + 16; i < e; i++) {
      const a = fx[i], b = fy[i];
      if (a !== 0) { wat[i] -= a; wat[i + 1] += a; const m = a < 0 ? -a : a; if (m > mx && (m > .07 || wat[i] < 2.5)) mx = m;
        if (er && m > .12) erode(a > 0 ? i : i + 1, a > 0 ? i + 1 : i, m); }
      if (b !== 0) { wat[i] -= b; wat[i + W] += b; const m = b < 0 ? -b : b; if (m > mx && (m > .07 || wat[i] < 2.5)) mx = m;
        if (er && m > .12) erode(b > 0 ? i : i + W, b > 0 ? i + W : i, m); }
      const w = wat[i]; if (w > 0) any = 1;
      if (w > 5) { const ds = sea - hgt[i] - w; if (ds < 9 && ds > -9) wat[i] += ds * .0035; }
      else if (w < .003) wat[i] = 0;
    }
    wet[c] = any;
    if (mx > 0) { if (cx < CW - 1) wet[c + 1] = 1; if (cy < CH - 1) wet[c + CW] = 1; if (cx) wet[c - 1] = 1; if (cy) wet[c - CW] = 1; }
    if (mx > .02) {
      if (awake[c] < 10) awake[c] = 10;
      if (cx > 0 && awake[c - 1] < 3) awake[c - 1] = 3; if (cx < CW - 1 && awake[c + 1] < 3) awake[c + 1] = 3;
      if (cy > 0 && awake[c - CW] < 3) awake[c - CW] = 3; if (cy < CH - 1 && awake[c + CW] < 3) awake[c + CW] = 3;
    }
  }
  if (er) for (const s of G.springs) {
    if (Tc[gidx(s.i % W, (s.i / W) | 0)] < -4 || lava[s.i] > 0) continue;
    if (wat[s.i] < 6) wat[s.i] += s.r * 4 * Math.min(2.5, G.clim.rain); const c = ((s.i / W) >> 4) * CW + ((s.i % W) >> 4); if (awake[c] < 6) awake[c] = 6; wet[c] = 1;
  }
}
function erode(i, j, m) {
  const mt = S1[i * 4]; if (mt === ROCK || mt === ORE || mt === STONEWALL || mt === OBSIDIAN || bAt[i]) return;
  const d = hgt[i] - hgt[j]; if (d < .25) return;
  const e = Math.min(.0016 * m, d * .05); hgt[i] -= e; hgt[j] += e;
}
let seaApplied = 30;
function seaStep() {
  const t = seaTarget(), d = t - G.sea; if (Math.abs(d) < .01) return;
  G.sea += clamp(d, -.03, .03);
  const ds = G.sea - seaApplied; if (Math.abs(ds) < .12) return;
  const old = seaApplied; seaApplied = G.sea;
  for (let i = 0; i < N; i++) { const w = wat[i]; if (w > .05) { const s = hgt[i] + w - old; if (s < 1 && s > -1) wat[i] = w + ds < 0 ? 0 : w + ds; } }
  for (let c = 0; c < awake.length; c++) if (awake[c] < 5) awake[c] = 5;
}

/* ---------- lava: creeps, burns, melts, freezes to rock ---------- */
const lavaGlow = new Float32Array(GN);
function lavaStep() {
  let any = false;
  if ((G.tick & 3) === 0) for (let g = 0; g < GN; g++) if (lavaGlow[g] > .01) lavaGlow[g] *= .8; else lavaGlow[g] = 0;
  const rev = G.tick & 1;
  for (let c0 = 0; c0 < lavaC.length; c0++) {
    const c = rev ? lavaC.length - 1 - c0 : c0; if (!lavaC[c]) continue; let live = 0; any = true;
    const x0 = (c % CW) << 4, y0 = ((c / CW) | 0) << 4;
    for (let k = 0; k < 256; k++) {
      const kk = rev ? 255 - k : k, x = x0 + (kk & 15), y = y0 + (kk >> 4), i = y * W + x; let l = lava[i];
      if (l <= 0) continue; live++;
      const q = i * 4; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) { lava[i] = 0; continue; }
      if (rnd() < .1) lavaGlow[gidx(x, y)] = Math.min(3, lavaGlow[gidx(x, y)] + .25);
      if (wat[i] > .02) { // quench: steam above, glassy rock below
        const g = gidx(x, y), u = Math.min(wat[i], l * 1.5 + .3); wat[i] -= u; cloud[g] = Math.min(2.5, cloud[g] + u * .06);
        if (rnd() < .08) part(x, y, 1, (rnd() - .5) * .2, -.05, .25, 0xffe8e8e8, 40, 1);
        hgt[i] += l; lava[i] = 0; S1[q] = OBSIDIAN; G.hDirty = true; wake(x, y); continue;
      }
      if (S1[q + 2]) { S1[q + 2] = 0; wat[i] += .15; wake(x, y); }
      if (tree[i]) setTree(i, 0); S1[q + 1] = 0; if (S2[q + 2]) S2[q + 2] = 0;
      const s = hgt[i] + l; let bj = -1, bs = s - .12;
      const o = ri(4);
      for (let d = 0; d < 4; d++) {
        const j = i + [1, -1, W, -W][(d + o) & 3], t = hgt[j] + lava[j]; if (t < bs) { bs = t; bj = j; }
        if (rnd() < .05) { if (S1[j * 4 + 1] > 15 || tree[j] || bAt[j] || S2[j * 4 + 2] > 0) ignite(j); else if (S1[j * 4] === SAND && !lava[j] && rnd() < .06) S1[j * 4] = GLASS; }
      }
      if (bj >= 0 && l > .16 && rnd() < .7) {
        const mv = Math.min(l * .45, (s - bs) * .4); lava[i] = l -= mv; lava[bj] += mv;
        const jx = bj % W, jy = (bj / W) | 0; lavaC[(jy >> 4) * CW + (jx >> 4)] = 1;
      }
      if (rnd() < (l < .3 ? .012 : l < 1 ? .0016 : .0004)) { hgt[i] += l; lava[i] = 0; S1[q] = BASALT; G.hDirty = true; }
    }
    if (!live) lavaC[c] = 0;
  }
  G.anyLava = any;
}
function addLava(x, y, a) { if (!inW(x, y)) return; const i = y * W + x; lava[i] = Math.min(20, lava[i] + a); lavaC[(y >> 4) * CW + (x >> 4)] = 1; }

/* ---------- loose ground slides until it can rest ---------- */
function slideStep() {
  for (let c = 0; c < slideC.length; c++) {
    if (!slideC[c]) continue; slideC[c]--; let mv = 0;
    const x0 = (c % CW) << 4, y0 = ((c / CW) | 0) << 4;
    for (let k = 0; k < 256; k++) {
      const x = x0 + (k & 15), y = y0 + (k >> 4); if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
      const i = y * W + x, m = S1[i * 4], t = TALUS[m]; if (t > 8.5) continue;
      const j = i + [1, -1, W, -W][ri(4)], d = hgt[i] - hgt[j]; if (d <= t) continue;
      const q = (d - t) * .4; hgt[i] -= q; hgt[j] += q; mv++;
      if (wat[j] > 0) wake(x, y);
      if (q > .25 && S1[j * 4] !== m && !bAt[j]) { S1[j * 4] = m === PATH || m === ROAD || m === FIELD ? SOIL : m; S1[j * 4 + 1] >>= 1; }
    }
    if (mv) { G.hDirty = true; if (slideC[c] < 6) slideC[c] = 6; if (mv > 20) slide(x0 + 8, y0 + 8); }
  }
}

/* ---------- fire ---------- */
function ignite(i, force) {
  const q = i * 4; if (S2[q] || wat[i] > .05 || S1[q + 2] > 70 || G.nf >= FL.length) return false;
  const oil = S2[q + 2] > 0 && S2[q + 2] < 128, fuel = S1[q + 1] + (tree[i] ? 200 : 0) + (oil ? 255 : 0) + (bAt[i] ? 200 : 0);
  if (fuel < 18 && !force) return false;
  S2[q] = 130 + ri(110); FL[G.nf++] = i; return true;
}
function fireStep() {
  const wx = Math.cos(G.clim.dir) * G.clim.wind, wy = Math.sin(G.clim.dir) * G.clim.wind;
  for (let k = 0; k < G.nf; k++) {
    if (rnd() < .5) continue;
    const i = FL[k], q = i * 4, x = i % W, y = (i / W) | 0, g = gidx(x, y); let f = S2[q];
    const oil = S2[q + 2] > 0 && S2[q + 2] < 128;
    if (wat[i] > .05 && !oil) f = 0; else {
      f -= tree[i] || oil || bAt[i] ? 2.4 : 6; if (rainN[g] > .004) f -= 5 + rainN[g] * 200;
      if (S1[q + 1] > 7) S1[q + 1] -= 7; else S1[q + 1] = 0;
      if (oil && rnd() < .06) S2[q + 2] = S2[q + 2] > 6 ? S2[q + 2] - 6 : 0;
      if (S1[q + 2]) { S1[q + 2] = Math.max(0, S1[q + 2] - 12); }
      if (rnd() < .03) smoke[g] = Math.min(2, smoke[g] + .035);
      if (rnd() < .02) part(x, y, 2, wx * .15 + (rnd() - .5) * .1, wy * .1, .35, 0xff30a0ff, 22, 2);
      const mo = S1[q + 3];
      if (x > 2 && y > 2 && x < W - 3 && y < H - 3 && rnd() < .24) {
        const dx = clamp(Math.round((rnd() - .5) * 3 + wx * .7), -2, 2), dy = clamp(Math.round((rnd() - .5) * 3 + wy * .7), -2, 2), j = i + dy * W + dx, p = j * 4;
        const jo = S2[p + 2] > 0 && S2[p + 2] < 128;
        const pr = jo ? .9 : bAt[j] ? .16 : (Math.max(0, S1[p + 1] - 70) / 185 * .8 + (tree[j] ? .5 : 0)) * clamp(1.2 - S1[p + 3] / 150, .03, 1);
        if (rnd() < pr) ignite(j);
      }
      if (tree[i] && rnd() < .012 && f < 120) setTree(i, rnd() < .3 ? 1 + 5 * 4 + 2 : 0);
      if (f > 0 && f < 40 && mo > 0 && rnd() < .2) S1[q + 3] = mo - 1;
    }
    if (f <= 0) { S2[q] = 0; if (S1[q] === SOIL && rnd() < .55) S1[q] = ASH; FL[k] = FL[--G.nf]; k--; } else S2[q] = f;
  }
}

/* ---------- air: clouds gather over warm sea, drift, and rain out over cold or high ground ---------- */
let windT = 0;
function wind(gx, gy) {
  const c = G.clim, lat = Math.abs((gy / GH - .5) * 2), band = lat < .33 ? -.35 : lat < .72 ? .4 : -.2;
  const n = vn(gx / 34 + windT, gy / 34) - .5, m = vn(gx / 34, gy / 34 + 90 - windT) - .5;
  return [(Math.cos(c.dir) * .5 + band + n * 1.3) * c.wind, (Math.sin(c.dir) * .5 + m * 1.1) * c.wind];
}
const capN = new Float32Array(GN), wu = new Float32Array(GN), wv = new Float32Array(GN); let windRow = 0;
function airStep() {
  windT += .004;
  for (let k = 0; k < 16; k++) { const y = windRow; for (let x = 0; x < GW; x++) { const w = wind(x, y); wu[y * GW + x] = w[0]; wv[y * GW + x] = w[1]; capN[y * GW + x] = (vn(x / 22 + windT * 2, y / 22 + 7) - .5) * .7; } windRow = (windRow + 1) % GH; }
  const rm = G.clim.rain; let sum = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const g = y * GW + x; let sx = x - wu[g], sy = clamp(y - wv[g], 0, GH - 1.001);
    if (sx < 0) sx += GW; else if (sx >= GW) sx -= GW;
    const xi = sx | 0, yi = sy | 0, a = sx - xi, b = sy - yi, x1 = xi + 1 < GW ? xi + 1 : 0, p = yi * GW + xi, q = yi * GW + x1;
    const w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
    let c = cloud[p] * w0 + cloud[q] * w1 + cloud[p + GW] * w2 + cloud[q + GW] * w3;
    let s = smoke[p] * w0 + smoke[q] * w1 + smoke[p + GW] * w2 + smoke[q + GW] * w3;
    const T = Tc[g];
    if (gW[g] > 2 && T > -3) c += (.0011 + clamp(T, 0, 34) * .00009) * rm;
    const cap = clamp(.5 + T * .009 - Math.max(0, gH[g] - 38) * .009 + capN[g], .12, 1.4);
    let r = 0; if (c > cap) { r = (c - cap) * .05; c -= r; }
    c *= .9965; rainN[g] = r; rainA[g] += (Math.min(1, r * 60) - rainA[g]) * .004;
    tmpA[g] = c; tmpB[g] = s * .9955; sum += r;
  }
  cloud.set(tmpA); smoke.set(tmpB); G.rain = sum;
  const c = G.clim; c.dust *= .9997; c.co2 *= .99995;
}
let tRow = 0;
function gridStep() {
  for (let k = 0; k < 4; k++) {
    const y = tRow; for (let x = 0; x < GW; x++) { const g = y * GW + x; gridCell(g); dT[g] *= .9985; Tc[g] = tempFor(g); }
    tRow = (tRow + 1) % GH;
  }
}

/* ---------- slow life of each pixel, visited in scattered order ---------- */
let sw = 0; const STEP = 404987; // coprime with N, near golden ratio
function slowSweep(n) {
  for (let k = 0; k < n; k++) {
    sw += STEP; if (sw >= N) sw -= N;
    const i = sw, q = i * 4, x = i % W, y = (i / W) | 0, g = gidx(x, y), T = Tc[g] + (h2(x, y) - .5) * 4, w = wat[i];
    const m = S1[q];
    if (S2[q + 3] && rnd() < .3) S2[q + 3]--;
    if (w > .04) {
      const ice = S2[q + 1];
      if (T < -2.5) { if (ice < 255) S2[q + 1] = Math.min(255, ice + 40); } else if (ice) S2[q + 1] = Math.max(0, ice - 12 - T * 5);
      S1[q + 3] = 255;
      if (w < .5) { const ev = .014 + clamp(T, 0, 60) * .0012; wat[i] = w > ev ? w - ev : 0; if (rnd() < .02) cloud[g] += .003; }
      else if (T > 46 && w < 14) { wat[i] = w - .05; cloud[g] += .003; wake(x, y); }
      if (w > .3) { const v = S1[q + 1]; if (v) S1[q + 1] = v > 30 ? v - 30 : 0; if (S1[q + 2]) S1[q + 2] = 0; }
      if (w > 1.6 && tree[i] && rnd() < .3) setTree(i, 0);
      if (S2[q + 2] > 128 && rnd() < .3) S2[q + 2] = S2[q + 2] > 134 ? S2[q + 2] - 5 : 0;
      if (w > .8 && (m === PATH || m === ASH || m === FIELD)) S1[q] = SOIL;
      if (w > 3 && m === SOIL && rnd() < .02) S1[q] = SAND;
    } else {
      if (S2[q + 1]) S2[q + 1] = 0;
      // moisture: climate, recent rain, and nearby water
      let tgt = (baseM[g] * 150 + 10 + rainA[g] * 260) * Math.min(2.2, .12 + .88 * G.clim.rain); if (T > 26) tgt -= (T - 26) * 5; tgt += 40 * G.clim.rain * tropic(x, y);
      if (x > 12 && x < W - 12 && y > 10 && y < H - 10) { const e = 3 + ri(9); if (wat[i + e] > .3 || wat[i - e] > .3 || wat[i + e * W - W] > .3 || wat[i - e * W + W] > .3) tgt = Math.max(tgt, 150 - e * 3); }
      const mo = S1[q + 3]; S1[q + 3] = clamp(mo + clamp(tgt - mo, -7, 9), 0, 255);
      // snow
      let sn = S1[q + 2];
      if (T < 0) { const cap = Math.min(255, -T * 40); if (sn < cap) S1[q + 2] = sn = Math.min(cap, sn + 14 + rainA[g] * 60 | 0); }
      else if (sn) { S1[q + 2] = sn = Math.max(0, sn - 10 - T * 5 | 0); if (T > 3 && gH[g] > 45 && rnd() < .06) { wat[i] += .2; wake(x, y); } S1[q + 3] = Math.min(255, S1[q + 3] + 6); }
      // plants
      const b = bAt[i], v = S1[q + 1]; let fit = growFit(T, mo) * (sn > 90 ? .3 : 1); if (S2[q + 3] > 40) fit *= .2; if (smoke[g] > .9) fit *= .7;
      if (S2[q + 2]) { fit = 0; if (S2[q + 2] > 128) acid(i, x, y); else if (S2[q + 2] < 10 && rnd() < .1) S2[q + 2] = 0; }
      const cap = m === SOIL ? 255 : m === ASH ? 235 : m === SAND ? 60 : m === ROCK || m === ORE || m === BASALT || m === RUBBLE ? 62 : 0;
      const want = cap * fit;
      if (v < want) S1[q + 1] = Math.min(want, v + (m === ASH ? 11 : 8)); else if (v > want) S1[q + 1] = Math.max(want, v - 8);
      // one ground becoming another
      if (m === ASH && v > 90 && rnd() < .06) S1[q] = SOIL;
      else if (m === SOIL && mo < 34 && T > 17 && v < 22 && rnd() < .045) S1[q] = SAND;
      else if (m === SAND && mo > 82 && hgt[i] > G.sea + 1.8 && T > -2 && T < 42 && rnd() < .06) S1[q] = SOIL;
      else if ((m === BASALT || m === RUBBLE) && mo > 90 && rnd() < .0015) S1[q] = SOIL;
      else if ((m === PATH || m === ROAD) && !b) { const we = wear[i]; if (we > 0) { if (rnd() < (m === ROAD ? .1 : .5)) wear[i] = we - 1; } else S1[q] = SOIL; }
      else if (wear[i] && rnd() < .5) wear[i]--;
      // trees
      const t = tree[i];
      if (t) {
        const sp = (t - 1) >> 2, st = (t - 1) & 3;
        if (sp === 5) { if (rnd() < .02) setTree(i, 0); }
        else {
          const s2 = speciesFor(T, mo), bad = sp === 3 ? (T < 12 || mo > 130) : sp === 1 ? T > 20 || T < -14 : sp === 2 ? T < 15 || mo < 50 : T < -1 || T > 34 || mo < 42;
          if (bad) { if (rnd() < .035) setTree(i, 1 + 5 * 4 + Math.min(st, 2)); }
          else { if (st < 3 && rnd() < .05) setTree(i, t + 1); if (st > 1 && rnd() < .06) { const nx = x + ri(17) - 8, ny = y + ri(15) - 7; if (inW(nx, ny)) trySeed(ny * W + nx, nx, ny, 0); } if (rnd() < .0006) setTree(i, 1 + 21); }
        }
      } else if (v > 150 && rnd() < .0025) trySeed(i, x, y, 0);
      if (T > 41 && mo < 40 && v > 40 && rnd() < .003) ignite(i);
      if (S2[q] === 0 && smoke[g] > 1.3 && v > 30 && rnd() < .1) S1[q + 1] -= 10;
    }
    // oil and acid creep downhill pixel by pixel
    const goo = S2[q + 2]; if (goo && x > 0 && x < W - 1 && y > 0 && y < H - 1) creep(i, goo);
  }
}
function creep(i, goo) {
  const base = goo > 128 ? 128 : 0; let a = goo - base; if (a < 14) return;
  for (let d = 0; d < 4; d++) {
    const j = i + [1, -1, W, -W][d], q = j * 4 + 2, o = S2[q], oa = o === 0 ? 0 : (o > 128) === (base > 0) ? o - base : 999;
    if (oa < a - 8 && hgt[j] + wat[j] < hgt[i] + wat[i] + .8) { const m = ((a - oa) >> 2) || 1; S2[q] = base + oa + m; a -= m; }
  }
  S2[i * 4 + 2] = base + a;
}
function acid(i, x, y) {
  if (tree[i]) setTree(i, 0); S1[i * 4 + 1] = 0;
  if (hgt[i] > 3) { setH(i, hgt[i] - .35); if (rnd() < .3) S1[i * 4] = ROCK; }
  S2[i * 4 + 2] = Math.max(0, S2[i * 4 + 2] - 5); if (S2[i * 4 + 2] <= 129) S2[i * 4 + 2] = 0;
  if (rnd() < .3) part(x, y, 1, 0, 0, .15, 0xff50e0a0, 20, 1);
}

/* ---------- flying bits ---------- */
// kind: 0 debris that lands as ground, 1 vapour, 2 spark, 3 lava bomb, 4 arrow/shot
function part(x, y, z, vx, vy, vz, col, life, kind, mat = ROCK) { if (G.parts.length < 5000) G.parts.push({ x, y, z, vx, vy, vz, col, life, kind, mat }); }
function partStep() {
  const P = G.parts;
  for (let k = 0; k < P.length; k++) {
    const p = P[k]; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.life--;
    if (p.kind === 0 || p.kind === 3) p.vz -= .045;
    const out = !inW(p.x | 0, p.y | 0);
    if (!out && p.z <= 0 && (p.kind === 0 || p.kind === 3)) {
      const X = p.x | 0, Y = p.y | 0, i = Y * W + X;
      if (p.kind === 3) { addLava(X, Y, .8); ignite(i); } else if (rnd() < .5 && !bAt[i]) { setH(i, hgt[i] + .3); if (wat[i] < .5) { S1[i * 4] = p.mat; S1[i * 4 + 1] >>= 2; } }
      p.life = 0;
    }
    if (p.life <= 0 || out) { P[k] = P[P.length - 1]; P.pop(); k--; }
  }
}

/* ---------- disasters ---------- */
function boom(x, y, r, depth, o = {}) {
  x |= 0; y |= 0; const R = Math.ceil(r * 1.35);
  for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
    const X = x + a, Y = y + b; if (!inW(X, Y)) continue;
    const i = Y * W + X, q = i * 4, d = (Math.hypot(a, b) + (h2(X, Y) - .5) * r * .14) / r;
    if (d < 1) {
      const t = d < .82 ? -depth * (1 - (d / .82) ** 2) : depth * .24 * Math.sin((d - .82) / .18 * Math.PI);
      const w0 = wat[i]; hgt[i] = clamp(hgt[i] + t, 1, 200); if (w0 > 0) { wat[i] = Math.max(0, w0 * (.25 + d * .75)); }
      S1[q + 1] = 0; S1[q + 2] = 0; S2[q + 1] = 0; if (tree[i]) setTree(i, 0);
      if (S1[q] !== ORE || d > .5) S1[q] = d < .55 ? (rnd() < .08 && r > 12 ? ORE : ROCK) : S1[q] === SAND && d < .8 ? GLASS : ASH;
      if (o.molten && d < .42 && wat[i] < 1) addLava(X, Y, o.molten * (1 - d));
      if (o.rad) S2[q + 3] = Math.max(S2[q + 3], 220 * (1.2 - d) | 0);
    } else {
      if (wat[i] > 1) wat[i] += depth * .5 * (1.35 - d);
      if (rnd() < (o.fire ?? .3)) ignite(i);
      if (tree[i] && rnd() < .7) setTree(i, 0);
    }
  }
  G.hDirty = true; for (let b = -R; b <= R + 15; b += 16) for (let a = -R; a <= R + 15; a += 16) { wake(x + a, y + b); slide(x + a, y + b); }
  const n = Math.min(900, r * r * .8 | 0); for (let k = 0; k < n; k++) { const t = rnd() * 6.283, v = rnd() * r * .035 + .1; part(x, y, 1, Math.cos(t) * v, Math.sin(t) * v, .5 + rnd() * r * .06, rnd() < .4 ? 0xff2a90ff : 0xff3a4650, 400, rnd() < .1 && o.molten ? 3 : 0, S1[(y * W + x) * 4]); }
  const g = gidx(clamp(x, 0, W - 1), clamp(y, 0, H - 1)); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const j = g + b * GW + a; if (j >= 0 && j < GN) smoke[j] = Math.min(2, smoke[j] + r * .025); }
  G.shake = Math.max(G.shake, Math.min(14, r * .3)); G.flash = Math.max(G.flash, Math.min(1, r / 40));
  if (typeof hurt === 'function') { hurt(x, y, r * 1.1, 200, o.cause || 'sky'); hurt(x, y, r * 2.2, 45, o.cause || 'sky'); wreck(x, y, r * 1.1, 999, o.cause || 'sky'); wreck(x, y, r * 2.1, 45, o.cause || 'sky'); }
  snd('boom', r);
}
function meteor(x, y, r) { G.actors.push({ k: 'meteor', x, y, r, z: 260, t: 0 }); }
function volcano(x, y) { G.actors.push({ k: 'volcano', x, y, t: 0, life: 1500 }); }
function quake(x, y, mag = 1) {
  const a = rnd() * Math.PI, len = 130 * mag; const pts = []; let px = x - Math.cos(a) * len, py = y - Math.sin(a) * len, d = a;
  for (let k = 0; k < len; k++) { d += (rnd() - .5) * .45; d += (a - d) * .1; px += Math.cos(d) * 2; py += Math.sin(d) * 2; pts.push([px, py, d]); }
  G.actors.push({ k: 'quake', x, y, t: 0, pts, mag, up: rnd() < .5 ? 1 : -1 });
}
function tornado(x, y) { G.actors.push({ k: 'tornado', x, y, t: 0, life: 1300, a: rnd() * 6.28 }); }
function storm(x, y, cold) { G.actors.push({ k: cold ? 'blizzard' : 'storm', x, y, t: 0, life: 900 }); }
function locusts(x, y) { G.actors.push({ k: 'locust', x, y, t: 0, life: 1800, a: rnd() * 6.28 }); }
function tsunami(x, y) {
  // find the nearest shore, heave a wall of water toward it
  let best = null, bd = 1e9; for (let k = 0; k < 900; k++) { const a = rnd() * 6.283, r = rnd() * 260, X = x + Math.cos(a) * r | 0, Y = y + Math.sin(a) * r | 0; if (inW(X, Y) && gW[gidx(X, Y)] < .1 && r < bd) { bd = r; best = [Math.cos(a), Math.sin(a)]; } }
  const [cx, cy] = best || [1, 0];
  for (let b = -70; b <= 70; b++) for (let a = -70; a <= 70; a++) {
    const X = x + a | 0, Y = y + b | 0; if (!inW(X + 1, Y + 1) || X < 1 || Y < 1) continue; const i = Y * W + X; if (wat[i] < 1.5) continue;
    const al = a * cx + b * cy, ac = -a * cy + b * cx; if (Math.abs(ac) > 64) continue;
    const e = Math.exp(-al * al / 130) * Math.cos(ac / 64 * 1.5); if (e < .03) continue;
    wat[i] += 15 * e; fx[i] += cx * 6 * e; fy[i] += cy * 6 * e; if (!(a & 7) && !(b & 7)) wake(X, Y);
  }
  G.shake = 6; snd('boom', 30);
}
function bolt(x, y) {
  x |= 0; y |= 0; if (!inW(x, y)) return; const i = y * W + x; G.actors.push({ k: 'bolt', x, y, t: 0, s: ri(1e6) }); G.flash = Math.max(G.flash, .5);
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (inW(x + a, y + b)) { const j = i + b * W + a; if (S1[j * 4] === SAND) S1[j * 4] = GLASS; if (S1[j * 4] !== GLASS) ignite(j, true); }
  hurt(x, y, 5, 90, 'storm'); wreck(x, y, 4, 30, 'fire'); snd('crack');
}
function actorStep() {
  const A = G.actors;
  for (let k = 0; k < A.length; k++) {
    const a = A[k]; a.t++; let end = a.life && a.t > a.life;
    const X = clamp(a.x | 0, 0, W - 1), Y = clamp(a.y | 0, 0, H - 1), g = gidx(X, Y);
    if (a.k === 'meteor') {
      a.z -= a.r > 30 ? 2.6 : 3.4;
      if (a.z < 120 && !a.tried) { a.tried = 1; if (skyShield(a)) { end = true; for (let j = 0; j < 160; j++) part(a.x, a.y, a.z, (rnd() - .5) * 2, (rnd() - .5) * 2, (rnd() - .5) * 2, 0xff60c0ff, 50 + ri(40), 2); G.flash = .5; } }
      if (a.z <= 0) { end = true; boom(a.x, a.y, a.r, a.r * .5, { molten: a.r > 9 ? 1.6 : 0, fire: .4 }); if (a.r > 30) { G.clim.dust += 11; } }
    } else if (a.k === 'volcano') {
      if (a.t < 700 && a.t % 3 === 0) { // the cone builds itself
        for (let j = 0; j < 40; j++) { const t = rnd() * 6.283, r = Math.abs(rnd() + rnd() - 1) * 34, x = a.x + Math.cos(t) * r | 0, y = a.y + Math.sin(t) * r | 0; if (!inW(x, y)) continue; const i = y * W + x; if (hgt[i] < 118) { setH(i, hgt[i] + (1 - r / 36) * .85); if (rnd() < .3) { S1[i * 4] = rnd() < .5 ? BASALT : ASH; S1[i * 4 + 1] = 0; if (tree[i]) setTree(i, 0); } } }
        wake(X, Y); G.shake = Math.max(G.shake, 2);
      }
      if (a.t > 200) {
        for (let j = 0; j < 5; j++) addLava(X + ri(5) - 2, Y + ri(5) - 2, .55);
        if (rnd() < .09) { const t = rnd() * 6.283, v = .15 + rnd() * .5; part(a.x, a.y, 6, Math.cos(t) * v, Math.sin(t) * v, 1.2 + rnd() * 1.4, 0xff20a0ff, 400, 3); }
        for (let j = 0; j < 3; j++) { const gg = g + ri(5) - 2 + (ri(5) - 2) * GW; if (gg >= 0 && gg < GN) smoke[gg] = Math.min(2.2, smoke[gg] + .12); }
        G.clim.dust += .0022; if (a.t % 40 === 0) snd('rumble');
        if (a.t % 20 === 0) for (let j = 0; j < 60; j++) { const x = X + (rnd() + rnd() - 1) * 90 | 0, y = Y + (rnd() + rnd() - 1) * 70 | 0; if (inW(x, y)) { const i = y * W + x; if (wat[i] < .1 && S1[i * 4] === SOIL) { S1[i * 4] = ASH; S1[i * 4 + 1] >>= 1; } } }
      }
      if (a.t % 60 === 0) hurt(a.x, a.y, 22, 40, 'sky');
    } else if (a.k === 'quake') {
      G.shake = Math.max(G.shake, 9 * a.mag * (1 - a.t / 260)); if (a.t % 30 === 1) snd('rumble');
      const n = Math.min(a.pts.length, a.t * 2), n0 = Math.min(a.pts.length, a.t * 2 - 2);
      for (let j = Math.max(0, n0); j < n; j++) {
        const [px, py, d] = a.pts[j], sx = -Math.sin(d), sy = Math.cos(d);
        for (let s = -46; s <= 46; s++) for (let e = 0; e < 2; e++) {
          const x = px + sx * s + Math.cos(d) * e | 0, y = py + sy * s + Math.sin(d) * e | 0; if (!inW(x, y)) continue; const i = y * W + x;
          const env = Math.sin(Math.min(1, j / 20, (a.pts.length - j) / 20) * 1.57), up = (s * a.up > 0 ? 1 : -.8) * (1 - Math.abs(s) / 47) * 5 * a.mag * env;
          if (Math.abs(s) < 2) { hgt[i] = Math.max(2, hgt[i] - 7 * env); S1[i * 4] = ROCK; S1[i * 4 + 1] = 0; if (tree[i]) setTree(i, 0); } else hgt[i] = clamp(hgt[i] + up * .75, 1, 180);
        }
        G.hDirty = true; for (let s = -40; s <= 40; s += 16) { const wx2 = px + sx * s | 0, wy2 = py + sy * s | 0; wake(wx2, wy2); slide(wx2, wy2); }
        if (j % 4 === 0) { wreck(px, py, 12, 80, 'quake'); wreck(px, py, 48, 7 * a.mag, 'quake'); hurt(px, py, 6, 60, 'quake'); }
      }
      if (a.t > 260) end = true;
    } else if (a.k === 'tornado') {
      a.a += (rnd() - .5) * .16; a.x += Math.cos(a.a) * .28 + wu[g] * .1; a.y += Math.sin(a.a) * .22 + wv[g] * .1; if (a.x < 8 || a.y < 20 || a.x > W - 8 || a.y > H - 8) end = true;
      for (let j = 0; j < 9; j++) { const t = rnd() * 6.283, r = rnd() * 9, x = a.x + Math.cos(t) * r | 0, y = a.y + Math.sin(t) * r | 0; if (!inW(x, y)) continue; const i = y * W + x; if (tree[i]) { setTree(i, 0); part(x, y, 3, -Math.sin(t) * .8, Math.cos(t) * .8, 1.2, 0xff2a6a3a, 90, 2); } if (S1[i * 4 + 1] > 8 && rnd() < .2) { S1[i * 4 + 1] -= 8; } if (wat[i] > .4) wat[i] -= .15; if (rnd() < .3) part(x, y, rnd() * 14, -Math.sin(t) * .7, Math.cos(t) * .7, .5, wat[i] > .3 ? 0xffe8d8b0 : 0xff5a7a90, 40, 2); if (S2[i * 4]) ignite(clamp(i + ri(9) - 4, 0, N - 1), true); }
      if (a.t % 12 === 0) { hurt(a.x, a.y, 9, 22, 'storm'); wreck(a.x, a.y, 9, 24, 'storm'); }
    } else if (a.k === 'storm' || a.k === 'blizzard') {
      const cold = a.k === 'blizzard'; a.x = clamp(a.x + wu[g] * .12, 0, W - 1); a.y = clamp(a.y + wv[g] * .12, 0, H - 1);
      for (let j = 0; j < 14; j++) { const t = rnd() * 6.283, r = Math.sqrt(rnd()) * 17, gx = (X >> 2) + Math.cos(t) * r | 0, gy = (Y >> 2) + Math.sin(t) * r * .8 | 0; if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue; const q = gy * GW + gx; cloud[q] = Math.min(2.2, cloud[q] + .13); if (cold) dT[q] = Math.max(-45, dT[q] - .9); }
      if (!cold) { for (let j = 0; j < 90; j++) { const t = rnd() * 6.283, r = Math.sqrt(rnd()) * 60, x = a.x + Math.cos(t) * r | 0, y = a.y + Math.sin(t) * r * .8 | 0; if (inW(x, y)) { const i = y * W + x; wat[i] += .13; S1[i * 4 + 3] = 255; if (S2[i * 4]) S2[i * 4] = 1; if (!(j & 7)) wake(x, y); } } if (rnd() < .008) bolt(a.x + (rnd() - .5) * 90, a.y + (rnd() - .5) * 70); }
      else for (let j = 0; j < 120; j++) { const t = rnd() * 6.283, r = Math.sqrt(rnd()) * 60, x = a.x + Math.cos(t) * r | 0, y = a.y + Math.sin(t) * r * .8 | 0; if (inW(x, y)) { const i = y * W + x; if (wat[i] < .05) S1[i * 4 + 2] = Math.min(255, S1[i * 4 + 2] + 12); else S2[i * 4 + 1] = Math.min(255, S2[i * 4 + 1] + 20); } }
    } else if (a.k === 'locust') {
      if (a.t % 50 === 0) { let bv = -1; for (let j = 0; j < 14; j++) { const t = rnd() * 6.283, x = a.x + Math.cos(t) * 34 | 0, y = a.y + Math.sin(t) * 34 | 0; if (!inW(x, y)) continue; const i = y * W + x, v = S1[i * 4 + 1] + (S1[i * 4] === FIELD ? 400 : 0); if (v > bv) { bv = v; a.a = t; } } }
      a.x = clamp(a.x + Math.cos(a.a) * .3, 0, W - 1); a.y = clamp(a.y + Math.sin(a.a) * .3, 0, H - 1);
      for (let j = 0; j < 45; j++) { const x = a.x + (rnd() + rnd() - 1) * 22 | 0, y = a.y + (rnd() + rnd() - 1) * 16 | 0; if (!inW(x, y)) continue; const i = y * W + x; S1[i * 4 + 1] = Math.max(0, S1[i * 4 + 1] - 40); const b = bAt[i] && blds.get(bAt[i]); if (b && b.k === 'farm') b.crop = 0; }
      if (Tc[g] < 2) end = true;
    } else if (a.k === 'bolt') { if (a.t > 9) end = true; }
    else if (a.k === 'rocket') { a.v += .012; a.z += a.v; for (let j = 0; j < 3; j++) part(a.x + rnd() * 2, a.y, a.z - 2, (rnd() - .5) * .3, .1, -.3, rnd() < .5 ? 0xff40c0ff : 0xffd8d8d8, 40, 1); if (a.z > 420) end = true; }
    else if (a.k === 'missile') { const d = Math.hypot(a.tx - a.x, a.ty - a.y); a.z = Math.sin(clamp(1 - d / a.d0, 0, 1) * Math.PI) * 60; if (d < 2) { end = true; boom(a.tx, a.ty, 24, 7, { rad: 1, fire: .8, cause: 'war' }); G.clim.dust += 2; } else { a.x += (a.tx - a.x) / d * 1.2; a.y += (a.ty - a.y) / d * 1.2; part(a.x, a.y, a.z, 0, 0, 0, 0xffd0d0d0, 40, 1); } }
    else if (a.k === 'glow') { if (a.t > a.life) end = true; }
    if (typeof BEAST === 'object' && BEAST[a.k]) end = BEAST[a.k](a);
    if (end) { A.splice(A.indexOf(a), 1); k--; }
  }
}

/* ---------- animals ---------- */
function spawnAnimal(x, y) {
  for (let k = 0; k < 20; k++) {
    const X = x ?? 6 + ri(W - 12), Y = y ?? 6 + ri(H - 12), i = Y * W + X; if (wat[i] > .1 || bAt[i]) { if (x != null) return; continue; }
    const T = Tc[gidx(X, Y)]; G.animals.push({ x: X, y: Y, a: rnd() * 6.28, sp: T < 3 ? 2 : T > 23 ? 1 : 0, t: ri(200), hp: 1, f: 0 }); return;
  }
}
function animalStep() {
  const A = G.animals;
  for (let k = 0; k < A.length; k++) {
    const a = A[k]; if (a.t-- < 0) { a.t = 40 + ri(160); a.a = rnd() * 6.28; a.go = rnd() < .6; }
    if (a.go || a.f > 0) {
      const v = a.f > 0 ? (a.f--, .3) : .07, x = a.x + Math.cos(a.a) * v, y = a.y + Math.sin(a.a) * v;
      if (inW(x | 0, y | 0)) { const i = (y | 0) * W + (x | 0); if (wat[i] < .5 && !lava[i] && !bAt[i]) { a.x = x; a.y = y; } else a.a += 1.7; } else a.a += 3;
    }
    if ((G.tick + k * 7) % 120 === 0) {
      const i = (a.y | 0) * W + (a.x | 0), q = i * 4, T = Tc[gidx(a.x | 0, a.y | 0)];
      if (S2[q] || lava[i] || wat[i] > 1.6 || S2[q + 2] > 128) a.hp = 0;
      if (S1[q + 1] > 40) S1[q + 1] -= 20; else if (rnd() < .06) a.hp = 0; else a.t = 0;
      if (a.sp === 2 ? T > 16 : a.sp === 1 ? T < 4 : T < -8 || T > 36) { if (rnd() < .2) a.hp = 0; }
      if (a.hp > 0 && A.length < 110 && rnd() < .018 && S1[q + 1] > 80) A.push({ ...a, t: 0, f: 0 });
    }
    if (a.hp <= 0) { A[k] = A[A.length - 1]; A.pop(); k--; }
  }
}

function physicsTick() {
  waterStep(); if (G.anyLava !== false || (G.tick & 7) === 0) lavaStep(); slideStep(); fireStep(); partStep(); actorStep();
}
let hv = 0;
function worldTick(heavy = true, mul = 1) { // creatures every tick; weather and growth when there is time
  G.tick++; animalStep(); if (G.animals.length < 70 && rnd() < .004) spawnAnimal();
  if (!heavy) return; hv++; if ((hv & 3) === 0) airStep(); if (hv & 1) gridStep(); if ((hv & 3) === 1) seaStep(); if (mul > 1 && G.nf) { fireStep(); fireStep(); } slowSweep(8200 * mul);
}
