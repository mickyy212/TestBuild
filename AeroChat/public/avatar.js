// Pixel avatars (pixel stage 2). A 32x32 chibi bust drawn from layered parts on a canvas, all from code.
// window.AeroAvatar = { PARTS, url(cfg), fromName(name), clean(cfg), builder(cfg, onSave) }.
// The server stores only the part numbers ({type:'avatar', a:{bg, skin, hair, ...}}); PARTS counts must match server.js AVATAR_PARTS.
(function () {
  'use strict';
  const SKIN = ['#ffe0c7', '#f9cfa8', '#e8b086', '#c98a5b', '#9a6038', '#6b3f22'];
  const HAIRC = ['#2a2530', '#5b3a26', '#8a5a34', '#f2cf6b', '#e07a32', '#ff8fc2', '#4a9cf5', '#5fd8b0', '#b49cff', '#dfe6f0'];
  const TOPC = ['#4aa8f5', '#3cc8d8', '#5fd08a', '#a6e04a', '#ffd24a', '#ff9a3c', '#ff7ab0', '#e8484a', '#9a7ef4', '#eef4fb'];
  const ACCC = ['#3a7df0', '#3cc8d8', '#ff6fae', '#e8484a', '#ffcf3f', '#4cbf3c', '#f4f8ff', '#33384a'];
  const BG = [['#7fc4fa', '#cdeeff'], ['#3cc8c8', '#bff3ef'], ['#ff9ac2', '#ffe0ee'], ['#6fe6b4', '#e0fff0'], ['#b49cff', '#f0eaff'], ['#ff8fa8', '#ffd9a0'], ['#1a2a6a', '#3a4c9a'], ['#dfeaf6', '#ffffff']];
  const NAMES = {
    hair: ['Short', 'Spiky', 'Bob', 'Long', 'Ponytail', 'Buns', 'Curly', 'Buzz'],
    eyes: ['Bright', 'Sparkle', 'Happy', 'Sleepy', 'Cool', 'Wink'],
    mouth: ['Smile', 'Calm', 'Laugh', 'Cat', 'Tongue', 'Oh'],
    top: ['Tee', 'Hoodie', 'Jacket', 'Stripes', 'Overalls', 'Sailor'],
    acc: ['None', 'Headphones', 'Cap', 'Beanie', 'Bow', 'Glasses', 'Flower', 'Cat ears', 'Star clip'],
    bg: ['Sky', 'Lagoon', 'Pink', 'Mint', 'Lilac', 'Sunset', 'Night', 'White'],
  };
  const PARTS = { bg: BG.length, skin: SKIN.length, hair: 8, hairC: HAIRC.length, eyes: 6, mouth: 6, top: 6, topC: TOPC.length, acc: 9, accC: ACCC.length };
  const KEYS = Object.keys(PARTS);

  // ---------- colour helpers ----------
  const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const tones = c => ({ b: c, hi: mix(c, '#ffffff', .5), sh: mix(c, '#000000', .2), o: mix(c, '#141c3a', .62) });
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const INK = '#1b2033';

  // ---------- tiny canvas + masks (same idea as tools/pixel-art.js) ----------
  const W = 32;
  function Cv() { this.px = new Array(W * W).fill(null); }
  Cv.prototype.set = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < W) this.px[y * W + x] = c; };
  Cv.prototype.map = function (rows, pal, ox, oy, flip) { rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) this.set(flip ? ox + r.length - 1 - x : ox + x, oy + y, pal[ch]); })); };
  function Mk() { this.m = new Uint8Array(W * W); }
  Mk.prototype.on = function (x, y) { return x >= 0 && y >= 0 && x < W && y < W && this.m[y * W + x]; };
  Mk.prototype.put = function (x, y, v = 1) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < W) this.m[y * W + x] = v; };
  Mk.prototype.ell = function (cx, cy, rx, ry, v = 1, f) { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.04 && (!f || f(x, y))) this.put(x, y, v); return this; };
  Mk.prototype.rect = function (x, y, w, h, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, v); return this; };
  function shade(cv, mk, P) {
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (!mk.on(x, y)) continue;
      let c = P.b;
      if (!mk.on(x - 1, y) || !mk.on(x + 1, y) || !mk.on(x, y - 1) || !mk.on(x, y + 1)) c = P.o;
      else if (!mk.on(x - 1, y - 1) || !mk.on(x, y - 2)) c = P.hi;
      else if (!mk.on(x + 1, y + 1) || !mk.on(x, y + 2) || !mk.on(x + 2, y)) c = P.sh;
      cv.set(x, y, c);
    }
  }

  // ---------- parts ----------
  const CX = 15.5;
  function background(cv, a) {
    const [c1, c2] = BG[a.bg];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) cv.set(x, y, Math.min(1, Math.max(0, (y - 8) / 16)) > bay(x, y) ? c2 : c1);
    if (a.bg === 0) for (const [x, y, w] of [[2, 6, 6], [3, 5, 3], [23, 9, 7], [25, 8, 3]]) for (let i = 0; i < w; i++) cv.set(x + i, y, '#ffffff');
    if (a.bg === 6) for (const [x, y] of [[3, 4], [27, 3], [5, 13], [28, 15], [24, 6]]) { cv.set(x, y, '#fff6a8'); }
    if (a.bg === 1) for (const [x, y] of [[4, 8], [26, 12], [27, 5]]) { cv.set(x, y, '#ffffff'); cv.set(x + 1, y - 1, '#ffffff'); }
    if (a.bg === 7) for (let y = 0; y < W; y += 4) for (let x = 0; x < W; x++) cv.set(x, y, '#e8f1fa');
  }
  // the top edge of the fringe: a jagged line so it reads as hair, not a helmet
  const fringe = x => 9 + ((Math.round(x) * 7) % 3 === 0 ? 1 : 0) + (x > 13 && x < 18 ? -1 : 0);
  function backHair(a) {
    const m = new Mk();
    if (a.hair === 3) { m.ell(CX, 13, 10.5, 10); m.rect(5, 13, 22, 13); }
    if (a.hair === 4) { m.ell(25.5, 16, 3, 7); m.ell(24, 9, 3, 3); }
    if (a.hair === 5) { m.ell(7.5, 4.5, 3.4, 3.4); m.ell(23.5, 4.5, 3.4, 3.4); }
    if (a.hair === 6) { m.ell(CX, 11, 12, 10.5); m.rect(4, 11, 24, 8); }
    return m;
  }
  function frontHair(a) {
    const m = new Mk();
    if (a.hair === 7) { m.ell(CX, 9.5, 8.8, 6, 1, (x, y) => y <= 7); return m; }
    m.ell(CX, 9.5, 9.6, 7.2, 1, (x, y) => y <= fringe(x) || x <= 8 || x >= 23);
    if (a.hair !== 6) for (let y = 12; y < 32; y++) { m.put(6, y, 0); m.put(25, y, 0); }
    // sideburns, a little longer per style
    const side = a.hair === 2 ? 21 : a.hair === 3 ? 23 : a.hair === 6 ? 19 : 14;
    m.rect(6, 10, 3, side - 10); m.rect(23, 10, 3, side - 10);
    if (a.hair === 2) { m.rect(5, 14, 2, 8); m.rect(25, 14, 2, 8); }
    if (a.hair === 1) for (const [x, h] of [[8, 4], [11, 6], [14, 7], [17, 7], [20, 6], [23, 4]]) for (let k = 0; k < h; k++) { m.put(x, 4 - k + 2); m.put(x + 1, 4 - k + 3); }
    if (a.hair === 6) for (let x = 4; x < 28; x += 3) m.ell(x, 4 + Math.abs(x - CX) * .35, 2.2, 2.2);
    return m;
  }
  function body(cv, a) {
    const P = tones(TOPC[a.topC]), white = tones('#f4f8ff');
    const m = new Mk();
    for (let y = 23; y < W; y++) { const hw = Math.min(11.5, 5.5 + (y - 23) * 1.4); m.rect(Math.round(CX - hw), y, Math.round(hw * 2) + 1, 1); }
    shade(cv, m, a.top === 4 ? white : P);
    const inside = (x, y) => m.on(x, y) && m.on(x - 1, y) && m.on(x + 1, y) && m.on(x, y - 1);
    if (a.top === 0) for (const [x, y] of [[14, 23], [15, 23], [16, 23], [17, 23], [15, 24], [16, 24]]) cv.set(x, y, SKIN[a.skin]);
    if (a.top === 1) { for (let x = 11; x <= 20; x++) cv.set(x, 23, P.sh); for (let y = 25; y < 29; y++) { cv.set(14, y, '#ffffff'); cv.set(17, y, '#ffffff'); } for (let x = 11; x <= 20; x++) cv.set(x, 30, P.sh); }
    if (a.top === 2) for (let y = 23; y < W; y++) { cv.set(14, y, '#ffffff'); cv.set(15, y, '#ffffff'); cv.set(16, y, '#ffffff'); cv.set(17, y, '#ffffff'); cv.set(13, y, P.o); cv.set(18, y, P.o); }
    if (a.top === 3) for (let y = 25; y < W; y += 3) for (let x = 0; x < W; x++) if (inside(x, y)) cv.set(x, y, P.hi);
    if (a.top === 4) { const o = new Mk(); o.rect(11, 26, 10, 6); o.rect(11, 23, 2, 3); o.rect(19, 23, 2, 3); shade(cv, o, P); cv.set(12, 27, '#ffd24a'); cv.set(19, 27, '#ffd24a'); }
    if (a.top === 5) { const c = new Mk(); for (let y = 23; y < 28; y++) c.rect(Math.round(CX - 7 + (y - 23) * 1.2), y, Math.round(14 - (y - 23) * 2.4) + 1, 1); shade(cv, c, white); cv.map(['rr.rr', '.rrr.', 'r.r.r'], { r: '#e8484a' }, 14, 27); }
    if (a.top !== 0 && a.top !== 2) for (const [x, y] of [[15, 23], [16, 23]]) cv.set(x, y, SKIN[a.skin]);
  }
  function head(cv, a) {
    const P = tones(SKIN[a.skin]);
    P.o = mix(SKIN[a.skin], '#4a1e12', .6); P.hi = mix(SKIN[a.skin], '#ffffff', .35);
    const n = new Mk(); n.rect(13, 19, 6, 5); shade(cv, n, P);
    for (let x = 14; x <= 17; x++) cv.set(x, 20, P.sh);
    const m = new Mk(); m.ell(CX, 12.5, 8.6, 8.4); m.ell(7, 13.5, 1.6, 2); m.ell(24, 13.5, 1.6, 2);
    shade(cv, m, P);
    return P;
  }
  const EYES = [
    { l: ['kk', 'wk', 'kk'], x: 11, y: 13 },
    { l: ['kkk', 'kwi', 'kii', 'kkk'], x: 10, y: 12 },
    { l: ['.k.', 'k.k'], x: 10, y: 14 },
    { l: ['kkk', '.k.'], x: 10, y: 14 },
    { l: ['k..', '.kk', 'kwk', 'kkk'], x: 10, y: 12 },
  ];
  function face(cv, a, P) {
    const pal = { k: INK, w: '#ffffff', i: '#3a7df0' };
    const e = EYES[a.eyes === 5 ? 0 : a.eyes];
    cv.map(e.l, pal, e.x, e.y);
    if (a.eyes === 5) cv.map(EYES[2].l, pal, 19, 14); else cv.map(e.l, pal, 31 - e.x - e.l[0].length + 1, e.y, true);
    for (const [x, y] of [[9, 17], [10, 17], [21, 17], [22, 17]]) cv.set(x, y, '#ff9bb0');
    const MOUTH = [[['k..k', '.kk.'], 14, 17], [['kk'], 15, 18], [['kkkk', 'kppk', '.kk.'], 14, 17], [['.k.k.', 'k.k.k'], 13, 17], [['kkkk', '.pp.'], 14, 17], [['kk', 'kk'], 15, 17]];
    const [rows, x, y] = MOUTH[a.mouth];
    cv.map(rows, { k: mix(P.o, INK, .3), p: '#ff6f8f' }, x, y);
  }
  function accessory(cv, a) {
    const P = tones(ACCC[a.accC]);
    if (a.acc === 1) { // headphones
      for (let t = Math.PI; t <= 2 * Math.PI + .01; t += .05) { cv.set(CX + Math.cos(t) * 10, 12 + Math.sin(t) * 10, P.o); cv.set(CX + Math.cos(t) * 9, 12 + Math.sin(t) * 9, P.hi); }
      const m = new Mk(); m.rect(3, 10, 4, 8); m.rect(25, 10, 4, 8); shade(cv, m, P);
    }
    if (a.acc === 2) { const m = new Mk(); m.ell(CX, 7.5, 9.6, 5.6, 1, (x, y) => y <= 8); m.rect(16, 8, 12, 2); shade(cv, m, P); cv.set(15, 2, '#ffffff'); cv.set(16, 2, '#ffffff'); }
    if (a.acc === 3) { const m = new Mk(); m.ell(CX, 8, 9.8, 6.5, 1, (x, y) => y <= 9); shade(cv, m, P); for (let x = 6; x <= 25; x++) { cv.set(x, 8, P.sh); cv.set(x, 9, x % 2 ? P.o : P.sh); } const p = new Mk(); p.ell(CX, 1.5, 2.2, 1.8); shade(cv, p, tones('#f4f8ff')); }
    if (a.acc === 4) { const m = new Mk(); m.ell(19.5, 4, 2.2, 2); m.ell(25.5, 4, 2.2, 2); m.rect(21, 3, 3, 3); shade(cv, m, P); cv.set(22, 4, P.o); }
    if (a.acc === 5) { const c = P.o === '#f4f8ff' ? INK : P.o; for (const ox of [9, 18]) { for (let x = ox; x <= ox + 4; x++) { cv.set(x, 12, c); cv.set(x, 16, c); } for (let y = 12; y <= 16; y++) { cv.set(ox, y, c); cv.set(ox + 4, y, c); } cv.set(ox + 1, 13, '#ffffff'); } cv.set(14, 13, c); cv.set(15, 13, c); cv.set(16, 13, c); cv.set(17, 13, c); }
    if (a.acc === 6) { for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { const m = new Mk(); m.ell(7 + dx, 6 + dy, 1.6, 1.6); shade(cv, m, P); } cv.set(7, 6, '#ffd24a'); cv.set(7, 5, '#ffd24a'); }
    if (a.acc === 7) { const pink = '#ff9ac2'; for (const [ox, f] of [[7, false], [20, true]]) { const m = new Mk(); for (let y = 0; y < 6; y++) { const w = y + 1; for (let k = 0; k < w; k++) m.put(f ? ox + 5 - k : ox + k, y + 1); } shade(cv, m, tones(HAIRC[a.hairC])); cv.set(f ? ox + 4 : ox + 1, 5, pink); cv.set(f ? ox + 4 : ox + 1, 6, pink); cv.set(f ? ox + 3 : ox + 2, 6, pink); } }
    if (a.acc === 8) cv.map(['..s..', '.sss.', 'sssss', '.s.s.'], { s: ACCC[a.accC] === '#f4f8ff' ? '#ffcf3f' : ACCC[a.accC] }, 20, 4);
  }
  function draw(a) {
    const cv = new Cv();
    background(cv, a);
    shade(cv, backHair(a), tones(HAIRC[a.hairC]));
    body(cv, a);
    const P = head(cv, a);
    face(cv, a, P);
    shade(cv, frontHair(a), tones(HAIRC[a.hairC]));
    accessory(cv, a);
    return cv;
  }

  // ---------- public helpers ----------
  function clean(a) {
    const out = {};
    for (const k of KEYS) { const v = Number(a && a[k]); out[k] = Number.isInteger(v) && v >= 0 && v < PARTS[k] ? v : 0; }
    return out;
  }
  const hash = t => { let h = 2166136261; for (const ch of String(t || '').toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  function fromName(name) {
    let s = hash(name) || 1; const r = n => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s % n; };
    const a = {}; for (const k of KEYS) a[k] = r(PARTS[k]);
    if (r(3)) a.acc = r(2) ? 0 : 1; // most people: nothing or headphones
    return a;
  }
  const cache = new Map();
  function url(a, scale = 1) {
    a = clean(a); const key = KEYS.map(k => a[k]).join('.') + '@' + scale;
    if (cache.has(key)) return cache.get(key);
    const px = draw(a).px, c = document.createElement('canvas'); c.width = c.height = W * scale;
    const g = c.getContext('2d');
    px.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect((i % W) * scale, Math.floor(i / W) * scale, scale, scale); } });
    const u = c.toDataURL('image/png'); cache.set(key, u); return u;
  }

  // ---------- builder (Preferences > Profile) ----------
  const mkEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const TABS = [
    ['Face', [['skin', 'Skin', SKIN], ['eyes', 'Eyes'], ['mouth', 'Mouth']]],
    ['Hair', [['hair', 'Style'], ['hairC', 'Colour', HAIRC]]],
    ['Clothes', [['top', 'Top'], ['topC', 'Colour', TOPC]]],
    ['Extras', [['acc', 'Extra'], ['accC', 'Colour', ACCC]]],
    ['Background', [['bg', 'Background']]],
  ];
  function builder(start, onSave) {
    let a = clean(start), saved = JSON.stringify(a), tab = 0;
    const box = mkEl('div', 'av-builder');
    const prev = mkEl('img', 'av-prev'); prev.alt = 'Your avatar';
    const tabs = mkEl('div', 'av-tabs'), body = mkEl('div', 'av-body');
    const save = mkEl('button', 'btn small green', 'Save avatar'); save.type = 'button';
    const rnd = mkEl('button', 'btn small silver', 'Surprise me'); rnd.type = 'button';
    const side = mkEl('div', 'av-side'); side.append(prev, rnd, save);
    const main = mkEl('div', 'av-main'); main.append(tabs, body);
    box.append(side, main);
    function paint() {
      prev.src = url(a, 3);
      save.disabled = JSON.stringify(a) === saved;
      tabs.innerHTML = '';
      TABS.forEach(([t], i) => { const b = mkEl('button', 'av-tab' + (i === tab ? ' on' : ''), t); b.type = 'button'; b.onclick = () => { tab = i; paint(); }; tabs.appendChild(b); });
      body.innerHTML = '';
      for (const [k, label, colours] of TABS[tab][1]) {
        const row = mkEl('div', 'av-row'); row.appendChild(mkEl('span', 'av-lbl', label));
        const opts = mkEl('div', colours ? 'av-sw' : 'av-opts');
        for (let v = 0; v < PARTS[k]; v++) {
          const b = mkEl('button', v === a[k] ? 'on' : ''); b.type = 'button';
          if (colours) { b.style.background = colours[v]; b.title = colours[v]; }
          else { const im = mkEl('img'); im.alt = ''; im.src = url(Object.assign({}, a, { [k]: v })); b.appendChild(im); b.title = (NAMES[k] || [])[v] || ''; }
          b.setAttribute('aria-label', label + ' ' + (b.title || v + 1));
          b.onclick = () => { a[k] = v; paint(); };
          opts.appendChild(b);
        }
        row.appendChild(opts); body.appendChild(row);
      }
    }
    rnd.onclick = () => { a = fromName(Math.random().toString(36)); paint(); };
    save.onclick = async () => { save.disabled = true; const ok = await onSave(clean(a)); if (ok !== false) saved = JSON.stringify(a); paint(); };
    paint();
    return box;
  }

  window.AeroAvatar = { PARTS, NAMES, url, fromName, clean, builder };
})();
