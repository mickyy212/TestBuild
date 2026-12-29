# AeroChat design prototype (Frutiger Aero redesign)

Clickable prototype of the new look: sign in, chat, Galaxy star map (explore, colonize, alien invasions), Star Colonies, mood board.
Live private artifact: https://claude.ai/artifact/DNKpShUQSBBySSBy2LJNQn

- `boards/` design canvas boards (source). `build-proto.js boards <out>` builds `index.html`; it calls `post-proto.js` (Asadal photo swap, Galaxy screen, invasions, animations).
- `img/` Wikimedia Commons photos (CC licences, credits on the mood board) and the Insta diorama by Auroa.
- Asadal stock photos (`img/aNN.jpg`) are commercial stock and are NOT in the repo. Recreate them locally from Downloads\asadal_stock_N (1).jpg with `resize.ps1 <out\img>`. They need a licence or swapping before AeroChat is shared.
- `test-proto2.js` Electron click test (paths inside point at the old scratchpad; edit S first).
