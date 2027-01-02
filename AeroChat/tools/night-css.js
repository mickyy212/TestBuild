// Writes public/night.css: the night look (stage 47), made from the daytime stylesheets. Run it again after changing colours in one of them:
//   node tools/night-css.js          writes the file
//   node tools/night-css.js check    exit code 1 when the file is out of date (tests/night-test.js does the same)
// Every rule that sets a colour, ground, border or shadow is copied with .night in front and its colours turned (public/night.js has the sums). All of
// them get exactly one class more, so they beat the daytime rules and keep their order among each other. For that, "none" and "transparent" come along too.
// What can't be worked out (glossy buttons, art, a few inline colours) is written by hand in tools/night-hand.css, added at the end.
const fs = require('fs'), path = require('path');
const C = require('../public/night.js'), PUB = path.join(__dirname, '..', 'public'), OUT = path.join(PUB, 'night.css');
const read = f => fs.readFileSync(path.join(PUB, f), 'utf8').replace(/\r\n/g, '\n');
const SHEETS = ['base', 'aero', 'chat', 'scene', 'handmade', 'pixel', 'daily'];

// ---------- a small reader: rules, @media around them, and declarations; quotes and brackets are respected ----------
function cut(s, sep) { // split at sep, outside quotes and brackets
  const r = []; let d = 0, q = '', a = 0;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === sep && !d) { r.push(s.slice(a, i)); a = i + 1; } }
  return [...r, s.slice(a)].map(x => x.trim()).filter(Boolean);
}
function rules(s) {
  const r = []; let i = 0;
  while (i < s.length) {
    let q = '', d = 0, j = i; for (; j < s.length; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(') d++; else if (c === ')') d--; else if (!d && (c === '{' || c === ';')) break; }
    if (j >= s.length) { if (s.slice(i).trim()) throw new Error('left over: ' + s.slice(i, i + 80)); break; }
    if (s[j] === ';') { i = j + 1; continue; } // @import and the like
    const head = s.slice(i, j).trim(); let n = 1, k = j + 1; q = '';
    for (; k < s.length && n; k++) { const c = s[k]; if (q) { if (c === '\\') k++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '{') n++; else if (c === '}') n--; }
    r.push([head, s.slice(j + 1, k - 1)]); i = k;
  }
  return r;
}

// ---------- which parts stay out, and which keep their own colours ----------
const OUTSIDE = /#galaxies|\.phone\b|\.dc\b|\.dc-|\.dcdark|#phoneTabs|#phoneInstall|\.sp-/; // phones and the admin's layout: no rule at all
const KEEP = /(^|[\s>])\.(st|swatch|px-swatch|unread|dot|orb|cc-orb|rec-dot)(?![\w-])|\.snd-bar|\.snd-play|\.dm-unread|\.fr-heart|\.hab-|\.habitat|\.aero-scene|\.signon-scene|\.ph-(ufo|scene|spark|fishbub|gate|lanes|bimg)|\.pet-anim|\.cp-(bit|act|z)|\.px-bub|\.chat-vid|\.vr-cams|\.pic-view|\.art-|\.sunb|\.xbtn|slider-thumb|\.mp-lcd|\.meter i|\.bar i|\.(gstar|gplanet|cloud|bub|sun-rays|sun-glow|ring|pat-pad|ufo-mini|orb)(?![\w-])|\.ph-(moon|zap|bub|banner)|\.aero-(orb|bubble|sparkle)|\.home-/; // small bright marks, pictures and things that are dark already
const SPACE = /\.cvp|\.cv-(pl|sys|scene|ground|bld|crops|plot|float|sw|swatch|flag|tourist|walker|guest|visit|look|pbub|walk-say|tv|dot|ship|traffic|rally|rallyshade|lvl|owner|tough|badge|found|pres-in|ceo-walk|tut-hi|hatprev|colonist|lines|cheerbadge)(?![\w-])|\.cv-bar(\.\w+)? i|\.cv-hab > i|\.cv-streak span\.on|\.cv-tick \.tk|\.cv-reopen \.cnt|\.cv-tut \.dots|\.pr-sw|\.rg-|\.gx-(aqua|aurora|sunset|center|plane|deco|hint|orbit)/; // Star Colonies: its worlds, map marks and badges
const PROP = /^(color|caret-color|-webkit-text-fill-color|background(-.*)?|border(-.*)?|outline(-.*)?|box-shadow|text-shadow|content)$/;
const ART = { 'px-wall': 1, 'px-frame': 1, 'px-titlebar': 1, 'px-lagoon': 1, 'px-strip-sky': 1, 'px-strip-reef': 1, 'px-strip-meadow': 1 };
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|\b(?:white|black|gold|red|navy)\b/gi;
const art = v => v.replace(/\/art\/(px-[a-z-]+)\.png/g, (m, n) => ART[n] ? `/art/${n.replace('px-', 'px-night-')}.png` : m);
const paint = (v, f) => art(known(v).split(/(url\([^)]*\)|"[^"]*"|'[^']*')/).map((x, i) => i % 2 ? x : x.replace(COLOUR, f)).join(''));
// the colours with a name, --ink-soft and so on, by what they are in the :root of base.css and aero.css
const VARS = {}; for (const f of ['base', 'aero']) for (const [head, body] of rules(read(f + '.css').replace(/\/\*[\s\S]*?\*\//g, ''))) if (head === ':root') for (const x of cut(body, ';')) { const i = x.indexOf(':'); if (x.startsWith('--')) VARS[x.slice(0, i).trim()] = x.slice(i + 1).trim(); }
const known = v => { for (let n = 0; n < 5; n++) v = v.replace(/var\((--[\w-]+)\)/g, (m, k) => VARS[k] && /#|rgb|var\(/.test(VARS[k]) ? VARS[k] : m); return v; };
const glow = inset => c => { const p = C.parse(c); if (!p || C.lum(p) < .25) return c; return C.out([160, 205, 255], +(p[3] * (inset ? .22 : .18)).toFixed(3)); };
const dim = c => { const p = C.parse(c); return !p || C.lum(p) < .2 ? c : C.out([10, 22, 48], p[3]); }; // the light edge under dark words becomes a dark one
function turn(prop, v) {
  if (prop === 'content') return /\/art\//.test(v) && art(v) !== v ? art(v) : null;
  if (/radius|collapse|spacing/.test(prop)) return null;
  if (/color$/.test(prop) && !/^(background|border|outline)/.test(prop)) return paint(v, C.ink);
  if (/^background/.test(prop)) return paint(v, C.ground).replace(/transparent 50%, #000000 50%/g, 'transparent 50%, #e6efff 50%'); // (the arrow of a drop-down list)
  if (/^(border|outline)/.test(prop)) return paint(v, C.edge);
  if (prop === 'text-shadow') return paint(v, dim);
  return cut(v, ',').map(x => paint(x, glow(/\binset\b/.test(x)))).join(', ');
}
const ROOT = /^(html|:root)(?![\w-])/, ONHTML = /^\.(px|hm|cc-bar|simple)(?![\w-])/;
const night = s => ROOT.test(s) ? s.replace(ROOT, '$1.night') : ONHTML.test(s) ? '.night' + s : '.night ' + s;

function copy(text, file) {
  let o = '';
  for (const [head, body] of rules(text.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    if (/^@(media|supports)/.test(head)) { const x = copy(body, file); if (x) o += head + ' {\n' + x + '}\n'; continue; }
    if (head[0] === '@') continue; // keyframes, fonts
    const sel = cut(head, ',').filter(s => !OUTSIDE.test(s)); if (!sel.length) continue;
    for (const keep of [false, true]) { // a list can hold both kinds
      const mine = sel.filter(s => (KEEP.test(s) || SPACE.test(s)) === keep), d = []; if (!mine.length) continue;
      for (const x of cut(body, ';')) {
        const i = x.indexOf(':'), prop = x.slice(0, i).trim().toLowerCase(); let v = x.slice(i + 1).trim(); if (prop.startsWith('--') || !PROP.test(prop)) continue;
        const imp = /\s*!\s*important$/i.test(v); v = v.replace(/\s*!\s*important$/i, '');
        const n = keep ? (prop === 'content' ? null : v) : turn(prop, v); if (n != null && n !== '') d.push(`${prop}: ${n}${imp ? ' !important' : ''}`);
      }
      if (d.length) o += mine.map(night).join(', ') + ' { ' + d.join('; ') + '; }\n';
    }
  }
  return o;
}
function build() {
  let o = '/* Night mode, stage 47. Written by tools/night-css.js: change tools/night-hand.css or the daytime stylesheets, then run it again. */\n';
  for (const f of SHEETS) o += `\n/* ---------- ${f}.css ---------- */\n` + copy(read(f + '.css'), f);
  const mp = /css\.textContent = `([\s\S]*?)`;/.exec(read('mediaplayer.js')); if (!mp) throw new Error('no stylesheet in mediaplayer.js');
  o += '\n/* ---------- mediaplayer.js ---------- */\n' + copy(mp[1].replace(/\$\{H\}/g, '70'), 'mediaplayer');
  const game = /el\('style', \{ text: `([\s\S]*?)` \}\)/.exec(read('civ-ui.js')); if (!game || game[1].includes('${')) throw new Error('no plain stylesheet in civ-ui.js');
  o += '\n/* ---------- civ-ui.js: Star Colonies ---------- */\n' + copy(game[1], 'civ-ui');
  // colours the pages set on a single element
  o += '\n/* ---------- inline colours ---------- */\n'; const seen = new Set();
  for (const f of ['app.js', 'daily.js', 'voice.js', 'extras.js', 'menu.js', 'checkin.js']) for (const m of read(f).matchAll(/style: \{[^{}]*?\bcolor: '(#[0-9a-f]{3,6})'/gi)) seen.add(m[1].toLowerCase());
  const grounds = new Set(), code = read('civ-ui.js'); // the game also picks one of two colours (a ? 'x' : 'y'), and sets light grounds
  for (const m of code.replace(game[0], '').matchAll(/\{([^{}`]*)\}/g)) for (const d of cut(m[1], ',')) { const hex = [...d.matchAll(/'(#[0-9a-f]{3,6})'/gi)].map(x => x[1].toLowerCase()); if (/^color:/.test(d)) hex.forEach(c => seen.add(c)); if (/^background:/.test(d)) hex.filter(c => C.lum(C.parse(c)) > .7).forEach(c => grounds.add(c)); }
  for (const c of [...grounds].sort()) o += `.night body [style*="background: rgb(${C.parse(c).slice(0, 3).join(', ')})"] { background: ${C.ground(c)} !important; }\n`;
  for (const c of [...seen].sort()) { const p = C.parse(c); if (C.ink(c) !== C.out(p)) o += `.night body [style*="color: rgb(${p.slice(0, 3).join(', ')})"]:not([style*="-color: rgb(${p.slice(0, 3).join(', ')})"]):not([style*="--nc"]) { color: ${C.ink(c)} !important; }\n`; }
  return o + '\n/* ---------- by hand: tools/night-hand.css ---------- */\n' + fs.readFileSync(path.join(__dirname, 'night-hand.css'), 'utf8').replace(/\r\n/g, '\n');
}
if (require.main === module) {
  const o = build();
  if (process.argv[2] === 'check') { const ok = fs.existsSync(OUT) && read('night.css') === o; console.log(ok ? 'night.css is up to date' : 'night.css is out of date: run node tools/night-css.js'); process.exit(ok ? 0 : 1); }
  fs.writeFileSync(OUT, o); console.log('night.css: ' + Math.round(o.length / 1024) + ' KB');
}
module.exports = { build, rules, cut };
