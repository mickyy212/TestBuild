// Pixel icons for the common Star Colonies emoji (pixel stage 5).
// Every icon is drawn from code with the helpers in pixel-art.js: no outside images are copied.
// Run: node tools/pixel-icons.js  -> writes public/art/px-ic-<name>.png and tools/icon-sheet.png (contact sheet, not served)
// The emoji -> name map is ICON_MAP below; public/pixel.js has the same map (AeroPixel.ICONS) and must match.
'use strict';
const fs = require('fs'), path = require('path');
const { C, M, shade, png, bay, cloud, outline, PAL, NAVY, ICONS, EM } = require('./pixel-art.js');

const P = {
  ...PAL,
  brown: { o: '#4f2c10', b: '#b8743a', hi: '#e8b27a', sh: '#8a5226' },
  stone: { o: '#3c4452', b: '#8f9aab', hi: '#d4dbe6', sh: '#6b7688' },
  violet: { o: '#3f2390', b: '#9a7ef4', hi: '#e2d8ff', sh: '#7258d8' },
  navy: { o: '#13234a', b: '#2f4f8f', hi: '#6f8fd0', sh: '#1f3a72' },
  mint: { o: '#16865a', b: '#8ff0c4', hi: '#effff8', sh: '#3fd194' },
  skin: { o: '#8a4f1c', b: '#ffc98a', hi: '#ffe8c8', sh: '#e8a35a' },
  steel: { o: '#2f3e55', b: '#c9d5e4', hi: '#ffffff', sh: '#93a5bd' },
};
const mk = fn => { const m = new M(16, 16); fn(m); return m; };
const sh = (cv, pal, fn) => shade(cv, mk(fn), pal);
const poly = (m, pts) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y + .5) !== (yj > y + .5) && x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi) c = !c; } if (c) m.put(x, y); } };
const ring = (cv, cx, cy, r, col, a0 = 0, a1 = 6.29) => { for (let a = a0; a <= a1; a += .06) cv.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, col); };
const starMask = (m, cx, cy, r0, r1, n = 5) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = Math.atan2(y - cy, x - cx) + Math.PI / 2, r = Math.hypot(x - cx, y - cy), k = Math.cos(n * a) * .5 + .5; if (r < r0 + k * (r1 - r0)) m.put(x, y); } };

const IC = {
  // ---- resources ----
  carrot(cv) { sh(cv, P.orange, m => poly(m, [[5, 5], [13, 3], [3, 15]])); for (const [x, y] of [[7, 7], [6, 10], [9, 6]]) cv.line(x, y, x + 1, y + 1, '#8f3f0c'); sh(cv, P.green, m => { m.line(11, 4, 12, 0, 2); m.line(11, 4, 15, 2, 2); m.line(11, 4, 15, 6, 2); }); },
  bolt(cv) { sh(cv, P.gold, m => poly(m, [[9, 0], [3, 9], [7.5, 9], [5, 16], [13, 6], [8.5, 6], [11, 0]])); },
  nut(cv) { sh(cv, P.steel, m => { poly(m, [[2, 1], [14, 1], [15, 4], [14, 7], [2, 7], [1, 4]]); m.rect(5, 7, 6, 9); }); cv.rect(5, 3, 6, 1, '#93a5bd'); cv.rect(8, 1, 1, 6, '#93a5bd'); for (let y = 8; y < 15; y += 2) cv.line(5, y + 1, 10, y, '#2f3e55'); },
  rock(cv) { sh(cv, P.stone, m => poly(m, [[1, 13], [2, 8], [5, 4], [9, 3], [13, 5], [15, 10], [14, 14], [3, 15]])); cv.line(6, 7, 8, 10, '#6b7688'); cv.line(10, 6, 11, 9, '#6b7688'); cv.set(5, 6, '#ffffff'); },
  gem(cv) { EM.gem(cv); },
  diamond(cv) { sh(cv, P.blue, m => poly(m, [[8, 0], [16, 8], [8, 16], [0, 8]])); cv.line(4, 7, 7, 4, '#ffffff'); cv.set(8, 2, '#c9ecff'); },
  sparkle(cv) { EM.sparkle(cv); },
  alien(cv) { cv.map(['..g.......g', '...g.....g', '..ggggggggg', '.gggkgggkggg', 'gggggggggggggg', 'g.ggggggggggg.g', 'g.g.......g.g', '...gg...gg'], { g: '#7fe05a', k: NAVY }, 1, 3); outline(cv, '#256e16'); cv.set(4, 6, '#d6ffb8'); },
  flask(cv) { sh(cv, P.white, m => { m.rect(6, 1, 4, 6); poly(m, [[6, 6], [10, 6], [15, 15], [1, 15]]); }); for (let y = 9; y < 15; y++) for (let x = 0; x < 16; x++) if (cv.alpha(x, y) && cv.d[(y * 16 + x) * 4] > 200 && x > 1 && x < 14) cv.set(x, y, bay(x, y) > .8 ? '#d4fbff' : '#5ad6e8'); cv.rect(5, 0, 6, 1, '#4a6a92'); cv.set(6, 11, '#ffffff'); cv.set(9, 13, '#ffffff'); },
  // ---- nature ----
  sprout(cv) { cv.rect(7, 8, 2, 7, '#2f8f2f'); sh(cv, P.green, m => { m.disc(4.5, 6, 3.2); m.disc(11.5, 5, 3.4); }); sh(cv, P.brown, m => m.rect(3, 14, 10, 2)); },
  leaf(cv) { sh(cv, P.green, m => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const u = (x + y) / 2 - 1, v = (x - y) / 2; if (u > 0 && u < 13 && Math.abs(v) < Math.sin(u / 13 * Math.PI) * 3.6) m.put(x, 15 - y); } }); cv.line(2, 13, 12, 3, '#256e16'); },
  wheat(cv) { cv.line(8, 15, 8, 3, '#c08a2a'); cv.line(4, 15, 8, 11, '#c08a2a'); cv.line(12, 15, 8, 11, '#c08a2a'); for (let k = 0; k < 4; k++) { sh(cv, P.gold, m => { m.disc(6.4, 3 + k * 2.4, 1.3); }); sh(cv, P.gold, m => { m.disc(9.6, 3 + k * 2.4, 1.3); }); } sh(cv, P.gold, m => m.disc(8, 1.5, 1.2)); },
  blossom(cv) { for (let a = -1.57; a < 4.7; a += 1.2566) sh(cv, P.pink, m => m.disc(8 + Math.cos(a) * 3.8, 8 + Math.sin(a) * 3.8, 3)); sh(cv, P.gold, m => m.disc(8, 8, 1.8)); },
  mushroom(cv) { sh(cv, P.white, m => m.rect(6, 8, 4, 7)); sh(cv, P.red, m => { m.disc(8, 8, 7); for (let y = 8; y < 16; y++) m.rect(0, y, 16, 1, 0); }); for (const [x, y] of [[5, 4], [10, 3], [12, 6], [3, 7]]) cv.rect(x, y, 2, 2, '#ffffff'); },
  // ChrisChat stage 36: crops that had no pixel icon (showed blank in the farming tab)
  moonberry(cv) { sh(cv, P.green, m => poly(m, [[8, 1], [12, 0], [10, 3]])); cv.line(8, 2, 8, 4, '#256e16'); for (const [x, y] of [[8, 6], [4.5, 11], [11.5, 11]]) sh(cv, P.violet, m => m.disc(x, y, 3.3)); for (const [x, y] of [[7, 5], [3, 10], [10, 10]]) cv.set(x, y, '#ffffff'); },
  corn(cv) { sh(cv, P.gold, m => { m.disc(8, 4, 3); m.rect(5, 4, 7, 7); m.disc(8, 11, 3); }); for (let y = 3; y <= 12; y += 2) cv.line(6, y, 10, y, '#c99a12'); cv.line(8, 2, 8, 13, '#c99a12'); sh(cv, P.green, m => { poly(m, [[2, 6], [7, 15], [4, 15]]); poly(m, [[14, 6], [9, 15], [12, 15]]); }); },
  melon(cv) { sh(cv, P.mint, m => m.disc(8, 9, 6.4)); for (const x of [5, 8, 11]) cv.line(x, 4, x, 14, '#3fd194'); cv.line(8, 1, 8, 3, '#6b4a1c'); sh(cv, P.green, m => poly(m, [[8, 2], [12, 1], [11, 4]])); cv.set(5, 6, '#ffffff'); cv.set(6, 5, '#ffffff'); },
  basket(cv) { for (let a = 3.3; a <= 6.1; a += .06) { cv.set(8 + Math.cos(a) * 5, 8 + Math.sin(a) * 6, '#8a5226'); cv.set(8 + Math.cos(a) * 4, 8 + Math.sin(a) * 5, '#e8b27a'); } sh(cv, P.brown, m => poly(m, [[1, 7], [15, 7], [13, 15], [3, 15]])); for (let y = 9; y < 15; y += 2) for (let x = 3; x < 14; x++) if ((x + y) % 4 === 0) cv.set(x, y, '#e8b27a'); sh(cv, P.red, m => m.disc(6, 6, 1.8)); sh(cv, P.green, m => m.disc(10, 6, 1.8)); },
  // ---- homes and buildings ----
  house(cv) { sh(cv, P.white, m => m.rect(3, 8, 10, 7)); sh(cv, P.red, m => poly(m, [[0, 9], [8, 1], [16, 9]])); cv.rect(7, 11, 2, 4, '#b8743a'); cv.rect(4, 10, 2, 2, '#5fb0f0'); cv.rect(10, 10, 2, 2, '#5fb0f0'); },
  houses(cv) { sh(cv, P.white, m => m.rect(1, 9, 7, 6)); sh(cv, P.blue, m => poly(m, [[0, 10], [4.5, 5], [9, 10]])); sh(cv, P.white, m => m.rect(8, 7, 7, 8)); sh(cv, P.red, m => poly(m, [[7, 8], [11.5, 2], [16, 8]])); cv.rect(3, 11, 2, 4, '#b8743a'); cv.rect(10, 10, 2, 2, '#5fb0f0'); cv.rect(11, 13, 2, 2, '#b8743a'); },
  homegarden(cv) { sh(cv, P.white, m => m.rect(4, 7, 9, 6)); sh(cv, P.orange, m => poly(m, [[2, 8], [8.5, 1], [15, 8]])); cv.rect(7, 9, 2, 4, '#b8743a'); cv.rect(10, 9, 2, 2, '#5fb0f0'); sh(cv, P.green, m => { m.rect(0, 13, 16, 3); m.disc(2, 11, 2.2); m.disc(14, 12, 1.8); }); cv.set(4, 14, '#ff8fbf'); cv.set(11, 14, '#ffcf3f'); },
  crane(cv) { cv.rect(4, 2, 2, 13, '#e3a224'); for (let y = 3; y < 15; y += 2) cv.set(4 + (y % 4 === 1), y, '#8a5a10'); cv.rect(1, 2, 15, 2, '#ffcf3f'); cv.rect(1, 3, 15, 1, '#e3a224'); cv.line(13, 4, 13, 9, '#3f5470'); sh(cv, P.grey, m => m.rect(11, 9, 5, 3)); sh(cv, P.grey, m => m.rect(1, 13, 9, 3)); },
  lantern(cv) { cv.rect(7, 0, 2, 2, '#3f5470'); sh(cv, P.red, m => { m.disc(8, 8, 5.6); m.rect(4, 3, 8, 11); for (let y = 0; y < 16; y++) if (y < 3 || y > 13) m.rect(0, y, 16, 1, 0); }); for (const y of [6, 9]) for (let x = 4; x < 13; x++) if (cv.alpha(x, y)) cv.set(x, y, '#ffc6b8'); cv.rect(5, 2, 6, 1, '#8a5a10'); cv.rect(5, 14, 6, 1, '#8a5a10'); cv.set(8, 15, '#ffcf3f'); },
  postbox(cv) { sh(cv, P.red, m => { m.rect(3, 4, 10, 9); m.disc(8, 5, 5); for (let y = 0; y < 2; y++) m.rect(0, y, 16, 1, 0); }); cv.rect(5, 6, 6, 1, NAVY); cv.rect(7, 13, 2, 3, '#3f5470'); cv.rect(5, 9, 6, 2, '#ffe0b0'); },
  // ---- tools ----
  pick(cv) { cv.line(3, 14, 11, 6, '#8a5226', 2); for (let a = 3.6; a <= 5.9; a += .05) { cv.set(9 + Math.cos(a + .8) * 7, 9 + Math.sin(a + .8) * 7, '#3f5470'); cv.set(9 + Math.cos(a + .8) * 6, 9 + Math.sin(a + .8) * 6, '#c9d5e4'); } },
  hammer(cv) { cv.line(4, 15, 10, 6, '#8a5226', 2); cv.line(5, 15, 11, 6, '#b8743a'); sh(cv, P.steel, m => poly(m, [[3, 4], [9, 0], [15, 6], [14, 8], [12, 7], [8, 9]])); cv.set(8, 2, '#ffffff'); },
  wrench(cv) { sh(cv, P.steel, m => { m.line(3, 13, 10, 6, 3); m.disc(11, 5, 4); }); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 13, y - 3) < 2.4) cv.clear(x, y); },
  telescope(cv) { sh(cv, P.blue, m => { m.line(2, 10, 12, 4, 4); }); sh(cv, P.gold, m => m.line(12, 4, 14, 3, 4)); cv.line(7, 9, 4, 15, '#3f5470'); cv.line(7, 9, 10, 15, '#3f5470'); },
  microscope(cv) { sh(cv, P.grey, m => { m.rect(3, 13, 11, 2); m.rect(10, 4, 3, 10); }); sh(cv, P.blue, m => m.line(5, 2, 8, 8, 3)); cv.rect(4, 10, 7, 1, '#3f5470'); cv.set(8, 9, '#5ad6e8'); },
  scroll(cv) { sh(cv, P.white, m => m.rect(3, 2, 10, 12)); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cv.alpha(x, y) && x > 3 && x < 12) cv.set(x, y, '#fff3d6'); sh(cv, P.brown, m => { m.rect(1, 1, 14, 3); m.rect(1, 12, 14, 3); }); for (const y of [6, 8, 10]) cv.rect(5, y, 6, 1, '#c08a2a'); },
  book(cv) { sh(cv, P.blue, m => m.rect(1, 2, 14, 13)); cv.rect(7, 2, 2, 13, '#1b4f99'); for (let y = 4; y < 13; y++) { cv.rect(2, y, 5, 1, '#ffffff'); cv.rect(9, y, 5, 1, '#ffffff'); } for (const y of [5, 7, 9]) { cv.rect(3, y, 3, 1, '#a9bdd6'); cv.rect(10, y, 3, 1, '#a9bdd6'); } },
  map(cv) { sh(cv, P.white, m => poly(m, [[0, 3], [5, 1], [11, 3], [16, 1], [16, 13], [11, 15], [5, 13], [0, 15]])); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cv.alpha(x, y) && cv.d[(y * 16 + x) * 4 + 2] > 200 && x > 0 && x < 15) cv.set(x, y, x < 5 || x > 10 ? '#fff3d6' : '#f1e1b8'); cv.line(3, 11, 7, 7, '#e85d9a'); cv.line(7, 7, 11, 9, '#e85d9a'); cv.set(12, 6, '#f0604a'); cv.set(13, 5, '#f0604a'); cv.set(12, 5, '#f0604a'); cv.set(13, 6, '#f0604a'); sh(cv, P.green, m => m.disc(4, 5, 1.4)); },
  compass(cv) { sh(cv, P.gold, m => m.disc(8, 8, 7)); sh(cv, P.white, m => m.disc(8, 8, 5)); sh(cv, P.red, m => poly(m, [[8, 3], [10, 8], [6, 8]])); sh(cv, P.grey, m => poly(m, [[6, 8], [10, 8], [8, 13]])); },
  stopwatch(cv) { cv.rect(7, 0, 2, 2, '#3f5470'); sh(cv, P.steel, m => m.disc(8, 9, 6.4)); sh(cv, P.white, m => m.disc(8, 9, 4.6)); cv.line(8, 9, 8, 5, NAVY); cv.line(8, 9, 10, 10, '#f0604a'); cv.set(12, 3, '#3f5470'); cv.set(13, 4, '#3f5470'); },
  palette(cv) { sh(cv, P.brown, m => { m.disc(8, 8, 7); }); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 11, y - 11) < 2.2) cv.clear(x, y); for (const [x, y, c] of [[4, 6, PAL.red], [7, 3, PAL.gold], [11, 5, PAL.blue], [5, 10, PAL.green], [10, 8, PAL.pink]]) sh(cv, c, m => m.disc(x, y, 1.4)); },
  // ---- space ----
  rocket(cv) { ICONS.rocket(cv); },
  ufo(cv) { sh(cv, P.aqua, m => m.disc(8, 6, 3.6)); for (let y = 6; y < 16; y++) for (let x = 0; x < 16; x++) if (y > 7 && Math.hypot(x - 8, y - 6) < 4) cv.clear(x, y); sh(cv, P.grey, m => { for (let y = 7; y < 12; y++) for (let x = 0; x < 16; x++) if (((x - 8) / 7.6) ** 2 + ((y - 9) / 2.4) ** 2 <= 1) m.put(x, y); }); for (const x of [3, 6, 10, 13]) cv.set(x, 9, '#ffcf3f'); cv.set(7, 4, '#ffffff'); for (let y = 12; y < 16; y++) for (let x = 8 - (y - 11); x <= 8 + (y - 11); x++) cv.set(x, y, '#b8ffb0', 110); },
  satellite(cv) { sh(cv, P.blue, m => { m.rect(0, 5, 5, 6); m.rect(11, 5, 5, 6); }); for (const x of [2, 13]) cv.rect(x, 5, 1, 6, '#1b4f99'); cv.rect(5, 7, 6, 2, '#3f5470'); sh(cv, P.gold, m => m.rect(6, 5, 4, 6)); cv.line(8, 5, 8, 2, '#3f5470'); cv.set(8, 1, '#f0604a'); },
  planet(cv) { ICONS.galaxy(cv); },
  globe(cv) { EM.globe(cv); },
  galaxy(cv) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dx = x - 7.5, dy = (y - 7.5) * 1.15, r = Math.hypot(dx, dy); if (r > 7.6) continue; const a = Math.atan2(dy, dx) - r * .55, arm = Math.cos(2 * a); if (r < 1.6) cv.set(x, y, '#ffffff'); else if (arm > .35) cv.set(x, y, r < 4 ? '#e2d8ff' : '#9a7ef4'); else if (arm > -.2 && bay(x, y) > .5) cv.set(x, y, '#5258c8'); } cv.set(2, 2, '#ffffff'); cv.set(14, 13, '#ffffff'); },
  hole(cv) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const e = ((x - 7.5) / 7.5) ** 2 + ((y - 9) / 4.5) ** 2; if (e <= 1) cv.set(x, y, e > .7 ? '#3f2390' : e > .4 ? '#1d1240' : '#07051a'); } ring(cv, 7.5, 9, 7, '#9a7ef4', 3.3, 6.1); },
  target(cv) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7.4) cv.set(x, y, Math.floor(d / 1.6) % 2 ? '#ffffff' : '#f0604a'); } outline(cv, '#8a1c12'); },
  // ---- stars, light, magic ----
  star(cv) { ICONS.star(cv); },
  glowstar(cv) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 8, y - 8.5) < 8) cv.set(x, y, '#fff3b8', 90); const m = new M(16, 16); starMask(m, 8, 8.5, 2.6, 6.2); shade(cv, m, PAL.gold); cv.set(8, 6, '#ffffff'); cv.set(7, 7, '#ffffff'); },
  bright(cv) { for (let a = 0; a < 6.28; a += .785) cv.line(8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, 8 + Math.cos(a) * 7.4, 8 + Math.sin(a) * 7.4, '#ff9a3c'); sh(cv, P.gold, m => m.disc(8, 8, 3.6)); cv.set(7, 6, '#ffffff'); },
  crystalball(cv) { sh(cv, P.violet, m => m.disc(8, 7, 6)); cv.set(5, 4, '#ffffff'); cv.set(6, 3, '#ffffff'); cv.set(5, 5, '#e2d8ff'); cv.set(10, 9, '#ff8fd8'); cv.set(9, 7, '#ffffff'); sh(cv, P.brown, m => poly(m, [[3, 16], [5, 12], [11, 12], [13, 16]])); },
  bubbles(cv) { const b = (x, y, r) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const d = Math.hypot(i - x, j - y); if (d <= r && d > r - 1.1) cv.set(i, j, (i - x) + (j - y) > 0 ? '#2aa8c4' : '#5ad6e8'); else if (d <= r - 1.1) cv.set(i, j, '#d4fbff', 150); } cv.set(x - r * .45, y - r * .45, '#ffffff'); }; b(6, 10, 5); b(12, 4, 3.4); b(13, 12, 2.2); },
  drop(cv) { EM.drop(cv); },
  rainbow(cv) { EM.rainbow(cv); },
  boom(cv) { const m = new M(16, 16); starMask(m, 8, 8, 3.4, 7.6, 8); shade(cv, m, PAL.orange); const c = new M(16, 16); starMask(c, 8, 8, 1.6, 4, 8); shade(cv, c, PAL.gold); cv.set(8, 8, '#ffffff'); },
  // ---- defense + danger ----
  shield(cv) { sh(cv, P.blue, m => { m.rect(2, 1, 12, 7); for (let y = 8; y < 16; y++) { const hw = 6 * Math.sqrt(1 - ((y - 7.5) / 8.4) ** 2); m.rect(Math.round(8 - hw), y, Math.round(hw * 2), 1); } }); sh(cv, P.white, m => { m.rect(7, 3, 2, 10); m.rect(4, 6, 8, 2); }); },
  siren(cv) { sh(cv, P.red, m => { m.disc(8, 8, 5); m.rect(3, 8, 10, 5); for (let y = 0; y < 3; y++) m.rect(0, y, 16, 1, 0); }); cv.set(6, 6, '#ffffff'); cv.set(6, 7, '#ffc6b8'); sh(cv, P.grey, m => m.rect(1, 13, 14, 3)); for (const [x0, y0, x1, y1] of [[1, 4, 2, 5], [14, 4, 13, 5], [8, 0, 8, 1]]) cv.line(x0, y0, x1, y1, '#ffcf3f'); },
  skull(cv) { sh(cv, P.white, m => { m.disc(8, 6.5, 6); m.rect(4, 10, 8, 4); }); cv.rect(4, 6, 3, 3, NAVY); cv.rect(9, 6, 3, 3, NAVY); cv.set(8, 9, NAVY); cv.set(7, 10, NAVY); for (const x of [5, 7, 9, 11]) cv.set(x, 13, '#4a6a92'); },
  robot(cv) { cv.line(8, 0, 8, 2, '#3f5470'); cv.set(8, 0, '#f0604a'); sh(cv, P.steel, m => { m.rect(2, 3, 12, 10); m.rect(0, 6, 2, 4); m.rect(14, 6, 2, 4); }); sh(cv, P.aqua, m => { m.rect(4, 6, 3, 3); m.rect(9, 6, 3, 3); }); cv.rect(5, 11, 6, 1, '#2f3e55'); for (const x of [6, 8, 10]) cv.set(x, 11, '#c9d5e4'); },
  museum(cv) { sh(cv, P.white, m => { for (let y = 0; y < 5; y++) m.rect(8 - y * 2 + (y ? 0 : 0) - 1, 1 + y, y * 4 + 2 > 16 ? 16 : y * 4 + 2, 1); m.rect(1, 13, 14, 2); for (const x of [2, 7, 12]) m.rect(x, 6, 2, 7); }); cv.rect(1, 5, 14, 1, '#e3a224'); cv.rect(7, 3, 2, 1, '#e3a224'); },
  // ---- flags, awards, gifts ----
  whiteflag(cv) { cv.rect(2, 1, 2, 15, '#8a5226'); sh(cv, P.white, m => { for (let x = 4; x < 15; x++) { const o = Math.round(Math.sin(x / 2.2) * 1); m.rect(x, 2 + o, 1, 8); } }); },
  redflag(cv) { cv.rect(2, 1, 2, 15, '#3f5470'); sh(cv, P.red, m => poly(m, [[4, 1], [15, 4], [4, 9]])); },
  medal(cv) { sh(cv, P.blue, m => { poly(m, [[2, 0], [6, 0], [9, 7], [5, 7]]); }); sh(cv, P.red, m => poly(m, [[10, 0], [14, 0], [11, 7], [7, 7]])); sh(cv, P.gold, m => m.disc(8, 11, 4.6)); cv.rect(8, 9, 1, 5, '#8a5a10'); cv.set(7, 10, '#8a5a10'); },
  trophy(cv) { sh(cv, P.gold, m => { m.rect(3, 1, 10, 4); m.disc(8, 5, 5); for (let y = 10; y < 16; y++) m.rect(0, y, 16, 1, 0); m.rect(7, 9, 2, 3); m.rect(4, 12, 8, 3); }); ring(cv, 3, 4.5, 2.4, '#e3a224', 1.6, 4.7); ring(cv, 13, 4.5, 2.4, '#e3a224', -1.6, 1.6); cv.set(5, 3, '#ffffff'); },
  gift(cv) { sh(cv, P.pink, m => { m.rect(1, 6, 14, 3); m.rect(2, 9, 12, 7); }); cv.rect(7, 6, 2, 10, '#ffcf3f'); cv.rect(1, 7, 14, 1, '#ffcf3f'); sh(cv, P.gold, m => { m.disc(5, 4, 2.2); m.disc(11, 4, 2.2); }); },
  sparkheart(cv) { EM.heart(cv); for (const [x, y] of [[13, 1], [1, 12], [14, 12]]) { cv.set(x, y, '#ffcf3f'); cv.set(x - 1, y, '#fff6a8'); cv.set(x + 1, y, '#fff6a8'); cv.set(x, y - 1, '#fff6a8'); cv.set(x, y + 1, '#fff6a8'); } },
  heart(cv) { EM.heart(cv); },
  tophat(cv) { sh(cv, P.navy, m => { m.rect(4, 1, 8, 11); m.rect(0, 11, 16, 3); }); cv.rect(4, 8, 8, 2, '#f0604a'); },
  bags(cv) { ICONS.shop(cv); },
  box(cv) { sh(cv, P.brown, m => poly(m, [[1, 5], [8, 2], [15, 5], [15, 13], [8, 16], [1, 13]])); cv.line(1, 5, 8, 8, '#4f2c10'); cv.line(15, 5, 8, 8, '#4f2c10'); cv.line(8, 8, 8, 15, '#4f2c10'); cv.line(4, 4, 11, 7, '#e8b27a'); },
  // ---- hands ----
  wave(cv) { sh(cv, P.skin, m => { m.rect(3, 7, 9, 8); for (const [x, t] of [[3, 3], [5, 1], [7, 1], [9, 2]]) m.rect(x, t, 2, 8); m.line(11, 11, 14, 7, 2); }); for (const x of [5, 7, 9]) cv.line(x, 3, x, 7, '#e8a35a'); cv.set(14, 2, '#5fb0f0'); cv.set(15, 4, '#5fb0f0'); cv.set(1, 2, '#5fb0f0'); },
  handshake(cv) { sh(cv, P.blue, m => m.rect(0, 5, 4, 7)); sh(cv, P.pink, m => m.rect(12, 5, 4, 7)); sh(cv, P.skin, m => { m.rect(3, 6, 10, 5); m.disc(8, 8.5, 3); }); for (const x of [6, 8, 10]) cv.line(x, 6, x, 9, '#e8a35a'); cv.line(4, 11, 12, 11, '#8a4f1c'); cv.set(7, 3, '#ffcf3f'); cv.set(9, 2, '#ffcf3f'); },
  // ---- colony roles ----
  factory(cv) { sh(cv, P.brown, m => { m.rect(2, 2, 3, 9); m.rect(6, 4, 3, 7); }); sh(cv, P.steel, m => m.rect(0, 8, 16, 8)); for (const x of [2, 7, 12]) cv.rect(x, 11, 2, 2, '#ffcf3f'); cv.set(4, 0, '#93a5bd'); cv.set(5, 1, '#93a5bd'); },
  castle(cv) { sh(cv, P.steel, m => { m.rect(1, 5, 14, 11); for (const x of [0, 6, 12]) m.rect(x, 2, 4, 5); }); cv.rect(6, 10, 4, 6, '#3f2a16'); cv.rect(3, 9, 1, 3, '#3f5470'); cv.rect(12, 9, 1, 3, '#3f5470'); },
  can(cv) { sh(cv, P.steel, m => m.rect(3, 1, 10, 14)); cv.rect(4, 5, 8, 6, '#e9573a'); cv.rect(6, 7, 4, 2, '#fff3e0'); },
  swords(cv) { for (const [x0, x1] of [[2, 13], [13, 2]]) { cv.line(x0, 2, x1, 13, '#3f5470', 2); cv.line(x0, 2, x1, 13, '#d4dbe6'); } cv.rect(3, 11, 3, 3, '#b8743a'); cv.rect(10, 11, 3, 3, '#b8743a'); cv.line(2, 10, 6, 14, '#ffcf3f'); cv.line(13, 10, 9, 14, '#ffcf3f'); },
  temple(cv) { sh(cv, P.stone, m => { poly(m, [[1, 5], [8, 1], [15, 5]]); m.rect(1, 5, 14, 2); m.rect(1, 13, 14, 3); for (const x of [2, 6, 9, 13]) m.rect(x, 7, 2, 6); }); },
  dish(cv) { // a satellite dish seen from the side: bowl up to the right, mast and foot below
    cv.line(7, 10, 7, 13, '#3f5470', 2); sh(cv, P.steel, m => m.rect(3, 13, 9, 3));
    sh(cv, P.steel, m => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 9, y - 4) < 8 && y - 4 > x - 9 - 1) m.put(x, y); for (let y = 12; y < 16; y++) m.rect(0, y, 16, 1, 0); });
    cv.line(7, 6, 11, 2, '#3f5470'); cv.rect(11, 1, 2, 2, '#f0604a'); cv.set(14, 0, '#9a7ef4'); cv.set(15, 2, '#9a7ef4'); cv.set(15, 1, '#9a7ef4'); },
  kingcrown(cv) { sh(cv, P.gold, m => { m.rect(2, 8, 12, 6); poly(m, [[2, 8], [2, 2], [5, 6], [8, 1], [11, 6], [14, 2], [14, 8]]); }); cv.set(8, 10, '#ff4d6a'); cv.set(4, 11, '#5fb0f0'); cv.set(11, 11, '#5fb0f0'); },
  shootstar(cv) { for (let d = 0; d < 9; d++) cv.line(2 + d, 13 - d, 3 + d, 13 - d, d < 4 ? '#c8b4ff' : '#9a7ef4'); sh(cv, P.gold, m => starMask(m, 11, 5, 2, 4.5)); },
  // ---- month, meals, pets ----
  flame(cv) { cv.map(['.......r', '......rr', '......rrr', '..r..rrrr', '..rr.rrrrr', '.rrrrroorrr', '.rrrrooorrr', 'rrrroooorrr.r', 'rrroooooorrrr', 'rrrooyyooorrr', 'rrrooyyyoorrr', '.rrooyyyoorr', '.rrroyyyorrr', '..rrryyrrr'], { r: '#f0604a', o: '#ff9a3c', y: '#fff0a0' }, 1, 1); outline(cv, '#8a1c12'); },
  calendar(cv) { sh(cv, P.white, m => m.rect(1, 2, 14, 13)); cv.rect(1, 2, 14, 4, '#e9573a'); cv.rect(2, 3, 12, 1, '#ff9a86'); for (const x of [4, 10]) cv.rect(x, 0, 2, 4, '#3f5470'); for (const y of [8, 11]) for (const x of [3, 7, 11]) cv.rect(x, y, 2, 2, x === 7 && y === 8 ? '#e9573a' : '#93a5bd'); },
  sunrise(cv) { const b = ['#5b3a9c', '#8d4bb0', '#d0598f', '#f27a5e', '#ffa64d', '#ffcf6a']; for (let y = 1; y < 11; y++) cv.rect(1, y, 14, 1, b[Math.min(5, (y - 1) >> 1)]); for (let y = 4; y < 11; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 10.5) < 4.6) cv.set(x, y, '#fff3b8'); cv.rect(1, 11, 14, 4, '#2f6fb8'); for (const [x, y, w] of [[5, 11, 6], [6, 13, 4], [2, 12, 2], [12, 13, 2]]) cv.rect(x, y, w, 1, '#ffcf6a'); outline(cv, '#a8456b'); },
  stew(cv) { for (const x of [5, 8, 11]) { cv.set(x, 0, '#b9d3ea'); cv.set(x + 1, 1, '#b9d3ea'); cv.set(x, 2, '#b9d3ea'); cv.set(x + 1, 3, '#b9d3ea'); } sh(cv, P.blue, m => { for (let y = 7; y < 15; y++) { const w = 7 * Math.sqrt(1 - ((y - 7) / 9) ** 2); m.rect(Math.round(8 - w), y, Math.round(w * 2), 1); } }); cv.rect(2, 6, 12, 2, '#c8702a'); for (const [x, c] of [[4, '#ffcf3f'], [7, '#4cbf3c'], [10, '#f0604a']]) cv.rect(x, 6, 2, 1, c); },
  paws(cv) { cv.map(['...bb..bb...', '...bb..bb...', 'bb.bb..bb.bb', 'bb........bb', 'bb..bbbb..bb', '...bbbbbb...', '..bbbbbbbb..', '..bbbbbbbb..', '..bbb..bbb..'], { b: '#7a5ae0' }, 2, 3); for (const [x, y] of [[5, 3], [9, 3], [2, 5], [12, 5], [6, 8], [5, 9]]) cv.set(x, y, '#c8b8ff'); },
  clipboard(cv) { sh(cv, P.brown, m => m.rect(2, 2, 12, 14)); cv.rect(4, 4, 8, 10, '#ffffff'); cv.rect(5, 0, 6, 4, '#3f5470'); cv.rect(6, 1, 4, 2, '#c9d5e4'); for (const y of [6, 8, 10, 12]) cv.rect(5, y, 6, 1, '#5fb0f0'); },
  hibiscus(cv) { for (let a = -1.57; a < 4.7; a += 1.2566) sh(cv, P.red, m => m.disc(8 + Math.cos(a) * 3.8, 8 + Math.sin(a) * 3.8, 3.2)); sh(cv, P.pink, m => m.disc(8, 8, 2)); cv.line(8, 8, 12, 4, '#ffcf3f'); cv.set(12, 3, '#fff6a8'); cv.set(13, 4, '#fff6a8'); },
  worm(cv) { cv.map(['.........ppp', '........ppkpp', '........ppppp', '.ppp....ppp', 'ppppp...ppp', 'ppdppp.pppd', 'ppp.ppppppp', 'ppp..ppdpp', 'ppd...ppp'], { p: '#ff9ac4', d: '#d45c93', k: NAVY }, 1, 2); outline(cv, '#9c2c63'); sh(cv, P.brown, m => m.rect(0, 12, 16, 4)); },
  dice(cv) { sh(cv, P.red || P.orange, m => m.rect(1, 2, 13, 13)); for (const [x, y] of [[4, 5], [10, 5], [7, 8], [4, 11], [10, 11]]) { cv.rect(x - 1, y - 1, 2, 2, '#ffffff'); } },
  shuffle(cv) { const b = '#2f6fd0', o = '#e8702a'; cv.line(1, 4, 4, 4, b, 2); cv.line(4, 4, 10, 11, b, 2); cv.line(10, 11, 12, 11, b, 2); cv.line(1, 11, 4, 11, o, 2); cv.line(4, 11, 10, 4, o, 2); cv.line(10, 4, 12, 4, o, 2); for (let k = 0; k < 4; k++) { cv.rect(12 + k, 1 + k, 1, 8 - k * 2, o); cv.rect(12 + k, 8 + k, 1, 8 - k * 2, b); } },
  scientist(cv) { sh(cv, P.steel, m => poly(m, [[1, 16], [2, 12], [5, 10], [11, 10], [14, 12], [15, 16]])); cv.rect(7, 11, 2, 5, '#5fb0f0'); sh(cv, P.skin, m => m.disc(8, 6, 4.4)); cv.rect(4, 1, 9, 3, '#8a5226'); cv.rect(3, 3, 2, 3, '#8a5226'); cv.rect(12, 3, 1, 3, '#8a5226'); for (const x of [5, 9]) { cv.rect(x, 5, 3, 3, '#1b2f4f'); cv.set(x + 1, 6, '#c9f0ff'); } cv.set(8, 6, '#1b2f4f'); cv.rect(7, 9, 2, 1, '#a0522d'); },
  signal(cv) { [4, 7, 10, 14].forEach((h, i) => sh(cv, i < 3 ? P.blue : P.aqua, m => m.rect(i * 4, 16 - h, 3, h))); },
  // ---- arrows + marks ----
  back(cv) { sh(cv, P.blue, m => poly(m, [[13, 1], [2, 8], [13, 15]])); },
  up(cv) { sh(cv, P.green, m => { poly(m, [[8, 0], [15, 8], [11, 8], [11, 15], [5, 15], [5, 8], [1, 8]]); }); },
  play(cv) { sh(cv, P.blue, m => poly(m, [[3, 1], [14, 8], [3, 15]])); },
  check(cv) { sh(cv, P.green, m => m.rect(0, 0, 16, 16)); cv.line(3, 8, 6, 11, '#ffffff', 2); cv.line(6, 11, 12, 4, '#ffffff', 2); },
  repeat(cv) { for (let a = 0; a < 6.29; a += .05) { if (a > 5.4 && a < 5.9 || a > 2.25 && a < 2.75) continue; cv.set(8 + Math.cos(a) * 5.5, 8 + Math.sin(a) * 5.5, '#1b4f99'); cv.set(8 + Math.cos(a) * 4.5, 8 + Math.sin(a) * 4.5, '#5fb0f0'); } sh(cv, P.blue, m => { poly(m, [[11, 0], [15, 4], [10, 6]]); poly(m, [[5, 16], [1, 12], [6, 10]]); }); },
  greendot(cv) { sh(cv, P.green, m => m.disc(8, 8, 6.4)); cv.set(5, 5, '#ffffff'); cv.set(6, 4, '#ffffff'); },
  coin(cv) { sh(cv, P.gold, m => m.disc(8, 8, 7)); ring(cv, 8, 8, 5, '#b07a10'); cv.rect(7, 5, 2, 6, '#8a5a06'); cv.rect(6, 6, 4, 1, '#8a5a06'); cv.rect(6, 9, 4, 1, '#8a5a06'); cv.set(4, 4, '#ffffff'); cv.set(5, 3, '#ffffff'); },
  anchor(cv) { ring(cv, 8, 3, 2, '#3f5470'); cv.rect(7, 5, 2, 10, '#3f5470'); cv.rect(4, 7, 8, 2, '#3f5470'); for (let a = .3; a < 2.85; a += .05) { cv.set(8 + Math.cos(a) * 6, 8 + Math.sin(a) * 6, '#3f5470'); cv.set(8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, '#93a5bd'); } cv.rect(1, 9, 2, 2, '#3f5470'); cv.rect(13, 9, 2, 2, '#3f5470'); },
};

// emoji (without U+FE0F) -> icon name. Keep in step with AeroPixel.ICONS in public/pixel.js.
const ICON_MAP = {
  '🥕': 'carrot', '⚡': 'bolt', '🔩': 'nut', '🪨': 'rock', '💎': 'gem', '🔷': 'diamond', '✨': 'sparkle', '👾': 'alien', '🧪': 'flask',
  '🌱': 'sprout', '🏘': 'houses', '🌈': 'rainbow', '🏠': 'house', '⛏': 'pick', '🔆': 'bright', '📦': 'box', '🛰': 'satellite', '🫧': 'bubbles',
  '💧': 'drop', '🎯': 'target', '🛡': 'shield', '🏮': 'lantern', '🔮': 'crystalball', '🤖': 'robot', '🌿': 'leaf', '⭐': 'star', '🌾': 'wheat',
  '🌸': 'blossom', '🍄': 'mushroom', '🔁': 'repeat', '🔭': 'telescope', '🔧': 'wrench', '🚀': 'rocket', '🗺': 'map', '🕳': 'hole', '🏗': 'crane',
  '🌍': 'globe', '💥': 'boom', '🧺': 'basket', '🌟': 'glowstar', '🏳': 'whiteflag', '🟢': 'greendot', '🚨': 'siren', '☠': 'skull', '🌌': 'galaxy',
  '🥇': 'medal', '🎖': 'medal', '💖': 'sparkheart', '🛸': 'ufo', '🤝': 'handshake', '🎁': 'gift', '🛍': 'bags', '📖': 'book', '🪐': 'planet', '🏡': 'homegarden',
  '👋': 'wave', '⚓': 'anchor', '⬆': 'up', '🔨': 'hammer', '📜': 'scroll', '🎨': 'palette', '🔒': 'lock', '🚩': 'redflag', '🎩': 'tophat',
  '🏆': 'trophy', '⏱': 'stopwatch', '🔬': 'microscope', '✅': 'check', '❤': 'heart', '🧭': 'compass', '📮': 'postbox', '▶': 'play', '🪙': 'coin',
  '🏭': 'factory', '🏰': 'castle', '🥫': 'can', '⚔': 'swords', '🏛': 'temple', '📡': 'dish', '👑': 'kingcrown', '🌠': 'shootstar',
  '🔥': 'flame', '📅': 'calendar', '🌅': 'sunrise', '🍲': 'stew', '🐾': 'paws', '◀': 'back', '📋': 'clipboard', '🌺': 'hibiscus', '🪱': 'worm', '📶': 'signal', '🎲': 'dice', '🔀': 'shuffle', '🧑‍🔬': 'scientist', '🫐': 'moonberry', '🌽': 'corn', '🍈': 'melon',
};
IC.lock = cv => ICONS.lock(cv);

if (require.main === module) {
  const names = [...new Set(Object.values(ICON_MAP))];
  const miss = names.filter(n => !IC[n]); if (miss.length) throw new Error('no drawing for ' + miss.join(', '));
  for (const n of names) { const cv = new C(16, 16); IC[n](cv); cv.save('px-ic-' + n); }
  const S = 4, cols = 12, sheet = new C(cols * 18 * S, Math.ceil(names.length / cols) * 18 * S);
  sheet.rect(0, 0, sheet.w, sheet.h, '#e8f4ff');
  names.forEach((n, k) => { const cv = new C(16, 16); IC[n](cv); const ox = (k % cols) * 18 * S + S, oy = Math.floor(k / cols) * 18 * S + S;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (cv.d[i + 3]) sheet.rect(ox + x * S, oy + y * S, S, S, '#' + [0, 1, 2].map(q => cv.d[i + q].toString(16).padStart(2, '0')).join('')); } });
  fs.writeFileSync(path.join(__dirname, 'icon-sheet.png'), png(sheet));
  console.log(names.length, 'icons,', Object.keys(ICON_MAP).length, 'emoji');
}
module.exports = { ICON_MAP, IC };
