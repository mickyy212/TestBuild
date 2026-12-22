# Stage 39: solid ground (safe data, accounts, reasons to come back, easier to change)

**Status: built on `claude/stage-39-solid`, NOT live.** Needs Joey's YES. On top of live Stage 38. No game rules change.

## What it does
- **Data** (`store.js`): a damaged data file is replaced by its last good copy (`.bak`, at most 10 minutes older than the last save); without one the server refuses to start. The damaged file is kept as `.damaged-<time>`. Failed saves are logged, retried, and the admin gets a notice in the chat.
- **Accounts**: Preferences > Account (change password, sign out everywhere else). Admin > Members > Reset code (one use, 24 hours). Saved sign-ons end after 90 days without use.
- **Chat**: unread counts, "What you missed" (away 30 minutes or more), room menu > "also on my phone" (one push in 5 minutes at most), event nights (Admin > Event nights).
- **Phone**: voice is a panel above the tabs, Star Colonies opens a check-in screen, holding a room or person opens its menu on iPhone.
- **Desktop app 1.1.0**: only the exact chat address stays in the window; tells people about a new version (they download and run it: the installer isn't signed).
- **Code**: `index.html` is markup only (`base.css`, `app.js`, `extras.js`, `checkin.js`); inline scripts are forbidden by the page's rules; `civ-ui.js` loads on demand; tests load their own folder's code.

## Going live
1. Commit everything; `node tests/run.js node` and `node tests/run.js ui`.
2. In `whatsnew.js` set `at` of `solid39-1` to the send time, commit.
3. `node tools/sync.js` (shows the difference), then with Joey's yes `node tools/sync.js server`. It sends the commit, not loose files, and records it in `COMMIT` in the server's app folder. The old send files (.bat, send-live.ps1) don't know `store.js`: don't use them for this stage.
4. Copy `tools/backup-from-server.ps1` to `C:\Users\Fekre\aero-chat\tools` (the scheduled task runs that copy) and run it once.
5. Desktop app: build it, then `node tools/sync.js app`. People on 1.0.0 need this one by hand.

Undo: `node tools/sync.js rollback`. The data stays readable for Stage 38; planned events are lost.

## Not tried on real devices
iPhone long-press menu, keeping the screen on during voice, voice on a real phone, the new backup script against the real server.
