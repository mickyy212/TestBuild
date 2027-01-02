# What the live server runs (read this first)

## Live now: stage 46, the simple phone layout (2027-01-01, 23:39 ET)

- **Live** = 7b43d0a, branch `claude/stage-46-simple-phone`. Start new work from it. Sent with `server`, 11 files. What is in it: `STAGE-46-SIMPLE-PHONE.md`.
- Data copy from just before: `backups/updates/2027-01-02-04-39-29.tgz`. Undo: `node AeroChat/tools/sync.js rollback`.
- **Tests, all on GitHub.** Full run 53248047012 on 93f9615: everything passed. After it: dark colours of the recording bar and profile titles, one more hidden hint, and at most two notes at once on a phone. Run 53248981190 on 61a6d2d ran the six phone-related files: all passed. 7b43d0a changes only the What's new date. So no full run on the live commit itself.
- **Not tried:** a real iPhone or Android phone (keyboard, holding the microphone, calls, notifications).
- Joey's yes of 2027-01-01 ("Ok build it and send it live") was for this layout, and is used. Pushing this branch is approved; ask before any other push.
- Offered, not decided: the Star Colonies menus in the same dark look, pictures first.

## Before that: stage 45, daily chat (2027-01-01, 22:38 ET)

- Was live: d9eed4e, branch `claude/stage-45-daily-chat`. Sent with `server`, 10 files. What is in it: `STAGE-45-DAILY-CHAT.md`.
- Checked right after: service running, page opens, no errors in the log, `sync.js` says in sync, 5.1 GB free.
- Data copy from just before: `backups/updates/2027-01-02-03-38-18.tgz`. Undo: `node AeroChat/tools/sync.js rollback` (read the note on rolling back below first).
- **Tests, all on GitHub.** Full run 53241703334 on 7d424d9: everything passed but `ui-daily-test` and `ui-pet-together-test`. Fixed in d9eed4e; run 53242880764 ran only those two and both passed (Joey asked for just the failed ones). So no full run on d9eed4e itself. What changed between: three spacing rules in daily.css (phone, group chat header), one line in app.js (`roomPetDo`), that test's waiting, and the workflow.
- `ui-daily-test` needed its 2nd try there: "and plays" (a video or voice message) failed the first time. Look into it if it keeps happening.
- New: a line "Only tests: name name" in the newest commit's message of a push makes GitHub run only those test files.
- Another Claude session, "GitHub repo sync and local-only projects", asked to be told the final commit and test result. Not done.

**Not tested or not sure.** Real phones (notifications, calls), ten real people in one call, sound from a shared screen, GIF search. Rolling back later: the older code deletes files and pictures after 24 hours, so what was sent meanwhile would go.

**Waiting on Joey.** A free Giphy key if GIFs are wanted (`AEROCHAT_GIPHY_KEY` on the server). Whether to build a new desktop installer: screen sound in the desktop app needs one; not approved yet.

**Joey's rules and decisions.**
- Run ALL tests on GitHub, never on Joey's PC. Pushing this branch for that is approved; ask before any other push.
- No real Android or iPhone app now. The chat is meant for about 10 people.
- Nothing goes live without Joey's yes. The yes of 2027-01-01 was for stage 45 on the server only, and is used.
- Storage: 3 GB for everything people send, 1 GB of disk always free, oldest out first. Explained to Joey on 2027-01-01, no objection. The server had 5.1 GB free that day.

## Before that: Bubble Pocket stands in for My Pet (2026-12-29, 00:53 ET)

- Was live as ae2c8c1, branch `claude/bubble-pocket-replaces-my-pet`, on top of stage 44. First sent as 6b2cdab with `server`; the readable text (ae2c8c1) followed with `hot`, no restart. Every test passed on GitHub on ae2c8c1. Undo: `node tools/sync.js rollback`.
- My Pet buttons lead to Bubble Pocket, on phones and tablets too; its More button opens the old window. How it works: `DEVELOPING.md`, "PC extras".
- Every test passed on GitHub on 866424c (the same code but for the What's new date). Not tried on a real phone.

## Before that: stage 44, foundations (2026-12-27, 23:49 ET)

- Was live: 7b83be5, branch `claude/stage-44-foundations`. What is in it: `STAGE-44-PLAN.md`. Sent with `server`; `CFG.lightStage` 38.
- Every test passed on GitHub on 7dbfe96 (the same code but for the What's new date), seven screen tests on their second try. GitHub runs them all on each push that touches AeroChat.
- Desktop app 1.3.0 is up for download since 2026-12-28 (`/app/latest.json`). A real update from one version to the next is not tried yet; 1.0.0 must be replaced by hand.
- The call relay is on since 2026-12-28 (coturn on the chat's server; undo: `node tools/turn-setup.js off`, restarts the chat). Tested from the PC with relay-only calls: voice and video over UDP and TCP, a wrong login refused. Not tried on a phone on mobile data.

## Before that: pixel art stage 6 (2026-12-23, late evening ET)

- Was live: bf1bef6 (the art itself: 6217970), branch `claude/pixel-drafts`, on top of `claude/web-extras` (517c555). Start new work from it. Sent with `server` (a restart each). Not on GitHub.
- Pictures: `tools/pixel-more.js` (px-more.png and small ones) and `tools/pixel-emoji.js` (px-emoji.png, the rest of the emoji picker). When a sheet changes, give it a new file name: browsers keep pictures for a day.
- The emoji picker's tabs and buttons used to be blank (`handmade.js` hid emoji in all buttons); fixed.
- Also live: `server.js` no longer leaves a false "missed call" in the DM when two friends call each other at once on a slow connection (tested in ui-dmcall).

## Live now, and connection speed (2026-12-22, 23:00 ET)

- Was live: 517c555, branch `claude/web-extras`, on top of `claude/chrischat-picks`. Start new work from it. Before that, 3190fbb, two commits on top of Block 3 (af30a30): checked by comparing 10 main files on the server with the branch; the service last restarted 22:17 ET and the page loads.
- **Joey's PC got AeroChat at about 1.5 Mbps; now about 21.** Setting changed on that PC only: `tailscale set --accept-dns=false`. No code or server change. An AeroChat window that was already open keeps the slow route until it is quit from the tray and opened again.
- Cause, numbers, undo and the next step for more speed: `DEVELOPING.md`, "Connection speed".

## Live since 2026-12-23: Bubble Pocket and the media player on the page

- Commit 517c555, branch `claude/web-extras`, on top of `claude/chrischat-picks`. Sent with `hot` (no restart), so there is no What's New notice. How it works: `DEVELOPING.md`, "PC extras".
- They no longer need the desktop app. Still only in the unreleased desktop app 1.2.0: movable windows.
- Not taken over from ChrisChat (`chrischat/stage-36-requests` in cldmaude-design/OwnVersion): room backgrounds, text size and window scaling, current buddy icons on old messages, quit-or-tray choice, "Create" button, Linux .deb and AppImage builds.

## Block 3 (2026-12-22, evening; older note)

- Branch `claude/block3-100-shares`. What is in it: `BLOCK-3.md`. `CFG.lightStage` 37.
- It is sent with `Send It Live.bat`, which holds the exact commit to send. Joey runs it on the PC, so check the server before saying which commit is live (`node tools/sync.js` lists what differs).
- Tests on it: `run.js node` 63/63; phone checks ui-mini, ui-shares, ui-phone pass.
- `main` is the Shared Wrecks mod. AeroChat is not in it and lives only on `claude/...` branches.
- Open then: calls on mobile data (relay on since 2026-12-28); video on the PC app needs a new installer; raid push not tried on a real phone yet.

## Earlier on 2026-12-22 (older note)
- Was live: branch `claude/block2-logistics`, everything up to Stage 43, plus Block 2 (`BLOCK-2.md`).
- Send with `node tools/sync.js` (dry run), then `node tools/sync.js server` after Joey's yes. The old send files don't know `store.js`.
- Not confirmed: the Stage 39 follow-ups (the new backup script on the PC, desktop app 1.1.0). See `STAGE-39-PLAN.md`, "Going live".

## 2026-12-22T06:17:28.740Z: phone Logistics menu sent live
Sent from claude/block2-logistics with Send Logistics Live.bat. Undo: node tools/sync.js rollback.

## 2026-12-22T05:15:35.399Z: Block 2 (stages 1 and 2) sent live
Sent from claude/block2-stage1-max-buttons with Send Block 2 Live.bat. Undo: node tools/sync.js rollback.

## 2026-12-22 01:40 UTC: Stage 38 "Phone notifications" is live (older note)
- **Live** = branch `claude/stage-38-push` (worktree `C:\Users\Fekre\ClaudeFiles\aero-stage38`), code 1e68d5d, on top of Stage 37 (9b0db2d). `CFG.lightStage` still 36. Sent with the send file (dry run, stopped at YES) then `node tools/sync.js server`; Joey said yes. 6 files: server.js, whatsnew.js, public/index.html, phone.css, push.js, sw.js.
- **In it:** web push (own VAPID key, RFC 8291/8292 in `server.js`, no packages) for TCs/groups, @mentions and friend requests/accepts while a phone isn't showing the chat. Body says who and what kind, never the text. Switch: Preferences > Sounds > Phone notifications (phone only) plus a one-time banner in the Home Screen app. iPhone: Home Screen app only, iOS 16.4+. Subscriptions in `acc.push` (accounts.json); key in `<data>/vapid.json` (made on first "Turn on"). What's new `push38-1`. Details: `STAGE-38-PLAN.md`.
- Backups: server data `<server>/backups/2026-12-22-01-40`; PC deploy files `C:\Users\Fekre\aero-chat-backup-before-stage38-2026-12-22-01-39`.
- **Undo:** `node tools/sync.js rollback` (back to Stage 37; subscriptions stay saved and work again when re-sent).
- Tests: `run.js node` 58/58 (worktree, and by the send file in the deploy folder); push-test (RFC 8291 example byte for byte, decrypts like a phone, VAPID signature, SSRF address check, 410 clean-up), ui-phone, ui-pic (2nd try, parallel flakiness), ui-chat, ui-dm, ui-layout, ui-msg pass.
- Checked after: service active, page 200, push.js/sw.js/phone.css 200, sw.js has notificationclick, index loads push.js, whatsnew has push38-1, server.js has pushTo, "in sync", clean log. NOT checked: a real iPhone or Android (the real test), `vapid.json` not made yet.
- **To do (Joey):** on the iPhone, open the Home Screen app, Preferences > Sounds > Turn on notifications, close the app, have someone send a TC. If nothing arrives: `<service log> | grep push` shows `push to <host> failed: <status>`.
- Still open from Stage 37: backups and `pics/` (`sync.js server` should hard-link pics instead of copying 20 times; `backup-from-server.ps1` add `--exclude=./pics`). Droplet 5.1 GB free.

## 2026-12-22 01:11 UTC: Stage 37 "Pictures and the phone app" is live
- **Live** = branch `claude/stage-37-pictures-phone` (worktree `C:\Users\Fekre\ClaudeFiles\aero-stage37`), code 449821f, on top of Stage 36 (a1324da). `CFG.lightStage` stays 36 (no game rules changed). Sent with the send file (deploy folder 57/57, dry run, stopped at YES) then `node tools/sync.js server` from `C:\Users\Fekre\aero-chat`; Joey said "Go live". Sent 10 files: server.js, whatsnew.js, public/index.html, phone.css, phone.js, sw.js, 4 app icons in public/art.
- **In it:** pictures in rooms, DMs and groups (`POST /pic`, `GET /pic/<id>`, files in `<data>/pics`, index `pics.json`, 10 MB each, 300 MB per person, deleted with their message/room/group); phone app (manifest, service worker, tab bar) for phones and tablets only: `phone.js` needs a touch or mobile device and not Electron, so PC windows, even narrow, keep the desktop layout. What's new `picphone-1` (at 2026-12-22T01:13:58Z).
- Backups: server data `<server>/backups/2026-12-22-01-11`; PC deploy files `C:\Users\Fekre\aero-chat-backup-before-stage37-2026-12-22-01-10`.
- **Undo:** `node tools/sync.js rollback`. Pictures already sent then show as blank messages until Stage 37 is sent again.
- Checked after: service active, page 200, manifest `"name":"AeroChat"`, `/sw.js` 200 javascript, phone.js/css and icons 200, index links the manifest, whatsnew has picphone-1, server "in sync", clean log. NOT checked live: a picture in a room and a DM (needs a sign-in; covered by pic-test and ui-pic-test), and real phones.
- **To do (Joey):** try it on an Android phone (Chrome, Install) and an iPhone (Safari, Share, Add to Home Screen).
- **Open, decide before pictures pile up:** (1) `sync.js server` backs up with `cp -a data`, 20 kept, so pictures would be copied 20 times: hard-link `pics/` instead (`cp -al`). (2) `tools/backup-from-server.ps1` tars all of data every run: add `--exclude=./pics`. Droplet has 5.1 GB free of 8.7 GB. Neither is changed yet.
- Tests: `run.js node` 57/57 (worktree and deploy folder); ui-pic, ui-phone (now also checks PC windows stay desktop), ui-chat, ui-dm, ui-layout pass. Not covered by tests: a touch tablet 760 to 1100 px wide.
- `pet-together-test` "only grown-ups" was a date bug in the test (`canEgg` used the real clock): fixed.

## 2026-12-21 04:02 UTC: Stage 36 "Your shareholders" is live
- **Live** = branch `claude/stage-36-shareholders` (worktree `C:\Users\Fekre\ClaudeFiles\aero-stage34-live`), commit c83f52b (code 52831a2), on top of Stage 35 (5185697). `CFG.lightStage` 36. Sent with the send file (dry run, stopped at YES) then `node tools/sync.js server` from `C:\Users\Fekre\aero-chat`; Joey said yes in his prompt. Sent 4 files: civ.js, public/civ-ui.js, public/index.html, whatsnew.js (that also carried Stage 35's waiting What's new text fix).
- **In it:** on the Exchange, a business you own shows "👥 Your shareholders": one row per other player with shares (name, shares, worth at today's price, tier or "Under Backer", part of the perk), biggest stake first, a total line; empty text when nobody holds any. Server: `holdersOf(b)` in civ.js, added to the owner's own `exchView` biz entries only (`on(36) && b.owner === key`). Page: `holdersBox` in civ-ui.js. Display only, no economy change.
- **Also (Joey, same send):** game sounds stay quiet while the window is minimized or hidden (`document.hidden`): Star Colonies `ding`, pet game, Bubble catch and pattern game tones. Chat sounds (TC, mentions, joins) still play so new messages are heard. Page only, no installer.
- What's new `holders36-1` (dated 2026-12-21T03:59Z) covers both.
- Backups: server data `<server>/backups/2026-12-21-04-02`; PC deploy files `C:\Users\Fekre\aero-chat-backup-before-stage36-2026-12-21-04-00` (its `tests-old` holds the deploy folder's old tests).
- **Undo:** `node tools/sync.js rollback` (back to Stage 35 as it was live), or `CFG.lightStage` 35 to hide the list (needs a server send + restart; the mute stays).
- Tests: `run.js node` 56/56 in the worktree and in the deploy folder; screen tests ui-holders (new, port 8851), ui-exchange, ui-live, ui-choices 4/4. Stage 35 sim hash identical before/after (6 galaxies x 14 days, b71640cc...).
- Checked after: service active, page 200, live civ.js `|| 36` with no env override, whatsnew has holders36-1, "in sync", no errors in the log. Not checked in a browser (needs a live sign-in).
- Still open from Stage 35: Joey approves Edible's 4 requests; desktop notification still says "IM from" (installer); PC backup task failing since 2026-12-20 04:00.

## HANDOFF 2026-12-20 ~20:00 UTC: Stage 35 is live (read this first)
- **Live** = branch `claude/stage-35-edible-requests` (worktree `C:\Users\Fekre\ClaudeFiles\aero-stage34-live`), sent 19:44 UTC with `node tools/sync.js server` from `C:\Users\Fekre\aero-chat`. Backup `<server>/backups/2026-12-20-19-44`; PC copies of the old files in `C:\Users\Fekre\aero-chat-backup-before-stage35-2026-12-20`. Undo: `node tools/sync.js rollback`.
- In it: IM renamed **TC** (DM unchanged, `/tc` + `/im`), pet Look card + clickable pet note, **Requests opens as its own window** (`reqlist` API, `say` with `room: Requests`), **20** open requests per person (`REQ_MAX`), **My Galaxy shelved** (`admin.json` `shelf.galaxy`, Admin > "Bring back My Galaxy"; galaxies kept), more reaction emoji + who-reacted list, Edible's one-time Galaxy Bubbles refund, What's new `chat35-1`, `galaxy-shelf-1`, `gxrefund35-1`.
- 19:57 UTC: **quick reacts removed** (hot page sync). The matching What's new text fix in `whatsnew.js` is in `aero-chat` but NOT on the server: it goes with the next `sync.js server` restart (don't restart just for it).
- **To do (Joey):** approve Edible's 4 requests in the Requests window (TC rename, pet show, Requests window, who reacted). Needs Joey's admin login.
- Open: desktop app notification still says "IM from" (`desktop/main.js`, needs installer rebuild); PC backup task "AeroChat Backup" failing since 2026-12-20 04:00 (`wrecks.json` locked in `AeroChat-Backups\.incoming`); Edible's other open request "make my pet more like tamagotchis" not planned.
- Linux app: `aero-chat\desktop\electron-builder-linux.json` -> `dist-linux`, repack with tar for exec bits, release v1.0.0 of private repo mickyy212/AerochatInstallerLinux. Closing quits on Linux only (main.js, 2026-12-20). The Windows installer was not rebuilt.
- Tests point at `C:/Users/Fekre/aero-chat/`: sed them to the worktree before running, back after. Last run: run.js node 55/55 + affected screen tests pass.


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
