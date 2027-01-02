# Stage 46: the simple phone layout

Phones only (`html.phone`, set by `phone.js`). The computer version is unchanged.

**What people see.** Three tabs. Chats: rooms, groups and friends in one list, newest first, with the last line and an unread number. Play: the pet and Star Colonies, and a page with Bubble Pocket, the shop and the galaxy. Me: picture, notifications, dark mode, text size, settings, sign out. A chat has back, name, video, call, and +, message box, microphone. The chat's name opens a page with search, pins, topic, invite, rename, members. Calls fill the screen with four buttons; "Chat" makes them a bar.

**Files.**
- `public/simple.js`: the pages and the + menu. Uses `AeroDCHooks` from `app.js`; `app.js` calls `AeroSimple` (event, draw, joining, dm, news).
- `public/simple.css`: the looks. Everything sits in `@layer simple` and is `!important`: in a layer that beats every older unlayered rule, whatever its weight. Keep `!important` on each new rule. Colours are variables under `html.sp-dark` and `html.sp-light`.
- `phone.js`: `data-tab` on `<html>` is chats, play, me, chat (the open room) or pocket (Bubble Pocket page). The last two hide the tab bar.
- `server.js`: api `chats` gives the newest line of each chat you can open (no private rooms of others, nothing from people you blocked); the `unread` event carries `last`.
- Windows with class `sp-keep` (pet, shop, admin, Star Colonies check-in) keep their own colours. `sp-pc` marks settings hidden on phones.
- Kept per phone in localStorage: `aeroPhoneTheme`, `aeroPhoneText`.

**Decisions by Joey.** Dark is on for everybody the first time. The background is a still picture. Left out on phones: text styles, the beach, pets walking under the chat. A DM no longer opens by itself on a phone.

**Limits.** Speaker turns the others' sound off and on; a phone's browser can't choose the loudspeaker. Screen names can't be changed, so the button says "Edit picture and profile".

**Tests.** `tests/ui-simple-test.js` (pictures `simple-*.png`, dark and light), and the older phone tests.
