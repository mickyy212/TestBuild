// Night mode (stage 47): from 9 PM to 10 AM Eastern the page on a computer turns dark. Puts .night on <html>; the looks are in night.css, which is
// only fetched when night comes. Not on phones (they have their own dark look), not in the admin's new layout, not with ?classic or ?nopixel, and not
// while Star Colonies is open (#galaxy.on), which keeps its own look. Preferences > General > "Light or dark" decides: auto, light or dark.
// ?night and ?day in the address force it, for tests and for a look. With ?quiet (the screen tests) auto stays day, or they would differ by the hour; ?quiet&auto doesn't. tools/night-css.js uses the colour part below to write night.css.
(function () {
  // ---------- colours: what a daytime colour becomes at night ----------
  const NAMED = { white: '#ffffff', black: '#000000', gold: '#ffd700', red: '#ff0000', navy: '#000080' };
  function parse(c) { // -> [r, g, b, alpha], or null when it is no plain colour
    c = String(c).trim().toLowerCase(); c = NAMED[c] || c;
    let m = /^#([0-9a-f]{3,8})$/.exec(c);
    if (m && m[1].length !== 5 && m[1].length !== 7) { const h = m[1].length < 6 ? [...m[1]].map(x => x + x).join('') : m[1]; const n = h.match(/../g).map(x => parseInt(x, 16)); return [n[0], n[1], n[2], n.length > 3 ? +(n[3] / 255).toFixed(3) : 1]; }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(c);
    return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4] / (m[5] ? 100 : 1)] : null;
  }
  const lum = ([r, g, b]) => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; return [!d ? 0 : 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), !d ? 0 : d / (1 - Math.abs(2 * l - 1)), l]; }
  function rgb(h, s, l) { const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
  const out = (c, a = 1) => a < 1 ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})` : '#' + c.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
  const INK = .5, GROUND = .07; // every text at least this light, every ground at most this light: 4.5 to 1 or better between any two
  const change = f => c => { const p = parse(c); return p ? f(p, hsl(p)) : c; };
  const ink = change((p, [h, s, l]) => {
    if (lum(p) >= INK) return out(p, p[3]);
    if (s < .3 || l < .22) return l < .3 ? out([230, 239, 255], p[3]) : out([184, 203, 236], p[3]); // black and grey words
    let n = Math.max(l, .6), c = rgb(h, s, n); while (lum(c) < INK && n < 1) c = rgb(h, s, n += .01);
    return out(c, p[3]);
  });
  const ground = change((p, [h, s, l]) => {
    if (lum(p) <= GROUND) return out(p, p[3]);
    if (l > .97 || s < .08) return out(l > .9 ? [20, 32, 63] : rgb(220, .4, .16 + (1 - l) * .12), p[3]);
    let n = .17 + (1 - l) * .28, c = rgb(h, Math.min(.75, s * .6 + .12), n); while (lum(c) > GROUND && n > 0) c = rgb(h, Math.min(.75, s * .6 + .12), n -= .01);
    return out(c, p[3]);
  });
  const edge = change((p, [h, s, l]) => s < .08 ? out(l > .5 ? [43, 74, 128] : [79, 134, 204], p[3]) : out(rgb(h, Math.min(.6, s), l > .6 ? .34 : .52), p[3]));
  // ---------- when it is night ----------
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }); // follows daylight saving time
  const isNight = (d = new Date()) => { const h = +clock.format(d); return h >= 21 || h < 10; };

  const colours = { parse, lum, contrast, ink, ground, edge, out, isNight };
  if (typeof document === 'undefined') { module.exports = colours; return; } // the tool

  // ---------- on or off ----------
  const html = document.documentElement, q = location.search, KEY = 'aeroTheme';
  const force = /[?&]night\b/.test(q) ? 'dark' : /[?&]day\b/.test(q) ? 'light' : '';
  const still = /[?&]quiet\b/.test(q) && !/[?&]auto\b/.test(q);
  const MODES = ['auto', 'light', 'dark'];
  let mode = 'auto'; try { if (MODES.includes(localStorage[KEY])) mode = localStorage[KEY]; } catch { /* private mode: auto until signed on */ } // kept here too, so the page starts in the right look
  const fits = () => html.classList.contains('px') && html.classList.contains('hm') && !html.classList.contains('phone') && !html.classList.contains('dc') && !document.getElementById('galaxy')?.classList.contains('on');
  let sheet = false;
  function apply() {
    const m = force || mode, on = fits() && (m === 'dark' || (m === 'auto' && !still && isNight()));
    if (on && !sheet) {
      sheet = true;
      if (document.readyState === 'loading' && !document.body) document.write('<link rel="stylesheet" href="/night.css">'); // part of the page, so nothing shows in day colours first
      else { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/night.css'; document.head.appendChild(l); }
    }
    if (html.classList.contains('night') !== on) html.classList.toggle('night', on);
  }
  apply();
  setInterval(apply, 20000);
  document.addEventListener('visibilitychange', apply);
  const watch = n => n && new MutationObserver(apply).observe(n, { attributes: true, attributeFilter: ['class'] });
  watch(html); // a phone, or the admin's new layout
  addEventListener('DOMContentLoaded', () => { watch(document.getElementById('galaxy')); apply(); });

  window.AeroNight = {
    theme(t) { mode = MODES.includes(t) ? t : 'auto'; try { localStorage[KEY] = mode; } catch { /* only until the next reload */ } apply(); },
    ink, ground, contrast, parse, isNight, get on() { return html.classList.contains('night'); }, get mode() { return mode; },
  };
})();
