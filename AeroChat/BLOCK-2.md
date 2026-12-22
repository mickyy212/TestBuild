# Block 2

## Stage 2: phone Build and Research screens (built, not live)
- Phones get seven menus: Home, Hub, Build, Farm, Research, Hangar, Defense. No colony view or star map.
- Build and Farm reuse the colony panel's tabs; Research is a list. Screen test: `ui-mini-test`.

## Stage 1: Buy max and Sell max on the Exchange (built, not live)
- Server: `{ max: true }` on `civ.extrade`; `mkMaxBuy` in `civ.js` finds the most shares that fit Money and the caps.
- Page: "Buy max" button; "Sell all N" is now "Sell max". Living market only (stage 20 and up).
- Sell orders removed (the `exstop` action, automatic selling, the box and buttons). Saved `ex.stop` data is left unused.
- Before sending: set `max-b2s1`'s `at` in `whatsnew.js`; point the send at this branch.
