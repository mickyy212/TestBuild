// Pixel art generator for AeroChat (visual overhaul, pixel stage 1).
// Every picture here is drawn from code: no outside images are copied. Style refs (Joey's Downloads)
// were only looked at: blue Y2K / Frutiger Aero pixel art, chunky outlines, dithered skies.
// Run: node tools/pixel-art.js   -> writes public/art/px-*.png
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const OUT = path.join(__dirname, '..', 'public', 'art');
fs.mkdirSync(OUT, { recursive: true });

// ---------- tiny PNG writer ----------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(cv) {
  const { w, h, d } = cv, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) d.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- canvas ----------
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
class C {
  constructor(w, h) { this.w = w; this.h = h; this.d = Buffer.alloc(w * h * 4); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c, a = 255) {
    x |= 0; y |= 0; if (!this.in(x, y) || !c) return;
    const [r, g, b] = hex(c), i = (y * this.w + x) * 4, d = this.d;
    if (a >= 255 || d[i + 3] === 0) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a >= 255 ? 255 : Math.max(a, d[i + 3]); if (a < 255 && d[i + 3] !== a) d[i + 3] = a; return; }
    const t = a / 255; d[i] = d[i] * (1 - t) + r * t; d[i + 1] = d[i + 1] * (1 - t) + g * t; d[i + 2] = d[i + 2] * (1 - t) + b * t; d[i + 3] = Math.max(d[i + 3], a);
  }
  clear(x, y) { if (this.in(x, y)) this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4); }
  alpha(x, y) { return this.in(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0; }
  rect(x, y, w, h, c, a) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c, a); }
  disc(cx, cy, r, c, a) { for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + r * .6) this.set(i, j, c, a); }
  line(x0, y0, x1, y1, c, wd = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); if (wd === 1) this.set(x, y, c); else this.rect(x - (wd >> 1), y - (wd >> 1), wd, wd, c); } }
  map(rows, pal, ox = 0, oy = 0) { rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) this.set(ox + x, oy + y, pal[ch]); })); }
  save(name) { fs.writeFileSync(path.join(OUT, name + '.png'), png(this)); console.log('wrote', name, this.w + 'x' + this.h); }
}
// mask -> chunky shaded sprite: dark outline, light top-left, shade bottom-right
class M { constructor(w, h) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); }
  on(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x]; }
  put(x, y, v = 1) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = v; }
  disc(cx, cy, r, v = 1) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * .5) this.put(x, y, v); }
  rect(x, y, w, h, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, v); }
  line(x0, y0, x1, y1, wd = 1, v = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; for (let a = 0; a < wd; a++) for (let b = 0; b < wd; b++) this.put(x + a - (wd >> 1), y + b - (wd >> 1), v); } }
}
function shade(cv, mk, P, ox = 0, oy = 0) {
  for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
    if (!mk.on(x, y)) continue;
    const edge = !mk.on(x - 1, y) || !mk.on(x + 1, y) || !mk.on(x, y - 1) || !mk.on(x, y + 1);
    let c = P.b;
    if (edge) c = P.o;
    else if (!mk.on(x - 1, y - 1) || !mk.on(x, y - 2) || !mk.on(x - 2, y)) c = P.hi;
    else if (!mk.on(x + 1, y + 1) || !mk.on(x, y + 2) || !mk.on(x + 2, y)) c = P.sh || P.b;
    cv.set(ox + x, oy + y, c);
  }
}

// seeded random + 4x4 Bayer dither
let seed = 7; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
function gradient(cv, y0, y1, stops, x0 = 0, x1 = cv.w) {
  for (let y = y0; y < y1; y++) { const t = (y - y0) / Math.max(1, y1 - y0 - 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(t)), f = t - i;
    for (let x = x0; x < x1; x++) cv.set(x, y, f > bay(x, y) ? stops[i + 1] : stops[i]); }
}
function cloud(cv, cx, cy, s, P = { w: '#ffffff', m: '#e4f2fd', d: '#bcdcf4' }) {
  const mk = new M(cv.w, cv.h), parts = [[0, 0, 1], [-1.1, .35, .72], [1.1, .3, .78], [-.45, -.35, .8], [.55, -.45, .7], [1.9, .55, .5], [-1.9, .6, .45]];
  for (const [dx, dy, r] of parts) mk.disc(cx + dx * s * 1.1, cy + dy * s, r * s);
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (mk.on(x, y)) {
    if (y > cy + s * .75) continue; // flat bottom
    const low = !mk.on(x, y + 2) || y > cy + s * .5, mid = !mk.on(x, y + 4) || y > cy + s * .15;
    cv.set(x, y, low ? P.d : mid && bay(x, y) > .4 ? P.m : P.w);
  }
}
function bubble(cv, cx, cy, r) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d > r + .5) continue;
    if (d > r - .7) cv.set(x, y, (x - cx) + (y - cy) > 0 ? '#bff3ff' : '#ffffff', 235);
    else cv.set(x, y, '#ffffff', 34);
  }
  // shine: a short arc top-left and a dot
  for (let a = 3.5; a < 4.6; a += .12) cv.set(cx + Math.cos(a) * (r - 2.2), cy + Math.sin(a) * (r - 2.2), '#ffffff');
  if (r > 5) cv.set(cx + r * .45, cy + r * .45, '#ffffff', 200);
}
function palm(cv, bx, by, lean, h) {
  let x = bx, y = by;
  for (let i = 0; i < h; i++) { x = bx + lean * (i / h) ** 1.6 * h * .5; y = by - i; cv.rect(Math.round(x) - 2, y, 4, 1, i % 4 < 2 ? '#c4813f' : '#9a5a28'); cv.set(Math.round(x) - 2, y, '#6e3c18'); cv.set(Math.round(x) + 1, y, '#6e3c18'); }
  const tx = Math.round(x), ty = y;
  const fr = [[-1, .15], [-.7, -.55], [-.2, -1], [.35, -.85], [.8, -.35], [1, .2], [.1, .6]];
  for (const [dx, dy] of fr) { let px = tx, py = ty;
    for (let k = 0; k < 16; k++) { px += dx * 1.3; py += dy * 1.1 + k * .09; cv.rect(Math.round(px), Math.round(py), 3, 2, k < 10 ? '#2f8f4e' : '#46b062'); cv.set(Math.round(px), Math.round(py) - 1, '#7fd88a'); } }
  cv.disc(tx, ty + 1, 2.2, '#6b4a1f'); cv.set(tx - 1, ty, '#a37a3a');
}

// ================= 1. wallpaper: sky, glass towers, hills, bubbles (behind the app) =================
function wallpaper() {
  seed = 11; const cv = new C(320, 180);
  gradient(cv, 0, 150, ['#1a64d2', '#257ae4', '#3a92ee', '#57aaf5', '#7fc4fa', '#a9dcfd', '#cdeeff']);
  cloud(cv, 58, 52, 11); cloud(cv, 148, 30, 8); cloud(cv, 28, 104, 9); cloud(cv, 290, 70, 10); cloud(cv, 230, 22, 6); cloud(cv, 110, 92, 7);
  // glass towers
  const tower = (x, y, w, h, win) => {
    cv.rect(x, y, w, h, '#e9f0f7'); cv.rect(x + w - 4, y, 4, h, '#c2d3e4');
    for (let j = y + 3; j < y + h - 2; j += 4) for (let i = x + 2; i < x + w - 5; i += win) {
      const refl = ((i - x) + (j - y) * .6) % 26 < 6;
      cv.rect(i, j, win - 1, 2, refl ? '#a6d6f7' : (j / 4 + i) % 7 < 1 ? '#5f9ed9' : '#2f6fb6');
    }
    for (let i = x; i < x + w; i++) cv.set(i, y, '#8aa3bd');
    for (let j = y; j < y + h; j++) { cv.set(x, j, '#8aa3bd'); cv.set(x + w - 1, j, '#7590ad'); }
  };
  tower(214, 52, 36, 110, 4); tower(178, 36, 34, 126, 5); tower(196, 92, 42, 70, 4); tower(252, 78, 26, 84, 4);
  // hills: back then front, with grass tufts
  const hill = (base, a1, f1, a2, f2, ph, top, body, dark) => {
    for (let x = 0; x < cv.w; x++) {
      const t = Math.round(base + a1 * Math.sin(x / f1 + ph) + a2 * Math.sin(x / f2 + ph * 2));
      for (let y = t; y < cv.h; y++) cv.set(x, y, y === t || y === t + 1 ? top : y > t + 14 && bay(x, y) < (y - t - 14) / 18 ? dark : body);
      if (rnd() < .18) cv.set(x, t - 1, top);
    }
  };
  hill(140, 8, 38, 5, 15, 1, '#a8ec70', '#6bcd4b', '#55b83c');
  hill(158, 7, 30, 4, 11, 3.2, '#7ee05a', '#35a836', '#2a8e2c');
  // daisies on the front hill
  for (let k = 0; k < 26; k++) { const x = Math.floor(rnd() * 320), y = 166 + Math.floor(rnd() * 12); cv.set(x, y, '#ffffff'); cv.set(x + 1, y, '#ffffff'); cv.set(x, y + 1, '#ffffff'); cv.set(x + 1, y + 1, '#ffe14a'); }
  for (const [x, y, r] of [[40, 30, 7], [100, 62, 9], [162, 112, 6], [262, 40, 8], [300, 120, 6], [12, 74, 5], [128, 140, 8], [236, 128, 5], [76, 120, 4]]) bubble(cv, x, y, r);
  cv.save('px-wall');
}

// ================= 2. chat log backdrop: a pastel lagoon at sunset =================
function lagoon() {
  seed = 23; const cv = new C(256, 144);
  gradient(cv, 0, 78, ['#f59bbd', '#f7aec3', '#fbc3c3', '#fdd4bd', '#ffe2bd', '#ffecc9']);
  // sun with horizontal cuts in its lower half
  cv.disc(176, 52, 15, '#ffd24f'); cv.disc(176, 52, 11, '#ffe27a');
  for (const y of [56, 61, 65]) cv.rect(160, y, 33, 1 + (y > 60), '#fdd4bd');
  cloud(cv, 70, 22, 8, { w: '#ffffff', m: '#fdeef5', d: '#e7c9e6' }); cloud(cv, 196, 18, 6, { w: '#ffffff', m: '#fdeef5', d: '#e7c9e6' }); cloud(cv, 120, 40, 5, { w: '#ffffff', m: '#fdeef5', d: '#e7c9e6' });
  // mountains
  for (let x = 0; x < 256; x++) {
    const t1 = Math.round(62 + 7 * Math.abs(Math.sin(x / 23)) + 3 * Math.sin(x / 7)), t2 = Math.round(70 + 5 * Math.abs(Math.sin(x / 17 + 2)));
    for (let y = t1; y < 78; y++) cv.set(x, y, y === t1 ? '#a4b4ec' : '#8a9ee0');
    for (let y = t2; y < 78; y++) cv.set(x, y, y === t2 ? '#8296de' : '#6c82d2');
  }
  // sea bands with light streaks, then sand
  gradient(cv, 78, 118, ['#1f9fae', '#2bb4b6', '#44c6c2', '#6bd8cf', '#9be8dc']);
  for (let k = 0; k < 70; k++) { const x = Math.floor(rnd() * 256), y = 80 + Math.floor(rnd() * 32), w = 3 + Math.floor(rnd() * 10); cv.rect(x, y, w, 1, y > 100 ? '#d9fbf3' : '#bff1ea'); }
  for (let x = 0; x < 256; x++) { const t = Math.round(112 + 2 * Math.sin(x / 11) + Math.sin(x / 4));
    for (let y = t; y < 144; y++) cv.set(x, y, y === t ? '#ffffff' : y < t + 3 ? '#e9f7f0' : '#f7dd9d');
  }
  for (let k = 0; k < 140; k++) { const x = Math.floor(rnd() * 256), y = 118 + Math.floor(rnd() * 26); cv.rect(x, y, 2 + Math.floor(rnd() * 3), 1, rnd() < .5 ? '#ecc67c' : '#fbe9b8'); }
  // starfish and a shell
  const star = (x, y) => { for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [-1, 2], [1, 2], [0, -1], [-1, 0], [1, 0], [0, 0], [0, 1]]) cv.set(x + dx, y + dy, '#ff8a5c'); cv.set(x, y, '#ffc07a'); };
  star(40, 132); star(212, 136);
  palm(cv, 18, 142, 1.1, 64); palm(cv, 244, 143, -1, 58);
  for (const [x, y, r] of [[96, 94, 5], [140, 100, 4], [60, 70, 6], [222, 84, 4]]) bubble(cv, x, y, r);
  cv.save('px-lagoon');
}

// a fade so the top of a strip melts into the white pane (dithered, so it stays pixel-crisp)
function fadeTop(cv, rows) { for (let y = 0; y < rows; y++) for (let x = 0; x < cv.w; x++) if (bay(x, y) > (y + .5) / rows) cv.clear(x, y); }

// ================= 3. pane strips (bottom of the lists) =================
function stripSky() { // Chat Rooms: clouds, a little bubble, hills
  seed = 31; const cv = new C(120, 56);
  gradient(cv, 0, 56, ['#d6efff', '#b5e0fd', '#8fcdfa', '#6cbaf5']);
  cloud(cv, 30, 22, 6); cloud(cv, 92, 14, 5);
  for (let x = 0; x < 120; x++) { const t = Math.round(42 + 4 * Math.sin(x / 13) + 2 * Math.sin(x / 5)); for (let y = t; y < 56; y++) cv.set(x, y, y === t ? '#a8ec70' : y > 50 ? '#4fb33c' : '#6bcd4b'); }
  for (let x = 0; x < 120; x++) { const t = Math.round(49 + 3 * Math.sin(x / 9 + 2)); for (let y = t; y < 56; y++) cv.set(x, y, y === t ? '#7ee05a' : '#35a836'); }
  bubble(cv, 64, 30, 4); bubble(cv, 108, 34, 3);
  fadeTop(cv, 14); cv.save('px-strip-sky');
}
function stripReef() { // People Here: under the sea
  seed = 41; const cv = new C(120, 56);
  gradient(cv, 0, 56, ['#bdeefa', '#8fdcf3', '#5cc4ea', '#36a6dc', '#2a8acb']);
  for (let k = 0; k < 18; k++) { const x = Math.floor(rnd() * 120), y = 8 + Math.floor(rnd() * 30); cv.rect(x, y, 4 + Math.floor(rnd() * 6), 1, '#c9f3ff'); }
  // sand
  for (let x = 0; x < 120; x++) { const t = Math.round(50 + 2 * Math.sin(x / 8)); for (let y = t; y < 56; y++) cv.set(x, y, y === t ? '#fff1bf' : '#f2d58f'); }
  // seaweed
  for (const bx of [8, 14, 100, 106, 112]) for (let y = 50; y > 30 + (bx % 7); y--) cv.rect(bx + Math.round(Math.sin(y / 3) * 1.5), y, 2, 1, y % 3 ? '#2fae5d' : '#55d07a');
  // coral
  const coral = (x, c, l) => { for (let y = 50; y > 38; y--) cv.set(x, y, c); for (const [a, b] of [[-3, 42], [3, 44], [-2, 46], [2, 40]]) { cv.line(x, b + 4, x + a, b, c); cv.set(x + a, b - 1, l); } };
  coral(30, '#ff7ab0', '#ffb3d1'); coral(84, '#ff9a5a', '#ffc996');
  // clownfish + blue tang
  const fish = (x, y, body, stripe, eye, flip) => {
    const rows = ['  oooo  ', ' obbsbbo', 'obbbsbebo', ' obbsbbo', '  oooo  '];
    rows.forEach((r, j) => [...r].forEach((ch, i) => { const xx = flip ? x + 9 - i : x + i; if (ch === 'o') cv.set(xx, y + j, '#1b2f55'); if (ch === 'b') cv.set(xx, y + j, body); if (ch === 's') cv.set(xx, y + j, stripe); if (ch === 'e') cv.set(xx, y + j, eye); }));
    const tx = flip ? x + 10 : x - 2; cv.rect(tx, y + 1, 2, 3, body); cv.set(tx + (flip ? 1 : 0), y, '#1b2f55'); cv.set(tx + (flip ? 1 : 0), y + 4, '#1b2f55');
  };
  fish(48, 24, '#ff8a2a', '#ffffff', '#1b2f55', false); fish(70, 34, '#3a7df0', '#ffd23a', '#1b2f55', true);
  bubble(cv, 60, 14, 3); bubble(cv, 22, 20, 2.5); bubble(cv, 96, 22, 2);
  fadeTop(cv, 12); cv.save('px-strip-reef');
}
function stripMeadow() { // Buddy List: a meadow with daisies and a butterfly
  seed = 53; const cv = new C(120, 56);
  gradient(cv, 0, 40, ['#e8f7ff', '#c8ebff', '#a6dcfd']);
  cloud(cv, 84, 18, 5);
  for (let x = 0; x < 120; x++) { const t = Math.round(36 + 3 * Math.sin(x / 15 + 1)); for (let y = t; y < 56; y++) cv.set(x, y, y === t ? '#b4f07c' : y > 47 && bay(x, y) < .4 ? '#3fae3a' : '#5cc948'); if (rnd() < .3) cv.set(x, t - 1, '#b4f07c'); }
  for (let k = 0; k < 14; k++) { const x = 3 + Math.floor(rnd() * 114), y = 42 + Math.floor(rnd() * 11);
    cv.line(x, y + 1, x, y + 4, '#2f8f2f'); cv.set(x - 1, y, '#ffffff'); cv.set(x + 1, y, '#ffffff'); cv.set(x, y - 1, '#ffffff'); cv.set(x, y + 1, '#ffffff'); cv.set(x, y, k % 3 ? '#ffd83a' : '#ff9ac2'); }
  // butterfly
  cv.map(['bb.bb', 'bwlwb', '.blb.', 'bb.bb'], { b: '#3a8ff0', w: '#bfe4ff', l: '#1b2f55' }, 36, 22);
  bubble(cv, 20, 18, 3); bubble(cv, 104, 30, 2.5);
  fadeTop(cv, 12); cv.save('px-strip-meadow');
}

// ================= 4. jellyfish cursors (4 colours) =================
const JELLY = {
  blue: { o: '#1458b8', b: '#7fd6ff', hi: '#e8fbff', sh: '#3fa8ee', t1: '#5cc4f7', t2: '#2a86dc' },
  pink: { o: '#b8326e', b: '#ffa8cf', hi: '#fff0f7', sh: '#f472a8', t1: '#ff9cc6', t2: '#d84f8c' },
  mint: { o: '#16865a', b: '#8ff0c4', hi: '#effff8', sh: '#3fd194', t1: '#6fe6b4', t2: '#22a872' },
  violet: { o: '#5b3ab8', b: '#c4b0ff', hi: '#f6f2ff', sh: '#9a7ef4', t1: '#b49cff', t2: '#7552dc' },
};
function arrow(cv, fill, out, x0 = 0, y0 = 0) {
  const rows = ['o', 'oo', 'owo', 'owwo', 'owwwo', 'owwwwo', 'owwwwwo', 'owwwwwwo', 'owwwwoooo', 'owwowo', 'owo.owo', 'oo..owo', '.....owo', '......oo'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'o') cv.set(x0 + i, y0 + j, out); if (ch === 'w') cv.set(x0 + i, y0 + j, j < 4 ? '#ffffff' : fill); }));
}
function jelly(cv, P, x, y, sparkle) {
  const mk = new M(20, 12);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 20; i++) { const dx = (i - 9.5) / 9.5, dy = (j - 9) / 9; if (dx * dx + dy * dy <= 1 && j <= 9) mk.put(i, j); }
  shade(cv, mk, P, x, y);
  cv.set(x + 5, y + 3, '#ffffff'); cv.set(x + 6, y + 3, '#ffffff'); cv.set(x + 5, y + 4, '#ffffff'); cv.set(x + 8, y + 2, P.hi);
  for (let i = 2; i < 18; i++) cv.set(x + i, y + 10, i % 2 ? P.o : P.sh); // frilled rim
  for (const [tx, len, ph] of [[4, 9, 0], [7, 11, 1], [10, 12, 0], [13, 11, 1], [16, 9, 0]]) for (let k = 0; k < len; k++) {
    const xx = x + tx + (((k + ph) >> 1) % 2 ? 1 : 0), yy = y + 11 + k; cv.set(xx, yy, k % 3 === 2 ? P.t2 : P.t1);
  }
  if (sparkle) for (const [sx, sy] of [[x + 19, y - 1], [x - 1, y + 14], [x + 20, y + 16]]) { cv.set(sx, sy, '#ffffff'); cv.set(sx - 1, sy, '#fff6a8'); cv.set(sx + 1, sy, '#fff6a8'); cv.set(sx, sy - 1, '#fff6a8'); cv.set(sx, sy + 1, '#fff6a8'); }
}
function cursors() {
  for (const [name, P] of Object.entries(JELLY)) {
    let cv = new C(32, 32); jelly(cv, P, 10, 6, false); arrow(cv, '#dff3ff', P.o); cv.save('px-cur-' + name);
    cv = new C(32, 32); jelly(cv, P, 10, 6, true); arrow(cv, P.b, P.o); cv.save('px-cur-' + name + '-hand');
  }
  const cv = new C(16, 24); // text I-beam
  for (let y = 0; y < 24; y++) { const cap = y < 2 || y > 21; for (let x = cap ? 3 : 6; x <= (cap ? 12 : 9); x++) cv.set(x, y, (x === (cap ? 3 : 6) || x === (cap ? 12 : 9) || y === 0 || y === 23) ? '#1458b8' : '#dff3ff'); }
  cv.save('px-cur-text');
}

// ================= 5. icons (16x16): toolbar, pet buttons, rooms =================
const PAL = {
  blue: { o: '#1b4f99', b: '#5fb0f0', hi: '#c9ecff', sh: '#3484d4' },
  aqua: { o: '#17708a', b: '#5ad6e8', hi: '#d4fbff', sh: '#2aa8c4' },
  green: { o: '#256e16', b: '#6fd24a', hi: '#d6ffb8', sh: '#3fa82a' },
  white: { o: '#4a6a92', b: '#f2f8ff', hi: '#ffffff', sh: '#c6d8ec' },
  gold: { o: '#8a5a10', b: '#ffcf3f', hi: '#fff3b8', sh: '#e3a224' },
  pink: { o: '#9c2c63', b: '#ff8fbf', hi: '#ffe0ee', sh: '#e85d9a' },
  grey: { o: '#3f5470', b: '#a9bdd6', hi: '#eef5ff', sh: '#7f96b4' },
  red: { o: '#8a1c12', b: '#f0604a', hi: '#ffc6b8', sh: '#c83a26' },
  orange: { o: '#8f3f0c', b: '#ff9a3c', hi: '#ffe0b0', sh: '#e2711c' },
};
const ICONS = {
  topic(cv) { const m = new M(16, 16); m.line(3, 12, 11, 4, 3); shade(cv, m, PAL.gold); const e = new M(16, 16); e.line(11, 4, 13, 2, 3); shade(cv, e, PAL.pink); cv.set(2, 13, '#3b2a10'); cv.set(3, 13, '#8a5a10'); cv.set(2, 12, '#8a5a10'); },
  invite(cv) { const m = new M(16, 16); m.rect(1, 3, 14, 10); shade(cv, m, PAL.white); cv.line(2, 4, 8, 9, '#4a6a92'); cv.line(13, 4, 8, 9, '#4a6a92'); cv.set(8, 9, '#4a6a92'); cv.line(2, 12, 6, 8, '#c6d8ec'); cv.line(13, 12, 10, 8, '#c6d8ec'); const h = new M(16, 16); h.disc(12, 11, 2.2); shade(cv, h, PAL.pink); },
  sound(cv) { const m = new M(16, 16); m.rect(1, 6, 4, 5); for (let i = 0; i < 5; i++) m.rect(4 + i, 5 - i, 1, 7 + 2 * i); shade(cv, m, PAL.grey); for (let a = -.9; a <= .9; a += .15) { cv.set(10 + Math.cos(a) * 2.5, 8 + Math.sin(a) * 2.5, '#1b4f99'); cv.set(10 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, '#5fb0f0'); } },
  mute(cv) { ICONS.sound.base(cv); const r = '#d0301e'; cv.line(10, 5, 15, 10, r, 2); cv.line(15, 5, 10, 10, r, 2); },
  add(cv) { const m = new M(16, 16); m.disc(6, 4.5, 3.2); m.rect(1, 10, 11, 6); m.disc(6.5, 11, 5); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (y < 9 && Math.hypot(x - 6, y - 4.5) > 3.3) m.put(x, y, 0); m.rect(1, 8, 11, 1, 0); shade(cv, m, PAL.green); const p = new M(16, 16); p.rect(12, 1, 2, 6); p.rect(10, 3, 6, 2); shade(cv, p, PAL.blue); },
  galaxy(cv) { const m = new M(16, 16); m.disc(8, 8, 5); shade(cv, m, PAL.aqua); for (const [x, y] of [[6, 6], [7, 6], [6, 7], [9, 9], [10, 9], [10, 10], [5, 10]]) cv.set(x, y, '#3fb04a'); for (let a = 0; a < 6.3; a += .08) { const x = 8 + Math.cos(a) * 7.5, y = 8 + Math.sin(a) * 2.2; if (Math.sin(a) > 0 || Math.hypot(x - 8, y - 8) > 5.2) cv.set(x, y, Math.sin(a) > 0 ? '#ffb02e' : '#c97a10'); } },
  dir(cv) { const m = new M(16, 16); m.rect(2, 1, 12, 14); shade(cv, m, PAL.blue); cv.rect(4, 2, 1, 12, '#1b4f99'); for (let y = 13; y < 15; y++) for (let x = 5; x < 13; x++) cv.set(x, y, '#ffffff'); cv.rect(7, 4, 5, 3, '#ffffff'); cv.rect(7, 4, 5, 1, '#c9ecff'); },
  ticket(cv) { const m = new M(16, 16); m.rect(0, 4, 16, 8); m.disc(-.5, 8, 2, 0); m.disc(15.5, 8, 2, 0); shade(cv, m, PAL.gold); for (let y = 5; y < 11; y += 2) cv.set(10, y, '#8a5a10'); const s = new M(16, 16); s.disc(5, 8, 1.6); shade(cv, s, PAL.pink); },
  gear(cv) { const m = new M(16, 16); m.disc(8, 8, 5); for (let a = 0; a < 6.28; a += .785) m.rect(Math.round(8 + Math.cos(a) * 6) - 1, Math.round(8 + Math.sin(a) * 6) - 1, 3, 3); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 8, y - 8) < 2.2) m.put(x, y, 0); shade(cv, m, PAL.grey); },
  lock(cv) { for (let a = 3.14; a <= 6.29; a += .1) { cv.set(8 + Math.cos(a) * 4, 7 + Math.sin(a) * 4.5, '#3f5470'); cv.set(8 + Math.cos(a) * 3, 7 + Math.sin(a) * 3.5, '#a9bdd6'); } cv.rect(4, 5, 1, 3, '#3f5470'); cv.rect(11, 5, 1, 3, '#3f5470'); const m = new M(16, 16); m.rect(2, 7, 12, 8); shade(cv, m, PAL.gold); cv.rect(7, 10, 2, 3, '#8a5a10'); },
  shop(cv) { const m = new M(16, 16); m.rect(2, 5, 12, 10); shade(cv, m, PAL.pink); for (let a = 3.14; a <= 6.29; a += .1) cv.set(8 + Math.cos(a) * 3, 6 + Math.sin(a) * 3.5, '#9c2c63'); const h = new M(16, 16); h.disc(8, 10, 2); shade(cv, h, PAL.white); },
  rocket(cv) { const m = new M(16, 16); for (let y = 1; y < 12; y++) { const hw = y < 5 ? (y - 1) * .8 : 3; m.rect(Math.round(8 - hw), y, Math.round(hw * 2) + 1, 1); } shade(cv, m, PAL.white); const f = new M(16, 16); f.rect(3, 9, 2, 4); f.rect(12, 9, 2, 4); f.rect(5, 11, 7, 1); shade(cv, f, PAL.red); const w = new M(16, 16); w.disc(8, 6, 1.6); shade(cv, w, PAL.aqua); cv.rect(7, 12, 3, 2, '#ffcf3f'); cv.set(8, 14, '#ff8a2a'); cv.set(8, 15, '#ff8a2a'); },
  send(cv) { const P = [[0, 7], [15, 1], [10, 15], [7, 9]], inP = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const m = new M(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inP(x + .5, y + .5)) m.put(x, y); shade(cv, m, PAL.white); cv.line(7, 9, 14, 2, '#4a6a92'); },
  heart(cv) { const m = new M(16, 16); m.disc(5, 6, 3.4); m.disc(11, 6, 3.4); for (let y = 7; y < 15; y++) m.rect(2 + (y - 7), y, 13 - 2 * (y - 7), 1); shade(cv, m, PAL.pink); },
  star(cv) { const m = new M(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = Math.atan2(y - 8.5, x - 8) + Math.PI / 2, r = Math.hypot(x - 8, y - 8.5), k = Math.cos(5 * a) * .5 + .5; if (r < 3.6 + k * 4) m.put(x, y); } shade(cv, m, PAL.gold); },
  chat(cv) { const m = new M(16, 16); m.rect(1, 2, 14, 9); m.rect(2, 1, 12, 11); m.rect(3, 11, 3, 2); m.put(3, 13); shade(cv, m, PAL.white); for (const x of [5, 8, 11]) cv.rect(x, 6, 2, 2, '#3484d4'); },
  // room icons
  r_lobby(cv) { const m = new M(16, 16); for (let y = 2; y < 8; y++) m.rect(8 - (y - 1), y, 2 * (y - 1), 1); shade(cv, m, PAL.red); const b = new M(16, 16); b.rect(3, 8, 10, 7); shade(cv, b, PAL.white); cv.rect(7, 11, 2, 4, '#c97a10'); cv.rect(4, 10, 2, 2, '#5fb0f0'); cv.rect(10, 10, 2, 2, '#5fb0f0'); },
  r_gaming(cv) { const m = new M(16, 16); m.rect(2, 5, 12, 7); m.disc(4, 10, 3); m.disc(12, 10, 3); shade(cv, m, PAL.blue); cv.rect(3, 8, 3, 1, '#ffffff'); cv.rect(4, 7, 1, 3, '#ffffff'); cv.set(11, 7, '#ff5a7a'); cv.set(13, 9, '#ffd23a'); cv.set(11, 9, '#6fd24a'); },
  r_music(cv) { const m = new M(16, 16); m.rect(5, 2, 2, 10); m.rect(12, 1, 2, 10); m.rect(5, 1, 9, 3); m.disc(4, 12, 2.5); m.disc(11, 11, 2.5); shade(cv, m, PAL.pink); },
  r_sky(cv) { cloud(cv, 8, 9, 3.5); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cv.alpha(x, y) && (!cv.alpha(x - 1, y) || !cv.alpha(x + 1, y) || !cv.alpha(x, y - 1) || !cv.alpha(x, y + 1))) cv.set(x, y, '#5b8ec4'); },
};
ICONS.sound.base = ICONS.sound;
function icons() {
  for (const [name, fn] of Object.entries(ICONS)) { const cv = new C(16, 16); fn(cv); cv.save('px-i-' + name.replace('_', '-')); }
  // generic room icons: a coloured chat bubble per colour
  ['blue', 'aqua', 'green', 'gold', 'pink', 'orange'].forEach((p, i) => { const cv = new C(16, 16); const m = new M(16, 16); m.rect(1, 2, 14, 9); m.rect(2, 1, 12, 11); m.rect(3, 11, 3, 2); m.put(3, 13); shade(cv, m, PAL[p]); for (const x of [5, 8, 11]) cv.rect(x, 6, 2, 2, '#ffffff'); cv.save('px-i-r-' + i); });
}

// ================= 6. frames (9-slice) for panes and buttons =================
function frames() {
  // pane: rounded 2-step corner, dark blue line, white inner bevel. 9x9, slice 4.
  const pane = (name, out, inner, fill) => { const cv = new C(9, 9);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
      const cx = Math.min(x, 8 - x), cy = Math.min(y, 8 - y);
      if (cx + cy < 2) continue;                     // cut corner
      if (cx === 0 || cy === 0 || cx + cy === 2) cv.set(x, y, out);
      else if (cx === 1 || cy === 1 || cx + cy === 3) cv.set(x, y, inner);
      else cv.set(x, y, fill);
    }
    cv.save(name); };
  pane('px-frame', '#1d4f8f', '#a8d8ff', '#ffffff');
  pane('px-frame-glass', '#1d4f8f', '#e4f5ff', '#9fd2f4');
  // buttons: 12x12, slice 4: outline, top half light, bottom half deeper (Aero gloss in 2 bands)
  const btn = (name, out, top1, top2, bot1, bot2) => { const cv = new C(12, 12);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const cx = Math.min(x, 11 - x), cy = Math.min(y, 11 - y);
      if (cx + cy < 2) continue;
      if (cx === 0 || cy === 0 || cx + cy === 2) cv.set(x, y, out);
      else cv.set(x, y, y < 3 ? top1 : y < 6 ? top2 : y < 9 ? bot1 : bot2);
    }
    for (let x = 2; x < 10; x++) cv.set(x, 2, '#ffffff');
    cv.save(name); };
  btn('px-btn', '#3c6a9e', '#ffffff', '#eef6fd', '#d3e7f8', '#bcd8f1');
  btn('px-btn-hover', '#1f72b8', '#f0fbff', '#d6f1ff', '#a9dcfb', '#86caf5');
  btn('px-btn-down', '#1a5a96', '#c4e6fb', '#a9d9f7', '#7cc0ee', '#5aa9e3');
  btn('px-btn-green', '#24731a', '#d8ffbd', '#a8ec7a', '#6ccf45', '#4cb22c');
  btn('px-btn-green-hover', '#24731a', '#e6ffd2', '#bcf394', '#80dc58', '#5cc23a');
  // title bar band: 1x16 tile, stepped aqua gradient
  const tb = new C(4, 16); const T = ['#ffffff', '#f2fbff', '#e3f5ff', '#e3f5ff', '#d3eefe', '#d3eefe', '#c2e6fd', '#c2e6fd', '#acdcfb', '#acdcfb', '#9ad3f8', '#9ad3f8', '#8ccbf6', '#8ccbf6', '#7cc2f3', '#5aa9e3'];
  T.forEach((c, y) => cv4(tb, y, c)); tb.save('px-titlebar');
  function cv4(cv, y, c) { for (let x = 0; x < cv.w; x++) cv.set(x, y, c); }
}

// ================= 7. logo for sign-on (32x32 globe in a bubble) =================
function logo() {
  const cv = new C(32, 32); const m = new M(32, 32); m.disc(16, 16, 11); shade(cv, m, PAL.aqua);
  seed = 5; for (const [x, y, r] of [[12, 12, 3], [19, 19, 3.5], [21, 11, 2], [11, 20, 2]]) { const g = new M(32, 32); g.disc(x, y, r); for (let i = 0; i < 1024; i++) if (g.m[i] && m.m[i] && cv.d[i * 4 + 0] !== 0x17) { const x2 = i % 32, y2 = i >> 5; const edge = !m.on(x2 - 1, y2) || !m.on(x2 + 1, y2) || !m.on(x2, y2 - 1) || !m.on(x2, y2 + 1); if (!edge) cv.set(x2, y2, bay(x2, y2) > .7 ? '#8fe36a' : '#4cbf3c'); } }
  bubble(cv, 16, 16, 14.5);
  cv.save('px-logo');
}

function bubbleSprite() { for (const r of [5, 9]) { const cv = new C(2 * r + 3, 2 * r + 3); bubble(cv, r + 1, r + 1, r); cv.save('px-bubble-' + r); } }
if (require.main === module && !process.argv.includes("--emoji")) { bubbleSprite(); wallpaper(); lagoon(); stripSky(); stripReef(); stripMeadow(); cursors(); icons(); frames(); logo(); }

// ================= 8. pixel emoji set (pixel stage 2): 16x16 stickers, sent in chat as :code: =================
// drawn on a 16x16 canvas, then a dark outline is added around whatever was drawn (so shapes stay chunky)
function outline(cv, col) {
  const pts = [];
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (!cv.alpha(x, y) && (cv.alpha(x - 1, y) > 128 || cv.alpha(x + 1, y) > 128 || cv.alpha(x, y - 1) > 128 || cv.alpha(x, y + 1) > 128)) pts.push([x, y]);
  for (const [x, y] of pts) cv.set(x, y, col);
}
const NAVY = '#1b2f55';
const EM = {
  heart(cv) { cv.map(['..ppp...ppp', '.pwwpp.ppppp', 'pwwpppppppppp', 'pwppppppppppp', 'ppppppppppppp', 'ppppppppppppd', '.pppppppppppd', '..pppppppppd', '...pppppppd', '....ppppd', '.....ppd', '......p'], { p: '#ff8fbf', w: '#ffffff', d: '#e85d9a' }, 1, 2); outline(cv, '#9c2c63'); },
  star(cv) { ICONS.star(cv); cv.set(6, 7, NAVY); cv.set(10, 7, NAVY); cv.set(7, 10, NAVY); cv.set(8, 10, NAVY); cv.set(9, 10, NAVY); },
  sparkle(cv) { cv.map(['.......w', '......wyw', '......wyw', '.....wyyyw', 'wwwwwyyyyywwwww', '.wyyyyyyyyyyyw', '..wwwyyyyywww', '.....wyyyw', '......wyw', '......wyw', '.......w', '', '..w', '.wyw', '..w'], { w: '#fff6a8', y: '#ffcf3f' }, 0, 1); },
  bubble(cv) { bubble(cv, 8, 8, 6.5); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 8, y - 8); if (d > 6 && d <= 7) cv.set(x, y, (x - 8) + (y - 8) > 0 ? '#5ad6e8' : '#9fe6f5'); else if (d <= 6 && cv.alpha(x, y) < 200) cv.set(x, y, bay(x, y) > .55 ? '#e6fbff' : '#c9f3ff'); } for (let a = 3.5; a < 4.6; a += .12) cv.set(8 + Math.cos(a) * 4.3, 8 + Math.sin(a) * 4.3, '#ffffff'); cv.set(11, 11, '#ffffff'); outline(cv, '#17708a'); },
  globe(cv) { const m = new M(16, 16); m.disc(7.5, 8, 6.5); shade(cv, m, PAL.aqua); for (const [x, y, r] of [[5, 6, 2.3], [10, 10, 2.6], [10, 4, 1.2], [4, 11, 1.2]]) { const g = new M(16, 16); g.disc(x, y, r); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (g.on(i, j) && m.on(i, j) && m.on(i - 1, j) && m.on(i + 1, j) && m.on(i, j - 1) && m.on(i, j + 1)) cv.set(i, j, bay(i, j) > .7 ? '#8fe36a' : '#4cbf3c'); } cv.set(4, 3, '#ffffff'); cv.set(3, 4, '#ffffff'); },
  drop(cv) { const m = new M(16, 16); m.disc(8, 10, 4.6); for (let y = 1; y < 8; y++) m.rect(8 - Math.floor(y / 2), y, Math.floor(y / 2) * 2 + 1, 1); shade(cv, m, PAL.blue); cv.set(6, 8, '#ffffff'); cv.set(6, 9, '#ffffff'); cv.set(7, 7, '#ffffff'); },
  cloud(cv) { cloud(cv, 8, 9, 3.6); outline(cv, '#5b8ec4'); },
  sun(cv) { for (let a = 0; a < 6.28; a += .785) { cv.set(8 + Math.cos(a) * 6.6, 8 + Math.sin(a) * 6.6, '#ff9a3c'); cv.set(8 + Math.cos(a) * 7.4, 8 + Math.sin(a) * 7.4, '#ffcf3f'); } const m = new M(16, 16); m.disc(8, 8, 4.4); shade(cv, m, PAL.gold); cv.set(6, 8, NAVY); cv.set(10, 8, NAVY); cv.set(7, 10, '#c0552a'); cv.set(8, 10, '#c0552a'); cv.set(9, 10, '#c0552a'); cv.set(5, 9, '#ff8fbf'); cv.set(11, 9, '#ff8fbf'); },
  moon(cv) { const m = new M(16, 16); m.disc(8, 8, 6.2); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 11, y - 5.5) < 5.2) m.put(x, y, 0); shade(cv, m, PAL.gold); cv.set(13, 11, '#fff6a8'); cv.set(14, 2, '#ffffff'); },
  rainbow(cv) { const R = ['#f0604a', '#ff9a3c', '#ffcf3f', '#6fd24a', '#5fb0f0', '#9a7ef4']; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 12.5); if (y <= 12 && d >= 2 && d < 8) cv.set(x, y, R[Math.floor(8 - d)]); } outline(cv, NAVY); const c = new C(16, 16); cloud(c, 3, 12, 2); cloud(c, 12, 12, 2); for (let i = 0; i < 1024; i += 4) if (c.d[i + 3]) cv.d.set(c.d.subarray(i, i + 4), i); },
  daisy(cv) { for (let a = 0; a < 6.28; a += .785) { const m = new M(16, 16); m.disc(8 + Math.cos(a) * 4, 7 + Math.sin(a) * 4, 2.1); shade(cv, m, PAL.white); } const c = new M(16, 16); c.disc(8, 7, 2.2); shade(cv, c, PAL.gold); cv.line(8, 12, 8, 15, '#2f8f2f'); cv.set(9, 14, '#55d07a'); cv.set(10, 13, '#55d07a'); },
  butterfly(cv) { cv.map(['.oo.......oo', 'obbo.....obbo', 'obwbo.k.obwbo', 'obbbbokobbbbo', '.obbbbkbbbbo', '..obbbkbbbo', '..obbokobbo', '.oblbokoblbo', '.obbbo.obbbo', '..ooo...ooo'], { o: '#1458b8', b: '#5fb0f0', w: '#ffffff', l: '#bfe4ff', k: NAVY }, 2, 3); },
  dolphin(cv) { cv.map(['.........bb', '........bbb', '.....bbbbbbbb', 'bb.bbbbbbbbwbb', '.bbbbbbbbbbkbbb', 'bbbhhhhhhhbbbbbb', 'b...hhhhhhhhh', '......bb'], { b: '#4a9cf5', h: '#cdeeff', w: '#ffffff', k: NAVY }, 0, 4); outline(cv, '#1458b8'); },
  goldfish(cv) { cv.map(['.....ffff', '...ffffffff..t', '..ffwffffffftt', '.ffkffffffffttt', '.ffffffllfftt', '..ffffllffftt', '...ffffffff..t', '.....ff'], { f: '#ff8a2a', w: '#ffffff', k: NAVY, l: '#ffc996', t: '#ffb35a' }, 1, 4); outline(cv, '#8f3f0c'); },
  clownfish(cv) { cv.map(['....oossoo', '..ooosssooo..t', '.oowoosssoootk', 'ookoooosssoootk', '.oooooosssoottk', '..ooosssooot.k', '....oossoo'], { o: '#ff8a2a', s: '#ffffff', w: '#ffffff', k: NAVY, t: '#ff8a2a' }, 0, 4); outline(cv, NAVY); },
  jellyfish(cv) { const P = JELLY.violet, m = new M(16, 16); for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { const dx = (i - 7.5) / 6.5, dy = (j - 7) / 6.5; if (dx * dx + dy * dy <= 1) m.put(i, j + 1); } shade(cv, m, P); cv.set(5, 4, '#ffffff'); cv.set(5, 5, '#ffffff'); for (const [tx, len] of [[3, 6], [6, 7], [9, 7], [12, 6]]) for (let k = 0; k < len; k++) cv.set(tx + ((k >> 1) % 2), 9 + k, k % 3 === 2 ? P.t2 : P.t1); cv.set(6, 6, NAVY); cv.set(9, 6, NAVY); },
  slime(cv) { const m = new M(16, 16); m.disc(8, 10, 6.2); m.rect(1, 11, 15, 4); m.disc(8, 4, 1.2); for (let x = 0; x < 16; x++) m.put(x, 15, 0); shade(cv, m, { o: '#16865a', b: '#8ff0c4', hi: '#effff8', sh: '#3fd194' }); cv.rect(5, 9, 1, 2, NAVY); cv.rect(10, 9, 1, 2, NAVY); cv.set(7, 12, NAVY); cv.set(8, 12, NAVY); cv.set(4, 11, '#ff9ac2'); cv.set(11, 11, '#ff9ac2'); cv.set(6, 6, '#ffffff'); },
  cd(cv) { const R = ['#ff9ac2', '#ffd23a', '#8ff0c4', '#7fd6ff', '#c4b0ff']; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7) cv.set(x, y, d < 1.6 ? null : d < 2.8 ? '#a9bdd6' : (Math.atan2(y - 7.5, x - 7.5) + 3.2 + d * .15) % 1.6 < .35 ? R[Math.floor(d) % 5] : bay(x, y) > .5 ? '#e4eef8' : '#cfdced'); } for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) < 1.6) cv.clear(x, y); outline(cv, '#3f5470'); cv.set(4, 4, '#ffffff'); cv.set(5, 3, '#ffffff'); },
  phone(cv) { cv.map(['......a', '......a', '..ppppppppp', '..pwwwwwwwp', '..pwsssssw p', '..pwsssssw', '..pwsssssw', '..pwwwwwwwp', '..ppppppppp', '..pkpkpkpp', '..ppppppppp', '..pkpkpkpp', '..ppppppppp', '...ppppppp'], { p: '#ff8fbf', w: '#ffe0ee', s: '#7fd6ff', k: '#ffffff', a: '#9c2c63' }, 1, 1); for (let y = 4; y < 7; y++) cv.set(10, y, '#ffe0ee'); cv.set(5, 5, '#ffffff'); outline(cv, '#9c2c63'); },
  pc(cv) { cv.map(['ggggggggggggg', 'gsssssssssssg', 'gsbbwbbbbbbsg', 'gsbbbbbbcbbsg', 'gsbbbbbcccbsg', 'gsbbbbbbbbbsg', 'gsssssssssssg', 'ggggggggggggg', 'gggggggggglgg', '....ggggg', '..ggggggggg', '.kkkkkkkkkkk'], { g: '#e4eaf2', s: '#9fb2c8', b: '#5fb0f0', w: '#ffffff', c: '#ffffff', l: '#6fd24a', k: '#a9bdd6' }, 1, 2); outline(cv, '#3f5470'); },
  gamepad(cv) { const m = new M(16, 16); m.rect(2, 5, 12, 6); m.disc(4, 10, 3); m.disc(11, 10, 3); shade(cv, m, PAL.aqua); cv.rect(3, 8, 3, 1, '#ffffff'); cv.rect(4, 7, 1, 3, '#ffffff'); cv.set(11, 7, '#ff5a7a'); cv.set(12, 8, '#ffd23a'); cv.set(10, 8, '#6fd24a'); cv.set(11, 9, '#5fb0f0'); },
  note(cv) { ICONS.r_music(cv); },
  gem(cv) { cv.map(['...hhhhhhhh', '..hwhhbhhhbh', '.hwhhbbbhhbbh', 'hhhhbbbbhbbbbh', '.bbbbbbbbbbbb', '..bbbbbbbbbs', '...bbbbbbbs', '....bbbbbs', '.....bbbs', '......bs'], { h: '#bff3ff', w: '#ffffff', b: '#5ad6e8', s: '#2aa8c4' }, 1, 3); outline(cv, '#17708a'); },
  cherry(cv) { cv.line(9, 2, 5, 8, '#2f8f2f'); cv.line(9, 2, 11, 9, '#2f8f2f'); cv.rect(9, 1, 3, 2, '#55d07a'); for (const [x, y] of [[5, 10.5], [11, 11]]) { const m = new M(16, 16); m.disc(x, y, 3.2); shade(cv, m, PAL.red); cv.set(x - 1, y - 1.5, '#ffffff'); } },
  kitty(cv) { const m = new M(16, 16); m.disc(8, 9, 6); for (let y = 0; y < 6; y++) { m.rect(2, 2 + y, 1 + Math.floor(y * .8), 1); m.rect(14 - Math.floor(y * .8), 2 + y, 1 + Math.floor(y * .8), 1); } m.rect(2, 3, 2, 5); m.rect(12, 3, 2, 5); shade(cv, m, PAL.white); cv.set(3, 4, '#ff9ac2'); cv.set(12, 4, '#ff9ac2'); cv.rect(5, 8, 1, 2, NAVY); cv.rect(10, 8, 1, 2, NAVY); cv.set(7, 10, '#ff8fbf'); cv.set(8, 10, '#ff8fbf'); cv.set(7, 11, NAVY); cv.set(8, 11, NAVY); cv.set(3, 11, '#ffc6d8'); cv.set(12, 11, '#ffc6d8'); cv.map(['rr.rr', 'rrkrr', 'r...r'], { r: '#f0604a', k: '#8a1c12' }, 10, 0); },
  swan(cv) { cv.map(['.....oo', '....owwb', '....owk', '.....ww', '......w', '......w', '.....ww', '....ww..ww', '...wwwwwwwww', '.wwwlwwwwwwwww', 'wwwwlllwwwwwww', '.wwwwwlllwwww', '..wwwwwwwwww', '....ssssss'], { w: '#ffffff', o: '#ff9a3c', b: '#ff9a3c', k: NAVY, l: '#dbe8f6', s: '#7fd6ff' }, 1, 1); outline(cv, '#4a6a92'); },
  penguin(cv) { const m = new M(16, 16); m.disc(8, 6, 4.6); m.disc(8, 10.5, 5.2); shade(cv, m, { o: '#13234a', b: '#2a4a8a', hi: '#5a7cc4', sh: '#1c3570' }); const b = new M(16, 16); b.disc(8, 11, 3.6); b.disc(8, 6.5, 2.8); shade(cv, b, PAL.white); cv.set(7, 5, NAVY); cv.set(10, 5, NAVY); cv.rect(8, 7, 2, 1, '#ff9a3c'); cv.rect(5, 15, 3, 1, '#ff9a3c'); cv.rect(9, 15, 3, 1, '#ff9a3c'); cv.set(6, 8, '#ff9ac2'); cv.set(11, 8, '#ff9ac2'); },
};
const EMOJI_CODES = Object.keys(EM);
function emojis() {
  for (const k of EMOJI_CODES) { const cv = new C(16, 16); EM[k](cv); cv.save('px-e-' + k); }
  // contact sheet for checking (not served to anyone; tools/ output)
  const S = 4, cols = 9, sh = new C(cols * 18 * S, Math.ceil(EMOJI_CODES.length / cols) * 18 * S);
  sh.rect(0, 0, sh.w, sh.h, '#e8f4ff');
  EMOJI_CODES.forEach((k, n) => { const cv = new C(16, 16); EM[k](cv); const ox = (n % cols) * 18 * S + S, oy = Math.floor(n / cols) * 18 * S + S;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (cv.d[i + 3]) { const c = '#' + [0, 1, 2].map(q => cv.d[i + q].toString(16).padStart(2, '0')).join(''); sh.rect(ox + x * S, oy + y * S, S, S, c); } } });
  fs.writeFileSync(path.join(__dirname, 'emoji-sheet.png'), png(sh));
}
if (require.main === module) emojis();
module.exports = { C, M, shade, png, hex, bay, gradient, cloud, bubble, outline, PAL, NAVY, ICONS, EM, rnd: () => rnd(), setSeed: v => { seed = v; }, OUT };
