# AeroChat visual overhaul: "Frutiger Aero 2.0" plan

Written 2026-12-12 from a first look at the code (nothing has been changed yet).

## What exists today
- One page, `public/index.html` (2.1k lines: CSS in one `<style>`, chat, sign-on, pets, shop), plus `public/civ-ui.js` (1.7k lines: Star Colonies: galaxy, colonies, farm, mine, research, hangar, invasions, hub, tutorial).
- No build step, no libraries, no image files. All art is drawn in code: CSS gradients (`PLANET_ART`), small inline SVGs (`planetArt`, `shipSVG`, `alienSVG`, `colonistSVG`) and about 180 emoji.
- Animation: CSS keyframes (bubbles, clouds) and one `requestAnimationFrame`. No audio apart from the mute button. No Three.js or WebGL.
- Also runs in the Electron shell (`desktop/`), so whatever we add has to work there too.
- Tests: `tests/ui-*.js` drive the UI by ids and classes, so every existing id stays.

## Limits to be honest about
- **No image generator here.** "High-quality 3D renders" will be **hand-made vector art** (layered SVG: gradients, rim light, speculars, soft shadows, gloss), written once into a shared art library. That can look polished and glossy, but it won't be photoreal. If you want raster renders, you can generate or license PNG/WebP images yourself and I'll wire them in under `public/art/`, using the SVGs as fallbacks.
- **YouTube music**: I'll use the official IFrame API (the supplied video, `loop=1&playlist=v8uJWwhxHqI`, so no recommendations). It only plays if the video's owner allows embedding. In Electron, YouTube needs an http(s) origin (served pages do; `offline.html` doesn't). Sound starts only after an "Enter" click.

## Stages (with rough cost, % of one 5-hour window)
| # | Stage | Output | Est. |
|---|-------|--------|------|
| 1 | Design system | `public/aero.css`: color, glass, gloss, shadow, type and motion tokens, button/panel/window variants, reduced-motion rules | 10–15 |
| 2 | Art library | `public/art.js`: ~8 planet types × variants, nebula/system backdrops, 5+ ship hulls, aliens, buildings (domes, farms, mines, labs, defenses), crops with growth stages, resource icons, bubbles/crystals | 35–60 |
| 3 | Chat & social | sign-on, chatroom (keeps the AOL buddy-list feel), pets, shop boutique, profile, inventory, toasts | 25–40 |
| 4 | Galaxy & gameplay | galaxy scene (per-system themes, hover/zoom-to-planet), colony scene that grows as you build, farm, mine, research tree with nodes, hangar, invasions | 45–70 |
| 5 | Main menu & music | animated world menu with parallax, the Enter gate, YouTube player with play/pause/mute/volume, settings saved | 15–25 |
| 6 | Testing | run every `tests/*` file, check desktop and mobile widths, reduced motion, performance | 10–20 |

**Total ≈ 140–230% of a 5-hour window, so about 2–3 windows.** Each stage ends with a commit and a handoff note, so a /clear between stages is safe.

## Rules for the work
- Keep every id, event, server call and saved value; points, prices, purchases and progress don't change.
- New look comes from CSS classes and art functions, not rewritten game logic.
- Animate only transform and opacity, pause when the tab is hidden, and turn everything off under `prefers-reduced-motion`.

---

## Stage 1: DONE (2026-12-12)
- `public/aero.css`: tokens (sky/aqua/ocean/grass/sun/coral/berry/violet/crystal/lava palettes, glass materials, blue elevation shadows, radii, 4px spacing, type scale, motion easings/durations), 10 zone themes via `data-zone` (chat, galaxy, colony, farm, mine, research, hangar, invasion, shop, pets), refined existing `.win/.titlebar/.btn/inputs/body`, and new components: `.aero-panel` (+ is-frost, is-clear, is-dark, is-retro, is-showcase, is-zone), `.aero-titlebar`, `.aero-card`, `.aero-btn` (+ is-green/sun/berry/violet/silver/big/round), `.aero-tabs/.aero-tab`, `.aero-chip`, `.aero-meter`, `.aero-orb`, `.aero-tile`, headings, `.aero-bubble/.aero-sparkle`, `.aero-scene` (sky, sea, space, cave), animation helpers. `html.aero-paused` (tab hidden), `html.aero-lowfx` (no blur), and reduced-motion rules.
- `public/design.html`: live style guide, served at `/design.html`.
- `server.js`: serves `/aero.css`, `/art.js`, `/design.html` and `/art/<a-z0-9->.<svg|webp|png>` (regex only, so no path tricks), with art cached for a day.
- Tests: server-test and all ui-* tests pass with no page errors; `tests/ui-design-shot.js` screenshots the guide and probes the routes.

## Stage 2: DONE (2026-12-12)
- `public/art.js` (global `AeroArt`, also `art`): planet (ocean, lush, desert, frozen, volcanic, crystal, gas, mushroom, mystery + aliases jungle/ice/lava; halo, terminator, rim, specular, clouds, split front/back rings, moon, face, unexplored), backdrop (nebula/space with 6 system palettes by index, sky/sea/island with the 7 colony themes day/sunset/aurora/starry/candy/sakura/galaxy, cave), ship (7 distinct hulls: dart, beetle, whale, capsule hauler, drill barrel, arrow, ringed cruiser; all 10 paints; engine glow, gloss, rim, pilot face), alien + alienShip (5 factions), building (all 22 BUILD keys, levels 1 to 5 change size and add parts, flag at 3, gold sparkles at 5), crop (9 crops, stages 0 to 3), icon (9 resources + seeds, decor, bubbles), decor (15 kinds incl. the 5 trophies), colonist(hue).
- Seeded variety (string or number seed), unique ids per call, `AeroArt.markup()` for HTML strings, `AeroArt.lists` of every kind. Anything that throws falls back to a CSS-only `.art-fb` element (styles in aero.css).
- `/design.html` has an "Art library" gallery; `tests/ui-art-shot.js` renders it (157 pieces, 0 fallbacks, 0 duplicate or broken ids, no page errors) and screenshots it. server-test, ui-design-shot, ui-chat-test, ui-civ-test pass.
- Not wired into the game screens yet (Stage 3/4 do that: load `<script src="/art.js">` before civ-ui.js and swap `planetArt/shipSVG/alienSVG/colonistSVG` and the emoji for AeroArt calls).

## Stage 3: DONE (2026-12-12)
- `public/chat.css` (new, loaded after aero.css; served at /chat.css): sign-on, chat windows, room/people/buddy lists (AIM rows kept: group headers, status orbs, counts), chat log (frosted sheet, host/galaxy/dice lines as pills, own lines tinted, new lines slide in), composer, me panel, pet pod, floating windows (spring open), pill tabs, cards, popovers, profile, shop boutique, toasts, phone + reduced-motion rules.
- `index.html`: loads /art.js before civ-ui.js (AeroArt is now global for Stage 4). Sign-on: island backdrop scene + rising bubbles + glossy ringed planet logo + tagline. Pet homes draw an AeroArt backdrop (sky/sea/sky+hills/starry) over the old CSS one. Buddy Info: island banner (theme picked from the name), bigger icon, online chip. Shop: berry "shop" zone, "Bubble Boutique"/"Starlight Market" sign, items on a lit plinth with Using/Owned badges, rocket/UFO decor drawn by AeroArt. Inventory = new "🎒 My Stuff" tab in both shops (everything owned, grouped, Use/Wear/Show work there). Toasts: icon orb (ok/err/info/bubbles), time bar, click to close, max 4.
- No ids, events, server calls or saved values changed. server.js: only the /chat.css route.
- Tests: new `tests/ui-chat-skin-shot.js` (9 checks, screenshots s3-*.png; phone: W=420 H=860 PRE=s3m). All older node and ui tests pass, no page errors.
- Left for later: the phone layout of the main chat is still the old squeezed two-column grid (Stage 6); galaxy planets/suns in the Galaxy Shop still use the old CSS art (Stage 4).

## Art direction (rules for Stage 2 and later)
**Lighting.** One sun, top left. Every object gets: (1) a base gradient lit from the top left, (2) a soft specular ellipse at about 30%/25%, (3) an aqua or zone-color rim light on the lower right, (4) a soft blue contact shadow below. Never pure black: the darkest ink is `--ocean-900` or `--zone-deep`.

**Materials.** *Glass*: translucent fill, white 1px edge, gloss sheet on the top half. *Glossy plastic*: saturated base plus a strong top highlight band (ships, buttons, pets). *Crystal*: faceted polygons, 3 tones per facet, sparkle. *Water*: aqua gradient, a wavy highlight line, caustic dots. *Foliage*: two greens plus a yellow-green tip highlight, round "leaf blob" silhouettes.

**Shapes.** Rounded everything: capsule hulls, domes, bubbles, pebble rocks. Silhouettes must differ by type (ships: dart, saucer, whale, beetle, ring and so on), not just by color.

**Faces.** Planets, pets and aliens keep the existing cute face style (two dot eyes with catchlights, blush, small smile). Aliens are playful and colorful, never scary.

**Art library (`public/art.js`, Stage 2).** One module of SVG builder functions with seeded variety:
- `art.planet(type, seed, size)`: ocean, jungle, desert, ice, lava, crystal, gas, mushroom, mystery, with atmosphere halo, terminator shading, clouds, optional rings.
- `art.backdrop(kind, seed)`: system nebulas (one palette per star system), sky, sea, cave, island.
- `art.ship(class, paint)`: one hull per class (7 classes) plus engine glow.
- `art.alien(faction)` and `art.alienShip(faction)`: 5 factions.
- `art.building(kind, level)`: hab dome, farm or greenhouse, mine rig, lab, spaceport, defense, decorations; looks change with level.
- `art.crop(kind, stage)`: growth stages 0 to 3.
- `art.icon(resource)`: food, minerals, energy, crystals, rare, alien tech, seeds, decor, Bubbles (points).
- `art.decor(kind)`: bubble, crystal cluster, glowing flower, holo ring, palm, glass sphere.
Each returns an SVG element, uses unique gradient ids, and has a CSS-only fallback.

**Emoji policy.** Emoji stay in chat text, the emoji picker and as fallbacks only. Every game noun (resources, buildings, ships, planets, menu entries) gets drawn art.

## Stage order after this
2 art library, then 3 chat/social screens, then 4 galaxy/gameplay, then 5 main menu + YouTube music (needs CSP `frame-src https://www.youtube-nocookie.com https://www.youtube.com` and `script-src https://www.youtube.com`), then 6 testing.
Working copy: `C:\Users\Fekre\aero-chat` (tests run from there with `desktop\node_modules\.bin\electron.cmd tests\<file>.js`); mirror to this repo folder and commit. Not installed live until Joey OKs a reinstall.

## Stage 4 (done 2026-12-12): the approved photo prototype in the real app
- Photos: 24 Asadal stock photos (Joey holds a licence) in `public/img/aNN.jpg`, served at `/img/aNN.jpg` (server.js accepts only `a` + digits + `.jpg`).
- `public/scene.css` + `public/scene.js` (`window.AeroScene`: `photo`, `pop`, `zap`, `float`, `IMG`, `RM`). Loaded after chat.css / art.js.
- 4a: drifting photo backdrops with rising bubbles (sign-on a61, chat a15), clearer glass panes, pet strolls (every 4.2 s, faces where it walks) and blinks; hearts were already there.
- 4b (civ-ui.js): photo planets (`PLANET_PHOTO`: type photo + CSS filter, gloss, rim), screen backdrops (`SCREEN_PHOTO`), star map `mapFx`: flowing lanes (2 nearest systems), ship routes, docked ships orbit your colonies, launch/arrival bubble pops, motherships drifting on the server's spawn→hitAt clock with countdown, defenders circling and zapping, alert pill with Defend.
- 4c: colony `colonyFx`: photo sky per theme (`THEME_PHOTO`), photo ground strip that pans (`GROUND_PHOTO`), orbiting moon, landing shuttle, mothership growing in the sky + alert pill during invasions, striped shimmering bars, glowing build bubbles, floating +numbers (one per resource) with bubble pops, "Building!/Upgrading!" floats.
- Reduced motion and `aero-lowfx` turn the movement off. No rules, server calls or saved values changed. All node + UI tests pass.

## Stage 5 (done 2026-12-12): Enter gate + music
- `public/menu.js` (`window.AeroMusic`): an Enter gate once per app session (sessionStorage) = a little world with 4 parallax photo layers (sky photo, haze, floating photo bubbles, soap bubbles) that follow the pointer and drift; glossy globe, title, Enter button (also the Enter key), Music on/off toggle.
- Music: official YouTube IFrame API, youtube-nocookie host, video v8uJWwhxHqI on loop, no controls/related videos. Glass pill: spinning disc, play/pause, mute, volume, ▾ shows the video. Settings in localStorage.aeroMusic {on, vol, muted}. Embedding is allowed (verified playing). Errors show a plain message.
- CSP in index.html now allows script-src youtube.com + s.ytimg.com and frame-src youtube-nocookie.com + youtube.com. server.js serves /menu.js.
- `?quiet` skips gate and music; all UI tests load `/?quiet`. New test `tests/ui-menu-shot.js` (5 checks).
