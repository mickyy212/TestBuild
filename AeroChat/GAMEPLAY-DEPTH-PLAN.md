# Star Colonies — gameplay depth plan (Content Level 1)

Written 2026-12-16 from a read of `civ.js` at `ee229c7`. Line numbers are from that commit and will move.
Companion doc (same content, with a stage diagram): https://claude.ai/artifact/SdVZpHDW979aXDTPGymoSg

**Content Level 1** = the OG build plus the ten fixes below. Its job is to make the existing systems deep
enough to be worth extending, and to leave every seam open so **Level 2** — new enemies, goals, resources,
tech and buildings — is content added to catalogs, not rules rewritten.

The diagnosis: the game has plenty of content and almost no opportunity cost. Raids resolve on one dice roll
nobody can influence; the tech tree is strictly additive, so every player ends identical; collecting rewards
whoever checks in most often; and the eligibility gate in `tick()` means the single best defense is to stop
logging in.

Nothing here adds a screen or a resource. Everything reshapes rules that already exist, mostly in `CFG` and
five functions: `tick()` (l.1888, raid eligibility), `resolveInvasion()` (l.734), `advance()` (l.508, the
buffer cap), `derive()` (l.440, habitability and rates) and `mods()` (tech effects).

---

## Stage map

| Stage | Fixes | Est. | Gate before the next stage |
|---|---|---|---|
| 1 | 1 presence bonus, 2 raid preparations | 30-45% of a session | Raid cadence steady across three days of real play |
| 2 | 3 faction profiles and counters | 35-50% | No unwinnable faction / colony-build pair in the matrix |
| 3 | 5 overflow tax, 6 crop harvest windows | 25-40% | Collect still worth clicking, stockpiles not flooded |
| 4 | 7 industry against habitability | 20-30% | A maximally industrial colony still clears tier 0 |
| 5 | 4 capstone pairs and trade-off techs | 20-30% | No pair where everyone picks the same side |
| 6 | 8 Bubble sinks, 9 pet posting | 25-35% | Bubbles actually leave the wallet |
| 7 | 10 galaxy megaproject | 45-60% | The server completes a first project stage together |

Order matters. Stage 1 first because every later balance judgement assumes raids are happening, and Fix 2
ships with Fix 1 because presence pressure with nothing to do about it is the one sequence that makes the
game strictly harsher. Stages 3 and 4 are kept away from the raid stages so a difficulty complaint can be
attributed. Stage 5 comes after both because two of its capstones reference effects they introduce.

**Never ship two fixes that pull the same lever in one install.** 1 and 8 both change what raids cost; 3 and
7 both change who gets hit hardest; 5 and 6 both change what a session yields.

---

## Fix 1 — Presence should pay

**Problem.** Three rules stack into one perverse incentive. `tick()` l.1888 requires
`t - (owner.seen || 0) < CFG.invasionActiveDays * 24 * H`, so a colony is only eligible if its owner was seen
in the last three days. `resolveInvasion()` then applies `mercy`: away 12 h or more and `soft` halves every
loss. And `!away` is a condition of a wipe-out. Read together: logging off makes you un-raidable after three
days, half-damaged before that, and immune to losing a colony throughout. The player who shows up every
evening carries all the risk.

**Design.** Separate fairness to the absent from reward for the present, and move the discount to the front
of the raid.

- Absence becomes a **cap on losses**, not a shield: an unattended colony is still raided, but loses only
  supplies and colonists — no building levels, no wipe.
- Presence earns a **Garrison Alert**: being signed on at any point inside the warning window gives a real
  defense bonus. No button to press.
- The three-day eligibility gate goes away.

**Implementation.**
1. `CFG`: delete `invasionActiveDays`. Add `alertDefenseBonus: 0.3`, `alertWindowMin: 45` (keep equal to
   `invasionWarnMin`), `absentBuildingSafeHours: 12`.
2. l.1888: drop the `seen` clause. Keep `newPlayerShieldHours`.
3. `spawnInvasion()` records `inv.alert = false`. The sign-on path that sets `seen` also sets
   `inv.alert = true` for that player's active invasions already inside the window.
4. `defensePower()`: `base = derive(planet).defense * (1 + (inv.alert ? CFG.alertDefenseBonus : 0))`. Add
   `alert: !!inv.alert` to `invasionView`.
5. `resolveInvasion()`: `away` is now `CFG.absentBuildingSafeHours` and is used for exactly two things —
   skipping building hits and forcing `wipe = false`. Supplies and colonists apply at full rate.
6. `civ-ui.js`: the Defense notice changes from "protected because away" to the alert state.

**Balance.** With the gate gone, raid frequency is governed only by `invasionHours: 8` and
`invasionCooldownHours: 4` — roughly three raids a day on a developed colony. Raise to 14 and 6 **in the same
commit**. `alertDefenseBonus: 0.3` on `baseColonyDefense: 8` plus one turret is +7: flips a close roll, never
saves an undefended outpost.

**Risks.** Friends who were quietly immune will start losing supplies — ship the frequency rise with it, never
separately. `civ34-test.js` asserts the active-player gate and the mercy halving; both are rewritten, not
deleted. Watch for the bonus being applied twice (sign-on hook and `defensePower`).

---

## Fix 2 — Make the warning window playable

**Problem.** `invasionWarnMin: 45` gives three quarters of an hour of notice and nothing to do with it.
`defRoll >= alienRoll`, each rolled once at ±15%, with no input either side did not commit hours earlier.

**Design.** Three **preparations**, one active per raid.

| Preparation | Effect | Cost |
|---|---|---|
| Evacuate stores | Up to 80% of `col.buf` moves to the stockpile, out of reach | Production stops until the raid resolves; buffer restarts empty |
| Divert power | +50% colony base defense | Mines and labs produce nothing for 2 h |
| Shelter colonists | No colonists die | Harvest-ready plots are trampled, seed lost |

Each converts one kind of loss into another the player chooses, so the right pick depends on what that colony
holds right now.

**Implementation.**
1. `PREPS` catalog next to `FACTIONS`: `name`, `icon`, `desc`, `cost`.
2. API `civ.prep { planet, prep }`. Validate: warned invasion on that planet, caller owns it, `inv.prep`
   unset, `now < inv.hitAt`. Apply the immediate half at once (evacuate moves the buffer, shelter clears
   ready plots), set `inv.prep` and `inv.prepAt`, log.
3. `derive()` reads an active `divert` through **one** helper `prepOn(planet)` — index invasions by planet id;
   `derive()` runs on every read.
4. `advance()` checks `col.prodPauseUntil` at the top.
5. `resolveInvasion()` reads `inv.prep` for `shelter`, and puts `prep` in the report.
6. `civ-ui.js`: three buttons on the invasion pill with the cost spelled out; confirm step on `shelter` when
   plots are ready.

**Risks.** `shelter` destroys player property on a click — the confirm is not optional. Preparations give
another reason to be online, which compounds Fix 1: check the combination is not a 2× swing.

---

## Fix 3 — Faction profiles and counters

**Problem.** The five factions differ only by `base`, `likes`, `steals` and `reward`. None of it is
counterable, and `defensePower()` reduces defense to one number, so preparing for the Gloom Swarm and the Null
Legion is the same act at different scales.

| Faction | Profile | Counter |
|---|---|---|
| Gloom Swarm | Ignores half of turret defense; strips food first | Environment Shield counts double |
| Rust Reavers | +50% against colonies with a mine at level 3+ | Defenders and Interceptors count double |
| Blight Spores | Attack grows with habitability | Climate Stabilizer doubles; immune on `frozen`, `volcanic` |
| Shard Hive | Two half-strength rolls | Planetary Shields; turrets count double |
| Null Legion | Ignores all shield-sourced defense | Turrets, plus a new tier-4 EMP tech |

**Implementation.**
1. Each `FACTIONS` entry gains `profile` (`{ ignoreTurret: 0.5 }`, `{ vsIndustry: 0.5 }`, `{ scaleHab: 0.01 }`,
   `{ split: 2 }`, `{ ignoreGuard: 1 }`), `counters` as a multiplier map keyed by building kind,
   `immuneOn: []`, and a `counterHint` string. **Every key read as a lookup, never branched on faction name** —
   that is what makes a Level 2 faction a data addition.
2. `defensePower()` composes from the sources `derive()` already separates and returns
   `{ base, turret, shield, tech, ships, total }`. The report card shows it; that is how a player learns a
   counter.
3. `resolveInvasion()` handles `split` as a loop over `profile.split` rolls at `strength / split` — lost if
   any roll is lost, severity averaged. A loop, so a future faction can split three ways.
4. `spawnInvasion()` respects `immuneOn` alongside `likes`.
5. New tech `emp`, defense branch tier 4, `req: ['autoturret']`, `eff: { vsFaction: { robot: 0.3 } }` — a map,
   not a per-faction flag.

**Risks.** A shield-heavy crystal colony meeting the Null Legion has almost no defense left. Cap total profile
reduction at 60% of composed defense and prove it with the new matrix test. `civ34-test.js` and
`civ56-test.js` defense expectations are recomputed — mechanical, and the bulk of the stage.

---

## Fix 4 — Opportunity cost in the tech tree

**Problem.** 30 techs, every tier gated on the last, nearly every `eff` a flat multiplier. Nothing is
exclusive and nothing has a downside, so research is a queue and every player converges.

**Design.** Exclusive tier-5 capstone pairs, plus a few trade-off techs.

| Branch | Existing capstone | Alternative |
|---|---|---|
| Exploration | Rare Planet Detection | Long-Range Survey (`exploreLoot: +0.6`) |
| Agriculture | Alien Botany | Perennial Strains (crops never spoil — Fix 6) |
| Mining | Quantum Excavators | Clean Extraction (removes the mine habitability penalty — Fix 7) |
| Engineering | Terraforming | Orbital Assembly (`buildTime: -0.4`, `builders: 1`) |
| Spacecraft | Star Cruiser Plans | Swarm Doctrine (`fleetCap: +4`, cheaper small hulls) |
| Defense | Deterrence Grid | Fortified Domes moved here |

Trade-off techs need no new machinery — `mods()` already sums `eff` across `p.tech`, so an adverse key works
as is. Start with `automine: { invFreq: 0.2 }` and `excavators: { habMine: 1 }`.

**Implementation.** `excludes: ['detect']` and its mirror on each pair; the research action refuses a tech
whose `excludes` intersects `p.tech`. Show the locked node greyed with a lock, never hidden — a choice you
cannot see is not a choice. Both halves cost the same. No respec in Level 1; if one is wanted later it is a
Hub purchase with a long cooldown, so do not write the exclusion data assuming permanence.

**Risks.** The one permanently regrettable change here, so the lock must be visible before it is taken.
Fixtures that assert a fully-researched `p.tech` become invalid. Check `invFreq` can no longer escape the
frequency floor in `tick()`.

---

## Fix 5 — Overflow instead of waste

**Problem.** `advance()` l.522: `col.buf[k] = min(d.caps[k], col.buf[k] + made)`. Past the cap, production is
discarded. Caps are `bufferBase: 200` + `bufferPerStorage: 300`, so an early colony fills in a couple of hours
and then earns nothing. The reward goes to whoever checks in most often and Storage buys a longer leash.

**Design.** Excess goes to the stockpile at `overflowKeep` (0.6). Inside the cap, collecting by hand is still
100%. Storage becomes an economic upgrade: more of your production arrives untaxed. Rares keep their tighter
cap.

**Implementation.** `CFG.overflowKeep: 0.6`, `CFG.overflowRares: false` (`overflowKeep: 0` is the rollback).
In `advance()`, route the remainder to `world.players[col.owner].res[k]` **after** the contract deduction — the
buyer paid for production, not attendance. Track `col.overflowed[k]` for the UI, reset on collect. Re-word the
Storage description from holding more to wasting less.

**Risks.** A direct economy buff to everyone: do not raise building costs in the same stage or you cannot tell
which change did what. `economy-test.js` expectations are recomputed, not loosened. Run overflow **before**
`resolveInvasion` steals from the wallet, or raiders appear to take resources the player never saw.

---

## Fix 6 — Crop risk windows

**Problem.** Yield per plot rises monotonically with grow time and a harvest waits forever, so the dominant
play is to plant the longest unlocked crop before logging off. No agronomy, only a schedule.

**Design.** A ripe crop spoils if left standing. Each `CROPS` entry gets a `window`, scaling with grow time but
not proportionally.

| Crop | Grows | Window |
|---|---|---|
| Space Carrots | 5 min | 2 h |
| Moonberries | 15 min | 3 h |
| Starfruit / Galaxy Corn | 30-60 min | 4 h |
| Cosmic Wheat | 2 h | 5 h |
| Crystal Flowers | 3 h | 6 h |
| Glow Mushrooms | 4 h | 6 h |
| Nebula Melons | 5 h | 6 h |

**Implementation.** Spoiling is derivable from `ready + window * 60000`, so nothing new is stored and the lazy
settle holds. `settle()` clears spoiled plots with **one** summary log line, not one per plot. `tick()` warns
at `ready + window / 2` — that warning is the mechanic's teacher and matters more than the rule. The
Auto-Replanter gains auto-harvest and costs more: it is the answer to this fix.

**Risks.** Destroying a harvest while the player was offline is the most resented thing in this plan. The
half-window warning and auto-harvest are load-bearing — ship all three together. `shelter` (Fix 2) should
harvest rather than trample when the Auto-Replanter is installed.

---

## Fix 7 — Industry against habitability

**Problem.** `derive()` builds habitability from six capped factors and every building contributes zero or
positive. Nothing competes, so the optimal build order is fixed, identical for everyone and solvable on paper.

**Design.** Industry costs habitability: `mine` `env: -2`/level, `solar` `env: -1`/level, `spaceport`
`env: -3`. The offsets already exist and become purchases with a purpose. A mining world runs at Settled and
out-produces everyone; a garden world takes the 40% bonus on a smaller base. Clean Extraction is the escape
hatch, bought with the player's one mining capstone.

**Implementation.** `derive()` already sums `d.hab` per level — no logic change, but check the clamp does not
stop a negative total going below zero. `mods()` gains `habMine`. Verify no **defensive** building is gated
behind a tier an industrial colony can no longer reach; if the Environment Shield at tier 2 becomes
unreachable for the colonies Rust Reavers favour, lower its gate to tier 1. Show negative contributors in the
habitability breakdown, named — players need to see the mine is what holds them at Rough.

**Migration.** The only retroactive nerf in the plan. On migration, affected colonies get `habGrace` 72 h out,
during which the old tier still applies for slots and production; announce it in galaxy news. A slot over the
limit is never demolished — it stays and blocks new construction until the colony is back in tier.

**Risks.** Feedback loop: lower tier → smaller bonus and fewer slots → harder to recover. Verify a maximally
industrial colony still clears tier 0 with the standard offsets. Interacts with Blight Spores (Fix 3), whose
attack scales with habitability: together, garden worlds get hit harder and industrial worlds more often.
`civ-test.js` habitability fixtures are the largest rewrite in the plan.

---

## Fix 8 — Give Bubbles weight

**Problem.** A won raid pays at most 40 Bubbles and the Hub shop is cosmetic. The headline reward for the
hardest content buys hats.

| Sink | Cost | Effect |
|---|---|---|
| Emergency Shield | 120 | Cancels one incoming raid, once per colony per day, only during the warning |
| Rush repair | 2 / hull point | Instant repair of a docked ship |
| Project pledge | any | Converts to megaproject points (Fix 10) |

**Implementation.** `BUBBLE_SINKS` catalog beside `COSMETICS` so Level 2 sinks are data; the Hub shop gains a
tab, not new layout code. API `civ.spend { sink, planet?, ship? }`. Bubbles live in the chat account, not
`world.json` — **debit through the same single path as `award()`'s counterpart**, or the two drift. Emergency
Shield sets `inv.cancelled`; `resolveDue()` skips it and posts galaxy news, so friends flying over are told.
Roughly double raid Bubble payouts — the cap of 40 was set when they bought nothing.

**Risks.** The only place in this plan where a bug touches non-game state: one debit function, and an
`economy-test.js` check that no path drives a balance negative. If a rich player becomes effectively
unraidable, move the shield to a resource cost and leave Bubbles on repairs and pledges.

---

## Fix 9 — Connect the pet to the colonies

**Problem.** `pet.js` is a complete simulation sharing exactly two things with Star Colonies: Bubbles and a
statue.

**Design.** The pet is posted to one colony and does a small job there.

| Pet state | Effect at its posted colony |
|---|---|
| Egg or sick | Nothing |
| Baby | +2 habitability (infra) |
| Child | +2 hab, +5% crop yield |
| Teen | +3 hab, +10% crop yield |
| Adult — Scruffy | +3 hab, +10% crop yield |
| Adult — Cheery | +4 hab, +15% crop yield, raid warnings 10 min earlier |
| Adult — Radiant | +5 hab, +20% crop yield, raid warnings 20 min earlier |

The warning bonus is the one that will be felt, because Fix 2 made the window valuable.

**Implementation.** `p.petAt` defaults to `p.home`; API `civ.petpost { planet }` with a few hours' cooldown.
**`civ.js` must not import `pet.js`** — the server passes a `{ stage, form, sick }` snapshot in. That keeps
`pet-sim-test.js` green, which is the proof the coupling is clean. The warning bonus applies in
`spawnInvasion()` when setting `hitAt`, not at read time. Reverse direction so traffic is not one-way: a
Thriving colony produces a daily treat that cancels one care mistake.

**Risks.** A pet whose neglect now damages a colony turns a toy into an obligation. The warning bonus is a
ceiling, never a penalty on the petless, and the treat should be generous.

---

## Fix 10 — The galaxy megaproject

**Problem.** 30 techs, level 5, 16 slots, 9 systems: a finite ladder with nothing past it. The two co-op
events are the right shape but last hours. Trading and gifts are bilateral — nothing is ever *ours*.

| Project | Stages | On completion, for everyone |
|---|---|---|
| Galactic Beacon Network | 3 | Raid warnings 15 min earlier, galaxy-wide |
| Deep-Space Relay | 4 | Travel 20% faster; the Star Map shows raids on friends' colonies |
| The Great Orbital Ring | 5 | +1 colony cap for every player |
| *(Level 2 slot)* | — | New systems, a resource tier, a faction-specific defense grid |

**Implementation.** `PROJECTS` catalog plus `world.project = { id, stage, given, by }` — one catalog and one
state object, so a Level 2 project is a data addition. API `civ.pledge { res, amount }`; reuse `EV_POINTS` for
weighting so rares count properly. Stage rewards go into `world.perks`, a flat list of effect keys read by
`mods()` as a base layer, so a project benefit and a tech benefit compose without special cases.

**Balance.** Size stages against the server, not the player, but make the first one completable by one active
player in a week so it stays alive when only Joey is playing. Scale later stages by `activePlayers().length`,
as `startEvent()` already does.

**Risks.** A project stalled at 60% is worse than no project: small stages, a visible board, no decay. Largest
build in the plan — do the catalog, state, pledge action and board; leave per-stage art for a follow-up.

---

## Level 2 headroom

Level 1 is finished correctly only if Level 2 can be added without reopening any function above. The test is
the same for each: **can a new thing be added as a catalog entry alone?**

| Level 2 content | Plugs into | What Level 1 must leave behind |
|---|---|---|
| New enemy faction | `FACTIONS` + `profile`, `counters`, `counterHint`, `immuneOn` | Every profile key a lookup in `defensePower()`, never a name branch |
| New resource | `RES`, `MINE` rate, `EV_POINTS` weight | `rareBufferFactor` and `overflowKeep` read `RES[k].rare`, not a hardcoded list |
| New building | `BUILD` + `hab`, `power`, `crew`, `tier` | `derive()` already sums generically |
| New tech | `TECH` + `b`, `t`, `req`, `eff` | Every `eff` key summed in `mods()`; counter-techs use the `vsFaction` map |
| New branch | `BRANCHES` + 5 techs + a capstone pair | The research UI lays branches out from the catalog, not six fixed columns |
| New goal | `QUESTS` + `id`, `reward`, `test` | `test` takes the player, so any new stat is testable once `st(p)` tracks it |
| New preparation | `PREPS` | One dispatch in `civ.prep`, lasting effects via `prepOn(planet)` |
| New megaproject | `PROJECTS` | Rewards as `world.perks` effect keys read by `mods()` |
| New crop | `CROPS` + `window` | Spoiling derived, never stored |
| New planet type | `PTYPES` | Already generic |
| New systems | `CFG.systems` | A `world.v` migration that **appends**, never regenerates (planet ids are referenced everywhere) |
| New pet form | `pet.js` `FORMS` + a row in Fix 9's table | A default for unknown forms |

**Four rules that keep the seams open.**
1. **Nothing named in a conditional.** `if (faction === 'robot')` breaks Level 2. Put the decision on the
   catalog entry. This is the most important rule here.
2. **Effects compose by summation, never replacement.** Anything that *sets* a value forecloses stacking a
   Level 2 source on it.
3. **New state gets a default, not a migration, where possible.** `inv.alert`, `inv.prep`, `col.overflowed`,
   `p.petAt` all read through `||`. Reserve real migrations for structural change.
4. **Every catalog entry carries its own player-facing text.** A faction shipped without its `counterHint` is
   invisible content.

**One known limitation:** the capstone pairs assume six branches. Check the research screen against seven
before the first Level 2 branch ships.

---

## Migration

`world.json` is live. Every stage loads it without error and without a visible reset. `world.v` bumps per
stage; migrations are **append-only**.

| Stage | Stored change | Migration |
|---|---|---|
| Fix 1 | `inv.alert` | none, defaults false |
| Fix 2 | `inv.prep`, `inv.prepAt`, `col.prodPauseUntil` | none |
| Fix 3 | — | — |
| Fix 4 | — | `p.tech` may hold both halves of a new pair: grandfather, never revoke |
| Fix 5 | `col.overflowed` | none |
| Fix 6 | — | plots already ripe get a full window **from the migration moment**, or everything spoils at once |
| Fix 7 | — | habitability recomputes; `habGrace` 72 h (above) |
| Fix 8 | `col.shieldUsed` | none |
| Fix 9 | `p.petAt` | defaults to `p.home` |
| Fix 10 | `world.project`, `world.perks` | created empty |

Back up `%APPDATA%\AeroChat` before **every** install in this plan, not just the risky-looking ones.

---

## Tests

Per `DEVELOPING.md`: one node test and one screen test per feature, both added to `tests/run.js`.

| Suite | Touched by | Work |
|---|---|---|
| `civ-test.js` | 5, 6, 7 | Habitability and tier fixtures recomputed; buffer-cap checks become overflow checks; plot spoiling |
| `civ34-test.js` | 1, 2, 3, 4 | Active-gate and mercy checks rewritten to alert + absent-building; defense totals per faction; exclusivity |
| `civ56-test.js` | 3, 8, 10 | Defense totals; Bubble debits; pledging and stage completion |
| `economy-test.js` | 5, 8 | Totals recomputed from the overflow rule; no path drives a Bubble balance negative |
| `pet-sim-test.js` | 9 | Must stay green — that is the proof the coupling is clean |
| `ui-civ*`, `ui-civtut` | all | New tutorial steps for preparations and the project tab |

**New:** `civ-raid-test.js` (every faction × every plausible build; composed defense never below 40% of raw,
nothing unwinnable — written to iterate `FACTIONS`, so it guards every Level 2 faction too),
`civ-migrate-test.js` (a trimmed real `world.json` in `tests/fixtures/` at each prior version),
`civ-project-test.js` (pledging, weighting, stage completion, perks surviving a reload).

A suite that still passes after a behaviour change means the change did not land.

---

## Tuning dials and rollback

No code is reverted; a value is changed and the server restarts.

| Fix | Dial | Off | Start at |
|---|---|---|---|
| 1 | `alertDefenseBonus` (+ restore `invasionActiveDays`) | 0 | 0.3, `invasionHours: 14` |
| 2 | `PREPS` entries | empty catalog | all three |
| 3 | `profile` per faction | `{}` | as tabled |
| 4 | `excludes` | absent | 6 pairs |
| 5 | `overflowKeep` | 0 | 0.6 |
| 6 | `window` | very large | as tabled |
| 7 | mine/solar/spaceport `hab.env` | 0 | -2 / -1 / -3 |
| 8 | `BUBBLE_SINKS` | empty catalog | shield 120 |
| 9 | the bonus table | zeroes | as tabled |
| 10 | `world.project` | null | Beacon Network |

**What to watch after each stage.** The report cards in the Log tab are the instrument — defense, severity,
losses, helpers per raid. A run of severities above 0.6 means raids are too strong; a run of wins with no ship
damage means they are decoration. For the economy fixes, watch whether anybody still clicks Collect.
