# Stage 45: daily chat

Goal: AeroChat as the only chat a group of about ten friends needs, next to what WhatsApp and Discord do. Branch `claude/stage-45-daily-chat`, on top of ae2c8c1/db180bb. **Not live.**

Left out on purpose: real Android and iPhone apps (Joey took them out of the plan), bots, big-server roles, end-to-end encryption.
Joey's rule: **run tests on GitHub only, never on the PC.** Push the branch; `.github/workflows/aerochat-tests.yml` does the rest.

## What is in it
- **Trust.** Room messages push to phones by default (once a minute per room; the room's menu turns it off). A PC only holds a phone's push back while somebody uses it; what was held is sent later if it stays unread (`held`, `sendHeld`). A message that didn't send stays in the chat with Try again. Rooms keep their history and only go away when nobody ever wrote in them or the maker deletes them. Private rooms have a list of people (`owner`, `members`); old ones got everybody who wrote in them.
- **Media.** Photos are shrunk in the page. Files work in rooms too, videos play in the chat (`/dmfile/<id>?play=1`, Range), voice messages. Kept: files 90 days, pictures and voice messages a year, 3 GB in all (`AEROCHAT_FILES_GB`); when full, the oldest go first, and 1 GB of disk always stays free.
- **Reading.** Read receipts (`dmseen`, a switch in Privacy), a "New messages" line, older room messages by scrolling up (`roomhist`, reads the archive).
- **Voice.** Ten people per room, group calls that ring (`gcall`), cameras, screen sound, deafen, push to talk (only while AeroChat is in front), a volume per person (0 to 200%, kept on the device).
- **Extras.** Own emoji (`/emoji`), GIF search, pop-ups in the browser, simple view (Preferences > General).

## Where
`public/daily.js` and `daily.css` (most of the page side), `public/voice.js`, `public/push.js`, `server.js`, `archive.js`. Tests: `tests/daily-test.js`, `tests/ui-daily-test.js` (shots `daily-*.png`).
Each voice link has its lines in a fixed order: microphone, screen, screen sound, camera. Old pages have only the first two, so everybody should reload after this goes live.

## Before or after going live
- Send with `node tools/sync.js server` after Joey's yes, and set the What's new time (`daily45-1`) to that moment.
- GIFs: needs a free Giphy key that Joey makes, as `AEROCHAT_GIPHY_KEY` on the server. Without it there is no GIF button.
- Screen sound in the desktop app needs a new installer (`desktop/main.js`, `preload.js` changed). In the browser it works without one.
- Not tried: real phones, ten real people in one call, the amount of disk left on the server.
