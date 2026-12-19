# Chat features plan (Discord-style, Aero look unchanged)

Written 2026-12-17 for Joey. Rule for every stage: **no change to the Aero style or design**: new bits reuse the existing
glass panels, buttons, fonts, colours and sounds. One stage at a time; stop for Joey's go between stages.

How each stage ships:
1. Build in the working copy, test with `node tests/run.js <word>` + a new test for each feature, then the full suite.
2. Joey tries it on a test server (port 8804, a copy of live data) before it goes live.
3. Joey says yes -> `node tools/sync.js server` (backs up the server's data, sends the files, restarts the chat for a few seconds).
4. `node tools/sync.js repo` + commit/push the `aerochat` branch. Tick the stage off below.

Most stages change server.js, so going live means that few-second restart (ask Joey first).

---

## Stage 1: Message basics
- **Message IDs** under the hood (old messages get one when loaded), needed by everything below.
- **Reactions**: hover a message -> small emoji button -> pick from the existing emoji picker. Shows as little bubbles with counts; click to add/remove yours. Hover a bubble to see who reacted.
- **Replies**: hover -> Reply. A small quote of the original sits above the new message; click it to jump to the original.
- **Edit / delete your own messages**: hover -> Edit / Delete. Edited messages show "(edited)". Admin can already delete room messages; this lets everyone do it to their own.
- Works in rooms and DMs.

## Stage 2: Mentions and notifications
- **@mentions**: typing `@` opens a small name list; the message is highlighted for that person and plays a ping, even in a muted room.
- `@room` pings everyone in the room (admin and room owner only).
- **Per-room notify setting**: right-click a room -> All messages / Only @mentions / Nothing.
- A "mentions" count on the room in the room list.

## Stage 3: Pins and text extras
- **Pinned messages**: room owner/admin can pin; a pin button by the room topic opens the pin list.
- **Spoilers**: `||hidden||` shows a blurred block until clicked.
- **Code blocks**: `` ```text``` `` keeps spacing in a monospace box (good for ASCII art); `` `inline` `` too.

## Stage 4: Search and link previews
- **Message search**: search a room's or DM's history by word, person or date.
- **Link previews**: pasted links show title + picture; YouTube shows the thumbnail.
  Safety: the server fetches previews, so it only fetches public http(s) pages, never private/internal addresses, with a size and time limit.
- Note: rooms keep the last 150 messages (MAX_HISTORY). Decide here whether to keep more history so search is worth it.

## Stage 5: Polls and group DMs
- **Polls**: `/poll Question | option | option` (2-6 options) with live vote bars; one vote each, can change it.
- **Group DMs**: private chat for 3-10 people from the buddy list; add/leave; same features as DMs.

## Stage 6: Voice rooms and screen sharing
- **Voice rooms**: rooms marked as voice; click to join and talk, see who is in and who is speaking. Builds on the existing 1-to-1 calls (peer to peer, fine for small groups; for more than ~6 people a relay would be needed).
- **Screen sharing** in calls and voice rooms.
- Needs a TURN relay for friends behind strict networks: can run on the same server.

## Stage 7: Roles
- **Mod role**: Joey (admin) can make someone a Mod: coloured name, can delete messages, kick from rooms, pin.
- Roles shown on profiles / Get Info.
- Admin stays only Auroa.

---

## RESUME HERE (updated 2026-12-17 ~17:20 ET)
- **ALL 7 STAGES LIVE** (Stages 6-7 pushed ~16:01, 36/36 tests). Live + repo in sync; aerochat branch pushed (4d5263e).
- After that, also LIVE: delete your own messages with one click (hover 🗑) or right-click > Delete message, no confirm, in rooms,
  DMs and IM windows; gone for everyone. IMs now get ids (server `im`), new `imdel` api + 'imdel' event (receiver drops only
  lines from that sender; queued offline IMs removed too). Tested in ui-msg-test.
- Joey SKIPPED the TURN relay: don't offer it again unless he reports voice failing on strict networks.
- New installer (screen share in the app): desktop\dist\AeroChat-Setup.exe, copy at Downloads\AeroChat-Setup-for-Gabe.exe.
- Nothing pending. Next: whatever Joey asks.

## Stage 6-7 notes
- Stage 6: voice in every room (🎧 titlebar button `#voiceBtn`, room list 🎧N, Discord-style: you stay in voice while browsing
  other rooms). Server `voice` api (join/leave/state/sig), events `voice` + `vsig`, `s.voice`, VOICE_CAP 8, 15 s grace on a
  dropped connection, `hello` has `ice` + `voice`. Page code in voice.js (`vr`, mesh: the newcomer offers to everyone).
  Screen share: every link gets a video slot at the start, so sharing = `replaceTrack` (no renegotiation); calls use the
  'screen' call step, voice rooms the `state` step. Desktop app: own picker (preload `screenSources`/`pickScreen`,
  main.js setDisplayMediaRequestHandler) -> **needs the new installer**; old installs get "Update the AeroChat app".
- TURN relay: server.js gives coturn logins when env AEROCHAT_TURN_SECRET + AEROCHAT_TURN_HOST are set (systemd drop-in
  /etc/systemd/system/aerochat.service.d/turn.conf). coturn install on the droplet is waiting for Joey's OK.
- Stage 7: `acc.role = 'mod'` (admin: right-click person › Make/Remove Mod, or Admin window Mod/Unmod). Mods: pin, delete room
  messages, `roomkick` (right-click › Remove from <room>, kept out 60 s, `r.kicked`). Roles in `hello.roles` + `roles` event;
  MOD/ADMIN tag + colour on names, Role in Get Info.
- Tests: ui-voiceroom-test (8813, also checks role tags), roles-test (8814).

## Before (Stages 1-5)
- **Stages 1-5 are LIVE** (shipped 2026-12-17 ~15:37 ET after 34/34 tests; server data backup /opt/aerochat/backups/2026-12-17-20-36; Joey skipped the 8804 try-out). Next: Stage 6 (voice rooms, screen share). The notes below are history.
- **Stages 1-5 are all BUILT in the working copy, none live yet.** Joey asked for 3-5 in one go. Ship 1-5 together after Joey
  tries them on the test server (`node tools/testserver.js`, port 8804; restart it first so it runs the new server.js), then with
  Joey's OK `node tools/sync.js server` (server.js changed: restart). Untouched copies from before 3-5: `..\aero-chat-pre345\`.
- Stage 3: pins (`pin` api, r.pins copies, 'pins' event, room event has pins + canPin; edit/delete/admin delmsg/clearroom keep pins
  right), 📌 titlebar button + list (#pinBtn, showPins), 📌 in hover tools for owner/admin. Room text is now multi-line
  (cleanML, 2000 chars, 40 lines; Shift+Enter). richText -> spoilText -> codeText -> linkText: ```blocks```, `inline`, ||spoilers||.
- Stage 4: rooms keep ROOM_KEEP=1000 messages (only the newest 150 are sent on entering). `search` api (words/from/after/before,
  newest 50) for the room or a DM/group; 🔍 room titlebar + DM heads, openSearch window, showFound loads older DMs to jump.
  Link previews: `preview` api + GET /preview-img proxy (session needed). safeGet checks every address (literal + DNS lookup +
  redirects) against private ranges incl. Tailscale 100.64/10; 512 KB pages, 4 MB pictures, 6 s. YouTube: thumbnail + oEmbed title.
  AEROCHAT_TEST_PREVIEW_LOCAL=1 lets tests use 127.0.0.1.
- Stage 5: polls (`poll` api, msgact act 'vote', /poll Q | a | b in rooms, DMs and groups). Group DMs: groups.json, ids 'g:<12 hex>',
  messages in dms under the group id; convOf/convPush/convTell replace the old 1-to-1 code (dm, dmhist, msgact, dmread, uploads,
  downloads all take a group id as the name). `group` api: create/add/leave/rename. Page: 👥 New group (buddy list titlebar,
  Friends right-click, person menu), group rows under Friends, group DM windows (Search/Add/Rename/Leave).
- Tests: chat345-test (8811, page server 8819) + ui-chat345-test (8812, page 8818, shots c345-*.png), both in run.js.
- handmade.js: `short()` now prefers `data-hm-word` (pin button sets "Pins (N)").

## Before (Stage 2 notes)
- Stage 2 is BUILT in the working copy too (not live). Joey said "move to stage 2" without a separate Stage 1 OK: ship 1+2 together
  after Joey tries them on 8804 (`node tools/testserver.js` = port 8804 with a fresh copy of AeroChat-Backups\latest).
- Stage 2 server: findMentions (longest names first, not emails), msg.mentions / msg.atRoom (@room|@everyone|@here, admin or room
  owner only; rooms made by a member get owner = their key), notifyMentions -> 'mention' event + acc.mentions[room] count (shown as
  rooms list `mentions`, cleared on entering the room, dropped when a room is deleted/vanishes), edit recomputes mentions.
- Stage 2 page: gold highlight .mention-me + .at-name chips, SFX.mention (Sounds prefs: "Someone @mentions me"), mention toast,
  @ name list (atPop: Up/Down/Enter/Tab/Esc), right-click any room = Notify All / Only @mentions / Nothing
  (S.settings.roomNotify, per room, saved with settings) + admin items, gold @N badge in the room list.
- Tests: mention-test (8809), ui-mention-test (8810, shots mention-*.png), both in run.js.
- Stage 1 is BUILT in the working copy (not live yet). Server: `msgact` case (react/edit/del, rooms + DMs), `reply` on say/dm,
  ids given to old messages on load, deleting a DM file message deletes the file. Page: one shared hover toolbar (`showTools`),
  `msgDecor` adds quote/(edited)/reaction bubbles, `roomLine` split out of `addLine`, reply bar (#replyBar, DM `replyBar`),
  inline edit (Enter saves, Esc cancels), Delete asks "Delete?" on first click (Shift-click skips). Pixel tweaks at end of pixel.css.
- Tests: tests/msg-test.js (port 8807) + tests/ui-msg-test.js (port 8808, shots msg-*.png), both in run.js.
- Next: Joey tries it on the test server (port 8804, copy of live data), then with Joey's OK `node tools/sync.js server`.
- civ.js vs live (checked 2026-12-17): 3 small contract-list cleanups (cancelled contracts vanish at once; an ended contract
  shows once to each side, then is dropped). Harmless, covered by civ-contract-test. Plan: ship them with Stage 1.
- Full suite `node tests/run.js all` was started 2026-12-17 ~13:50; if its result is unknown, run it again before shipping.
- IM windows (the non-saved 1-to-1 IMs) have no ids, so no reactions there; rooms + DMs only, as planned.

## Progress
- [x] Stage 1: Message basics (LIVE 2026-12-17)
- [x] Stage 2: Mentions and notifications (LIVE 2026-12-17)
- [x] Stage 3: Pins and text extras (LIVE 2026-12-17)
- [x] Stage 4: Search and link previews (LIVE 2026-12-17)
- [x] Stage 5: Polls and group DMs (LIVE 2026-12-17)
- [x] Stage 6: Voice rooms and screen sharing (TURN relay pending Joey's OK)
- [x] Stage 7: Roles
