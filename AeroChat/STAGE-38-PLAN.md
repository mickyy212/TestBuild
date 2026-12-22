# Stage 38: push notifications on the phone app (iPhone first)

**Status: LIVE since 2026-12-22 01:40 UTC** (see LIVE-NOW.md; not yet tried on a real phone). On top of live Stage 37 (449821f, notes 9b0db2d). No game rules change.

## What it does
- A phone with the app turns it on in Preferences > Sounds > Phone notifications (and gets one nudge banner in the Home Screen app).
  It then gets a push for a **TC/group message, an @mention (when not reading that room) and a friend request or acceptance** while it is not showing the chat.
- The push says who and what kind ("Bolt sent you a message"), never the message text. Tapping it opens that chat.
- iPhone: only from the Home Screen app, iOS 16.4+, permission asked from the tap. A Safari tab is told to add it to the Home Screen first. Android Chrome uses the same code.

## How
- `server.js`: web push with no package: our own VAPID key (`<data>/vapid.json`, made on first use), RFC 8291 encryption with node `crypto` (checked against the RFC's example byte for byte), RFC 8292 signature. `pushTo(key, data)` is called from `convPush`, `notifyMentions` and the friend request/accept. Subscriptions live in `acc.push` (max 5, in accounts.json); a 404/410 from the push service removes one.
- Only real push services are accepted as an address (Apple, `fcm.googleapis.com`, Mozilla, Windows), so a member can't make the server call an address of their choice.
- "Not looking": a phone page reports `push/vis` every 30 s while showing and when it is hidden; a connected session that never reports (desktop app, PC browser) counts as looking, so PC users aren't pushed. No connection at all = push.
- `public/push.js` (`window.AeroPush`), `sw.js` (`push`, `notificationclick`), a section in the Sounds tab of Preferences (phone only), banner style in `phone.css`.
- Tests: `push-test` (port 8863, a fake push service that decrypts like a phone and checks the VAPID signature), `ui-phone-test` (the settings section).

## Not done / next
- Not tried on a real iPhone yet: that is the real test (Apple can be stricter than the standard).
- Per-room "notify me", message text on/off, quiet hours: later.
- Failures of a push to Apple/Google are logged in the journal as `push to <host> failed: <status>`: `journalctl -u aerochat | grep push`.
