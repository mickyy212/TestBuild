# AeroChat security notes

These notes come from a review of the code on 2026-12-11. AeroChat is meant for **a small group of friends who trust each other**, reached over Tailscale. It is not hardened for public exposure. Fixes are listed below and haven't been made yet.

## Update 2026-12-15: public address through Tailscale Funnel

Friends now reach the chat at `https://laptop-4cpp5lrv.tail93f07d.ts.net` (Tailscale Funnel), so they don't need Tailscale. Funnel forwards to `127.0.0.1:8790` on the host. Before turning it on, these were fixed:

- **#2 fixed:** the server answers only when `Host` is `127.0.0.1:8790`, `localhost:8790`, the host's Tailscale address or the Funnel name (421 otherwise). POST requests with an `Origin` from anywhere else are refused (403). JSON replies send `nosniff`.
- **#4 fixed:** new screen names need a one-use invite code from a member (🎟 in the Buddy List; 7 days; at most 5 unused per member; `invites.json`). Only the very first account on an empty server needs none. New passwords need 8–64 characters. Existing accounts are unaffected.
- **#1 mostly moot:** friends no longer need a Tailscale share. Remove old shares in the admin console if nobody uses them.
- Still open: #3 (host can read data), tokens that never expire, look-alike names, unsigned installer. With Funnel the sign-on page is public, so rate limits are per name, not per person (Funnel traffic all arrives from 127.0.0.1).
- Turn the public address off with `tailscale funnel --https=443 off`.
- Tests only: `AEROCHAT_TEST_SIGNUP=1` turns invite codes off and allows 4-character passwords, so the older test scripts can make accounts. Never set it on the real server.

## What protects it now

- **Network:** the server listens only on `127.0.0.1` and the host's Tailscale address, not on the LAN or the internet. Tailscale (WireGuard) encrypts traffic between devices and only lets in devices you approved.
- **Passwords:** scrypt with a per-account salt, compared in constant time. Five wrong guesses lock that name for 60 seconds.
- **Saved sign-ons:** random tokens, stored on the server only as SHA-256 hashes. Signing off revokes the token.
- **Injection:** all user content is put on the page as text nodes or `textContent`, never as HTML. The page sends a Content Security Policy (`default-src 'self'`, no outside scripts). Uploaded icons must be PNG, JPEG, GIF or WebP data URLs (no SVG).
- **Desktop app:** `contextIsolation`, `sandbox` and no `nodeIntegration`. The preload bridge exposes only notify, unread count, retry and idle time. The window can't navigate away from the chat, and links open in the system browser.
- **Server checks:** size limits on every field, formatting values from fixed lists, rate limits on room messages and IMs, and the shop's prices and points kept only on the server.
- **Dependencies:** the server has none, so there's no supply-chain risk on that side. The desktop app depends only on Electron and electron-builder.

## Known weaknesses (not fixed yet)

### 1. Sharing a machine on Tailscale exposes more than the chat (high)
A Tailscale machine share gives network access to the host PC, not just to port 8790. Any service listening on all interfaces or on the Tailscale address can be reached by shared users, for example Windows file sharing (SMB) or RPC if the firewall allows it.
**Fix:** add a Tailscale access rule that limits shared users to the chat port only, for example `tcp:8790`.

### 2. Drive-by requests and DNS rebinding (medium)
The server doesn't check the `Host` or `Origin` headers. A malicious web page opened by anyone on the tailnet can send requests to `http://<host-ip>:8790`. It can't use anyone's sign-in, because sessions live in page storage and request bodies, not cookies. It can still create accounts and trigger the login lockout. With DNS rebinding, it could also read the responses, sign up and read public rooms.
**Fix:** reject requests whose `Host` isn't `127.0.0.1:8790`, `localhost:8790` or the host's Tailscale address. Also require `Content-Type: application/json` and a matching `Origin` on POST requests.

### 3. No end-to-end encryption; the host can read everything (medium, by design)
Room history (the last 150 messages per room), messages waiting for offline people, profiles and settings are stored as plain text in `accounts.json` and `rooms.json` (`%APPDATA%\AeroChat` when the desktop app hosts). Live IMs aren't saved but pass through the host's server. Everyone has to trust the host and the security of the host PC.
**Possible fix:** encrypt the data files at rest, and tell users the host can read messages. True end-to-end encryption would be a big redesign.

### 4. Open sign-up and weak password rules (low to medium)
Anyone who can reach the server can create unlimited accounts. Passwords only need 4 characters.
**Fix:** limit account creation per address and per hour, optionally require an invite code set by the host, and require at least 8 characters.

### 5. No moderation tools (low)
There's no admin role, ban, account deletion or log export. Anyone in a room can change its topic. Warn and Block are the only controls.
**Fix:** treat the host account as an admin that can ban, delete accounts and clear rooms. Optionally let only a room's creator change its topic.

### 6. Smaller items (low)
- Saved sign-on tokens never expire (the server keeps up to 10 per account). **Fix:** expire them after 30 to 90 days.
- The session token is in the `/events` URL query string. Nothing logs it today, but a proxy or a future logger could. **Fix:** send it as a header, or swap it for a one-time stream ticket.
- Uploaded icons are served without `X-Content-Type-Options: nosniff`. **Fix:** add the header.
- Look-alike screen names (for example `Auroa` and `Aur0a`) aren't blocked. **Fix:** compare a normalized form of names when they're created.
- The Windows installer isn't code-signed, so Windows shows a SmartScreen warning.
- Turning on Tailscale Funnel or a public proxy would make the chat public over HTTPS. **Fix items 2 and 4 before doing that.**

## Advice for running it

- Only share the host machine with people you trust, and add the access rule from item 1.
- Don't share passwords, documents or anything sensitive in the chat.
- Back up `accounts.json` and `rooms.json` before updates, and keep that folder private.
