// Pixel presidents (Star Colonies stage B). A 20x32 full-body sprite drawn from part numbers, all from code.
// window.AeroPres = { PARTS, NAMES, clean(cfg), frame(cfg, f, scale) -> canvas, url(cfg, scale, f), node(cfg, scale, mode) }.
// Frames: 0 stand, 1 step (left leg up), 2 stand, 3 step (right leg up), 4 wave. node() modes: 'stand' | 'walk' | 'wave'.
// The server stores the part numbers on the player (civ.js p.pres); PARTS counts must match civ.js PRES_PARTS.
(function () {
  'use strict';
  const SKIN = ['#ffe0c7', '#f9cfa8', '#e8b086', '#c98a5b', '#9a6038', '#6b3f22'];
  const HAIRC = ['#2a2530', '#5b3a26', '#8a5a34', '#f2cf6b', '#e07a32', '#ff8fc2', '#4a9cf5', '#5fd8b0', '#b49cff', '#dfe6f0'];
  const SUITC = ['#2d3f8c', '#3a3d4a', '#7a1f2b', '#1f6b4a', '#4aa8f5', '#ff7ab0', '#ffd24a', '#9a7ef4', '#e8484a', '#eef4fb'];
  const NAMES = {
    hair: ['Short', 'Side part', 'Long', 'Bun', 'Curly', 'Bald'],
    suit: ['Office suit', 'Jumpsuit', 'Tuxedo', 'Space suit', 'Royal robe', 'Lab coat', 'Admiral uniform', 'Gala dress'],
    hat: ['No hat', 'Cap', 'Top hat', 'Beret', 'Crown', 'Space helmet', 'Captain hat', 'Party hat'],
    acc: ['Nothing', 'Sash', 'Medal', 'Cape', 'Sunglasses', 'Briefcase'],
  };
  const PARTS = { skin: SKIN.length, hair: 6, hairC: HAIRC.length, suit: 8, suitC: SUITC.length, hat: 8, acc: 6 };
  const KEYS = Object.keys(PARTS);
  const W = 20, H = 32, INK = '#1b2033';

  const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, t = .35) => mix(c, '#101426', t);
  const light = (c, t = .45) => mix(c, '#ffffff', t);

  // a tiny canvas of colour strings; null = see-through
  function Cv() { this.px = new Array(W * H).fill(null); }
  Cv.prototype.set = function (x, y, c) { if (c && x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c; };
  Cv.prototype.get = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H ? this.px[y * W + x] : null; };
  Cv.prototype.rect = function (x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); };
  Cv.prototype.map = function (rows, pal, ox, oy) { rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) this.set(ox + x, oy + y, pal[ch]); })); };

  // ---------- body parts ----------
  // f: frame. lift = which leg is up (front-view walk), bob = whole body 1px up on step frames.
  function legs(cv, a, f, y0) {
    const pants = a.suit === 3 ? '#e9eef6' : a.suit === 1 || a.suit === 6 ? SUITC[a.suitC] : a.suit === 2 ? '#24252e' : dark(SUITC[a.suitC], a.suit === 0 ? .25 : .1);
    const shoe = a.suit === 3 ? '#9aa6bb' : a.suit === 7 ? SUITC[a.suitC] : '#2a2230';
    const liftL = f === 1 ? 1 : 0, liftR = f === 3 ? 1 : 0;
    cv.rect(6, y0 + 21, 4, 6 - liftL, pants); cv.rect(10, y0 + 21, 4, 6 - liftR, pants);
    cv.rect(6, y0 + 27 - liftL, 4, 2, shoe); cv.rect(10, y0 + 27 - liftR, 4, 2, shoe);
    cv.rect(5, y0 + 28 - liftL, 1, 1, shoe); cv.rect(14, y0 + 28 - liftR, 1, 1, shoe);
    cv.set(9, y0 + 22, dark(pants, .2)); cv.set(10, y0 + 22, dark(pants, .2));
  }
  function torso(cv, a, y0) {
    const c = SUITC[a.suitC], skin = SKIN[a.skin];
    const s = a.suit;
    const main = s === 2 ? '#24252e' : s === 3 || s === 5 ? '#eef2f8' : c;
    cv.rect(5, y0 + 13, 10, 8, main); // torso
    if (s === 3) { cv.rect(3, y0 + 13, 2, 7, main); cv.rect(15, y0 + 13, 2, 7, main); } // puffy arms
    else { cv.rect(4, y0 + 13, 1, 7, main); cv.rect(15, y0 + 13, 1, 7, main); cv.rect(3, y0 + 14, 1, 6, main); cv.rect(16, y0 + 14, 1, 6, main); }
    if (s !== 3) { cv.rect(3, y0 + 20, 2, 1, skin); cv.rect(15, y0 + 20, 2, 1, skin); } else { cv.rect(3, y0 + 20, 2, 1, '#9aa6bb'); cv.rect(15, y0 + 20, 2, 1, '#9aa6bb'); }
    if (s === 0) { // office suit: white shirt V + tie
      cv.map(['ww', 'wr', 'rr', '.r'], { w: '#ffffff', r: '#d8343c' }, 9, y0 + 13); cv.set(8, y0 + 13, '#ffffff'); cv.set(11, y0 + 13, '#ffffff');
      cv.set(7, y0 + 17, dark(c, .25)); cv.set(12, y0 + 17, dark(c, .25));
    }
    if (s === 1) { for (let y = 14; y < 21; y++) cv.set(10, y0 + y, dark(c, .3)); cv.rect(5, y0 + 20, 10, 1, dark(c, .45)); cv.set(10, y0 + 20, '#ffd24a'); }
    if (s === 2) { cv.rect(9, y0 + 13, 2, 6, '#ffffff'); cv.rect(8, y0 + 13, 4, 1, c); cv.set(9, y0 + 14, c); cv.set(10, y0 + 14, c); cv.set(10, y0 + 16, '#24252e'); cv.set(10, y0 + 18, '#24252e'); }
    if (s === 3) { cv.rect(7, y0 + 15, 6, 3, c); cv.set(8, y0 + 16, '#7df0ff'); cv.set(10, y0 + 16, '#ffd24a'); cv.set(11, y0 + 16, '#ff6a6a'); cv.rect(5, y0 + 20, 10, 1, c); cv.rect(3, y0 + 18, 2, 1, c); cv.rect(15, y0 + 18, 2, 1, c); }
    if (s === 4) { // royal robe down to the shins, fur trim
      cv.rect(4, y0 + 20, 12, 6, c); cv.rect(3, y0 + 24, 14, 2, c);
      for (let x = 3; x < 17; x++) cv.set(x, y0 + 26, x % 3 ? '#fbf6ea' : '#2a2230');
      cv.rect(7, y0 + 13, 6, 1, '#fbf6ea'); cv.set(8, y0 + 13, '#2a2230'); cv.set(11, y0 + 13, '#2a2230');
      for (let y = 14; y < 26; y++) cv.set(10, y0 + y, '#ffd24a');
    }
    if (s === 5) { // lab coat open over a coloured shirt, to the knees
      cv.rect(8, y0 + 13, 4, 8, c); cv.rect(5, y0 + 21, 4, 2, '#eef2f8'); cv.rect(11, y0 + 21, 4, 2, '#eef2f8');
      cv.set(6, y0 + 17, '#7aa6d8'); cv.set(6, y0 + 16, '#4a9cf5');
    }
    if (s === 6) { // admiral uniform: gold epaulettes and buttons
      cv.rect(3, y0 + 13, 3, 1, '#ffd24a'); cv.rect(14, y0 + 13, 3, 1, '#ffd24a');
      for (const y of [15, 17, 19]) { cv.set(8, y0 + y, '#ffd24a'); cv.set(11, y0 + y, '#ffd24a'); }
      cv.rect(3, y0 + 19, 2, 1, '#ffd24a'); cv.rect(15, y0 + 19, 2, 1, '#ffd24a');
    }
    if (s === 7) { // gala dress flaring out
      for (let y = 18; y <= 26; y++) { const w = 10 + Math.floor((y - 18) * .8) * 2; cv.rect(10 - w / 2, y0 + y, w, 1, c); }
      for (let x = 3; x < 17; x += 2) cv.set(x, y0 + 26, light(c, .5));
      cv.rect(6, y0 + 13, 1, 1, skin); cv.rect(13, y0 + 13, 1, 1, skin);
      cv.set(10, y0 + 17, light(c, .6));
    }
  }
  function head(cv, a, y0) {
    const skin = SKIN[a.skin];
    cv.rect(9, y0 + 12, 2, 1, skin); // neck
    cv.rect(6, y0 + 4, 8, 8, skin); cv.set(6, y0 + 4, null); cv.set(13, y0 + 4, null); cv.set(6, y0 + 11, null); cv.set(13, y0 + 11, null);
    cv.set(5, y0 + 8, skin); cv.set(14, y0 + 8, skin); // ears
    cv.set(8, y0 + 8, INK); cv.set(11, y0 + 8, INK); cv.set(8, y0 + 7, '#ffffff'); cv.set(11, y0 + 7, '#ffffff');
    cv.set(9, y0 + 10, dark(skin, .45)); cv.set(10, y0 + 10, dark(skin, .45));
    cv.set(7, y0 + 9, mix(skin, '#ff7a9a', .4)); cv.set(12, y0 + 9, mix(skin, '#ff7a9a', .4));
  }
  function backHair(cv, a, y0) {
    const c = HAIRC[a.hairC];
    if (a.hair === 2) { cv.rect(5, y0 + 5, 2, 9, c); cv.rect(13, y0 + 5, 2, 9, c); }
    if (a.hair === 3) { cv.rect(8, y0 + 1, 4, 3, c); cv.set(8, y0 + 1, null); cv.set(11, y0 + 1, null); }
  }
  function frontHair(cv, a, y0) {
    const c = HAIRC[a.hairC], d = dark(c, .3);
    if (a.hair === 5) { cv.set(8, y0 + 5, light(SKIN[a.skin], .5)); return; }
    if (a.hair === 4) { for (let x = 5; x <= 14; x++) for (let y = 2; y <= 6; y++) if ((x + y) % 2 === 0 || y >= 4) cv.set(x, y0 + y, (x + y) % 3 ? c : d); cv.set(5, y0 + 7, c); cv.set(14, y0 + 7, c); return; }
    cv.rect(6, y0 + 3, 8, 2, c); cv.rect(7, y0 + 2, 6, 1, c);
    cv.set(6, y0 + 5, c); cv.set(13, y0 + 5, c); cv.set(6, y0 + 6, c); cv.set(13, y0 + 6, c);
    if (a.hair === 1) { cv.rect(7, y0 + 5, 3, 1, c); cv.set(7, y0 + 6, c); cv.set(10, y0 + 3, d); }
    if (a.hair === 0) { cv.set(8, y0 + 5, c); cv.set(11, y0 + 5, c); }
    if (a.hair === 2) { cv.rect(7, y0 + 5, 2, 1, c); cv.rect(11, y0 + 5, 2, 1, c); }
    cv.set(8, y0 + 2, light(c, .4)); cv.set(9, y0 + 2, light(c, .4));
  }
  function hat(cv, a, y0) {
    const c = SUITC[a.suitC];
    switch (a.hat) {
      case 1: cv.rect(6, y0 + 2, 8, 3, c); cv.rect(7, y0 + 1, 6, 1, c); cv.rect(4, y0 + 4, 4, 1, dark(c, .3)); cv.set(10, y0 + 1, light(c)); break;
      case 2: cv.rect(7, y0 - 2, 6, 6, '#24252e'); cv.rect(7, y0 + 2, 6, 1, '#d8343c'); cv.rect(5, y0 + 4, 10, 1, '#24252e'); cv.set(8, y0 - 1, '#4a4d5e'); break;
      case 3: cv.rect(6, y0 + 2, 9, 2, '#d8343c'); cv.rect(7, y0 + 1, 6, 1, '#d8343c'); cv.set(11, y0, '#d8343c'); cv.set(8, y0 + 1, '#ff7a7a'); break;
      case 4: cv.map(['y.y.y.y', 'yyyyyyy', 'yrybyry', 'yyyyyyy'], { y: '#ffd24a', r: '#e8484a', b: '#4a9cf5' }, 6.5 | 0, y0); cv.set(7, y0, '#fff3a8'); break;
      case 6: cv.rect(5, y0 + 1, 10, 3, '#f4f8ff'); cv.rect(6, y0 + 4, 8, 1, '#24252e'); cv.rect(9, y0 + 2, 2, 1, '#ffd24a'); cv.rect(5, y0 + 3, 10, 1, '#24252e'); cv.rect(6, y0 + 3, 8, 1, '#3a3d4a'); break;
      case 7: for (let y = 0; y < 5; y++) cv.rect(10 - Math.ceil(y / 2), y0 - 1 + y, Math.ceil(y / 2) * 2 + 1 - (y ? 1 : 0), 1, y % 2 ? '#ff7ab0' : '#4ad8e8'); cv.set(10, y0 - 2, '#ffd24a'); break;
    }
  }
  function accBack(cv, a, y0) { if (a.acc === 3) { const c = a.suitC === 8 ? '#2d3f8c' : '#c8242e'; cv.rect(3, y0 + 13, 14, 13, c); cv.rect(2, y0 + 22, 16, 4, c); } }
  function accFront(cv, a, y0) {
    if (a.acc === 1) for (let i = 0; i < 8; i++) { cv.set(5 + i, y0 + 13 + i, '#ffd24a'); cv.set(6 + i, y0 + 13 + i, '#e8484a'); }
    if (a.acc === 2) { cv.set(7, y0 + 14, '#4a9cf5'); cv.set(8, y0 + 14, '#e8484a'); cv.rect(7, y0 + 15, 2, 2, '#ffd24a'); cv.set(7, y0 + 15, '#fff3a8'); }
    if (a.acc === 4) { cv.rect(7, y0 + 7, 6, 1, INK); cv.rect(7, y0 + 8, 2, 1, INK); cv.rect(11, y0 + 8, 2, 1, INK); cv.set(7, y0 + 7, '#5a6080'); }
  }
  function briefcase(cv, a, y0) { if (a.acc === 5) { cv.rect(0, y0 + 21, 5, 4, '#7a4a26'); cv.rect(1, y0 + 20, 3, 1, '#4a2a16'); cv.rect(0, y0 + 22, 5, 1, '#9a6a3a'); cv.set(2, y0 + 23, '#ffd24a'); } }
  function waveArm(cv, a, y0) {
    // the right arm (viewer's right) goes up: clear it, then draw it raised
    for (let y = 13; y <= 20; y++) for (const x of [15, 16]) cv.px[(y0 + y) * W + x] = null;
    const sleeve = a.suit === 2 ? '#24252e' : a.suit === 3 || a.suit === 5 ? '#eef2f8' : SUITC[a.suitC];
    cv.rect(15, y0 + 9, 2, 5, sleeve); cv.rect(15, y0 + 13, 1, 1, sleeve);
    cv.rect(15, y0 + 7, 2, 2, a.suit === 3 ? '#9aa6bb' : SKIN[a.skin]); cv.set(17, y0 + 7, SKIN[a.skin]);
  }
  function helmet(cv, y0) {
    const glass = 'rgba(170,225,255,.45)', rim = '#7fb2e0';
    for (let y = 0; y <= 13; y++) for (let x = 3; x <= 16; x++) {
      const d = ((x - 9.5) / 6.6) ** 2 + ((y - 7) / 6.8) ** 2;
      if (d <= 1 && d > .8) cv.set(x, y0 + y, rim); else if (d <= .8 && !cv.get(x, y0 + y)) cv.set(x, y0 + y, glass);
    }
    cv.set(6, y0 + 3, '#ffffff'); cv.set(5, y0 + 4, '#ffffff'); cv.set(5, y0 + 5, '#ffffff');
  }
  // dark outline around everything solid, and a soft shadow on the right edge of each shape
  function finish(cv) {
    const solid = (x, y) => { const c = cv.get(x, y); return c && c[0] === '#'; };
    const out = cv.px.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = cv.get(x, y);
      if (!c) { if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out[y * W + x] = INK; continue; }
      if (c[0] === '#' && c !== INK && !solid(x + 1, y)) out[y * W + x] = dark(c, .18);
    }
    cv.px = out;
  }

  function clean(a) {
    const out = {};
    for (const k of KEYS) { const v = Number(a && a[k]); out[k] = Number.isInteger(v) && v >= 0 && v < PARTS[k] ? v : 0; }
    return out;
  }
  function build(a, f) {
    a = clean(a);
    const cv = new Cv(), y0 = f === 1 || f === 3 ? 2 : 3; // room for tall hats; stepping frames bob up 1px
    accBack(cv, a, y0);
    backHair(cv, a, y0);
    legs(cv, a, f, y0);
    torso(cv, a, y0);
    head(cv, a, y0);
    if (a.hat !== 5 && a.hat !== 2 && a.hat !== 4 && a.hat !== 6) frontHair(cv, a, y0);
    else if (a.hat === 5) frontHair(cv, a, y0);
    else { const c = HAIRC[a.hairC]; if (a.hair !== 5) { cv.set(6, y0 + 5, c); cv.set(13, y0 + 5, c); cv.set(6, y0 + 6, c); cv.set(13, y0 + 6, c); } }
    accFront(cv, a, y0);
    if (a.hat !== 5) hat(cv, a, y0);
    if (f === 4) waveArm(cv, a, y0);
    briefcase(cv, a, y0);
    finish(cv);
    if (a.hat === 5) helmet(cv, y0);
    return cv;
  }
  function frame(a, f = 0, scale = 2) {
    const px = build(a, f).px, c = document.createElement('canvas');
    c.width = W * scale; c.height = H * scale;
    const g = c.getContext('2d');
    px.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect((i % W) * scale, Math.floor(i / W) * scale, scale, scale); } });
    return c;
  }
  const cache = new Map();
  const key = a => KEYS.map(k => a[k]).join('.');
  function url(a, scale = 2, f = 0) {
    a = clean(a); const k = key(a) + '@' + scale + '#' + f;
    if (!cache.has(k)) cache.set(k, frame(a, f, scale).toDataURL('image/png'));
    return cache.get(k);
  }
  // a strip of frames side by side, for a CSS steps() animation
  function sheet(a, scale, frames) {
    a = clean(a); const k = key(a) + '@' + scale + '[' + frames.join(',') + ']';
    if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas'); c.width = W * scale * frames.length; c.height = H * scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    frames.forEach((f, i) => g.drawImage(frame(a, f, scale), i * W * scale, 0));
    const u = c.toDataURL('image/png'); cache.set(k, u); return u;
  }
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style');
    s.textContent = '.pres-spr{display:inline-block;background-repeat:no-repeat;image-rendering:pixelated;vertical-align:bottom}' +
      '.pres-spr.anim{animation:presStep var(--dur,.6s) steps(var(--n)) infinite}' +
      '@keyframes presStep{from{background-position:0 0}to{background-position:calc(-1 * var(--sw)) 0}}';
    document.head.appendChild(s);
  }
  const MODES = { stand: [0], walk: [0, 1, 2, 3], wave: [0, 4] };
  // an element showing the president; mode 'walk' cycles the steps, 'wave' waves now and then
  function node(a, scale = 2, mode = 'stand') {
    style();
    const frames = MODES[mode] || MODES.stand, w = W * scale, h = H * scale;
    const e = document.createElement('span');
    e.className = 'pres-spr' + (frames.length > 1 ? ' anim' : '');
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'President');
    Object.assign(e.style, { width: w + 'px', height: h + 'px', backgroundImage: `url(${sheet(a, scale, frames)})`, backgroundSize: `${w * frames.length}px ${h}px` });
    e.style.setProperty('--sw', w * frames.length + 'px'); e.style.setProperty('--n', frames.length);
    if (mode === 'wave') e.style.setProperty('--dur', '1.4s');
    e.dataset.pres = key(clean(a));
    return e;
  }

  window.AeroPres = { PARTS, NAMES, SKIN, HAIRC, SUITC, W, H, clean, frame, url, node };
})();
