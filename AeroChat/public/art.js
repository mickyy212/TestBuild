/* ==========================================================================
   AeroChat art library ("Frutiger Aero 2.0", stage 2)
   Hand-made layered SVG for every game noun. No images, no libraries.
   Lighting rules (see VISUAL-OVERHAUL-PLAN.md): one sun at the top left;
   every object gets a lit base gradient, a specular at ~30%/25%, an aqua or
   zone rim light on the lower right and a soft blue contact shadow. The
   darkest ink is ocean-900 (#032a4a), never black.

   Usage (global `AeroArt`, also `art` if that name is free):
     AeroArt.planet('ocean', seed, 64, { ring, moon, face, explored })
     AeroArt.backdrop('nebula' | 'space' | 'sky' | 'sea' | 'cave' | 'island', seed, { width, height })
     AeroArt.ship('explorer', 'aqua', 72)
     AeroArt.alien('blob', 56)          AeroArt.alienShip('robot', 72)
     AeroArt.building('dome', level, 80) AeroArt.crop('corn', stage, 48)
     AeroArt.icon('crystal', 20)        AeroArt.decor('palm', 56)
     AeroArt.colonist(hue, 22)
   Every builder returns an <svg> element with class "art art-<group>", has
   unique gradient ids (safe to use many times on one page), takes a string or
   number seed where variety applies, and falls back to a CSS-only element
   (class "art-fb art-fb-<group>", styled in aero.css) if anything throws.
   AeroArt.markup(fn, ...args) returns the same art as an HTML string.
   ========================================================================== */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#032a4a', FACE = '#10304f', WHITE = '#ffffff', RIM = '#52def0';
  let N = 0;
  const uid = () => 'ar' + (++N).toString(36) + '_';

  // ---------- seeded random ----------
  function hash(s) { s = String(s == null ? '' : s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    let a = typeof seed === 'number' && isFinite(seed) ? (seed * 2654435761) >>> 0 : hash(seed);
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const f = n => Math.round(n * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  // ---------- color ----------
  const hx = c => { c = String(c).replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lite = (c, t = .55) => mix(c, WHITE, t);
  const deep = (c, t = .5) => mix(c, INK, t);

  // ---------- svg string helpers ----------
  const stops = s => s.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null && op !== 1 ? ` stop-opacity="${op}"` : ''}/>`).join('');
  const RG = (id, s, o = {}) => `<radialGradient id="${id}" cx="${o.cx ?? .34}" cy="${o.cy ?? .3}" r="${o.r ?? .75}"${o.fx != null ? ` fx="${o.fx}" fy="${o.fy}"` : ''}>${stops(s)}</radialGradient>`;
  const LG = (id, s, v = [0, 0, 0, 1]) => `<linearGradient id="${id}" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}">${stops(s)}</linearGradient>`;
  const ball3 = (c, t = .7) => [[0, lite(c, t)], [.5, c], [1, deep(c, .45)]];
  const vert3 = c => [[0, lite(c, .6)], [.45, c], [1, deep(c, .35)]];
  // shared defs for one svg: specular, contact shadow, gloss sheet, rim, blur
  const common = u => `<defs>${RG(u + 'sp', [[0, WHITE, .95], [1, WHITE, 0]], { cx: .5, cy: .5, r: .5 })}${RG(u + 'sh', [[0, '#064b7c', .38], [1, '#064b7c', 0]], { cx: .5, cy: .5, r: .5 })}${LG(u + 'gl', [[0, WHITE, .75], [.48, WHITE, .16], [.5, WHITE, 0]])}${LG(u + 'gs', [[0, WHITE, .6], [.6, WHITE, 0]])}${LG(u + 'rm', [[0, RIM, 0], [.55, RIM, 0], [1, RIM, .9]], [0, 0, 1, 1])}<filter id="${u}bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4"/></filter><filter id="${u}glo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4"/></filter></defs>`;
  const spec = (u, cx, cy, rx, ry, rot = -28, op = 1) => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${u}sp)" opacity="${op}" transform="rotate(${rot} ${f(cx)} ${f(cy)})"/>`;
  const shadow = (u, cx, cy, rx, ry) => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${u}sh)"/>`;
  const sparkle = (x, y, s, c = WHITE, op = 1) => `<path d="M${f(x)} ${f(y - s)}Q${f(x)} ${f(y)} ${f(x + s)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + s)}Q${f(x)} ${f(y)} ${f(x - s)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - s)}Z" fill="${c}" opacity="${op}"/>`;
  // glossy ball: lit base, rim, specular
  function ball(u, k, cx, cy, r, c, o = {}) {
    const id = u + k;
    return `<defs>${RG(id, ball3(c, o.lift ?? .7))}</defs><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#${id})"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 1}"` : ''}/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .94)}" fill="none" stroke="url(#${u}rm)" stroke-width="${f(Math.max(.6, r * .1))}"/>` + spec(u, cx - r * .34, cy - r * .42, r * .4, r * .24);
  }
  // rounded box with vertical gradient and a gloss sheet on the top half
  function box(u, k, x, y, w, h, c, rx = 3, o = {}) {
    const id = u + k;
    return `<defs>${LG(id, vert3(c))}</defs><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="url(#${id})" stroke="${o.stroke || 'rgba(255,255,255,.9)'}" stroke-width="${o.sw ?? 1}"/>` +
      `<rect x="${f(x + 1)}" y="${f(y + 1)}" width="${f(w - 2)}" height="${f(h * .48)}" rx="${f(Math.max(0, rx - 1))}" fill="url(#${u}gs)"/>`;
  }
  // glass hemisphere sitting on y = by
  function dome(u, k, cx, by, r, tint = '#9cf0fa') {
    const id = u + k;
    return `<defs>${RG(id, [[0, WHITE, .75], [.55, tint, .32], [1, tint, .55]], { cx: .32, cy: .2, r: .9 })}</defs>` +
      `<path d="M${f(cx - r)} ${f(by)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(by)}Z" fill="url(#${id})" stroke="#fff" stroke-width="1.2"/>` +
      `<path d="M${f(cx - r * .72)} ${f(by - r * .38)}A${f(r * .8)} ${f(r * .8)} 0 0 1 ${f(cx - r * .1)} ${f(by - r * .84)}" fill="none" stroke="#fff" stroke-width="${f(Math.max(1.2, r * .12))}" stroke-linecap="round" opacity=".75"/>`;
  }
  // smooth random blob (continents, clouds, rocks)
  function blob(r, cx, cy, rad, n = 7, wob = .4, sx = 1) {
    const a0 = r() * 6.283, p = [];
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, d = rad * (1 - wob / 2 + r() * wob); p.push([cx + Math.cos(a) * d * sx, cy + Math.sin(a) * d]); }
    let d = `M${f((p[n - 1][0] + p[0][0]) / 2)} ${f((p[n - 1][1] + p[0][1]) / 2)}`;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; d += `Q${f(a[0])} ${f(a[1])} ${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`; }
    return d + 'Z';
  }
  // cute face: two dot eyes with catchlights, blush, small smile
  function face(cx, cy, s = 1, o = {}) {
    const c = o.ink || FACE, dx = 7 * s, er = (o.eye || 2.1) * s;
    let out = '';
    for (const x of [cx - dx, cx + dx]) out += `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(er)}" fill="${c}"/><circle cx="${f(x + er * .35)}" cy="${f(cy - er * .4)}" r="${f(er * .38)}" fill="#fff"/>`;
    if (o.blush !== false) for (const x of [cx - dx - 3.6 * s, cx + dx + 3.6 * s]) out += `<ellipse cx="${f(x)}" cy="${f(cy + 3.8 * s)}" rx="${f(2.6 * s)}" ry="${f(1.5 * s)}" fill="#ff8fb1" opacity=".62"/>`;
    out += o.grin
      ? `<path d="M${f(cx - 4.5 * s)} ${f(cy + 3.4 * s)}Q${f(cx)} ${f(cy + 8.5 * s)} ${f(cx + 4.5 * s)} ${f(cy + 3.4 * s)}Z" fill="#fff" stroke="${c}" stroke-width="${f(1.1 * s)}" stroke-linejoin="round"/>`
      : `<path d="M${f(cx - 3.2 * s)} ${f(cy + 3.4 * s)}Q${f(cx)} ${f(cy + 6.2 * s)} ${f(cx + 3.2 * s)} ${f(cy + 3.4 * s)}" fill="none" stroke="${c}" stroke-width="${f(1.3 * s)}" stroke-linecap="round"/>`;
    return out;
  }

  // ---------- element wrapper + fallback ----------
  function mk(vb, inner, w, h, group, label, u) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', vb);
    if (w != null) s.setAttribute('width', w);
    if (h != null) s.setAttribute('height', h);
    s.setAttribute('class', 'art art-' + group);
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', label);
    s.innerHTML = common(u) + inner;
    return s;
  }
  function fallback(group, kind, w, h) {
    const d = document.createElement('div');
    d.className = `art-fb art-fb-${group} is-${String(kind).replace(/[^a-z0-9-]/gi, '')}`;
    d.setAttribute('role', 'img'); d.setAttribute('aria-label', String(kind));
    if (w) { d.style.width = w + 'px'; d.style.height = (h || w) + 'px'; }
    return d;
  }
  const safe = (group, fn) => function (kind, ...a) {
    try { return fn(kind, ...a); } catch (e) { if (root.console) console.warn('art.' + group, kind, e); const sz = typeof a[a.length - 1] === 'number' ? a[a.length - 1] : (typeof a[1] === 'number' ? a[1] : 48); return fallback(group, kind, sz); }
  };

  // ======================================================================
  // planets
  // ======================================================================
  const PLANET = {
    ocean:    { c: ['#c4f4ff', '#2aa4ee', '#0a4f8c'], halo: '#8fe6ff', clouds: 3, ring: '#c8f2ff' },
    lush:     { c: ['#e6ffc6', '#5cc22f', '#21660f'], halo: '#c4ff9a', clouds: 3, ring: '#e8ffd0' },
    desert:   { c: ['#fff3c8', '#f5b94e', '#a8580c'], halo: '#ffe0a0', clouds: 0, ring: '#ffe7b4' },
    frozen:   { c: ['#ffffff', '#bfeaff', '#4f9fd6'], halo: '#e8f8ff', clouds: 2, ring: '#e4f6ff' },
    volcanic: { c: ['#ffc4a6', '#e2583c', '#5e1a16'], halo: '#ffad7a', clouds: 0, ring: '#ffd0a0' },
    crystal:  { c: ['#fdf0ff', '#c39bff', '#55309f'], halo: '#e8c8ff', clouds: 0, ring: '#f0dcff' },
    gas:      { c: ['#fff3dc', '#ffb37a', '#b4492a'], halo: '#ffdcb4', clouds: 0, ring: '#ffe7b4' },
    mushroom: { c: ['#fff0f8', '#ff8fc8', '#9a3370'], halo: '#ffc8e6', clouds: 1, ring: '#ffe0f0' },
    mystery:  { c: ['#f4ecff', '#9b6bff', '#2e1878'], halo: '#9cf0e0', clouds: 0, ring: '#c8fff0' },
  };
  const P_ALIAS = { jungle: 'lush', ice: 'frozen', lava: 'volcanic', sea: 'ocean', mysterious: 'mystery' };
  const GAS_PAL = [['#fff3dc', '#ffb37a', '#b4492a'], ['#e6fffb', '#4fd6c8', '#0b6f7a'], ['#f6ecff', '#b79bff', '#4f3196'], ['#fff6d6', '#ffd45c', '#b3700c']];

  function surface(type, r, u, pal) {
    const [, mid, dk] = pal; let s = '';
    if (type === 'ocean') {
      s += `<defs>${LG(u + 'ld', [[0, '#b8f58a'], [1, '#3fa61e']])}</defs>`;
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const x = 26 + r() * 48, y = 26 + r() * 48, z = 4 + r() * 8, rr = rng(r()); s += `<path d="${blob(rr, x, y, z * 1.3, 7, .35)}" fill="#ffe7a3"/>`; const rr2 = rng(r()); s += `<path d="${blob(rr2, x, y, z, 7, .4)}" fill="url(#${u}ld)"/>`; }
      for (let i = 0; i < 4; i++) { const x = 20 + r() * 50, y = 24 + r() * 52; s += `<path d="M${f(x)} ${f(y)}q3 -2 6 0t6 0" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".45"/>`; }
    } else if (type === 'lush') {
      for (let i = 0; i < 3; i++) s += `<path d="${blob(rng(r()), 24 + r() * 52, 24 + r() * 52, 9 + r() * 7, 7, .45)}" fill="#86e05a" opacity=".55"/>`;
      for (let i = 0; i < 2 + Math.floor(r() * 2); i++) s += `<path d="${blob(rng(r()), 26 + r() * 48, 28 + r() * 46, 4 + r() * 5)}" fill="#3aa8ec" stroke="#bff3ff" stroke-width=".8"/>`;
      for (let i = 0; i < 4; i++) s += `<path d="${blob(rng(r()), 20 + r() * 60, 22 + r() * 56, 4 + r() * 6, 6, .5)}" fill="#2b8a12" opacity=".6"/>`;
      for (let i = 0; i < 10; i++) s += `<circle cx="${f(20 + r() * 60)}" cy="${f(22 + r() * 56)}" r="${f(.9 + r() * 1.2)}" fill="#1f6b23" opacity=".55"/>`;
    } else if (type === 'desert') {
      for (let i = 0; i < 6; i++) { const y = 22 + i * 10 + r() * 4, b = 5 + r() * 6; s += `<path d="M10 ${f(y)}Q${f(30 + r() * 30)} ${f(y - b)} 90 ${f(y + r() * 4 - 2)}" fill="none" stroke="${dk}" stroke-width="${f(1.6 + r() * 1.6)}" stroke-linecap="round" opacity=".22"/>`; }
      for (let i = 0; i < 3; i++) s += `<path d="${blob(rng(r()), 26 + r() * 48, 30 + r() * 44, 3 + r() * 4, 6, .5)}" fill="${mix(mid, dk, .35)}" opacity=".7"/>`;
      if (r() < .7) { const x = 34 + r() * 30, y = 40 + r() * 24; s += `<circle cx="${f(x)}" cy="${f(y)}" r="3.6" fill="#7ed957"/><circle cx="${f(x)}" cy="${f(y)}" r="2.2" fill="#3aa8ec"/>`; }
    } else if (type === 'frozen') {
      s += `<ellipse cx="50" cy="${f(17 + r() * 3)}" rx="32" ry="${f(9 + r() * 4)}" fill="#fff"/><ellipse cx="50" cy="${f(84 - r() * 3)}" rx="30" ry="${f(8 + r() * 4)}" fill="#fff"/>`;
      for (let i = 0; i < 5; i++) { let x = 22 + r() * 56, y = 32 + r() * 36, d = `M${f(x)} ${f(y)}`; for (let j = 0; j < 3; j++) { x += r() * 10 - 5; y += r() * 8 - 2; d += `L${f(x)} ${f(y)}`; } s += `<path d="${d}" fill="none" stroke="#7cc4ee" stroke-width=".9" stroke-linejoin="round" opacity=".8"/>`; }
      for (let i = 0; i < 4; i++) s += `<path d="${blob(rng(r()), 24 + r() * 52, 30 + r() * 40, 4 + r() * 5)}" fill="#fff" opacity=".55"/>`;
    } else if (type === 'volcanic') {
      s += `<defs>${RG(u + 'vn', [[0, '#fff3a0'], [.35, '#ffb03a'], [.7, '#ff6a1a', .6], [1, '#ff6a1a', 0]], { cx: .5, cy: .5, r: .5 })}</defs>`;
      for (let i = 0; i < 4; i++) s += `<path d="${blob(rng(r()), 22 + r() * 56, 24 + r() * 52, 6 + r() * 8, 7, .5)}" fill="${dk}" opacity=".45"/>`;
      for (let i = 0; i < 3; i++) { let x = 24 + r() * 52, y = 22 + r() * 30, d = `M${f(x)} ${f(y)}`; for (let j = 0; j < 4; j++) { const nx = x + r() * 12 - 6, ny = y + 5 + r() * 6; d += `Q${f(x + r() * 8 - 4)} ${f((y + ny) / 2)} ${f(nx)} ${f(ny)}`; x = nx; y = ny; } s += `<path d="${d}" fill="none" stroke="#ff8a2e" stroke-width="2.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff3a0" stroke-width=".9" stroke-linecap="round"/>`; }
      for (let i = 0; i < 3; i++) s += `<circle cx="${f(26 + r() * 48)}" cy="${f(28 + r() * 44)}" r="${f(3 + r() * 3)}" fill="url(#${u}vn)"/>`;
    } else if (type === 'crystal') {
      const tones = [lite(mid, .65), mid, mix(mid, dk, .5)];
      for (let i = 0; i < 9; i++) { const x = 18 + r() * 64, y = 18 + r() * 64, z = 5 + r() * 9, a = r() * 6.28; const p = [0, 1, 2].map(j => [x + Math.cos(a + j * 2.1) * z, y + Math.sin(a + j * 2.1) * z]); s += `<path d="M${p.map(q => f(q[0]) + ' ' + f(q[1])).join('L')}Z" fill="${tones[i % 3]}" opacity="${f(.45 + r() * .35)}" stroke="#fff" stroke-width=".5" stroke-opacity=".6"/>`; }
      for (let i = 0; i < 3; i++) s += sparkle(24 + r() * 52, 24 + r() * 52, 2 + r() * 2, '#fff', .9);
    } else if (type === 'gas') {
      for (let y = 18, i = 0; y < 86; y += 6 + r() * 5, i++) { const h = 3 + r() * 4, w = r() * 4; s += `<path d="M10 ${f(y)}Q30 ${f(y - w)} 50 ${f(y)}T90 ${f(y)}L90 ${f(y + h)}Q70 ${f(y + h + w)} 50 ${f(y + h)}T10 ${f(y + h)}Z" fill="${i % 2 ? lite(mid, .5) : mix(mid, dk, .35)}" opacity=".55"/>`; }
      const x = 36 + r() * 28, y = 46 + r() * 16; s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="6.5" ry="3.6" fill="${mix(mid, dk, .5)}" opacity=".7"/><ellipse cx="${f(x - .6)}" cy="${f(y - .5)}" rx="3.6" ry="1.8" fill="${lite(mid, .6)}"/>`;
    } else if (type === 'mushroom') {
      for (let i = 0; i < 8; i++) { const x = 20 + r() * 60, y = 20 + r() * 60, z = 2.5 + r() * 5; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(z)}" fill="#fff" opacity=".85"/><circle cx="${f(x - z * .25)}" cy="${f(y - z * .25)}" r="${f(z * .45)}" fill="#ffe0f0"/>`; }
      s += `<path d="${blob(r, 50, 74, 16, 8, .35, 1.6)}" fill="#7ee0b0" opacity=".45"/>`;
    } else if (type === 'mystery') {
      for (let i = 0; i < 4; i++) { const rr = 10 + i * 6 + r() * 3, a = r() * 6.28, b = a + 1.6 + r() * 1.6; s += `<path d="M${f(50 + Math.cos(a) * rr)} ${f(50 + Math.sin(a) * rr)}A${f(rr)} ${f(rr)} 0 0 1 ${f(50 + Math.cos(b) * rr)} ${f(50 + Math.sin(b) * rr)}" fill="none" stroke="${i % 2 ? '#9cf0fa' : '#ffa6e0'}" stroke-width="${f(2 + r() * 2)}" stroke-linecap="round" opacity=".6"/>`; }
      for (let i = 0; i < 6; i++) s += `<circle cx="${f(24 + r() * 52)}" cy="${f(24 + r() * 52)}" r="${f(.8 + r() * 1.2)}" fill="#c8fff0"/>`;
    }
    return s;
  }
  function cloudPuff(r, x, y, w, op = .78) {
    return `<g opacity="${op}" fill="#fff"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(w * .32)}"/><ellipse cx="${f(x - w * .3)}" cy="${f(y - w * .18)}" rx="${f(w * .42)}" ry="${f(w * .3)}"/><ellipse cx="${f(x + w * .25)}" cy="${f(y - w * .22)}" rx="${f(w * .35 + r() * w * .1)}" ry="${f(w * .32)}"/></g>`;
  }
  function planet(type, seed, size = 64, o = {}) {
    const u = uid(), r = rng(String(type) + ':' + (seed ?? ''));
    let t = P_ALIAS[type] || type; if (!PLANET[t]) t = 'ocean';
    const P = PLANET[t], pal = t === 'gas' ? pick(r, GAS_PAL) : P.c;
    const label = (o.label || t[0].toUpperCase() + t.slice(1)) + ' planet';
    if (o.explored === false) {
      const inner = `<defs>${RG(u + 'b', [[0, '#a89ad8'], [.55, '#4f3f8f'], [1, '#1d1450']])}</defs>` +
        `<circle cx="50" cy="50" r="42" fill="none" stroke="#c2eafd" stroke-width="1.2" stroke-dasharray="3 4" opacity=".7"/>` +
        `<circle cx="50" cy="50" r="34" fill="url(#${u}b)"/>` + spec(u, 39, 36, 11, 6, -30, .5) +
        `<text x="50" y="61" text-anchor="middle" font-size="32" font-weight="700" font-family="Segoe UI, sans-serif" fill="#eaf8ff" opacity=".9">?</text>`;
      return mk('0 0 100 100', inner, size, size, 'planet', 'Unexplored planet', u);
    }
    const ring = o.ring ?? (t === 'gas' ? r() < .7 : false), moon = o.moon ?? false, faceOn = o.face ?? true;
    const clouds = o.clouds ?? P.clouds;
    let s = `<defs>${RG(u + 'b', [[0, pal[0]], [.55, pal[1]], [1, pal[2]]], { cx: .34, cy: .3, r: .78 })}` +
      `${RG(u + 'h', [[0, P.halo, 0], [.74, P.halo, 0], [.8, P.halo, .6], [1, P.halo, 0]], { cx: .5, cy: .5, r: .5 })}` +
      `${RG(u + 't', [[0, pal[2], 0], [.55, pal[2], 0], [1, deep(pal[2], .3), .72]], { cx: .32, cy: .28, r: .85 })}` +
      `${LG(u + 'rg', [[0, lite(P.ring, .4), .2], [.3, P.ring, .95], [.7, P.ring, .95], [1, deep(P.ring, .2), .3]], [0, 0, 1, 0])}` +
      `<clipPath id="${u}c"><circle cx="50" cy="50" r="34"/></clipPath><clipPath id="${u}rb"><rect x="-20" y="-20" width="140" height="70"/></clipPath><clipPath id="${u}rf"><rect x="-20" y="50" width="140" height="70"/></clipPath></defs>`;
    s += `<circle cx="50" cy="50" r="44" fill="url(#${u}h)"/>`;
    const ringSvg = clip => `<g transform="rotate(-18 50 50)" clip-path="url(#${u}${clip})"><ellipse cx="50" cy="50" rx="47" ry="11" fill="none" stroke="url(#${u}rg)" stroke-width="5"/><ellipse cx="50" cy="50" rx="41" ry="8.6" fill="none" stroke="#fff" stroke-width="1" opacity=".55"/></g>`;
    if (ring) s += ringSvg('rb');
    s += `<circle cx="50" cy="50" r="34" fill="url(#${u}b)"/>`;
    let cl = '';
    for (let i = 0; i < clouds; i++) cl += cloudPuff(r, 24 + r() * 52, 26 + r() * 48, 6 + r() * 6, .6 + r() * .25);
    s += `<g clip-path="url(#${u}c)">${surface(t, r, u, pal)}${cl}</g>`;
    s += `<circle cx="50" cy="50" r="34" fill="url(#${u}t)"/>`;
    s += `<circle cx="50" cy="50" r="33.2" fill="none" stroke="url(#${u}rm)" stroke-width="2.2"/>`;
    s += `<circle cx="50" cy="50" r="34" fill="none" stroke="#fff" stroke-width=".6" opacity=".5"/>`;
    s += spec(u, 38, 34, 12, 7, -32, .85) + `<circle cx="34" cy="31" r="2.2" fill="#fff" opacity=".9"/>`;
    if (faceOn) s += face(50, 52, 1.05);
    if (ring) s += ringSvg('rf');
    if (moon) s += shadow(u, 86, 26, 6, 2) + ball(u, 'mn', 84, 17, 7, '#c9d4e4', { lift: .8 });
    return mk('0 0 100 100', s, size, size, 'planet', label, u);
  }

  // ======================================================================
  // backdrops
  // ======================================================================
  const NEBULA = [
    ['#170d45', '#6a4cff', '#ff8fd8', '#52def0'], ['#032a4a', '#14c8e0', '#5fe0a8', '#c2eafd'], ['#2a0a3a', '#ff5fa2', '#ffc83d', '#b26bff'],
    ['#06292c', '#2bd9a8', '#ffe48a', '#8fd6fa'], ['#1b1340', '#a08bff', '#52def0', '#ffaa9c'], ['#05213f', '#2aa4ee', '#ff6f61', '#ffe48a'],
  ];
  const SKY = {
    day: ['#1689dc', '#8fd6fa', '#e4f6ff', '#fff7d6'], sunset: ['#5b3aa8', '#ff7aa8', '#ffc27a', '#ffe48a'], aurora: ['#032a4a', '#0b78b4', '#5fe0a8', '#b4f08a'],
    starry: ['#05112b', '#0a2a5c', '#1d3f7a', '#9cb8ff'], candy: ['#ff9ed2', '#ffc6e6', '#d9d0ff', '#fff0fa'], sakura: ['#ffb3cf', '#ffd6e4', '#fff0f5', '#fffaf0'],
    galaxy: ['#1a0f4a', '#4b2fa0', '#9b6bff', '#ff8fd8'],
  };
  function stars(r, n, w, h, op = 1) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(.3 + r() * r() * 1.4)}" fill="#fff" opacity="${f((.35 + r() * .65) * op)}"/>`;
    for (let i = 0; i < Math.round(n / 12); i++) s += sparkle(r() * w, r() * h, 2 + r() * 3, '#fff', .85 * op);
    return s;
  }
  function hills(u, k, w, h, y, c, r, amp = 18) {
    const id = u + k; let d = `M0 ${h}L0 ${f(y)}`;
    for (let x = 0; x < w; x += 80) d += `Q${f(x + 40)} ${f(y - amp * (.5 + r()))} ${f(x + 80)} ${f(y + (r() - .5) * amp * .6)}`;
    d += `L${w} ${h}Z`;
    return `<defs>${LG(id, [[0, lite(c, .35)], [.25, c], [1, deep(c, .3)]])}</defs><path d="${d}" fill="url(#${id})"/><path d="${d.split('L' + w)[0]}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".55"/>`;
  }
  function backdrop(kind = 'nebula', seed = 0, o = {}) {
    const u = uid(), W = 400, H = 240, r = rng(String(kind) + ':' + seed);
    let s = '';
    if (kind === 'nebula' || kind === 'space') {
      const pal = typeof seed === 'number' ? NEBULA[Math.abs(Math.floor(seed)) % NEBULA.length] : pick(rng(seed), NEBULA);
      s += `<defs>${RG(u + 'bg', [[0, mix(pal[0], pal[1], .35)], [1, pal[0]]], { cx: .3, cy: .25, r: 1 })}<filter id="${u}nb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter></defs>`;
      s += `<rect width="${W}" height="${H}" fill="url(#${u}bg)"/>`;
      const n = kind === 'space' ? 3 : 7;
      s += `<g filter="url(#${u}nb)">`;
      for (let i = 0; i < n; i++) s += `<path d="${blob(r, r() * W, r() * H, 40 + r() * 60, 7, .6, 1.6)}" fill="${pal[1 + i % 3]}" opacity="${f(.22 + r() * .3)}"/>`;
      s += `</g>` + stars(r, kind === 'space' ? 110 : 80, W, H);
      if (kind === 'nebula') { const x = 60 + r() * 280, y = 40 + r() * 160; s += `<g opacity=".5" transform="rotate(${f(r() * 60 - 30)} ${f(x)} ${f(y)})"><ellipse cx="${f(x)}" cy="${f(y)}" rx="22" ry="6" fill="${pal[3]}" filter="url(#${u}glo)"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="4" ry="2" fill="#fff"/></g>`; }
    } else if (kind === 'sky' || kind === 'island' || kind === 'sea') {
      const theme = SKY[seed] ? seed : 'day', pal = SKY[theme], night = theme === 'starry' || theme === 'galaxy' || theme === 'aurora';
      const horizon = kind === 'sky' ? 240 : 132;
      s += `<defs>${LG(u + 'sk', [[0, pal[0]], [.55, pal[1]], [1, pal[2]]])}${RG(u + 'sun', [[0, '#fff', 1], [.18, pal[3], .9], [.45, pal[3], .25], [1, pal[3], 0]], { cx: .5, cy: .5, r: .5 })}</defs>`;
      s += `<rect width="${W}" height="${H}" fill="url(#${u}sk)"/>`;
      if (night) s += stars(r, 70, W, horizon * .8, .9);
      if (theme === 'aurora') for (let i = 0; i < 3; i++) s += `<path d="M-10 ${f(40 + i * 16)}Q100 ${f(10 + i * 14)} 200 ${f(46 + i * 10)}T410 ${f(30 + i * 14)}" fill="none" stroke="${i % 2 ? '#5fe0a8' : '#9cf0fa'}" stroke-width="${f(10 + i * 4)}" opacity=".28" filter="url(#${u}glo)"/>`;
      s += `<circle cx="70" cy="48" r="${night ? 34 : 70}" fill="url(#${u}sun)"/>`;
      if (night) s += ball(u, 'mo', 70, 48, 14, '#e8eefc', { lift: .85 });
      else for (let i = 0; i < 5; i++) s += `<path d="M70 48L${f(70 + Math.cos(i * .35 - .2) * 420)} ${f(48 + Math.sin(i * .35 - .2) * 420)}L${f(70 + Math.cos(i * .35 - .14) * 420)} ${f(48 + Math.sin(i * .35 - .14) * 420)}Z" fill="#fff" opacity=".08"/>`;
      for (let i = 0; i < (night ? 2 : 5); i++) s += cloudPuff(r, 40 + r() * 340, 30 + r() * (horizon * .5), 22 + r() * 22, night ? .25 : .85);
      if (kind === 'sky') {
        s += hills(u, 'h1', W, H, 170, night ? '#1f6b5a' : '#85dc4f', r, 26) + hills(u, 'h2', W, H, 200, night ? '#174f44' : '#5cc22f', r, 20);
      } else {
        s += `<defs>${LG(u + 'sea', [[0, '#9cf0fa'], [.18, '#14c8e0'], [.6, '#0b78b4'], [1, '#064b7c']])}</defs><rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#${u}sea)"/>`;
        s += `<rect y="${horizon}" width="${W}" height="2" fill="#fff" opacity=".7"/>`;
        for (let i = 0; i < 7; i++) { const y = horizon + 10 + r() * (H - horizon - 20), x = r() * W; s += `<path d="M${f(x)} ${f(y)}q8 -3 16 0t16 0t16 0" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="${f(.25 + r() * .3)}"/>`; }
        for (let i = 0; i < 18; i++) s += `<circle cx="${f(r() * W)}" cy="${f(horizon + 30 + r() * (H - horizon - 30))}" r="${f(.6 + r() * 1.4)}" fill="#c2eafd" opacity=".45"/>`;
        for (let i = 0; i < 4; i++) s += `<path d="M${f(60 + i * 90 + r() * 30)} ${horizon}l-18 ${H - horizon}h14z" fill="#fff" opacity=".06"/>`;
        if (kind === 'island') {
          const ix = 240 + r() * 80;
          s += `<ellipse cx="${f(ix)}" cy="${horizon + 6}" rx="78" ry="14" fill="#ffe7a3"/><ellipse cx="${f(ix)}" cy="${horizon + 3}" rx="70" ry="10" fill="#fff3c8"/>`;
          s += `<path d="M${f(ix - 52)} ${horizon + 2}Q${f(ix - 20)} ${horizon - 30} ${f(ix + 10)} ${horizon - 8}Q${f(ix + 36)} ${horizon - 26} ${f(ix + 56)} ${horizon + 2}Z" fill="#5cc22f"/><path d="M${f(ix - 40)} ${horizon - 4}Q${f(ix - 20)} ${horizon - 24} ${f(ix)} ${horizon - 10}" fill="none" stroke="#b4f08a" stroke-width="2" stroke-linecap="round"/>`;
          s += `<g transform="translate(${f(ix - 38)} ${horizon - 58}) scale(1.05)">${palmInner(u, 'pi')}</g>`;
        }
        if (kind === 'sea') for (let i = 0; i < 8; i++) { const x = r() * W, y = horizon + 20 + r() * 90, z = 2 + r() * 6; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(z)}" fill="#fff" fill-opacity=".12" stroke="#fff" stroke-opacity=".7" stroke-width=".7"/>` + spec(u, x - z * .3, y - z * .35, z * .35, z * .22); }
      }
    } else if (kind === 'cave') {
      s += `<defs>${RG(u + 'bg', [[0, '#5a3fa0'], [.6, '#2a1a5e'], [1, '#120a30']], { cx: .5, cy: .55, r: .8 })}</defs><rect width="${W}" height="${H}" fill="url(#${u}bg)"/>`;
      for (let i = 0; i < 9; i++) { const x = i * 50 - 10 + r() * 20; s += `<path d="M${f(x)} 0L${f(x + 18 + r() * 16)} ${f(30 + r() * 40)}L${f(x + 40)} 0Z" fill="#1d1450" opacity=".85"/>`; }
      s += hills(u, 'cf', W, H, 205, '#3b2a78', r, 24);
      for (let i = 0; i < 6; i++) s += `<g transform="translate(${f(20 + r() * 360)} ${f(150 + r() * 60)}) scale(${f(.8 + r() * .8)})">${crystalCluster(u, 'cc' + i, i % 2 ? '#b26bff' : '#52def0', rng(r()))}</g>`;
      for (let i = 0; i < 4; i++) { const x = 30 + r() * 340, y = 200 + r() * 25; s += `<rect x="${f(x - 1.5)}" y="${f(y - 10)}" width="3" height="10" rx="1.5" fill="#e0d6ff"/><path d="M${f(x - 7)} ${f(y - 9)}Q${f(x)} ${f(y - 20)} ${f(x + 7)} ${f(y - 9)}Z" fill="#7ef0d0"/><circle cx="${f(x)}" cy="${f(y - 12)}" r="10" fill="#7ef0d0" opacity=".25" filter="url(#${u}glo)"/>`; }
      s += stars(r, 24, W, 200, .5);
    }
    const w = o.width ?? '100%', h = o.height ?? '100%';
    const el = mk(`0 0 ${W} ${H}`, s, w, h, 'backdrop', `${kind} backdrop`, u);
    el.setAttribute('preserveAspectRatio', o.fit || 'xMidYMid slice');
    return el;
  }

  // ======================================================================
  // ships (face right, viewBox 120 x 80)
  // ======================================================================
  const PAINTS = { aqua: '#4fc3f7', mint: '#5fe0a8', pink: '#ff8fc8', sunny: '#ffd34d', lilac: '#b39bff', coral: '#ff8a65', snow: '#eef6ff', rainbow: '#ff7eb6', gold: '#ffc83d', galaxy: '#6a4cff' };
  function paintStops(p) {
    if (p === 'rainbow') return [[0, '#ff6b6b'], [.25, '#ffd34d'], [.5, '#5fe0a8'], [.75, '#4fc3f7'], [1, '#b39bff']];
    if (p === 'galaxy') return [[0, '#ff9ed2'], [.45, '#6a4cff'], [1, '#1d0f5a']];
    if (p === 'gold') return [[0, '#fff6c8'], [.4, '#ffc83d'], [1, '#b06e00']];
    const c = PAINTS[p] || (/^#[0-9a-f]{3,6}$/i.test(p) ? p : PAINTS.aqua);
    return [[0, lite(c, .7)], [.45, c], [1, deep(c, .4)]];
  }
  const HULL = {
    explorer: 'M104 40C92 29 62 27 32 31Q22 40 32 49C62 53 92 51 104 40Z',
    defender: 'M26 40C26 17 88 14 100 40C88 66 26 63 26 40Z',
    colony: 'M24 46C22 26 66 20 94 34C104 42 98 56 82 60C62 66 30 64 24 46Z',
    cargo: 'M30 29H92Q104 29 104 40Q104 51 92 51H30Q24 51 24 40Q24 29 30 29Z',
    miner: 'M28 26H80Q90 26 92 34L106 40L92 46Q90 54 80 54H28Q20 54 20 40Q20 26 28 26Z',
    interceptor: 'M108 40L66 31L40 12L48 33L28 35L28 45L48 47L40 68L66 49Z',
    cruiser: 'M14 40C14 30 30 27 50 27H88Q110 30 112 40Q110 50 88 53H50C30 53 14 50 14 40Z',
    tourist: 'M22 44Q22 30 40 30H92Q108 32 108 44Q104 54 90 54H34Q22 54 22 44Z',
  };
  const ENGINE_X = { explorer: 30, defender: 28, colony: 26, cargo: 25, miner: 21, interceptor: 29, cruiser: 15, tourist: 24 };
  const COCKPIT = { explorer: [84, 37, 7], defender: [82, 36, 8], colony: [84, 40, 7], cargo: [92, 38, 7], miner: [72, 36, 7], interceptor: [80, 38, 5.5], cruiser: [96, 38, 7], tourist: [96, 40, 6] };
  function ship(cls = 'explorer', paint = 'aqua', size = 72, o = {}) {
    const u = uid(), c = HULL[cls] ? cls : 'explorer', d = HULL[c], ex = ENGINE_X[c];
    const accent = paint === 'snow' ? '#5cc0f6' : '#fff';
    let s = `<defs>${LG(u + 'p', paintStops(paint))}${RG(u + 'en', [[0, '#fff'], [.3, '#fff3b0'], [.6, '#ffb03a', .8], [1, '#ff6f61', 0]], { cx: .5, cy: .5, r: .5 })}${RG(u + 'cp', [[0, '#fff'], [.45, '#c9f3ff'], [1, '#2aa4ee']], { cx: .35, cy: .3, r: .8 })}<clipPath id="${u}hc"><path d="${d}"/></clipPath></defs>`;
    if (o.shadow !== false) s += shadow(u, 64, 72, 36, 4.5);
    // engine glow + flame, behind the hull
    s += `<ellipse cx="${ex - 8}" cy="40" rx="15" ry="9" fill="url(#${u}en)"/><path d="M${ex} 35Q${ex - 20} 40 ${ex} 45Q${ex - 9} 40 ${ex} 35Z" fill="#fff3b0" opacity=".95"/>`;
    // under-hull parts
    if (c === 'explorer') s += `<path d="M44 33L34 20H44L58 32Z M44 47L34 60H44L58 48Z" fill="url(#${u}p)" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/>`;
    if (c === 'cargo') s += box(u, 'k1', 38, 18, 18, 12, '#ffb03a', 3) + box(u, 'k2', 60, 18, 18, 12, '#14c8e0', 3) + box(u, 'k3', 48, 50, 20, 11, '#85dc4f', 3);
    if (c === 'miner') s += `<path d="M40 26L34 14H46L52 26Z M40 54L34 66H46L52 54Z" fill="#c0c8d4" stroke="#fff" stroke-width="1"/>`;
    if (c === 'tourist') for (let i = 0; i < 6; i++) s += `<circle cx="${38 + i * 9}" cy="42" r="2.6" fill="#c9f3ff" stroke="#fff" stroke-width=".8"/>`;
    if (c === 'cruiser') s += `<ellipse cx="56" cy="40" rx="9" ry="27" fill="none" stroke="url(#${u}p)" stroke-width="5"/>`;
    if (c === 'colony') s += `<path d="M27 44L10 30Q15 43 10 56Z" fill="url(#${u}p)" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/>`;
    // hull, gloss and rim
    s += `<path d="${d}" fill="url(#${u}p)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`;
    s += `<g clip-path="url(#${u}hc)"><ellipse cx="60" cy="24" rx="52" ry="15" fill="url(#${u}gl)" opacity=".9"/><ellipse cx="74" cy="62" rx="46" ry="13" fill="${RIM}" opacity=".32"/><path d="M14 46Q60 52 112 44" fill="none" stroke="${deep(PAINTS[paint] || '#4fc3f7', .3)}" stroke-width="1" opacity=".35"/></g>`;
    // class details on top
    if (c === 'explorer') s += `<line x1="56" y1="31" x2="56" y2="18" stroke="#fff" stroke-width="1.6"/><path d="M48 19Q56 11 64 19" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="56" cy="16" r="2.4" fill="#ffe066"/>`;
    if (c === 'defender') s += `<path d="M30 40H98" stroke="#fff" stroke-width="1.1" opacity=".7"/><path d="M46 22Q50 40 46 58M64 18Q68 40 64 62" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/><path d="M104 18Q118 40 104 62" fill="none" stroke="#9cf0fa" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 3" opacity=".9"/>`;
    if (c === 'colony') s += dome(u, 'gd', 58, 28, 13, '#b4f08a') + `<circle cx="53" cy="25" r="3.4" fill="#5cc22f"/><circle cx="61" cy="23" r="4" fill="#3fa61e"/><circle cx="66" cy="26" r="2.6" fill="#85dc4f"/>` + `<line x1="40" y1="30" x2="40" y2="14" stroke="#fff" stroke-width="1.3"/><path d="M40 14L49 17L40 20Z" fill="#5cc22f"/>`;
    if (c === 'cargo') s += `<path d="M40 40H86" stroke="#fff" stroke-width="1" opacity=".6" stroke-dasharray="5 3"/>`;
    if (c === 'miner') s += `<path d="M94 35L104 40L94 45" fill="none" stroke="#fff" stroke-width="1"/><path d="M93 36L98 44M97 35L101 41" stroke="${deep('#c0c8d4', .3)}" stroke-width="1"/><circle cx="46" cy="40" r="5" fill="#c0c8d4" stroke="#fff"/><circle cx="46" cy="40" r="1.8" fill="#7d8fa3"/>`;
    if (c === 'interceptor') s += `<path d="M40 14L52 33M40 66L52 47" stroke="#ff8a65" stroke-width="3" stroke-linecap="round"/><path d="M68 40H100" stroke="#fff" stroke-width="1.2" opacity=".6"/>`;
    if (c === 'cruiser') { s += `<ellipse cx="56" cy="40" rx="9" ry="27" fill="none" stroke="#fff" stroke-width="1" opacity=".7" stroke-dasharray="0 9 40 99"/>`; for (let i = 0; i < 4; i++) s += `<circle cx="${66 + i * 7}" cy="44" r="1.9" fill="#c9f3ff" stroke="#fff" stroke-width=".6"/>`; s += sparkle(34, 40, 5, '#ffe48a'); }
    // cockpit with the cute pilot face
    const [cx, cy, cr] = COCKPIT[c];
    s += `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="url(#${u}cp)" stroke="#fff" stroke-width="1.3"/>` + spec(u, cx - cr * .35, cy - cr * .45, cr * .45, cr * .25);
    if (cr >= 6 && o.face !== false) s += face(cx + .5, cy + .5, cr / 14, { blush: false });
    if (accent !== '#fff') s += `<path d="${d}" fill="none" stroke="${accent}" stroke-width=".8" opacity=".6"/>`;
    return mk('0 0 120 80', s, size, Math.round(size * 2 / 3), 'ship', `${c} ship`, u);
  }

  // ======================================================================
  // aliens + their ships
  // ======================================================================
  const FACTION_C = { blob: '#7fe36b', gremlin: '#5be07a', mushroom: '#ff6b6b', crystal: '#c39bff', robot: '#cfd8e3' };
  function alienBody(u, fk, q = '') {
    const g = u + q;
    let s = '';
    if (fk === 'blob') {
      s += `<defs>${RG(g + 'ab', [[0, '#e6ffd6', .95], [.5, '#7fe36b', .92], [1, '#2b8a12', .95]])}</defs>`;
      s += `<path d="M14 80Q8 34 50 22Q92 34 86 80Q76 90 66 82Q56 92 46 82Q34 92 14 80Z" fill="url(#${g}ab)" stroke="#fff" stroke-width="1.6"/>`;
      s += `<circle cx="30" cy="66" r="4" fill="#fff" opacity=".35"/><circle cx="70" cy="60" r="2.6" fill="#fff" opacity=".35"/><circle cx="62" cy="74" r="3.2" fill="#fff" opacity=".3"/>`;
      s += `<path d="M78 80Q80 90 76 94" stroke="#7fe36b" stroke-width="4" stroke-linecap="round" fill="none"/>`;
      s += spec(u, 36, 36, 12, 7) + face(50, 52, 1.6);
    } else if (fk === 'gremlin') {
      s += `<defs>${RG(g + 'ab', ball3('#5be07a'))}${LG(g + 'ae', [[0, '#b4f08a'], [1, '#2b8a12']])}</defs>`;
      s += `<path d="M28 46L4 20Q16 22 34 36Z M72 46L96 20Q84 22 66 36Z" fill="url(#${g}ae)" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><path d="M26 40L12 26M74 40L88 26" stroke="#ffa6cc" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`;
      s += `<circle cx="50" cy="56" r="30" fill="url(#${g}ab)" stroke="#fff" stroke-width="1.6"/><circle cx="50" cy="56" r="28" fill="none" stroke="url(#${u}rm)" stroke-width="3"/>` + spec(u, 38, 40, 11, 6);
      for (const x of [38, 62]) s += `<circle cx="${x}" cy="52" r="7.4" fill="#fff"/><circle cx="${x + 1}" cy="53" r="4" fill="${FACE}"/><circle cx="${x + 2.4}" cy="51.4" r="1.4" fill="#fff"/>`;
      s += `<path d="M36 66Q50 80 64 66Z" fill="#fff" stroke="${FACE}" stroke-width="1.6" stroke-linejoin="round"/><path d="M43 67V71M50 68V73M57 67V71" stroke="${FACE}" stroke-width="1"/>`;
      s += `<ellipse cx="28" cy="64" rx="4" ry="2.4" fill="#ff8fb1" opacity=".6"/><ellipse cx="72" cy="64" rx="4" ry="2.4" fill="#ff8fb1" opacity=".6"/>`;
    } else if (fk === 'mushroom') {
      s += `<defs>${LG(g + 'st', [[0, '#fffaf0'], [1, '#f0d6b0']], [0, 0, 1, 0])}${RG(g + 'cap', ball3('#ff6b6b'), { cx: .35, cy: .2, r: .9 })}</defs>`;
      s += `<rect x="30" y="42" width="40" height="46" rx="16" fill="url(#${g}st)" stroke="#fff" stroke-width="1.4"/>`;
      s += `<path d="M8 50Q10 10 50 10Q90 10 92 50Q50 58 8 50Z" fill="url(#${g}cap)" stroke="#fff" stroke-width="1.6"/>`;
      s += `<circle cx="30" cy="30" r="6" fill="#fff"/><circle cx="58" cy="22" r="5" fill="#fff"/><circle cx="76" cy="38" r="4.4" fill="#fff"/><circle cx="46" cy="40" r="3.4" fill="#fff"/>` + spec(u, 30, 22, 14, 6, -20, .7);
      s += face(50, 64, 1.3);
    } else if (fk === 'crystal') {
      const T = ['#f0dcff', '#c39bff', '#8a5ae0'];
      s += `<path d="M50 8L82 34L70 88H30L18 34Z" fill="${T[1]}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>`;
      s += `<path d="M50 8L50 34L18 34Z" fill="${T[0]}"/><path d="M50 8L82 34L50 34Z" fill="${T[1]}"/><path d="M18 34L50 34L30 88Z" fill="${mix(T[1], T[0], .4)}"/><path d="M82 34L50 34L70 88Z" fill="${T[2]}"/><path d="M50 34L30 88H70Z" fill="${mix(T[1], T[2], .4)}"/>`;
      s += `<path d="M50 8L82 34L70 88H30L18 34Z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><path d="M18 34H82" stroke="#fff" stroke-width=".9" opacity=".7"/>`;
      s += `<path d="M18 50L6 44L10 58Z M82 50L94 44L90 58Z" fill="${T[0]}" stroke="#fff" stroke-width="1"/>` + sparkle(66, 20, 4) + sparkle(28, 74, 3, '#fff', .8) + face(50, 54, 1.3);
    } else {
      s += `<line x1="50" y1="20" x2="50" y2="8" stroke="#9aa7b8" stroke-width="2.4"/>` + ball(u, q + 'bulb', 50, 7, 4.6, '#ff5b5b');
      s += box(u, q + 'rb', 16, 20, 68, 66, '#cfd8e3', 18);
      s += `<rect x="16" y="20" width="68" height="66" rx="18" fill="none" stroke="url(#${u}rm)" stroke-width="3"/>`;
      s += `<rect x="24" y="36" width="52" height="26" rx="10" fill="#0b3354"/><rect x="31" y="42" width="12" height="10" rx="4" fill="#5fe0ff"/><rect x="57" y="42" width="12" height="10" rx="4" fill="#5fe0ff"/><circle cx="34" cy="44.5" r="1.6" fill="#fff"/><circle cx="60" cy="44.5" r="1.6" fill="#fff"/>`;
      s += `<path d="M42 56Q50 60 58 56" fill="none" stroke="#5fe0ff" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="24" cy="70" rx="4" ry="2.4" fill="#ff8fb1" opacity=".7"/><ellipse cx="76" cy="70" rx="4" ry="2.4" fill="#ff8fb1" opacity=".7"/>`;
      s += `<circle cx="28" cy="78" r="1.6" fill="#9aa7b8"/><circle cx="72" cy="78" r="1.6" fill="#9aa7b8"/>`;
    }
    return s;
  }
  function alien(fk = 'blob', size = 56) {
    const u = uid(), k = FACTION_C[fk] ? fk : 'blob';
    return mk('0 0 100 100', shadow(u, 50, 92, 32, 5) + alienBody(u, k), size, size, 'alien', `${k} alien`, u);
  }
  function alienShip(fk = 'blob', size = 72, o = {}) {
    const u = uid(), k = FACTION_C[fk] ? fk : 'blob', c = FACTION_C[k];
    let s = `<defs>${LG(u + 'h', vert3(k === 'robot' ? '#b8c4d2' : c))}${RG(u + 'bm', [[0, '#fff3b0', .6], [1, '#fff3b0', 0]], { cx: .5, cy: 0, r: 1 })}</defs>`;
    if (o.beam) s += `<path d="M46 52L26 80H94L74 52Z" fill="url(#${u}bm)"/>`;
    s += shadow(u, 60, 74, 34, 4);
    const pilot = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})">${alienBody(u, k, 'p')}</g>`;
    if (k === 'blob') {
      s += pilot(47, 16, .26) + dome(u, 'd', 60, 38, 20, '#b4f08a');
      s += `<path d="M18 40Q60 26 102 40Q104 50 92 52Q84 60 76 52Q68 60 60 52Q52 60 44 52Q36 60 28 52Q16 50 18 40Z" fill="url(#${u}h)" stroke="#fff" stroke-width="1.4"/>`;
    } else if (k === 'gremlin') {
      s += pilot(49.5, 20, .21) + dome(u, 'd', 60, 38, 15, '#9cf0fa');
      s += `<path d="M30 36L22 22M90 36L98 22" stroke="#fff" stroke-width="1.6"/><circle cx="22" cy="21" r="3" fill="#ffe066"/><circle cx="98" cy="21" r="3" fill="#ffe066"/>`;
      s += `<ellipse cx="60" cy="44" rx="50" ry="9" fill="url(#${u}h)" stroke="#fff" stroke-width="1.4"/>`;
      s += `<path d="M14 46L6 52L18 50Z M106 46L114 52L102 50Z" fill="${c}" stroke="#fff"/>`;
    } else if (k === 'mushroom') {
      s += `<rect x="48" y="40" width="24" height="22" rx="9" fill="#fff1d6" stroke="#fff" stroke-width="1.2"/><circle cx="60" cy="52" r="5" fill="#c9f3ff" stroke="#fff"/>`;
      s += `<path d="M16 44Q20 10 60 10Q100 10 104 44Q60 50 16 44Z" fill="url(#${u}h)" stroke="#fff" stroke-width="1.5"/>`;
      s += `<circle cx="38" cy="28" r="5" fill="#fff"/><circle cx="62" cy="20" r="4.4" fill="#fff"/><circle cx="84" cy="32" r="4" fill="#fff"/><circle cx="56" cy="36" r="3" fill="#fff"/>`;
    } else if (k === 'crystal') {
      s += `<path d="M60 8L92 38L60 64L28 38Z" fill="#c39bff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><path d="M60 8L60 38L28 38Z" fill="#f0dcff"/><path d="M60 38L92 38L60 64Z" fill="#8a5ae0"/><path d="M28 38H92" stroke="#fff" stroke-width=".9"/>`;
      s += `<ellipse cx="60" cy="40" rx="44" ry="6" fill="none" stroke="#e0b8ff" stroke-width="2.4" opacity=".8"/>` + sparkle(80, 18, 4) + `<circle cx="60" cy="30" r="5.5" fill="#fdf0ff" stroke="#fff"/>` + face(60, 30, .32, { blush: false });
    } else {
      s += pilot(50, 17, .2) + dome(u, 'd', 60, 34, 14, '#9cf0fa');
      s += box(u, 'rb', 18, 34, 84, 18, '#b8c4d2', 9);
      for (let i = 0; i < 5; i++) s += `<circle cx="${30 + i * 15}" cy="43" r="2.6" fill="${['#ff5b5b', '#ffe066', '#5fe0ff', '#5fe0a8', '#ff8fc8'][i]}" stroke="#fff" stroke-width=".7"/>`;
      s += `<rect x="40" y="52" width="40" height="5" rx="2.5" fill="#7d8fa3"/>`;
    }
    if (k === 'blob' || k === 'gremlin' || k === 'robot') s += spec(u, 40, 37, 14, 3, -4, .7);
    for (const x of [40, 60, 80]) if (k !== 'crystal' && k !== 'robot') s += `<circle cx="${x}" cy="${k === 'mushroom' ? 44 : 47}" r="2" fill="#fff3b0"/>`;
    return mk('0 0 120 80', s, size, Math.round(size * 2 / 3), 'alienship', `${k} alien ship`, u);
  }

  // ======================================================================
  // decorations (viewBox 60 x 60, ground at y ~ 52)
  // ======================================================================
  function crystalCluster(u, k, c, r = Math.random) {
    let s = '';
    const spires = [[-9, 14, -12], [0, 22, 0], [9, 16, 12], [-3, 10, -26], [6, 9, 28]];
    for (const [dx, h, rot] of spires) {
      const w = 3.6 + h * .12, top = -h;
      s += `<g transform="translate(${dx} 0) rotate(${rot + (r() * 6 - 3)})"><path d="M${-w} 0L${-w} ${top + w}L0 ${top - w * .6}L${w} ${top + w}L${w} 0Z" fill="${c}"/><path d="M${-w} 0L${-w} ${top + w}L0 ${top - w * .6}L0 0Z" fill="${lite(c, .5)}"/><path d="M${w} 0L${w} ${top + w}L0 ${top - w * .6}L0 0Z" fill="${deep(c, .25)}"/><path d="M${-w} 0L${-w} ${top + w}L0 ${top - w * .6}L${w} ${top + w}L${w} 0" fill="none" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/></g>`;
    }
    return s + sparkle(-6, -16, 2.6) + sparkle(8, -10, 1.8, '#fff', .8);
  }
  function palmInner(u, k) {
    return `<defs>${LG(u + k + 't', [[0, '#e8b070'], [1, '#a86a2c']], [0, 0, 1, 0])}${LG(u + k + 'l', [[0, '#b4f08a'], [.5, '#3fa61e'], [1, '#1f6b23']])}</defs>` +
      `<path d="M30 54Q26 36 32 18" fill="none" stroke="url(#${u + k}t)" stroke-width="5" stroke-linecap="round"/><path d="M29 50h3M28 44h3M28 38h3M29 32h3M30 26h3" stroke="#8a5420" stroke-width="1" opacity=".6"/>` +
      ['M32 18Q16 10 6 22Q18 16 32 20Z', 'M32 18Q46 8 56 20Q44 15 32 20Z', 'M32 18Q22 4 12 6Q24 10 32 19Z', 'M32 18Q42 2 52 8Q40 8 32 19Z', 'M32 18Q36 6 30 0Q30 10 31 19Z']
        .map(d => `<path d="${d}" fill="url(#${u + k}l)" stroke="#fff" stroke-width=".6" stroke-opacity=".7"/>`).join('') +
      `<circle cx="29" cy="21" r="2.6" fill="#a86a2c"/><circle cx="34" cy="22" r="2.4" fill="#8a5420"/>`;
  }
  function decorInner(u, kind) {
    const gs = `<ellipse cx="30" cy="53" rx="20" ry="4" fill="url(#${u}sh)"/>`;
    switch (kind) {
      case 'bubble': return gs + `<circle cx="30" cy="30" r="20" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".85" stroke-width="1.2"/><circle cx="30" cy="30" r="19" fill="none" stroke="url(#${u}rm)" stroke-width="2.4"/><path d="M14 34A16 16 0 0 1 30 14" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>` + spec(u, 22, 21, 7, 4) + `<circle cx="40" cy="40" r="2" fill="#fff" opacity=".7"/>`;
      case 'crystals': case 'crystal': return gs + `<g transform="translate(30 52)">${crystalCluster(u, 'cr', '#b26bff')}</g>`;
      case 'flower': case 'glowflower': return gs + `<path d="M30 52Q28 40 30 30" stroke="#3fa61e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M30 44Q20 40 18 32Q28 34 30 44Z" fill="#5cc22f"/><circle cx="30" cy="24" r="14" fill="#ff8fd8" opacity=".3" filter="url(#${u}glo)"/>` + [0, 72, 144, 216, 288].map(a => `<ellipse cx="30" cy="16" rx="4.6" ry="8" fill="#ffa6e0" stroke="#fff" stroke-width=".7" transform="rotate(${a} 30 24)"/>`).join('') + ball(u, 'fc', 30, 24, 4.4, '#ffc83d');
      case 'holoring': return gs + `<ellipse cx="30" cy="50" rx="13" ry="4" fill="#b8c4d2" stroke="#fff"/><ellipse cx="30" cy="48" rx="9" ry="2.4" fill="#5fe0ff" opacity=".8"/><path d="M24 48L22 14H38L36 48Z" fill="#9cf0fa" opacity=".14"/><ellipse cx="30" cy="30" rx="16" ry="5" fill="none" stroke="#52def0" stroke-width="2" opacity=".9"/><ellipse cx="30" cy="22" rx="11" ry="3.4" fill="none" stroke="#9cf0fa" stroke-width="1.6" opacity=".8"/>` + ball(u, 'ho', 30, 26, 5, '#52def0') + `<ellipse cx="30" cy="30" rx="16" ry="5" fill="none" stroke="#52def0" stroke-width="5" opacity=".25" filter="url(#${u}glo)"/>`;
      case 'palm': return gs + `<g transform="translate(-2 0)">${palmInner(u, 'pm')}</g>`;
      case 'sphere': return gs + `<path d="M22 52L26 44H34L38 52Z" fill="#b8c4d2" stroke="#fff"/>` + `<circle cx="30" cy="26" r="18" fill="#c9f3ff" fill-opacity=".35" stroke="#fff" stroke-width="1.2"/><path d="M15 32Q22 26 30 32T45 32A16 16 0 0 1 15 32Z" fill="#5cc22f" opacity=".85"/><circle cx="24" cy="28" r="3" fill="#3fa61e"/><circle cx="36" cy="27" r="3.6" fill="#85dc4f"/>` + spec(u, 23, 16, 7, 4) + `<circle cx="30" cy="26" r="17" fill="none" stroke="url(#${u}rm)" stroke-width="2.4"/>`;
      case 'flowers': { let s = gs + `<path d="M8 52Q30 40 52 52Z" fill="#5cc22f"/>`; [[16, 40, '#ff8fc8'], [28, 34, '#ffc83d'], [40, 40, '#b39bff'], [22, 46, '#ff6f61'], [36, 47, '#52def0']].forEach(([x, y, c], i) => { s += `<path d="M${x} 52V${y}" stroke="#3fa61e" stroke-width="1.6"/>` + [0, 90, 180, 270].map(a => `<circle cx="${x}" cy="${y - 3}" r="2.6" fill="${c}" stroke="#fff" stroke-width=".5" transform="rotate(${a + i * 20} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.8" fill="#fff3b0"/>`; }); return s; }
      case 'fountain': return gs + `<path d="M10 42H50Q48 54 30 54Q12 54 10 42Z" fill="#b8c4d2" stroke="#fff" stroke-width="1.2"/><ellipse cx="30" cy="42" rx="20" ry="4" fill="#5cc0f6" stroke="#fff"/><rect x="27" y="22" width="6" height="20" rx="3" fill="#dfe7f0" stroke="#fff"/><path d="M30 22Q18 12 14 40M30 22Q42 12 46 40" fill="none" stroke="#9cf0fa" stroke-width="2" stroke-linecap="round" opacity=".85"/>` + [[16, 14, 3], [42, 10, 2.4], [30, 6, 3.4], [24, 18, 1.8]].map(([x, y, z]) => `<circle cx="${x}" cy="${y}" r="${z}" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-width=".7"/>`).join('');
      case 'statue': return gs + box(u, 'pl', 14, 40, 32, 13, '#dfe7f0', 3) + `<defs>${RG(u + 'st', ball3('#ffd34d', .8))}</defs><ellipse cx="30" cy="27" rx="13" ry="13" fill="url(#${u}st)" stroke="#fff"/><path d="M19 20L17 8L26 16Z M41 20L43 8L34 16Z" fill="#ffc83d" stroke="#fff" stroke-width=".8"/>` + spec(u, 25, 20, 5, 3) + face(30, 28, .7, { ink: '#8a5a00' });
      case 'lanterns': { let s = gs; for (const x of [16, 44]) s += `<rect x="${x - 1}" y="18" width="2" height="34" fill="#8a5420"/><path d="M${x - 1} 18H${x + 9}" stroke="#8a5420" stroke-width="1.6"/><circle cx="${x + 8}" cy="28" r="9" fill="#ffc83d" opacity=".3" filter="url(#${u}glo)"/>` + `<ellipse cx="${x + 8}" cy="28" rx="6" ry="7" fill="#ff8a65" stroke="#fff" stroke-width=".8"/><ellipse cx="${x + 8}" cy="28" rx="3.4" ry="7" fill="#ffc27a" opacity=".8"/><path d="M${x + 5} 21H${x + 11}M${x + 5} 35H${x + 11}" stroke="#b4492a" stroke-width="1.4"/>`; return s; }
      case 'jellylamp': return gs + `<path d="M22 52H38L35 46H25Z" fill="#b8c4d2" stroke="#fff"/><path d="M24 34Q22 44 25 46M30 34Q30 44 30 46M36 34Q38 44 35 46" fill="none" stroke="#ffa6e0" stroke-width="1.6" stroke-linecap="round"/><circle cx="30" cy="26" r="14" fill="#ff8fd8" opacity=".3" filter="url(#${u}glo)"/><path d="M16 34Q16 14 30 14Q44 14 44 34Q37 31 30 34Q23 31 16 34Z" fill="#ffa6e0" fill-opacity=".85" stroke="#fff" stroke-width="1"/>` + spec(u, 24, 20, 5, 3) + face(30, 26, .55, { blush: false });
      case 'chime': return gs + `<path d="M30 4V10M14 10H46" stroke="#9aa7b8" stroke-width="2" stroke-linecap="round"/>` + [16, 23, 30, 37, 44].map((x, i) => `<line x1="${x}" y1="10" x2="${x}" y2="14" stroke="#9aa7b8"/><rect x="${x - 2}" y="14" width="4" height="${18 + (i % 3) * 6}" rx="2" fill="#dfe7f0" stroke="#fff" stroke-width=".6"/>`).join('') + `<line x1="30" y1="36" x2="30" y2="42" stroke="#9aa7b8"/>` + ball(u, 'gc', 30, 46, 5, '#5be07a') + face(30, 46, .3, { blush: false });
      case 'sporelamp': return gs + `<rect x="26" y="30" width="8" height="22" rx="4" fill="#fff1d6" stroke="#fff"/><circle cx="30" cy="24" r="16" fill="#7ef0d0" opacity=".3" filter="url(#${u}glo)"/><path d="M12 32Q12 12 30 12Q48 12 48 32Q30 36 12 32Z" fill="#7ef0d0" stroke="#fff" stroke-width="1"/><circle cx="22" cy="22" r="2.6" fill="#fff" opacity=".9"/><circle cx="36" cy="19" r="2" fill="#fff" opacity=".9"/>` + spec(u, 22, 18, 6, 3) + [[10, 10], [50, 14], [44, 4], [16, 2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#c8fff0"/>`).join('');
      case 'geode': return gs + `<path d="M8 50Q6 30 22 22Q36 18 48 26Q56 36 52 50Z" fill="#9aa7b8" stroke="#fff" stroke-width="1.2"/><path d="M14 48Q14 32 26 28Q38 26 46 34Q48 42 46 48Z" fill="#3b2a78"/><g transform="translate(30 48) scale(.62)">${crystalCluster(u, 'gd', '#b26bff')}</g><path d="M46 12v8a2.6 2 0 1 1 -1.4 -1.8V12l6 -2v8a2.6 2 0 1 1 -1.4 -1.8V10.6Z" fill="#b26bff"/>`;
      case 'robobuddy': return gs + box(u, 'rbb', 18, 32, 24, 20, '#cfd8e3', 6) + box(u, 'rbh', 16, 12, 28, 22, '#dfe7f0', 8) + `<rect x="20" y="17" width="20" height="12" rx="5" fill="#0b3354"/><circle cx="26" cy="22" r="2" fill="#5fe0ff"/><circle cx="34" cy="22" r="2" fill="#5fe0ff"/><path d="M27 25.5Q30 27.5 33 25.5" stroke="#5fe0ff" stroke-width="1" fill="none" stroke-linecap="round"/><line x1="30" y1="12" x2="30" y2="6" stroke="#9aa7b8" stroke-width="1.4"/>` + ball(u, 'rbl', 30, 5, 2.4, '#ff5b5b') + `<path d="M42 38L50 26" stroke="#cfd8e3" stroke-width="3.4" stroke-linecap="round"/><circle cx="51" cy="24" r="3" fill="#dfe7f0" stroke="#fff"/>`;
      default: return gs + ball(u, 'dx', 30, 34, 14, '#5cc0f6');
    }
  }
  const DECOR = ['bubble', 'crystals', 'flower', 'holoring', 'palm', 'sphere', 'flowers', 'fountain', 'statue', 'lanterns', 'jellylamp', 'chime', 'sporelamp', 'geode', 'robobuddy'];
  function decor(kind = 'bubble', size = 56) {
    const u = uid();
    return mk('0 0 60 60', decorInner(u, kind), size, size, 'decor', `${kind} decoration`, u);
  }

  // ======================================================================
  // buildings (viewBox 100 x 100, ground pad centred at 50, 84)
  // ======================================================================
  const BUILDINGS = ['dome', 'farm', 'mine', 'solar', 'storage', 'spaceport', 'oxygen', 'water', 'lab', 'turret', 'park', 'climate', 'shield'];
  const DECOR_BUILD = ['flowers', 'fountain', 'statue', 'lanterns', 'jellylamp', 'chime', 'sporelamp', 'geode', 'robobuddy'];
  function hut(u, k, x, y, w, c) { return box(u, k, x, y, w, w * .75, c, 2) + `<path d="M${f(x - 2)} ${f(y + 1)}L${f(x + w / 2)} ${f(y - w * .5)}L${f(x + w + 2)} ${f(y + 1)}Z" fill="#ff8a65" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/><rect x="${f(x + w * .38)}" y="${f(y + w * .3)}" width="${f(w * .24)}" height="${f(w * .45)}" rx="1" fill="#8a5420"/>`; }
  function windows(x, y, n, gap = 7) { let s = ''; for (let i = 0; i < n; i++) s += `<rect x="${f(x + i * gap)}" y="${f(y)}" width="4" height="4" rx="1.2" fill="#c9f3ff" stroke="#fff" stroke-width=".5"/>`; return s; }
  function buildingInner(u, kind, L, r) {
    let s = '';
    switch (kind) {
      case 'dome':
        if (L >= 2) s += dome(u, 'd2', 22, 82, 12, '#9cf0fa') + hut(u, 'h3', 17, 75, 9, '#ffe48a');
        if (L >= 4) s += dome(u, 'd3', 78, 82, 12, '#9cf0fa') + hut(u, 'h4', 73, 75, 9, '#b4f08a');
        if (L >= 2) s += `<rect x="30" y="78" width="40" height="4" rx="2" fill="#dfe7f0" stroke="#fff" stroke-width=".6"/>`;
        s += hut(u, 'h1', 37, 66, 12, '#fff3c8') + hut(u, 'h2', 52, 70, 10, '#ffc6e6') + `<circle cx="62" cy="62" r="4" fill="#5cc22f"/><rect x="61.2" y="64" width="1.6" height="6" fill="#8a5420"/>`;
        s += dome(u, 'd1', 50, 82, 24 + L, '#9cf0fa');
        break;
      case 'farm': {
        const w = 26 + L * 3;
        s += `<path d="M${50 - w} 82V66A${w} 16 0 0 1 ${50 + w} 66V82Z" fill="#c9f3ff" fill-opacity=".45" stroke="#fff" stroke-width="1.2"/>`;
        for (let i = 0; i < 4 + L; i++) s += `<circle cx="${f(50 - w + 5 + i * (2 * w - 10) / (3 + L))}" cy="76" r="3.6" fill="${i % 2 ? '#5cc22f' : '#85dc4f'}"/>`;
        for (let i = 1; i < 4; i++) s += `<path d="M${f(50 - w + i * w / 2)} 82V${f(66 - 16 * Math.sin(Math.acos(Math.abs(i * w / 2 - w) / w)))}" stroke="#fff" stroke-width=".8" opacity=".7"/>`;
        s += `<path d="M${50 - w + 4} 62A${w - 4} 12 0 0 1 ${50 + 6} 52" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`;
        if (L >= 3) s += `<path d="M86 84V48" stroke="#dfe7f0" stroke-width="2.4"/>` + [0, 90, 180, 270].map(a => `<path d="M86 48L86 34L90 36Z" fill="#fff" stroke="#9aa7b8" stroke-width=".6" transform="rotate(${a + 20} 86 48)"/>`).join('') + `<circle cx="86" cy="48" r="2.4" fill="#ffc83d"/>`;
        if (L >= 2) s += `<path d="M18 88H82" stroke="#8a5420" stroke-width="3" stroke-linecap="round" opacity=".5"/>` + [24, 36, 48, 60, 72].map(x => `<circle cx="${x}" cy="86" r="2.6" fill="#3fa61e"/>`).join('');
        break; }
      case 'mine':
        s += `<path d="M24 84Q22 70 34 70Q40 64 46 72Q50 82 46 84Z" fill="#9aa7b8" stroke="#fff"/>` + [[30, 72, '#b26bff'], [38, 70, '#52def0'], [42, 76, '#ffc83d']].slice(0, 1 + Math.ceil(L / 2)).map(([x, y, c]) => `<path d="M${x} ${y}l3 -5l3 5l-3 3Z" fill="${c}" stroke="#fff" stroke-width=".5"/>`).join('');
        s += `<path d="M52 84L64 ${50 - L * 2}L76 84" fill="none" stroke="#7d8fa3" stroke-width="3.4" stroke-linejoin="round"/><path d="M56 74H72M60 64H68" stroke="#9aa7b8" stroke-width="2"/>`;
        s += `<line x1="64" y1="${50 - L * 2}" x2="64" y2="88" stroke="#dfe7f0" stroke-width="2"/>` + ball(u, 'wh', 64, 50 - L * 2, 5, '#ffc83d') + `<path d="M60 86L64 94L68 86Z" fill="#c0c8d4" stroke="#fff"/>`;
        if (L >= 2) s += box(u, 'cart', 78, 76, 14, 8, '#ff8a65', 2) + `<circle cx="81" cy="85" r="2" fill="#0b3354"/><circle cx="89" cy="85" r="2" fill="#0b3354"/>`;
        if (L >= 4) s += `<path d="M14 84L20 62L26 84" fill="none" stroke="#7d8fa3" stroke-width="2.4"/>` + ball(u, 'w2', 20, 62, 3.4, '#ffc83d');
        break;
      case 'solar': {
        s += `<defs>${LG(u + 'pv', [[0, '#8fd6fa'], [.5, '#1689dc'], [1, '#06345f']])}${RG(u + 'su', [[0, '#fff'], [.4, '#ffe48a', .8], [1, '#ffc83d', 0]], { cx: .5, cy: .5, r: .5 })}</defs><circle cx="76" cy="24" r="14" fill="url(#${u}su)"/>`;
        const n = Math.min(4, 1 + Math.ceil(L / 2)), w = 18, gap = 4, x0 = 50 - (n * w + (n - 1) * gap) / 2;
        for (let i = 0; i < n; i++) { const x = x0 + i * (w + gap); s += `<rect x="${f(x + w / 2 - 1)}" y="70" width="2" height="14" fill="#9aa7b8"/><path d="M${f(x)} 72L${f(x + 4)} 56H${f(x + w + 4)}L${f(x + w)} 72Z" fill="url(#${u}pv)" stroke="#fff" stroke-width="1"/><path d="M${f(x + 2)} 64H${f(x + w + 2)}M${f(x + w / 2 + 2)} 56L${f(x + w / 2)} 72" stroke="#fff" stroke-width=".6" opacity=".5"/><path d="M${f(x + 5)} 58L${f(x + 9)} 58L${f(x + 6)} 66Z" fill="#fff" opacity=".45"/>`; }
        break; }
      case 'storage': {
        const n = Math.min(3, 1 + Math.floor((L + 1) / 2));
        for (let i = 0; i < n; i++) { const x = 50 - n * 9 + i * 18 + 1, h = 30 + (i === Math.floor(n / 2) ? 8 : 0) + L * 2; s += box(u, 'si' + i, x, 84 - h, 16, h, ['#5cc0f6', '#ffc83d', '#85dc4f'][i], 8) + `<rect x="${x + 3}" y="${84 - h + 10}" width="10" height="2.4" rx="1.2" fill="#fff" opacity=".6"/>`; }
        s += box(u, 'cr', 66, 74, 12, 10, '#d9a066', 1.5) + `<path d="M66 74L78 84M78 74L66 84" stroke="#fff" stroke-width=".7" opacity=".6"/>`;
        break; }
      case 'spaceport':
        s += `<ellipse cx="42" cy="80" rx="30" ry="8" fill="#b8c4d2" stroke="#fff" stroke-width="1.2"/><ellipse cx="42" cy="80" rx="20" ry="5" fill="none" stroke="#ffc83d" stroke-width="1.4" stroke-dasharray="3 2"/><text x="42" y="82.6" font-size="7" font-weight="700" text-anchor="middle" fill="#fff" font-family="Segoe UI, sans-serif">H</text>`;
        s += `<g transform="translate(20 52) scale(.36)">${shipInnerMini()}</g>`;
        s += box(u, 'tw', 76, 50 - L * 3, 10, 34 + L * 3, '#dfe7f0', 5) + ball(u, 'tg', 81, 48 - L * 3, 7, '#5cc0f6') + windows(78.5, 62, 1);
        if (L >= 3) s += `<circle cx="18" cy="80" r="2" fill="#ff5b5b"/><circle cx="66" cy="80" r="2" fill="#5fe0a8"/><circle cx="81" cy="${38 - L * 3}" r="2.4" fill="#ff5b5b" stroke="#fff" stroke-width=".6"/>`;
        break;
      case 'oxygen':
        s += `<path d="M34 84L38 74H62L66 84Z" fill="#b8c4d2" stroke="#fff"/>`;
        s += `<path d="M38 66Q44 50 50 66M48 66Q56 46 62 66M42 66Q34 56 30 62" fill="none" stroke="#3fa61e" stroke-width="2.4" stroke-linecap="round"/><circle cx="44" cy="54" r="4" fill="#85dc4f"/><circle cx="57" cy="50" r="5" fill="#5cc22f"/><circle cx="50" cy="60" r="3.4" fill="#ff8fc8"/>`;
        s += `<circle cx="50" cy="58" r="20" fill="#c9f3ff" fill-opacity=".3" stroke="#fff" stroke-width="1.3"/><circle cx="50" cy="58" r="19" fill="none" stroke="url(#${u}rm)" stroke-width="2.4"/>` + spec(u, 42, 46, 7, 4);
        for (let i = 0; i < 2 + L; i++) { const x = 40 + r() * 22, y = 16 + r() * 22, z = 1.6 + r() * 2.6; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(z)}" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-width=".7"/>`; }
        break;
      case 'water':
        s += `<ellipse cx="50" cy="86" rx="22" ry="4" fill="#5cc0f6" stroke="#fff" stroke-width=".8"/><path d="M36 84L40 66M52 84L48 66" stroke="#9aa7b8" stroke-width="2.4"/>` + ball(u, 'tk', 44, 56, 15, '#2aa4ee', { stroke: '#fff', sw: 1.2 }) + `<path d="M36 58Q44 62 52 58" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/>`;
        s += `<path d="M58 60H70V74" fill="none" stroke="#dfe7f0" stroke-width="3" stroke-linejoin="round"/><path d="M70 76Q66 82 70 84Q74 82 70 76Z" fill="#5cc0f6" stroke="#fff" stroke-width=".7"/>`;
        if (L >= 3) s += `<path d="M76 84L78 70M86 84L84 70" stroke="#9aa7b8" stroke-width="2"/>` + ball(u, 'tk2', 81, 64, 9, '#14c8e0', { stroke: '#fff', sw: 1 });
        break;
      case 'lab': {
        const top = 46 - L * 3;
        s += box(u, 'wing', 58, 66, 26, 18, '#e4f6ff', 4) + windows(62, 72, 3);
        s += box(u, 'tw', 36, top, 22, 84 - top, '#f4fbff', 7) + windows(41, top + 14, 2, 8) + windows(41, top + 24, 2, 8);
        s += dome(u, 'ld', 47, top + 2, 13, '#b26bff') + `<path d="M44 ${top - 6}V${top - 10}H50V${top - 6}L53 ${top}H41Z" fill="#5fe0a8" stroke="#fff" stroke-width=".7"/>`;
        s += `<circle cx="72" cy="58" r="3" fill="#fff" fill-opacity=".3" stroke="#b26bff" stroke-width=".8"/><circle cx="78" cy="52" r="2" fill="#fff" fill-opacity=".3" stroke="#b26bff" stroke-width=".8"/>`;
        break; }
      case 'turret':
        s += `<g transform="rotate(-32 50 64)">${box(u, 'br', 50, 60, 30, 8, '#b8c4d2', 4)}<rect x="78" y="59" width="5" height="10" rx="2.5" fill="#52def0" stroke="#fff"/>${L >= 3 ? box(u, 'br2', 50, 52, 26, 6, '#b8c4d2', 3) : ''}</g>`;
        s += `<path d="M30 84A20 20 0 0 1 70 84Z" fill="#dfe7f0" stroke="#fff" stroke-width="1.2"/>` + spec(u, 40, 70, 7, 3) + `<path d="M34 78H66" stroke="#ff8a65" stroke-width="2.4"/>`;
        s += [[84, 26, 4], [76, 16, 2.6], [90, 12, 2]].map(([x, y, z]) => `<circle cx="${x}" cy="${y}" r="${z}" fill="#fff" fill-opacity=".25" stroke="#9cf0fa" stroke-width=".9"/>`).join('');
        break;
      case 'park': {
        const R = 22 + L;
        s += `<path d="M38 84L50 ${60 - R * .1}L62 84" fill="none" stroke="#9aa7b8" stroke-width="2.6" stroke-linejoin="round"/>`;
        s += `<circle cx="50" cy="56" r="${R}" fill="none" stroke="#fff" stroke-width="2"/><circle cx="50" cy="56" r="${R - 3}" fill="none" stroke="#ff8fc8" stroke-width="1.2"/>`;
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = 50 + Math.cos(a) * R, y = 56 + Math.sin(a) * R; s += `<line x1="50" y1="56" x2="${f(x)}" y2="${f(y)}" stroke="#fff" stroke-width=".7" opacity=".8"/><rect x="${f(x - 3.4)}" y="${f(y)}" width="6.8" height="5.4" rx="2" fill="${['#ff8fc8', '#ffc83d', '#52def0', '#85dc4f'][i % 4]}" stroke="#fff" stroke-width=".6"/>`; }
        s += ball(u, 'hub', 50, 56, 3.4, '#ffc83d');
        s += `<circle cx="16" cy="76" r="7" fill="#5cc22f"/><circle cx="84" cy="78" r="6" fill="#85dc4f"/>`;
        if (L >= 3) s += `<path d="M86 50Q84 60 86 70" stroke="#fff" stroke-width=".6" fill="none"/>` + ball(u, 'bal', 86, 44, 6, '#ff6f61');
        break; }
      case 'climate':
        s += `<path d="M44 84L48 34H52L56 84Z" fill="#dfe7f0" stroke="#fff" stroke-width="1"/>` + ball(u, 'cb', 50, 30, 6, '#52def0');
        for (let i = 0; i < Math.min(3, L); i++) s += `<ellipse cx="50" cy="${42 + i * 12}" rx="${16 + i * 4}" ry="${4 + i}" fill="none" stroke="${i % 2 ? '#5fe0a8' : '#52def0'}" stroke-width="1.6" opacity=".85"/>`;
        s += cloudPuff(r, 24, 22, 10, .9) + `<circle cx="80" cy="20" r="6" fill="#ffc83d"/><circle cx="80" cy="20" r="10" fill="#ffc83d" opacity=".25"/>`;
        break;
      case 'shield':
        s += hut(u, 'h1', 34, 70, 11, '#fff3c8') + hut(u, 'h2', 54, 72, 10, '#c9f3ff') + `<circle cx="70" cy="74" r="4" fill="#5cc22f"/>`;
        s += `<defs><pattern id="${u}hx" width="8" height="7" patternUnits="userSpaceOnUse"><path d="M2 0H6L8 3.5L6 7H2L0 3.5Z" fill="none" stroke="#9cf0fa" stroke-width=".6"/></pattern></defs>`;
        s += dome(u, 'sd', 50, 84, 34 + L, '#52def0') + `<path d="M${16 - L} 84A${34 + L} ${34 + L} 0 0 1 ${84 + L} 84Z" fill="url(#${u}hx)" opacity=".5"/>`;
        break;
      default:
        s += `<g transform="translate(20 32)">${decorInner(u, kind)}</g>`;
    }
    return s;
  }
  // a tiny generic ship used on the spaceport pad (no ids needed)
  function shipInnerMini() {
    return `<path d="${HULL.explorer}" fill="#5cc0f6" stroke="#fff" stroke-width="2.4"/><path d="M36 33Q66 26 100 38" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/><circle cx="84" cy="37" r="7" fill="#c9f3ff" stroke="#fff" stroke-width="2"/>`;
  }
  function building(kind = 'dome', level = 1, size = 80) {
    const u = uid(), L = clamp(Math.round(level || 1), 1, 5), r = rng(kind + ':' + L);
    const decorKind = DECOR_BUILD.includes(kind) || DECOR.includes(kind);
    let s = `<defs>${LG(u + 'pad', [[0, '#d6ffb0'], [.35, '#85dc4f'], [1, '#2b8a12']])}${LG(u + 'soil', [[0, '#c08a52'], [1, '#6e4320']])}</defs>`;
    s += shadow(u, 50, 92, 44, 6);
    s += `<path d="M10 84Q10 98 50 98Q90 98 90 84Z" fill="url(#${u}soil)"/><ellipse cx="50" cy="84" rx="40" ry="9" fill="url(#${u}pad)" stroke="#fff" stroke-width="1" stroke-opacity=".8"/><path d="M16 82Q50 74 84 82" fill="none" stroke="#fff" stroke-width="1.2" opacity=".45"/>`;
    const scale = decorKind ? 1 : .86 + L * .035;
    s += `<g transform="translate(50 84) scale(${f(scale * 100) / 100}) translate(-50 -84)">${buildingInner(u, decorKind ? kind : (BUILDINGS.includes(kind) ? kind : 'dome'), L, r)}</g>`;
    if (!decorKind && L >= 3) s += `<path d="M14 84V58" stroke="#fff" stroke-width="1.4"/><path d="M14 58L24 61L14 64Z" fill="${L >= 5 ? '#ffc83d' : '#5fe0a8'}" stroke="#fff" stroke-width=".6"/>`;
    if (!decorKind && L >= 5) s += sparkle(86, 20, 4, '#ffe48a') + sparkle(20, 34, 3, '#fff3b0') + sparkle(78, 44, 2.4, '#fff');
    return mk('0 0 100 100', s, size, size, 'building', `${kind} level ${L}`, u);
  }

  // ======================================================================
  // crops (viewBox 60 x 60, stage 0 seed .. 3 ripe)
  // ======================================================================
  const CROP = {
    carrot: { leaf: '#5cc22f', fruit: '#ff8a3d' }, moonberry: { leaf: '#2f8f6a', fruit: '#7a6bff' }, kelp: { leaf: '#2bd9a8', fruit: '#c9f3ff' },
    starfruit: { leaf: '#5cc22f', fruit: '#ffd34d' }, corn: { leaf: '#5cc22f', fruit: '#ffd34d' }, wheat: { leaf: '#c8b04a', fruit: '#ffd77a' },
    crystalflower: { leaf: '#3fa61e', fruit: '#e0b8ff' }, mushroom: { leaf: '#7ee0b0', fruit: '#7ef0d0' }, melon: { leaf: '#3fa61e', fruit: '#8a5ae0' },
  };
  const star5 = (cx, cy, R, rr) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? rr : R; d += (i ? 'L' : 'M') + f(cx + Math.cos(a) * q) + ' ' + f(cy + Math.sin(a) * q); } return d + 'Z'; };
  function cropPlant(u, k, C, ripe) {
    const fr = ripe ? C.fruit : mix(C.fruit, '#85dc4f', .65);
    let s = '';
    const leaf = (x, y, rot, len = 12, w = 4, c = C.leaf) => `<ellipse cx="${x}" cy="${f(y - len / 2)}" rx="${w}" ry="${f(len / 2)}" fill="${c}" stroke="#fff" stroke-width=".5" stroke-opacity=".6" transform="rotate(${rot} ${x} ${y})"/>`;
    switch (k) {
      case 'carrot': s += [-34, -12, 10, 32].map(a => leaf(30, 44, a, 18, 2.6)).join(''); if (ripe) s += `<path d="M24 44L30 58L36 44Z" fill="${fr}" stroke="#fff" stroke-width=".7"/><path d="M26 48H31M27.5 52H32" stroke="#c4561a" stroke-width=".8"/>`; else s += `<ellipse cx="30" cy="45" rx="4" ry="2" fill="${fr}"/>`; break;
      case 'moonberry': s += `<circle cx="22" cy="38" r="9" fill="${C.leaf}"/><circle cx="38" cy="38" r="9" fill="${deep(C.leaf, .15)}"/><circle cx="30" cy="30" r="10" fill="${lite(C.leaf, .15)}"/>`; for (const [x, y] of [[22, 34], [30, 26], [37, 33], [26, 40], [35, 41], [41, 28]]) s += ball(u, 'b' + x + y, x, y, ripe ? 3.2 : 2, fr); break;
      case 'kelp': for (const [x, c] of [[22, C.leaf], [30, deep(C.leaf, .15)], [38, lite(C.leaf, .2)]]) s += `<path d="M${x} 48Q${x - 6} 38 ${x} 30T${x} 12" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`; for (const [x, y] of [[18, 34], [34, 22], [42, 36], [26, 18]]) s += `<circle cx="${x}" cy="${y}" r="${ripe ? 3.4 : 1.8}" fill="#fff" fill-opacity=".3" stroke="#fff" stroke-width=".7"/>`; break;
      case 'starfruit': s += `<path d="${blob(rng('sf'), 30, 34, 13, 8, .3)}" fill="${C.leaf}"/><path d="${blob(rng('sf2'), 27, 30, 8, 7, .3)}" fill="${lite(C.leaf, .2)}"/>`; for (const [x, y] of [[22, 30], [36, 26], [32, 38]]) s += `<path d="${star5(x, y, ripe ? 5.4 : 3, ripe ? 2.4 : 1.4)}" fill="${fr}" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/>`; break;
      case 'corn': s += `<path d="M30 50V8" stroke="${C.leaf}" stroke-width="2.6" stroke-linecap="round"/>` + leaf(30, 46, -40, 22, 3) + leaf(30, 40, 42, 22, 3) + leaf(30, 30, -30, 16, 2.6); s += `<ellipse cx="35" cy="26" rx="${ripe ? 4 : 2.6}" ry="${ripe ? 9 : 6}" fill="${fr}" stroke="#fff" stroke-width=".6"/>` + (ripe ? `<path d="M33 20h4M33 24h4M33 28h4M33 32h4" stroke="#e0a800" stroke-width=".8"/>` : '') + `<path d="M31 34Q34 22 38 20" fill="none" stroke="#85dc4f" stroke-width="2"/>`; break;
      case 'wheat': for (const [x, rot] of [[22, -10], [30, 0], [38, 10]]) s += `<g transform="rotate(${rot} ${x} 50)"><path d="M${x} 50V14" stroke="${C.leaf}" stroke-width="1.6"/>${[14, 19, 24, 29].map(y => `<ellipse cx="${x - 2}" cy="${y}" rx="2" ry="3" fill="${fr}" transform="rotate(-25 ${x - 2} ${y})"/><ellipse cx="${x + 2}" cy="${y + 1}" rx="2" ry="3" fill="${fr}" transform="rotate(25 ${x + 2} ${y + 1})"/>`).join('')}</g>`; break;
      case 'crystalflower': s += `<path d="M30 50V24" stroke="${C.leaf}" stroke-width="2"/>` + leaf(30, 44, -50, 12, 3.4) + leaf(30, 40, 50, 12, 3.4); s += `<circle cx="30" cy="20" r="12" fill="#e0b8ff" opacity=".3" filter="url(#${u}glo)"/>` + [0, 60, 120, 180, 240, 300].map(a => `<path d="M30 20L27 ${ripe ? 9 : 13}L30 ${ripe ? 6 : 11}L33 ${ripe ? 9 : 13}Z" fill="${a % 120 ? fr : lite(fr, .4)}" stroke="#fff" stroke-width=".5" transform="rotate(${a} 30 20)"/>`).join('') + `<circle cx="30" cy="20" r="2.6" fill="#fff"/>` + (ripe ? sparkle(42, 10, 3) : ''); break;
      case 'mushroom': s += `<path d="${blob(rng('ms'), 30, 48, 12, 7, .3, 1.5)}" fill="${C.leaf}" opacity=".7"/>`; for (const [x, h, w, c] of [[22, 12, 8, fr], [36, 18, 10, ripe ? '#ff8fd8' : fr], [30, 8, 6, '#9cf0fa']]) { const hh = ripe ? h : h * .55, ww = ripe ? w : w * .6; s += `<rect x="${x - 1.6}" y="${48 - hh}" width="3.2" height="${hh}" rx="1.6" fill="#fff1d6"/><path d="M${f(x - ww)} ${f(48 - hh + 1)}Q${x} ${f(48 - hh - ww * 1.2)} ${f(x + ww)} ${f(48 - hh + 1)}Z" fill="${c}" stroke="#fff" stroke-width=".6"/>` + (ripe ? `<circle cx="${x}" cy="${f(48 - hh - 2)}" r="${ww}" fill="${c}" opacity=".3" filter="url(#${u}glo)"/>` : ''); } break;
      case 'melon': s += `<path d="M10 48Q18 36 28 44T46 40" fill="none" stroke="${C.leaf}" stroke-width="2"/><path d="M46 40q4 -6 0 -8" fill="none" stroke="${C.leaf}" stroke-width="1.2"/>` + leaf(16, 44, -40, 12, 5) + leaf(40, 42, 30, 12, 5); s += `<defs>${RG(u + 'ml', ball3(fr, .6))}</defs><ellipse cx="30" cy="${ripe ? 40 : 44}" rx="${ripe ? 13 : 7}" ry="${ripe ? 10 : 5.4}" fill="url(#${u}ml)" stroke="#fff" stroke-width=".8"/>` + (ripe ? `<path d="M22 33Q20 40 22 47M30 30V50M38 33Q40 40 38 47" fill="none" stroke="#5fe0a8" stroke-width="1.6" opacity=".7"/>` + spec(u, 25, 35, 4, 2.4) + sparkle(44, 28, 2.4) : ''); break;
    }
    return s;
  }
  function crop(kind = 'carrot', stage = 3, size = 48) {
    const u = uid(), k = CROP[kind] ? kind : 'carrot', C = CROP[k], st = clamp(Math.round(stage || 0), 0, 3);
    let s = `<defs>${LG(u + 'mo', [[0, '#c08a52'], [1, '#6e4320']])}</defs>` + shadow(u, 30, 55, 22, 3.4);
    s += `<path d="M8 52Q10 42 30 42Q50 42 52 52Q52 56 30 56Q8 56 8 52Z" fill="url(#${u}mo)" stroke="#fff" stroke-width=".8" stroke-opacity=".6"/><path d="M14 47Q30 43 46 47" fill="none" stroke="#e0b080" stroke-width="1.2" opacity=".7"/>`;
    if (st === 0) s += `<ellipse cx="30" cy="45" rx="3.4" ry="2.4" fill="#d9a066" stroke="#fff" stroke-width=".6"/><circle cx="24" cy="48" r=".9" fill="#8a5420"/><circle cx="37" cy="47" r=".9" fill="#8a5420"/>`;
    else if (st === 1) s += `<path d="M30 46V34" stroke="${C.leaf}" stroke-width="1.8" stroke-linecap="round"/><path d="M30 37Q22 36 21 30Q28 30 30 37Z M30 35Q38 33 39 27Q32 27 30 35Z" fill="${lite(C.leaf, .15)}" stroke="#fff" stroke-width=".5"/>`;
    else s += `<g transform="translate(30 50) scale(${st === 2 ? .7 : 1}) translate(-30 -50)">${cropPlant(u, k, C, st === 3)}</g>`;
    if (st === 3) s += sparkle(48, 14, 2.6, '#fff3b0');
    return mk('0 0 60 60', s, size, size, 'crop', `${k} stage ${st}`, u);
  }

  // ======================================================================
  // resource icons (viewBox 32 x 32)
  // ======================================================================
  const ICON_ALIAS = { points: 'bubbles', bubble: 'bubbles', seed: 'seeds', crystals: 'crystal', tech: 'alientech', rare: 'quantum' };
  function iconInner(u, k) {
    switch (k) {
      case 'food': return `<path d="M10 10L23 23Q21 28 13 25Q6 18 10 10Z" fill="url(#${u}a)" stroke="#fff" stroke-width=".8"/><defs>${LG(u + 'a', [[0, '#ffc27a'], [1, '#e2582c']], [0, 0, 1, 1])}</defs><path d="M10 10Q6 4 9 2M10 10Q4 8 2 10M10 10Q10 5 14 4" stroke="#5cc22f" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M13 15l2 -1M15 19l2.4 -1.2M18 22l2 -1" stroke="#c4561a" stroke-width=".9"/>` + spec(u, 12.5, 13.5, 3, 1.4, 45);
      case 'energy': return ball(u, 'o', 16, 16, 13, '#ffc83d', { lift: .75 }) + `<path d="M18 5L9 18H15L13 27L23 13H17Z" fill="#fff" stroke="#e08a00" stroke-width=".9" stroke-linejoin="round"/>`;
      case 'metal': return `<defs>${LG(u + 'm', [[0, '#ffffff'], [.5, '#b8c4d2'], [1, '#5d6f86']], [0, 0, 1, 1])}</defs><path d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5Z" fill="url(#${u}m)" stroke="#fff" stroke-width="1"/><circle cx="16" cy="16" r="5" fill="#7d8fa3" stroke="#fff"/><path d="M8 10.5L16 6L24 10.5" fill="none" stroke="#fff" stroke-width="1.2" opacity=".8"/>`;
      case 'minerals': return `<defs>${RG(u + 'r1', ball3('#b8a48a', .65))}${RG(u + 'r2', ball3('#9aa7b8', .65))}</defs><ellipse cx="16" cy="28" rx="13" ry="2.4" fill="url(#${u}sh)"/><path d="M3 26Q2 16 11 14Q19 13 20 22Q20 27 13 28Q5 28 3 26Z" fill="url(#${u}r1)" stroke="#fff" stroke-width=".8"/><path d="M15 26Q14 18 22 16Q30 16 30 24Q29 28 22 28Q16 28 15 26Z" fill="url(#${u}r2)" stroke="#fff" stroke-width=".8"/>` + spec(u, 8, 18, 3, 1.6) + spec(u, 21, 19, 3, 1.6);
      case 'crystal': return `<path d="M16 3L27 12L16 29L5 12Z" fill="#c39bff" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><path d="M5 12H27L16 3Z" fill="#f0dcff"/><path d="M16 12L11 12L16 29Z" fill="#e0b8ff"/><path d="M16 12H27L16 29Z" fill="#8a5ae0"/><path d="M5 12H27" stroke="#fff" stroke-width=".7"/>` + sparkle(24, 5, 2.4);
      case 'titanium': return `<defs>${LG(u + 't', [[0, '#c2eafd'], [.5, '#2aa4ee'], [1, '#0a4f8c']])}</defs><path d="M4 22L9 11H27L23 22Z" fill="url(#${u}t)" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><path d="M4 22H23V26H4Z" fill="#0a4f8c" stroke="#fff" stroke-width=".8"/><path d="M23 22L27 11V15L23 26Z" fill="#06345f" stroke="#fff" stroke-width=".8"/><path d="M10 13H25" stroke="#fff" stroke-width="1.4" opacity=".7"/>`;
      case 'quantum': return `<circle cx="16" cy="16" r="12" fill="#b26bff" opacity=".28" filter="url(#${u}glo)"/><ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#52def0" stroke-width="1.3" transform="rotate(30 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#ff8fd8" stroke-width="1.3" transform="rotate(-30 16 16)"/>` + sparkle(16, 16, 8, '#fff') + sparkle(16, 16, 4, '#e0b8ff');
      case 'alientech': return ball(u, 'at', 16, 18, 11, '#5be07a') + `<path d="M10 9L6 3M22 9L26 3" stroke="#5be07a" stroke-width="1.6" stroke-linecap="round"/><circle cx="6" cy="3" r="1.8" fill="#ffe066"/><circle cx="26" cy="3" r="1.8" fill="#ffe066"/>` + face(16, 18, .5, { blush: false }) + `<rect x="9" y="25" width="14" height="4" rx="1.4" fill="#0b3354" opacity=".8"/><path d="M11 27h2M15 27h2M19 27h2" stroke="#5fe0ff" stroke-width="1"/>`;
      case 'science': return `<defs>${LG(u + 'l', [[0, '#b4f08a'], [1, '#2bd9a8']])}</defs><path d="M12 3H20M13 3V12L5 25Q4 29 9 29H23Q28 29 27 25L19 12V3" fill="#fff" fill-opacity=".45" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M8.6 20H23.4L26 25Q26.4 27.6 23 27.6H9Q5.6 27.6 6 25Z" fill="url(#${u}l)"/><circle cx="13" cy="23" r="1.6" fill="#fff" opacity=".8"/><circle cx="18" cy="25" r="1" fill="#fff" opacity=".8"/><path d="M14.4 6V11" stroke="#fff" stroke-width="1.4" opacity=".8"/>`;
      case 'seeds': return `<defs>${LG(u + 's', [[0, '#fff3c8'], [1, '#d9a066']])}</defs><rect x="6" y="5" width="20" height="24" rx="3" fill="url(#${u}s)" stroke="#fff" stroke-width="1"/><path d="M6 10H26" stroke="#c08a52" stroke-width="1"/><path d="M16 24V17" stroke="#3fa61e" stroke-width="1.6"/><path d="M16 19Q11 18 11 14Q15 14 16 19Z M16 18Q21 16 21 12Q17 12 16 18Z" fill="#5cc22f"/>`;
      case 'decor': return `<path d="M9 18H23L21 28H11Z" fill="#ff8a65" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><path d="M9 18H23" stroke="#fff" stroke-width="1.6"/><path d="M16 18V11" stroke="#3fa61e" stroke-width="1.4"/>` + [0, 72, 144, 216, 288].map(a => `<ellipse cx="16" cy="5.8" rx="2.4" ry="3.6" fill="#ff8fd8" stroke="#fff" stroke-width=".5" transform="rotate(${a} 16 9)"/>`).join('') + `<circle cx="16" cy="9" r="2" fill="#ffc83d"/>`;
      case 'bubbles': return `<circle cx="13" cy="17" r="10" fill="#9cf0fa" fill-opacity=".35" stroke="#fff" stroke-width="1.1"/><circle cx="13" cy="17" r="9.4" fill="none" stroke="url(#${u}rm)" stroke-width="1.8"/>` + spec(u, 9.5, 12.5, 4, 2.4) + `<circle cx="24" cy="9" r="5" fill="#9cf0fa" fill-opacity=".35" stroke="#fff" stroke-width=".9"/>` + spec(u, 22.4, 7.2, 2, 1.2) + `<circle cx="25" cy="23" r="3" fill="#9cf0fa" fill-opacity=".35" stroke="#fff" stroke-width=".8"/>`;
      default: return ball(u, 'df', 16, 16, 11, '#5cc0f6');
    }
  }
  const ICONS = ['food', 'energy', 'metal', 'minerals', 'crystal', 'titanium', 'quantum', 'alientech', 'science', 'seeds', 'decor', 'bubbles'];
  function icon(res = 'bubbles', size = 20) {
    const u = uid(), k = ICON_ALIAS[res] || res;
    return mk('0 0 32 32', iconInner(u, k), size, size, 'icon', `${k}`, u);
  }

  // ======================================================================
  // colonist
  // ======================================================================
  function colonist(hue = 190, size = 22) {
    const u = uid(), c = hslHex(hue, 80, 65);
    const s = shadow(u, 16, 29, 9, 2) + `<line x1="16" y1="9" x2="16" y2="4" stroke="#fff" stroke-width="1.2"/>` + ball(u, 'an', 16, 3.6, 2, '#ffe066') + ball(u, 'bd', 16, 18, 11, c, { stroke: '#fff', sw: 1 }) + face(16, 18, .42);
    return mk('0 0 32 32', s, size, size, 'colonist', 'colonist', u);
  }
  function hslHex(h, sat, l) {
    sat /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = sat * Math.min(l, 1 - l);
    const F = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
    return '#' + F(0) + F(8) + F(4);
  }

  // ---------- public API ----------
  const api = {
    planet: safe('planet', planet), backdrop: safe('backdrop', backdrop), ship: safe('ship', ship),
    alien: safe('alien', alien), alienShip: safe('alienship', alienShip), building: safe('building', building),
    crop: safe('crop', crop), icon: safe('icon', icon), decor: safe('decor', decor), colonist: safe('colonist', colonist),
    fallback,
    markup(fn, ...a) { const e = api[fn] && api[fn](...a); return e ? e.outerHTML : ''; },
    lists: {
      planets: Object.keys(PLANET), backdrops: ['nebula', 'space', 'sky', 'sea', 'island', 'cave'], skies: Object.keys(SKY),
      ships: Object.keys(HULL), paints: Object.keys(PAINTS), factions: Object.keys(FACTION_C),
      buildings: BUILDINGS.concat(DECOR_BUILD), crops: Object.keys(CROP), icons: ICONS, decor: DECOR,
    },
    version: '1.0.0',
  };
  root.AeroArt = api;
  if (!('art' in root)) root.art = api;
})(typeof window !== 'undefined' ? window : globalThis);
