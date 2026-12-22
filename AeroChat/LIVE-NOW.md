# What the live server runs (read this first)

Updated 2026-12-18 15:20 ET by Claude Code on Joey's PC.

**Live = branch `claude/tutorial-update` at ebd4808.** `claude/stage-24-choices` was fast-forwarded to the same commit, so both branches match live. `claude/hybrid-pets` is OLDER than live: don't build on it.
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

Tests on the live build: `run.js all` 75/75 (stage 24), `run.js ui` 37/37 (tutorial), `run.js node` 38/38 after the last change. Screen tests can fail once by chance when run in parallel (a button "covered by" something, a timeout); `run.js` retries them.

## How it was sent live
From `C:\Users\Fekre\aero-chat` (the folder `tools/sync.js` deploys from): copy the changed game files in from the branch, `node tools/sync.js` (dry run, lists what differs), then with Joey's yes `node tools/sync.js server` (backs up the server data, sends, restarts for a few seconds). Undo: `node tools/sync.js rollback`.
Server data backups made today: `<server>/backups/pre-stage24-2026-12-18-13-36`, `2026-12-18-18-49`, `-19-12`, `-20-13`, `-20-20`.
Old copies of the PC's deploy files: `C:\Users\Fekre\aero-chat-backup-before-stage24-2026-12-18`, `...-before-tutorial-...`, `...-before-petsleep-...`.

## Know before you change anything
- **Tests load the game from `C:/Users/Fekre/aero-chat/...`** (hard-coded `require`), which is the PC's deploy copy, not your branch. On Joey's PC, point them at your worktree before running (`sed -i "s#C:/Users/Fekre/aero-chat/#<worktree>/AeroChat/#g" tests/*.js`) and put the path back before committing (`git checkout -- tests`, then re-apply only your real test edits). Otherwise you test the wrong code and the results look fine.
- **`civ-stage-test` says stage 1 must play exactly like the old rules.** A rule change that applies to every stage breaks it. Put new rules behind `on(24)` (or the stage they belong to), the way stage 24 does, and change page texts in `state` (the `S.BUILD` / `S.CFG` overrides near the end of it), not in the base tables.
- **The server runs on UTC.** Pet night is pinned to Eastern. Other once-a-day rules use `dayKey()` (UTC), so they roll over at 7 PM Eastern. Not changed yet: ask Joey.
- A new tutorial chapter needs a reward in `TUTORIAL` (civ.js) and an entry in `want` in `tests/ui-civtut-test.js`.

## Still open
- Stage 24's notes: the three play-style sims weren't re-run after Titanium in ships and Alien Tech off the Market; is the Null Legion meant to win about 7 in 10 fights against a fleet; Business is the weakest Alien upgrade (+5%).
- Daily limits roll over at 7 PM Eastern (UTC server).
