# Block 3 (not live)

- Phones: typing an amount in Star Colonies keeps the box, its button and its note in view above the keyboard. Number boxes are 16px, so iPhones no longer zoom in; the menus, resources and tabs hide while the keyboard is up.
- Phones: a Mining menu (the colony panel's Mine tab) and the Star Map. Ten menus in two rows of five.

- Screen test: `ui-mini-test`.

## Stage 37: 100 shares in every player's business (not live)
Settings: `co37` in `civ.js`. Lowering `CFG.lightStage` to 36 switches it off. Tests: `civ-shares-test`, `ui-shares-test`.

| Rule | Number |
|---|---|
| Shares in each player's business | 100, at 10 x the market price: 1,000 Money each at the start |
| Owning the business | as before (2,500 a day at level 1, x price, level and colony), with or without shares |
| Each share, to its holder, the owner too | 80 a day at level 1 (8,000 for all 100), +25% of that a level, once held a full day |
| Owner's limit | all 100 (was a cap in Money) |
| Other players buying (net, over 24 h, all players together, CEO offers too) | +0.3% a share, slowly: up to 5 shares over 1 day, up to 20 over 3, more over 7. Net selling lowers it the same way |
| Owner's own trades, buy-backs, bidding wars | don't move the price |
| Upgrade | takings as before, share price +10% at once |
| Buy-back | the owner can take shares from any player at 2.5 x today's price. The player gets it all and can't refuse. Not while bust |
| CEO offer "My shares for..." | the owner's own shares for an amount of any resource or Money; the payment goes to the owner. No lock, no 2x bonus. Late-game materials can't be asked for: they are never traded |

- The share pay replaces the cut of the takings, the 1% a day and the weekly dividend on players' businesses. Perks, materials and the backers' bonus for the owner stay. AI businesses and planet tickers are unchanged.
- `X.held` still counts the market's small shares, 10 to a company share. `coInit` turns old holdings into whole shares once and pays back what doesn't fit.
- A bidding war's winner gets back what the shares left didn't cost.
- Sims (16 galaxies, 28 days, seed 1; `OWN_SHARES=20` makes every owner buy 20 of their own):

| | Colony Money a day | Building levels | Profit from shares | Raids lost |
|---|---|---|---|---|
| Stage 36 | 4,680 | 527 | 14,101 | 6.0% |
| Stage 37 | 4,774 | 544 | 14,344 | 5.5% |
| Owners buy 20 | 4,399 | 519 | 35,521 | 5.5% |
| Owners buy 40 | 4,389 | 518 | 44,113 | 5.6% |


## Files and pictures
- `FILES` in `server.js`: 1 GB a person in 24 hours, 3 GB for everybody, each removed 24 hours after it was sent (`sweepFiles`, every 10 minutes).
- The first start with this code removes everything sent before (`clearFilesOnce`, marker `files-cleared.json` in the data folder).
- `tools/sync.js server` makes no data backup any more and removes sent files from the old backups.
- Sent without running the tests on this last part, at the owner's request.

## Calls in DMs, and no more TCs (not live)
- A DM with a friend has video call, voice call and ⋮ at the top right (`voice.buttons`). Calls are friends only.
- Phones: a call fills the screen (`.vc.full`); "Chat" makes it a bar at the top, and the app moves down under it (`html.incall`, `--callH`, set by `dock()` in `voice.js`). Voice rooms use the same bar.
- The camera uses the call's one video line, shared with screen sharing (`toggleCam`, `flipCam`; step `screen` with `cam: true`).
- Every call is one line in the DM (`m.call`, `logCall` in `server.js`). A friend who isn't on gets a notification, and the call rings if they open the app within 40 seconds.
- TCs (`im`) are removed: the server answers 410. TCs that were waiting moved into the DMs at the first start.
- The desktop app refused cameras: `desktop/main.js` allows them now, so PCs need a new installer for video (browsers and phones don't).
- No TURN relay is set up, so calls can fail on some mobile networks.
- Test: `ui-dmcall-test`.

## Replanter, CEO offers on the Exchange, Recall

- The Auto-Replanter plants the crop picked on the Farm page (`civ.reseed`, `col.reseed`), from each plot's next harvest. Without a pick, or when the seeds cost too much, the same crop goes back in.
- CEO offers show under their business on the Exchange, with Accept and Decline. Owners also send the CEO from there.
- `civ.bizrecall { biz }`: the owner takes an open offer back. A CEO still on the way turns around; one who has landed flies the whole way home.
- `bizceo` with `kind: 'new'` offers shares nobody holds yet (`swap.fresh`), for a resource or Money that goes to the owner. `kind: 'swap'` offers the owner's own.

## Cheers, raid push, phone colony view

- `CFG.cheer37`: a cheer gives no resources; the colony makes 10% more for 24 hours (`col.cheerUp` { until, by }). Another cheer starts the time again, it doesn't add up. A badge on the colony and a 💖 on the Star Map show it to everybody.
- Raids go out as a push (`civNotify` in server.js). A signed-on PC doesn't hold it back; a phone that shows the chat does. It expires when the raid lands. A tap opens Defense (`?raid=` when the app was closed).
- `drawView()` in civ-ui.js: the phone's colony picture. One tile per kind of building, no animation. Friends' colonies open in it too, with Cheer.
- Bargain buys (`CFG.deals37`, `p.bargains`, `civ.dealbuy`): three bundles a day for Money, 25, 30 and 35% under the player's own Market price, growing with income (up to 20x). Selling one on never pays.
