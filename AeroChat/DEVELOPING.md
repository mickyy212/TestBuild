# Developing AeroChat: the short way

How AeroChat is built and what went wrong before. These are notes, not rules. The only rule: ask the user before pushing to GitHub.
(Desktop and phones: the chat also works on phones as an installable web app, see `PHONE-APP-LIVE.md`. Star Colonies, the galaxy and voice are desktop only for now. A change to the chat page must keep `tests/ui-phone-test.js` passing.)

**Stage 39 changed the basics: read `STAGE-39-PLAN.md`.** Tests load the code of their own folder (no more path swapping), `tools/sync.js` sends the current git commit from any worktree, data files go through `store.js`, and the page's script is `public/app.js` (not inline in `index.html`).

**Stage 40: one person, several devices.** A session is one device. Use `tell(key, event, data)` for news to a person (all their devices), `send(session, ...)` only for one device, `onePer(list)` when counting people, and compare `.key`, not sessions, to ask "is this me?".

**Stage 41: phones.** Star Colonies on a phone is menus only: `checkin.js` (Home, timers) and `civ-ui.js` with `MINI()`. Menus (Block 3): Home, Hub, Build, Farm, Mining, Research, Logistics, Hangar, Defense, Star Map; no colony view. `drawColony` draws `drawDefense` or `drawWork` (Build, Farm, Mining). The keyboard: `phone.js` sets `--appH`/`--appTop` and keeps the newest messages in view, or in Star Colonies the box you type in (`showField`); live redraws wait while you type (`whenIdle`). Every text box needs a 16px font, or iPhones zoom in. Test: `ui-mini-test`.

**Stage 44: `civ.js` is a folder now, the desktop app updates itself, calls reconnect.** See `STAGE-44-PLAN.md`.

## Where things live
| What | File | Notes |
|---|---|---|
| Chat server, accounts, rooms, Bubbles shop, static files | `server.js` | New page file? Add it to `STATIC` (l.~737) **and** a `<script>`/`<link>` in `public/index.html`. |
| Star Colonies rules (server) | `civ/*.js`, loaded by `civ.js` | Which file holds what: top of `civ.js`. All numbers in `CFG` in `civ/data.js`. One `api()` switch in `civ/api.js`: `case 'name':` = page call `civ.name`. Another file's names are on `civ`. |
| Star Colonies screens | `public/civ-ui.js` | One closure `window.AeroCiv(A)`; nothing in it is global (tests must click through the UI). |
| Chat page | `public/index.html` | One big inline script. **Never put a `//` comment inside a one-line statement**: it broke sign-on once. |
| Pet sim | `pet.js` | Server-side, must stay in `desktop/package.json` extraResources. |
| Pixel art | `tools/pixel-*.js` -> `public/art/px-*.png` | Drawn from code. Pixel icons: `tools/pixel-icons.js` ICON_MAP must match `public/pixel.js` AeroPixel.ICONS. |
| President sprite | `public/pres.js` | `PARTS` must match `civ.js` `PRES_PARTS`. |
| Desktop app | `desktop/` | Bundles server + page as extraResources. |

## How a Star Colonies feature is built (the pattern)
1. **Rules first, in the `civ` folder** (a new system gets its own file, see `civ/together.js`). Numbers go in `CFG`. Player fields added later get a default in `player()` (old saves).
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

## The loop
1. Edit in `C:\Users\Fekre\aero-chat` (the working copy is the source of truth).
2. Syntax check right away (catches most breakage for free):
   `node -e "new Function(require('fs').readFileSync('public/civ-ui.js','utf8'))"` and `node -e "require('./civ.js')"`
3. `node tests/run.js quick` (rules, ~10 s) and the new tests: `node tests/run.js visit` (any word in the test name).
4. Look at one or two screenshots (`vi-*.png` etc.) for layout problems: overlaps with the nav bar or the side panel are the usual ones.
5. Full suite once at the end: `node tests/run.js all` (tests run side by side: ~5 min on 2 cores, less on the PC). "2nd try" on a line = it only passed on its own; fix it if it keeps happening.
   A new screen test needs a port no other test uses, or it has to wait for its neighbour.
6. `node tools/sync.js` shows what differs; `node tools/sync.js repo` copies into the repo folder; then commit, ask the user, and push the `aerochat` branch from `ClaudeFiles\OutThereSharedWrecks`.
7. Going live (since 2026-12-17 the live chat runs on the server, not this PC; see "Live server" below):
   - **Page-only change** (public/*, incl. new art PNGs): `node tools/sync.js hot` -> copied to the server, live, no restart (Joey dislikes the left/entered spam).
   - **civ.js / server.js / pet.js changed**: `node tools/sync.js server`: sends the files, restarts; no data backup any more (a few seconds). No installer rebuild.
   - Something broke: `node tools/sync.js rollback` puts back the code from before the last push and restarts.
   - Check https://laptop-4cpp5lrv.tail93f07d.ts.net after.

## Live server (since 2026-12-17)
- Address, SSH login, key name, server folders and service commands are private: see your own server notes and `.aerochat-server.json` in your user folder. `tools/sync.js` and `tools/backup-from-server.ps1` read that file.
- Its Tailscale name is **laptop-4cpp5lrv** (taken over from the PC so friends' apps kept the same link); the PC is now **aerochat-pc**. Funnel runs on the server (`tailscale funnel --bg 8790`).
- The PC has user env `AEROCHAT_SERVER=https://laptop-4cpp5lrv.tail93f07d.ts.net`, so the desktop app never hosts. Remove it only to host on the PC again.
- Backups to the PC: scheduled task "AeroChat Backup" (log on + every 15 min) runs tools/backup-from-server.ps1 -> `%USERPROFILE%\AeroChat-Backups\latest` + one dated folder per day (30 days); log in backup.log there.
- To edit the live world by hand: stop the service, edit world.json, start the service.
- Pre-move PC data: `%APPDATA%\AeroChat` and data-backup-2026-12-17-preserver (frozen, no longer live).

## Connection speed (measured 2026-12-22 from Joey's PC)
The same page file, downloaded in 5-second runs:

| Route | Mbps |
|---|---|
| Server to the internet (upload), without Tailscale | about 325 |
| Through Funnel: anyone without Tailscale | about 21 |
| Direct over Tailscale, through Tailscale's web proxy (what `tailscale funnel` sets up) | 1.2 to 2.4 |
| Direct over Tailscale, skipping that proxy (SSH port forward to 8790) | 68 to 82 |

- **The slow part is Tailscale's web proxy when a PC in the tailnet connects straight to it**, not AeroChat, the Wi-Fi or the server's CPU. Why is not proven; a guess is that its built-in TCP copes badly with packets arriving out of order.
- With Tailscale DNS on, a tailnet PC looks up the chat's name as the server's private address and takes that slow route. Friends without Tailscale get the Funnel address.
- **Fix on Joey's PC:** `tailscale set --accept-dns=false`, so the name leads to Funnel. Measured after: 20 to 22 Mbps. Tailscale device names (`aerochat-pc`) no longer work on that PC; Tailscale addresses do, so `tools/sync.js` is not affected. Undo: `tailscale set --accept-dns=true`. Any other tailnet PC that runs AeroChat needs the same setting.
- **Funnel has a bandwidth limit that can't be changed** (Tailscale's docs, no number given). Not measured: uploads through Funnel, and other people's connections.
- **To go faster (idea, not built, needs Joey's yes):** a second web address that points straight at the server (DNS only, no proxy), with Caddy for the certificate and ports 80 and 443 open. Keep Funnel running beside it.
  - `server.js` accepts one public host (`publicHost`, `hostOk`). It has to accept both, or one of the two links stops working.
  - `desktop/main.js` has the link built in (`REMOTE`; the `AEROCHAT_SERVER` env overrides it), so existing desktop apps stay on Funnel until they get a new installer.
  - A new address means signing in again. On phones: add the app again and turn notifications back on.
  - The server has little memory: check that Caddy fits.

## PC extras: Bubble Pocket and the media player (from ChrisChat)
- `public/pcextras.js` loads them on computers (browser and desktop app, any version). On by default. The switches in Preferences > General are kept per computer in `localStorage.aeroPcExtras`. Phones and tablets get Bubble Pocket (in the Rooms & Pet tab) but never download the player: `AeroExtrasPC.has(name)`.
- Bubble Pocket stands in for My Pet: every My Pet button goes through `openPet` (app.js) to `AeroPocket.show()`. The old window (`openCare`) opens from its More button, from the "found something to show you" note, from the Star Colonies tour, and when Bubble Pocket is switched off. A test that needs the old window clicks `#ccPocket .cc-more`.
- It writes its script tags while the page loads, before `app.js`: `pocketpet.js` wraps `EventSource` to hear the page's own connection. Switched on later, it takes over from `AeroExtrasPC.state`.
- `mediaplayer.js` drives the page's own music (`menu.js`), so the `.ph-music` disc stays in the page, hidden while `html.cc-bar` is set. In Star Colonies the bar is covered, so the disc comes back there. `playlist.js` has the 16 songs; its `ORIGINAL` must match `VIDEO` in `menu.js`.
- Bubble Pocket's food, play, medicine and cleaning are real pet care. Its poops, discipline, bed and friend scores stay on that computer, shared by everyone who signs on there.
- They used to be in `desktop/mods`. Don't put them back there, or the app would load them twice.
- Test: `ui-pcextras-test` (port 8878). It uses a stand-in for YouTube, and must open the page without `?quiet` (that skips the music).

## Night mode (stage 47)
- `public/night.js` puts `.night` on `<html>` (computers only, 9 PM to 10 AM Eastern, or as set in Preferences > General) and fetches `night.css` only then. With `?quiet` auto stays day; `?night`, `?day` and `?quiet&auto` are for looking and testing.
- `public/night.css` is written by a tool. **After any change of colours in base, aero, chat, scene, handmade, pixel or daily.css, or in mediaplayer.js, run `node tools/night-css.js`**: `night-test` fails when it is out of date. Hand-made night rules go in `tools/night-hand.css`.
- A colour set from code: `inkOf(element, colour)` in app.js for words, so night gets a lighter one. A fixed `color:` in a `style: {}` is picked up by the tool.
- Star Colonies is dark too. The tool reads its stylesheet and the fixed colours out of `civ-ui.js`, so **run it after a colour change there as well**. Worlds, map marks and badges keep their day colours: the list `SPACE` in the tool. The game's pop-ups (`.cv-tutmenu`) hang on `<body>`, not in `#galaxy`: a rule for both starts with `html.night body`. Never put a `filter` on `.cv-ground`: its own filter gives each world its colour. Test: `ui-night-civ-test` (port 8923); the word checker of both night tests is `tests/night-look.js`.
- Night pictures: `node tools/pixel-night.js` (it runs the code of `tools/pixel-art.js` with night colours).

## Gotchas that cost time before
- Cloud session: `node tools/cloud-setup.js` sets up the tests in one go.
- PDF viewer (DM "View" button): pdf.js 4.10.38 lives in `public/art/pdfjs-lib.png` + `pdfjs-worker.png` (really .mjs files; the /art route serves new files without a restart). The page fetches them and imports from blob URLs, so the CSP has `blob:` in script-src + `worker-src blob:`. Test: ui-pdf-test (port 8806). If server.js is ever changed anyway, a proper /pdfjs/ route would be cleaner.
- Tests `require('C:/Users/Fekre/aero-chat/...')`: on Joey's PC that is the deploy copy, not your branch. Point them at your worktree first (see `LIVE-NOW.md`), or you test the wrong code.
- The live server's clock is UTC: `new Date().getHours()` and `dayKey()` there are UTC. Pet night is pinned to Eastern in `pet.js`.
- Electron tests can hang: always run with a time limit (`tests/run.js` does). If you stop one, kill only its own `electron.exe` (match the test name in the command line).
- `civ` (the AeroCiv object) is not reachable from tests: open screens by clicking (`.cv-nav .btn`, Star Map planet `.cv-pl .tag`, "Visit" button).
- In a **visitor's** colony scene the ground spans the full width, but the side panel still covers the right part: clamp anything that walks to the left of `.cv-side`.
- Timing checks on the news TV: lines rotate every 4.5 s, so check within ~0.5 s of the action.
- Older test scripts need `AEROCHAT_TEST_SIGNUP=1` (invite codes); `invite-test` must run without it.
- The running server keeps the world in memory and overwrites world.json: stop the service before editing it by hand. The installer is now only needed for desktop/main.js or icon changes.
- Chat test ports so far: msg 8807/8808, mention 8809/8810, chat345 8811/8812 (+ little page servers 8818/8819 for link previews), voiceroom 8813, roles 8814.
- Voice/screen tests: Electron needs `setDisplayMediaRequestHandler` on the test partition (see ui-voiceroom-test) or getDisplayMedia fails. The fake mic only beeps now and then: poll for 'talking', don't sample once.
- Voice rooms: an AudioContext made after an `await` can stay suspended (autoplay rules); make it during the click.
- DMs and group DMs share one path: convOf(s, nameOrGroupId) -> { key, members, member, canRead }; use convPush/convTell, never write dms directly.
- Test ports: 8791 is the Legacy test copy's port, so never use it in tests (ui-tour-test clashed with it). Friends/DMs: dm-test, ui-dm-test (port 8801-8802); admin: admin-test (8803). The admin is AEROCHAT_ADMIN (default 'auroa').
- DM files live in <data>/dmfiles/<id> (meta in dmfiles.json, 500 MB each; with pictures 1 GB a person a day, 3 GB for everybody, kept 90 days, pictures and voice messages a year, oldest out first when full: `FILES` in server.js); DM text in dms.json; removed default rooms in admin.json.
- tools/sync.js repo copies code files only: new PNGs in public/art must be copied into the repo by hand.

## Lessons from each stage
### Stage 13
- Measure today's game first, for the days in which the new thing exists. A 14-day sim can't see week 3: it needs `--days 21` (week 4: `--days 28`). 40 galaxies x 3 setups x 21 days take 80 seconds.
- Look at what players own by then before choosing a reward. On day 21 the typical simulated player has about 97,000 metal or more and no free building slot, so "+25% metal" alone is no reward. Raid chances, packs, goals and looks still are.
- Write long files with Write, not inside a shell heredoc: when a heredoc script fails, its text is gone and has to be written again.
- A grep without `cut` and a narrow pattern printed 57 KB of CSS. Never search for `position`-like words (`ion:` matches them); use `\b`.
- `el.append(null)` writes the word "null" on the page. Use `el(...)` children (they skip null) or `.filter(Boolean)`. A check for null/undefined/NaN in the text of a new box finds it.
- An emoji that isn't in ICON_MAP is left out on the pixel look, so a table header can be empty. Look at one screenshot for that.
- What happens at a moment nobody is looking (a role starts, a pack is made) needs three things: `settle()` splits there, `tick()` settles when it's due, and `wake()` in the sim jumps to it. `--verify --runs 2` proves it in 15 seconds.
- A new test goes into NODE or UI_CIV in `tests/run.js`, not only into QUICK, or `all` skips it (civ-elite-test was missing).
### Stage 12
- `node --check tests/<new-test>.js` before running a new screen test. An Electron test with a syntax error hangs until the time limit (cost 6 minutes).
- Run one new screen test with `timeout 150`. The elite one takes 60 seconds.
- Sim: 40 to 60 galaxies to tune, one run of 100 at the end. 200 galaxies x 6 setups cost 6 minutes and said the same.
- Tune with `--set name=value` (plain CFG numbers). No edit of civ.js needed.
- Simulated players who pick only good odds win about 90% at any strength. Measure difficulty with players who take what comes ('solid' in the elite table).
- Profile before optimizing (`node --cpu-prof`). The first guess for the slow order forecast was wrong; it was mods(), worked out again for every ship.
- In a rule test that moves the clock, clear W.invasions and set lastInv: normal raids arrive and block other actions.
- A new paint needs its colour in three places (PAINTS in civ.js, public/art.js, tools/pixel-civ.js) and a COSMETICS entry with a stage. Without that entry everybody gets it for free.
- Start the full test run last and alone. It takes about 8 minutes.

### Stage 14
- A boss whose health follows the active fleets: give it a floor, and set a huge health in tests, or one strike breaks the shield and the screen moves on.
- The sim's `wake()` must also wake at the boss's next moment (`arkWhen`), or shields go up late and the days look longer than they are.
- `module.exports._x` in the sim is a single-quoted string: use double quotes inside it.
- A faction's counters for a new fight: write the table out (`ARK_COUNTERS`). Using only what FACTIONS already has left most shields with no right ship.
- In a screen test, wait a second after a server event (the Hub redraws once when it hears it), and don't click the first `.cv-nav .btn`: it leaves Star Colonies.
- Five new icons cost one python step for both maps (tools/pixel-icons.js and public/pixel.js), then `node tools/pixel-icons.js` and `node tools/pixel-civ.js`; only the new PNGs change.

### Stage 15
- To add weeks without touching the month, go through one function (`weeksOf`) and swap every `MONTH.weeks` loop for it. With `on(15)` off it returns the old list, so the sim hashes for stages 8 to 14 stayed the same.
- The goal view has no `of` field: find a goal in a test by its level.
- Hash check for "nothing changed": `--json out.json` on both civ.js files, `--stage N`, 6 galaxies, then md5. 5 stages took under 2 minutes.
### Stage 16
- The sim swaps `playerView` for a fast copy, so anything a view fills in (like `p.mkt`) is not there for the bots: have them just try the call and move on when it's refused.
- Measure what a new thing does to raids before settling it: one variant civ.js per question (copy, change one CFG line, run casual:3 at 40 galaxies, about 30 s each, side by side) found that Crystal and Titanium alone moved casual raids by 3.5 points.
- Spending Money on the market also means fewer monument gifts (they wait for 60,000 Money), so metal piles up higher: watch metal when Money gets a new use.

### Stage 17
- Any "add a number until it's free" loop needs a way out: `uniqTick` cycled 10 endings and froze the whole sim (and would have frozen the server) once ten businesses started alike. A 4-galaxy sim that suddenly takes minutes is a hang, not a slow run.
- A blocked Node process gives no JS stack in `--report-on-signal`; bisect instead (fewer runs, fewer days) to find the galaxy that hangs.
- Day-based systems: settle whole days (`exSettle`) and catch up when someone next comes (`exTick`, at most 60), so play-and-leave works without a timer.
- A thing that both goes bust and gets rescued must sit in only one branch of the daily loop (`held` set), or it settles twice.
- Order matters for the bots: run a new spender before the market, or the market eats the Money first and the new thing never shows up in the sim.

### Strategy research (after stage 17)
- Win rates can hide a skill gap: elite win rate looked flat (89% for everyone), but elite wins per player were 16 / 20 / 32. Look at both rate and count.
- A change that hides information only matters if a wrong guess costs something: blind elite raids halved the win rate per try but guessers just tried twice as often.
- A CFG number that feeds two systems (raidPerLevelSq: normal and elite raids) moves both. Check goals tied to the second one (Captain heroic fell 65% to 38%).
- 40 galaxies × 28 days × 6 play styles take under a minute on 4 cores; a variant civ.js per question in /tmp, never committed.

### Stage 18
- Hidden odds only matter with a cost for a wrong guess: the 18-hour wait after a lost elite raid is what made the scout report change anything.
- How many elite raids the bots try is set by bot behaviour (when they start one), not by the odds. Plain bots try about 20 a month, so plain elite wins stayed near 15 against a target of 18; changing the loss wait, the scout cut-offs or the order bonus didn't move it.
- The defense floor caps any profile cut (a Gloom Swarm counts at least `defenseFloor` of your turrets), so a "slipped past half your turrets" line must use the real share, not a fixed "half".
- `--set` in the sim takes plain numbers only: split a pair like the scout cut-offs into two CFG numbers (`eliteTough`, `eliteEasy`).
- A rule that starts in week 3 for each player: compare `now()` with `seasonOf(p).t + (week - 1) * weekMs()`; it is per player, so new players get their two easy weeks too.
- A screen test can't read hidden odds from the raid: the run keeps `win` for the fight, only the views drop it. Test the view and the screen, not the raw record.

### Stage 19
- Before tuning a growth bonus, find what limits growth. In the sim, buildings follow logins (one build per colony per visit, one builder), so more output or faster building didn't add one building. A 40-galaxy prototype answered it in 2 minutes, before any code.
- A prototype with every new switch at 0 must give the same md5 as the real civ.js: proves the prototype changed nothing else before you read its numbers.
- A raid-free window: a field the raid roll checks (`calmTo`), plus the same field in the sim's raid windows. Pushing `lastInv` forward would also stretch the 48-hour away cooldown by accident.
- The sim's own raid windows (`win()` in hybrid-sim.js) copy the game's conditions: any new condition on the raid roll has to go there too, or the sim rolls raids that the game refuses.
- An old test that resets `lastInv` to force a raid also has to clear new raid-free fields (civ34-test cleared `calmTo`).
- New icon: check ICON_MAP in public/pixel.js first. 💂 and 🛟 aren't there and showed as nothing; ⚔️ and ⏱️ are.
- A combined rise is what the owner sees: tune two ideas that both lift raids together, not one at a time.

### Stage 21 (art fixes, built before stage 20)
- Changed art but the screenshot shows the old one? /art is cached for a day: delete the test Electron's cache (cloud: `~/.config/Electron/Cache`) first.
- The pixel look has no `.ph` on `#galaxy`: rules for both looks go on `#galaxy.civ`.
- A panel covers the scene only if its `z-index` is higher: things in `.cv-scene` stay at 2 or lower unless they must float above the panel.

### Stage 22a (better pets)
- Pets have their own switch: `CFG.stage` in `pet.js`. The page branches on `care.v` (22 or missing). New fields go in `ready()`, which also runs on old saves.
- Things that only happen in the chat go through `petEvent()` in `server.js` and `onPet()` in `index.html`: one small event, never a log line. Typing, `/me dances` and dice are read by the page from messages it already gets.
- Player names can be `constructor`: keep per-player pet data in arrays or check with `own()`, never `obj[name]`.
- The Aero and pixel looks hide emoji inside buttons. Give an icon that must stay the class `emo-ok`.
- The pixel look paints chat panels with `!important`: a new one needs `html.px.hm #app #id` and `!important` too.
- The full suite now takes about 10 minutes on 2 cloud cores, the limit of one command: run `node`, then `ui`, as two commands. If a run was cut off, kill the leftover electron and move `~/.config/Electron` away, or the next screen test hangs.

### Stage 22b (adventures, friends, growing up)
- The book, crumbs, found toys and hats, and travel permissions are on `eco.pet` (they stay when pets swap). Trips, stats, friends and `look` are in `pet.life`.
- An outfit is one entry in two tables with the same keys: `OUTFIT` in `index.html` and in `pxpet.js` (`back`, `front`, `head`). Render all forms on one sheet in a plain browser page before touching the app.
- `_petMinute()` can be called in a loop in tests; ten calls = ten minutes in one room.
- Give a screen test an `unhandledRejection` handler that exits, or one thrown error hangs it until the time limit.
- A screen test can't reach `S`: make friends through `/api` with the session id from `chat._sessions`.
- To see all eight forms at once: `tests/ui-pet-forms-shot.js` (port 8837, not in run.js) puts each form's idle habit and trick, in both looks, on one sheet. A new look runs in from the side first, so wait about 2.5 s before a picture.
- Stage 23: a screen test can't reach the page's own variables (they live inside its script), so drive games through the page and read the answers from the server (`a.life().game.seq`).
- `el()` treats `disabled: 0` as disabled. Pass `!!x` for anything that might be a number.
- Don't name a class `win`: every window in the page is `.win`, and the pixel look styles it.
- Tests that check an older pet stage on purpose set `AEROCHAT_PET_STAGE` at the top, so a new stage (like the room pet in the strip) doesn't break them.
- New sign-ups in a node test only work through `run.js` (it sets `AEROCHAT_TEST_SIGNUP=1`). Run a single file with that set, or through `run.js <name>`.

### Stage 20
- Build the engine alone first (a scratch file, no game) and compare it with real recorded data: the mini game's price lists gave targets (daily move, moves over 10%, rallies a month) and a tuned market in seconds instead of minutes.
- Say which "month" you mean. 28 real days are 168 market days of 4 hours; a table without that word confused everybody.
- Give a background system its own dice per step (`rng(seed ^ step)`): catching up late gives the same prices as being there, and no other roll in the game shifts.
- Check every discount against every selling price: a 5% Co-owner discount with a 3% selling fee was an endless profit.
- Measure prices against what a new player has: plain casual holds 170 Money on day 1 and 3,700 on day 5. Founding costs of 2,500 and 20,000 cut day-28 buildings by 15 to 23%; 500 and 5,000 cut nothing.
- A test that swaps saved state for a copy leaves old references behind: fetch the object again.
- A full test run takes about 10 minutes on 2 cores, so a 10-minute limit cuts off the last test and leaves its Electron window holding the port. The next run of that test then hangs. Run `all` in the background without a limit, and close leftovers (`pgrep -f tests/<name>`).

### Stage 24
- Compare all choices in ONE run: `STUDY=1` gives every simulated player a random option of each choice, `tools/sim-study.js` makes the table with its margin of chance. Two minutes instead of one run per option.
- Always include "neither" and "skip it". Two halves of a pair that score the same can both be worthless: Detection and Survey were.
- What limits growth decides what is worth anything. A park is worth nothing while spots are not the limit, and nothing again once the Comfort limit is full.
- More growth means stronger raids (strength grows with levels squared): after every growth change, tune `raidSq24` again before reading the raid numbers.
- A weak result can be the bot: one Explorer can't show what Survey does, and a bot that flips shares misses what backing friends pays. Check that the bot uses the thing.
- A rule that clamps a price step is endless Money: buy in bits, sell in one go. Price along a curve, and test round trips of every size, alone and with a friend.
- Anything paid at one moment of the day can be pumped just before it. Pay for what was held since the last payday, at the day's average.
- Compare money schemes on the same market and the same days. One after another, the market's own growth looks like profit.
- Never shuffle a build list with big targets for the random player: thirty turrets first is not a random player (39 levels instead of 280).
- When the sim skips time, every new clock in the game needs a line in `wake()`. `--verify --runs 4` shows it in 15 seconds.

### Stage 25 (paced exploring and settling, selling any amount)
- A long mission needs `mission.there` (reached the planet) next to `arrive` (done), or the ship crawls across the map for a day.
- Splitting a sale into tiny bits must never pay more: round Money down, and keep the moving price unrounded (4 digits hid a sale of 1).
- Simulated players keep one or two Explorers, so they barely feel slower exploring. Don't judge exploring pace by them alone.
- Two chats can build the same stage number. Fetch and look for a branch with the same stage before starting, and again before pushing.
- Group sims (`casual:3`, `regular:6`) take many times longer than solo ones. Start with solo.

### Stage 25 (research lasts a month and runs on labs)
- To compare pacing, copy civ.js once per variant and change one table; 80 galaxies x 28 days x 2 player kinds take about 3 minutes a variant. Tech count per day is in `daily[].tech`.
- With 24 galaxies the difference between variants was inside the margin of chance. Compute that margin (resample the galaxies) before choosing.
- Dearer research alone makes labs needed, but extra labs stay worthless while time is the limit: they also have to make research faster. Test a choice with none, normal and extra (`PICK=skip=lab`, a copy of the sim with more labs in PLAN).
- Check an old branch for a finished idea before building it: the slow research was already on `claude/aero-pacing`, never merged.

### Stage 26 (porting old stage branches onto the live build)
- Cherry-pick the old commits with `git checkout --conflict=diff3` and resolve conflict by conflict: the 3-way merge places most of the code by itself.
- After the merge, look for top-level names defined twice (`grep -oE "^function [a-zA-Z]+" civ.js | sort | uniq -d`): a later `function` silently replaces the earlier one (stage 10's `ordersView` replaced stage 18's).
- Also look for the same CSS class and the same saved field used by two stages (`.cv-orders`, `p.trips`). The sim's `--verify` found `p.trips`.
- Hash-check the old stage with both `civ.js` files (`--civ`, `--json`, md5): it proves the new switch changes nothing below it.
- A test that counts on a feature's own first numbers (30 Food an hour) breaks when later stages changed them: measure the live number in the test instead.
- Screen tests already run side by side: `run.js` starts as many as the cores allow minus one (3 on a 4-core cloud box, so `run.js ui` took 9 minutes). Each has its own port and data folder, so `-j6` is safe on a machine with more cores; more than the cores just makes each one slower. Run only the screen tests a change can touch (`run.js exp orders`) while building, and `ui` once at the end.
- `tour()` in a screen test walks at most N steps: a chapter that grows past it (The Hub is 22 steps at stage 26) cuts the walk short and steps look missing.

### Stage 32 (the late game: materials, levels 6 to 10, Wonders, ship levels 6 and 7)
- Run the before-sims in the background against a frozen copy (`cp civ.js /tmp/sim/civ31.js`, `--civ /tmp/sim/civ31.js`), and write code meanwhile. The sim reads civ.js fresh for every galaxy, so editing the real file during a run spoils it. The same goes for the after-runs: copy civ.js and the sim first.
- Timings on 2 cloud cores, 40 galaxies x 28 days: usual mix 3m15s, 6 casual 1m06s, `SMART_PREP=1` about 3m. All three, one after another: about 7.5 minutes. Tune with 4 galaxies (40 s); only the final numbers need 40.
- Proving a lower stage is unchanged needs no json: run the old sim with the old civ.js and the new sim with the new civ.js at `--stage 31`, 6 galaxies x 14 days, drop the timing lines (`grep -v "Hybrid Sim:\|^Work:"`), md5 both. About 1 minute.
- New player resources that only exist from one stage on: add them to `RES` with a flag (`mat: true`) and keep `RES_KEYS` the old list (`filter(k => !RES[k].mat)`). Every loop over resources (storage caps, starting resources, away summaries) stays exactly as it was, and the hash check passes.
- A time that changes a colony's numbers (a Wonder finishing) goes into `settle()` like a feast ending: `advance()` up to it, flip it, `continue`. Then fast and slow sims agree without a new line in `wake()`.
- A flag that changes the working level (`b.lapse`) and anything that changes `derive()` (`col.wonder.on`) must be added to the sim's derive memo (`put(...)` in hybrid-sim.js), or the sim keeps the old numbers.
- Check a new bot rule for side effects on the old game: letting ships go above 5 from level 3 also let bots spend Money on levels 4 and 5, which old bots never did, and casual Money fell 15%. Late rules for bots start from where the old bots stop (level 5).
- `tools/sim-sum.js`: a summary (day-28 Money, Money a day = `rates.money`, levels, raids lost) from the `--json` files saves reading the long tables.
- Screen tests (Electron) are Windows-first and slow. When they must run, run them side by side, one per core (`run.js` does it), and only those the change touches; never one after another.

### Stage 33 (the new chat layout, kept behind an admin switch)
- Build a new layout as a layer that moves the page's own elements and remembers `[node, parent, next sibling]` for each; turning it off puts them back, so the old tests and the Aero Classic Layout keep working untouched.
- Give the layer the page's functions through one hooks object (`window.AeroDCHooks`, set after they are defined) and route the old entry points (`openDM`, `renderRooms`, `renderPeople`, `onDM`) with one-line hooks instead of copying code.
- The pixel look's frame rules (`html.px.hm #app > .stack > .win`, pane backgrounds) beat new panel styles: use id selectors with `!important`. A rule that hides `.stack > .win:last-child` hides whatever you append last: insert new panels before it.
- The desktop app has no `confirm()`: use a button that asks for a second click.
- A shallow clone can't rebase across branches: git sees add/add conflicts in every file. Fetch a few commits of the old branch (`git fetch --depth=5 origin <branch>`) so `git merge-base` finds the shared commit first.
- When the game files are byte-identical to the live branch (`git diff --quiet <live> HEAD -- civ.js pet.js public/civ-ui.js tools`), the sim gives the same numbers: skip it and say why.
- Another chat built a stage with the same number while this one was planned (32). Check `git branch -r | grep stage-NN` again before naming files and branches.
- A screen test that changes a status and clicks straight away can read the page's old copy: the profile card now reads the newest status from the server, and the test waits for the dot to change first.

### Stage 34 (backing other players pays more, the Backer's bonus)
- Two lines can carry the same stage number (32 was the late game on one branch and the chat layout on another). A stage with no game switch (`on(N)` never used) can share a number with no harm, but rename one of them early and say in the plan file which branch is which, so the send file never mixes them.
- A small buff to a stage-31 rule is one new CFG row and one `on(34) ? new : old` in the helper (`stakeCut`, `bizYield()`); the page and the view already read the helper, so their numbers follow without new code.
- A new player's Exchange account (`p.ex`) only exists after their first trade or Exchange view. In a test, call the view once (`X(B)`) before setting `p.ex.held` by hand.
- A bonus that counts shares must count them the payday way (`heldDay`) when `due` is set, like the cut, or buying just before payday games it.
- The sim bots buy and sell shares for profit, not for the Backer's bonus, so the sims show the bonus's effect on today's play only. Watch real players for a week before tuning it.
- A pay change can make bots do more of something and wake an old bug: more paid tours made a whole family go on holiday, and `syncFolk` (stage 27) tried to give a baby to a home with no grown-up and crashed the tick. Run the full usual-mix sim after any change to what pays, and read `c-usual.txt` before trusting an empty summary: sim-sum only fails on a missing file.
- `hybrid-sim` hides the stack. Rerun the crashing line-up with `SIM_DEBUG=1` to get it.
- A visitor that walks in a colony (tourists, a CEO) needs no server walking: send who is there in the colony view (`visitorsAt`) and let the page wander them on `sc.geo` (`f` along the ground, `d` down), like `guestLayer` does for presidents.
- For a model of one player's earnings, seed `Math.random` too, not just `civ._setRand`: some rules use `Math.random`, and unseeded runs don't repeat, so before/after comparisons don't line up.
- Moving a stage onto a branch that went live in between: apply the whole stage as one diff (`git diff <old base> <tip> -- AeroChat | git apply -3`) on a new branch, then settle each conflict once. A rebase of each commit hits the same What's new, `run.js` and send-file conflicts again and again.

### Stage 36 (Your shareholders, game sounds quiet while minimized)
- A list only one player may see goes in the per-player view with a key check (`b.owner === key`), not in a shared table: the privacy test is then just "is the field missing for the others".
- The deploy folder (`C:\Users\Fekre\aero-chat`) only gets the files the send file copies (`BASE..HEAD`). Stage 35 was sent by hand, so its test updates never got there and the send file's node tests failed on old tests (gxrefund missing, the 5-request cap, the newest note at the top). Copy the branch's `tests/*.js` into the deploy folder before running the send file, after any send done without it.
- `sync.js` "DIFF" on page files after a fresh clone can be just CRLF: check with `diff --strip-trailing-cr` before worrying.
- A display-only stage needs no sim: the `--stage N-1` hash check (old vs new civ.js, 6 x 14 days) took about a minute and proves the lower stage is untouched.
- Muting on minimize: the desktop window keeps background throttling on, so `document.hidden` turns true when it is minimized or hidden in the tray. Guard only game tones; leave chat sounds so messages still alert.

### Stage 37 (pictures + phone app, prepared 2026-12-21)
- "Phone" must mean a touch or mobile device, not just a narrow window: a width-only query put the phone layout on small PC browser windows.
- `ui-phone-test` only fakes a phone's size and user agent in Electron. It doesn't replace a try on a real Android phone and iPhone.
- On Linux, run the tests in a throwaway copy with the `C:/Users/Fekre/aero-chat` paths rewritten. `pet-together-test` "only grown-ups" failed with and without Stage 37.
- Sent live 2026-12-22 01:11 UTC. A test that calls game code without a time argument uses the real clock and goes stale: `pet-together-test` failed on its own after 5 days. Pass the test's own `T0`.
- Test the exact rule you are asked for: `ui-phone-test` only had a phone, so "a narrow PC window keeps the desktop layout" was untested until a PC user agent was added. Touch emulation (`Emulation.setEmitTouchEventsForMouse`) crashes Electron's network service: don't use it.
- The send file with empty input is a safe dry run: it updates the deploy folder, runs the node tests, prints the file list and stops at its YES prompt. Then run `node tools/sync.js server`.
- Anything that stores growing user data (pictures) must be checked against the backups: `sync.js server` copies the whole data folder 20 times and the PC backup task tars it all.
- `git rev-parse --short A B` fails ("Needed a single revision"): one ref per call.
### Stage 38 (push notifications, sent 2026-12-22 01:40 UTC)
- Web push needs no package: node `crypto` does ECDH, HKDF, AES-GCM and ES256. Check the encryption against the standard's own example (RFC 8291 appendix A) byte for byte: a test that only decrypts with your own reading of the spec proves nothing.
- Any address a member gives the server to call (a push endpoint) must be checked against the real services' host names, or the server can be made to call anything.
- The `/api` needs an open event stream (`s.res`), so a test account must connect first. "Away" in a test = the page said it was hidden, or the stream was closed.
- iOS cancels a push permission if a push shows no notification, so `sw.js` always shows one and the server decides whether to send. Electron has a `PushManager` and iPhone Safari tabs don't: `delete window.PushManager` in a test to act like Safari.
- Real push services can't be tested from here. The first real iPhone try is the test: failures are logged as `push to <host> failed: <status>`.
