// Night versions of the app's own pixel scenes (stage 47): the wallpaper, the beach, the strips under the lists, the window frame and the title bar.
// It runs the code of tools/pixel-art.js with night colours, a moon, stars and lit windows, and writes public/art/px-night-*.png.
//   node tools/pixel-night.js [folder]
const fs = require('fs'), path = require('path'), src = path.join(__dirname, 'pixel-art.js'), out = process.argv[2] || path.join(__dirname, '..', 'public', 'art');
let s=fs.readFileSync(src,'utf8').replace(/\r\n/g,'\n');
s=s.replace(/const OUT = .*\n/,`const OUT = ${JSON.stringify(out)};\n`).replace(/if \(require\.main[\s\S]*$/,'');
const rp=(a,b)=>{ if(!s.includes(a)) throw new Error('no '+a.slice(0,60)); s=s.replace(a,()=>b); };
// everything else: a moonlit version of its own colour
rp(`const hex = c => [`,`let NIGHT = true; const KEEP = new Set(); const hex = c => { const v = hex0(c); if (!NIGHT || KEEP.has(c)) return v; const l = v[0]*.3+v[1]*.59+v[2]*.11; return [v[0]*.27+l*.07+6, v[1]*.33+l*.09+10, v[2]*.42+l*.14+28].map(Math.round); };\nconst K = (...a) => a.forEach(c => KEEP.add(c));\nconst hex0 = c => [`);
s=s.replace(/function gradient/,`function starry(cv, n, y1, big = 5) { for (let k = 0; k < n; k++) { const x = Math.floor(rnd() * cv.w), y = Math.floor(rnd() * y1); cv.set(x, y, k % 5 === 0 ? '#fff6c9' : k % 3 ? '#9fb8f0' : '#eaf2ff'); } for (let k = 0; k < big; k++) { const x = 4 + Math.floor(rnd() * (cv.w - 8)), y = 4 + Math.floor(rnd() * (y1 * .8)); cv.set(x, y, '#ffffff'); for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) cv.set(x + a, y + b, '#8fb0f5'); } }
K('#fff6c9','#9fb8f0','#eaf2ff','#8fb0f5','#fff3c4','#ffe9a0','#f0cf7c','#ffffff0');
function moon(cv, x, y, r) { for (let j = -r - 7; j <= r + 7; j++) for (let i = -r - 7; i <= r + 7; i++) { const d = Math.hypot(i, j); if (d > r && d < r + 7 && bay(x + i, y + j) > .45 + (d - r) / 12) cv.set(x + i, y + j, '#3c5aa8'); } cv.disc(x, y, r, '#ffe9a0'); cv.disc(x - 1, y - 1, r - 2, '#fff3c4'); for (const [a, b, q] of [[-4, -3, 2], [4, 2, 2.5], [-2, 5, 1.5], [5, -5, 1]]) if (r > 8 || q < 2) cv.disc(x + a, y + b, q, '#f0cf7c'); }
K('#3c5aa8');
function gradient`);
// wallpaper: night sky, moon, lit windows
rp(`gradient(cv, 0, 150, ['#1a64d2', '#257ae4', '#3a92ee', '#57aaf5', '#7fc4fa', '#a9dcfd', '#cdeeff']);`,`K('#070d2b','#0b1439','#101d4b','#172a61','#213a78','#2d4b8e'); gradient(cv, 0, 150, ['#070d2b','#0b1439','#101d4b','#172a61','#213a78','#2d4b8e']); starry(cv, 130, 120, 9); moon(cv, 262, 30, 11);`);
rp(`refl ? '#a6d6f7' : (j / 4 + i) % 7 < 1 ? '#5f9ed9' : '#2f6fb6'`,`((i * 7 + j * 13) % 11 < 3) ? '#ffd873' : refl ? '#3d5c98' : '#1c2f5e'`);
rp(`  tower(214,`,`  K('#ffd873','#3d5c98','#1c2f5e'); tower(214,`);
// lagoon
rp(`gradient(cv, 0, 78, ['#f59bbd', '#f7aec3', '#fbc3c3', '#fdd4bd', '#ffe2bd', '#ffecc9']);`,`K('#0a1030','#10183f','#1a2352','#2a2f68','#41407e','#5d5292'); gradient(cv, 0, 78, ['#0a1030','#10183f','#1a2352','#2a2f68','#41407e','#5d5292']); starry(cv, 120, 60, 9);`);
rp(`cv.disc(176, 52, 15, '#ffd24f'); cv.disc(176, 52, 11, '#ffe27a');`,`moon(cv, 176, 36, 13);`);
rp(`for (const y of [56, 61, 65]) cv.rect(160, y, 33, 1 + (y > 60), '#fdd4bd');`,``);
rp(`gradient(cv, 78, 118, ['#1f9fae', '#2bb4b6', '#44c6c2', '#6bd8cf', '#9be8dc']);`,`K('#0d2f57','#123d68','#184e79','#20628a','#2c7a9c'); gradient(cv, 78, 118, ['#0d2f57','#123d68','#184e79','#20628a','#2c7a9c']);`);
rp(`y > 100 ? '#d9fbf3' : '#bff1ea'); }`,`y > 100 ? '#4f93b8' : '#3a76a6'); }
  K('#4f93b8','#3a76a6','#ffe9b0','#c9c79a'); for (let y = 79; y < 112; y += 2) { const w = 5 + (y - 79) * .35 + rnd() * 7; cv.rect(Math.round(176 - w / 2 + (rnd() - .5) * 5), y, Math.round(w), 1, rnd() < .55 ? '#ffe9b0' : '#c9c79a'); }`);
// strips
rp(`gradient(cv, 0, 56, ['#d6efff', '#b5e0fd', '#8fcdfa', '#6cbaf5']);`,`K('#14203f','#16264d','#1b3061','#233d77'); gradient(cv, 0, 56, ['#14203f','#16264d','#1b3061','#233d77']); starry(cv, 26, 40, 3); moon(cv, 74, 20, 5);`);
rp(`gradient(cv, 0, 40, ['#e8f7ff', '#c8ebff', '#a6dcfd']);`,`gradient(cv, 0, 40, ['#14203f','#16264d','#1b3061']); starry(cv, 22, 34, 3); moon(cv, 56, 16, 4); K('#f4ff8a'); `);
rp(`  cv.map(['bb.bb', 'bwlwb', '.blb.', 'bb.bb'], { b: '#3a8ff0', w: '#bfe4ff', l: '#1b2f55' }, 36, 22);`,`  for (const [x, y] of [[36, 26], [70, 30], [96, 24], [14, 32], [84, 40], [48, 42]]) { cv.set(x, y, '#f4ff8a'); for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) cv.set(x + a, y + b, '#f4ff8a', 70); }`);
rp(`gradient(cv, 0, 56, ['#bdeefa', '#8fdcf3', '#5cc4ea', '#36a6dc', '#2a8acb']);`,`K('#14203f','#123055','#10406b','#0f4f7f'); gradient(cv, 0, 56, ['#14203f','#123055','#10406b','#0f4f7f']);`);
for (const n of ['wall','lagoon','strip-sky','strip-reef','strip-meadow']) s=s.replace(`cv.save('px-${n}')`,`cv.save('px-night-${n}')`);
// frame and title bar
s=s.replace(`const T = ['#ffffff', '#f2fbff', '#e3f5ff', '#e3f5ff', '#d3eefe', '#d3eefe', '#c2e6fd', '#c2e6fd', '#acdcfb', '#acdcfb', '#9ad3f8', '#9ad3f8', '#8ccbf6', '#8ccbf6', '#7cc2f3', '#5aa9e3'];`,`const T = ['#7fb2ea','#4a79bd','#416fb2','#416fb2','#3863a5','#3863a5','#305897','#305897','#284c87','#284c87','#224278','#224278','#1d3a6b','#1d3a6b','#19335f','#122749'];`)
 .replace(`pane('px-frame', '#1d4f8f', '#a8d8ff', '#ffffff');`,`pane('px-night-frame', '#060d22', '#4f86cc', '#14203f');`).replace(`tb.save('px-titlebar')`,`tb.save('px-night-titlebar')`);
s+=`\nwallpaper(); lagoon(); stripSky(); stripReef(); stripMeadow(); NIGHT = false; frames();`;
new Function('require','module','__dirname',s)(require,{},path.dirname(src));
