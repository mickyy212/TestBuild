# Stage 44: foundations (server live since 2026-12-27, desktop app 1.3.0 up since 2026-12-28; relay not)

Branch `claude/stage-44-foundations`, on top of live bf1bef6 / 600335b. `CFG.lightStage` 38.

## What is in it
- **Star Colonies in files.** `civ.js` only loads `civ/*.js`; the list at its top says what is where. The move was made by a syntax-tree rewrite, so no rule changed. Shared names are on `civ` (`civ/shared.js`). `tools/sync.js` sends the folder and restarts for it; the installer packs it.
- **The stage switches stay.** About 30 tests each run at their own old stage and are what guards the economy. Taking a switch out means rewriting its test first.
- **GitHub tests.** `.github/workflows/aerochat-tests.yml` runs every test on every push that touches AeroChat: the server tests on one machine, the screen tests on six.
- **Desktop app 1.3.0.** One click fetches the update, checks size and SHA-256 (`desktop/update.js`), asks, installs, reopens. People on 1.0.0 must install this one by hand: that version never looks for updates.
- **Calls come back.** A lost connection is retried for 30 seconds (ICE restart; only the caller makes offers, the other side asks with step `restart`). Voice rooms reconnect by themselves too. Relay logins are fetched fresh for each call.
- **Relay.** `node tools/turn-setup.js` (dry run), `go`, `off`. Restarts the chat. People on a call then learn the server's own address.
- **Stage 38** (`civ/together.js`): the crew goal (48 hours, sized for the players who are around, at least two), the first-day path (players younger than 7 days), one evening line in the Lobby (23:00 UTC, only when somebody played). Lowering `lightStage` to 37 switches all three off.

- **Old messages are kept** (`archive.js`). Memory holds the newest 1,000 a room and 2,000 a DM, as before. Older ones go, 100 at a time, to compressed monthly files in `<data>/archive`; Search reads them too. 200 MB for all of it, then the oldest months go. About 100 bytes a message before compression. Clearing or deleting a room or group clears its archive. Uploads still go after 24 hours.
- **A data copy before each update.** `tools/sync.js server` saves the data (no uploads, no archive) in `backups/updates` first, newest 10 kept, and stops if that fails.

## Going live (each step needs Joey's yes)
1. Set `at` of `crew44-1` in `whatsnew.js` to the send time, commit.
2. `node tools/sync.js`, then `node tools/sync.js server`.
3. `node tools/turn-setup.js go`.
4. `node tools/sync.js app` puts the installer up.

## Not tried
The relay on the real server, a real update from one version to the next, a call on real mobile data.
