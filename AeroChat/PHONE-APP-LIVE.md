# Pictures and the phone app: how to put them on the live server

For Joey. Built and tested in ChrisChat (Chris's fork, `cldmaude-design/OwnVersion`) on a local throwaway server only.
**Nothing was sent to the live server.** Player-facing notes: `PATCH-NOTES-PICTURES-PHONE.md`.

Branch **`parity/pictures-phone`** in `cldmaude-design/OwnVersion` = your live branch `claude/stage-36-shareholders`
(at `a1324da`, live code `c83f52b`) plus only this work. It fast-forwards your live branch: no ChrisChat-only files
(its CLAUDE.md, UI mods, its own stage 36) are in it.

## What it adds
- **Pictures in chat**: rooms, DMs and groups, shown in the chat (click for full size). Room: 🖼 button, Ctrl+V or drop.
  DMs: a PNG, JPEG, GIF or WebP up to 10 MB sent with 📎, drop or Ctrl+V goes as a picture; other files stay files.
- **Phone app**: Android and iPhone install the chat from the browser (no app store). On phones the classic layout shows
  one panel at a time (Rooms & Pet, Chat, Friends) with a tab bar; windows open full screen; the layout is sized to the
  visible screen (Android's full-screen apps count the system bars in 100%). The admin's new layout (Stage 33) stays off
  on phones only. Desktop and the desktop app are unchanged: phone.js does nothing in Electron and registers no service worker there.
- What's new `picphone-1` at the top of `whatsnew.js`, and the "Desktop only" line in `DEVELOPING.md` updated.

## Files
| File | What |
|---|---|
| `server.js` | `POST /pic`, `GET /pic/<id>`, picture clean-up; `GET /manifest.webmanifest`, `GET /sw.js`; serves `phone.css`, `phone.js` |
| `public/index.html` | picture sending and showing; app tags in `<head>`; CSP `worker-src 'self' blob:` (was `blob:`); loads phone.css/js |
| `public/phone.css`, `public/phone.js` | the phone layout, tab bar, install hint (every rule starts with `html.phone`) |
| `public/sw.js` | service worker, needed to install; keeps nothing offline, only shows "Can't reach the chat" when offline |
| `public/art/app-180.png`, `app-192.png`, `app-512.png`, `app-mask-512.png` | home-screen icons (the desktop app's orb on sky blue) |
| `whatsnew.js`, `DEVELOPING.md` | the `picphone-1` note; the desktop/phones line |
| `tests/pic-test.js` (port 8860), `tests/ui-pic-test.js` (8861), `tests/ui-phone-test.js` (8862), `tests/run.js` | tests (in NODE, UI_OTHER and ANY_STAGE) |

## Tailscale: nothing to change on your side
ChrisChat runs on Chris's PC and is shared only inside his own tailnet with `tailscale serve`; none of that is in the code
(no ChrisChat address, no Tailscale command). Your server already has what a phone app needs: **HTTPS on a public
address**, from Funnel on the droplet (`tailscale funnel --bg 8790`, name `laptop-4cpp5lrv`).
- Don't switch to `tailscale serve`: that would make the chat private to your tailnet and lock players out.
- No new settings: the server finds its Funnel name itself (`tailscale status`), so `AEROCHAT_PUBLIC_HOST` stays unset,
  and the app's name `AEROCHAT_APP_NAME` defaults to `AeroChat`.
- Players need no Tailscale: they open your usual link on their phone.

## Steps
1. **Get it.** `git fetch https://github.com/cldmaude-design/OwnVersion.git parity/pictures-phone` and fast-forward
   `claude/stage-36-shareholders` to it (or merge it). If your live branch moved on since `a1324da`, merge instead:
   the only likely conflicts are the lists in `tests/run.js` (keep yours, add the three tests) and the top of
   `whatsnew.js` (keep both entries, newest on top).
2. **Set the note's time.** `whatsnew.js`, `picphone-1`: set `at` to the send time. You can add your chat link to its
   second point, so phone users know what to open.
3. **Test on your PC** (Chris's PC is Linux, so it couldn't run your tests that load `C:/Users/Fekre/...`):
   `node tests/run.js node` (57 files with `pic-test`), then screen tests `ui-pic-test`, `ui-phone-test`, `ui-chat-test`,
   `ui-dm-test`, `ui-layout-test`. On Linux, your branch's node suite failed the same 47 files with and without this
   work (only the Windows paths), and `pic-test`, `ui-pic-test`, `ui-phone-test` passed.
4. **Send**, your usual way: the send file (dry run, YES), which runs `node tools/sync.js server`. server.js changed,
   so it backs up the data and restarts for a few seconds. sync.js already picks up the new page files and the PNGs in `public/art`.
5. **Check after.**
   - `https://<live link>/manifest.webmanifest` shows `"name":"AeroChat"`, and `/sw.js` loads.
   - From the desktop app: send a picture in a room and in a DM; it shows in the chat; click opens it full size.
   - On a phone (Chrome on Android, Safari on iPhone): open the live link, sign in, install it
     (Android: Install; iPhone: Share, then Add to Home Screen). It opens full screen with the tab bar at the bottom.
   - Update `LIVE-NOW.md` as usual.

## Good to know
- **Disk**: pictures go in `<data>/pics/` (one file each), index `<data>/pics.json`, both made on first use. Up to 10 MB
  a picture, 10 a minute, 300 MB per person (their oldest go first). A picture is deleted with its message, when its room
  is cleared or closed, or when its group is deleted. Check the droplet's free space, and whether `backup-from-server.ps1`
  should copy `pics/` too.
- **Who can see a picture**: only people who can read that room or chat (a private room: only people in it; DMs and
  groups: members), the sender and the admin. The server checks the file's first bytes, so only real pictures get
  through, and serves them with `nosniff` and a sandbox CSP.
- **Undo**: `node tools/sync.js rollback`. The old code shows pictures already sent as blank messages; they show again
  once this is sent again.
- **Pages opened before the update** have no picture buttons (a picture dropped in a DM goes as a normal file) and show
  other people's pictures as blank lines until reloaded.
- **Not on phones yet**: Star Colonies, the galaxy and voice aren't laid out for phones. A DM that arrives on a phone opens
  over the screen (✕ goes back). Push notifications: see `STAGE-38-PLAN.md` (Stage 38).
