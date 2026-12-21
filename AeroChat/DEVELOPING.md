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
7. Going live (since 2026-12-17 the live chat runs on the DigitalOcean server, not this PC; see "Live server" below):
   - **Page-only change** (public/*, incl. new art PNGs): `node tools/sync.js hot` -> copied to the server, live, no restart (Joey dislikes the left/entered spam).
   - **civ.js / server.js / pet.js changed**: ask Joey first, then `node tools/sync.js server`: backs up the server's data, sends the files, restarts (a few seconds). No installer rebuild.
   - Something broke: `node tools/sync.js rollback` puts back the code from before the last push and restarts.
   - Check https://laptop-4cpp5lrv.tail93f07d.ts.net after.

## Live server (since 2026-12-17)
- DigitalOcean droplet "aerochat", Ubuntu 24.04, Node 26. Public IP 107.170.79.214 (SSH only, firewall on); Tailscale IP 100.77.8.53. Key: `%USERPROFILE%\.ssh\aerochat_hetzner` (`ssh -i ... root@100.77.8.53`).
- Its Tailscale name is **laptop-4cpp5lrv** (taken over from the PC so friends' apps kept the same link); the PC is now **aerochat-pc**. Funnel runs on the server (`tailscale funnel --bg 8790`).
- Code in /opt/aerochat/app (app.prev = before last push), data in /opt/aerochat/data, server-side data backups in /opt/aerochat/backups (last 20). Service: `systemctl status|restart aerochat`, logs `journalctl -u aerochat`. Started by /opt/aerochat/run.js.
- The PC has user env `AEROCHAT_SERVER=https://laptop-4cpp5lrv.tail93f07d.ts.net`, so the desktop app never hosts. Remove it only to host on the PC again.
- Backups to the PC: scheduled task "AeroChat Backup" (log on + every 15 min) runs tools/backup-from-server.ps1 -> `%USERPROFILE%\AeroChat-Backups\latest` + one dated folder per day (30 days); log in backup.log there.
- To edit the live world by hand: `systemctl stop aerochat`, edit /opt/aerochat/data/world.json, `systemctl start aerochat`.
- Pre-move PC data: `%APPDATA%\AeroChat` and data-backup-2026-12-17-preserver (frozen, no longer live).

## Gotchas that cost time before
- Electron tests can hang: always run with a time limit (`tests/run.js` does). If you stop one, kill only its own `electron.exe` (match the test name in the command line).
- `civ` (the AeroCiv object) is not reachable from tests: open screens by clicking (`.cv-nav .btn`, Star Map planet `.cv-pl .tag`, "Visit" button).
- In a **visitor's** colony scene the ground spans the full width, but the side panel still covers the right part: clamp anything that walks to the left of `.cv-side`.
- Timing checks on the news TV: lines rotate every 4.5 s, so check within ~0.5 s of the action.
- Older test scripts need `AEROCHAT_TEST_SIGNUP=1` (invite codes); `invite-test` must run without it.
- When Joey sends a change mid-task, stop running tests that test the old behaviour before editing (they read the files live).
- Ask before `sync.js server` (it restarts the chat for everyone). Pushing the aerochat branch is pre-approved.
- The running server keeps the world in memory and overwrites world.json: stop the service before editing it by hand. The installer is now only needed for desktop/main.js or icon changes.
- Chat test ports so far: msg 8807/8808, mention 8809/8810, chat345 8811/8812 (+ little page servers 8818/8819 for link previews), voiceroom 8813, roles 8814.
- Voice/screen tests: Electron needs `setDisplayMediaRequestHandler` on the test partition (see ui-voiceroom-test) or getDisplayMedia fails. The fake mic only beeps now and then: poll for 'talking', don't sample once.
- Voice rooms: an AudioContext made after an `await` can stay suspended (autoplay rules); make it during the click.
- DMs and group DMs share one path: convOf(s, nameOrGroupId) -> { key, members, member, canRead }; use convPush/convTell, never write dms directly.
- Test ports: 8791 is the Legacy test copy's port, so never use it in tests (ui-tour-test clashed with it). Friends/DMs: dm-test, ui-dm-test (port 8801-8802); admin: admin-test (8803). The admin is AEROCHAT_ADMIN (default 'auroa').
- DM files live in <data>/dmfiles/<id> (meta in dmfiles.json, 500 MB each, 5 GB per sender: oldest go first); DM text in dms.json; removed default rooms in admin.json.
- tools/sync.js repo copies code files only: new PNGs in public/art must be copied into the repo by hand.

## Cost habits
- Batch edits into one python/heredoc step per file group; don't re-read files you just wrote.
- grep for the exact function first (`grep -n "function name" file`), read only that range.
- One full-suite run per change set, not after every small fix.
- PDF viewer (DM "View" button): pdf.js 4.10.38 lives in `public/art/pdfjs-lib.png` + `pdfjs-worker.png` (really .mjs files; the /art route serves new files without a restart). The page fetches them and imports from blob URLs, so the CSP has `blob:` in script-src + `worker-src blob:`. Test: ui-pdf-test (port 8806). If server.js is ever changed anyway, a proper /pdfjs/ route would be cleaner.
