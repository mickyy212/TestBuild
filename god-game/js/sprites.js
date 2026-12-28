'use strict';
/* All art is drawn here, pixel by pixel, in code. Alpha codes: 255 solid, 254 window (glows at night), 253 always glows, below 200 shade. */
const rgb = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hx = (s, a = 255) => rgb(parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), a);
const mul = (c, m) => rgb(clamp((c & 255) * m, 0, 255), clamp((c >> 8 & 255) * m, 0, 255), clamp((c >> 16 & 255) * m, 0, 255), c >>> 24);
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  p(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
  r(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.p(i, j, c); return this; }
  // wall lit from the left, dark on the right and foot
  wall(x, y, w, h, c) { this.r(x, y, w, h, c); this.r(x + w - 2, y, 2, h, mul(c, .78)); this.r(x, y, 1, h, mul(c, 1.12)); this.r(x, y + h - 1, w, 1, mul(c, .66)); return this; }
  gable(x, y, w, h, c) { for (let k = 0; k < h; k++) { const inn = Math.max(0, Math.round((h - 1 - k) * (w / 2 - 1) / h)); for (let i = x + inn; i < x + w - inn; i++) this.p(i, y + k, mul(c, i < x + w / 2 ? (k === 0 ? 1.25 : 1.08 - (k & 1) * .1) : .76 - (k & 1) * .06)); } return this; }
  dome(x, y, w, h, c) { for (let k = 0; k < h; k++) { const t = 1 - (k + 1) / h, hw = Math.round(w / 2 * Math.sqrt(1 - t * t * .95)); const cx = x + w / 2; for (let i = Math.ceil(cx - hw); i < cx + hw; i++) this.p(i, y + k, mul(c, i < cx - hw * .3 ? 1.2 : i < cx + hw * .4 ? 1 : .74)); } return this; }
  win(x, y, nx, ny, sx, sy, w = 1, h = 1) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) this.r(x + i * sx, y + j * sy, w, h, WIN); return this; }
}
const WIN = hx('3b4a63', 254), GLOW = hx('ffd36b', 253), FIRE = hx('ff8a2a', 253), DK = hx('2c2530'), WOOD = hx('8a5a34'), WOODD = hx('5f3b26'), THATCH = hx('c79a4b'), STONE = hx('a9a59b'), STONED = hx('77757a'), PLAST = hx('e6d6b4'), ADOBE = hx('d3a26a'), BRICK = hx('a8553f'), METAL = hx('9fb0bb'), GLASS_ = hx('6fb7cf'), SNOWC = hx('eef4f8'), LEAF = hx('5c9440');

const bCache = new Map();
/* returns {w,h,d,ox}: drawn with its bottom row on the building's front edge */
function bSprite(b) {
  const c = b.town.civ, crop = b.k === 'farm' ? Math.min(3, b.crop | 0) + (Tc[gidx(b.x, b.y)] < 0 ? 10 : 0) : 0, tier = b.tier;
  const key = [b.k, tier, b.sty, b.v, c.ci, crop, b.k === 'temple' ? c.lang % 3 : 0].join(); let s = bCache.get(key); if (!s) bCache.set(key, s = drawB(b.k, tier, b.sty, b.v, rgb(...c.col), crop, c.lang % 3)); return s;
}
function drawB(k, t, sty, v, C, crop, L) {
  let P; const hot = sty === 'h', cold = sty === 'c', wet = sty === 'w', wallc = [THATCH, WOOD, STONE, PLAST, BRICK][Math.min(t, 4)];
  const door = (x, y, h = 3) => P.r(x, y, 2, h, WOODD);
  if (k === 'house') {
    if (t <= 1) {
      P = new Pix(9, 11); const y = wet ? -2 : 0; if (wet) { P.r(1, 9, 1, 2, WOODD).r(7, 9, 1, 2, WOODD).r(4, 9, 1, 2, WOODD); }
      if (t === 0 && !hot) { P.dome(0, 4 + y, 9, 4, cold ? hx('8d7a68') : THATCH); P.wall(1, 8 + y, 7, 3, cold ? hx('6f5d50') : hx('a87f45')); P.r(4, 8 + y, 2, 3, DK); P.p(4, 3 + y, WOODD).p(5, 3 + y, WOODD); }
      else if (hot) { P.wall(1, 4 + y, 7, 7, ADOBE).r(1, 4 + y, 7, 1, mul(ADOBE, 1.2)); P.p(0, 5 + y, WOODD).p(8, 5 + y, WOODD).win(2, 6 + y, 1, 1, 1, 1); P.r(4, 8 + y, 2, 3, WOODD); P.r(3, 7 + y, 4, 1, C); }
      else { P.wall(1, 6 + y, 7, 5, WOOD); P.gable(0, 2 + y, 9, 5, cold ? hx('9b8f86') : THATCH); P.r(0, 6 + y, 9, 1, C); P.win(2, 8 + y, 1, 1, 1, 1); P.r(5, 8 + y, 2, 3, WOODD); }
    } else if (t <= 4) {
      const H_ = t === 2 ? 13 : t === 3 ? 16 : 18, y = wet ? 2 : 0; P = new Pix(9, H_ + 1); const b0 = H_ + 1 - y;
      if (wet) P.r(1, b0, 1, y, WOODD).r(4, b0, 1, y, WOODD).r(7, b0, 1, y, WOODD);
      const wh = t === 2 ? 6 : t === 3 ? 9 : 11; P.wall(1, b0 - wh, 7, wh, hot && t < 4 ? ADOBE : wallc);
      if (t === 3) { P.r(1, b0 - 5, 7, 1, WOODD).p(4, b0 - 7, WOODD).p(4, b0 - 6, WOODD).p(4, b0 - 8, WOODD); }
      if (hot && t < 4) { P.r(0, b0 - wh - 1, 9, 1, mul(ADOBE, 1.18)).r(1, b0 - wh - 2, 2, 1, ADOBE).r(6, b0 - wh - 2, 2, 1, ADOBE); if (v & 1) P.dome(2, b0 - wh - 4, 5, 3, C); else P.r(1, b0 - wh, 7, 1, C); }
      else { P.gable(0, b0 - wh - 4, 9, cold ? 6 : 5, C); P.r(6, b0 - wh - 4, 1, 3, STONED); if (cold) { P.r(3, b0 - wh - 4, 3, 1, SNOWC).r(2, b0 - wh - 3, 2, 1, SNOWC); } }
      P.win(2, b0 - wh + 2, 2, t === 2 ? 1 : 2, 4, t === 4 ? 4 : 5, 1, t === 4 ? 2 : 1); door(4, b0 - 3);
    } else if (t === 5) {
      P = new Pix(9, 23); P.wall(0, 3, 9, 20, v & 1 ? hx('b9b2a6') : hx('a7b0b2')); P.r(0, 3, 9, 1, C); P.win(1, 5, 4, 7, 2, 2); P.r(3, 20, 3, 3, DK).p(4, 20, GLOW); P.r(6, 1, 2, 2, STONED).r(1, 0, 1, 3, METAL);
    } else if (t === 6) {
      const h = 27 + (v & 3) * 2; P = new Pix(9, h); const w = [9, 7, 9, 7][v], x = (9 - w) >> 1; P.wall(x, 3, w, h - 3, GLASS_); for (let y = 4; y < h - 3; y += 2) for (let i = x + 1; i < x + w - 1; i++) P.p(i, y, (i * 7 + y * 3 + v) % 5 ? hx('4f93b4', 254) : hx('86cfe0')); P.r(x, 3, 1, h - 3, mul(GLASS_, 1.35)); P.r(x + 1, 2, w - 2, 1, C).r(x + 2, 1, 1, 1, C); P.r(4, 0, 1, 3, METAL).p(4, 0, hx('ff5050', 253)); P.r(3, h - 3, 3, 3, DK);
    } else {
      P = new Pix(11, 28); P.wall(2, 8, 7, 20, hx('dfe8e8')); for (let y = 10; y < 25; y += 3) { P.r(3, y, 5, 1, hx('57c7b6', 254)); P.p(2, y + 1, LEAF).p(8, y + 1, LEAF).p(5, y + 1, LEAF); } P.r(2, 8, 7, 1, C); P.dome(0, 1, 11, 8, hx('8fe0e6')); P.p(3, 3, SNOWC).p(2, 5, SNOWC).r(4, 6, 3, 2, LEAF).p(5, 5, LEAF); P.r(4, 25, 3, 3, DK);
    }
  } else if (k === 'camp') { P = new Pix(9, 8); P.r(2, 5, 5, 2, STONED).r(3, 5, 3, 1, WOODD).p(3, 4, FIRE).p(4, 3, FIRE).p(4, 4, GLOW).p(5, 4, FIRE).p(4, 2, FIRE); P.r(0, 0, 1, 7, WOODD).r(1, 0, 3, 2, C).p(3, 1, mul(C, .8)); }
  else if (k === 'farm') {
    P = new Pix(13, 9); const cc = crop % 10, soil = crop > 9 ? hx('8d8a8c') : hx('6e4a2c'); for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) { const row = y & 1; let q = row ? mul(soil, .82) : soil; if (row && cc) { const m = (x * 5 + y * 3) % 7; if (m < 2 + cc * 2) q = cc === 1 ? hx('6fae3e') : cc === 2 ? hx('8fbf45') : (m & 1 ? hx('ecc552') : hx('d9a93a')); } P.p(x, y, q); }
  } else if (k === 'store') { P = new Pix(9, 13); P.wall(1, 5, 7, 8, hot ? ADOBE : hx('b98a55')); P.dome(0, 1, 9, 5, C); P.r(1, 8, 7, 1, WOODD); P.r(3, 9, 3, 4, WOODD).p(4, 7, DK); }
  else if (k === 'temple') {
    if (t < 3) {
      if (L === 0) { P = new Pix(13, 15); for (let i = 0; i < 4; i++) P.wall(i * 1.5 | 0, 12 - i * 3, 13 - (i * 1.5 | 0) * 2, 3, STONE); P.r(5, 1, 3, 3, C).p(6, 0, FIRE); P.r(6, 6, 1, 9, mul(STONE, 1.25)); }
      else if (L === 1) { P = new Pix(13, 14); P.r(0, 12, 13, 2, STONE); for (let i = 0; i < 5; i++) { P.r(1 + i * 2 + (i > 2 ? 1 : 0), 6, 1, 6, SNOWC); } P.r(1, 6, 11, 6, 0); for (let i = 0; i < 4; i++) { P.r(1 + i * 3, 6, 2, 6, hx('ece4d2')).r(2 + i * 3, 6, 1, 6, hx('bdb3a4')); } P.r(3, 7, 1, 5, DK).r(6, 7, 1, 5, DK).r(9, 7, 1, 5, DK); P.gable(0, 1, 13, 5, C); P.p(6, 3, GLOW); }
      else { P = new Pix(13, 16); P.wall(2, 9, 9, 7, PLAST); P.gable(0, 6, 13, 4, C); P.wall(4, 4, 5, 3, PLAST); P.gable(2, 1, 9, 4, C); P.p(6, 0, GLOW); P.r(5, 12, 3, 4, WOODD); }
    } else { P = new Pix(13, 25); P.wall(2, 12, 9, 13, hx('cfc8b8')); P.gable(1, 8, 11, 6, C); P.wall(0, 8, 3, 17, hx('dcd6c6')).wall(10, 8, 3, 17, hx('c9c2b2')); P.gable(0, 3, 4, 5, C).gable(9, 3, 4, 5, C); P.p(1, 2, GLOW).p(11, 2, GLOW); P.r(6, 5, 1, 4, GLOW).p(5, 6, GLOW).p(7, 6, GLOW); P.r(5, 14, 3, 3, hx('ff9ad0', 254)); P.r(5, 20, 3, 5, WOODD); P.win(1, 12, 2, 2, 10, 4, 1, 2); }
  } else if (k === 'library') {
    if (t < 4) { P = new Pix(11, 13); P.wall(1, 5, 9, 8, hot ? ADOBE : hx('d8ccb0')); P.gable(0, 1, 11, 5, hx('4b6f9a')); P.r(4, 7, 3, 2, C); P.win(2, 8, 2, 1, 6, 1, 1, 2); P.r(4, 10, 3, 3, WOODD); }
    else if (t < 7) { P = new Pix(11, 19); P.wall(0, 9, 11, 10, hx('c98f6b')); P.r(0, 8, 11, 1, C); P.wall(3, 4, 5, 9, hx('dba57e')); P.dome(3, 0, 5, 4, hx('5fae9e')); P.win(1, 11, 2, 2, 8, 3, 1, 2).win(4, 6, 2, 1, 2, 1, 1, 2); P.r(4, 14, 3, 5, WOODD); }
    else { P = new Pix(11, 21); P.wall(0, 8, 11, 13, hx('e3ecee')); for (let y = 10; y < 18; y += 2) P.r(1, y, 9, 1, hx('4fa8c8', 254)); P.dome(2, 2, 7, 6, METAL); P.r(6, 3, 1, 4, DK); P.r(0, 8, 11, 1, C); P.r(4, 18, 3, 3, DK); }
  } else if (k === 'mine') { P = new Pix(9, 11); P.dome(0, 3, 9, 8, STONED); P.r(3, 6, 4, 5, DK); P.r(2, 5, 6, 1, WOOD).r(2, 6, 1, 5, WOOD).r(7, 6, 1, 5, WOODD); P.r(1, 0, 1, 5, WOODD).r(1, 0, 3, 1, WOOD).p(3, 1, C); P.p(1, 10, hx('e0b040')); }
  else if (k === 'forge') { P = new Pix(11, 13); P.wall(1, 6, 9, 7, STONED); P.gable(0, 3, 11, 4, C); P.r(8, 0, 2, 6, STONED); P.r(2, 9, 3, 3, FIRE).p(3, 10, GLOW); P.r(6, 9, 2, 4, WOODD); }
  else if (k === 'market') { P = new Pix(13, 10); P.wall(1, 5, 11, 5, WOOD); for (let i = 0; i < 13; i++) P.r(i, 1, 1, 4, i % 4 < 2 ? C : hx('f4ecd8')); P.r(0, 5, 13, 1, mul(C, .6)); P.r(2, 7, 2, 1, hx('e8662f')).r(5, 7, 2, 1, hx('f0cf4a')).r(8, 7, 2, 1, hx('6fae3e')); }
  else if (k === 'keep') { P = new Pix(13, 20); P.wall(2, 9, 9, 11, STONE); P.wall(0, 5, 4, 15, STONE).wall(9, 5, 4, 15, mul(STONE, .92)); for (const x of [0, 2, 4, 6, 8, 10, 12]) P.p(x, x < 4 || x > 8 ? 4 : 8, STONE); P.gable(4, 3, 5, 3, C); P.wall(5, 6, 3, 4, STONE); P.r(6, 0, 1, 3, WOODD).r(7, 0, 3, 2, C); P.win(1, 8, 2, 2, 10, 4, 1, 2); P.r(5, 15, 3, 5, WOODD); }
  else if (k === 'mill') { P = new Pix(11, 19); P.wall(3, 8, 5, 11, PLAST); P.gable(2, 5, 7, 4, C); P.r(4, 15, 2, 4, WOODD); for (let i = 0; i < 5; i++) { P.p(5 - i, 7 - i, SNOWC).p(5 + i, 7 - i, SNOWC).p(5 - i, 7 + i, hx('d9cfc0')).p(5 + i, 7 + i, hx('d9cfc0')); } P.p(5, 7, WOODD); }
  else if (k === 'factory') { P = new Pix(13, 19); P.wall(0, 10, 13, 9, t > 6 ? hx('c4ced2') : BRICK); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) P.r(i * 4 + j, 10 - j, 4 - j, 1, C); } P.wall(9, 0, 3, 10, t > 6 ? METAL : hx('8a4536')); P.r(9, 1, 3, 1, SNOWC); P.win(1, 12, 5, 2, 2, 3, 1, 2); P.r(10, 14, 3, 5, DK); }
  else if (k === 'power') { P = new Pix(13, 17); P.wall(0, 11, 13, 6, hx('b8bfc0')); P.r(0, 11, 13, 1, C); for (const x of [0, 7]) { for (let y = 0; y < 11; y++) { const n = y < 3 ? 0 : y < 7 ? 1 : 0; P.r(x + n, y, 6 - n * 2, 1, hx('d8dcd8')); P.r(x + 4 - n, y, 2, 1, hx('a5adae')); } P.r(x + 1, 0, 4, 1, STONED); } P.win(1, 13, 5, 1, 2, 1, 1, 2); P.p(12, 12, hx('6cf0ff', 253)); }
  else if (k === 'glass') { P = new Pix(13, 11); P.wall(0, 5, 13, 6, hx('9fd8d0')); P.gable(0, 1, 13, 5, hx('b7ece4')); for (let i = 0; i < 13; i += 3) P.r(i, 4, 1, 7, SNOWC); P.r(1, 8, 2, 2, LEAF).r(4, 7, 2, 3, LEAF).r(7, 8, 2, 2, hx('d9783a')).r(10, 7, 2, 3, LEAF); P.p(5, 6, hx('fff0a0', 254)).p(8, 6, hx('fff0a0', 254)); }
  else if (k === 'statue') { P = new Pix(7, 14); P.wall(1, 10, 5, 4, STONE).r(0, 13, 7, 1, STONED); P.r(2, 4, 3, 6, hx('d9b458')).r(4, 4, 1, 6, hx('a8842f')).r(2, 1, 3, 3, hx('ecca72')).p(4, 2, hx('a8842f')).r(5, 4, 1, 3, hx('d9b458')).p(6, 3, hx('ecca72')).r(3, 11, 1, 1, C); }
  else if (k === 'shield') { P = new Pix(9, 22); P.wall(2, 14, 5, 8, METAL); P.r(3, 6, 3, 8, hx('c9d6dc')); P.dome(1, 2, 7, 5, hx('dfeaf0')); P.r(4, 0, 1, 3, hx('ff5a5a', 253)); P.r(2, 14, 5, 1, C); P.p(4, 17, hx('6cf0ff', 253)); }
  else if (k === 'tower') { P = new Pix(9, 27); P.wall(3, 8, 3, 19, hx('d5dfe2')); P.r(1, 24, 7, 3, METAL); P.r(0, 6, 9, 1, hx('6cf0ff', 253)).r(1, 4, 7, 1, hx('9ff6ff', 253)).r(2, 2, 5, 1, hx('d6fcff', 253)); P.p(4, 1, C).p(4, 0, C).r(4, 3, 1, 5, METAL); P.r(3, 12, 3, 1, C); }
  else { P = new Pix(13, 27); P.wall(0, 23, 13, 4, hx('8f9698')); P.r(1, 2, 2, 21, hx('b0452f')); for (let y = 3; y < 23; y += 3) P.r(3, y, 3, 1, hx('b0452f')); P.wall(6, 6, 5, 15, SNOWC); P.gable(6, 1, 5, 6, C); P.r(5, 18, 1, 4, C).r(11, 18, 1, 4, C); P.p(8, 10, hx('3b4a63')).r(6, 13, 5, 1, C); P.r(7, 21, 3, 2, DK); }
  P.ox = (k === 'house' ? 0 : 0) + ((BK[k][0] - P.w) >> 1); return P;
}

/* trees: species x stage */
const trees = []; {
  const L = (P, x, y, c) => P.p(x, y, c);
  const blob = (P, cx, cy, rx, ry, c) => { for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d <= 1.05) { const l = Math.hypot((x - cx) / rx + .42, (y - cy) / ry + .5); L(P, x, y, mul(c, l < .6 ? 1.22 : l < 1.08 ? 1 : l < 1.35 ? .80 : .60)); } } };
  const TR = hx('6b4629'), TD = hx('4a3022');
  for (let sp = 0; sp < 6; sp++) for (let st = 0; st < 4; st++) {
    const P = new Pix(7, 11), s = st, b = 10;
    if (sp === 0 || sp === 4) { const c = sp === 0 ? hx('45883c') : hx('93a045'); if (s === 0) P.p(3, b, c).p(3, b - 1, mul(c, 1.2)); else { P.r(3, b - 2, 1, 3, TR); if (s > 2) P.p(4, b, TD); blob(P, 3, b - 2 - s * 1.35, .9 + s * .72, .8 + s * .75, c); if (sp === 4 && s > 1) P.p(2, b - 4, hx('d8a83c')).p(4, b - 5, hx('c98a30')); } }
    else if (sp === 1) { const c = hx('2f6648'); const h = 2 + s * 2.6 | 0; P.r(3, b - 1, 1, 2, TD); for (let k = 0; k < h; k++) { const w = s === 0 ? 0 : Math.min(3, ((k % 3) + 1) * .6 + k * .32 | 0); for (let x = -w; x <= w; x++) P.p(3 + x, b - 1 - h + k + 1, mul(c, x < 0 ? 1.22 : x > 0 ? .74 : 1)); } }
    else if (sp === 2) { const c = hx('4f9f48'), h = 1 + (s * 1.7 | 0); P.r(3, b - h, 1, h + 1, hx('7a5836')); const y = b - h, lt = mul(c, 1.25), dk = mul(c, .68); P.p(2, y, lt).p(3, y, c).p(4, y, dk).p(3, y - 1, lt); if (s > 0) P.p(1, y, lt).p(5, y, dk).p(2, y - 1, lt).p(4, y - 1, c); if (s > 1) P.p(1, y - 1, lt).p(5, y - 1, c).p(0, y + 1, c).p(6, y + 1, dk).p(1, y + 1, c).p(5, y + 1, dk).p(2, y + 1, dk).p(4, y + 1, dk).p(3, y - 2, lt); if (s > 2) P.p(0, y, lt).p(6, y, dk).p(1, y + 2, dk).p(5, y + 2, dk).p(2, y - 2, lt).p(4, y - 2, c); }
    else if (sp === 3) { const c = hx('5a8f4a'), h = 1 + s * 1.6 | 0; P.r(3, b - h, 1, h + 1, c); if (s > 1) { P.p(1, b - h + 2, c).p(1, b - h + 1, mul(c, 1.2)).p(2, b - h + 2, c); P.p(5, b - h + 1, mul(c, .8)).p(4, b - h + 2, mul(c, .8)); if (s > 2) P.p(3, b - h - 1, hx('e86a8a')); } }
    else { const h = 2 + s * 2; P.r(3, b - h, 1, h + 1, hx('4d423e')); if (s > 0) P.p(2, b - h + 1, hx('4d423e')).p(1, b - h, hx('5d514b')).p(4, b - h + 2, hx('3d3431')).p(5, b - h + 1, hx('3d3431')); }
    P.soft = true; trees.push(P);
  }
}
const SKIN = ['f2c9a0', 'd9a06b', 'a86c40', '7a4a2c', 'e8b487'].map(s => hx(s)), HAIR = ['2a2024', '5b3820', 'c9973f', 'a34a26', '8d8d92'].map(s => hx(s));

/* ---------- static layer: trees and buildings, cached ---------- */
const stat = new Uint32Array(N), zb = new Uint16Array(N), statDirty = new Set();
function blitS(P, x, y, z, frac, X0, Y0, X1, Y1, edge) {
  const vis = frac < 1 ? Math.max(1, P.h * frac | 0) : P.h;
  if (edge) for (let j = P.h - vis; j < P.h; j++) for (let i = 0; i < P.w; i++) if (P.d[j * P.w + i]) for (const [a, b] of [[-1, 0], [1, 0], [0, -1]]) { const X = x + i + a, Y = y - P.h + 1 + j + b; if (X >= X0 && X < X1 && Y >= Y0 && Y < Y1) { const q = Y * W + X; stat[q] = rgb(30, 22, 32); zb[q] = z; } }
  for (let j = P.h - vis; j < P.h; j++) { const Y = y - P.h + 1 + j; if (Y < Y0 || Y >= Y1) continue; for (let i = 0; i < P.w; i++) { const X = x + i; if (X < X0 || X >= X1) continue; const c = P.d[j * P.w + i]; if (c) { const q = Y * W + X; stat[q] = c; zb[q] = z; } } }
  if (frac < 1) for (let Y = Math.max(Y0, y - P.h + 1); Y <= y && Y < Y1; Y++) for (const X of [x, x + P.w - 1]) if (X >= X0 && X < X1 && !stat[Y * W + X]) { stat[Y * W + X] = WOOD; zb[Y * W + X] = z; }
}
function shadow(x, y, w, X0, Y0, X1, Y1) { for (let k = 0; k < 2; k++) for (let i = 0; i < w; i++) { const X = x + i + k, Y = y + 1 - k; if (X >= X0 && Y >= Y0 && X < X1 && Y < Y1 && !stat[Y * W + X]) stat[Y * W + X] = 0x50000000; } }
function redrawStatic(budget) {
  let any = false;
  for (let c = 0; c < sd.length && budget > 0; c++) {
    if (!sd[c]) continue; sd[c] = 0; budget--; any = true; const X0 = (c % SDW) * 32, Y0 = ((c / SDW) | 0) * 32, X1 = X0 + 32, Y1 = Y0 + 32;
    for (let y = Y0; y < Y1; y++) { stat.fill(0, y * W + X0, y * W + X1); zb.fill(0, y * W + X0, y * W + X1); }
    const bl = []; for (let y = Math.max(0, Y0 - 2); y < Math.min(H, Y1 + 40); y += 2) for (let x = Math.max(0, X0 - 14); x < Math.min(W, X1 + 14); x += 2) { const id = bAt[y * W + x]; if (id && !bl.includes(id)) bl.push(id); }
    const B = bl.map(id => blds.get(id)).filter(Boolean).sort((a, b) => a.y - b.y); let bi = 0;
    const db = b => { if (b.k === 'farm') { const P = bSprite(b); blitS(P, b.x, b.y, 0, b.prog, X0, Y0, X1, Y1); return; } const P = bSprite(b); if (b.y >= Y0 - 2) shadow(b.x + 1, b.y, P.w, X0, Y0, X1, Y1); blitS(P, b.x + P.ox, b.y, b.y, b.prog, X0, Y0, X1, Y1, true); };
    for (const b of B) if (b.k === 'farm') db(b);
    for (let y = Math.max(0, Y0 - 2); y < Math.min(H, Y1 + 40); y++) {
      while (bi < B.length && B[bi].y <= y) { if (B[bi].k !== 'farm') db(B[bi]); bi++; }
      if (y < Y1 + 11) for (let x = Math.max(0, X0 - 4); x < Math.min(W, X1 + 4); x++) { const t = tree[y * W + x]; if (t) { shadow(x - 1, y, 4, X0, Y0, X1, Y1); blitS(trees[t - 1], x - 3, y, 0, 1, X0, Y0, X1, Y1); } }
    }
    statDirty.add(c);
  }
  return any;
}

/* ---------- moving layer ---------- */
const dyn = new Uint32Array(N), touched = new Int32Array(200000); let nT = 0;
let dpHook = null; // set while the leaning view borrows these drawings
function dp(x, y, c, z = 9999) { if (dpHook) return dpHook(x, y, c); x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (zb[i] > z) return; if (!dyn[i] && nT < touched.length) touched[nT++] = i; if (dyn[i] || nT < touched.length) dyn[i] = c; }
function drawDyn(v, sel, time) {
  for (let k = 0; k < nT; k++) dyn[touched[k]] = 0; nT = 0;
  const vis = (x, y, m = 12) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  /* people and animals are drawn by the overview layer, in finer pixels */
  if (view.lowArt) for (const a of G.animals) if (vis(a.x, a.y)) { const x = a.x | 0, y = a.y | 0, f = Math.cos(a.a) > 0 ? 1 : -1, c = [hx('9a6a3c'), hx('caa468'), hx('e8e4dc')][a.sp], d = mul(c, .7), leg = a.go && (time * 6 | 0) & 1; dp(x - 1, y - 2, c, y); dp(x, y - 2, c, y); dp(x + 1, y - 2, c, y); dp(x - 1, y - 1, d, y); dp(x, y - 1, d, y); dp(x + 1, y - 1, d, y); dp(x + 2 * f, y - 3, c, y); if (a.sp === 1) dp(x, y - 3, c, y); if (a.sp === 0) dp(x + 2 * f, y - 4, hx('5f4326'), y); dp(x - 1 + leg, y, d, y); dp(x + 1 - leg, y, d, y); }
  const n = people.length; if (view.lowArt) for (let k = 0; k < n; k++) { const p = people[k]; if (vis(p.x, p.y)) drawPerson(p, time); }
  if (sel && sel.hp > 0 && view.lowArt) { const x = sel.x | 0, y = sel.y | 0, b = (time * 3 | 0) & 1, w = hx('ffffff', 253); for (const [a, c] of [[-3, -7 - b], [-2, -7 - b], [4, -7 - b], [3, -7 - b], [-3, -6 - b], [4, -6 - b], [-3, 2], [-2, 2], [4, 2], [3, 2], [-3, 1], [4, 1]]) dp(x + a, y + c, w); }
  if (view.tilt <= .5) for (const p of G.parts) if (vis(p.x, p.y - p.z, 2)) { dp(p.x, p.y - p.z, p.kind === 1 ? (p.col & 0xffffff | 0x90000000) >>> 0 : p.kind === 2 || p.kind === 3 || p.kind === 4 ? (p.col & 0xffffff | 0xfd000000) >>> 0 : p.col); if (p.kind === 3) { dp(p.x + 1, p.y - p.z, GLOW); dp(p.x, p.y - p.z - 1, FIRE); } }
  for (const a of G.actors) if (view.tilt <= .5 || a.k === 'eden') drawActor(a, time);
}
function drawPerson(p, time) {
  const x = p.x | 0, y = p.y | 0, i = clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1), t = p.civ.t, C = rgb(...p.civ.col), T = Tc[gidx(clamp(x, 0, W - 1), clamp(y, 0, H - 1))], walk = p.st === 1 || p.st === 3, ph = ((p.walk || 0) * .8 | 0) & 1, child = !adult(p);
  const water = wat[i] > 1.2 && S2[i * 4 + 1] < 120, sk = p.sick ? hx('a8c070') : SKIN[p.skin], hair = age(p) > 48 ? hx('d8d8d8') : HAIR[p.hair];
  if (water) {
    if (t.sail) { const big = t.steam, hull = big ? hx('4d5a66') : hx('7a4b2b'); for (let a = -2 - (big ? 2 : 0); a <= 2 + (big ? 2 : 0); a++) { dp(x + a, y, hull); if (Math.abs(a) < 2 + (big ? 2 : 0)) dp(x + a, y + 1, mul(hull, .7)); } if (big) { dp(x, y - 1, SNOWC); dp(x + 1, y - 1, SNOWC); dp(x - 1, y - 1, C); dp(x, y - 2, DK); } else { for (let k = 1; k < 5; k++) dp(x, y - k, k < 5 ? hx('efe6d0') : WOODD); dp(x + p.f, y - 2, C); dp(x + p.f, y - 3, C); dp(x + p.f * 2, y - 2, C); } }
    else { dp(x, y, sk); dp(x, y - 1, hair); } return;
  }
  const fur = T < 4 && t.furs, robe = T > 27, top = fur ? mul(hx('8a6a4c'), 1) : C;
  // dark rim and foot shadow lift them off the ground
  const rim = (a, b, c2 = 0xa0201418) => { const q = (y + b) * W + x + a; if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H && !dyn[q] && !stat[q]) dp(x + a, y + b, c2, y); }; const top0 = child ? -3 : -5, rw = child ? 1 : 2;
  for (let b = top0 + 1; b <= 0; b++) { rim(-1, b); rim(rw, b); } for (let a = 0; a < rw; a++) rim(a, top0); for (let a = 0; a < rw + 2; a++) rim(a, 1, 0x60000000);
  if (child) { dp(x, y - 2, hair, y); dp(x, y - 1, sk, y); dp(x, y, top, y); return; }
  dp(x, y - 4, robe && t.shade ? hx('f2ead6') : hair, y); dp(x + 1, y - 4, robe && t.shade ? hx('f2ead6') : hair, y); dp(x, y - 3, sk, y); dp(x + 1, y - 3, sk, y); if (fur) { dp(x, y - 4, hx('d9cbb4'), y); dp(x + 1, y - 4, hx('d9cbb4'), y); }
  dp(x, y - 2, top, y); dp(x + 1, y - 2, mul(top, .82), y); dp(x, y - 1, fur ? C : p.sex ? mul(top, .8) : top, y); dp(x + 1, y - 1, mul(top, .66), y);
  const lc = hx('3a3038'); if (walk && ph) { dp(x - 1, y, lc, y); dp(x + 2, y, lc, y); } else { dp(x, y, lc, y); dp(x + 1, y, lc, y); }
  if (p.hero) { const u = (time * 2 + p.id) & 1; dp(x, y - 7 - u, GLOW); dp(x + 1, y - 7 - u, GLOW); dp(x - 1, y - 6 - u, GLOW); dp(x + 2, y - 6 - u, GLOW); }
  const s = p.f > 0 ? 2 : -1;
  if (p.car) dp(x + s, y - 2, { food: hx('e8b83a'), wood: hx('8a5a34'), stone: hx('b9b9c0'), ore: hx('5fd0c8') }[p.car], y), dp(x + s, y - 1, { food: hx('c4502f'), wood: hx('6b4427'), stone: hx('8b8b93'), ore: hx('3f9f98') }[p.car], y);
  else if (p.job === 'fight') { dp(x + s, y - 2, METAL, y); dp(x + s, y - 3, METAL, y); if (p.civ.era < 4) dp(x + s, y - 4, METAL, y); dp(x, y - 4, p.civ.era > 1 ? METAL : hair, y); dp(x + 1, y - 4, p.civ.era > 1 ? mul(METAL, .8) : hair, y); }
  else if (p.st === 2 && p.job2 !== 'walk') { const u = (time * 5 + p.id) & 1; dp(x + s, y - 2 - u, sk, y); dp(x + s + (s > 0 ? 1 : -1), y - 3 - u + (u ? 0 : 2), p.job === 'study' ? hx('f4ecd8') : STONED, y); }
  if (p.fgt > 8) dp(x, y - 2, hx('ff4040', 253), y);
}
function drawActor(a, time) {
  const x = a.x | 0, y = a.y | 0; if (BEAST[a.k]) { if (!view.far) drawBeast(a, time); return; }
  if (a.k === 'meteor') { const dx = a.z * .55, X = x + dx, Y = y - a.z, r = Math.max(2, a.r * .3); for (let k = 0; k < 46; k++) { const t = k / 46, w = r * (1 - t) * 1.1; for (let j = -w; j <= w; j++) if (rnd() < .8 - t * .6) dp(X + k * .9 + j * .8, Y - k * 1.6 + j * .5, t < .2 ? GLOW : t < .55 ? FIRE : hx('8a3a28', 180)); } for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r) dp(X + u, Y + v, u + v > r * .4 ? hx('fff0b0', 253) : hx('5a3a34')); const sr = Math.min(a.r, 3 + (260 - a.z) * a.r / 300); for (let k = 0; k < 40; k++) { const t = k / 40 * 6.283; dp(x + Math.cos(t) * sr, y + Math.sin(t) * sr * .7, (k + time * 8 | 0) & 1 ? hx('ff5030', 253) : 0x60000000); } }
  else if (a.k === 'tornado') { for (let h = 0; h < 52; h++) { const w = 1.5 + h * h * .0055 + h * .06, ox = Math.sin(time * 5 + h * .16) * (1 + h * .07), n = Math.ceil(w * 1.7); for (let j = 0; j < n; j++) { const t = time * 13 + h * .5 + j * 6.283 / n, q = Math.sin(t); dp(x + ox + Math.cos(t) * w, y - h + q * w * .25, q > 0 ? rgb(196, 190, 184, 225) : rgb(120, 116, 122, 190)); } } }
  else if (a.k === 'bolt') { let X = x, s = a.s; for (let h = 0; h < 130; h++) { s = Math.imul(s, 48271) & 0x7fffffff; if (s % 3 === 0) X += s % 5 < 2 ? 1 : -1; dp(X, y - h, hx('f4f8ff', 253)); if (a.t < 5) dp(X + 1, y - h, hx('9fc8ff', 253)); } }
  else if (a.k === 'locust') { for (let k = 0; k < 90; k++) { const t = k * 2.4 + time * (1 + k % 3), r = 3 + (k * 7 % 22); dp(x + Math.cos(t) * r, y - 5 + Math.sin(t * 1.3) * r * .6, (k & 1) ? hx('3a3a18') : hx('6a6a28')); } }
  else if (a.k === 'rocket') { const Y = y - a.z; for (let k = 0; k < 12; k++) { dp(x, Y - k, SNOWC); dp(x + 1, Y - k, hx('b8c4c8')); if (k < 9) dp(x - 1, Y - k, k < 2 ? hx('d04030') : SNOWC); if (k < 9) dp(x + 2, Y - k, k < 2 ? hx('d04030') : hx('a8b4b8')); } for (let k = 1; k < 9; k++) if (rnd() < 1 - k / 10) { dp(x, Y + k, GLOW); dp(x + 1, Y + k, FIRE); dp(x + (rnd() < .5 ? -1 : 2), Y + k, FIRE); } }
  else if (a.k === 'missile') { for (let k = 0; k < 4; k++) dp(x, y - a.z - k, k > 2 ? hx('ff5030') : SNOWC); dp(x, y - a.z + 1, GLOW); }
}
