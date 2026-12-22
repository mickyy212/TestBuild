# Stage 35: Edible's requests (PLANNED, not built)

**Status: planned only. Nothing is built, tested or live.** Don't build or send it until Joey says so.

Branch `claude/stage-35-edible-requests`, made from the live branch `claude/stage-34-live` (d58b33c; live code is 218fc86: stage 34 + page-speed). Build on this branch, and read `DEVELOPING.md` first.

## Where the requests come from
The **Requests** room on the live server (`/opt/aerochat/data/rooms.json`, room `Requests`), posted by the member **Edible** on 2026-12-20 between 19:07 and 19:09 UTC. All three are still `req: "open"`. Joey approves or declines them in the Requests room himself, and the author gets a DM; this plan doesn't touch them.
Other open requests there (from SleepyKnight and Auroa) are **not** part of this stage.

Read 2026-12-20 at about 19:15 UTC. The chat layout switch was **OFF** (`admin.json` `layout.on: false`), so Edible was using the Aero Classic layout.

## 1. "make it TC and IM instead of IM and DM"
**What it is today.** There are two kinds of one-to-one chat:
- **IM**: the classic quick window. `openIM(name)` (`public/index.html` ~2356) opens "IM with {name}" with "Type an IM…". It's also in `/im Name message`, the 💬 button (title "IM", ~2685), away messages, Buddy Pounce, blocking text and warnings.
- **DM**: saved friend conversations with files. `openDM(name)` (~2634) opens "DMs with {name}". It's also in "Open DMs" in the right-click menu (~2039), the toasts at ~1483/2514/2515/2526, the Requests room's approve/decline titles (~1555), and the Stage 33 layout's "Direct Messages" list (`public/dc.js` 60, 139).

**Edible's ask, as read here:** rename the labels so that today's **IM becomes "TC"** and today's **DM becomes "IM"**. Text only; no change to how either one works.

**Open questions for Joey (ask before building):**
1. What does "TC" stand for (Text Chat? Talk?). Its tooltip and help text need the full words.
2. Rename both, or only DM to IM? Two things called "IM" must never show at once.
3. Does the new layout's "Direct Messages" list follow (to "Instant Messages")?

**How to build.** Change user-visible strings only. Keep internal names (`openIM`, `openDM`, `dm.*` API actions, `dms.json`, window ids `im:`/`dm:`) so saved data and tests keep working. Keep `/im` working, and add `/tc` if TC is chosen. Update the strings the tests look for (`grep -rn "IM with\|DMs with\|Open DMs\|Direct Messages" tests/`).

## 2. "the pet told me it wanted to show me something and instead showed me nothing. i am concerned"
**What happens today.**
- Once a day, the server's `notice()` (`pet.js` ~672) can choose kind `show`. That sets `L.show = true` and sends the toast "{pet} found something to show you." (`setEco`, `public/index.html` ~3625). The toast has no button and doesn't open anything.
- The **Look** button only appears inside the My Pet window (`drawCare`, `public/index.html` ~3492). Clicking it runs `act(... 'look')` (`pet.js` ~611). That gives a single line of text, like "{pet} found a picture of ice cream and crossed it out. It hates that!" or "{pet} proudly shows you a very round pebble." No picture is shown.

**Edible's pet on live (read-only check):** the pet is "Junior". The `show` notice was at 19:02:18 UTC. Now `show` is false, and Junior knows one food (`icecream: hate`). So Look was most likely clicked, and the reveal was just a short grey line that was easy to miss. To Edible it looked like nothing happened.

**Build:**
- **Make the toast clickable**: "Look" opens the My Pet window. The care window already does this for other alerts, so reuse that.
- **Make the reveal visible**: a small card or bubble in the care window with the food's picture (the food icons already exist in the shop and catalog) and the reaction: heart for a favorite, cross for hated, shrug for okay. Treasures (`FINDS`) get a simple item card. Use the "happy" pet animation, which the server already returns as `anim`.
- When `L.show` is true, the pet's speech bubble in chat can say it has something to show, so the friendly notice always leads somewhere.
- Reproduce first in a test copy: force a `show` notice and check the whole flow in the classic layout and the Stage 33 layout.
- Not a server rule change: `pet.js` only needs to return what was found (food key or find) next to `msg`.

## 3. "The request chat can't be viewed when other chats are opened"
**What it is today.** In the classic layout, `joinRoom(name)` (`public/index.html` ~2183) switches the one room you're in. The Requests room filters what each person sees: the admin sees every waiting post, and others see their own plus approved ones (`server.js` 32 `REQ_ROOM`, ~355 view, ~1179 `request` action; client `reqDecor` ~1546). IM and DM windows float above the room.

**Build:**
- **Reproduce first** (classic layout, as Edible had it): open the Requests room, then open an IM, a DM and a group chat, and join another room and come back. Write down which of these hides it or empties it. Likely causes to check: room switching replacing Requests without a way back while other windows are open; IM/DM windows covering the room with no way to bring it to the front; or the per-person filtered history not being sent again when you come back to the room.
- Fix so the Requests room can always be reached and shows its posts while other chats are open (for example, a "Requests" entry that brings it to the front). Check the Stage 33 layout too: Requests is under "Help" in `admin.json` `cats`.

## Tests (when it gets built)
- Quick plus affected tests (see memory "aero-quick-tests" and `DEVELOPING.md`): `node tests/run.js node`, plus screen tests `ui-dm-test`, `ui-msg-test`, `ui-layout-test`, and the pet screen tests. Add a check for each of the 3 items (labels, Look card, Requests reachable).
- Low CPU: one screen test at a time.
- Add a What's new note (`whatsnew.js`) dated to the send time.

## Going live (later, Joey's yes for each step)
Page files only (items 1 and 3, and the client part of 2): `node tools/sync.js hot`. If `pet.js` changes for item 2: `node tools/sync.js server` (restart, backup first). Then update `LIVE-NOW.md`. After that Joey can approve Edible's three requests in the Requests room, which sends Edible a DM.

## 4. More reaction emoji + who reacted (BUILT on this branch, not live)
Asked by Joey 2026-12-20. Page file only (`public/index.html`), no server change (`REACT_RE` already accepts these).
- Hover bar: 6 one-click quick reacts (👍 ❤️ 😂 😮 😢 🔥, highlighted if you already used one), then 😊 "React (more emoji)".
- The reaction picker opens on a new **👍 Reactions** tab (60 common reaction emoji), then pixel stickers and the usual tabs. The composer's picker is unchanged.
- About 130 more emoji across the face, heart, hands, animal, nature and food tabs.
- Who reacted: a 👥 chip after the reactions and a 👥 "See who reacted" button on the hover bar open a list of every emoji with its count and names ("You" for yourself). Right-clicking a reaction chip opens it too; hovering a chip still shows the names.
- Tests: `msg-test` passes. `ui-msg-test` updated (Reactions tab, 6 quick reacts, who-reacted list) but needs Windows/Electron, so run it there before sending: `node tests/run.js ui-msg ui-pixel2`.
- Live later with Joey's yes: `node tools/sync.js hot`, plus a What's new note dated to the send time.

## 5. Edible's My Little Galaxy refund (BUILT on this branch, not live)
Asked by Joey 2026-12-20: refund Edible for what he spent on My Little Galaxy (the feature is going away), as a feature notice.
- `server.js` `GALAXY_REFUND` (`names: ['edible']`): at Edible's first sign-in after the update, he gets back the price of every sun, planet, decoration and theme he owns, plus every More Orbits level bought. Once only (`eco.refunds`), amount kept in `eco.gxRefund`, logged on the server. Items are not taken away (the feature's removal is a separate change).
- `whatsnew.js` `gxrefund35-1`: a note only Edible sees (new `for` field), saying how many Bubbles he got back (`{gxRefund}`). **Date `at` to the send time.**
- Test: `node tests/gxrefund-test.js` (port 8841), in `run.js node`. Passes, with admin, chat345, dm, layout, mention, msg, requests and roles tests.
- Live: needs `node tools/sync.js server` (restart, backup first, Joey's yes), not just `hot`.

## Status 2026-12-20 (BUILT, not live)
Items 1-3 built: IM renamed TC only (Joey: DM stays DM; /tc added, /im kept; desktop app notification "IM from" left, needs an installer); pet Look card + clickable pet note; Requests opens as its own window (reqlist API, say with room: Requests). Open requests cap 20 (was 5, Joey). My Galaxy shelving (claude/shelve-my-galaxy) merged in. What's new chat35-1 (date it to send time, also galaxy-shelf-1 and gxrefund35-1). Tests: run.js node 55/55; ui-dm, ui-msg, ui-layout, ui-pixel2, ui-pixel3, ui-civ, ui-pet-care pass. Live needs node tools/sync.js server (restart). Then approve Edible's requests 61de4b6a8962, c1417b03186d, a883e6e58efa, 045e3a95d2fd.
