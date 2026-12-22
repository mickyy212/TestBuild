# Developing AeroChat: the short way

Read this before changing anything. It is the process that has worked, plus the mistakes that cost time.
(Desktop only: no phone layouts or phone tests.)

## Where things live
| What | File | Notes |
|---|---|---|
| Chat server, accounts, rooms, Bubbles shop, static files | `server.js` | New page file? Add it to `STATIC` (l.~737) **and** a `<script>`/`<link>` in `public/index.html`. |
| Star Colonies rules (server) | `civ.js` | All numbers in `CFG` at the top. One `api()` switch: `case 'name':` = page call `civ.name`. |
| Star Colonies screens | `public/civ-ui.js` | One closure `window.AeroCiv(A)`; nothing in it is global (tests must click through the UI). |
| Chat page | `public/index.html` | One big inline script. **Never put a `//` comment inside a one-line statement**: it broke sign-on once. |
| Pet sim | `pet.js` | Server-side, must stay in `desktop/package.json` extraResources. |
| Pixel art | `tools/pixel-*.js` -> `public/art/px-*.png` | Drawn from code. Pixel icons: `tools/pixel-icons.js` ICON_MAP must match `public/pixel.js` AeroPixel.ICONS. |
| President sprite | `public/pres.js` | `PARTS` must match `civ.js` `PRES_PARTS`. |
| Desktop app | `desktop/` | Bundles server + page as extraResources. |

## The Legacy Journey build (branch `aerochat-legacy`, see LEGACY-PLAN.md)
- Work in the **test copy** `C:\Users\Fekre\aero-legacy`, never in `aero-chat` (that is the live working copy). Run it: `set PORT=8791` then `node server.js` in that folder (own `accounts.json` / `world.json`). Open http://127.0.0.1:8791
- `tools/sync.js` in the test copy points at the worktree `C:\Users\Fekre\Downloads\TestBuild-legacy` (branch `aerochat-legacy`) and **refuses `hot`**. Never build the installer from it.
- Tests `require` the code next to them (`path.join(__dirname, '..', ...)`), so a test in either folder tests that folder. Test ports: legacy 8781/8782, ui-tour moved to 8783 (8791 is the test copy server).
- Rules: `legOf(p)` reads the Legacy state **without writing it**, so a player who never accepts is never changed. `tests/civ-legacy-migrate-test.js` proves it against `tests/fixtures/civ-pre-legacy.js` (= live civ.js at d46f22b): same replies, same events, byte-identical world.json. Keep it passing on every change.
- New-galaxy planets are `g<gen>p<n>` with their own counter (`world.galaxies[gen].nextId`), so the old `world.nextId` sequence never moves. Planets carry `gal`; no `gal` = the old galaxy. Glassed planets carry `glass` and no colony.

## How a Star Colonies feature is built (the pattern)
1. **Rules first, in `civ.js`.** Numbers go in `CFG`. Player fields added later get a default in `player()` (old saves).
   New `case` in `api()`; validate everything (`get()`, `clean(text, max)`, integer checks), return `err(msg, code)` on bad input.
   Return `ok(key, planet, extra)` or `{ me: playerView(key), ... }` so the page can `setMe()`.
2. **Data the page needs** goes in `colonyView` / `playerView` / `STATIC`. Keep views small.
3. **Live updates**: `notify(key, 'civ', { kind: 'x', ... })` -> page `onEvent(dt)` at the end of civ-ui.js. Add a branch there that calls a feed function set by the open screen (see `guestFeed`/`pactFeed`). Don't redraw the whole screen for small live things.
   Memory-only state (who is walking where) lives in a module object in civ.js, not in `world` (not saved).
4. **Screens** in civ-ui.js: `el(tag, props, ...children)`, `api('civ.x', data, { quiet })`, `toast`, `ding`, `AeroScene.float`. Per-frame animation: a `requestAnimationFrame` loop that stops when `!sc.isConnected`. Remove any `addEventListener` on window when the scene goes.
   Keep state that should survive a redraw (`drawColony()` rebuilds everything) in a module variable (`walkAt`, `visitData`).
5. **CSS** for civ goes in the big CSS string at the top of civ-ui.js. Use the pixel look (2px #1b2033 borders, hard shadows).
6. **Tests**: one node test `tests/civ-<feature>-test.js` (copy the header of `civ-visit-test.js`: own port, throwaway data dir) and one screen test `tests/ui-<feature>-test.js` (copy `ui-visit-test.js`). Add both to the lists in `tests/run.js`.
   The ui test must end with the "no console errors" check.

## The loop (do it in this order, it is the cheap way)
1. Edit in `C:\Users\Fekre\aero-chat` (the working copy is the source of truth).
2. Syntax check right away (catches most breakage for free):
   `node -e "new Function(require('fs').readFileSync('public/civ-ui.js','utf8'))"` and `node -e "require('./civ.js')"`
3. Run only the new tests: `node tests/run.js visit` (any word in the test name).
4. Look at one or two screenshots (`vi-*.png` etc.) for layout problems: overlaps with the nav bar or the side panel are the usual ones.
5. Full suite once at the end: `node tests/run.js` (~6-8 min). `node tests/run.js node` is ~1 min.
6. `node tools/sync.js` shows what differs; `node tools/sync.js repo` copies into the repo folder; then commit + push the `aerochat` branch from `Downloads\OutThereSharedWrecks`.
7. Going live: follow step 7 and "Live server" in `AeroChat/DEVELOPING.md` on the `aerochat` branch. The live chat runs on a server, not the PC.

## Gotchas that cost time before
- Ask before anything that restarts the live chat. Pushing the aerochat branch is pre-approved.
- Electron tests can hang: always run with a time limit (`tests/run.js` does). If you stop one, kill only its own `electron.exe` (match the test name in the command line).
- `civ` (the AeroCiv object) is not reachable from tests: open screens by clicking (`.cv-nav .btn`, Star Map planet `.cv-pl .tag`, "Visit" button).
- In a **visitor's** colony scene the ground spans the full width, but the side panel still covers the right part: clamp anything that walks to the left of `.cv-side`.
- Timing checks on the news TV: lines rotate every 4.5 s, so check within ~0.5 s of the action.
- Older test scripts need `AEROCHAT_TEST_SIGNUP=1` (invite codes); `invite-test` must run without it.
- When Joey sends a change mid-task, stop running tests that test the old behaviour before editing (they read the files live).
- `index.html` hides every `.pane` (`display: none` unless `.on`): never use `pane` as a class name in civ screens (the Legacy boarding screen was blank because of it).
- Copying the project with robocopy `/XD dist` also drops `desktop/node_modules/electron/dist` (no electron.exe: every ui test fails in 0 s).
- tools/sync.js repo copies code files only: new PNGs in public/art must be copied into the repo by hand.

## Cost habits
- Batch edits into one python/heredoc step per file group; don't re-read files you just wrote.
- grep for the exact function first (`grep -n "function name" file`), read only that range.
- One full-suite run per change set, not after every small fix.
