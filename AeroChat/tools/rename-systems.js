// One-off: rename the star systems in a world.json to the hand-made name list (AERO_TOOLKIT, 2026-12-14).
// NOT run on the live world. Only with Joey's OK, with AeroChat closed:  node tools/rename-systems.js "%APPDATA%\AeroChat\world.json"
// Makes a .bak copy first. Changes only system names (and the same names inside news lines).
const fs = require('fs');
const file = process.argv[2];
if (!file) { console.log('usage: node tools/rename-systems.js <world.json>'); process.exit(1); }
const OLD = ['Bubblegum Nebula', 'Kiwi Cluster', 'Marshmallow Reach', 'Sparkle Drift', 'Lemon Lagoon', 'Cotton Cloud', 'Minty Expanse', 'Peach Halo', 'Blueberry Belt', 'Jellybean Arc', 'Sunny Shoals', 'Velvet Veil'];
const NEW = ['Cirrus Reach', 'Clearwater', 'Meadow Cluster', 'Coral Shoals', 'Aqua Drift', 'Highland Halo', 'Glacier Run', 'Bluewater', 'Dewfall', 'Evergreen Arc', 'Sunrise Belt', 'Harbor Lights'];
let text = fs.readFileSync(file, 'utf8');
fs.writeFileSync(file + '.bak', text);
let n = 0;
OLD.forEach((o, i) => { const parts = text.split(o); n += parts.length - 1; text = parts.join(NEW[i]); });
JSON.parse(text);
fs.writeFileSync(file, text);
console.log(`renamed ${n} mentions; backup at ${file}.bak`);
