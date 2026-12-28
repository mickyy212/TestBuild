# God game: Tiny Genesis

A living pixel art civilization simulator that you play as a god. The world is a model landscape built into a
wooden cabinet in a lamplit study. Little people farm, raise families, invent, trade and fight on it over
generations, and adapt to whatever you do to them.

This is a separate project. It shares nothing with Shared Wrecks or Star Colonies.

## Play

Open `index.html` in a current version of Chrome, Edge, Firefox or Safari. There is nothing to install or build.
It needs WebGL 2. The lettering loads from Google Fonts when you're online and falls back to a system font when
you're not.

| Do this | How |
|---|---|
| Move and zoom | Drag to move, scroll to zoom, WASD or arrow keys to move, Q and E to turn |
| Look closer | Click a person, a town, the ground, or anything in the room |
| Use a power | Pick a group at the bottom, then a power, then click or drag on the land |
| Put a power away | Press Escape, or choose Look |
| Change the camera | View: whole room, table, eye level, from above |
| Pause | Space, or click the hourglass |
| Brush size | `[` and `]`, or the slider |

The world saves in the browser every two minutes and when you leave the page. One save per browser. **Menu**, then
**Worlds and saving**, has manual save, load and new worlds by seed.

## What's in it

- **Matter:** each of the 1024 x 640 world pixels has its own height, water, lava, material, moisture, snow, fire and plants.
- **People:** names, parents, jobs and inherited traits. Harsh climates decide who lives to pass theirs on.
- **Peoples:** nine ages from Stone to Space, trade, war, plague, migration, and inventions provoked by hardship.
- **You:** shape land, pour materials, call down disasters, change the climate, and answer prayers to earn miracles.

## Files

Plain JavaScript, loaded in this order. No libraries.

| File | What it does |
|---|---|
| `js/world.js` | World data, world generation, climate |
| `js/physics.js` | Water, lava, sliding ground, fire, weather, growth, disasters, animals |
| `js/civ.js` | People, towns, buildings, technology, diplomacy, war |
| `js/sprites.js` | All pixel art, drawn in code |
| `js/render.js` | WebGL 2 shaders: the land and the study |
| `js/overview.js` | Camera, and the people, houses and trees that stand on the land |
| `js/ui.js` | Input, powers, panels, saving, the main loop |
| `js/saga.js` | Prayers, deeds, heroes, beasts, miracles, chance events |
| `js/table.js` | The room's props and characters |

Useful numbers: `YEAR` (ticks per year) in `world.js`; `MAXP` and `MAXT` (most people and towns), and the `TECH`
list, in `civ.js`.
