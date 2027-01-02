// What the two night tests look with (ui-night-test, ui-night-civ-test): every visible word against the colour that is really behind it, taken from a picture of the screen.
const C = require('../public/night.js');

// runs in the page: every visible piece of text, with its place and colour
const WORDS = `const out = [], seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) {
    const t = n.data.trim(), e = n.parentElement; if (!/[\\p{L}\\p{N}]/u.test(t) || !e || e.closest('script, style, option, #ccPocket, .px-ic, .hab-bg')) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getClientRects()[0]; if (!r || r.width < 4 || r.height < 6 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) continue;
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!at || !(at === e || e.contains(at) || at.contains(e))) continue;
    const s = getComputedStyle(e); let op = 1, hide = false; for (let p = e; p; p = p.parentElement) { const q = getComputedStyle(p); op *= +q.opacity; if (q.overflowY !== 'visible' && p !== document.body && p !== document.documentElement) { const b = p.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) hide = true; } /* half scrolled away */ if (q.visibility === 'hidden') hide = true; } if (hide || op < .1 || parseFloat(s.fontSize) < 6) continue;
    const col = s.webkitTextFillColor || s.color; if (/, 0\\)$/.test(col)) continue;
    out.push({ t: t.slice(0, 40), c: col, op, size: parseFloat(s.fontSize), bold: +s.fontWeight >= 700, off: !!e.closest(':disabled'), scene: !!e.closest('.cv-scene, .cv-map'), r: [r.left, r.top, r.width, r.height], who: (e.id ? '#' + e.id : '') + '.' + String(e.className.baseVal ?? e.className).slice(0, 40) + ' in ' + (e.closest('.float')?.dataset.win || e.closest('[id]')?.id || '') });
  } return out;`;

module.exports = ({ shot, js, check, windows = '.float, #app > .col.win, #app > .stack > .win', skip = () => false }) => {
  const bright = []; // windows with a big white patch left
  async function look(name) {
    const p = await shot(name), { width: W, height: H } = p.getSize(), px = p.toBitmap(), real = Math.round(Math.sqrt(px.length / 4 / (W * H))) || 1, RW = W * real, words = await js(WORDS);
    if (!Array.isArray(words)) return check(words, name + ': could not read the words');
    const at = (x, y) => { const i = (Math.round(y * real) * RW + Math.round(x * real)) * 4; return [px[i + 2], px[i + 1], px[i]]; };
    const poor = [];
    for (const q of words) {
      if (skip(q)) continue;
      const [x, y, ww, h] = q.r, n = new Map(); // the colour most of its box has: the ground
      for (let j = 1; j < h - 1; j++) for (let i = 0; i < ww; i++) { const c = at(Math.min(W - 1, x + i), Math.min(H - 1, y + j)); if (c[0] === undefined) continue; const k = c.map(v => v >> 3).join(); const o = n.get(k); if (o) o[0]++; else n.set(k, [1, c]); }
      const g = [...n.values()].sort((a, b) => b[0] - a[0])[0]; if (!g) continue;
      const c = C.parse(q.c); if (!c) continue; const a = c[3] * q.op, k = C.contrast(c.slice(0, 3).map((v, i) => v * a + g[1][i] * (1 - a)), g[1]);
      const need = q.off || q.op < 1 || q.size >= 24 || (q.bold && q.size >= 18.6) ? 3 : 4.5; if (k < need) poor.push(`${k.toFixed(1)} "${q.t}" ${q.c} on ${g[1].join()} ${q.who}`);
    }
    check(!poor.length, `${name}: all ${words.length} words can be read`, poor.slice(0, 12));
    // no big white patch left behind
    const wins = await js(`return [...document.querySelectorAll('${windows}')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.win || e.querySelector('.titlebar')?.textContent.trim().slice(0, 20), Math.max(0, r.left), Math.max(0, r.top), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)]; });`);
    for (const [n, l, t, r, b] of wins) { let s = 0, f = 0; for (let y = t; y < b; y += 3) for (let x = l; x < r; x += 3) { const c = at(Math.min(W - 1, x), Math.min(H - 1, y)); s++; if (c[0] > 190 && c[1] > 190 && c[2] > 190) f++; } if (f / s > .12) bright.push(`${name}/${n} ${Math.round(f / s * 100)}%`); }
  }
  return { look, bright };
};
