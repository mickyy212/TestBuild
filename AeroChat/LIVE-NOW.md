# What the live server runs (read this first)

Updated 2026-12-20 01:25 ET by Claude Code on Joey's PC.

**Live = `claude/stage-34-live` 218fc86: Star Colonies stage 34 (`CFG.lightStage` 34) + page-speed + the admin "Show all feature notices" button, on top of stages 26 to 33 (d53f01c).** Sent 2026-12-20 01:22 ET (06:22 UTC) with `tools/send-labs-and-citizens-live.bat` (BRANCH=claude/stage-34-live, BASE=9bf19e4; stopped at its YES prompt after the dry run, list checked, then `node tools/sync.js server`). Joey's prompt was the yes.
- **Stage 34:** backing other players' businesses pays more + the Backer's bonus, CEO pitches, Tourist Liners pay more, visitors show on colonies, fix for the stage 27 tick crash, rewards grow with the player (daily crate, co-op events, expeditions, explorer finds, visitor tip, up to 20x), finish builds with Science, tourist button text. What's new: `backers34-1`, `grow34-1` (dated 06:21 UTC). See `STAGE-34-PLAN.md`.
- **Page-speed** (`claude/page-speed` 9bf19e4) was already live since 2026-12-20 01:04 ET (06:04 UTC, backup `<server>/backups/2026-12-20-06-04`): page files with version tags (304 when unchanged) and brotli/gzip. First load ~1.13 MB -> ~0.27 MB, repeat load ~0. What's new `speed-1`. `tests/static-cache-test.js` (port 8840).
- **New: admin "✨ Show all feature notices"** button at the top of the Admin window (admin action `whatsnew`; reuses the What's new window and doesn't mark notes read). Checked in admin-test and ui-layout-test.
- **The chat layout switch is still OFF** (`admin.json` "on": false). Joey turns it on himself.
- Sent 5 files: civ.js, public/civ-ui.js, whatsnew.js, server.js, public/index.html. Before: live = deploy folder = 9bf19e4 (line endings aside), server "in sync".
- Server data backup: `<server>/backups/2026-12-20-06-22`. PC deploy-file backup: `C:\Users\Fekre\aero-chat-backup-before-stage34-2026-12-20-06-21`.
- Tests on the merged branch (worktree `C:\Users\Fekre\ClaudeFiles\aero-stage34-live`): `run.js node` 54/54 (and 54/54 again in the deploy folder by the send file); screen tests ui-tour, ui-civ, ui-market, ui-light, ui-layout, ui-dm 6/6, all first try. Stage 32 sim (`AEROCHAT_LIGHT_STAGE=32 --runs 6 --days 28 --seed 1 --json`) hash-identical to d53f01c (9b1cb227...).
- Checked after: service active, page 200, live civ.js `lightStage: ... || 34` with no env override, grow34 present, whatsnew.js has backers34-1, grow34-1, speed-1, server "in sync", no errors in the log. Not checked in a browser (needs a live sign-in).
- Undo: `node tools/sync.js rollback` (back to 9bf19e4: page-speed without stage 34 or the button), or `CFG.lightStage` 32 to turn stage 34 off (needs a server send + restart).
- `claude/stage-34-business-buff` is an old copy on stage 32: never send it. `tools/sync.js` repo folder is now `ClaudeFiles\OutThereSharedWrecks\AeroChat` (the old `aerochat` branch there is stale).

## Before stage 34 (as of 2026-12-19 13:38 ET)

Updated 2026-12-19 13:38 ET by Claude Code on Joey's PC.

**Live = `claude/stage-33-chat-layout` d53f01c: Star Colonies stages 26 to 32 (`CFG.lightStage` 32) + Stage 33, the new chat layout behind the admin switch.** Sent 2026-12-19 13:37 ET (18:37 UTC) with `tools/send-labs-and-citizens-live.bat` (stopped at its YES prompt after the dry run, then `node tools/sync.js server`; Joey said to send it as soon as it was ready). See `STAGE-33-PLAN.md`.
- **The layout switch is still OFF**: everyone sees the Aero Classic Layout. The server has no `admin.json` yet, so `layout.on` is false. Joey turns it on himself (Admin > Chat layout > "Turn on the new layout", twice). Don't turn it on without his yes.
- Sent 5 files: server.js, whatsnew.js (note `layout33-1`), public/index.html, public/dc.css, public/dc.js. Checked before sending: live branch still at 1b90f19, deploy folder = 1b90f19 (line endings aside), server "in sync".
- Server data backup: `<server>/backups/2026-12-19-18-37`. PC deploy-file backup: `C:\Users\Fekre\aero-chat-backup-before-stage33-2026-12-19-18-37`.
- Tests on d53f01c: `run.js node` 50/50 (in the worktree, and again in the deploy folder by the send file); chat screen tests (ui-layout-test + UI_OTHER) 14/14, with ui-handmade, ui-pet-together and ui-pixel3 passing on the second try (parallel flakiness).
- Checked after: service active, page 200, live index.html has the "Chat layout" card, dc.css served. Not checked in a browser (Chrome extension was off).
- Undo: `node tools/sync.js rollback` (back to stages 26 to 32 without Stage 33).
- NOT live: Star Colonies stage 34 (backing pays more, the Backer's bonus, CEO pitches, Tourist Liners pay more, visitors on colonies, and a fix for a stage 27 tick crash). It is on `claude/stage-34-on-33`, on top of this live build (d53f01c), with its send file pointed there. The older `claude/stage-34-business-buff` sits on stage 32 without Stage 33: never send that one.

## Before Stage 33 (as of 2026-12-19 04:15 ET)

**Live = `claude/stage-32-late-game` 3846bdf: Star Colonies stages 26 to 32, `CFG.lightStage` 32.** Sent 2026-12-19 04:03 ET (09:03 UTC) at d1ccc0d (stages 31 and 32 on top of the live stages 26 to 30), then 04:11 ET (09:11 UTC) 3846bdf: colonists go **12 hours** without Food before starving (was 24, Joey's call; What's new `hunger12-1`). Joey said to send without waiting for a Y.
- Server data backups: `<server>/backups/2026-12-19-09-03` (before stages 31 and 32), `<server>/backups/2026-12-19-09-11` (before 12 hours). PC deploy-file backups: `C:\Users\Fekre\aero-chat-backup-before-stages-31-32-2026-12-19-09-02`, `C:\Users\Fekre\aero-chat-backup-before-hunger12-2026-12-19-09-10`.
- Tests on 3846bdf: `run.js node` 49/49; screen tests ui-civ, ui-civ34, ui-civ56, ui-civtut, ui-market, ui-stage, ui-light all pass (some on the second try, the usual parallel flakiness).
- Checked on the server: lightStage 32, notes `stakes31-1`, `late32-1`, `hunger12-1` in whatsnew.js, page 200. Not yet checked in a browser (Chrome extension was off).
- Know: with 12 hours, a player away a day or more with no Food starves for up to 12 hours (about 45%, never kids or the last few); colonists eat only during the first day after they were last on (`offlineHours`).
- Undo: `node tools/sync.js rollback` (one step back), or `CFG.lightStage` 30 (stages 31 and 32 off), or `hungerGrace` 24.
- NOT live: `claude/stage-33-chat-layout` (new chat layout, still being built).

Every later change goes on top of `claude/tutorial-update` (or `claude/stage-24-choices`, they are the same). Nothing goes live without Joey's yes.

## What is live
| Since (ET) | What | Commits |
|---|---|---|
| 13:49 | **Star Colonies stage 24** (`CFG.lightStage` 24): every resource useful, choices that matter, lost raids hurt, deep research, Alien upgrades, Titanium in ships, Alien Tech can't be bought, 3 new warships, endless-Money fixes. Also business deals (98fdfb5), stages 1-23, pets 22a/22b/23. See `STAGE-24-HANDOFF.md` | up to 87a4c55 |
| 13:49 | Ark ship picker 5 s slack, tutorial "‹ Back" button | f2509f6, 95cda02 |
| 14:12 | **Tutorial: 12 chapters.** New: Know your enemy, Money & the Market, Alien Tech & Titanium, Your pet (opens My Pet via `openCare` passed to AeroCiv). Hub chapter: Hive Ark + patrol weeks. Old steps fixed (home perks, nav, research Money, ship Titanium). Rewards in `TUTORIAL` (civ.js) | d0da0d3 |
| 15:13 | **Pets sleep midnight to 8:00 Eastern** (`pet.js` `isNight`, America/New_York; the server clock is UTC, so before this pets slept 4 PM to 3 AM ET) | a08e817 |
| 15:13 | **Descriptions fixed**: build card shows habitability after industry (mine +0, Spaceport +1, until Clean Extraction); turret no longer claims raiders pick colonies without turrets; habitability, resource and Hub tips name the right buildings and uses | 205b836 |
| 15:13 | **🤝 Handshake button** replaces 💬 Talk when visiting: 1 hour of the host's Money income, 100 to 1000, once per president every 24 h; the button hides until then. Enter still talks. Stage 24 only (`CFG.visit`); below 24 the old 10%-a-day handshake stays | 4d606fd |
| 15:20 | **Rush costs 30 Money a minute left, at least 100** (was 2, at least 5). Stage 24 only (`rushPerMin24`, `rushMin24`) | ebd4808 |
| 15:47 | **Sell any amount at the Market** (was on(24) as a local commit fce1707; now the stage 25 version, on(25)) | fce1707, then 6549249 |
| 15:57 | **Stage 25A** (`CFG.lightStage` 25): paced exploring (survey time, 2 trips at once) and settling (landing-site hours, one at a time), sell any amount. NOT the month-long research (7ddd721) | 6549249 |
| 16:01 | **Stage 25B: research tree lasts a month** (tier 4: 8 h, tier 5: 40 h, `techMins25`; running research keeps its end time). Industry hint only from stage 5 | 7ddd721 |
| 21:10 | **Fix sign-on hang** (25B): `LT()` and the FACT_TIP infra tip called `lit()` before ST loaded, so AeroCiv crashed on "Signing on…". `LT` now guards ST; infra is a getter. Hot-copied (page only) | this commit |

Tests on the live build: `run.js all` 75/75 (stage 24), `run.js ui` 37/37 (tutorial), `run.js node` 38/38 after the last change. Screen tests can fail once by chance when run in parallel (a button "covered by" something, a timeout); `run.js` retries them.

## How it was sent live
From `C:\Users\Fekre\aero-chat` (the folder `tools/sync.js` deploys from): copy the changed game files in from the branch, `node tools/sync.js` (dry run, lists what differs), then with Joey's yes `node tools/sync.js server` (backs up the server data, sends, restarts for a few seconds). Undo: `node tools/sync.js rollback`.
Server data backups made today: `<server>/backups/pre-stage24-2026-12-18-13-36`, `2026-12-18-18-49`, `-19-12`, `-20-13`, `-20-20`, `-20-47`, `2026-12-18-20-57` (before 25A), `2026-12-18-21-01` (before 25B).
Old copies of the PC's deploy files: `C:\Users\Fekre\aero-chat-backup-before-stage24-2026-12-18`, `...-before-tutorial-...`, `...-before-petsleep-...`, `C:\Users\Fekre\aero-chat-backup-before-25a-2026-12-18` (civ.js, public/civ-ui.js), `...-before-25b-2026-12-18`.

## Know before you change anything
- **Tests load the game from `C:/Users/Fekre/aero-chat/...`** (hard-coded `require`), which is the PC's deploy copy, not your branch. On Joey's PC, point them at your worktree before running (`sed -i "s#C:/Users/Fekre/aero-chat/#<worktree>/AeroChat/#g" tests/*.js`) and put the path back before committing (`git checkout -- tests`, then re-apply only your real test edits). Otherwise you test the wrong code and the results look fine.
- **`civ-stage-test` says stage 1 must play exactly like the old rules.** A rule change that applies to every stage breaks it. Put new rules behind `on(24)` (or the stage they belong to), the way stage 24 does, and change page texts in `state` (the `S.BUILD` / `S.CFG` overrides near the end of it), not in the base tables.
- **The server runs on UTC.** Pet night is pinned to Eastern. Other once-a-day rules use `dayKey()` (UTC), so they roll over at 7 PM Eastern. Not changed yet: ask Joey.
- A new tutorial chapter needs a reward in `TUTORIAL` (civ.js) and an entry in `want` in `tests/ui-civtut-test.js`.

## Still open
- Stage 24's notes: the three play-style sims weren't re-run after Titanium in ships and Alien Tech off the Market; is the Null Legion meant to win about 7 in 10 fights against a fleet; Business is the weakest Alien upgrade (+5%).
- Daily limits roll over at 7 PM Eastern (UTC server).
