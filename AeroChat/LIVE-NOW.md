# What the live server runs (read this first)

**2026-12-19 04:30, stage 34:** `claude/stage-34-business-buff` = stages 29 to 32 plus stage 34 (backing other players pays more, the Backer's bonus, CEO investment pitches, Tourist Liners pay more, visitors shown on colonies, `STAGE-34-PLAN.md`), `CFG.lightStage` 34. Built, not live. It doesn't include stage 33 (the chat layout). **It also fixes a tick crash in stage 27 citizen lives (live): a colony whose grown-ups are all on holiday.**

Updated 2026-12-18 15:57 ET by Claude Code on Joey's PC.

**Live = `claude/explore-pacing` tip (7ddd721 game code = Star Colonies 25A + 25B month-long research), `CFG.lightStage` 25, sent 16:01 ET (Joey's yes, usage running out).** Not fully tested: ui-stage/ui-light/ui-choices and `run.js node` were cut short; new `tests/civ-research25-test.js` passed 7/7. Run them next.
**Ready but NOT live (2026-12-19): `claude/hybrid-port`** = live + stage 26 (Research Labs, stages 9 and 10, the long climb), `CFG.lightStage` 26. See "Stage 26" in `ULTRALIGHT-UPDATE.md`. All tests pass on it (2026-12-19, cloud): `run.js node` 43/43, `run.js ui` 40/40. New art: `public/art/px-fl-museum.png`, `px-ic-museum.png`, `px-sky-museum.png` (`sync.js server` sends PNGs in public/art; only `sync.js repo` skips them).
**Ready but NOT live (2026-12-19): `claude/stage-32-late-game`** = stages 29 to 32 on top of the live stages 26 to 28 (`CFG.lightStage` 32). Stage 32 is the late game (`STAGE-32-LATE-GAME.md`). `tools/send-labs-and-citizens-live.bat` sends it; going live needs Joey's yes. Undo without a rollback: `CFG.lightStage` 31.
**Easiest way to send it live: double-click `AeroChat/Send Live.bat` on Joey's PC** (`tools/send-live.ps1`): it downloads the branch named at its top, backs up and copies the changed files into `C:\Users\Fekre\aero-chat`, shows `node tools/sync.js`, and runs `node tools/sync.js server` only after a Y. Going live needs Joey's yes; `civ.js` changes, so `sync.js server` (restart). At go-live, colonies with no Food start going hungry after 2 hours (stage 10): worth a news line. Undo without a rollback: `CFG.lightStage` 25.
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
