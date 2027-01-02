// Night mode without a screen: night.css is what the tool writes now, every colour it makes can be read, and night is 9 PM to 10 AM Eastern, in winter and in summer. No port.
const fs = require('fs'), path = require('path');
const C = require('../public/night.js'), { build } = require('../tools/night-css.js');
let bad = 0; const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : '  ' + JSON.stringify(x)}`); };

const css = fs.readFileSync(path.join(__dirname, '../public/night.css'), 'utf8').replace(/\r\n/g, '\n');
check('night.css is up to date (if not: node tools/night-css.js)', css === build());
check('every rule is for the night only', css.split('\n').filter(l => /\{.*\}/.test(l) && !/^\/\*|^@/.test(l)).every(l => l.slice(0, l.indexOf('{')).split(/,(?![^(]*\))/).every(s => /^\s*((html|:root)?\.night)/.test(s))), css.split('\n').filter(l => /\{.*\}/.test(l) && !/^\s*((html|:root)?\.night)|^@|^\/\*/.test(l)).slice(0, 3));
check('no word of Star Colonies, phones or the admin’s layout', !/\.cv-|\.gx-|html[^ ]*\.phone|html[^ ]*\.dc\b/.test(css));
const art = [...new Set([...css.matchAll(/\/art\/([\w-]+\.png)/g)].map(m => m[1]))];
check('its pictures are there', art.length > 6 && art.every(f => fs.existsSync(path.join(__dirname, '../public/art', f))), art);

// any two colours people or the page may pick: words on a ground
let low = [99], n = 0; const step = [0, 51, 102, 153, 204, 255], all = []; for (const r of step) for (const g of step) for (const b of step) all.push('#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''));
const inks = all.map(c => [c, C.parse(C.ink(c))]), grounds = all.map(c => [c, C.parse(C.ground(c))]);
for (const [a, i] of inks) for (const [b, g] of grounds) { n++; const k = C.contrast(i, g); if (k < low[0]) low = [k, a, b]; }
check(`${n} pairs of colours: the words stand out 4.5 to 1 or more`, low[0] >= 4.5, low);
check('see-through stays see-through', /, 0\.5\)$/.test(C.ground('rgba(255, 255, 255, .5)')) && C.ink('inherit') === 'inherit');

for (const [t, want] of [['2027-01-15T01:59:00Z', false], ['2027-01-15T02:00:00Z', true], ['2027-01-15T05:30:00Z', true], ['2027-01-15T14:59:00Z', true], ['2027-01-15T15:00:00Z', false], ['2027-07-15T00:59:00Z', false], ['2027-07-15T01:00:00Z', true], ['2027-07-15T13:59:00Z', true], ['2027-07-15T14:00:00Z', false], ['2027-07-15T20:00:00Z', false]])
  check(`${t} is ${want ? 'night' : 'day'} (${new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York' })} Eastern)`, C.isNight(new Date(t)) === want);
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
