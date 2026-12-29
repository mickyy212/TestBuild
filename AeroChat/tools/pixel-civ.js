// Pixel art for Star Colonies, the pet habitats and the pet galaxy (pixel stage 3).
// Every sprite is drawn from code with the helpers in pixel-art.js: no outside images are copied.
// Run: node tools/pixel-civ.js   -> writes public/art/px-*.png and tools/civ-sheet.png (contact sheet, not served)
'use strict';
const fs = require('fs'), path = require('path');
const { C, M, shade, png, hex, bay, gradient, cloud, bubble, outline, PAL, NAVY, rnd, setSeed } = require('./pixel-art.js');

// ---------- colour + shape helpers ----------
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
const dark = (c, t) => mix(c, '#0a1430', t), light = (c, t) => mix(c, '#ffffff', t);
const pal = c => ({ o: dark(c, .6), b: c, hi: light(c, .55), sh: dark(c, .22) });
const GLASS = { o: '#17708a', b: '#9fe6f5', hi: '#ffffff', sh: '#5ad6e8' };
const h2 = (x, y, s) => { let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, y, f, s) { x /= f; y /= f; const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi), a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; }
const fbm = (x, y, f, s) => vnoise(x, y, f, s) * .6 + vnoise(x, y, f / 2, s + 1) * .3 + vnoise(x, y, f / 4, s + 2) * .1;
function poly(m, P) { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y + .5) !== (yj > y + .5) && x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi) c = !c; } if (c) m.put(x, y); } return m; }
// shade with a palette that can change per pixel (rainbow paint)
function shadeF(cv, mk, Pf, ox = 0, oy = 0) {
  for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
    if (!mk.on(x, y)) continue; const P = Pf(x, y);
    const edge = !mk.on(x - 1, y) || !mk.on(x + 1, y) || !mk.on(x, y - 1) || !mk.on(x, y + 1);
    cv.set(ox + x, oy + y, edge ? P.o : (!mk.on(x - 1, y - 1) || !mk.on(x, y - 2)) ? P.hi : (!mk.on(x + 1, y + 1) || !mk.on(x, y + 2)) ? P.sh : P.b);
  }
}
const mask = (w, h, fn) => { const m = new M(w, h); fn(m); return m; };
const paste = (dst, src, ox, oy) => { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = (y * src.w + x) * 4; if (src.d[i + 3] > 0) dst.set(ox + x, oy + y, toHex([src.d[i], src.d[i + 1], src.d[i + 2]]), src.d[i + 3]); } };
const SHEET = [];
const save = (cv, name) => { cv.save(name); SHEET.push([name, cv]); };
const shadow = (cv, cx, cy, rx) => { for (let x = -rx; x <= rx; x++) { const hgt = Math.round(1.6 * Math.sqrt(1 - (x / rx) ** 2)); for (let y = -hgt; y <= hgt; y++) cv.set(cx + x, cy + y, '#0a2a44', 70); } };

// ================= planets (48x48): surface pattern, lit from the top-left, dithered terminator =================
const SURF = {
  lush: (x, y) => { const n = fbm(x, y, 10, 3); return n > .66 ? '#2f8f2f' : n > .54 ? '#4cbf3c' : n > .5 ? '#f3e3a0' : '#2f8fd6'; },
  ocean: (x, y) => { const n = fbm(x, y, 9, 8); return n > .7 ? '#55c24a' : n > .64 ? '#f7dd9d' : (fbm(x, y * 3, 6, 9) > .62 ? '#4fb2f2' : '#1f8fe0'); },
  crystal: (x, y) => { const f = ((Math.floor((x + y) / 5) + Math.floor((x - y + 99) / 7)) % 3 + 3) % 3; return h2(x, y, 4) > .97 ? '#ffffff' : ['#b38cf4', '#d2b6ff', '#9064e0'][f]; },
  desert: (x, y) => ['#f5b94e', '#e8a03c', '#ffd27a', '#d4882a'][Math.floor((y + fbm(x, y, 8, 5) * 10) / 4) % 4],
  frozen: (x, y, nx, ny) => Math.abs(ny) > .68 ? '#ffffff' : (n => n > .6 ? '#ffffff' : n < .38 ? '#9fd4f0' : '#cfefff')(fbm(x, y, 8, 6)),
  volcanic: (x, y) => { const n = fbm(x, y, 9, 11), k = Math.abs(fbm(x, y, 7, 12) - .5); return k < .03 ? '#ffd34d' : k < .06 ? '#ff6a2a' : n > .55 ? '#7a3a2c' : '#55261f'; },
  mystery: (x, y, nx, ny) => { const a = Math.atan2(ny, nx) + Math.hypot(nx, ny) * 5; const v = Math.sin(a * 3); return v > .45 ? '#7ef0c8' : v < -.45 ? '#ff8fd8' : '#9b6bff'; },
  unknown: (x, y) => fbm(x, y, 7, 2) > .52 ? '#7d899b' : '#626d80',
  // pet-galaxy shop planets
  candy: (x, y) => ((x + y) % 10 < 3 ? '#ffe0f0' : '#ff79b5'),
  ice: (x, y) => (fbm(x, y, 7, 14) > .58 ? '#ffffff' : '#bfeaff'),
  ringed: (x, y) => ['#c3a6ff', '#a986f2', '#d7c4ff'][Math.floor((y + fbm(x, y, 9, 15) * 6) / 5) % 3],
};
function planet(type) {
  const cv = new C(48, 48), r = 21.5, cx = 23.5, cy = 23.5, f = SURF[type];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const nx = (x - cx) / r, ny = (y - cy) / r, d2 = nx * nx + ny * ny; if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2), L = -.5 * nx - .55 * ny + .67 * nz, v = L + (bay(x, y) - .5) * .22;
    const c = f(x, y, nx, ny);
    cv.set(x, y, Math.sqrt(d2) > 1 - 1.3 / r ? dark(c, .62) : v < .05 ? dark(c, .5) : v < .3 ? dark(c, .25) : v > .9 ? light(c, .4) : c);
  }
  cv.rect(13, 12, 3, 2, '#ffffff', 200); cv.set(12, 14, '#ffffff', 160); cv.set(17, 11, '#ffffff', 130);
  save(cv, 'px-pl-' + type);
}

// ================= ships (32x22, facing right), one file per class and paint =================
const PAINTS = { aqua: '#4fc3f7', mint: '#5fe0a8', pink: '#ff8fc8', sunny: '#ffd34d', lilac: '#b39bff', coral: '#ff8a65', snow: '#eef6ff', rainbow: '#ff7eb6', gold: '#ffc83d', galaxy: '#6a4cff' };
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd34d', '#5fe0a8', '#4fc3f7', '#b39bff'];
function paintPal(paint) {
  if (paint === 'rainbow') return x => pal(RAINBOW[Math.floor(x / 3) % 6]);
  if (paint === 'gold') return () => PAL.gold;
  if (paint === 'galaxy') return () => ({ o: '#1d0f5a', b: '#5a3ce0', hi: '#ff9ed2', sh: '#38209a' });
  if (paint === 'snow') return () => PAL.white;
  const P = pal(PAINTS[paint]); return () => P;
}
function ship(cls, paint) {
  const cv = new C(32, 22), Pf = paintPal(paint), fin = x => { const p = Pf(x); return { o: p.o, b: p.sh, hi: p.b, sh: dark(p.b, .4) }; };
  // engine flame
  cv.rect(2, 9, 3, 4, '#ffcf3f'); cv.rect(0, 10, 2, 2, '#ff8a2a'); cv.rect(4, 10, 2, 2, '#fff3b0');
  if (cls === 'interceptor') shadeF(cv, mask(32, 22, m => { poly(m, [[17, 10], [5, 1], [10, 1], [21, 10]]); poly(m, [[17, 12], [5, 21], [10, 21], [21, 12]]); }), () => PAL.orange);
  else shadeF(cv, mask(32, 22, m => { poly(m, [[9, 8], [5, 2], [10, 2], [16, 8]]); poly(m, [[9, 14], [5, 20], [10, 20], [16, 14]]); }), fin);
  const big = cls === 'cruiser', rx = big ? 13 : cls === 'interceptor' ? 11.5 : 11, ry = big ? 5.6 : cls === 'interceptor' ? 3.6 : 4.6, hx = big ? 17.5 : 17;
  const hull = mask(32, 22, m => { for (let y = 0; y < 22; y++) for (let x = 0; x < 32; x++) if (((x - hx) / rx) ** 2 + ((y - 11) / ry) ** 2 <= 1) m.put(x, y); });
  if (cls === 'miner') poly(hull, [[26, 8], [31, 11], [26, 14]]);
  shadeF(cv, hull, Pf);
  if (paint === 'galaxy') for (const [x, y] of [[10, 10], [14, 13], [19, 9], [22, 12], [13, 8]]) cv.set(x, y, '#ffffff');
  if (cls === 'miner') { const d = mask(32, 22, m => poly(m, [[26, 8], [31, 11], [26, 14]])); shade(cv, d, PAL.grey); cv.set(28, 10, '#ffffff'); }
  // cockpit
  shade(cv, mask(32, 22, m => m.disc(big ? 24 : 22, 9.5, 2.6)), GLASS);
  if (big) { shade(cv, mask(32, 22, m => m.disc(28.5, 11, 1.4)), GLASS); for (const [x, y] of [[11, 10], [10, 11], [11, 11], [12, 11], [11, 12]]) cv.set(x, y, '#fff3b0'); }
  if (cls === 'explorer') { cv.line(15, 6, 15, 2, '#ffffff'); cv.line(12, 2, 18, 2, '#c6d8ec'); cv.set(12, 1, '#c6d8ec'); cv.set(18, 1, '#c6d8ec'); cv.set(15, 1, '#ffd34d'); }
  if (cls === 'colony') { cv.line(13, 6, 13, 0, '#ffffff'); cv.rect(14, 0, 4, 3, '#55c24a'); cv.rect(14, 0, 4, 1, '#8fe36a'); }
  if (cls === 'tourist') { for (let x = 10; x <= 20; x += 2) { cv.set(x, 12, '#ffffff'); cv.set(x, 13, '#9fdcff'); } cv.line(12, 6, 12, 1, '#ffffff'); cv.rect(13, 1, 4, 2, '#ff8fc8'); cv.set(16, 3, '#ffd34d'); }
  if (cls === 'cargo') shade(cv, mask(32, 22, m => m.rect(9, 3, 8, 4)), { o: '#6e3c18', b: '#d9a066', hi: '#ffe0b0', sh: '#b07a40' });
  if (cls === 'defender') for (let a = 0; a < 6.28; a += .2) { const x = Math.round(16 + Math.cos(a) * 15), y = Math.round(11 + Math.sin(a) * 10); if (!cv.alpha(x, y) && Math.round(a * 5) % 2) cv.set(x, y, '#a8ecff', 220); }
  save(cv, `px-sh-${cls}-${paint}`);
}

// ================= aliens (24x24): stern faces, darker look for raids =================
const EYES = (cv, y, l = 8, r = 15, c = '#1b0f2a') => { cv.rect(l, y, 2, 2, c); cv.rect(r, y, 2, 2, c); cv.set(l, y, '#ff4d4d'); cv.set(r + 1, y, '#ff4d4d'); cv.line(l - 1, y - 2, l + 2, y - 1, c); cv.line(r + 2, y - 2, r - 1, y - 1, c); };
const ALIEN = {
  blob(cv) { shade(cv, mask(24, 24, m => { m.disc(12, 12, 8.5); m.rect(3, 12, 18, 7); for (const x of [4, 9, 14, 19]) m.rect(x, 19, 2, 2 + (x % 3)); }), { o: '#1f5e16', b: '#74d65c', hi: '#d8ffc8', sh: '#3f9f2e' }); EYES(cv, 11); cv.line(9, 16, 15, 16, '#1b0f2a'); for (const x of [10, 12, 14]) cv.set(x, 17, '#ffffff'); },
  gremlin(cv) { const m = mask(24, 24, m => { m.disc(12, 13, 7.5); poly(m, [[5, 11], [0, 3], [8, 8]]); poly(m, [[19, 11], [24, 3], [16, 8]]); }); shade(cv, m, { o: '#155a2a', b: '#4fcf6b', hi: '#c8ffd6', sh: '#2f9f4a' }); cv.rect(7, 11, 4, 3, '#fff6a8'); cv.rect(14, 11, 4, 3, '#fff6a8'); cv.rect(9, 12, 2, 2, '#1b0f2a'); cv.rect(14, 12, 2, 2, '#1b0f2a'); cv.line(6, 9, 10, 10, '#155a2a'); cv.line(18, 9, 14, 10, '#155a2a'); cv.rect(8, 16, 9, 3, '#3a0f1a'); for (const x of [8, 10, 12, 14, 16]) cv.set(x, 16, '#ffffff'); },
  mushroom(cv) { shade(cv, mask(24, 24, m => m.rect(6, 10, 12, 12)), { o: '#7a5a2a', b: '#f3e2c0', hi: '#ffffff', sh: '#d8bf94' }); shade(cv, mask(24, 24, m => { for (let y = 0; y < 12; y++) for (let x = 0; x < 24; x++) if (((x - 11.5) / 11.5) ** 2 + ((y - 11) / 10) ** 2 <= 1) m.put(x, y); }), { o: '#6a1010', b: '#d83a3a', hi: '#ff9a8a', sh: '#a82222' }); for (const [x, y, r] of [[6, 6, 1.6], [12, 3, 1.3], [17, 7, 1.6]]) cv.disc(x, y, r, '#fff1e0'); EYES(cv, 14, 8, 14); cv.line(10, 19, 13, 19, '#3a2410'); },
  crystal(cv) { const m = mask(24, 24, m => poly(m, [[12, 0], [22, 8], [17, 23], [7, 23], [2, 8]])); shade(cv, m, { o: '#3a1a80', b: '#a07ef0', hi: '#e8dcff', sh: '#7050c8' }); cv.line(12, 1, 12, 7, '#e8dcff'); cv.line(4, 8, 20, 8, '#c8b4ff'); cv.line(12, 7, 7, 22, '#8a68dc'); EYES(cv, 12, 8, 14, '#140a30'); cv.line(10, 17, 14, 17, '#140a30'); },
  robot(cv) { cv.line(12, 0, 12, 4, '#7f96b4'); cv.rect(11, 0, 2, 2, '#ff4d4d'); shade(cv, mask(24, 24, m => { m.rect(3, 5, 18, 15); m.rect(4, 4, 16, 17); }), PAL.grey); cv.rect(5, 9, 14, 4, '#1b2a44'); for (let x = 6; x < 18; x++) if (x < 9 || x > 14) cv.set(x, 10, '#ff4d4d'); cv.rect(6, 11, 3, 1, '#ff9a8a'); cv.rect(15, 11, 3, 1, '#ff9a8a'); for (let x = 7; x < 17; x += 2) cv.rect(x, 15, 1, 3, '#3f5470'); cv.rect(1, 10, 2, 5, '#7f96b4'); cv.rect(21, 10, 2, 5, '#7f96b4'); },
};
const alienCv = f => { const cv = new C(24, 24); ALIEN[f](cv); return cv; };
// mothership with its pilot in the dome (64x40)
function mothership(f) {
  const cv = new C(64, 40);
  paste(cv, alienCv(f), 20, 5);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 32, y - 20); if (y <= 22 && d <= 13) cv.set(x, y, d > 12 ? '#3a8aa8' : '#bff3ff', d > 12 ? 255 : 70); }
  cv.rect(25, 9, 3, 2, '#ffffff', 220);
  shade(cv, mask(64, 40, m => { for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) if (((x - 32) / 31.5) ** 2 + ((y - 26) / 7.5) ** 2 <= 1) m.put(x, y); }), { o: '#24104f', b: '#6a3ac8', hi: '#c8b0ff', sh: '#4a2496' });
  for (let x = 7; x < 58; x += 8) { const c = ['#ff4d4d', '#ffd34d', '#7fe0ff'][(x >> 3) % 3]; cv.rect(x, 28, 3, 2, c); cv.set(x + 1, 27, light(c, .6)); }
  cv.rect(26, 33, 12, 2, '#3a1a80');
  save(cv, 'px-ms-' + f);
}

// ================= colonists (12x16): astronauts in coloured suits =================
const SUITS = ['#4fc3f7', '#ff8fc8', '#ffd34d', '#6fd24a', '#b39bff', '#ff9a3c'];
function colonist(i) {
  const cv = new C(12, 16), P = pal(SUITS[i]);
  shade(cv, mask(12, 16, m => { m.rect(2, 8, 8, 6); m.rect(3, 14, 2, 2); m.rect(7, 14, 2, 2); m.rect(1, 9, 1, 3); m.rect(10, 9, 1, 3); }), P);
  cv.rect(5, 10, 2, 2, '#ffffff');
  shade(cv, mask(12, 16, m => m.disc(5.5, 4.5, 4.3)), PAL.white);
  cv.rect(3, 3, 6, 4, '#2a4a8a'); cv.rect(4, 4, 4, 2, '#f2c9a0'); cv.set(4, 4, NAVY); cv.set(7, 4, NAVY); cv.set(3, 3, '#8fd6ff');
  save(cv, 'px-cn-' + i);
}
const HATS = {
  party(cv) { for (let y = 0; y < 8; y++) cv.rect(6 - (y >> 1), y, 1 + (y >> 1) * 2, 1, y % 3 === 1 ? '#ffd34d' : '#ff8fc8'); cv.set(6, 0, '#ffffff'); outline(cv, '#9c2c63'); },
  flower(cv) { for (const [x, c] of [[1, '#ffffff'], [4, '#ffd34d'], [7, '#ff8fc8'], [10, '#ffffff']]) { cv.rect(x, 4, 2, 2, c); cv.set(x, 6, '#4cbf3c'); } cv.rect(1, 6, 11, 1, '#4cbf3c'); },
  cowboy(cv) { cv.rect(0, 5, 13, 2, '#b07a40'); cv.rect(3, 1, 7, 5, '#d9a066'); cv.rect(3, 4, 7, 1, '#6e3c18'); outline(cv, '#6e3c18'); },
  crown(cv) { cv.rect(2, 3, 9, 4, '#ffcf3f'); for (const x of [2, 6, 10]) cv.rect(x, 1, 1, 2, '#ffcf3f'); cv.set(6, 4, '#ff4d6a'); cv.set(3, 5, '#5fb0f0'); cv.set(9, 5, '#5fb0f0'); outline(cv, '#8a5a10'); },
  helmet(cv) { shade(cv, mask(13, 8, m => { m.disc(6, 6, 5); for (let x = 0; x < 13; x++) m.put(x, 7, 0); }), PAL.red); cv.rect(5, 2, 3, 1, '#ffffff'); },
};
const FLAGS = {
  heart(cv, ox, oy) { cv.map(['.pp.pp', 'pppppp', '.pppp', '..pp'], { p: '#ff4d8a' }, ox, oy); },
  star(cv, ox, oy) { cv.map(['..y', '.yyy', 'yyyyy', '.y.y'], { y: '#ffcf3f' }, ox, oy); },
  moon(cv, ox, oy) { cv.map(['.yy', 'yy', 'yy', '.yy'], { y: '#fff3b0' }, ox + 1, oy); },
  paw(cv, ox, oy) { cv.map(['k.k', '', '.kk', 'kkkk'], { k: '#6e3c18' }, ox, oy); },
  lantern(cv, ox, oy) { cv.map(['.oo', 'oyyo', 'oyyo', '.oo'], { o: '#d84a1c', y: '#ffd34d' }, ox, oy); },
};
function flag(k) { const cv = new C(16, 16); cv.rect(1, 1, 1, 15, '#c6d8ec'); cv.set(1, 0, '#ffd34d'); shade(cv, mask(16, 16, m => m.rect(2, 1, 12, 9)), PAL.white); FLAGS[k](cv, 5, 3); save(cv, 'px-fl-' + k); }

// ================= buildings (28x28) =================
const BRN = { o: '#5a3010', b: '#c4813f', hi: '#e8b27a', sh: '#9a5a28' }, STONE = { o: '#4a5568', b: '#b8c4d4', hi: '#eef3f9', sh: '#8a98ac' }, RED = PAL.red, GRN = PAL.green;
const win = (cv, x, y, w = 2, h = 2) => { cv.rect(x, y, w, h, '#5fb0f0'); cv.set(x, y, '#c9ecff'); };
const BLD = {
  dome(cv) { shade(cv, mask(28, 28, m => m.rect(3, 19, 22, 6)), PAL.white); shade(cv, mask(28, 28, m => { for (let y = 0; y < 20; y++) for (let x = 0; x < 28; x++) if (Math.hypot(x - 13.5, y - 19.5) <= 10.5) m.put(x, y); }), GLASS); for (let a = 3.6; a < 4.5; a += .12) cv.set(13.5 + Math.cos(a) * 7.5, 19.5 + Math.sin(a) * 7.5, '#ffffff'); cv.rect(12, 20, 4, 5, '#1b4f99'); cv.set(15, 22, '#ffd34d'); win(cv, 6, 21); win(cv, 20, 21); },
  farm(cv) { shade(cv, mask(28, 28, m => { m.rect(3, 14, 22, 11); poly(m, [[2, 15], [14, 5], [26, 15]]); }), GLASS); for (let x = 5; x < 24; x += 4) cv.line(x, 15, x, 24, '#ffffff'); for (const x of [5, 9, 13, 17, 21]) { cv.rect(x, 20, 2, 2, '#3fa82a'); cv.set(x, 19, '#8fe36a'); cv.set(x + 1, 18, '#6fd24a'); } cv.rect(3, 24, 22, 1, '#6e3c18'); },
  mine(cv) { cv.line(7, 25, 13, 4, '#6e3c18', 2); cv.line(20, 25, 14, 4, '#6e3c18', 2); cv.line(9, 16, 18, 16, '#9a5a28'); shade(cv, mask(28, 28, m => m.disc(13.5, 5, 3)), PAL.grey); cv.set(13, 5, NAVY); cv.line(13, 7, 13, 18, '#3f5470'); shade(cv, mask(28, 28, m => m.rect(15, 19, 11, 6)), BRN); for (const [x, c] of [[17, '#a9bdd6'], [20, '#ffcf3f'], [23, '#a9bdd6']]) cv.rect(x, 18, 2, 2, c); cv.rect(16, 25, 2, 2, NAVY); cv.rect(23, 25, 2, 2, NAVY); },
  solar(cv) { cv.disc(22, 5, 3.5, '#ffd34d'); cv.disc(22, 5, 2, '#fff3b0'); for (const ox of [2, 14]) { shade(cv, mask(28, 28, m => poly(m, [[ox, 20], [ox + 4, 11], [ox + 13, 11], [ox + 9, 20]])), PAL.blue); for (let k = 1; k < 3; k++) cv.line(ox + 1 + k * 3, 20, ox + 4 + k * 3, 11, '#c9ecff'); cv.line(ox + 2, 16, ox + 11, 16, '#c9ecff'); cv.rect(ox + 5, 20, 2, 5, '#7f96b4'); } },
  storage(cv) { shade(cv, mask(28, 28, m => { m.rect(3, 9, 10, 16); m.disc(8, 9, 5); }), PAL.white); for (const y of [13, 17, 21]) cv.line(4, y, 12, y, '#c6d8ec'); cv.rect(7, 5, 2, 1, '#ffffff'); for (const [x, y] of [[14, 17], [20, 17], [17, 10]]) { shade(cv, mask(28, 28, m => m.rect(x, y, 7, 7)), BRN); cv.line(x + 1, y + 1, x + 5, y + 5, '#9a5a28'); } },
  spaceport(cv) { shade(cv, mask(28, 28, m => { for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) if (((x - 12) / 11.5) ** 2 + ((y - 22) / 3.5) ** 2 <= 1) m.put(x, y); }), STONE); cv.line(6, 22, 18, 22, '#ffcf3f'); cv.line(12, 20, 12, 24, '#ffcf3f'); shade(cv, mask(28, 28, m => m.rect(21, 6, 5, 18)), PAL.white); cv.rect(22, 8, 3, 2, '#5fb0f0'); cv.rect(22, 3, 3, 3, '#ff4d4d'); cv.line(23, 1, 23, 3, '#7f96b4'); shade(cv, mask(28, 28, m => { m.rect(10, 9, 5, 10); poly(m, [[10, 9], [12.5, 3], [15, 9]]); }), PAL.white); cv.rect(8, 15, 2, 4, '#f0604a'); cv.rect(15, 15, 2, 4, '#f0604a'); cv.set(12, 11, '#5fb0f0'); },
  oxygen(cv) { cv.rect(12, 15, 4, 10, '#9a5a28'); cv.rect(12, 15, 1, 10, '#c4813f'); shade(cv, mask(28, 28, m => { m.disc(14, 10, 7); m.disc(8, 13, 4.5); m.disc(20, 13, 4.5); }), GRN); for (const [x, y, r] of [[4, 6, 2.5], [23, 4, 3], [21, 20, 2], [5, 19, 2]]) bubble(cv, x, y, r); },
  water(cv) { shade(cv, mask(28, 28, m => { m.rect(5, 7, 18, 17); for (let x = 5; x < 23; x++) m.put(x, 6, x > 6 && x < 21 ? 1 : 0); }), PAL.blue); for (const y of [11, 18]) cv.line(6, y, 21, y, '#1b4f99'); const d = mask(28, 28, m => { m.disc(14, 15.5, 3); poly(m, [[11.5, 14], [14, 9], [16.5, 14]]); }); shade(cv, d, PAL.white); cv.rect(23, 18, 4, 2, '#7f96b4'); cv.rect(1, 12, 4, 2, '#7f96b4'); },
  market(cv) { cv.rect(5, 11, 2, 12, '#7f96b4'); cv.rect(21, 11, 2, 12, '#7f96b4'); shade(cv, mask(28, 28, m => m.rect(3, 17, 22, 8)), PAL.white); cv.rect(4, 20, 20, 1, '#c6d8ec');
    for (let x = 2; x < 26; x++) { const c = Math.floor((x - 2) / 3) % 2 ? '#ffffff' : '#f0604a'; for (let y = 7; y < 12; y++) cv.set(x, y, c); if ((x - 2) % 3 !== 1) cv.set(x, 12, c); } cv.line(2, 6, 25, 6, '#8a1c12'); cv.line(2, 6, 2, 12, '#8a1c12'); cv.line(25, 6, 25, 12, '#8a1c12');
    shade(cv, mask(28, 28, m => m.rect(6, 14, 4, 3)), PAL.orange); shade(cv, mask(28, 28, m => m.rect(12, 14, 4, 3)), PAL.green); shade(cv, mask(28, 28, m => m.rect(18, 14, 4, 3)), PAL.blue);
    shade(cv, mask(28, 28, m => m.disc(14, 3, 2.6)), PAL.gold); cv.set(14, 2, '#8a5a10'); cv.set(14, 3, '#8a5a10'); cv.set(14, 4, '#8a5a10'); cv.set(13, 2, '#ffffff'); },
  lab(cv) { shade(cv, mask(28, 28, m => m.rect(3, 11, 22, 14)), PAL.white); win(cv, 6, 14, 3, 3); win(cv, 19, 14, 3, 3); cv.rect(12, 18, 4, 7, '#1b4f99'); shade(cv, mask(28, 28, m => { m.rect(12, 2, 4, 4); m.disc(14, 8, 4.4); }), GLASS); cv.rect(11, 8, 7, 3, '#6fd24a'); cv.set(13, 7, '#d6ffb8'); bubble(cv, 19, 3, 1.5); },
  turret(cv) { shade(cv, mask(28, 28, m => poly(m, [[4, 25], [8, 17], [20, 17], [24, 25]])), PAL.grey); shade(cv, mask(28, 28, m => m.disc(14, 15, 5.5)), PAL.grey); cv.line(16, 13, 25, 5, '#2a3a52', 3); cv.rect(24, 3, 3, 3, '#3f5470'); cv.rect(12, 12, 3, 2, '#ff4d4d'); cv.rect(7, 21, 14, 1, '#ffcf3f'); },
  park(cv) { cv.line(8, 26, 14, 13, '#7f96b4', 2); cv.line(20, 26, 14, 13, '#7f96b4', 2); for (let a = 0; a < 6.28; a += .1) cv.set(14 + Math.cos(a) * 10, 12 + Math.sin(a) * 10, '#5fb0f0'); for (let a = 0; a < 6.28; a += .785) { cv.line(14, 12, Math.round(14 + Math.cos(a) * 10), Math.round(12 + Math.sin(a) * 10), '#c9ecff'); } ['#ff8fc8', '#ffd34d', '#6fd24a', '#ff9a3c', '#b39bff', '#4fc3f7', '#ff6b6b', '#5fe0a8'].forEach((c, i) => { const a = i * .785; cv.rect(Math.round(13 + Math.cos(a) * 10), Math.round(12 + Math.sin(a) * 10), 3, 3, c); }); shade(cv, mask(28, 28, m => m.disc(14, 12, 2)), PAL.gold); },
  climate(cv) { shade(cv, mask(28, 28, m => { m.rect(10, 6, 8, 19); m.disc(14, 6, 4); }), PAL.white); cv.rect(13, 8, 2, 12, '#ffffff'); cv.rect(13, 13, 2, 8, '#f0604a'); cv.disc(14, 21, 1.8, '#f0604a'); for (const [x, y] of [[4, 9], [23, 9]]) { cv.line(x - 2, y - 2, x + 2, y + 2, '#5fb0f0', 2); cv.line(x + 2, y - 2, x - 2, y + 2, '#5fb0f0', 2); cv.set(x, y, '#ffffff'); } },
  shield(cv) { for (let y = 0; y < 26; y++) for (let x = 0; x < 28; x++) { const d = Math.hypot(x - 13.5, y - 24); if (y < 25 && d <= 13) cv.set(x, y, d > 12 ? '#4fe0ff' : '#bff3ff', d > 12 ? 255 : 80); } shade(cv, mask(28, 28, m => { m.rect(9, 19, 10, 6); m.disc(14, 18, 3); }), PAL.grey); cv.rect(13, 16, 2, 2, '#4fe0ff'); for (let a = 3.5; a < 4.4; a += .12) cv.set(13.5 + Math.cos(a) * 10, 24 + Math.sin(a) * 10, '#ffffff'); },
  flowers(cv) { shade(cv, mask(28, 28, m => m.rect(3, 19, 22, 6)), BRN); [[6, '#ff8fc8'], [10, '#ffd34d'], [14, '#ffffff'], [18, '#ff6b6b'], [22, '#b39bff'], [8, '#ffd34d'], [20, '#ff8fc8']].forEach(([x, c], i) => { const y = i > 4 ? 12 : 15; cv.line(x, y + 1, x, 19, '#3fa82a'); cv.rect(x - 1, y - 1, 3, 3, c); cv.set(x, y, '#ffcf3f'); }); },
  fountain(cv) { shade(cv, mask(28, 28, m => { for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) if (((x - 13.5) / 12) ** 2 + ((y - 21) / 4.5) ** 2 <= 1) m.put(x, y); }), STONE); for (let x = 4; x < 24; x++) cv.set(x, 20, '#5ad6e8'); for (let x = 6; x < 22; x++) cv.set(x, 19, '#9fe6f5'); shade(cv, mask(28, 28, m => m.rect(12, 11, 4, 8)), STONE); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) cv.set(14 + s * k, 10 - Math.round(3 * Math.sin(k / 2.2)) + (k > 4 ? k - 4 : 0), '#9fe6f5'); cv.rect(13, 5, 2, 5, '#c9f3ff'); bubble(cv, 5, 9, 2); bubble(cv, 22, 6, 2.5); },
  statue(cv) { shade(cv, mask(28, 28, m => { m.rect(7, 18, 14, 7); m.rect(5, 23, 18, 2); }), STONE); shade(cv, mask(28, 28, m => { m.disc(14, 11, 6.5); for (let x = 0; x < 28; x++) m.put(x, 18, 0); }), STONE); cv.set(12, 10, '#4a5568'); cv.set(16, 10, '#4a5568'); cv.rect(10, 21, 8, 1, '#ffcf3f'); },
  lanterns(cv) { for (const x of [6, 20]) { cv.line(x, 10, x, 25, '#3f5470', 2); cv.line(x, 9, x + 3, 9, '#3f5470'); for (let y = 0; y < 14; y++) for (let k = -5; k <= 5; k++) if (Math.hypot(k, y - 13) < 6) cv.set(x + 3 + k, y, '#ffd34d', 40); shade(cv, mask(28, 28, m => { m.rect(x + 1, 10, 5, 6); }), { o: '#8a1c12', b: '#ff6a2a', hi: '#ffe27a', sh: '#d84a1c' }); cv.rect(x + 2, 12, 3, 2, '#fff3b0'); } },
  jellylamp(cv) { for (let y = 0; y < 20; y++) for (let x = 0; x < 28; x++) if (Math.hypot(x - 14, y - 9) < 11) cv.set(x, y, '#d6a8ff', 45); shade(cv, mask(28, 28, m => { for (let y = 0; y < 12; y++) for (let x = 0; x < 28; x++) if (((x - 14) / 7) ** 2 + ((y - 10) / 6.5) ** 2 <= 1) m.put(x, y); }), { o: '#5a2aa0', b: '#c08cff', hi: '#f4e4ff', sh: '#9060e0' }); for (const x of [9, 12, 15, 18]) for (let k = 0; k < 8; k++) cv.set(x + ((k >> 1) % 2), 11 + k, '#d6a8ff'); cv.rect(13, 19, 2, 6, '#7f96b4'); cv.rect(10, 24, 8, 2, '#4a5568'); },
  chime(cv) { cv.line(5, 3, 22, 3, '#6e3c18', 2); cv.line(13, 0, 13, 3, '#6e3c18'); [[7, 10], [11, 13], [15, 11], [19, 14]].forEach(([x, h]) => { cv.line(x, 4, x, 6, '#c6d8ec'); shade(cv, mask(28, 28, m => m.rect(x - 1, 6, 3, h)), PAL.aqua); }); cv.rect(12, 19, 3, 4, '#ffd34d'); cv.line(13, 23, 13, 25, '#c6d8ec'); },
  sporelamp(cv) { for (let y = 0; y < 18; y++) for (let x = 0; x < 28; x++) if (Math.hypot(x - 14, y - 8) < 11) cv.set(x, y, '#7ff0e0', 40); shade(cv, mask(28, 28, m => m.rect(11, 12, 6, 13)), { o: '#5a6a7a', b: '#e8f4f0', hi: '#ffffff', sh: '#bcd0cc' }); shade(cv, mask(28, 28, m => { for (let y = 0; y < 14; y++) for (let x = 0; x < 28; x++) if (((x - 14) / 10) ** 2 + ((y - 13) / 9) ** 2 <= 1) m.put(x, y); }), { o: '#0e6a6a', b: '#3fd8c8', hi: '#c8fff6', sh: '#20a8a0' }); for (const [x, y] of [[8, 9], [14, 6], [19, 10], [3, 3], [24, 2], [21, 16]]) cv.set(x, y, '#fff6a8'); },
  geode(cv) { shade(cv, mask(28, 28, m => { m.disc(14, 19, 9); for (let x = 0; x < 28; x++) for (let y = 26; y < 28; y++) m.put(x, y, 0); }), STONE); [[9, 8, 3], [13, 4, 4], [17, 7, 3], [20, 11, 2]].forEach(([x, t, w]) => shade(cv, mask(28, 28, m => poly(m, [[x - w, 20], [x, t], [x + w, 20]])), { o: '#3a1a80', b: '#b38cf4', hi: '#f0e4ff', sh: '#8060d8' })); for (const [x, y] of [[4, 6], [24, 4], [26, 14]]) cv.set(x, y, '#ffffff'); },
  robobuddy(cv) { shade(cv, mask(28, 28, m => { m.rect(9, 13, 10, 9); m.rect(10, 22, 3, 3); m.rect(15, 22, 3, 3); }), PAL.grey); shade(cv, mask(28, 28, m => m.rect(8, 4, 12, 9)), PAL.grey); cv.rect(10, 7, 8, 3, '#1b2a44'); cv.rect(11, 8, 2, 1, '#5fe0ff'); cv.rect(15, 8, 2, 1, '#5fe0ff'); cv.line(14, 1, 14, 4, '#7f96b4'); cv.set(14, 0, '#6fd24a'); cv.line(19, 15, 24, 9, '#7f96b4', 2); cv.rect(23, 7, 3, 3, '#a9bdd6'); cv.line(8, 15, 5, 20, '#7f96b4', 2); cv.rect(12, 16, 4, 2, '#ffcf3f'); },
  build(cv) { for (const x of [5, 13, 21]) cv.line(x, 6, x, 25, '#ffcf3f', 2); for (const y of [8, 15, 22]) cv.line(4, y, 23, y, '#ffcf3f', 2); for (let x = 4; x < 24; x += 4) cv.rect(x, 22, 2, 2, '#2a2a2a'); cv.line(5, 22, 13, 15, '#e3a224'); cv.line(13, 15, 21, 8, '#e3a224'); cv.line(18, 2, 27, 2, '#f0604a', 2); cv.line(24, 2, 24, 8, '#7f96b4'); shade(cv, mask(28, 28, m => m.rect(22, 8, 5, 4)), BRN); },
};

// ================= crops (12x12) =================
const CROP = {
  carrot(cv) { cv.map(['...g.g', '..ggg', '...g', '..ooo', '..ooo', '..oo', '...o'], { g: '#4cbf3c', o: '#ff8a2a' }, 2, 2); outline(cv, '#5a2a0a'); },
  moonberry(cv) { cv.line(6, 1, 6, 4, '#3fa82a'); for (const [x, y] of [[4, 5], [7, 5], [5, 8], [8, 8], [2, 8]]) { cv.disc(x, y, 1.6, '#4a6ae0'); cv.set(x - 1, y - 1, '#c9d6ff'); } outline(cv, '#1b2a6a'); },
  kelp(cv) { for (const [x, ph] of [[3, 0], [6, 1.5], [9, .7]]) for (let y = 1; y < 12; y++) { cv.set(x + Math.round(Math.sin(y / 2 + ph)), y, '#2fa86a'); if (y % 3 === 0) cv.set(x + 1 + Math.round(Math.sin(y / 2 + ph)), y, '#7fe0a8'); } },
  starfruit(cv) { for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const a = Math.atan2(y - 6.5, x - 6) + Math.PI / 2, r = Math.hypot(x - 6, y - 6.5); if (r < 2.6 + (Math.cos(5 * a) * .5 + .5) * 3) cv.set(x, y, r < 2 ? '#fff3b0' : '#ffcf3f'); } outline(cv, '#8a5a10'); },
  corn(cv) { cv.map(['....yy', '...yyyy', '...yyyy', '..gyyyyg', '..gyyyyg', '.ggyyyygg', '.gg.yy.gg', '..g....g'], { y: '#ffd34d', g: '#4cbf3c' }, 1, 1); for (let y = 2; y < 7; y++) cv.set(5, y, '#e3a224'); outline(cv, '#3a5a10'); },
  wheat(cv) { for (const x of [3, 6, 9]) { cv.line(x, 5, x, 11, '#c49a3a'); for (let y = 1; y < 6; y += 2) { cv.set(x - 1, y, '#ffd27a'); cv.set(x + 1, y, '#ffd27a'); cv.set(x, y - 1, '#e8b04c'); } } },
  crystalflower(cv) { cv.line(6, 7, 6, 11, '#3fa82a'); for (const [x, y] of [[6, 1], [3, 4], [9, 4], [4, 7], [8, 7]]) { cv.rect(x - 1, y, 2, 3, '#ff9ad8'); cv.set(x - 1, y, '#ffffff'); } cv.rect(5, 4, 2, 2, '#c08cff'); outline(cv, '#7a1a5a'); },
  mushroom(cv) { for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (Math.hypot(x - 6, y - 5) < 6) cv.set(x, y, '#7ff0e0', 50); cv.rect(5, 6, 2, 5, '#e8f4f0'); for (let x = 1; x < 11; x++) for (let y = 2; y < 6; y++) if (((x - 5.5) / 5) ** 2 + ((y - 6) / 4) ** 2 <= 1) cv.set(x, y, '#3fd8c8'); cv.set(4, 3, '#c8fff6'); outline(cv, '#0e5a5a'); },
  melon(cv) { for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (((x - 6) / 5) ** 2 + ((y - 6.5) / 4.3) ** 2 <= 1) cv.set(x, y, (x + (y >> 1)) % 3 === 0 ? '#3a8a3a' : '#8fe36a'); cv.set(3, 4, '#d6ffb8'); cv.line(6, 1, 7, 2, '#6e3c18'); for (const [x, y] of [[8, 5], [4, 8]]) cv.set(x, y, '#c08cff'); outline(cv, '#1f4a1a'); },
  plot(cv) { shade(cv, mask(12, 12, m => { for (let y = 5; y < 11; y++) for (let x = 0; x < 12; x++) if (((x - 5.5) / 5.5) ** 2 + ((y - 8.5) / 2.6) ** 2 <= 1) m.put(x, y); }), BRN); cv.set(3, 7, '#5a3010'); cv.set(7, 8, '#5a3010'); },
};

// ================= skies (256x144) for the colony scene =================
function stars(cv, n, h, cols = ['#ffffff', '#fff6c0', '#c9ecff']) { for (let k = 0; k < n; k++) { const x = Math.floor(rnd() * cv.w), y = Math.floor(rnd() * h), c = cols[k % cols.length]; cv.set(x, y, c); if (k % 9 === 0) { cv.set(x - 1, y, c, 140); cv.set(x + 1, y, c, 140); cv.set(x, y - 1, c, 140); cv.set(x, y + 1, c, 140); } } }
function nebula(cv, s, cols, y0 = 0, y1 = cv.h) { for (let y = y0; y < y1; y++) for (let x = 0; x < cv.w; x++) { const n = fbm(x, y, 40, s); if (n > .58) cv.set(x, y, n > .68 && bay(x, y) < (n - .58) * 3 ? cols[1] : cols[0], Math.min(110, 40 + (n - .58) * 500)); } }
const SKY = {
  day(cv) { gradient(cv, 0, 144, ['#257ae4', '#3a92ee', '#57aaf5', '#7fc4fa', '#a9dcfd', '#cdeeff']); cloud(cv, 40, 30, 9); cloud(cv, 150, 20, 7); cloud(cv, 220, 48, 10); cloud(cv, 100, 62, 6); },
  sunset(cv) { const P = { w: '#fff0f4', m: '#ffd0dc', d: '#e8a0c0' }; gradient(cv, 0, 144, ['#4a3a9a', '#8a4aa8', '#d85a9a', '#f58a8a', '#ffb07a', '#ffd88a']); cv.disc(190, 112, 18, '#ffd24f'); cv.disc(190, 112, 13, '#fff0a0'); for (const y of [114, 120, 126]) cv.rect(168, y, 46, 2, '#ffb07a'); cloud(cv, 60, 40, 8, P); cloud(cv, 140, 26, 6, P); cloud(cv, 90, 84, 7, P); },
  aurora(cv) { gradient(cv, 0, 144, ['#06122e', '#0b2048', '#123060', '#1a4070', '#24507a']); stars(cv, 140, 144); for (const [base, amp, c1, c2, ph] of [[40, 12, '#5fffc0', '#2ad890', 0], [62, 10, '#b88cff', '#7f5ae8', 2]]) for (let x = 0; x < 256; x++) { const t = Math.round(base + amp * Math.sin(x / 30 + ph) + 4 * Math.sin(x / 9)); for (let y = t; y < t + 26; y++) if (bay(x, y) < 1 - (y - t) / 26) cv.set(x, y, y - t < 4 ? c1 : c2, 150 - (y - t) * 4); } },
  starry(cv) { gradient(cv, 0, 144, ['#050a24', '#0a1438', '#101e4c', '#182a60']); stars(cv, 220, 144); shade(cv, mask(256, 144, m => { m.disc(200, 34, 11); for (let y = 0; y < 144; y++) for (let x = 0; x < 256; x++) if (Math.hypot(x - 206, y - 29) < 9) m.put(x, y, 0); }), PAL.gold); },
  candy(cv) { gradient(cv, 0, 144, ['#ff9ad8', '#ffb8e0', '#ffd6ee', '#d6e8ff', '#b8dcff']); for (let y = 0; y < 144; y++) for (let x = 0; x < 256; x++) if (((x + y * 1.5 + 30 * Math.sin(y / 20)) % 64) < 6 && bay(x, y) > .4) cv.set(x, y, '#ffffff', 90); const P = { w: '#ffffff', m: '#ffe0f4', d: '#f0b8e0' }; cloud(cv, 50, 36, 9, P); cloud(cv, 180, 28, 8, { w: '#ffffff', m: '#e0f0ff', d: '#b8d0f0' }); cloud(cv, 120, 70, 6, P); },
  sakura(cv) { gradient(cv, 0, 144, ['#8fc8f8', '#b0d8fa', '#d4e8fc', '#fce4ee', '#ffd6e6']); cloud(cv, 70, 30, 8); cloud(cv, 200, 50, 7); for (let k = 0; k < 60; k++) { const x = Math.floor(rnd() * 256), y = Math.floor(rnd() * 144); cv.rect(x, y, 2, 1, '#ff9ac2'); cv.set(x + 1, y + 1, '#ffc8dc'); } },
  galaxy(cv) { gradient(cv, 0, 144, ['#120a3a', '#1e0f5a', '#2a1470', '#3a1a80']); nebula(cv, 21, ['#a050e0', '#ff8ad8']); nebula(cv, 22, ['#3060e0', '#7fe0ff']); stars(cv, 180, 144); },
};

// ================= grounds (64x64 tiles) for the colony's big round planet =================
const GROUND = {
  lush: (x, y) => { const n = fbm(x, y, 8, 31); return h2(x, y, 3) > .985 ? '#ffffff' : h2(x, y, 4) > .988 ? '#ffd34d' : n > .62 ? '#3fa82a' : n < .4 ? '#7ed957' : '#5cc23a'; },
  ocean: (x, y) => { const w = Math.sin((x + 6 * Math.sin(y / 5)) / 4 + y / 3); return w > .85 ? '#bff1ff' : w > .4 ? '#3aa6f0' : '#1f8fe0'; },
  crystal: (x, y) => { const n = fbm(x, y, 7, 33); return h2(x, y, 5) > .98 ? '#ffffff' : n > .6 ? '#d2b6ff' : n < .4 ? '#7a4fd6' : '#9b6bff'; },
  desert: (x, y) => ['#f5c76e', '#e8b05a', '#ffd88a', '#e39a2d'][Math.floor((y + 4 * Math.sin(x / 6)) / 3) % 4],
  frozen: (x, y) => { const n = fbm(x, y, 8, 35); return n > .6 ? '#ffffff' : n < .4 ? '#a8dcf5' : '#d6f2ff'; },
  volcanic: (x, y) => { const k = Math.abs(fbm(x, y, 8, 36) - .5); return k < .025 ? '#ffd34d' : k < .05 ? '#ff6a2a' : fbm(x, y, 5, 37) > .55 ? '#6b2a1f' : '#4a1d16'; },
  mystery: (x, y) => { const n = fbm(x, y, 9, 38); return n > .62 ? '#7ef0c8' : n < .4 ? '#4f2fa0' : '#7a52e0'; },
};
// tileable: sample noise on a torus so the 64x64 tile repeats cleanly
function groundTile(type) {
  const cv = new C(64, 64), f = GROUND[type];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const wx = (x + 64) % 64, wy = (y + 64) % 64;
    // blend with the wrapped copy near the edges
    const c = f(wx, wy), c2 = f(wx + 64 * (wx < 32 ? 1 : -1), wy);
    cv.set(x, y, bay(x, y) < Math.abs(wx - 32) / 64 ? c2 : c);
  }
  save(cv, 'px-gr-' + type);
}

// ================= backdrops =================
function space() {
  setSeed(41); const cv = new C(320, 180);
  gradient(cv, 0, 180, ['#050a24', '#0a1438', '#14185a', '#22186a', '#2a1470']);
  nebula(cv, 51, ['#3a1f80', '#6a3aa8']); nebula(cv, 52, ['#1a2e7a', '#2a5aa8']);
  stars(cv, 380, 180);
  // a far spiral galaxy
  for (let a = 0; a < 12; a += .05) for (const s of [0, Math.PI]) { const r = a * 2.4, x = 262 + Math.cos(a + s) * r, y = 40 + Math.sin(a + s) * r * .45; cv.set(x, y, a < 3 ? '#fff6c0' : '#c8b0ff', Math.max(60, 230 - a * 15)); }
  save(cv, 'px-space');
}
const HAB = {
  sky(cv) { gradient(cv, 0, 54, ['#3a92ee', '#57aaf5', '#7fc4fa', '#a9dcfd', '#cdeeff']); cloud(cv, 20, 14, 4); cloud(cv, 70, 10, 5); cloud(cv, 50, 34, 3); },
  aquarium(cv) { gradient(cv, 0, 46, ['#1f7fd0', '#2a9ae0', '#44b4ec', '#6bcdf2']); for (let x = 0; x < 96; x++) { const t = 46 + Math.round(Math.sin(x / 7)); for (let y = t; y < 54; y++) cv.set(x, y, y === t ? '#fff3c8' : bay(x, y) > .5 ? '#f7dd9d' : '#ecc67c'); } for (const [x, ph] of [[10, 0], [14, 1], [82, 2], [86, .5]]) for (let y = 22; y < 48; y++) cv.set(x + Math.round(1.5 * Math.sin(y / 3 + ph)), y, y % 4 ? '#2fa86a' : '#7fe0a8'); for (let k = 0; k < 14; k++) cv.rect(Math.floor(rnd() * 96), Math.floor(rnd() * 40), 4, 1, '#bff1ff'); cv.map(['.oo', 'ooww', '.oo'], { o: '#ff8a2a', w: '#ffffff' }, 60, 20); },
  meadow(cv) { gradient(cv, 0, 54, ['#57aaf5', '#7fc4fa', '#a9dcfd', '#cdeeff']); cloud(cv, 74, 10, 4); for (const [base, f, c1, c2] of [[34, 14, '#a8ec70', '#6bcd4b'], [42, 11, '#7ee05a', '#35a836']]) for (let x = 0; x < 96; x++) { const t = Math.round(base + 3 * Math.sin(x / f + base)); for (let y = t; y < 54; y++) cv.set(x, y, y === t ? c1 : c2); } for (let k = 0; k < 16; k++) { const x = Math.floor(rnd() * 96), y = 44 + Math.floor(rnd() * 9); cv.set(x, y, '#ffffff'); cv.set(x + 1, y, k % 2 ? '#ffd34d' : '#ff8fc8'); } },
  starry(cv) { gradient(cv, 0, 54, ['#050a24', '#0a1438', '#14205a', '#1e2a70']); stars(cv, 50, 54); cv.disc(80, 10, 5, '#fff3b0'); cv.disc(82, 8, 4, '#0a1438'); },
};
function habitat(k) { setSeed(60 + k.length); const cv = new C(96, 54); HAB[k](cv); save(cv, 'px-hab-' + k); }
function moon() { const cv = new C(16, 16); shade(cv, mask(16, 16, m => m.disc(7.5, 7.5, 6.5)), STONE); cv.disc(9, 9, 1.4, '#8a98ac'); cv.disc(5, 10, 1, '#8a98ac'); cv.set(10, 5, '#8a98ac'); save(cv, 'px-moon'); }
function sun(open) {
  const cv = new C(48, 48);
  for (let a = 0; a < 6.28; a += .393) for (let r = 18; r < 23; r++) cv.set(24 + Math.cos(a) * r, 24 + Math.sin(a) * r, r < 20 ? '#ffcf3f' : '#ff9a3c');
  shade(cv, mask(48, 48, m => m.disc(23.5, 23.5, 16)), { o: '#d8761c', b: '#ffcf3f', hi: '#fff3b0', sh: '#f0a828' });
  if (open) { cv.rect(17, 20, 3, 4, '#7a3b00'); cv.rect(28, 20, 3, 4, '#7a3b00'); cv.set(17, 20, '#ffffff'); cv.set(28, 20, '#ffffff'); }
  else { cv.line(16, 22, 18, 20, '#7a3b00'); cv.line(18, 20, 20, 22, '#7a3b00'); cv.line(27, 22, 29, 20, '#7a3b00'); cv.line(29, 20, 31, 22, '#7a3b00'); }
  cv.rect(13, 25, 3, 2, '#ff8a6a'); cv.rect(32, 25, 3, 2, '#ff8a6a'); cv.line(21, 28, 23, 30, '#7a3b00'); cv.line(23, 30, 25, 30, '#7a3b00'); cv.line(25, 30, 27, 28, '#7a3b00');
  save(cv, open ? 'px-sun-open' : 'px-sun');
}
// pet galaxy decorations
const DECO = {
  satellite: [24, 16, cv => { shade(cv, mask(24, 16, m => m.rect(9, 5, 6, 6)), PAL.white); for (const x of [1, 16]) { shade(cv, mask(24, 16, m => m.rect(x, 6, 7, 4)), PAL.blue); cv.line(x + 3, 6, x + 3, 9, '#c9ecff'); } cv.line(12, 5, 12, 1, '#a9bdd6'); cv.set(12, 0, '#ff4d4d'); }],
  whale: [40, 20, cv => { shade(cv, mask(40, 20, m => { for (let y = 0; y < 20; y++) for (let x = 0; x < 40; x++) if (((x - 18) / 15) ** 2 + ((y - 11) / 7) ** 2 <= 1) m.put(x, y); poly(m, [[31, 10], [39, 3], [37, 11], [39, 18], [31, 13]]); }), { o: '#1b3f7a', b: '#4a7ad0', hi: '#a8ccff', sh: '#2f5aa8' }); for (let x = 7; x < 28; x++) for (let y = 14; y < 18; y++) if (((x - 18) / 15) ** 2 + ((y - 11) / 7) ** 2 <= .92) cv.set(x, y, '#d6e8ff'); cv.rect(9, 9, 2, 2, NAVY); cv.set(9, 9, '#ffffff'); cv.line(12, 2, 12, 4, '#bff3ff'); cv.set(11, 1, '#bff3ff'); cv.set(13, 1, '#bff3ff'); }],
  comet: [32, 14, cv => { for (let x = 0; x < 24; x++) for (let y = -2; y <= 2; y++) if (Math.abs(y) <= 2.5 * x / 24) cv.set(x, 7 + y + Math.round(x / 8 - 1.5), x > 18 ? '#fff6c0' : '#9fe6f5', 60 + x * 7); shade(cv, mask(32, 14, m => m.disc(26, 9, 4)), { o: '#8a5a10', b: '#fff3b0', hi: '#ffffff', sh: '#ffcf3f' }); }],
  rocket: [16, 24, cv => { shade(cv, mask(16, 24, m => { for (let y = 1; y < 17; y++) { const hw = y < 6 ? (y - 1) * .7 : 3.5; m.rect(Math.round(8 - hw), y, Math.round(hw * 2), 1); } }), PAL.white); shade(cv, mask(16, 24, m => { m.rect(2, 13, 3, 6); m.rect(11, 13, 3, 6); }), PAL.red); shade(cv, mask(16, 24, m => m.disc(7.5, 8, 2)), GLASS); cv.rect(6, 17, 4, 3, '#ffcf3f'); cv.rect(7, 20, 2, 3, '#ff8a2a'); }],
};
function deco(k) { const [w, h, fn] = DECO[k], cv = new C(w, h); fn(cv); save(cv, 'px-gx-' + k); }

// ================= run =================
for (const t of Object.keys(SURF)) planet(t);
for (const cls of ['explorer', 'defender', 'colony', 'cargo', 'miner', 'interceptor', 'cruiser', 'tourist']) for (const p of Object.keys(PAINTS)) ship(cls, p);
for (const f of Object.keys(ALIEN)) { const cv = alienCv(f); save(cv, 'px-al-' + f); mothership(f); }
SUITS.forEach((_, i) => colonist(i));
for (const [k, fn] of Object.entries(HATS)) { const cv = new C(13, 8); fn(cv); save(cv, 'px-hat-' + k); }
for (const k of Object.keys(FLAGS)) flag(k);
for (const [k, fn] of Object.entries(BLD)) { const cv = new C(28, 28); shadow(cv, 14, 26, 11); fn(cv); save(cv, 'px-b-' + k); }
for (const [k, fn] of Object.entries(CROP)) { const cv = new C(12, 12); fn(cv); save(cv, 'px-c-' + k); }
Object.entries(SKY).forEach(([k, fn], i) => { setSeed(70 + i); const cv = new C(256, 144); fn(cv); save(cv, 'px-sky-' + k); });
for (const t of Object.keys(GROUND)) groundTile(t);
space(); for (const k of Object.keys(HAB)) habitat(k); moon(); sun(false); sun(true); for (const k of Object.keys(DECO)) deco(k);

// contact sheet (tools/civ-sheet.png): everything at 3x on a light background, for checking by eye
{
  const S = 3, W = 1500; let x = 4, y = 4, rowH = 0; const spots = [];
  for (const [n, cv] of SHEET) { if (cv.w > 100) continue; if (x + cv.w * S > W) { x = 4; y += rowH + 4; rowH = 0; } spots.push([cv, x, y]); x += cv.w * S + 4; rowH = Math.max(rowH, cv.h * S); }
  const big = SHEET.filter(([, cv]) => cv.w > 100); let by = y + rowH + 6, bx = 4, bh = 0;
  for (const [, cv] of big) { const s = 2; if (bx + cv.w * s > W) { bx = 4; by += bh + 4; bh = 0; } spots.push([cv, bx, by, s]); bx += cv.w * s + 4; bh = Math.max(bh, cv.h * s); }
  const sh = new C(W, by + bh + 4); sh.rect(0, 0, sh.w, sh.h, '#dfeaf5');
  for (const [cv, ox, oy, s = S] of spots) for (let j = 0; j < cv.h; j++) for (let i = 0; i < cv.w; i++) { const k = (j * cv.w + i) * 4; if (cv.d[k + 3]) sh.rect(ox + i * s, oy + j * s, s, s, toHex([cv.d[k], cv.d[k + 1], cv.d[k + 2]]), cv.d[k + 3]); }
  fs.writeFileSync(path.join(__dirname, 'civ-sheet.png'), png(sh));
  console.log('sprites:', SHEET.length);
}
