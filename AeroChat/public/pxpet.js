// Pixel pet (pixel stage 3): draws the virtual pet as chunky pixel art on a canvas, client-side.
// window.AeroPxPet.draw(pet, size, pal) -> <canvas>; pal = [light, mid, dark] from PET_COLORS in index.html.
// Same inputs as petSVG: species (bubblet/cloudlet/sproutling/starling), color, level 1-5, mood, hat; mood 'egg' = egg.
(function () {
  'use strict';
  const W = 40, NAVY = '#10304f';
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

  function Grid() {
    const px = new Array(W * W).fill(null);
    const g = {
      set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < W && c) px[y * W + x] = c; },
      rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, c); },
      line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) g.set(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, c); },
      // fill a mask with outline, top-left light, bottom-right shade
      shade(on, P) {
        for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
          if (!on(x, y)) continue;
          const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
          g.set(x, y, edge ? P.o : (!on(x - 1, y - 1) || !on(x, y - 2)) ? P.hi : (!on(x + 1, y + 1) || !on(x, y + 2)) ? P.sh : P.b);
        }
      },
      px,
    };
    return g;
  }
  const discs = list => (x, y) => list.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * .5);

  const BODY = {
    bubblet: { top: 12, ey: 23, on: (x, y) => y <= 35 && ((x - 19.5) / 12.5) ** 2 + ((y - 24) / (y < 24 ? 12 : 11.5)) ** 2 <= 1 && (y > 14 || Math.abs(x - 19.5) < (y - 10) * 2.2) },
    cloudlet: { top: 12, ey: 24, on: discs([[12, 27, 7], [19.5, 20, 8.5], [27, 26, 7.5], [19.5, 28, 8]]) },
    sproutling: { top: 15, ey: 25, on: discs([[19.5, 25, 10.5]]) },
    starling: { top: 11, ey: 25, on: (x, y) => { const a = Math.atan2(y - 25, x - 19.5) + Math.PI / 2, r = Math.hypot(x - 19.5, y - 25); return r <= 8.5 + 5.5 * Math.max(0, Math.cos(5 * a)) ** .8 + 1; } },
  };

  function face(g, md, ey) {
    const L = 15, R = 23;
    if (md === 'sleep' || md === 'gone') { for (const x of [L, R]) { g.set(x - 1, ey, NAVY); g.set(x, ey + 1, NAVY); g.set(x + 1, ey + 1, NAVY); g.set(x + 2, ey, NAVY); } }
    else if (md === 'sick') { for (const x of [L, R]) { g.line(x - 1, ey - 1, x + 2, ey + 2, NAVY); g.line(x + 2, ey - 1, x - 1, ey + 2, NAVY); } }
    else {
      const h = md === 'sad' ? 2 : 3;
      for (const x of [L, R]) { g.rect(x, ey, 2, h, NAVY); g.set(x, ey, '#ffffff'); }
      if (md === 'sad') { g.line(L - 2, ey - 3, L + 1, ey - 2, NAVY); g.line(R + 3, ey - 3, R, ey - 2, NAVY); }
      if (md === 'naughty') { g.line(L - 1, ey - 2, L + 2, ey - 3, NAVY); g.line(R + 2, ey - 2, R - 1, ey - 3, NAVY); }
    }
    if (md !== 'sick') { g.rect(L - 3, ey + 3, 2, 1, '#ff8fb1'); g.rect(R + 3, ey + 3, 2, 1, '#ff8fb1'); }
    const m = ey + 5, c = 19;
    if (md === 'sad') { g.set(c - 1, m + 1, NAVY); g.set(c, m, NAVY); g.set(c + 1, m, NAVY); g.set(c + 2, m + 1, NAVY); }
    else if (md === 'ok' || md === 'sleep' || md === 'gone') g.rect(c, m, 2, 1, NAVY);
    else if (md === 'sick') { g.set(c - 1, m, NAVY); g.set(c, m + 1, NAVY); g.set(c + 1, m, NAVY); g.set(c + 2, m + 1, NAVY); }
    else if (md === 'naughty') { g.set(c - 1, m, NAVY); g.set(c, m + 1, NAVY); g.set(c + 1, m + 1, NAVY); g.set(c + 2, m, NAVY); g.set(c + 3, m - 1, NAVY); }
    else { g.set(c - 1, m, NAVY); g.set(c, m + 1, NAVY); g.set(c + 1, m + 1, NAVY); g.set(c + 2, m, NAVY); }
  }

  function hat(g, kind, t, ey) {
    if (kind === 'party') { for (let y = 0; y < 9; y++) g.rect(19.5 - (y >> 1) - .5, t - 9 + y, 1 + (y >> 1) * 2, 1, y % 3 === 2 ? '#ffe066' : '#ff8fb1'); g.rect(19, t - 11, 2, 2, '#ffe066'); }
    if (kind === 'bow') { g.rect(25, t - 1, 3, 4, '#ff6fa8'); g.rect(30, t - 1, 3, 4, '#ff6fa8'); g.rect(28, t, 2, 2, '#d83a7a'); g.set(25, t - 1, '#ffd0e4'); }
    if (kind === 'flowers') for (const [x, c] of [[12, '#ff8fb1'], [16, '#ffe066'], [20, '#ffffff'], [24, '#ffe066'], [28, '#ff8fb1']]) { g.rect(x, t - 1, 2, 2, c); g.set(x + 1, t + 1, '#4cbf3c'); }
    if (kind === 'crown') { g.rect(14, t - 4, 12, 4, '#ffcf3f'); for (const x of [14, 19, 25]) g.rect(x, t - 6, 1, 2, '#ffcf3f'); g.set(19, t - 3, '#ff4d6a'); g.set(16, t - 2, '#5fb0f0'); g.set(23, t - 2, '#5fb0f0'); g.line(14, t, 25, t, '#c98a10'); }
    if (kind === 'halo') for (let a = 0; a < 6.28; a += .15) g.set(19.5 + Math.cos(a) * 8, t - 5 + Math.sin(a) * 2, '#ffd75e');
    if (kind === 'shades') { g.rect(12, ey - 1, 7, 4, '#173a5e'); g.rect(21, ey - 1, 7, 4, '#173a5e'); g.rect(19, ey, 2, 1, '#173a5e'); g.rect(13, ey, 2, 1, '#8fb8e0'); g.rect(22, ey, 2, 1, '#8fb8e0'); }
    if (kind === 'headphones') { for (let a = Math.PI; a <= 2 * Math.PI; a += .08) g.set(19.5 + Math.cos(a) * 12, ey - 2 + Math.sin(a) * (ey - t + 6), '#4a5a6e'); g.rect(5, ey - 4, 4, 7, '#ff6f61'); g.rect(31, ey - 4, 4, 7, '#ff6f61'); g.set(5, ey - 4, '#ffb0a8'); g.set(31, ey - 4, '#ffb0a8'); }
  }

  function render(g, scale, cls) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = W;
    const x = cv.getContext('2d');
    g.px.forEach((c, i) => { if (c) { x.fillStyle = c; x.fillRect(i % W, Math.floor(i / W), 1, 1); } });
    cv.className = 'pxpet ' + (cls || '');
    cv.style.width = cv.style.height = scale + 'px';
    cv.style.imageRendering = 'pixelated'; cv.style.display = 'block';
    return cv;
  }

  function draw(pet, size = 76, pal = ['#e9fbff', '#7fdcff', '#2aa2e0']) {
    const g = Grid(), P = { o: mix(pal[2], '#0a1430', .45), b: pal[1], hi: pal[0], sh: pal[2] };
    // soft shadow
    for (let x = 10; x < 30; x++) { g.set(x, 37, '#b8cce0'); if (x > 12 && x < 27) g.set(x, 38, '#d4e0ec'); }
    if (pet.mood === 'egg') {
      g.shade((x, y) => y >= 8 && y <= 36 && ((x - 19.5) / (y < 22 ? 9 + (y - 8) * .2 : 11.8)) ** 2 + ((y - 23) / 13.5) ** 2 <= 1, P);
      for (const [x, y] of [[15, 20], [23, 27], [20, 14], [14, 30]]) g.rect(x, y, 2, 2, pal[2]);
      g.rect(15, 12, 2, 3, '#ffffff');
      return render(g, Math.round(size * .8), 'egg');
    }
    const sp = BODY[pet.species] ? pet.species : 'bubblet', B = BODY[sp], lvl = Math.max(1, Math.min(5, pet.level || 1));
    if (sp === 'sproutling') { g.line(19, 15, 19, 9, '#3f9c2a'); g.shade(discs([[15, 9, 3]]), { o: '#2f7a1a', b: '#7fdc52', hi: '#d6ffb8', sh: '#5fc23a' }); g.shade(discs([[24, 8, 3]]), { o: '#2f7a1a', b: '#5fc23a', hi: '#b8f090', sh: '#3fa82a' }); }
    g.shade(B.on, P);
    const t = B.top;
    g.rect(13, t + 3, 3, 2, '#ffffff'); g.set(12, t + 5, '#ffffff');
    face(g, pet.mood || 'happy', B.ey);
    if (pet.hat) hat(g, pet.hat, t, B.ey);
    if (lvl >= 3) [[3, 10], [36, 14], [4, 32], [35, 31], [20, 1], [1, 21]].slice(0, lvl === 3 ? 3 : 6).forEach(([x, y]) => { g.set(x, y, '#fff7b0'); g.set(x - 1, y, '#ffe066'); g.set(x + 1, y, '#ffe066'); g.set(x, y - 1, '#ffe066'); g.set(x, y + 1, '#ffe066'); });
    return render(g, Math.round(size * (0.8 + lvl * 0.05) * 1.15), 'lv' + lvl);
  }

  // little pixel icons for the habitat (poop)
  function poop(size = 18) {
    const g = Grid();
    const P = { o: '#4a2a10', b: '#9a6a3a', hi: '#c89a6a', sh: '#7a4a20' };
    g.shade(discs([[20, 30, 9], [20, 22, 6.5], [20, 15, 4]]), P);
    g.rect(16, 21, 2, 2, NAVY); g.rect(22, 21, 2, 2, NAVY);
    return render(g, size, 'poop');
  }
  window.AeroPxPet = { draw, poop };
})();
