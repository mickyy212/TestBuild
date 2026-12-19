# AERO_TOOLKIT — START HERE

Build: `claude-2026-12-14-0057` · Worker: Claude Code (PC) · Method copied from Star Sovereign II's `AI_TOOLKIT` (one identity file, a checker, a lab/before-after step, approval, backup, then swap).

Read this before changing how AeroChat looks. It is the single source of truth for the look. If code and this file disagree, this file wins.

---

## 1. Safety rules

1. **Look only.** Never change ids, events, server calls, prices, odds, timers or saved keys (`localStorage`, `accounts.json`, `world.json`). Swap how a thing looks, never what it does.
2. **Everything new goes in the hand-made layer** (`public/handmade.css` + `public/handmade.js`). It loads last and can be switched off with `?classic` (or `localStorage.aeroClassic = '1'`), so the old look is always one switch away.
3. **Back up before replacing.** Copy the files you change into `AERO_TOOLKIT/backups/<build-id>/` first.
4. **Before/after images first.** Run the checker in both modes (below) and show the `hmb-*` (before) and `hm-*` (after) screenshots. Nothing goes to the live chat without Joey's yes.
5. **Installing restarts the live chat**: ask first. Pushing to `TestBuild/aerochat`: when Joey says so.
6. **No AI-generated images.** Real photos only (the licensed Asadal set in `public/img`, or credited Wikimedia Commons). No flat vector "illustration" scenes (Joey rejected those as "generic AI" on 2026-12-12).

---

## 2. The method (one pass)

1. **Identity** (§3) — the rules, taken from real 2006–2012 software, not from memory of "the vibe".
2. **Checker** — `tests/ui-handmade-test.js` drives the real app and measures every rule from computed styles. `MODE=classic` = before shots `hmb-*.png` (rules reported as `TELL`), default = after shots `hm-*.png` (rules enforced as `FAIL`).
3. **Lab** — change only `handmade.css` / `handmade.js`, re-run the checker until `ALL PASS` with no page errors, and run the old UI tests so nothing broke.
4. **Blind judges** — `tests/blind/make-set.py` mixes real era screenshots (`blind/ref`, local only, never committed or served) with our before and after shots under random names. Two judge agents, who are told nothing about which is which, rate every image. The key stays outside the judges' folder. Pass = the after shots are rated hand-made about as often as the real ones, and clearly more often than the before shots.
5. **Approve → back up → apply → changelog.**

---

## 3. The identity: "Hand-made Aero" (Vista / Windows Live 2009 / Wii era)

What the real thing has, measured from real screenshots (Windows Live Messenger 2009, Live Mail, Photo Gallery, Movie Maker, Vista desktop, Wii channels):

| # | Rule | Checked by |
|---|------|-----------|
| 1 | **Glass is the frame, not the page.** The window border (about 6 px) is tinted glass that shows the wallpaper. Everything you read sits on solid white. | `content areas are solid`, `no frosted blur behind text` |
| 2 | **Small, dense type.** Segoe UI 12 px (9 pt). Headings in **Segoe UI Light**, dark Windows-Live blue `#1e3287`, sentence case. No gradient text. | `body text 11–13px`, `Segoe UI first` |
| 3 | **Square-ish controls.** Buttons 3 px corners, 1 px `#707070` border, the two-tone Vista face (`#f2f2f2 → #ebebeb │ #dddddd → #cfcfcf`), blue on hover (`#bee6fd`, border `#3c7fb1`). Window corners 6–7 px top, square-ish bottom. | `buttons are square-ish`, `window corners ≤ 8px` |
| 4 | **One glossy thing per screen.** Gloss is saved for one primary control (the Enter orb button) and the green display-picture frame. Everything else is matte. | `at most one glossy primary button` |
| 5 | **No emoji in chrome.** Buttons, tabs and title bars use words (WLM: "Sign in", "Cancel", "Add"). Emoji stay where people put them: chat lines, the emoticon button, pets and items. | `no emoji in buttons, tabs or title bars` |
| 6 | **No purple.** The era palette is sky/aqua blue, grass green, white and silver. Violet gradients are a 2023+ AI tell. | `no purple/violet buttons` |
| 7 | **Plain copy.** Say what the thing does ("Type a message", "No raids right now"). No whimsy ("float in", "cute aliens are napping"), no "✨ magical". | `no filler copy` |
| 8 | **Selection = Vista highlight.** Light blue `#d5effc` with a 1 px `#99defd` border and 2–3 px corners, not a glowing pill. | visual review |
| 9 | **Real photos, sharp.** The wallpaper is a real photo that is visible, not blurred into mush. Bubbles stay few and small. | visual review + judges |
| 10 | **Blue text links and a status line** where the real apps had them (sign-in, buddy list). | visual review |

### Palette (only these in the hand-made layer)

| Use | Colours |
|---|---|
| Frame glass | `rgba(160,200,235,.55)` · outer edge `rgba(0,0,0,.55)` · inner light `rgba(255,255,255,.6)` |
| Client | `#ffffff` · edge `#8e9fb5` · separator `#e3e9f1` |
| Text | `#1e1e1e` · muted `#6d6d6d` · heading/link blue `#1e3287` / `#0066cc` |
| Button | `#f2f2f2` `#ebebeb` `#dddddd` `#cfcfcf` · border `#707070` · hover `#eaf6fd` `#bee6fd` `#a7d9f5` `#3c7fb1` |
| Selection | `#f1f8fd` → `#d5effc` · border `#99defd` |
| Accent (one per screen) | Live green `#c8f2a2` `#5fb82e` `#3f9a14` `#2f7a12` |

---

## Changelog
- 2026-12-14 00:57 · Claude Code · `claude-2026-12-14-0057`: toolkit created; identity from real era screenshots; checker `tests/ui-handmade-test.js`; blind-judge set builder `tests/blind/make-set.py`.

## Blind-judge results
- 2026-12-14 01:20 · run 1 (2 judges, 12 real era screenshots + 6 of ours each). Real: all 24 ratings "genuine", scores 8–9. Ours before the layer: 6/6 caught, mean 2.7/10. Ours after: 6/6 caught, mean 2.3/10. **The chrome scrub passes every rule but does not fool the judges yet.** What still gives it away, as the judges wrote it: (1) the stock clip-art photo collage (fish in bubbles, towers, grass path) around a plain card; (2) emoji used as icons in game content (resources, stats, headings); (3) whimsical generated names and copy (Bubblegum Nebula, Marshmallow Reach, "plucky colonists", lots of " · "); (4) web-isms: native checkbox, "e.g." placeholder, cut-off labels ("Find or mak", "B."), toast progress bars; (5) none of the real-world clutter (ads, file paths, dated content).
- 2026-12-14 01:50 · run 2, after pass 2 (emoji icons hidden in game panels and notices, word labels on resources, calmer names for new worlds, Vista checkbox/combo, no "e.g." hint, no cut-off titles, no toast timer; checker now 13 rules × 6 screens = 78 checks, all pass). Two fresh judges on new shuffles: ours still 0/6 and 0/6 judged genuine, means 2.5 and 2.7/10 (real 8–9). The judges now name: the stock-photo collage (every judge), emoji in the colony scene's building bubbles and in chat, the game itself (pets, coins, galaxy — no 2006 app had them), sparse "web-app" spacing, and the lack of real-world clutter. **Reading:** this judge test asks "is this real 2006 software?", which a new app with these features can't fully pass. Next lever is option 2 (one plain wallpaper, preview artifact https://claude.ai/artifact/8eWNGoKXrfjM43uJKw9o7B), then a fairer second test: judges compare against other modern hobby recreations instead of shipped products.
- Live world names: civ.js now uses the new list for NEW worlds only. tools/rename-systems.js renames the live world (with a .bak) — not run; needs Joey's OK with AeroChat closed.
- 2026-12-14 02:05 · run 3, after option 2 (one sharp wallpaper, "Soap bubbles in the sky", no collage; 15 rules × 6 screens = 90 checks pass). Two fresh judges: ours 0/6 and 0/6 genuine, means 2.7 and 2.5 (real 7–10). The stock-collage complaint is gone. What the judges name now: the game content itself (blob pets, emoji building icons in the colony scene, idle-game bars, whimsical item copy), panes without real caption buttons (min/max/close), roomy web spacing, staged demo chat, and the on-screen CC credit line. Scores have levelled off near 2.5: chrome fixes alone won't move them further.
- 2026-12-14 02:25 · run 4, after pass 3 (chat is one window: extended glass frame with white panes and Live-style pane headers; Vista close caption on pop-ups; denser lists, log and panels; photo credit moved to an "About AeroChat" link under the sign-on; legend markers drawn in CSS; plain "In use" tag; 15 rules + About check, all pass). Two fresh judges: ours 0/6 and 0/6 genuine, means 2.8 and 2.8 (best so far; sign-on 4/10 from both). Still named: the game content (pets, emoji building icons, striped bars, playful copy), browser-looking form controls, roomy padding on the sign-on and Enter cards, and the diorama photo on the sign-on.
