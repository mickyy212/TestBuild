// civ.js: "Star Colonies", the galaxy survival game inside AeroChat.
// Everything here runs on the server: the page only shows results and asks for actions.
// Timers use the server clock and are worked out lazily ("settled") whenever a colony or
// player is read or changed, so nothing depends on anyone being online or on browser timers.
// All tuning numbers are in CFG and the catalogs below.
'use strict';
const fs = require('fs');
const path = require('path');

// ===================== tuning =====================
const CFG = {
  speed: 1,                 // 2 = every timer runs twice as fast (handy for testing)
  homeMetalRich: 2,         // [1] a home world's metal is at least this rich (homes only)
  startRes: { food: 120, energy: 60, metal: 160, minerals: 110, crystal: 10, money: 100 },
  basePop: 4,               // the landing pod's room before any domes
  startPop: 4,
  popGrowthPerHour: 3,      // at habitability 50; scales with habitability
  maxLevel: 5,
  costGrowth: 1.7,          // each building level costs this much more
  timeGrowth: 1.8,          // and takes this much longer
  builders: 1,              // constructions at once per colony
  bufferBase: 200,          // how much a colony holds before you collect
  bufferPerStorage: 300,    // per Resource Storage level
  rareBufferFactor: 0.2,    // rare resources hold this fraction of that
  powerPerGenerator: 6,     // power per generator level
  energyPerGenerator: 10,   // Energy per hour per generator level
  demolishRefund: 0.25,
  // money
  taxPerColonist: 0.5,      // Money per colonist per hour (times the tier bonus)
  marketPerLevel: 6,        // Trade Market Money per hour per level, +5% per colonist
  rushPerMin: 2,            // Money to finish a construction right now, per minute left
  rushMin: 5,               // the cheapest rush
  rushSci34: 2,             // stage 34: a construction can also be finished with Science, this many Science for each Money the rush would cost (60 Science a minute), so Science left after the research tree has a use
  rushPerMin24: 30, rushMin24: 100, // [rushPerMin, rushMin] from stage 24 (2026-12-18): rushing was nearly free next to a day's Money
  repairMoneyPerHp: 0.5,    // Money per health point for an instant repair paid in Money
  // visits (stage C): walking your president around a friend's colony. Flavour + a tiny reward, never harms anyone.
  visit: { greetShare: 0.1, greetHours: 1, greetMin: 100, greetMax: 1000, greetEveryH: 24, hostMoney: 5 }, // before stage 24: greetShare of the hourly Money, once per president per day. // greet = the Handshake button next to the owner's president: that president's Money income for greetHours (new money, not taken from them), between greetMin and greetMax, once per president every greetEveryH hours
  // tourist ships (stage D): a Tourist Liner takes some colonists on holiday to a friend's colony. Fares for the sender, spending for the host.
  tour: { seats: 6, keepHome: 2, stayMin: 20, farePer: 3, spendPer: 5, tierBonus: 0.25, paidTrips: 4, hostDailyCap: 150 },
  // moving (stage 28): a shuttle takes one family, kids and all, or up to 6 grown-ups to another of your own colonies. Each grown-up costs
  // `money` Money or `hours` of your Money per hour, whichever is more, and `food` Food for the trip; a kid costs kidShare of that.
  // Grown-ups are worth it: a baby takes 12 hours to start work. The colony they leave keeps `keep` colonists, a grown-up among them.
  move: { money: 75, hours: 0.5, food: 20, kidShare: 0.5, seats: 6, keep: 2, atOnce: 2, spd: 6, boardMin: 3 },
  // president outfits (stage B): Money price of each style; 0 = free. Colours and hair are always free.
  presPrices: {
    suit: [0, 0, 40, 70, 150, 50, 100, 90],   // office suit, jumpsuit, tuxedo, space suit, royal robe, lab coat, admiral uniform, gala dress
    hat: [0, 0, 40, 25, 150, 80, 60, 20],     // none, cap, top hat, beret, crown, space helmet, captain hat, party hat
    acc: [0, 30, 50, 90, 35, 25],             // nothing, sash, medal, cape, sunglasses, briefcase
  },
  tiers: [
    { min: 0, name: 'Rough', slots: 6, bonus: 0, emoji: '🌱' },
    { min: 40, name: 'Settled', slots: 9, bonus: 0.10, emoji: '🏘️' },
    { min: 65, name: 'Thriving', slots: 12, bonus: 0.25, emoji: '🌈' },
    { min: 85, name: 'Paradise', slots: 16, bonus: 0.40, emoji: '✨' },
  ],
  habCaps: { housing: 20, food: 20, energy: 10, env: 32, tech: 12, infra: 20, pet: 5, industry: 0 },
  systems: 9,
  planetsPerSystem: 4,      // frontier planets per system (unexplored at first)
  homesPerSystem: 3,
  logMax: 40,
  reportsMax: 15,
  // ships & missions
  baseColonies: 2,          // colonies you can own before research adds more
  fleetBase: 3,             // ship slots before Spaceports
  fleetPerSpaceport: 2,     // per Spaceport level
  exploreRange: 650,        // map units an explorer can reach without Deep-Space Charts
  travelBaseMin: 2,         // every trip takes at least this long
  travelUnit: 8,            // map units per minute per point of speed
  repairDockedPerHour: 0.25,// of max health, at a colony with a Spaceport (a tenth of that elsewhere)
  repairCostPerHp: 1,       // Metal per health point for an instant repair
  shipUpgradeGrowth: 1.6,
  // aliens
  invasionHours: 14,        // average hours between invasions on one eligible colony
  invasionMinDev: 8,        // colonies need this much development (sum of building levels)
  invasionGraceHours: 3,    // new colonies are left alone this long
  invasionCooldownHours: 6, // and get this long of peace after a battle
  invasionWarnMin: 45,      // warning before the aliens arrive
  invasionActiveDays: 3,    // who counts as active for galaxy events and project goals (raids no longer use it)
  baseColonyDefense: 20,
  raidPerLevel: 0.02, raidPerLevelSq: 0.0008, // raid strength = base x (1 + a x levels + b x levels squared): gentle on small colonies, hard on big ones
  turretDefense: 15,
  shieldDefense: 20,        // per Environment Shield level
  // raids (Stage 4: survival rules)
  newPlayerShieldHours: 48, // a brand-new player's colonies are never raided this long
  mercyHours: 12,           // owner not seen this long: raid damage halved and the colony can't be wiped out
  wipeSeverity: 0.6,        // an undefended raid at least this one-sided destroys a (non-home) colony
  raidPopLoss: [0.1, 0.4],  // colonists lost: base + severity × extra
  raidBuildingHits: 4,      // up to this many building levels knocked out (scaled by severity)
  raidStealCap: [100, 4],   // stolen per resource: up to a + b × strength
  raidWalletShare: 0.25,    // of the owner's stockpile that's in reach
  // --- the ultralight update (ULTRALIGHT-UPDATE.md). It goes live in stages: the rules of later stages are off, and their buttons hidden. ---
  // 1 look only, 2 raids, 3 factions, 4 farming, 5 choices, 6 Bubbles and pet, 7 projects, 8 war economy. 9 and 10 are reserved (stagesOff).
  // 11 to 14 are the weeks of month 1 (MONTH): 11 ranks, goals and standing orders, 12 elite raids, 13 colony roles, 14 the Hive Ark. See on(). Tests can override it with AEROCHAT_LIGHT_STAGE.
  // 26 is the rest of Hybrid (ULTRALIGHT-UPDATE.md, stage 26): Research Labs, stages 9 and 10 (built before 11, switched on with 26: lateStages)
  // and The long climb. Lowering lightStage to 25 switches all of it off again.
  // 27 is citizen lives: families, homes, births and kids (CITIZEN-LIVES.md). Lowering lightStage to 26 switches it off.
  // 28 is moving people between your own colonies, for Money and Food (CITIZEN-MOVE.md). Lowering lightStage to 27 switches it off.
  // 29 is buying any amount at the Galaxy Market, the way stage 25 sells any amount (MARKET-BUY-ANY.md). Lowering lightStage to 28 switches it off.
  // 30 gives colonies 12 hours without Food before anybody starves, instead of 2 (HUNGER-GRACE.md; 24 until 2026-12-19). Lowering lightStage to 29 switches it off.
  // 31 pays every stake in another player's business its part of the cut and the perk, in proportion to its size, instead of only from 25,000 Money (STAGE-31-PLAN.md). Lowering lightStage to 30 switches it off.
  // 32 is the late game: every business makes a material, building levels 6 to 10 with a daily upkeep, a Wonder for each planet type and ship levels 6 and 7 (STAGE-32-LATE-GAME.md). Lowering lightStage to 31 switches it off.
  // 34 is a small buff to backing other players' businesses: a bigger cut and daily pay for every stake, and a Backer's bonus that lifts your own business's takings for each other player's business you back (STAGE-34-PLAN.md). Lowering lightStage to 32 switches it off. Stage 33 (the chat layout) has no game switch.
  // 36 shows the owner of a business who holds shares in it (holdersOf). Display only: no rule changes. Lowering lightStage to 35 hides it.
  // 37 gives every player's business exactly 100 shares, each paying its holder (the owner too) Money every day (BLOCK-3.md). Lowering lightStage to 36 switches it off.
  lightStage: Number(process.env.AEROCHAT_LIGHT_STAGE) || 37,
  stagesOff: [],            // never on, whatever lightStage says
  lateStages: { 9: 26, 10: 26 }, // these stages only switch on at this lightStage
  before: { invasionHours: 8, invasionCooldownHours: 4, raidBubbles: [10, 5, 40], helperBubbles: 10 }, // the old numbers, until their stage starts
  // Every rule has a dial here; the value in brackets switches it off.
  absentCooldownHours: 48,  // a colony whose owner is away (mercyHours) is raided at most this often, and never loses buildings
  absentMaxDays: 14,        // away longer than this: left alone
  alertDefenseBonus: 0.3,   // [0] Garrison Alert: the owner was in the game during the warning
  prepDivertBonus: 0.5,     // Divert Power: extra colony defense
  prepShelterMin: 30,       // Shelter: growing crops fall this far behind
  defenseFloor: 0.6,        // a faction's profile can never cut colony defense below this share
  overflowKeep: 0.6,        // [0] production past a full buffer: this share goes to the stockpile (never rares)
  offlineHours: 24,         // overflow and the Auto-Replanter's own harvests stop this long after the owner was last here
  wiltYield: 0.5,           // [1] what's left of a harvest after its window
  industryHab: { mine: 1, spaceport: 1 }, // [{}] habitability each level costs
  industryGraceHours: 72,   // colonies from before the update don't pay that at first
  shieldBubbles: 120,       // Emergency Shield: cancels one incoming raid, once per colony per day
  repairBubblesPerHp: 0.5,  // Bubbles per health point for an instant repair
  raidBubbles: [20, 2.5, 80], // Bubbles for a won raid: base + strength / b, at most c
  helperBubbles: 20,
  pet: { baby: { hab: 2 }, child: { hab: 2, crop: 0.05 }, teen: { hab: 3, crop: 0.1 }, scruffy: { hab: 3, crop: 0.1 }, cheery: { hab: 4, crop: 0.15, warnMin: 10 }, radiant: { hab: 5, crop: 0.2, warnMin: 20 } },
  petMoveHours: 3,          // how often the pet can change colony
  bubblePoints: 10,         // galaxy project points per Bubble
  projectDayPoints: 2500,   // [Infinity] project points one player can give per day, Bubbles included
  projectWeight: { food: 0.25, energy: 0.25 }, // [{}] these count for less in a project (the Lantern drive keeps EV_POINTS)
  ammoDefenseBonus: 0.2,    // raid supplies: Turret ammo, added to the other colony defense bonuses
  platingPower: 0.15,       // Hull plating: ships here fight this much better…
  platingDamage: 0.5,       // …and take this share of the damage
  partialLoss: 0.5,         // a raid in waves where at least one wave was held: losses are cut to this share
  mealPerColonist: 0.3,     // [0] Food per colonist per hour
  mealReserve: 50,          // colonists never eat the last of it, so there is always some for seeds
  mealTier: [1, 3, 8, 15],  // [[1, 1, 1, 1]] how much more they eat in a Rough, Settled, Thriving, Paradise colony
  mealBonus: 0.15,          // production of a well fed colony
  foodCap: 3000, foodCapPerStorage: 1500, // [Infinity] harvests fill a player's food up to this (+ per Resource Storage level, all colonies). Nothing already owned is ever lost
  mealGrowth: 0.25,         // and how much faster colonists move in. Running out only ends the bonus
  nestHours: 6,             // [0] how long a raider nest stays in the open after a raid
  nestHealth: 1.5,          // × the strength of the raid that gave it away
  nestCrew: [0.4, 0.1],     // [[1, 0]] a nest's health for few players: × (a + b × active players), at most 1
  nestLoot: 1.5,            // × the reward of a won raid, shared by damage
  wreckHours: 3,            // how long the wreck of a nest can be salvaged
  wreckMetal: 4, wreckTitanium: 0.1, // per point of nest health
  // month 1, stage 11
  softRaid: 0.5, softLevels: 50, // [1] raids on a small player start at this share of their strength and grow to all of it at this many building levels (all colonies)
  lateRaid: 0.25, lateFrom: 60, lateFull: 160, // [0] raids on a big player are up to this much stronger: from lateFrom levels, all of it at lateFull
  orderMatch: 0.5, orderOther: 0.15, // a standing order's colony defense bonus: against the aliens it is made for, and against the others
  toughOdds: 60,            // a tough win: the chance to hold was this or lower when the alarm went
  awayReportHours: 1,       // away at least this long: raids you missed are told in one report
  weekDays: 7,              // how long a week of the month lasts
  // month 1, stage 12: elite raids
  eliteHours: 12, eliteMax: 4, eliteStart: 2, // a new chance every so many hours, up to this many saved, and what week 2 starts with
  eliteMins: 5,             // from the start to the fight
  eliteShips: 8,            // ships you can send. Without a limit the whole fleet is always the answer
  eliteBase: 75, eliteTwo: 1.25, // strength: like a raid of this base on your most developed colony; level II is this much stronger
  elitePlan: 0.6,           // what a battle plan adds to its side
  eliteDig: 0.5, eliteDigAll: 0.1, // the plan Dig in takes away this share of the twist, and adds this to both sides
  eliteHurt: 0.25,          // the most health a ship can lose, of its full health. Never destroyed
  eliteLoot: 0.5, eliteBubbles: 20, // of what a normal raid this strong would leave behind
  // month 1, stage 13: colony roles and their packs
  roleMore: 0.25, roleLess: 0.25, // what a role adds to its own work, and takes from the rest
  roleDef: 0.3,             // a fortress: extra colony defense, added to the other bonuses
  roleFoe: 0.25,            // how much harder the aliens that a role is weak against hit
  roleDraw: 1 / 3,          // the share of the raids meant for the owner's other colonies that a fortress draws to itself
  roleHours: 48, roleHoursCommander: 24, // after choosing a role, the next one has to wait this long
  roleSettleHours: 12,      // a colony that changes its role is all-round for this long
  packHours: 12, packMax: 3, packKeep: 3, // a pack every so many hours, up to this many of a kind, and only while the owner has this many times its price
  packPower: 0.15,          // what a pack adds to its side in one raid
  packBelow: 90,            // a standing order uses packs when the chance to hold is lower than this
  // month 1, stage 14: the Hive Ark, a boss for the whole galaxy over several days
  arkShields: 3,            // shields to break, each led by one kind of alien
  arkShieldHours: 24,       // a new shield goes up at the earliest this long after the last one did: one shield a day at most
  arkHealth: 2.5,           // a shield's health: × the strike power of every fleet of the players active in the last arkActiveDays
  arkActiveDays: 2,
  arkFloor: 200,            // a shield never has less health than this
  arkCounter: 1.5,          // ships that counter the shield's aliens hit this much harder
  arkStrikeHours: 8,        // each ship can strike once in so many hours
  arkAwayMin: 90,           // ships that strike are away this long, so they can't guard a colony
  arkHurt: [0.15, 0.15],    // ships come home hurt by this share of their health, plus up to the second number (never destroyed)
  arkPackShips: 2,          // a pack sent to the Ark is worth the strike of this many of your average fighting ships
  arkPackFloor: 20,         // the worth of an average ship when you have none
  arkPackMax: 3,            // supplies, and repairs, each player can send per shield
  arkFood: 1000, arkMetal: 2000, // what a supply or a repair costs without a pack (twice a pack's price)
  arkAutoKeep: 1,           // sending packs by themselves keeps this many of each kind for raids
  arkNextDays: 3,           // a new Ark comes this long after the last one fell
  arkHeroShare: 0.25,       // the Hero rank needs this share of one player's share of the Ark
  arkBubbles: [50, 300, 150], // Bubbles for helping: at least, at most, and for exactly an average helper's share
  monChunk: { metal: 10000, money: 10000 }, // one gift to the monument
  monFirst: 40000, monStep: 1.5, // its first tier needs this many points (metal + money), every next tier this many times more
  monStatue: 40000,         // points given before your colony gets the Monument Flag
  // stage 15: after week 4 a new patrol week every week, for as long as people play. Goals stay open like all goals
  // stage 18: know your enemy. Normal raids grow stronger from week 3 of your own month, a standing order counts more against the aliens it is made for
  // and nothing against the rest, elite raids show a scout report instead of each plan's odds, and a lost elite raid pushes your next chance back.
  raidSq18: 0.001,          // [raidPerLevelSq] normal raids only (elite raids keep raidPerLevelSq)
  raidWeek18: 3,            // [1] the week of your month in which the stronger raids start
  orderMatch18: 0.9, orderOther18: 0, // [orderMatch, orderOther] a standing order's colony defense bonus: against the aliens it is made for, and against the others
  eliteTough: 45, eliteEasy: 75, // the scout's rating, from the best plan's chance to hold: tough below eliteTough, easy from eliteEasy, even between
  eliteLossHours: 18,       // [0] a lost elite raid pushes your next chance back this long
  reasonGap: 10,            // a lost fight blames a choice when the right one would have given at least this many more points to hold
  reasonCut: 0.2,           // or the aliens' profile, when it cut at least this share of your defense
  reasonLuck: 60,           // bad luck: the chance to hold was at least this
  // stage 19: a safety net and Money for defense. A colony that loses a raid outright gets time to recover, and Money can hire guards for one raid,
  // by hand during a warning or as an optional standing purchase that only works while you're away.
  lossShieldHours: 20,      // [0] no new raid on a colony for this long after a raid it lost outright (not partly held)
  guardsBonus: 0.12,        // Hired guards: added to the colony defense bonuses for one raid
  guardsMoney: 6,           // their price: Money per point of raid strength
  guardsBelow: 95,          // the standing purchase only hires them when the chance to hold is below this
  guardsPerDay: 2,          // and at most this many times a day per player
  patrolBubbles: { easy: 30, hard: 60, heroic: 120 },
  // stage 16: the Galaxy Market. Money buys one lot of a resource at a time: [amount, price in Money, lots a day].
  // Prices are set against what a typical player earns (about 16,000 Money a day from day 14, see ULTRALIGHT-UPDATE.md)
  // Crystal and Titanium are left out on purpose: in the sim even 1 lot a day of either let casual players win 3.5 to 4 more normal raids in 100
  // from day 15 (the limit is 2). Prices for them, if ever wanted: crystal [200, 1600, 2], titanium [100, 1300, 3]
  market: { metal: [1000, 800, 5], food: [1000, 1000, 3], energy: [1000, 1500, 3], minerals: [1000, 2500, 2], science: [500, 2500, 2],
    quantum: [20, 1800, 2], alientech: [2, 5000, 1] },
  marketDays: 3,            // lots you didn't use pile up to this many days' worth, so nobody has to come every day
  marketSell: 0.4,          // selling a lot gives this share of its price back, always less than buying, so nothing loops
  // stage 17: the Galaxy Exchange, a light Star Colonies port of the Whiterun Exchange mini game (whiterun-reference/ on main).
  // Businesses never touch fleets or defenses: only Money and metal go in, only Money comes out.
  bizCost: { money: 20000, metal: 10000 }, // to start a business
  bizPerColony: 3, bizMax: 4, // businesses per colony, and per player
  bizTier31: 2, bizLow31: 0.6, // stage 31: one business of yours per colony, opened only in a Thriving colony or better (tier 2). Below that it keeps running on this share of its takings
  bizTake: 1500,            // Money a day to the owner at share price 100 (scaled by price / 100), also while away. None while bust
  bizStart: 100,            // a new business's share price
  bizMove: 0.03,            // the daily move, up to this much up or down. It's rolled a day ahead: that's what rumours hear
  bizRaidWin: 0.01, bizRaidLoss: 0.04, // the colony won / lost a normal raid that day
  bizMin: 20, bizTop: 500,  // share prices stay between these
  bizSell: 0.97, bizSellBoom: 0.98, // selling pays this share of the price; in a Booming colony the second
  bizCap: 150000,           // Money's worth of shares one player can hold in one colony (businesses and colony ticker together)
  bizTiers: [10000, 25000, 50000], bizTierOff: [0.02, 0.035, 0.05], // stakes in one business: Backer, Partner, Co-owner, and their discount on its shares
  bizDividend: 0.025, bizDividendDays: 7, // every 7 days, this share of what your business shares are worth (colony tickers pay none)
  bizBoom: [0.05, 0.03, 3], bizBust: [0.04, 0.05, 2], // [chance a day per colony, move a day, days]
  bizStatus: [88, 125],     // colony ticker under the first: Slow; at or over the second: Booming
  bizBroke: 35,             // at or under this price a business goes bust: no trading, no dividends, no takings
  bizRescue: { money: 12000 }, bizRescueDays: 3, bizRescuePrice: 70, bizRescueBonus: 14, bizRescueLock: 30, // its cost; help lands after; price then; days of double dividends; days you can't sell there
  bizSelfDays: 10, bizSelfPrice: 50, // nobody rescues it: it pulls through by itself after this many days, at this price
  bizTalks: 3, bizSavvy: 15, bizSavvyTiers: [25, 50, 65, 75, 90], bizTruth: [0.6, 0.75, 0.85, 0.9, 0.94, 0.97], // rumours a day, Savvy to start, its tiers, and how often rumours are true at each
  bizRoundCost: 500, bizRound: 3, // a round for the spaceport bar, once a day: this much Savvy and one more rumour
  bizPaper: 300,            // The Orbit Ledger, one day's paper
  // stage 20: Money runs the economy. The Exchange becomes a living market, the Whiterun engine scaled to this game: traders with their own style,
  // purse and shares live on every market planet, and their buying and selling (and the players') moves the prices. Lists of three go by how wild
  // a planet is: calm, middle, frontier. Tuned in STAGE-20-MONEY-PLAN.md
  mkHours: 4, mkCatch: 360, // a market day is this many real hours; after a long stop at most this many are caught up
  mkNoise: [0.0126, 0.0168, 0.0224], mkGrow: 0.002, mkGrowTop: 300, mkPull: 0.03, // a market day: random wobble, growth of a business's usual price (until this price), and the pull back to it
  mkImpact: [0.00049, 0.00063, 0.00084], mkPlayer: 0.6, // what buying or selling one share moves the price, and a player's trade as a share of that
  mkTraders: 14, mkPurse: [3000, 24500], mkFund: [100000, 60000, 35000], // traders per planet, their purses, and the planet's own big fund
  mkStory: [0.096, 0.12, 0.12], mkWide: 0.2, mkMoves: [0.85, 0.88, 1.12, 1.15, 1.2], mkWideMoves: [0.93, 0.95, 1.05], // news: chance a planet a market day, how much of it is planet-wide, its size
  mkShock: [0, 0.036, 0.12], // big frontier news: up 10 to 50%, or down 18 to 55%
  mkLead: 4, mkInsiders: 2, mkInsShare: 0.25, // news is fixed this many market days ahead (rumours hear it); in the last ones this share of the traders trade on it
  mkPanic: [0.035, 0.0385, 0.0455], mkRally: [0.0385, 0.049, 0.084], // a fall or rise over a week of market days that starts a panic or a rally
  mkRallyDays: [4, 8], mkRallyMove: 0.0112, mkHang: 14, mkGive: 0.9, mkCool: 7, mkRelief: 0.5, // a rally: days, its daily climb, how long and how much it gives back; rest between two; chance that a panic ends in a rally
  mkRival: 0.5, mkRivalMax: 0.15, // bad news for one business: the same kind elsewhere gains this share of it, at most this
  mkReach: [1, 1, 2, 2, 3, 4], // how many market days ahead rumours hear, by Savvy tier
  mkPorts: [['port1', 'Haven Port', 'HAVN', 'lush'], ['port2', 'Cinder Station', 'CNDR', 'volcanic'], ['port3', 'Frostrim', 'FROS', 'frozen']], // trading planets that nobody owns
  mkPortCap: [160000, 120000, 80000], mkCap: [20000, 50000, 100000, 160000], mkCapOwn: 2, // Money's worth of shares one player can hold: on a trading planet; on a colony by its tier, times this on your own (and more with business levels)
  bizGrow: 20000, bizGrowX: 1.5, bizGrowTake: 0.6, bizLevels: 5, // a business's next level: first cost, growth, what a level adds to the takings (share of level 1's), top level
  // business deals (owner, 2026-12-18): a new business takes over one of the AI businesses (it closes, its shareholders are paid out); once none are
  // left, a new one costs bizFoundX times as much, or you buy one: an offer the owner accepts, or a bidding war over one real day
  bizFoundX: 3, bizOfferDays: 7, bizBidHours: 24, bizBidMul: 2, bizBidBack: 0.5, bizBidCool: 7, // offers expire after; war length; the attacker needs this many times the owner's stake; the loser gets this back; days before the attacker can try again
  bizBack: 0.1, bizBackPer: 10000, bizBackMax: 0.5, // other players' shares add this to the owner's takings per this much Money, at most this
  bizCut: [0, 0, 0.1, 0.2], // Partners and Co-owners get this share of the takings on top, every day
  goodsStep: 0.06, goodsHome: 0.25, goodsTop: 1.5, goodsLow: 0.7, // Galaxy Market prices: a lot moves one by this / (1 + players), it drifts home by this a day, and stays between these
  goodsExtra: { crystal: [200, 1600, 1] }, // joins the Galaxy Market. Titanium stays out
  buildMoney: 0.5, buildMoneyFrom: 5, shipMoney: 0.3, shipMoneyFrom: 2, // Money in upgrades: share of the main cost for buildings from this level, share of the metal for ships from this level
  tripFirst: 50, tripGrow: 1.2, tripMax: 1500, // an exploring trip: the first is free, the second costs this, then it grows up to this
  // stage 25: exploring and settling take time, and the Market buys any amount
  surveyBase: 60, surveyFrom: 200, surveyPer: 1.2, // an exploring ship also surveys the planet: minutes, and this many more for every map unit beyond surveyFrom. A player's first trip is only the flight
  surveysAtOnce: 2,         // exploring trips one player can have out
  settleHours: [0, 0, 12, 24, 36], // a Colony Pod builds its landing site first, by how many colonies you have: the first pod lands right away. One pod at a time
  landCost: [0, 500, 5000, 20000, 50000, 100000], // founding a colony, by how many you have
  bizWarEvery: 7, bizWarDays: 3, bizWarChest: 100000, bizWarWin: 0.08, bizWarLose: 0.07, bizRally: 0.1, // price wars: every 7 days, 3 contests; each side's chest; winner and loser moves; the rhythm game's most
  // stage 24: every resource has a use, every choice is a real one, and a lost raid hurts (STAGE-24-PLAN.md). 21 to 23 are the art and pet stages: they have no rules here.
  // Lost raids. severity = how far the winning side was ahead, 0 to 1. Everything below grows with it
  raidSq24: 0.00095,        // [raidSq18] normal raids from week 3: warships that fit the enemy are worth more now, so the enemy is stronger
  mercy24: 24,              // [mercyHours] the owner not seen for this long: half the damage, and the colony can't be wiped out. A night or a workday away is no shelter
  wipeStrength: 200,        // a raid at least this strong is a high level raid: it can destroy a colony (never your home), also one with ships on guard...
  wipe24: 0.5,              // ...when it was at least this one-sided, and no wave was held
  lossLevels: [0.07, 0.45],  // [raidBuildingHits] building levels lost: these shares of all the colony's levels, the first always, the second x severity
  lossSteal: [300, 14],     // [raidStealCap] stolen per resource: up to a + b x strength
  fixHours: [8, 28],        // a colony that lost a raid is damaged for so many hours: the first always, the second x severity
  fixSlow: 0.5,             // what a damaged colony still makes. Nothing new can be built there either, until it is repaired
  prepOther: 0.2,           // Seal the stores and Shelter colonists: their extra colony defense (Divert power gives 50%)
  shelterHits: 0.5,         // Shelter colonists: this share of the building levels is lost. Seal the stores: nothing stolen, and the colony can't be destroyed
  fixCost: 20,              // Minerals, and as much Energy, per point of raid strength x (0.25 + severity): repairs everything at once
  // Deep research: six endless lines, one per branch, for after the tech tree. A level always takes this long, and costs this much more than the one before
  deepMins: 240, deepGrow: 1.22, deepAll: 1.04, // each line opens with the last research of its branch; the second growth counts the levels of all lines together
  // Money and businesses. What pays best: your own business, then shares in other players' businesses, then the trading planets
  techMoney: [0, 0, 0, 200, 800, 2500], // Money a research costs too, by its tier
  buildMoney24: 1,          // [buildMoney]
  buildMoneyFrom24: 3,      // [buildMoneyFrom] buildings cost Money too from this level
  buildRareFrom: 4, buildCrystal: 0.16, buildQuantum: 0.04, // top building levels need rares too: Crystal from this level, Quantum for the last one, as a share of the main cost
  fixMoney: 8,              // Money per point of raid strength in the repairs, like fixCost
  bizCost24: { money: 3000, metal: 3000 }, bizCostX: 2, // your first business; each next one costs this much more
  bizTake24: 2500, bizGrowX24: 1.35, bizBackMax24: 1, // [bizTake, bizGrowX, bizBackMax]
  bizNeed: [0, 0, 0, 0, 10000, 25000], // a business needs this much Money in shares from other players to reach this level (not when you're the only player)
  bizYield: 0.008,          // [0] what other players' shares in a player's business pay, every day, on top of the cut for Partners and Co-owners
  capOwn24: 0.25, capFriend24: 1.5, // [mkCapOwn, 1] the cap on shares: in your own businesses and colonies, and in another player’s
  // ships and buildings
  tenderAura: 0.15, tenderMax: 2, tenderGuard: 0.25, // a Shield Tender: what it adds to every fighting ship beside it, how many count, and the share of their damage it takes away
  cargoBiz: 0.05,           // a docked Cargo Ship (at most 3) adds this to the takings of your businesses there
  vaultPer: 0.03, vaultMax: 0.6, // a Resource Storage level, in any colony: this share of your stockpile is out of reach for raiders, up to this much
  waterPer: 0.03, waterMax: 0.3, waterRoom: 3, // a Water Purifier level: crops grow this much faster in its colony, up to this much, and it has room for so many more colonists
  labDef: 0.015, labDefMax: 0.2, // a Research Lab level: scientists study the raiders, this much more colony defense, up to this much
  perkPartner: [0, 0, 0.5, 0.75], perkMax: 0.4, // a Partner and a Co-owner get this share of a business's perk
  // stage 31: a stake's part grows smoothly with its Money's worth, along these points [worth, part], and stays at the last one above it. Every point of the old tiers is kept, so nobody gets less
  stakeCut31: [[0, 0], [50000, 0.2]],                 // [bizCut] the share of the owner's daily takings paid on top: 0.4% for every 1,000 Money, 10% at 25,000, 20% from 50,000
  // stage 32: the late game. Materials come only from businesses: the owner makes them, and every stake gets a part, along the stage 31 perk line
  matPer32: 100,            // a business makes 1 of its material for every this much Money it takes in a day (at least its level, none while it makes nothing)
  matOwn32: 0.6,            // the owner keeps this share of what the business makes
  matPart32: 1,             // a shareholder gets this x the stake's perk part (stakePerk31) of what the business makes, on top: 20% at 10,000 Money, 50% at 25,000, 75% from 50,000
  matSwap32: 0.25,          // and this share of the shareholder's Money cut is paid in that material instead
  top32: 10,                // building levels go up to this one; levels above maxLevel need materials and Money every day
  lvlMat32: 10,             // of each material a building's level needs: this x (level - maxLevel)
  upkeep32: 50,             // Money a day for every building level above maxLevel. Unpaid: those buildings work at maxLevel until the next payday that is paid
  topTime32: 1,             // a level above maxLevel takes this x the time of the top old level
  devTop32: 0.5,            // a level above maxLevel counts this much toward raid strength
  wonder32: { money: 30000, alloy: 60, cores: 60, luxury: 60, contracts: 60 }, wonderHours32: 72, wonderMoney32: 0.1, // a Wonder: its cost, its build time, and the extra Money every Wonder adds to its colony
  shipTop32: 7, shipMat32: { alloy: 30, cores: 20 }, // warships and Cargo Ships go up to this level; each level above maxLevel needs these materials x (level - maxLevel)
  // stage 34: backing other players pays more
  stakeCut34: [[0, 0], [50000, 0.25]], // [stakeCut31] 0.5% of the takings for every 1,000 Money, up to 25% from 50,000 (was 20%)
  bizYield34: 0.01,         // [bizYield] what a share in another player's business pays each full day, of its worth (was 0.8%)
  backFrom34: 5000,         // a stake of at least this Money's worth in another player's business counts for the Backer's bonus
  backBoost34: 0.02,        // the Backer's bonus: your own businesses take in this much more for each other player's business you back
  backBoostMax34: 0.1,      // up to this much (5 businesses)
  // stage 34: a business's CEO flies on a Tourist Liner to another player's colony and asks them to invest (STAGE-34-PLAN.md)
  ceo34: { share: 0.1, floor: 1000, stayH: 24, lockMaxH: 72, boostDays: 7, backerX: 2, ownerX: 1.5 }, // ask for up to share x the business's share value (never under floor); the pitch stays open stayH hours; an optional lock of up to lockMaxH hours; accepted shares pay backerX for boostDays, and lift the owner's takings ownerX as much
  // stage 37: a player's business has this many shares. One is `unit` of the market's own shares, so it costs unit x the price. All of them together pay `pool` Money a day at level 1, and lvl more of that per level
  // other players' buying lifts the price slowly: all of one day's net buying (24 h from the first trade) counts together, `per` for each share.
  // moves: [up to this many shares, over this many days]. An upgrade lifts the price at once by lvlWorth. The owner buys shares back from players at back x the price
  // bargain buys: three bundles a day for Money, from small to big. worth: what the goods cost at the Market for a day-1 income (it grows with yours, up to 20x); off: how much cheaper; n: kinds of goods
  deals37: [{ name: 'Small crate', icon: '📦', worth: 240, off: 0.25, n: 2, from: ['food', 'energy', 'metal', 'minerals'] }, { name: 'Good haul', icon: '🛒', worth: 800, off: 0.3, n: 3, from: ['food', 'energy', 'metal', 'minerals', 'science'] },
    { name: 'Big bundle', icon: '💎', worth: 2400, off: 0.35, n: 3, from: ['minerals', 'science', 'crystal', 'quantum'] }],
  cheer37: { plus: 0.1, hours: 24 }, // a cheer: the colony makes this much more until so many hours after the last one. Nobody gets resources, and cheers don't add up
  co37: { shares: 100, unit: 10, pool: 8000, lvl: 0.25, per: 0.003, moves: [[5, 1], [20, 3], [100, 7]], lvlWorth: 0.1, back: 2.5 },
  grow34: { base: 30, max: 20, res: ['money', 'food', 'metal', 'energy', 'minerals'] }, // stage 34: the daily crate, co-op events, expeditions, explorer finds and the visit tip grow with the player's Money an hour (base, the day-1 rate they were sized for), up to max times. Rare resources, Science and Bubbles stay as they were
  stakePerk31: [[0, 0], [25000, 0.5], [50000, 0.75]], // [perkPartner] the part of the business's perk: 2% for every 1,000 Money up to 25,000, then 1% for every 1,000 up to 75% at 50,000
  shipTitanium: [0, 0, 20, 60, 150, 400], // Titanium in a ship, by the tier of the research that opens it. Starter ships, Colony Pods and Cargo Ships need none, so nobody gets stuck
  noBuy: ['alientech'],     // the Market buys these from you but never sells them
  alienFirst: 60, alienGrow: 1.8, alienMax: 3, alienAll: 3, // Alien upgrades: Alien Tech for the first level, times this for each level owned in any line; the most levels in one line, and in all lines together
  forgeAlien: 3, forgeTitanium: 60, // the Alien Forge: Alien Tech in, Titanium out
  surveyEach: { crystal: 16, titanium: 10, quantum: 3 }, surveyMax: 2, // Long-Range Survey: what an Explorer docked at a colony brings in an hour, and how many count there
  comfortPer: 10, comfortMax: 12, // habitability points past the cap (air, water, climate, parks, decorations): so many are one more building spot, up to this many
  perennialWait: 0.5,       // Perennial Strains: the Auto-Replanter brings a crop in after this share of its usual window
  factoryBiz: 0.5, factoryCap: 0.5, // a Factory colony holds this much more between visits; businesses on a Factory colony take in this much more
  landFirst: 5000, landCrystal: 120, landGrow: 1.35, landMax: 15, // Money and Crystal buy land: one more building spot in a colony for good, the first for this much, each next one this much more, up to so many
  farmSell: 0.04,           // harvests on a Farm colony are sold too: this much Money per Food
  farmRoom: 0.1,           // a Farm colony has this much more room for colonists
  tourHours34: 6, tourTrips34: 6, // stage 34: Tourist Liners pay more: 6 hours of the host colony's Money a holiday (was tourHours), and 6 paid holidays a day (was tour.paidTrips)
  tourHours: 5, tourHost: 0.5, // a holiday earns you this many hours of the Money that colony makes, and the host this share of that
  // stage 25: the research tree lasts about a month (owner, 2026-12-18). Deep research goes on after it
  techMins25: [0, 5, 15, 40, 480, 2400], // minutes by tier. Tiers 1 to 3 as before: slowing tier 3 cost 3 to 4 points of raids won in week 2
  // stage 26: top research costs Science and Research Labs speed it up
  techMins26: [0, 5, 15, 40, 480, 3000], // minutes by tier, without labs
  techScience25: [0, 30, 90, 200, 1200, 8000], // Science by tier: the top tiers need Research Labs
  deepScience25: 9000, deepRare25: 0.7, // deep research, level 1: this much Science, and this share of its rare resources
  // stage 26, The long climb (claude/aero-pacing): the first days stay quick, the top levels take days. Raid damage is repaired at the old speed
  lateBuild: [1, 1, 1, 4, 35, 60], // [all 1] × the build time, by the level being built
  labSpeed: 0.015, labSpeedMax: 0.6, // [0] every Research Lab level, in all colonies, speeds up research by this much, up to this much
  // expeditions (stage 9)
  signals: 3,               // [0] signals on the Star Map at once
  signalHours: [18, 30],    // how long one can be heard
  expShips: 3,              // ships each captain can bring
  expCrew: 3,               // captains on one expedition
  expWaitHours: 12,         // how long ships wait for their captain's choice before they take the safe one
  expEven: 0.75,            // the chance when the ships have exactly what a choice asks for…
  expMin: 0.05, expMax: 0.95, // …and its limits
  expLevel: [1, 1.8, 3],    // × the reward, for 1, 2 and 3 stars
  expStars: [50, 35, 15],   // how common they are
  expBubbles: 5,            // per star, for a choice that worked
  expRare: 0.15,            // chance of a rare extra (plus the Discovery Matrix)
  expHurt: [0.25, 0.2],     // health lost when a fight or a load goes wrong: a + up to b. Never destroyed
  expLostMin: 90,           // how much later ships come home when they get lost
  expDetect: 0.1,           // Rare Planet Detection: added to every chance
  recapHours: 3,            // [Infinity] away this long: a welcome-back card
  // supply orders, museum and food (stage 10)
  ordersPerDay: 2,          // [0] new orders per captain per day, and how many can be open at once
  orderHours: 24,
  orderRateHours: 2.5,      // how much they ask for: about this many hours of what you make…
  orderAmount: [30, 300],   // …within these limits, per good
  orderWorth: { food: 1.5, energy: 1, metal: 1, minerals: 1, science: 2 }, // Food pays best. Only these goods are ever asked for
  orderMoney: 0.3125,       // Money per point of worth: 4 points are 1 Money, plus 25%
  orderThanks: 0.25,        // what the owner gets for a part that a friend filled, as a share of the friend's pay
  orderBubbles: 5,          // for a full order, shared by who filled it
  orderHelps: 3,            // friends' orders one captain can help with per day
  findChance: [0.4, 0.7, 1], // [0, 0, 0] a risky choice that worked brings home a find for the museum: 1, 2 and 3 stars
  findBubbles: 10,          // instead of a find, once that set is full
  // stage 10's own meal numbers (1 Food an hour, +10%) are left out: stage 24 already makes colonists eat more by colony tier (mealTier)
  hungerGrace: 12,          // hours without Food before anybody dies (stage 30; was 24 until 2026-12-19). From stage 10 on they eat the last of it too: Carrot seeds are free
  hungerGraceOld: 2,        // the same before stage 30
  hungerRemind: 6,          // stage 30: a reminder when this many hours of the grace are left
  starveRate: 0.05,         // [0] then this share of the colonists is lost per hour…
  starveFloor: 2,           // …but the last few hold on, so a colony can always recover
  hungerWarn: 4,            // hours of Food left when the owner gets a warning
  feastPerColonist: 8, feastMin: 80, feastHours: 8, feastBonus: 0.15, // a feast: Food for extra production
  // Galaxy 2.0 (owner, 2026-12-17): a full reset of Star Colonies for every player, Bubbles too, no refund. Only the admin can start it
  // (civ.galaxy2), and only after the world and the accounts are backed up. It never runs by itself.
  // social
  giftsPerDay: 5,
  maxTrades: 5,             // open offers per player
  tradeHours: 48,           // offers expire (and are refunded) after this long
  // output contracts: pay upfront, get a share of another player's production of one resource for a while
  contractGraceMin: 10,     // after accepting, the seller has this long before the share starts
  contractMinShare: 5, contractMaxShare: 50,   // % per contract
  contractMaxTotal: 50,     // % of one resource a player can have sold at once
  contractMinHours: 1, contractMaxHours: 48,
  eventGapHours: [3, 8],    // quiet time between galaxy events
  eventFirstMin: 20,        // the first event after a restart starts this soon
  eventAwayMin: 20,         // ships that strike the mothership are away this long
};

const RES = {
  food: { name: 'Food', icon: '🥕' },
  energy: { name: 'Energy', icon: '⚡' },
  metal: { name: 'Metal', icon: '🔩' },
  minerals: { name: 'Minerals', icon: '🪨' },
  crystal: { name: 'Crystal', icon: '💎', rare: true },
  titanium: { name: 'Titanium', icon: '🔷', rare: true },
  quantum: { name: 'Quantum Fragments', icon: '✨', rare: true },
  alientech: { name: 'Alien Tech', icon: '👾', rare: true },
  science: { name: 'Science', icon: '🧪' },
  money: { name: 'Money', icon: '🪙' },
  // stage 32: late-game materials, made only by businesses. Never sold at the Market, never traded, never stolen
  alloy: { name: 'Alloy', icon: '🔨', rare: true, mat: true },
  cores: { name: 'Cores', icon: '🔮', rare: true, mat: true },
  luxury: { name: 'Luxuries', icon: '🎁', rare: true, mat: true },
  contracts: { name: 'Contracts', icon: '📜', rare: true, mat: true },
};
const RES_KEYS = Object.keys(RES).filter(k => !RES[k].mat);

// Planet types. farm = crop yield multiplier; mine = per-resource mining multiplier;
// energy/science = generator/lab multipliers. Deposits: [resource, richness 1-3].
const PTYPES = {
  lush: { name: 'Lush', hab: 20, farm: 1.3, mine: {}, energy: 1, science: 1, deposits: [['metal', 1], ['minerals', 1]], extra: [['minerals', 1], ['crystal', 1]],
    desc: 'Green hills and gentle rain. The best place to farm.', bonus: '+30% crop yields', home: true, loot: { food: 140, minerals: 40 } },
  crystal: { name: 'Crystal', hab: 14, farm: 0.9, mine: { crystal: 1.5 }, energy: 1, science: 1.1, deposits: [['minerals', 2], ['crystal', 2]], extra: [['metal', 1], ['quantum', 1]],
    desc: 'Sparkly spires everywhere. Made for mining.', bonus: '+50% crystal mining, +10% science', home: true, loot: { crystal: 18, minerals: 60 } },
  ocean: { name: 'Ocean', hab: 18, farm: 1.1, mine: { minerals: 1.2 }, energy: 1, science: 1, deposits: [['minerals', 1], ['metal', 1]], extra: [['quantum', 1], ['crystal', 1]],
    desc: 'Waves, islands and bubbly sea life.', bonus: 'Grows Bubble Kelp, Water Purifiers count double', home: true, doubleHab: 'water', loot: { food: 100, minerals: 80 } },
  desert: { name: 'Desert', hab: 12, farm: 0.7, mine: { metal: 1.3, titanium: 1.3 }, energy: 1.3, science: 1, deposits: [['metal', 2], ['minerals', 2], ['titanium', 1]], extra: [['crystal', 1]],
    desc: 'Warm dunes full of minerals, with lots of sun.', bonus: '+30% metal & titanium, +30% energy', home: true, loot: { metal: 120, titanium: 6 } },
  frozen: { name: 'Frozen', hab: 8, farm: 0.6, mine: { quantum: 1.4 }, energy: 0.9, science: 1.3, deposits: [['minerals', 1], ['quantum', 1], ['crystal', 1]], extra: [['titanium', 1]],
    desc: 'Snowy, quiet and full of rare ice.', bonus: '+40% quantum mining, +30% science', loot: { quantum: 3, crystal: 8 } },
  volcanic: { name: 'Volcanic', hab: 5, farm: 0.7, mine: { titanium: 1.5, metal: 1.2 }, energy: 1.5, science: 1, deposits: [['metal', 2], ['titanium', 2]], extra: [['crystal', 1], ['minerals', 1]],
    desc: 'Bubbling lava and warm vents. Hard to live on, rich in minerals.', bonus: '+50% titanium, +50% energy', loot: { titanium: 12, metal: 80 } },
  mystery: { name: 'Mysterious', hab: 14, farm: 1, mine: { alientech: 1.3 }, energy: 1, science: 1.2, deposits: [['alientech', 1], ['minerals', 1]], extra: [['quantum', 1], ['crystal', 1], ['metal', 1]],
    desc: 'Nobody knows what’s going on here. Strange things turn up.', bonus: 'Curious finds when you collect, +20% science', loot: { alientech: 2, science: 30 } },
};

// What a mine needs before it can work each kind of deposit.
const MINE = {
  metal: { rate: 24, level: 1 }, minerals: { rate: 24, level: 1 },
  crystal: { rate: 5, level: 2 }, titanium: { rate: 5, level: 2 },
  quantum: { rate: 2, level: 3 }, alientech: { rate: 1, level: 4 },
};
const RICH = ['', 'Common', 'Rich', 'Rare'];

// Buildings. cost is level 1 (each level costs CFG.costGrowth more); mins is level-1 build time.
// power = power used per level, supply = power made, crew = colonists needed per level,
// hab = habitability points per level by factor. tier = habitability tier needed.
const BUILD = {
  dome: { name: 'Habitat Dome', icon: '🏠', cost: { food: 40, metal: 60 }, mins: 2, housing: 6, hab: { housing: 4 }, desc: 'Pressurised living quarters. Room for 6 more colonists per level.' },
  farm: { name: 'Farming Station', icon: '🌱', cost: { metal: 40, minerals: 20 }, mins: 2, plots: 2, power: 1, crew: 1, hab: { food: 4 }, desc: '2 crop plots per level, and better harvests as it grows.' },
  mine: { name: 'Mining Facility', icon: '⛏️', cost: { metal: 50, energy: 20 }, mins: 3, power: 2, crew: 2, hab: { infra: 1 }, desc: 'Digs up a deposit over time. Higher levels reach rarer deposits.' },
  solar: { name: 'Energy Generator', icon: '🔆', cost: { metal: 40, minerals: 30 }, mins: 2, supply: 1, crew: 1, desc: 'Powers your buildings and makes Energy.' },
  storage: { name: 'Resource Storage', icon: '📦', cost: { metal: 80, minerals: 40 }, mins: 3, hab: { infra: 3 }, desc: 'Holds more between visits. When it is full, 60% of the extra still reaches your stockpile (not rares).' },
  market: { name: 'Trade Market', icon: '🏪', cost: { metal: 90, minerals: 50, energy: 20 }, mins: 3, power: 1, crew: 2, money: 1, hab: { infra: 2 }, desc: 'Stalls and traders. Makes Money, more with a bigger population.' },
  spaceport: { name: 'Spaceport', icon: '🛰️', cost: { metal: 120, minerals: 80, energy: 40 }, mins: 4, power: 1, crew: 2, unique: true, hab: { tech: 2 }, desc: 'Builds and repairs ships. Each level adds 2 fleet slots and builds faster.' },
  oxygen: { name: 'Oxygen Garden', icon: '🫧', cost: { metal: 60, energy: 30 }, mins: 3, power: 1, crew: 1, hab: { env: 5 }, desc: 'Fresh air bubbles. Big boost to habitability.' },
  water: { name: 'Water Purifier', icon: '💧', cost: { metal: 50, minerals: 50 }, mins: 3, power: 1, crew: 1, hab: { env: 3, food: 2 }, desc: 'Clean water for people and plants.' },
  lab: { name: 'Research Lab', icon: '🧪', cost: { metal: 80, minerals: 40, energy: 40 }, mins: 4, power: 2, crew: 2, science: 10, hab: { tech: 4 }, tier: 1, desc: 'Makes Science for the research tree.' },
  turret: { name: 'Defense Turret', icon: '🎯', cost: { metal: 100, minerals: 60, energy: 30 }, mins: 4, power: 1, crew: 1, defense: 1, hab: { infra: 1 }, desc: 'Point-defence cannon. +15 colony defense per level. Raiders target colonies without them.' },
  park: { name: 'Recreation Park', icon: '🎡', cost: { food: 80, minerals: 60 }, mins: 4, crew: 1, hab: { infra: 4 }, tier: 1, desc: 'Keeps morale from cracking this far from home.' },
  climate: { name: 'Climate Stabilizer', icon: '🌡️', cost: { metal: 120, energy: 60, crystal: 15, money: 40 }, mins: 6, power: 2, crew: 1, hab: { env: 7 }, tier: 1, desc: 'Keeps the weather just right.' },
  shield: { name: 'Environment Shield', icon: '🛡️', cost: { metal: 150, crystal: 20, titanium: 15, money: 80 }, mins: 8, power: 3, crew: 1, guard: 1, hab: { env: 6, infra: 2 }, tier: 2, desc: 'A hardened dome over the whole colony. +20 colony defense per level.' },
  flowers: { name: 'Flower Garden', icon: '🌷', cost: { food: 30, minerals: 10 }, mins: 1, decor: true, hab: { infra: 1 }, desc: 'Pretty flowers. Decoration.' },
  fountain: { name: 'Bubble Fountain', icon: '⛲', cost: { minerals: 60, energy: 10 }, mins: 2, decor: true, hab: { infra: 2 }, tier: 1, desc: 'Bubbles forever. Decoration.' },
  statue: { name: 'Pet Statue', icon: '🗿', cost: { minerals: 120, crystal: 10 }, mins: 3, decor: true, hab: { infra: 3 }, tier: 2, desc: 'A shiny statue of your pet. Decoration.' },
  lanterns: { name: 'Star Lanterns', icon: '🏮', cost: { minerals: 80, energy: 40, quantum: 2 }, mins: 3, decor: true, hab: { infra: 3 }, tier: 3, desc: 'Glowing lanterns for a paradise colony.' },
  // trophies: earned by beating each alien faction once
  jellylamp: { name: 'Jelly Lamp', icon: '🪼', cost: { minerals: 40 }, mins: 1, decor: true, trophy: 'blob', hab: { infra: 4 }, desc: 'A gutted Gloom Swarm bioluminescent sac, still faintly glowing. Trophy.' },
  chime: { name: 'Reaver Blade Rack', icon: '🎐', cost: { minerals: 40 }, mins: 1, decor: true, trophy: 'gremlin', hab: { infra: 4 }, desc: 'Salvaged Rust Reaver blades, hung as a warning. Trophy.' },
  sporelamp: { name: 'Spore Lantern', icon: '🏵️', cost: { minerals: 40 }, mins: 1, decor: true, trophy: 'mushroom', hab: { infra: 4 }, desc: 'A burnt-out Blight spore pod, sealed in glass. Trophy.' },
  geode: { name: 'Singing Geode', icon: '🔮', cost: { minerals: 40 }, mins: 1, decor: true, trophy: 'crystal', hab: { infra: 4 }, desc: 'A Shard Hive core that still hums when raiders are near. Trophy.' },
  robobuddy: { name: 'Null Legion Husk', icon: '🤖', cost: { minerals: 40 }, mins: 1, decor: true, trophy: 'robot', hab: { infra: 4 }, desc: 'A disabled Null Legion war frame, wired into your grid. Trophy.' },
};

// Crops. mins = grow time, yield = what one plot gives, seed = cost to plant,
// likes = planet types that give +50%, only = can only grow there, unlock = farm level / tier / tech.
const CROPS = {
  carrot: { name: 'Space Carrots', icon: '🥕', mins: 5, yield: { food: 24 }, seed: {}, likes: ['lush'], unlock: {} },
  moonberry: { name: 'Moonberries', icon: '🫐', mins: 15, yield: { food: 50, science: 5 }, seed: { food: 5 }, likes: ['frozen', 'mystery'], unlock: {} },
  kelp: { name: 'Bubble Kelp', icon: '🌿', mins: 45, yield: { food: 90, minerals: 20 }, seed: { food: 10 }, likes: [], only: ['ocean'], unlock: {} },
  starfruit: { name: 'Starfruit', icon: '⭐', mins: 30, yield: { food: 80, energy: 15 }, seed: { food: 10 }, likes: ['desert', 'volcanic'], unlock: { farm: 2 } },
  corn: { name: 'Galaxy Corn', icon: '🌽', mins: 60, yield: { food: 170 }, seed: { food: 20 }, likes: ['lush', 'ocean'], unlock: { farm: 2 } },
  wheat: { name: 'Cosmic Wheat', icon: '🌾', mins: 120, yield: { food: 300, minerals: 10 }, seed: { food: 30 }, likes: ['lush', 'desert'], unlock: { farm: 3 } },
  crystalflower: { name: 'Crystal Flowers', icon: '🌸', mins: 180, yield: { food: 60, crystal: 14 }, seed: { food: 30, minerals: 20 }, likes: ['crystal'], unlock: { farm: 3 } },
  mushroom: { name: 'Glow Mushrooms', icon: '🍄', mins: 240, yield: { food: 120, quantum: 4, energy: 20 }, seed: { food: 40, energy: 20 }, likes: ['mystery', 'frozen', 'volcanic'], unlock: { farm: 4, tier: 1 } },
  melon: { name: 'Nebula Melons', icon: '🍈', mins: 300, yield: { food: 420, science: 25, alientech: 1 }, seed: { food: 60, energy: 40 }, likes: ['mystery'], unlock: { tech: 'alienbotany' } },
};

// Hours a ripe crop stays at its best. After that it wilts: it can still be harvested, for CFG.wiltYield of the crop.
const CROP_WINDOW = { carrot: 2, moonberry: 3, kelp: 4, starfruit: 4, corn: 4, wheat: 5, crystalflower: 6, mushroom: 6, melon: 6 };
for (const k of Object.keys(CROPS)) CROPS[k].window = CROP_WINDOW[k] || 6;

// Stage 10 keeps six crops, each with its own job. The other three can still be harvested; the Auto-Replanter plants the next best thing.
// Stage 10 took Moonberries, Kelp and Starfruit out of the shop. On the live game they stay: Moonberries make Science (stage 26 needs more of it)
// and ocean colonies grow Bubble Kelp (stage 24). So no crop is retired; CROP_OLD would map a retired crop to its stand-in.
const CROP_OLD = {};
const CROP_JOB = { carrot: 'Quick and free', moonberry: 'A little Science with every harvest', kelp: 'Ocean only: Food and Minerals', starfruit: 'Food and Energy', corn: 'A good meal in an hour', wheat: 'The most Food for a long trip', crystalflower: 'For Crystal', mushroom: 'For Quantum Fragments', melon: 'For Alien Tech, and lots of Food' };

// Farm upgrades for a colony (one-time purchases).
const FARM_UP = {
  tools: { name: 'Better Tools', icon: '🧤', cost: { metal: 120, minerals: 60 }, need: {}, yield: 0.2, desc: '+20% harvests.' },
  sprinklers: { name: 'Sprinklers', icon: '💦', cost: { metal: 150, energy: 60 }, need: { farm: 2 }, grow: 0.2, desc: 'Crops grow 20% faster.' },
  replant: { name: 'Auto-Replanter', icon: '🔁', cost: { metal: 200, energy: 100, crystal: 5 }, need: { farm: 3 }, desc: 'Harvested plots plant the same seed again, and ripe crops are brought in just before they wilt.' },
  greenhouse: { name: 'Greenhouse Glass', icon: '🪟', cost: { metal: 250, energy: 80, crystal: 20 }, need: { farm: 3, tier: 2 }, yield: 0.35, desc: '+35% harvests.' },
};

const THEMES = { day: { name: 'Sunny Day', tier: 0 }, sunset: { name: 'Sunset', tier: 1 }, aurora: { name: 'Aurora', tier: 2 }, starry: { name: 'Starry Night', tier: 3 },
  candy: { name: 'Cotton Candy', tier: 0, shop: 'sky:candy' }, sakura: { name: 'Petal Breeze', tier: 0, shop: 'sky:sakura' }, galaxy: { name: 'Galaxy', tier: 0, shop: 'sky:galaxy' },
  dawn: { name: 'Ember Dawn', tier: 0, shop: 'sky:dawn', stage: 11 },
  ion: { name: 'Ion Storm', tier: 0, shop: 'sky:ion', stage: 12 },
  forge: { name: 'Forge Light', tier: 0, shop: 'sky:forge', stage: 13 },
  starfall: { name: 'Starfall', tier: 0, shop: 'sky:starfall', stage: 14 }, museum: { name: 'Museum Night', tier: 0, shop: 'sky:museum', stage: 10 } };

// ---------- research ----------
const BRANCHES = {
  explore: { name: 'Exploration', icon: '🔭' }, agri: { name: 'Agriculture', icon: '🌱' }, mining: { name: 'Mining', icon: '⛏️' },
  eng: { name: 'Engineering', icon: '🔧' }, ships: { name: 'Spacecraft', icon: '🚀' }, defense: { name: 'Defense', icon: '🛡️' },
};
const TIER_COST = [null,
  { cost: { science: 30 }, mins: 5 },
  { cost: { science: 90, metal: 100 }, mins: 15 },
  { cost: { science: 200, metal: 200, crystal: 10 }, mins: 40 },
  { cost: { science: 400, crystal: 30, titanium: 10 }, mins: 90 },
  { cost: { science: 700, titanium: 30, quantum: 5 }, mins: 180 },
];
// eff keys: see mods() for what each does.
const TECH = {
  scanners: { b: 'explore', t: 1, name: 'Improved Scanners', icon: '📡', req: [], eff: { exploreLoot: 0.25 }, desc: 'Explorers bring back 25% more.' },
  thrusters: { b: 'explore', t: 2, name: 'Ion Thrusters', icon: '💨', req: ['scanners'], eff: { exploreSpeed: 0.3 }, desc: 'Exploration trips are 30% faster.' },
  discovery: { b: 'explore', t: 3, name: 'Discovery Matrix', icon: '🔮', req: ['thrusters'], eff: { exploreRare: 0.3 }, desc: 'Better chance of rare finds when exploring.' },
  deepspace: { b: 'explore', t: 4, name: 'Deep-Space Charts', icon: '🗺️', req: ['discovery', 'engines'], eff: { deepSpace: 1, colonies: 1 }, desc: 'Explore anywhere in the galaxy, and own 1 more colony.' },
  detect: { b: 'explore', t: 5, name: 'Rare Planet Detection', icon: '🛰️', req: ['deepspace'], eff: { detect: 1 }, desc: 'See every unexplored planet’s type on the Star Map.' },
  soil: { b: 'agri', t: 1, name: 'Fertile Soil', icon: '🪱', req: [], eff: { cropYield: 0.15 }, desc: '+15% crop yields.' },
  irrigation: { b: 'agri', t: 2, name: 'Automated Irrigation', icon: '💧', req: ['soil'], eff: { cropTime: -0.15 }, desc: 'Crops grow 15% faster.' },
  hydro: { b: 'agri', t: 3, name: 'Hydroponics', icon: '🫙', req: ['irrigation'], eff: { plotsPerFarm: 1 }, desc: '+1 crop plot per Farming Station level.' },
  genetic: { b: 'agri', t: 4, name: 'Genetic Seeds', icon: '🧬', req: ['hydro'], eff: { cropYield: 0.25 }, desc: '+25% crop yields.' },
  alienbotany: { b: 'agri', t: 5, name: 'Alien Botany', icon: '🌺', req: ['genetic', 'discovery'], eff: {}, desc: 'Grow Nebula Melons, which give Science and Alien Tech.' },
  drills: { b: 'mining', t: 1, name: 'Better Drills', icon: '🔩', req: [], eff: { mineRate: 0.2 }, desc: '+20% mining.' },
  deepcore: { b: 'mining', t: 2, name: 'Deep-Core Mining', icon: '🕳️', req: ['drills'], eff: { mineReq: -1 }, desc: 'Rare deposits need a mine one level lower.' },
  sensors: { b: 'mining', t: 3, name: 'Rare Mineral Sensors', icon: '💎', req: ['deepcore'], eff: { rareRate: 0.3 }, desc: '+30% Crystal, Titanium, Quantum and Alien Tech mining.' },
  automine: { b: 'mining', t: 4, name: 'Automated Mining', icon: '🤖', req: ['sensors', 'construction'], eff: { autoMine: 1 }, desc: 'Mines run themselves and need no colonists.' },
  excavators: { b: 'mining', t: 5, name: 'Quantum Excavators', icon: '✨', req: ['automine'], eff: { mineRate: 0.3 }, desc: '+30% mining.' },
  solar: { b: 'eng', t: 1, name: 'Solar Efficiency', icon: '🔆', req: [], eff: { power: 0.3 }, desc: 'Generators make 30% more power and Energy.' },
  silos: { b: 'eng', t: 2, name: 'Bigger Silos', icon: '📦', req: ['solar'], eff: { storage: 0.5 }, desc: 'Colonies hold 50% more before you collect.' },
  construction: { b: 'eng', t: 3, name: 'Advanced Construction', icon: '🏗️', req: ['silos'], eff: { buildTime: -0.25 }, desc: 'Buildings go up 25% faster.' },
  drones: { b: 'eng', t: 4, name: 'Builder Drones', icon: '🚁', req: ['construction'], eff: { builders: 1 }, desc: 'Build two things at once in every colony.' },
  terraform: { b: 'eng', t: 5, name: 'Terraforming', icon: '🌍', req: ['drones', 'hydro'], eff: { hab: 8, colonies: 1 }, desc: '+8 habitability on every colony, and own 1 more colony.' },
  engines: { b: 'ships', t: 1, name: 'Hyper Engines', icon: '🚀', req: [], eff: { shipSpeed: 0.2 }, desc: 'Ships fly 20% faster. Unlocks the Cargo Ship.' },
  deflectors: { b: 'ships', t: 2, name: 'Deflector Shields', icon: '🔵', req: ['engines'], eff: { shd: 0.25 }, desc: '+25% ship shields. Unlocks the Mining Vessel.' },
  blasters: { b: 'ships', t: 3, name: 'Pulse Cannons', icon: '💥', req: ['deflectors', 'radar'], eff: { atk: 0.25 }, desc: '+25% ship attack. Unlocks the Interceptor.' },
  cargobays: { b: 'ships', t: 4, name: 'Roomy Cargo Bays', icon: '🧺', req: ['blasters'], eff: { cargo: 0.5, shipBuild: -0.3 }, desc: '+50% cargo, and ships build 30% faster.' },
  cruiser: { b: 'ships', t: 5, name: 'Star Cruiser Plans', icon: '🌟', req: ['cargobays', 'drones'], eff: {}, desc: 'Unlocks the mighty Star Cruiser.' },
  radar: { b: 'defense', t: 1, name: 'Alien Radar', icon: '📻', req: [], eff: { warn: 0.5 }, desc: 'Invasion warnings come 50% sooner, so friends have more time to help.' },
  planetshield: { b: 'defense', t: 2, name: 'Planetary Shields', icon: '🔰', req: ['radar', 'solar'], eff: { planetDef: 25 }, desc: '+25 defense on every colony.' },
  autoturret: { b: 'defense', t: 3, name: 'Auto-Turrets', icon: '🎯', req: ['planetshield'], eff: { turret: 0.5 }, desc: 'Defense Turrets are 50% stronger.' },
  fortify: { b: 'defense', t: 4, name: 'Fortified Domes', icon: '🏰', req: ['autoturret'], eff: { fortify: 1 }, desc: 'If raiders break through, every loss is halved.' },
  beacon: { b: 'defense', t: 5, name: 'Deterrence Grid', icon: '📶', req: ['fortify'], eff: { invFreq: -0.3, alienAtk: 0.15 }, desc: 'Raids are 30% rarer, and ships fight 15% better against aliens.' },
  // the other half of each tier-5 choice: researching one locks its pair (excludes is filled in both ways below)
  survey: { b: 'explore', t: 5, alt: 'detect', name: 'Long-Range Survey', icon: '🔭', req: ['deepspace'], eff: { exploreLoot: 0.6 }, desc: 'Explorers bring back 60% more.' },
  perennial: { b: 'agri', t: 5, alt: 'alienbotany', name: 'Perennial Strains', icon: '🌾', req: ['genetic', 'discovery'], eff: { noWilt: 1, cropYield: 0.1 }, desc: 'Ripe crops never wilt, and harvests are 10% bigger.' },
  cleanmine: { b: 'mining', t: 5, alt: 'excavators', name: 'Clean Extraction', icon: '🌿', req: ['automine'], eff: { cleanMine: 1 }, desc: 'Mines and Spaceports no longer lower habitability.' },
  orbital: { b: 'eng', t: 5, alt: 'terraform', name: 'Orbital Assembly', icon: '🏗️', req: ['drones', 'hydro'], eff: { builders: 1, buildTime: -0.25 }, desc: 'One more construction at once in every colony, and buildings go up faster.' },
  swarm: { b: 'ships', t: 5, alt: 'cruiser', name: 'Swarm Doctrine', icon: '🚀', req: ['cargobays', 'drones'], eff: { fleet: 4 }, desc: '4 more ships in your fleet.' },
  emp: { b: 'defense', t: 5, alt: 'beacon', name: 'EMP Grid', icon: '⚡', req: ['fortify'], eff: { colonyDef: 0.15, vs_robot: 0.3 }, desc: '+15% colony defense, and 30% more against the Null Legion.' },
};
// stage 24: what changes in the tree, so that both halves of a pair are worth it. effOf() and the page read these on top of TECH
const TECH24 = {
  detect: { eff: { detect: 1, eliteLoot: 0.5, income: 0.2 }, desc: 'See every unexplored planet’s type on the Star Map. Others pay for your charts: +20% Money from taxes and markets. Elite raids leave 50% more behind, Bubbles too.' },
  cruiser: { eff: { atk: 0.2 }, desc: 'Unlocks the mighty Star Cruiser, and +20% ship attack.' },
  survey: { eff: { exploreLoot: 0.6, survey: 1 }, desc: 'Explorers bring back 60% more. While docked, up to 2 per colony keep finding Crystal, Titanium and Quantum.' },
  perennial: { desc: 'Ripe crops never wilt, and harvests are 10% bigger. The Auto-Replanter brings crops in twice as soon, so you get more harvests while you’re away.' },
  excavators: { eff: { mineRate: 0.3, rareRate: 0.6 }, desc: '+30% mining, and another 60% for Crystal, Titanium, Quantum and Alien Tech.' },
  orbital: { eff: { builders: 1, buildTime: -0.25, autoBuild: 1, colonyDef: 0.15, fixFast: 0.5 }, desc: 'One more construction at once in every colony, 25% faster, and the crew goes on with a building’s next level by itself for a day after your last visit. +15% colony defense, and repairs after a lost raid take half as long.' },
  emp: { eff: { colonyDef: 0.2, vs_robot: 0.3 }, desc: '+20% colony defense, and 30% more against the Null Legion.' },
  beacon: { eff: { invFreq: -0.3, alienAtk: 0.45 }, desc: 'Raids are 30% rarer, and ships fight 45% better against aliens, elite raids too.' },
};
const effOf = id => (on(24) && TECH24[id] && TECH24[id].eff) || (TECH[id] || {}).eff || {};
// stage 24: deep research. p.deep = { line: levels done }. mod = the key in mods(), step = what a level adds to it
const DEEP = {
  signals: { b: 'explore', name: 'Far Signals', icon: '📡', cost: { science: 4000, quantum: 250, energy: 6000, money: 4000 }, mod: 'bizMore', step: 0.08, mod2: 'eliteLoot', step2: 0.12, desc: 'New trade contacts: your businesses take in 8% more per level, and elite raids leave 12% more behind, Bubbles too.' },
  soil: { b: 'agri', name: 'Living Soil', icon: '🪱', cost: { science: 4000, food: 3000, minerals: 8000, money: 4000 }, mod: 'room', step: 0.06, desc: '+6% room for colonists in every colony per level. More colonists pay more taxes.' },
  optics: { b: 'mining', name: 'Crystal Optics', icon: '💎', cost: { science: 4000, crystal: 1000, minerals: 8000, money: 4000 }, mod: 'income', step: 0.08, desc: '+8% Money from taxes and markets per level.' },
  frames: { b: 'ships', name: 'Titan Frames', icon: '🔷', cost: { science: 4000, titanium: 900, metal: 6000, money: 4000 }, mod: 'elitePow', step: 0.06, mod2: 'atk', step2: 0.05, desc: '+6% ship power in elite raids and against the Hive Ark per level, and +5% ship attack everywhere.' },
  clocks: { b: 'eng', name: 'Quantum Clocks', icon: '✨', cost: { science: 4000, quantum: 300, energy: 8000, money: 4000 }, mod: 'haste', step: 0.06, mod2: 'make', step2: 0.04, desc: 'Buildings, ships and research go 6% faster per level, and mines, labs and generators make 4% more.' },
  xeno: { b: 'defense', name: 'Xeno Armor', icon: '👾', cost: { science: 4000, alientech: 25, energy: 6000, money: 4000 }, mod: 'colonyDef', step: 0.03, desc: '+3% colony defense per level.' },
};
// stage 24: Alien upgrades, for good. p.alien = { line: levels }. Nobody can have them all, so they are a choice
const ALIEN = {
  war: { name: 'Alien Weapons', icon: '⚔️', kind: 'Military', mods: { colonyDef: 0.05, atk: 0.05 }, desc: '+5% colony defense and +5% ship attack per level.' },
  biz: { name: 'Alien Contracts', icon: '🪙', kind: 'Business', mods: { bizMore: 0.05, income: 0.05 }, desc: '+5% Money from your businesses, taxes and markets per level.' },
  make: { name: 'Alien Machines', icon: '⚙️', kind: 'Industry', mods: { make: 0.05 }, desc: 'Mines, labs and generators make 5% more per level.' },
};
const alienSum = p => Object.values(p.alien || {}).reduce((a, b) => a + b, 0);
const alienCost = p => ({ alientech: Math.round(CFG.alienFirst * CFG.alienGrow ** alienSum(p)) });
const deepOf = id => (String(id).startsWith('deep:') ? DEEP[id.slice(5)] : null);
const labName = id => (deepOf(id) || TECH[id]).name;
const deepLocked = (p, k) => (Object.keys(TECH).some(id => TECH[id].b === DEEP[k].b && TECH[id].t === 5 && p.tech.includes(id)) ? null : `Opens with the last research of ${BRANCHES[DEEP[k].b].name}.`);
const deepBase = k => on(26) ? Object.fromEntries(Object.entries(DEEP[k].cost).map(([r, n]) => [r, r === 'science' ? CFG.deepScience25 : RES[r].rare ? Math.round(n * CFG.deepRare25) : n])) : DEEP[k].cost;
const deepCost = (p, k) => scaleAmt(deepBase(k), CFG.deepGrow ** ((p.deep || {})[k] || 0) * CFG.deepAll ** Object.values(p.deep || {}).reduce((a, b) => a + b, 0));
const labCost = (p, id) => { const c = deepOf(id) ? deepCost(p, id.slice(5)) : techCost(id), off = perkOf(p, 'lab'); return off ? scaleAmt(c, 1 - off) : c; };
const shipBase = cls => { // stage 24: the more advanced a ship, the more Titanium it takes
  const c = SHIPS[cls], ti = on(24) && c.tech ? CFG.shipTitanium[TECH[c.tech].t] : 0; return ti ? { ...c.cost, titanium: ti } : c.cost;
};
const shipCost = (p, cls) => { const off = perkOf(p, 'yard'); return off ? scaleAmt(shipBase(cls), 1 - off) : shipBase(cls); };
const shipUpCost = (p, ship) => { const off = perkOf(p, 'yard'), c = shipUpgradeCost(ship), x = off ? scaleAmt(c, 1 - off) : c; if (on(32) && ship.lvl >= CFG.maxLevel) for (const [k, v] of Object.entries(CFG.shipMat32)) x[k] = v * (ship.lvl + 1 - CFG.maxLevel); return x; }; // stage 32: levels above 5 need materials (the Shipwright perk takes nothing off them)
const labLevels = p => p.colonies.reduce((n, id) => n + (world.planets[id] && world.planets[id].colony ? kindLevels(world.planets[id], 'lab') : 0), 0);
const labFast = p => on(26) ? Math.min(CFG.labSpeedMax, CFG.labSpeed * labLevels(p)) : 0; // stage 26
const labMs = (p, id) => Math.round((deepOf(id) ? Math.round(CFG.deepMins * 60000 / CFG.speed) : techMs(id)) / (1 + (mods(p).haste || 0) + labFast(p)));
const PT24 = { crystal: { spots: 3, bonus: '+50% crystal mining, +10% science, 3 more building spots in its caves' }, lush: { room: 0.15, bonus: '+30% crop yields, 15% more room for colonists' }, ocean: { income: 0.4, bonus: 'Grows Bubble Kelp, +40% Money from taxes and markets, Water Purifiers count double' } };
for (const [id, t] of Object.entries(TECH)) if (t.alt) { t.excludes = [t.alt]; TECH[t.alt].excludes = [id]; }

// ---------- ships ----------
const SHIPS = {
  explorer: { name: 'Explorer', icon: '🔭', role: 'Discovers new planets.', atk: 2, def: 3, spd: 8, shd: 4, cargo: 20, cost: { metal: 80, energy: 40 }, mins: 4, explore: true },
  defender: { name: 'Defender', icon: '🛡️', role: 'Guards a colony from raiders. Send it to help friends too. Can be destroyed in battle.', atk: 8, def: 10, spd: 4, shd: 12, cargo: 0, cost: { metal: 140, minerals: 60, energy: 40 }, mins: 6, combat: true },
  colony: { name: 'Colony Pod', icon: '🏳️', role: 'Founds a new colony on an explored planet. Used up when it lands.', atk: 0, def: 4, spd: 3, shd: 4, cargo: 0, cost: { food: 250, metal: 250, minerals: 100, energy: 120, money: 60 }, mins: 15, tech: 'scanners', colonize: true },
  cargo: { name: 'Cargo Ship', icon: '📦', role: 'Docked at a colony, adds 250 storage there.', atk: 1, def: 5, spd: 5, shd: 6, cargo: 250, cost: { metal: 120, energy: 30 }, mins: 5, tech: 'engines' },
  miner: { name: 'Mining Vessel', icon: '⛏️', role: 'Docked at a colony, adds 25% mining there.', atk: 2, def: 6, spd: 4, shd: 8, cargo: 60, cost: { metal: 160, crystal: 10, energy: 60 }, mins: 8, tech: 'deflectors' },
  interceptor: { name: 'Interceptor', icon: '⚡', role: 'Raider hunter: 1.5× power in battles.', atk: 16, def: 6, spd: 9, shd: 10, cargo: 0, cost: { metal: 180, titanium: 10, energy: 80 }, mins: 10, tech: 'blasters', combat: true, alien: 1.5 },
  tourist: { name: 'Tourist Liner', icon: '🛳️', role: 'Takes up to 6 colonists on holiday to a friend’s colony. You earn fares, your friend earns what they spend.', atk: 0, def: 4, spd: 6, shd: 6, cargo: 0, cost: { metal: 150, energy: 60, money: 40 }, mins: 6, tour: true },
  // stage 24: warships for one job. vs = how much harder they hit those aliens
  burner: { stage: 24, name: 'Flame Corvette', icon: '🔥', role: 'Burns swarms and spores: 2× against the Gloom Swarm and Blight Spores.', atk: 20, def: 8, spd: 7, shd: 8, cargo: 0, cost: { metal: 200, crystal: 15, energy: 160 }, mins: 10, tech: 'blasters', combat: true, vs: { blob: 2, mushroom: 2 } },
  lancer: { stage: 24, name: 'Lance Frigate', icon: '🎯', role: 'Cracks armour and crystal: 2× against the Shard Hive and the Null Legion.', atk: 22, def: 8, spd: 4, shd: 6, cargo: 0, cost: { metal: 260, minerals: 120, crystal: 20 }, mins: 12, tech: 'blasters', combat: true, vs: { crystal: 2, robot: 2 } },
  tender: { stage: 24, name: 'Shield Tender', icon: '🛡️', role: 'Weak alone, but up to 2 of them each make all fighting ships beside them 15% stronger and take a quarter off their damage.', atk: 3, def: 8, spd: 5, shd: 16, cargo: 0, cost: { metal: 220, minerals: 100, alientech: 4 }, mins: 12, tech: 'cargobays', combat: true, aura: true },
  cruiser: { name: 'Star Cruiser', icon: '🌟', role: 'Fights, explores and hauls.', atk: 24, def: 22, spd: 6, shd: 30, cargo: 150, cost: { metal: 400, crystal: 30, titanium: 40, quantum: 5 }, mins: 25, tech: 'cruiser', combat: true, explore: true },
};
const PAINTS = { aqua: '#4fc3f7', mint: '#5fe0a8', pink: '#ff8fc8', sunny: '#ffd34d', lilac: '#b39bff', coral: '#ff8a65', snow: '#eef6ff', rainbow: '#ff7eb6', gold: '#ffc83d', galaxy: '#6a4cff', hero: '#7a3cff', crimson: '#d8344c' };

// ---------- aliens ----------
const FACTIONS = {
  blob: { name: 'Gloom Swarm', icon: '🟢', desc: 'A ravenous bio-swarm. Strips food stores and anyone caught outside.', base: 25, likes: ['lush', 'ocean'], steals: ['food'], reward: { food: 150, science: 20 }, minDev: 0, profile: { ignoreTurret: 0.5 }, counters: { shield: 1.5 }, counterHint: 'Slips past half of your turrets. Environment Shields count 1.5×.' },
  gremlin: { name: 'Rust Reavers', icon: '👾', desc: 'Scavenger raiders who cut colonies apart for metal and power cells.', base: 35, likes: ['desert', 'volcanic'], steals: ['metal', 'energy', 'money'], reward: { metal: 150, energy: 80 }, minDev: 0, profile: { vsIndustry: 0.25 }, counters: { defender: 1.5, interceptor: 1.5 }, counterHint: 'Hits 25% harder where there’s a level 3+ mine. Defenders and Interceptors count 1.5×.' },
  mushroom: { name: 'Blight Spores', icon: '🍄', desc: 'A fungal tide that rots crops and chokes habitats from the inside.', base: 45, likes: ['lush', 'mystery', 'ocean'], steals: ['food', 'minerals'], reward: { food: 120, minerals: 120, quantum: 2 }, minDev: 12, profile: { scaleHab: 0.003 }, counters: {}, buildDef: { climate: 12 }, immuneOn: ['frozen', 'volcanic'], counterHint: 'Grows stronger on green worlds. Each Climate Stabilizer level adds 12 defense.' },
  crystal: { name: 'Shard Hive', icon: '💎', desc: 'Crystalline drones that shatter buildings to reach the gems inside.', base: 60, likes: ['crystal', 'frozen'], steals: ['crystal', 'minerals'], reward: { crystal: 30, minerals: 150 }, minDev: 18, profile: { split: 2 }, counters: { turret: 1.5 }, counterHint: 'Comes in two waves, and you must hold both. Turrets count 1.5×.' },
  robot: { name: 'Null Legion', icon: '🤖', desc: 'An old machine army. Methodical, armoured, and it leaves nothing standing.', base: 85, likes: [], steals: ['metal', 'titanium', 'energy'], reward: { titanium: 25, alientech: 3, metal: 200 }, minDev: 28, profile: { ignoreGuard: 1 }, counters: { turret: 1.25 }, counterHint: 'Ignores shields. Turrets count 1.25×, and the EMP Grid research hits it hard.' },
};

// one choice per raid, while the warning runs
const PREPS = {
  evacuate: { name: 'Seal the stores', icon: '📦', desc: 'Everything waiting is moved to safety and raiders can steal nothing.', cost: 'This colony makes nothing until the raid is over.' },
  divert: { name: 'Divert power', icon: '⚡', desc: '+50% colony defense.', cost: 'Mines and labs stop until the raid is over.' },
  shelter: { name: 'Shelter colonists', icon: '🏠', desc: 'Nobody dies if they break through.', cost: 'Nobody tends the fields: growing crops fall 30 minutes behind.' },
};
// paid boosts for one raid, on top of the preparation. cost = per point of the raid's strength
const SUPPLIES = {
  ammo: { name: 'Turret ammo', icon: '🎯', desc: '+20% colony defense for this raid.', cost: { metal: 2, energy: 1 } },
  plating: { name: 'Hull plating', icon: '🔩', desc: 'Ships here fight 15% better and take half the damage.', cost: { metal: 1.5, minerals: 1 } },
};
// stage 19: guards paid in Money, for one normal raid (not elite raids). Bought like a supply, or by the standing purchase while you're away
const GUARDS = { name: 'Hired guards', icon: '⚔️', desc: 'Extra colony defense for this raid, paid in Money.' };
// Standing orders (stage 11): a plan you leave behind per colony. It starts with the raid warning, at the same price as the preparation in `as`,
// and you can still choose something else when you are there. vs = the aliens it is made for.
const ORDERS = {
  guns: { name: 'Man the guns', icon: '🎯', as: 'divert', vs: ['crystal', 'robot'], desc: 'Every turret crew on duty.' },
  domes: { name: 'Seal the domes', icon: '🫧', as: 'divert', vs: ['blob', 'mushroom'], desc: 'Filters on, hatches shut. Nothing that creeps or floats gets in.' },
  patrol: { name: 'Fast patrols', icon: '🚨', as: 'divert', vs: ['gremlin', 'robot'], desc: 'Scouts meet them before they land.' },
  seal: { name: 'Seal the stores', icon: '📦', as: 'evacuate', vs: [], desc: 'You may lose the fight, but they can steal nothing.' },
  shelter: { name: 'Shelter colonists', icon: '🏠', as: 'shelter', vs: [], desc: 'You may lose the fight, but nobody dies.' },
};
// Elite raids (stage 12): hard raids that a player chooses to start. The twist is known before you start, and changes what your defense is worth:
// turret / ships = what they still count for, split = two fights, colony against one half and ships against the other (each this share of the raid),
// fast = per kind of ship, rest for all others. Everything a twist does is in its desc: no hidden rules.
const TWISTS = {
  jam: { name: 'Jammed turrets', icon: '🎯', turret: 0.25, desc: 'Your turrets only fight at 25%. Ships and shields have to do the work.' },
  storm: { name: 'Ion storm', icon: '⚡', ships: 0.4, desc: 'Your ships only fight at 40%. The colony’s own defense has to do the work.' },
  fronts: { name: 'Two fronts', icon: '💥', split: 0.5, desc: 'Half of them attack your ships, the other half the colony. You have to win both fights, so help your weaker side.' },
  fast: { name: 'Fast raiders', icon: '🚀', fast: { interceptor: 1.5, rest: 0.5 }, desc: 'Interceptors fight at 150%, all other ships at 50%. Which ships you send matters most.' },
};
const ELITE_PLANS = {
  guns: { name: 'Man the guns', icon: '🎯', desc: '+60% colony defense.' },
  patrol: { name: 'Fast patrols', icon: '🚨', desc: '+60% ship power.' },
  dig: { name: 'Dig in', icon: '🛡️', desc: 'The twist is only half as bad, and +10% on both sides.' },
};
// Colony roles (stage 13): stronger at one job, weaker at the rest, and hit harder by the aliens in `foes`. No role = all-round: nothing added, nothing taken.
// crop, mine, market, all = what harvests, mines, markets and everything together are multiplied by. Roles and packs never count in elite raids.
const pc = x => Math.round(x * 100) + '%';
const ROLES = {
  farm: { name: 'Farm', icon: '🌾', crop: 1 + CFG.roleMore, mine: 1 - CFG.roleLess, foes: ['blob', 'mushroom'], pack: 'rations', gives: `+${pc(CFG.roleMore)} harvests. Packs Rations.`, costs: `-${pc(CFG.roleLess)} from mines.` },
  factory: { name: 'Factory', icon: '🏭', mine: 1 + CFG.roleMore, market: 1 + CFG.roleMore, crop: 1 - CFG.roleLess, foes: ['gremlin', 'robot'], pack: 'parts', gives: `+${pc(CFG.roleMore)} from mines and markets. Packs Spare Parts.`, costs: `-${pc(CFG.roleLess)} harvests.` },
  fortress: { name: 'Fortress', icon: '🏰', def: 1, all: 1 - CFG.roleLess, crop: 1 - CFG.roleLess, foes: ['crystal'], gives: `+${pc(CFG.roleDef)} colony defense. Draws a third of the raids meant for your other colonies to itself.`, costs: `-${pc(CFG.roleLess)} on everything it makes, harvests too.` },
};
const ROLE_COST = { metal: 1000, minerals: 500 }; // for changing a role. The first role of a colony, and going back to all-round, are free
const PACKS = {
  rations: { name: 'Rations', icon: '🥫', cost: { food: 500 }, ships: 1, desc: `+${pc(CFG.packPower)} ship power in one raid.` },
  parts: { name: 'Spare Parts', icon: '🔧', cost: { metal: 1000 }, base: 1, desc: `+${pc(CFG.packPower)} colony defense in one raid.` },
};
// The months. A new month is a new list of weeks: each has the stage that brings it, the rank you can earn in it, and its goals.
// goal.of = what it counts, see seasonWin(). Goals stay open until you claim them, also in later weeks.
const MONTH = { id: 'm1', name: 'From Rookie to Hero', weeks: [
  { stage: 11, rank: 'rookie', name: 'First watch', desc: 'Learn to read a raid, then leave your colony in good hands.', goals: [
    { level: 'easy', icon: '🛡️', name: 'Hold the line', text: 'Win 3 raids on your colonies.', of: 'wins', need: 3, bubbles: 50 },
    { level: 'hard', icon: '👾', name: 'Know your enemy', text: 'Beat 4 different kinds of aliens. Helping a friend win counts too.', of: 'foes', need: 4, bubbles: 100, item: 'flag:scout' },
    { level: 'heroic', icon: '🔥', name: 'Against the odds', text: 'Get a tough win on 2 different days.', of: 'tough', need: 2, bubbles: 200, item: 'sky:dawn' },
  ] },
  { stage: 12, rank: 'captain', name: 'Elite raids', desc: 'Hard raids that you choose to start. Each has a twist that needs the right answer.', goals: [
    { level: 'easy', icon: '🛡️', name: 'Still standing', text: 'Win 4 raids of any kind, normal or elite.', of: 'wins', need: 4, bubbles: 50 },
    { level: 'hard', icon: '🧭', name: 'An answer to everything', text: 'Win elite raids with 3 different twists.', of: 'twists', need: 3, bubbles: 100, item: 'flag:storm' },
    { level: 'heroic', icon: '🔥', name: 'Asking for trouble', text: 'Win level II elite raids with 2 different twists. Level II opens with the rank of Captain.', of: 'twists2', need: 2, bubbles: 200, item: 'sky:ion' },
  ] },
  { stage: 13, rank: 'commander', name: 'Colony roles', desc: 'Give a colony a job. It gets better at one thing, and some aliens will like that.', goals: [
    { level: 'easy', icon: '🏭', name: 'A job to do', text: 'Give a colony a role and win 2 raids there.', of: 'rolewins', need: 2, bubbles: 50 },
    { level: 'hard', icon: '🎯', name: 'Know your weak spot', text: 'Win 3 raids against aliens that hit your colony’s role harder.', of: 'foewins', need: 3, bubbles: 100, item: 'flag:guild' },
    { level: 'heroic', icon: '🔥', name: 'Master of all trades', text: 'Do that in all 3 roles. Not at the same time: one colony can do it by changing its role.', of: 'foeroles', need: 3, bubbles: 200, item: 'sky:forge' },
  ] },
  { stage: 14, rank: 'hero', name: 'The big one', desc: 'The Hive Ark comes for the whole galaxy. Bring it down together, one shield a day.', goals: [
    { level: 'easy', icon: '⚔️', name: 'Into the breach', text: 'Hit the Hive Ark 3 times: a strike, supplies or repairs all count.', of: 'arkhits', need: 3, bubbles: 50 },
    { level: 'hard', icon: '🎯', name: 'Right ships for the job', text: 'Strike 3 different shields of the Ark with ships that counter their aliens.', of: 'arkshields', need: 3, bubbles: 100, item: 'flag:ark' },
    { level: 'heroic', icon: '🔥', name: 'All hands', text: 'Strike, send supplies and send repairs on the same day, on 2 different days.', of: 'allhands', need: 2, bubbles: 200, item: 'sky:starfall' },
  ] },
] };
// Stage 15: patrol weeks after the month. Each week takes one goal of each level from these lists, in turn, so every kind comes back.
const PATROL = {
  easy: [
    { icon: '🛡️', name: 'On patrol', text: 'Win 4 raids of any kind, normal or elite.', of: 'wins', need: 4 },
    { icon: '⚔️', name: 'Keep up the pressure', text: 'Hit the Hive Ark 3 times: a strike, supplies or repairs all count.', of: 'arkhits', need: 3 },
    { icon: '🏭', name: 'Everyone at their post', text: 'Win 2 raids in colonies with a role.', of: 'rolewins', need: 2 },
  ],
  hard: [
    { icon: '👾', name: 'Know them all', text: 'Beat 4 different kinds of aliens. Helping a friend win counts too.', of: 'foes', need: 4 },
    { icon: '🧭', name: 'Answers ready', text: 'Win elite raids with 3 different twists.', of: 'twists', need: 3 },
    { icon: '🎯', name: 'Weak spots covered', text: 'Win 3 raids against aliens that hit your colony’s role harder.', of: 'foewins', need: 3 },
    { icon: '🎯', name: 'The right ships, again', text: 'Strike 3 different shields of the Hive Ark with ships that counter their aliens.', of: 'arkshields', need: 3 },
  ],
  heroic: [
    { icon: '🔥', name: 'Still against the odds', text: 'Get a tough win on 2 different days.', of: 'tough', need: 2 },
    { icon: '🔥', name: 'Still asking for trouble', text: 'Win level II elite raids with 2 different twists.', of: 'twists2', need: 2 },
    { icon: '🔥', name: 'All hands, again', text: 'Strike, send supplies and send repairs on the same day, on 2 different days.', of: 'allhands', need: 2 },
    { icon: '🔥', name: 'Every trade', text: 'Win against the aliens that hit a role harder, in all 3 roles.', of: 'foeroles', need: 3 },
  ],
};
const patrolCache = [];
function patrolWeek(k) { // the k-th week after the month (0 = week 5)
  if (!patrolCache[k]) patrolCache[k] = { stage: 15, patrol: k + 1, name: `Patrol ${k + 1}`, desc: 'New goals every week, for as long as you play. Like all goals, they stay open until you claim them.',
    goals: ['easy', 'hard', 'heroic'].map((lv, j) => { const L = PATROL[lv], g = L[(k + j) % L.length]; return { level: lv, ...g, bubbles: CFG.patrolBubbles[lv] }; }) };
  return patrolCache[k];
}
const weekAt = i => (i < MONTH.weeks.length ? MONTH.weeks[i] : patrolWeek(i - MONTH.weeks.length));
function weeksOf(s) { // the month's weeks, then (stage 15) every patrol week so far and the next one
  if (!on(15)) return MONTH.weeks;
  const L = MONTH.weeks.length, n = Math.max(0, Math.floor((now() - s.t) / weekMs()) - L + 1) + 1;
  return [...MONTH.weeks, ...Array.from({ length: n }, (_, k) => patrolWeek(k))];
}
// Ranks come from skill and are kept forever. of = what counts in p.deeds. Later ranks get their rule with their stage; there is room above Hero.
const RANKS = [
  { id: 'rookie', name: 'Rookie', icon: '🎖️', stage: 11, needs: [{ of: 'prepared', need: 1, text: 'Win a raid you prepared for: choose a preparation, buy supplies or send ships during the warning.' }], item: 'flag:rookie', gives: 'Standing orders for your colonies' },
  { id: 'captain', name: 'Captain', icon: '⭐', stage: 12, needs: [{ of: 'tough', need: 2, text: 'Get 2 tough wins, on 2 different days.' }, { of: 'elite', need: 1, text: 'Win an elite raid. They start in week 2.' }], item: 'paint:crimson', gives: 'Level II elite raids' },
  { id: 'commander', name: 'Commander', icon: '🌟', stage: 13, needs: [{ of: 'foe', need: 2, text: 'Win raids against aliens that hit your colony’s role harder, on 2 different days.' }, { of: 'elite2', need: 1, text: 'Win a level II elite raid. Level II opens with the rank of Captain.' }], gives: 'A new role every day instead of every 2 days, and the look of any role on any colony' },
  { id: 'hero', name: 'Hero', icon: '👑', stage: 14, needs: [{ of: 'ark', need: 1, text: 'Help bring down a Hive Ark: at least a quarter of one player’s share of it.' }, { of: 'arkday', need: 3, text: 'Strike the Ark with ships that counter its aliens, on 3 different days.' }], item: 'paint:hero', gives: 'your name in gold on the monument' },
];
// the whole galaxy builds these together, in order. perks use the same keys as research (see mods()).
// Expeditions: what can be out there. Every choice leans on one thing the ships are good at (SKILLS), and its reward is for one star.
const SKILLS = {
  fight: { name: 'Firepower', icon: '💥', need: [20, 60, 130], bad: 'hurt', tip: 'Interceptors and Star Cruisers have the most.' },
  haul: { name: 'Cargo space', icon: '📦', need: [200, 500, 1000], bad: 'hurt', tip: 'Cargo Ships have the most.' },
  scout: { name: 'Scouting', icon: '🔭', need: [16, 32, 50], bad: 'lost', tip: 'Fast ships are good at it, and Explorers count double.' },
};
const SAFE = { id: 'safe', name: 'Play it safe', desc: 'Scan it from a distance and fly home.', loot: { science: 20, money: 15 } };
const SIGNALS = {
  wreck: { name: 'Drifting Freighter', icon: '🚢', desc: 'A freighter with its lights off. Nobody answers the radio.', options: [
    { id: 'hold', skill: 'haul', name: 'Empty the cargo hold', desc: 'Load up everything that isn’t bolted down.', loot: { metal: 140, minerals: 80, titanium: 5 } },
    { id: 'bridge', skill: 'scout', name: 'Search the bridge', desc: 'Find the way in and copy the star charts.', loot: { science: 60, quantum: 2 } }] },
  distress: { name: 'Distress Call', icon: '🆘', desc: 'A small colony ship calls for help. Raiders are circling it.', options: [
    { id: 'drive', skill: 'fight', name: 'Drive off the raiders', desc: 'Fight your way through to them.', loot: { money: 70, alientech: 1, metal: 60 } },
    { id: 'rescue', skill: 'haul', name: 'Take everyone aboard', desc: 'Squeeze them all in and run for it.', loot: { money: 60, food: 150, science: 20 } }] },
  vault: { name: 'Sealed Vault', icon: '🔐', desc: 'An old metal door in the side of an asteroid. It hums.', options: [
    { id: 'pick', skill: 'scout', name: 'Find the hidden switch', desc: 'Look closely. Somebody built this to be opened.', loot: { crystal: 15, quantum: 2 } },
    { id: 'blast', skill: 'fight', name: 'Blast the door', desc: 'Loud, quick, and not very subtle.', loot: { titanium: 10, metal: 120 } }] },
  nebula: { name: 'Singing Nebula', icon: '🌫️', desc: 'A glowing cloud that plays the same four notes, over and over.', options: [
    { id: 'song', skill: 'scout', name: 'Follow the song', desc: 'Fly in and find out who is singing.', loot: { science: 80, quantum: 1 } },
    { id: 'gas', skill: 'haul', name: 'Scoop up the gas', desc: 'Fill every tank you have.', loot: { energy: 180, crystal: 10 } }] },
  camp: { name: 'Raider Camp', icon: '🏴', desc: 'A few raider ships, half asleep around a supply dump.', options: [
    { id: 'ambush', skill: 'fight', name: 'Ambush them', desc: 'Hit them before they wake up.', loot: { alientech: 2, titanium: 6 } },
    { id: 'sneak', skill: 'scout', name: 'Sneak in and copy their maps', desc: 'In and out, without a sound.', loot: { science: 60, alientech: 1 } }] },
  comet: { name: 'Ice Comet', icon: '☄️', desc: 'A huge comet, with something bright at its core.', options: [
    { id: 'ice', skill: 'haul', name: 'Haul the ice', desc: 'Cut it into blocks and fill the holds.', loot: { minerals: 160, food: 80, crystal: 6 } },
    { id: 'core', skill: 'scout', name: 'Find the bright core', desc: 'Weave through the tail to the middle.', loot: { quantum: 2, energy: 80 } }] },
};
// The museum: one set per kind of signal, shared by the whole galaxy. A full set gives everyone its perk for good (same keys as research, see mods()).
const SETS = {
  wreck: { name: 'Lost Cargo', icon: '🧳', perk: { storage: 0.05 }, desc: 'Colonies hold 5% more.', finds: [
    { id: 'mug', icon: '☕', name: 'The Captain’s Mug', desc: 'Still warm. Nobody wants to talk about that.' }, { id: 'bell', icon: '🔔', name: 'A Ship’s Bell', desc: 'It rings by itself whenever somebody comes home.' },
    { id: 'parcel', icon: '🎁', name: 'An Undelivered Parcel', desc: 'The address is a planet that isn’t on any map.' }, { id: 'compass', icon: '🧭', name: 'A Brass Compass', desc: 'It doesn’t point north. It points at lunch.' }] },
  distress: { name: 'Letters Home', icon: '💌', perk: { buildTime: -0.05 }, desc: 'Construction is 5% faster.', finds: [
    { id: 'postcard', icon: '📮', name: 'A Postcard Never Sent', desc: '“The view is lovely. Please send snacks.”' }, { id: 'photo', icon: '📷', name: 'A Family Photo', desc: 'Eleven people and a very proud robot.' },
    { id: 'drawing', icon: '🎨', name: 'A Child’s Drawing', desc: 'A house, a sun, and a spaceship as big as both.' }, { id: 'diary', icon: '📖', name: 'The Pilot’s Diary', desc: 'Mostly about the weather. There is no weather in space.' }] },
  vault: { name: 'Old Machines', icon: '⚙️', perk: { mineRate: 0.04 }, desc: 'Mines dig 4% faster.', finds: [
    { id: 'clock', icon: '🕰️', name: 'A Clock with 17 Hours', desc: 'Right twice a day, somewhere.' }, { id: 'robot', icon: '🤖', name: 'A Sleeping Robot', desc: 'It snores in binary.' },
    { id: 'key', icon: '🗝️', name: 'A Key to Nothing', desc: 'It fits every lock, and opens none of them.' }, { id: 'lamp', icon: '💡', name: 'The Lamp That Stayed On', desc: 'Ten thousand years, and the same bulb.' }] },
  nebula: { name: 'Songs of Space', icon: '🎶', perk: { shipSpeed: 0.05 }, desc: 'Every ship flies 5% faster.', finds: [
    { id: 'shell', icon: '🐚', name: 'A Humming Shell', desc: 'Hold it to your ear and you hear a star.' }, { id: 'record', icon: '💿', name: 'A Golden Record', desc: 'Side B is just whales. Everyone prefers side B.' },
    { id: 'fork', icon: '🎼', name: 'A Giant’s Tuning Fork', desc: 'One tap, and the whole museum is in tune.' }, { id: 'jar', icon: '🫙', name: 'An Echo in a Jar', desc: 'Please don’t open it. It repeats everything.' }] },
  camp: { name: 'Raider Trophies', icon: '🏴', perk: { colonyDef: 0.05 }, desc: 'Every colony defends 5% better.', finds: [
    { id: 'hat', icon: '🎩', name: 'The Raider Boss’s Hat', desc: 'Two sizes too big. Don’t tell him.' }, { id: 'map', icon: '🗺️', name: 'A Very Wrong Map', desc: 'It explains why they kept raiding that asteroid.' },
    { id: 'dice', icon: '🎲', name: 'Loaded Dice', desc: 'They always roll a six, and look guilty about it.' }, { id: 'spoon', icon: '🥄', name: 'The Spoon of Surrender', desc: 'Raiders wave a spoon when they give up. Who knew?' }] },
  comet: { name: 'Frozen Life', icon: '🧊', perk: { cropYield: 0.05 }, desc: 'Every harvest is 5% bigger.', finds: [
    { id: 'seed', icon: '🌱', name: 'A Seed from Before', desc: 'It sprouted on the way home.' }, { id: 'fern', icon: '🌿', name: 'A Snow Fern', desc: 'Water it with ice cubes.' },
    { id: 'bug', icon: '🐞', name: 'A Beetle in Ice', desc: 'It winked. Three people saw it.' }, { id: 'egg', icon: '🥚', name: 'A Mysterious Egg', desc: 'The museum keeps it warm, just in case.' }] },
};
const FINDS = Object.values(SETS).reduce((n, g) => n + g.finds.length, 0);
// What colonists ask for. Each reason has the goods that go with it, so that any two goods fit at least one reason.
const SUPPLY_ASKS = [ // stage 10 supply orders (ORDERS are the standing orders of stage 11)
  { icon: '🎂', text: 'We’re throwing a birthday party. Half the colony is coming!', goods: ['food', 'energy', 'minerals'] },
  { icon: '🍲', text: 'The community kitchen needs a bigger pot, and something to put in it.', goods: ['food', 'energy', 'metal'] },
  { icon: '🌼', text: 'We’d like to plant a garden that glows in the dark.', goods: ['food', 'minerals', 'science'] },
  { icon: '🏫', text: 'The school wants to build its own little rocket.', goods: ['science', 'metal', 'energy', 'food'] },
  { icon: '🔭', text: 'We’re building a telescope, so the kids can wave at other colonies.', goods: ['science', 'minerals', 'metal'] },
  { icon: '🔧', text: 'The roof leaks. In space, that’s a bigger problem than it sounds.', goods: ['metal', 'minerals', 'energy'] },
];
const PROJECTS = [
  { id: 'beacons', name: 'Galactic Beacon Network', icon: '📡', stages: 3, goal: 3000, perks: { warnMin: 15 }, desc: 'Raid warnings come 15 minutes sooner for everyone.' },
  { id: 'relay', name: 'Deep-Space Relay', icon: '🛰️', stages: 4, goal: 5000, perks: { shipSpeed: 0.2 }, desc: 'Every ship in the galaxy flies 20% faster.' },
  { id: 'ring', name: 'The Great Orbital Ring', icon: '🪐', stages: 5, goal: 8000, perks: { colonies: 1 }, desc: 'Everyone can own 1 more colony.' },
];

// ===================== state =====================
let DATA_DIR = __dirname;
let world = null;           // { v, seed, systems, planets: {id: planet}, players: {key: player}, invasions: [], nextId }
let notify = () => {};      // (key, event, data) -> sends to that player if online
let broadcast = (text, who) => addNews(who ? `${who}: ${text}` : text); // (text, who) -> a line in the Galaxy News room (and the Hub's news); who = the player it's about, or none for galaxy-wide news
let award = () => {};       // (key, bubbles) -> adds Bubbles to that member
let petOf = () => null;      // (key) -> { stage, form, sick } of that member's pet (civ.js knows nothing else about pets)
let spend = () => false;    // (key, bubbles) -> takes Bubbles; returns what's left, or false if they don't have enough
let isAdmin = () => false;  // (key) -> true for the AeroChat admin
let resetBubbles = () => 'the server cannot reset Bubbles'; // (stamp) -> backs up the accounts and puts every account's Bubbles back to the start; '' or why not
let saveTimer = null;
let store = null; // store.js, from the server (tests and the sim run without it)
let rand = Math.random;     // swapped in tests
const now = () => Date.now();
const on = stage => CFG.lightStage >= (CFG.lateStages[stage] || stage) && !CFG.stagesOff.includes(stage);        // is this stage of the ultralight update live?
const since = stage => world.light.start[stage];    // when it went live in this world: old crops and colonies get their grace from here
const H = 3600000;

// stage 32: what building levels 6 to 10 need, by building (every level needs these, times its level above 5)
const LATE_MAT = {
  dome: ['luxury', 'cores'], farm: ['luxury', 'alloy'], oxygen: ['luxury', 'cores'], water: ['luxury', 'cores'], climate: ['luxury', 'cores', 'contracts'],
  mine: ['alloy', 'cores'], solar: ['alloy', 'cores'], storage: ['alloy', 'contracts'], market: ['contracts', 'luxury'], spaceport: ['contracts', 'alloy'],
  lab: ['cores', 'contracts'], turret: ['alloy', 'cores', 'contracts'], shield: ['alloy', 'cores', 'contracts'], park: ['luxury', 'contracts'],
};
const LATE_SHIPS = ['defender', 'interceptor', 'burner', 'lancer', 'tender', 'cruiser', 'cargo']; // warships and Cargo Ships
// stage 32: one Wonder for each planet type. more = this much more of these, room = more housing; every Wonder also adds wonderMoney32 Money
const WONDERS = {
  lush: { name: 'Hanging Gardens', icon: '🌿', more: {}, room: 0.25, text: '25% more room for colonists' },
  crystal: { name: 'Prism Spire', icon: '💎', more: { crystal: 0.3, science: 0.2 }, text: '30% more Crystal and 20% more Science' },
  ocean: { name: 'Tide Engine', icon: '💧', more: { energy: 0.3, minerals: 0.3 }, text: '30% more Energy and Minerals' },
  desert: { name: 'Sun Forge', icon: '🔆', more: { metal: 0.3, titanium: 0.3 }, text: '30% more Metal and Titanium' },
  frozen: { name: 'Deep Ice Observatory', icon: '🔭', more: { science: 0.3, quantum: 0.3 }, text: '30% more Science and Quantum Fragments' },
  volcanic: { name: 'Magma Foundry', icon: '🔥', more: { titanium: 0.3, energy: 0.3 }, text: '30% more Titanium and Energy' },
  mystery: { name: 'Beacon of the Ancients', icon: '🛸', more: { alientech: 0.5, science: 0.2 }, text: '50% more Alien Tech and 20% more Science' },
};
// ---------- helpers ----------
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const scaleCost = (cost, level, g = CFG.costGrowth) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v * g ** (level - 1))]));
// stage 20: upper levels take Money too. Refunds of old levels use scaleCost, so nobody gets Money back that was never paid
function buildCost(cost, level) {
  const c = scaleCost(cost, level);
  if (on(20) && level >= (on(24) ? CFG.buildMoneyFrom24 : CFG.buildMoneyFrom)) c.money = (c.money || 0) + Math.round((on(24) ? CFG.buildMoney24 : CFG.buildMoney) * Math.max(c.metal || 0, c.food || 0, c.minerals || 0));
  if (on(24) && level >= CFG.buildRareFrom) { const top = Math.max(c.metal || 0, c.food || 0, c.minerals || 0); c.crystal = (c.crystal || 0) + Math.round(CFG.buildCrystal * top); if (level >= CFG.maxLevel) c.quantum = (c.quantum || 0) + Math.max(1, Math.round(CFG.buildQuantum * top)); }
  return c;
}
// stage 32: the top building level, what the next level of a building costs (materials above maxLevel), and the daily upkeep
const buildTop = () => (on(32) ? CFG.top32 : CFG.maxLevel);
function upCost(kind, level) {
  if (!(on(32) && level > CFG.maxLevel)) return buildCost(BUILD[kind].cost, level);
  const c = buildCost(BUILD[kind].cost, level), n = CFG.lvlMat32 * (level - CFG.maxLevel);
  for (const k of LATE_MAT[kind] || ['alloy', 'cores']) c[k] = n;
  return c;
}
const upkeepOf = col => (on(32) ? col.buildings.reduce((a, b) => a + Math.max(0, b.level - CFG.maxLevel), 0) * CFG.upkeep32 : 0);
const shipTop = s => (on(32) && LATE_SHIPS.includes(s.cls) ? CFG.shipTop32 : CFG.maxLevel);
const oldBuildCost = (cost, level) => { const c = scaleCost(cost, level); if (level >= CFG.buildMoneyFrom) c.money = (c.money || 0) + Math.round(CFG.buildMoney * Math.max(c.metal || 0, c.food || 0, c.minerals || 0)); return c; }; // stage 20's price
function canPay(res, cost) { return Object.entries(cost).every(([k, v]) => (res[k] || 0) >= v); }
function pay(res, cost) { for (const [k, v] of Object.entries(cost)) res[k] = round((res[k] || 0) - v, 3); }
function gain(res, amt) { for (const [k, v] of Object.entries(amt)) res[k] = round((res[k] || 0) + v, 3); }
const scaleAmt = (amt, f) => Object.fromEntries(Object.entries(amt).map(([k, v]) => [k, Math.max(1, Math.round(v * f))]));
// stage 34: fixed rewards grow with the player's economy. f = Money an hour / grow34.base, from 1 up to grow34.max; only the grow34.res resources grow
const growOf = k => (on(34) && k ? clamp(moneyPerHour(k) / CFG.grow34.base, 1, CFG.grow34.max) : 1);
const growAmt = (amt, f) => (f <= 1 ? amt : Object.fromEntries(Object.entries(amt).map(([r, v]) => [r, CFG.grow34.res.includes(r) ? Math.round(v * f) : v])));
function shortBy(res, cost) {
  return Object.entries(cost).filter(([k, v]) => (res[k] || 0) < v).map(([k, v]) => `${Math.ceil(v - (res[k] || 0))} ${RES[k].name}`).join(', ');
}
const amtText = amt => Object.entries(amt).filter(([, v]) => v > 0).map(([k, v]) => `${RES[k].icon} ${Math.round(v)} ${RES[k].name}`).join(', ');
const err = (error, code = 400) => ({ code, error });
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const get = (o, k) => (has(o, String(k)) ? o[String(k)] : undefined);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pickW = items => { const tot = items.reduce((a, [, w]) => a + w, 0); let r = rand() * tot; for (const [v, w] of items) { if ((r -= w) <= 0) return v; } return items[items.length - 1][0]; };

// ---------- world generation ----------
// Names for NEW worlds (2026-12-14 hand-made pass). The live world keeps its names unless tools/rename-systems.js is run.
const SYS_NAMES = ['Cirrus Reach', 'Clearwater', 'Meadow Cluster', 'Coral Shoals', 'Aqua Drift', 'Highland Halo', 'Glacier Run', 'Bluewater', 'Dewfall', 'Evergreen Arc', 'Sunrise Belt', 'Harbor Lights'];
const SYL_A = ['Zi', 'Mo', 'Lu', 'Pi', 'Ko', 'Bu', 'Fi', 'Nu', 'Ta', 'Wo', 'Qu', 'Ri', 'Sa', 'Yo', 'Ve', 'Gli', 'Plu', 'Zu'];
const SYL_B = ['bo', 'ra', 'li', 'mi', 'zo', 'na', 'pa', 'ku', 'ri', 'lo', 'bi', 'zz', 'mo', 'te'];
const SYL_C = ['', '', '', ' Prime', ' II', ' Minor', 'ia', 'on', 'ix', ' Major', 'a', 'us'];
const STAR_COLORS = ['gold', 'blue', 'pink', 'mint'];

function makeName(r) {
  const p = a => a[Math.floor(r() * a.length)];
  return p(SYL_A) + p(SYL_B) + (r() < 0.4 ? p(SYL_B) : '') + p(SYL_C);
}
function makeDeposits(type, r) {
  const t = PTYPES[type];
  const deps = t.deposits.map(([res, rich]) => ({ res, rich: clamp(rich + (r() < 0.3 ? 1 : 0), 1, 3) }));
  for (const [res, rich] of t.extra) if (r() < 0.45 && !deps.some(d => d.res === res)) deps.push({ res, rich });
  return deps.slice(0, 4);
}
function newPlanet(r, { type, sys, slot, home = false, name }) {
  const s = world.systems[sys];
  const ang = slot * (Math.PI * 2 / (CFG.planetsPerSystem + CFG.homesPerSystem)) + r() * 0.4;
  const d = 58 + (slot % 3) * 22 + r() * 8;
  const id = 'p' + (world.nextId++);
  world.planets[id] = {
    id, name: name || makeName(r), type, sys, slot,
    x: Math.round(s.x + Math.cos(ang) * d), y: Math.round(s.y + Math.sin(ang) * d * 0.8),
    size: round(0.8 + r() * 0.45, 2), hue: Math.round((r() - 0.5) * 40), ring: r() < 0.25, moon: r() < 0.3,
    deposits: makeDeposits(type, r), habBase: clamp(PTYPES[type].hab + Math.round((r() - 0.5) * 6), 2, 40),
    home, explored: home, discoveredBy: null, colony: null,
  };
  return world.planets[id];
}
function generateWorld() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const r = rng(seed);
  world = { v: 2, seed, systems: [], planets: {}, players: {}, invasions: [], nextId: 1 };
  const cols = 3;
  const names = [...SYS_NAMES].sort(() => r() - 0.5);
  for (let i = 0; i < CFG.systems; i++) {
    const cx = i % cols, cy = Math.floor(i / cols);
    world.systems.push({
      id: i, name: names[i % names.length],
      x: Math.round(200 + cx * 400 + (r() - 0.5) * 120), y: Math.round(170 + cy * 330 + (r() - 0.5) * 90),
      star: STAR_COLORS[Math.floor(r() * STAR_COLORS.length)],
    });
  }
  const types = Object.keys(PTYPES);
  for (let i = 0; i < CFG.systems; i++) {
    for (let k = 0; k < CFG.planetsPerSystem; k++) {
      const pool = i !== 4 ? types : ['lush', 'ocean', 'crystal', 'desert', 'mystery']; // the middle leans gentle
      newPlanet(r, { type: pool[Math.floor(r() * pool.length)], sys: i, slot: k });
    }
  }
}

// ---------- persistence ----------
function prepare() { // fills in what older worlds (and brand-new ones) don't have yet
  if (!world.invasions) world.invasions = [];
  if (!world.trades) world.trades = [];
  if (!world.contracts) world.contracts = [];
  if (!world.news) world.news = [];
  if (world.event && world.event.status === 'on' && !EVENTS[world.event.kind]) world.event = null;
  world.v = 2;
}
function load() {
  const f = path.join(DATA_DIR, 'world.json');
  if (store) world = store.read(f); // a damaged galaxy comes back from its last good copy, or the server refuses to start
  else { let raw = null; try { raw = fs.readFileSync(f, 'utf8'); } catch { /* first run */ } world = raw === null ? null : JSON.parse(raw); }
  if (!world || !world.planets) { generateWorld(); save(); }
  prepare();
  if (!world.light || !world.light.start) world.light = { start: {} };
  const month = since(11);
  for (let i = 1; i <= 26; i++) if (!on(i)) delete world.light.start[i]; else if (!since(i)) world.light.start[i] = now(); // each stage starts its own clock the first time it runs
  if (on(11)) {
    for (const p of Object.values(world.players)) if (p.home) seasonOf(p);
    if (!month) addNews('🎖️ Month 1 has begun! Earn ranks, take on weekly goals and leave standing orders behind. See the Month tab in the Hub.');
  }
}
// ---------- Galaxy 2.0 ----------
// A full reset (owner, 2026-12-17): a new empty galaxy for everyone, every account's Bubbles back to a new player's, nothing refunded.
// AeroChat itself (accounts, friends, messages, rooms, pets, shop items) is untouched. Backups first, both, or it doesn't run:
// world-before-galaxy2-<time>.json here, accounts-before-galaxy2-<time>.json from the server. Undo: stop the server, put both back.
function galaxy2() {
  const t = now(), stamp = new Date(t).toISOString().replace(/[:.]/g, '-');
  try { fs.writeFileSync(path.join(DATA_DIR, `world-before-galaxy2-${stamp}.json`), JSON.stringify(world)); }
  catch (e) { return 'Galaxy 2.0 did not start, because the world backup could not be saved: ' + e.message; }
  const bad = resetBubbles(stamp);
  if (bad) return 'Galaxy 2.0 did not start: ' + bad;
  const light = world.light, nextEv = world.nextEv, was = Object.keys(world.players);
  generateWorld();
  prepare();
  world.light = light; // the stages stay on, with their own clocks
  if (nextEv) world.nextEv = nextEv; // event ids never repeat
  world.galaxy2 = t;
  flush(true);
  broadcast('🌌 Galaxy 2.0 has begun! Everyone starts Star Colonies again from scratch, in a brand-new galaxy. Found your colony!');
  for (const k of was) notify(k, 'civ', { kind: 'galaxy2' }); // open pages go to the start screen: pick a home world again
  return '';
}
function save() { if (!saveTimer) saveTimer = setTimeout(() => flush(), 1000); }
function flush(sync) {
  if (!world) return;
  clearTimeout(saveTimer); saveTimer = null;
  const f = path.join(DATA_DIR, 'world.json');
  if (store) return (sync ? store.writeSync : store.write)(f, world);
  const data = JSON.stringify(world);
  if (sync) { fs.writeFileSync(f + '.tmp', data); fs.renameSync(f + '.tmp', f); }
  else fs.writeFile(f + '.tmp', data, e => { if (!e) fs.rename(f + '.tmp', f, () => {}); });
}

// ---------- players ----------
// ---------- presidents (stage B) ----------
// part counts must match public/pres.js PARTS
const PRES_PARTS = { skin: 6, hair: 6, hairC: 10, suit: 8, suitC: 10, hat: 8, acc: 6 };
const presPrice = (part, v) => ((CFG.presPrices[part] || [])[v]) || 0;
function defaultPres(name) {
  let h = 2166136261;
  for (const ch of String(name || '').toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const pick = n => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h % n; };
  return { skin: pick(6), hair: pick(5), hairC: pick(10), suit: 0, suitC: pick(10), hat: 0, acc: 0, owned: [] };
}
// the president with only the parts the player may wear (anything unknown or not owned falls back)
function presOf(p) {
  if (!p) return null;
  const out = {};
  for (const [k, n] of Object.entries(PRES_PARTS)) { const v = p.pres && p.pres[k]; out[k] = Number.isInteger(v) && v >= 0 && v < n ? v : 0; }
  return out;
}

function player(key, name) {
  let p = world.players[key];
  if (!p) p = world.players[key] = { name, res: Object.fromEntries(RES_KEYS.map(k => [k, CFG.startRes[k] || 0])), home: null, colonies: [], log: [], made: now() };
  if (name) p.name = name;
  // fields added after the first version: filled in for older saves
  p.tech = p.tech || []; p.research = p.research || null; p.ships = p.ships || []; p.yard = p.yard || null;
  p.nextShip = p.nextShip || 0; p.reports = p.reports || []; p.trophies = p.trophies || {};
  p.cosmetics = p.cosmetics || []; p.quests = p.quests || []; p.cheered = p.cheered || {}; p.daily = p.daily || null; p.tut = p.tut || []; st(p);
  if (p.res.money == null) p.res.money = CFG.startRes.money;
  if (!p.pres) p.pres = defaultPres(p.name || key);
  if (!Array.isArray(p.pres.owned)) p.pres.owned = [];
  return p;
}
function logTo(key, icon, text, alert = false) {
  const p = world.players[key];
  if (!p) return;
  const entry = { ts: now(), icon, text, alert };
  p.log.unshift(entry);
  p.log.length = Math.min(p.log.length, CFG.logMax);
  notify(key, 'civ', { kind: 'log', entry });
}
// What a player's research adds up to.
function mods(p) {
  const m = on(7) ? { ...(world.perks || {}) } : {}; // finished galaxy projects
  if (on(10) && world.museum) for (const g of Object.keys(world.museum.done)) for (const [k, v] of Object.entries(SETS[g].perk)) m[k] = (m[k] || 0) + v; // full museum sets
  for (const id of (p && p.tech) || []) for (const [k, v] of Object.entries(effOf(id))) m[k] = (m[k] || 0) + v;
  if (on(24) && p && p.deep) for (const [k, n] of Object.entries(p.deep)) if (DEEP[k]) { const D = DEEP[k]; m[D.mod] = (m[D.mod] || 0) + D.step * n; if (D.mod2) m[D.mod2] = (m[D.mod2] || 0) + D.step2 * n; }
  if (on(24) && p && p.alien) for (const [k, n] of Object.entries(p.alien)) if (ALIEN[k]) for (const [x, v] of Object.entries(ALIEN[k].mods)) m[x] = (m[x] || 0) + v * n;
  const ev = activeEvent();
  if (ev && EVENTS[ev.kind].eff) for (const [k, v] of Object.entries(EVENTS[ev.kind].eff)) m[k] = (m[k] || 0) + v;
  return m;
}
const modsOf = key => mods(world.players[key]);
// stage 20: exploring and founding cost Money, light at first
const tripCost = (p, kind) => kind === 'explore' ? (p.trips ? Math.min(CFG.tripMax, Math.round(CFG.tripFirst * CFG.tripGrow ** (p.trips - 1))) : 0)
  : kind === 'colonize' ? CFG.landCost[Math.min(CFG.landCost.length - 1, p.colonies.length)] : 0;
const maxColonies = p => CFG.baseColonies + (mods(p).colonies || 0);
function fleetCap(p) {
  let lv = 0;
  for (const id of p.colonies) { const c = world.planets[id] && world.planets[id].colony; if (c) for (const b of c.buildings) if (b.kind === 'spaceport') lv += b.level; }
  return CFG.fleetBase + CFG.fleetPerSpaceport * lv + (mods(p).fleet || 0);
}
const spaceportLevel = planet => Math.max(0, ...planet.colony.buildings.filter(b => b.kind === 'spaceport').map(b => b.level));

// ---------- colony math ----------
const levelOf = b => (b.lapse && b.level > CFG.maxLevel ? CFG.maxLevel : b.level); // working level (an upgrade in progress keeps the old level working; stage 32: unpaid upkeep keeps late levels at maxLevel)
function tierFor(hab) { let t = 0; CFG.tiers.forEach((x, i) => { if (hab >= x.min) t = i; }); return t; }
const maxFarm = col => Math.max(0, ...col.buildings.filter(b => b.kind === 'farm').map(levelOf));
const mineLevel = (res, m) => Math.max(1, MINE[res].level + (m.mineReq || 0));
// top = the highest level this building had before raiders damaged it (stage 26): what you built once goes back up at the old speed
const buildMs = (kind, level, m = {}, top = 0) => (on(32) && level > CFG.maxLevel ? Math.round(buildMs0(kind, CFG.maxLevel, m, 0) * CFG.topTime32) : buildMs0(kind, level, m, top));
const buildMs0 = (kind, level, m = {}, top = 0) => Math.round(BUILD[kind].mins * 60000 * CFG.timeGrowth ** (level - 1) * (1 + (m.buildTime || 0)) * (on(26) && level > top ? CFG.lateBuild[level] || 1 : 1) / (1 + (m.haste || 0)) / CFG.speed);
const builders = m => CFG.builders + (m.builders || 0);
// how many constructions at once here: a Factory has one builder more, and repairs after a lost raid keep every builder busy (stage 24)
const landPrice = col => ((col.land || 0) >= CFG.landMax ? null : { money: Math.round(CFG.landFirst * CFG.landGrow ** (col.land || 0)), crystal: Math.round(CFG.landCrystal * CFG.landGrow ** (col.land || 0)) }); // stage 24: the next building spot that Money can buy here
const crewsOf = (col, m) => (damaged(col) ? 0 : builders(m) + (on(24) && roleOf(col) === 'factory' ? 1 : 0));
const damaged = col => !!(on(24) && col.fix);
const rushCost = (b, t = now()) => Math.max(on(24) ? CFG.rushMin24 : CFG.rushMin, Math.ceil((b.done - t) / 60000 * CFG.speed * (on(24) ? CFG.rushPerMin24 : CFG.rushPerMin)));
// owner's ships sitting at this planet (not flying, not broken)
function dockedAt(planet) {
  const p = planet.colony && world.players[planet.colony.owner];
  return p ? p.ships.filter(s => s.at === planet.id && !s.mission && s.hp > 0) : [];
}

// Everything derived from a colony's buildings right now: power, crew, habitability, rates.
const petCache = {}; // key -> { t, v }: derive() runs on every read
function petBonus(key, planetId) {
  const p = world.players[key];
  if (!on(6) || !p || (p.petAt && p.colonies.includes(p.petAt) ? p.petAt : p.home) !== planetId) return {};
  let c = petCache[key];
  if (!c || now() - c.t > 30000) c = petCache[key] = { t: now(), v: petOf(key) };
  return (c.v && !c.v.sick && CFG.pet[c.v.form || c.v.stage]) || {};
}
const prepIs = inv => inv.prep || (inv.order && ORDERS[inv.order].as); // what the colony is doing for this raid: your choice, else the standing order
const prepOn = planet => { const inv = activeInvasion(planet.id); return inv && prepIs(inv); };
// Colonists eat from the owner's stockpile while the owner is around; a well fed colony makes more and grows faster.
const mealEats = (tier = 0) => CFG.mealPerColonist * (CFG.mealTier[tier] || 1), mealPlus = () => CFG.mealBonus, mealKeep = () => (on(10) ? 0 : CFG.mealReserve); // Food per colonist an hour, and what a meal adds
const cheersOn = col => (on(37) && col.cheerUp && col.cheerUp.until > col.t ? 1 : 0); // stage 37: is somebody's cheer still lifting production, as of the moment the colony is worked out to
const feasting = col => on(10) && (col.feast || 0) > col.t; // as of the moment the colony is worked out to
const feastCost = col => ({ food: Math.max(CFG.feastMin, Math.round(col.pop * CFG.feastPerColonist)) });
const fedNow = col => { const o = world.players[col.owner]; return !!(on(8) && CFG.mealPerColonist && o && (o.res.food || 0) > mealKeep() && now() < (o.seen || 0) + CFG.offlineHours * H); };
// col.role = { id, t: when it was chosen, from: when it starts to work, on: it works, pack: when its last pack was made }. Going back to all-round clears id.
const roleOf = col => (on(13) && col.role && col.role.on && col.role.id) || null;
function packDue(col, t) { // can this colony make a pack now?
  const R = ROLES[roleOf(col)], p = world.players[col.owner]; if (!R || !R.pack || !p) return false;
  return t >= col.role.pack + CFG.packHours * H / CFG.speed && packsOf(p)[R.pack] < CFG.packMax && canPay(p.res, scaleAmt(PACKS[R.pack].cost, CFG.packKeep));
}
const packsOf = p => (p.packs = p.packs || { rations: 0, parts: 0 });
const roleDue = (col, t) => !!(on(13) && col.role && (!col.role.on && col.role.id && col.role.from <= t || packDue(col, t)));
function roleWork(planet, t) {
  const col = planet.colony, p = world.players[col.owner];
  if (col.role.id && !col.role.on && col.role.from <= t) { col.role.on = true; col.role.pack = col.role.from; logTo(col.owner, ROLES[col.role.id].icon, `${planet.name} is a ${ROLES[col.role.id].name} now.`); }
  if (!packDue(col, t)) return;
  const k = ROLES[col.role.id].pack; pay(p.res, PACKS[k].cost); p.packs[k]++; col.role.pack = t;
  logTo(col.owner, PACKS[k].icon, `${planet.name} made ${PACKS[k].name} for ${amtText(PACKS[k].cost)}. You have ${p.packs[k]} of ${CFG.packMax}.`);
  if (on(14)) arkAuto(col.owner);
}
function takePack(p, inv, k) { usePack(p, k); (inv.packs = inv.packs || {})[k] = 1; }
function usePack(p, k) {
  if (packsOf(p)[k] >= CFG.packMax) for (const id of p.colonies) { const c = world.planets[id] && world.planets[id].colony; if (c && c.role && c.role.on && ROLES[c.role.id].pack === k) c.role.pack = Math.max(c.role.pack, now()); } // a full store: the clock waited
  p.packs[k]--;
}
function derive(planet, fed = fedNow(planet.colony)) {
  const col = planet.colony, T = PTYPES[planet.type], m = modsOf(col.owner);
  const docked = dockedAt(planet);
  const cargoN = Math.min(3, docked.filter(s => s.cls === 'cargo').length), minerN = Math.min(2, docked.filter(s => s.cls === 'miner').length);
  let supply = 0, demand = 0, crew = 0, housing = CFG.basePop, plots = 0, storage = 0, turrets = 0, guards = 0;
  const hab = { housing: 0, food: 0, energy: 0, env: 0, tech: 0, infra: 0, pet: petBonus(col.owner, planet.id).hab || 0, industry: 0 };
  const R = ROLES[roleOf(col)] || {}; // stage 13
  const WD = on(32) && col.wonder && col.wonder.on ? WONDERS[planet.type] : null; // stage 32
  const dirty = on(5) && !m.cleanMine && (col.founded >= since(5) || now() >= since(5) + CFG.industryGraceHours * H);
  for (const b of col.buildings) {
    const L = levelOf(b), d = BUILD[b.kind];
    if (!L) continue;
    supply += (d.supply || 0) * CFG.powerPerGenerator * L * T.energy * (1 + (m.power || 0));
    demand += (d.power || 0) * L;
    crew += (b.kind === 'mine' && m.autoMine ? 0 : (d.crew || 0)) * L;
    housing += (d.housing || 0) * L;
    plots += (d.plots ? d.plots + (m.plotsPerFarm || 0) : 0) * L;
    if (b.kind === 'storage') storage += L;
    if (d.defense) turrets += L;
    if (d.guard) guards += L;
    if (dirty) hab.industry -= (CFG.industryHab[b.kind] || 0) * L;
    for (const [k, v] of Object.entries(d.hab || {})) hab[k] += v * L * (T.doubleHab === b.kind ? 2 : 1);
  }
  if (on(24)) housing = Math.round((housing + CFG.waterRoom * kindLevels(planet, 'water')) * (1 + (R.crop > 1 ? CFG.farmRoom : 0) + (m.room || 0) + ((PT24[planet.type] || {}).room || 0) + (WD && WD.room || 0)));
  const airy = Math.max(0, hab.env - CFG.habCaps.env), over = Math.max(0, hab.infra - CFG.habCaps.infra); // stage 24: what the caps cut off
  let nice = 0; if (on(24)) for (const b of col.buildings) if (b.kind === 'park' || BUILD[b.kind].decor) nice += (BUILD[b.kind].hab.infra || 0) * levelOf(b);
  const comfort = on(24) ? airy + Math.min(nice, over) : 0, spots = Math.min(CFG.comfortMax, Math.floor(comfort / CFG.comfortPer)), caves = on(24) && (PT24[planet.type] || {}).spots || 0;
  hab.env += m.hab || 0;
  const powerEff = demand ? Math.min(1, supply / demand) : 1;
  hab.energy = demand === 0 && supply === 0 ? 0 : powerEff >= 1 ? 6 + Math.min(4, (supply - demand) / 3) : -Math.round((1 - powerEff) * 20);
  const pop = col.pop;
  const crewEff = crew ? Math.min(1, pop / crew) : 1;
  if (pop >= housing - 0.01 && housing > CFG.basePop) hab.housing -= 2; // a bit crowded
  for (const k of Object.keys(hab)) hab[k] = Math.round(Math.min(CFG.habCaps[k] + (k === 'env' ? m.hab || 0 : 0), hab[k]));
  const habTotal = clamp(planet.habBase + Object.values(hab).reduce((a, b) => a + b, 0), 0, 100);
  const tier = tierFor(habTotal);
  const bonus = 1 + CFG.tiers[tier].bonus;
  const eff = powerEff * crewEff * bonus;
  const mineEff = powerEff * (m.autoMine ? 1 : crewEff) * bonus * (1 + (m.mineRate || 0)) * (1 + 0.25 * minerN);
  const prep = prepOn(planet), rates = {}; // per hour
  for (const b of col.buildings) {
    const L = levelOf(b), d = BUILD[b.kind];
    if (!L) continue;
    if (b.kind === 'mine' && b.dep != null) {
      const dep = planet.deposits[b.dep];
      if (dep && L >= mineLevel(dep.res, m)) rates[dep.res] = (rates[dep.res] || 0) + MINE[dep.res].rate * dep.rich * L * mineEff * (T.mine[dep.res] || 1) * (RES[dep.res].rare ? 1 + (m.rareRate || 0) : 1) * (R.mine || 1);
    }
    if (d.supply) rates.energy = (rates.energy || 0) + CFG.energyPerGenerator * L * T.energy * crewEff * bonus * (1 + (m.power || 0));
    if (d.science) rates.science = (rates.science || 0) + d.science * L * eff * T.science;
    if (d.money) rates.money = (rates.money || 0) + CFG.marketPerLevel * L * eff * (1 + 0.05 * pop) * (R.market || 1);
  }
  if (pop > 0) rates.money = (rates.money || 0) + pop * CFG.taxPerColonist * bonus; // colonist taxes
  if (on(24)) {
    if (rates.money) rates.money *= 1 + (m.income || 0) + perkOf(world.players[col.owner], 'cantina') + ((PT24[planet.type] || {}).income || 0);
    if (m.make) for (const k of Object.keys(rates)) if (k !== 'money') rates[k] *= 1 + m.make;
    if (m.survey) { const n = Math.min(CFG.surveyMax, docked.filter(s => s.cls === 'explorer').length); if (n) for (const [k, v] of Object.entries(CFG.surveyEach)) rates[k] = (rates[k] || 0) + v * n; }
  }
  if (WD) { for (const [k, v] of Object.entries(WD.more)) if (rates[k]) rates[k] *= 1 + v; if (rates.money) rates.money *= 1 + CFG.wonderMoney32; }
  if (prep === 'divert') for (const r of [...planet.deposits.map(x => x.res), 'science']) delete rates[r];
  if (prep === 'evacuate') for (const k of Object.keys(rates)) delete rates[k];
  for (const k of Object.keys(rates)) rates[k] = round(rates[k] * (1 + (fed ? mealPlus() : 0) + (feasting(col) ? CFG.feastBonus : 0)) * (1 + CFG.cheer37.plus * cheersOn(col)) * (R.all || 1) * (damaged(col) ? CFG.fixSlow : 1), 2);
  const cap = Math.round((CFG.bufferBase + storage * CFG.bufferPerStorage) * (1 + (m.storage || 0) + (on(24) && R.mine > 1 ? CFG.factoryCap : 0))) + 250 * cargoN;
  const caps = Object.fromEntries(RES_KEYS.map(k => [k, RES[k].rare ? Math.max(20, Math.round(cap * CFG.rareBufferFactor)) : cap]));
  const cd = 1 + (m.colonyDef || 0) + (on(24) ? Math.min(CFG.labDefMax, CFG.labDef * kindLevels(planet, 'lab')) : 0);
  const def = { core: CFG.baseColonyDefense * cd, turret: turrets * CFG.turretDefense * (1 + (m.turret || 0)) * cd, shield: guards * CFG.shieldDefense * cd, tech: (m.planetDef || 0) * cd };
  const defense = Math.round(def.core + def.turret + def.shield + def.tech);
  return {
    supply: round(supply, 1), demand, powerEff: round(powerEff, 3), crew, crewEff: round(crewEff, 3), housing, plots, hab, habTotal, tier, rates, caps,
    slots: CFG.tiers[tier].slots + spots + caves + (on(24) ? col.land || 0 : 0), ...(on(24) ? { comfort, spots } : {}), slotsUsed: on(24) ? col.buildings.filter(b => !BUILD[b.kind].decor).length : col.buildings.length, farmLevel: maxFarm(col), defense, def, ...(on(8) ? { fed, eats: round(pop * CFG.mealPerColonist * CFG.mealTier[tier], 1) } : {}), builders: crewsOf(col, m), cargoN, minerN,
  };
}

// Advance a colony from col.t to t, splitting the time at each construction finish.
function settle(planet, t = now()) {
  const col = planet.colony;
  if (!col) return;
  const auto = on(10) && col.farmUp.includes('replant'), crops = { n: 0, got: {} };
  for (let guard = 0; guard < (auto ? 2000 : 200) && col.t < t; guard++) {
    if (on(13) && col.role && col.role.id && !col.role.on && col.role.from <= col.t) roleWork(planet, col.t);
    if (col.fix && col.fix.until <= col.t) repaired(planet);
    const next = col.buildings.filter(b => b.done && b.done > col.t && b.done <= t).sort((a, b) => a.done - b.done)[0];
    const turn = on(13) && col.role && col.role.id && !col.role.on && col.role.from > col.t && col.role.from < (next ? next.done : t); // a role that starts in between
    const stop = turn ? col.role.from : next ? next.done : t, mend = damaged(col) && col.fix.until < stop, end = mend ? col.fix.until : stop; // the repairs are done in between
    if (auto) { // what it brings in is there for the next meal
      const w = Math.min(...col.plots.filter(p => p.crop).map(p => wiltAt(planet, p)).filter(w => w > col.t));
      if (w < end && !(feasting(col) && col.feast < w) && !(cheersOn(col) && col.cheerUp.until < w)) { advance(planet, w - col.t); col.t = w; autoHarvest(planet, w, crops); continue; }
    }
    if (on(32) && col.wonder && !col.wonder.on && col.wonder.at > col.t && col.wonder.at < end) { advance(planet, col.wonder.at - col.t); col.t = col.wonder.at; wonderDone(planet); continue; } // stage 32: a Wonder works from the moment it is done
    if (cheersOn(col) && col.cheerUp.until < end && !(feasting(col) && col.feast < col.cheerUp.until)) { advance(planet, col.cheerUp.until - col.t); col.t = col.cheerUp.until; delete col.cheerUp; continue; }
    if (feasting(col) && col.feast < end) { advance(planet, col.feast - col.t); col.t = col.feast; continue; } // stage 10: the party is over: the rest at the normal rate
    advance(planet, end - col.t);
    col.t = end;
    if (next && !turn && !mend) { finish(planet, next); goOn(planet, next, col.t); }
  }
  for (const b of col.buildings) if (b.done && b.done <= col.t) finish(planet, b);
  if (on(32) && col.wonder && !col.wonder.on && col.wonder.at <= Math.max(col.t, t)) { if (col.wonder.at > col.t) { advance(planet, col.wonder.at - col.t); col.t = col.wonder.at; } wonderDone(planet); }
  col.t = Math.max(col.t, t);
  if (col.fix && col.fix.until <= t) repaired(planet);
  if (roleDue(col, t)) roleWork(planet, t);
  if (on(4) && col.farmUp.includes('replant')) autoHarvest(planet, t, auto ? crops : null);
  if (crops.n) logTo(col.owner, '🔁', `The Auto-Replanter on ${planet.name} brought in ${crops.n} crop${crops.n === 1 ? '' : 's'} before ${crops.n === 1 ? 'it' : 'they'} wilted: ${amtText(crops.got)}.`);
}
// stage 32: a Wonder, one per colony, built over wonderHours32 in a Thriving colony or better
function wonderDone(planet) {
  const col = planet.colony, W = WONDERS[planet.type]; col.wonder.on = true;
  logTo(col.owner, '🏛️', `The ${W.name} on ${planet.name} is finished. The colony now has ${W.text} and ${Math.round(CFG.wonderMoney32 * 100)}% more Money.`);
}
function wonderStart(key, planet) {
  const p = world.players[key], col = planet.colony, W = WONDERS[planet.type];
  if (!W) return 'This planet has no Wonder.';
  if (col.wonder) return col.wonder.on ? `The ${W.name} already stands here.` : `The ${W.name} is already being built here.`;
  if (tierFor(derive(planet).habTotal) < CFG.bizTier31) return `A Wonder needs a Thriving colony or better. Raise the habitability of ${planet.name} first.`;
  const cost = CFG.wonder32;
  if (!canPay(p.res, cost)) return `The ${W.name} needs ${shortBy(p.res, cost)} more. Materials come from businesses: back other players’ businesses to get the kinds you don’t make.`;
  settle(planet); pay(p.res, cost);
  col.wonder = { kind: planet.type, at: now() + CFG.wonderHours32 * H / CFG.speed, on: false };
  logTo(key, '🏛️', `Work on the ${W.name} on ${planet.name} has begun. It takes ${CFG.wonderHours32 / 24} days.`);
  return null;
}
// Hours without Food before colonists start to starve: 12 from stage 30 on, 2 before. A colony that was already hungry keeps its hours,
// so the hours count from when its Food ran out, and anybody already lost stays lost.
const hungerGrace = () => (on(30) ? CFG.hungerGrace : CFG.hungerGraceOld);
const hrsText = n => `${n} hour${n === 1 ? '' : 's'}`;
// Stage 10: first the hours with a meal, then the hours without. Meals only count for a day after the owner was last here, so a long holiday starves for at most a day minus the grace.
function starve(planet, owner, fed, without) {
  const col = planet.colony, was = Math.max(0, (col.hungry || 0) - 2 * fed), now2 = was + without; // they recover twice as fast as they get hungry
  col.hungry = round(now2, 4);
  if (!now2) { col.starved = 0; return; }
  const grace = hungerGrace(), deadly = Math.max(0, now2 - Math.max(was, grace));
  if (on(30) && was < grace - CFG.hungerRemind && now2 >= grace - CFG.hungerRemind && now2 < grace) logTo(col.owner, '🍽️', `Colonists on ${planet.name} have had no Food for ${hrsText(Math.floor(now2))}. They start to starve in about ${hrsText(Math.max(1, Math.round(grace - now2)))} unless they get some. Space Carrot seeds are free.`, true);
  let left = Math.max(Math.min(col.pop, CFG.starveFloor), col.pop * Math.exp(-CFG.starveRate * deadly));
  if (on(27) && col.folk) left = Math.max(left, Math.min(col.pop, folkFloor(planet))); // stage 27: hunger never takes kids or the last grown-up, the same as raids
  const lost = col.pop - left;
  if (lost <= 0) return;
  const before = col.starved || 0;
  col.pop = round(left, 3); col.starved = before + lost; owner.starved = round((owner.starved || 0) + lost, 3);
  if (before < 1 && col.starved >= 1) logTo(col.owner, '💀', `Colonists on ${planet.name} are starving after ${hrsText(grace)} without Food. Some of them are lost every hour until they have Food again. Plant Space Carrots: the seeds are free.`, true);
  if (on(27) && col.folk) folkStarve(planet);
}
// Colonies share one stockpile, so they are worked out hour by hour side by side: no colony eats a whole night's Food before the others get any.
function settleMeals(keys, t = now()) {
  let did = false;
  for (const key of keys) {
    const p = world.players[key], homes = p.colonies.map(id => world.planets[id]).filter(pl => pl && pl.colony); if (!homes.length) continue;
    const from = Math.max(t - 48 * H, Math.min(...homes.map(pl => pl.colony.t)));
    if (t - from >= H) { did = true; for (let q = from + H; q < t; q += H) for (const pl of homes) if (pl.colony.t < q) settle(pl, q); for (const pl of homes) settle(pl, t); }
    const eats = t < (p.seen || 0) + CFG.offlineHours * H ? homes.reduce((a, pl) => a + pl.colony.pop * mealEats(derive(pl).tier), 0) : 0, hours = eats ? (p.res.food || 0) / eats : Infinity;
    if (hours < CFG.hungerWarn && !p.foodWarned) { p.foodWarned = true; did = true; logTo(key, '🍽️', p.res.food > 0 ? `Your colonists have Food for about ${hrsText(Math.max(1, Math.round(hours)))} more. If it runs out, they start to starve after ${hrsText(hungerGrace())} without any.` : `Your colonists have run out of Food. They start to starve after ${hrsText(hungerGrace())} without any, so harvest or plant something soon. Space Carrot seeds are free.`, true); }
    else if (hours > CFG.hungerWarn * 2 && p.foodWarned) p.foodWarned = false;
  }
  return did;
}
function advance(planet, ms) {
  if (ms <= 0) return;
  const col = planet.colony, hrs = ms / H * CFG.speed;
  const meals = on(8) && CFG.mealPerColonist > 0, d = derive(planet, meals);
  const t0 = col.t, t1 = col.t + ms;
  const cons = (world.contracts || []).filter(c => c.status === 'active' && c.seller === col.owner && c.taxFrom < t1 && c.end > t0);
  const owner = world.players[col.owner], from = on(4) ? Math.max(t0, since(4)) : t1; // overflow: from the start of its stage until the owner has been gone for a day
  const hereFor = owner ? clamp((Math.min(t1, (owner.seen || 0) + CFG.offlineHours * H) - from) / ms, 0, 1) : 0; // the share of this stretch that it counts for
  let fedFor = 0; // the share of this stretch that they had a meal
  if (meals && owner) {
    const here = clamp((Math.min(t1, (owner.seen || 0) + CFG.offlineHours * H) - Math.max(t0, since(8))) / ms, 0, 1), need = col.pop * CFG.mealPerColonist * CFG.mealTier[d.tier] * hrs * here;
    const eaten = Math.min(need, Math.max(0, (owner.res.food || 0) - mealKeep()));
    if (eaten > 0) { owner.res.food = round(owner.res.food - eaten, 3); fedFor = here * eaten / need; }
    if (on(10) && need > 0) starve(planet, owner, hrs * fedFor, hrs * Math.max(0, here - fedFor) * clamp((t1 - since(10)) / ms, 0, 1));
  }
  const party = feasting(col) ? CFG.feastBonus : 0, mealK = meals ? (1 + mealPlus() * fedFor + party) / (1 + mealPlus() + party) : 1;
  for (const [k, rate] of Object.entries(d.rates)) {
    const v = rate * mealK;
    let made = v * hrs;
    for (const c of cons) if (c.res === k && made > 0) { // the buyer's share of what was made inside the contract's paying window
      const frac = (Math.min(t1, c.end) - Math.max(t0, c.taxFrom)) / ms;
      const take = v * hrs * frac * c.share / 100;
      if (take <= 0) continue;
      made -= take; c.got = round((c.got || 0) + take, 3);
      const buyer = world.players[c.buyer];
      if (buyer) buyer.res[k] = round((buyer.res[k] || 0) + take, 3);
    }
    const total = (col.buf[k] || 0) + made, over = total - Math.max(d.caps[k], col.buf[k] || 0);
    col.buf[k] = round(Math.min(d.caps[k], total), 3);
    if (over > 0 && hereFor > 0 && !RES[k].rare && CFG.overflowKeep) owner.res[k] = round((owner.res[k] || 0) + over * hereFor * CFG.overflowKeep, 3);
  }
  const grow = CFG.popGrowthPerHour * Math.max(0.2, d.habTotal / 50) * hrs * (1 + CFG.mealGrowth * fedFor);
  if (!on(10) || !((col.hungry || 0) > 0)) col.pop = round(Math.min(d.housing, col.pop + grow), 3); // nobody moves to a hungry colony
}
function finish(planet, b) {
  b.level++;
  b.done = null;
  const col = planet.colony, d = BUILD[b.kind];
  if (b.kind === 'farm') syncPlots(planet);
  if (b.kind === 'mine' && b.dep == null) b.dep = bestDeposit(planet, b);
  logTo(col.owner, d.icon, `${d.name} ${b.level > 1 ? `reached level ${b.level}` : 'finished'} on ${planet.name}.`);
}
function repaired(planet) { delete planet.colony.fix; logTo(planet.colony.owner, '🔧', `${planet.name} is repaired. Everything runs at full speed again.`); }
// Orbital Assembly (stage 24): the crew goes on with the next level of what it just finished, unless you turned that off
function goOn(planet, b, t) {
  const col = planet.colony, p = world.players[col.owner];
  if (!on(24) || !p || p.noAuto || b.done || BUILD[b.kind].decor || b.level >= CFG.maxLevel || t > (p.seen || 0) + CFG.offlineHours * H) return;
  const m = mods(p); if (!m.autoBuild || col.buildings.filter(x => x.done).length >= crewsOf(col, m)) return;
  const cost = buildCost(BUILD[b.kind].cost, b.level + 1); if (!canPay(p.res, cost)) return;
  pay(p.res, cost); b.started = t; b.done = t + buildMs(b.kind, b.level + 1, m, b.top);
}
function syncPlots(planet) {
  const col = planet.colony, m = modsOf(col.owner);
  const want = col.buildings.filter(b => b.kind === 'farm').reduce((a, b) => a + (BUILD.farm.plots + (m.plotsPerFarm || 0)) * levelOf(b), 0);
  while (col.plots.length < want) col.plots.push({ crop: null, planted: 0, ready: 0 });
  if (col.plots.length > want) col.plots.length = want;
}
function bestDeposit(planet, b) {
  const m = modsOf(planet.colony.owner);
  let best = null, score = -1;
  planet.deposits.forEach((d, i) => { if (levelOf(b) >= mineLevel(d.res, m)) { const s = MINE[d.res].rate * d.rich; if (s > score) { score = s; best = i; } } });
  return best;
}
// when a ripe crop stops being at its best. Crops that were already ripe when stage 4 came get their full window from then.
function wiltAt(planet, p) {
  if (!p.crop) return null;
  return !on(4) || modsOf(planet.colony.owner).noWilt ? Infinity : Math.max(p.ready, since(4)) + CROPS[p.crop].window * H / CFG.speed;
}
// takes one ripe plot into `got` (and replants it); the caller has checked that it's ripe
function reap(planet, owner, p, t, got) {
  let crop = p.crop; const col = planet.colony, f = t > wiltAt(planet, p) ? CFG.wiltYield : 1;
  gain(got, f === 1 ? cropYield(planet, crop) : scaleAmt(cropYield(planet, crop), f));
  p.crop = null; p.planted = 0; p.ready = 0;
  const combined = Object.fromEntries(RES_KEYS.map(k => [k, (owner.res[k] || 0) + (got[k] || 0)]));
  if (on(10) && CROP_OLD[crop]) crop = cropLocked(planet, CROP_OLD[crop]) ? 'carrot' : CROP_OLD[crop];
  if (!col.farmUp.includes('replant')) return false;
  // col.reseed: the crop the owner picked for the Auto-Replanter. When it can't be planted right now, the same crop goes back in
  crop = [on(37) && col.reseed, crop].find(c => c && get(CROPS, c) && !cropLocked(planet, c) && canPay(combined, CROPS[c].seed)); if (!crop) return false;
  pay(got, CROPS[crop].seed); // seeds come out of the harvest
  p.crop = crop; p.planted = t; p.ready = t + growMs(planet, crop);
  return true;
}
// the two things every visit starts with. `got` is already in the player's stockpile
function harvestAt(me, planet, idx) {
  const col = planet.colony, t0 = now(), got = {}; let n = 0, replanted = 0;
  for (const i of idx) {
    const p = col.plots[i];
    if (!p || !p.crop || p.ready > t0) continue;
    n++;
    if (reap(planet, me, p, t0, got)) replanted++;
  }
  if (!n) return { got, n, replanted, foodLost: 0 };
  for (const k of Object.keys(got)) got[k] = Math.round(got[k]);
  const foodLost = fitFood(me, got);
  gain(me.res, got);
  st(me).harvests += n;
  col.notifiedReady = 0; col.wiltWarned = 0;
  return { got, n, replanted, foodLost };
}
function collectAt(key, planet) {
  const me = world.players[key], col = planet.colony, got = {};
  for (const [k, v] of Object.entries(col.buf)) { const n = Math.floor(v); if (n > 0) { got[k] = n; col.buf[k] = round(v - n, 3); } }
  let find = null;
  if (planet.type === 'mystery' && now() - (col.lastFind || 0) > H / CFG.speed && rand() < 0.5) {
    const pool = [['alientech', 2], ['quantum', 3], ['crystal', 6], ['science', 15]];
    const [res, amt] = pool[Math.floor(rand() * pool.length)];
    got[res] = (got[res] || 0) + amt; col.lastFind = now();
    find = `${RES[res].icon} ${amt} ${RES[res].name}`;
  }
  gain(me.res, got);
  if (find) logTo(key, '🔮', `A curious find on ${planet.name}: ${find}!`);
  return { got, find };
}
// How much food a player can store. Only harvests stop at it: whatever somebody already has stays.
function foodCap(p) {
  if (!on(8)) return Infinity;
  let L = 0;
  for (const id of p.colonies) { const c = world.planets[id] && world.planets[id].colony; if (c) for (const b of c.buildings) if (b.kind === 'storage') L += levelOf(b); }
  return CFG.foodCap + CFG.foodCapPerStorage * L;
}
// cuts a harvest's food to what still fits, and answers how much didn't
function fitFood(p, got) {
  if (!got.food) return 0;
  const fits = Math.min(got.food, Math.max(0, Math.floor(foodCap(p) - (p.res.food || 0)))), lost = got.food - fits;
  got.food = fits;
  return lost;
}
// the Auto-Replanter brings crops in when their window closes, so nothing wilts (for a day after the owner was last here)
function autoHarvest(planet, t, sum = null) { // sum: add it up there, for one message
  const col = planet.colony, owner = world.players[col.owner];
  if (!owner) return;
  const until = Math.min(t, (owner.seen || 0) + CFG.offlineHours * H), got = {}, ripe = on(24) && modsOf(col.owner).noWilt; // Perennial Strains: nothing wilts, so there is no wilting to wait for. They come in halfway through the usual window
  let n = 0;
  for (const p of col.plots) for (let i = 0; i < 50 && p.crop; i++) {
    const w = ripe ? p.ready + CROPS[p.crop].window * CFG.perennialWait * H / CFG.speed : wiltAt(planet, p);
    if (w > until) break;
    reap(planet, owner, p, w, got); n++;
  }
  if (!n) return;
  for (const k of Object.keys(got)) got[k] = Math.round(got[k]);
  const lost = fitFood(owner, got);
  gain(owner.res, got);
  st(owner).harvests += n;
  if (sum) { sum.n += n; gain(sum.got, got); return; }
  logTo(col.owner, '🔁', `The Auto-Replanter on ${planet.name} brought in ${n} crop${n === 1 ? '' : 's'}${ripe ? '' : ` before ${n === 1 ? 'it' : 'they'} wilted`}: ${amtText(got) || 'nothing that fit'}.${lost ? ` ${RES.food.icon} ${lost} Food didn’t fit: your food store is full.` : ''}`);
}
function cropYield(planet, crop) {
  const c = CROPS[crop], T = PTYPES[planet.type], col = planet.colony, d = derive(planet), m = modsOf(col.owner);
  let mult = T.farm * (c.likes.includes(planet.type) ? 1.5 : 1) * (1 + CFG.tiers[d.tier].bonus) * (1 + 0.1 * (d.farmLevel - 1)) * (1 + (m.cropYield || 0) + (petBonus(col.owner, planet.id).crop || 0));
  for (const [k, u] of Object.entries(FARM_UP)) if (col.farmUp.includes(k) && u.yield) mult *= 1 + u.yield;
  mult *= (ROLES[roleOf(col)] || {}).crop || 1;
  const y = Object.fromEntries(Object.entries(c.yield).map(([k, v]) => [k, Math.max(RES[k].rare ? 1 : 0, Math.round(v * mult))]));
  if (on(24) && roleOf(col) === 'farm' && y.food) y.money = Math.round(y.food * CFG.farmSell); // stage 24: a Farm sells a part of every harvest
  return y;
}
function growMs(planet, crop) {
  let f = 1 + (modsOf(planet.colony.owner).cropTime || 0);
  for (const [k, u] of Object.entries(FARM_UP)) if (planet.colony.farmUp.includes(k) && u.grow) f *= 1 - u.grow;
  if (on(24)) f *= 1 - Math.min(CFG.waterMax, CFG.waterPer * kindLevels(planet, 'water'));
  return Math.round(CROPS[crop].mins * 60000 * f / CFG.speed);
}
function cropLocked(planet, crop) {
  const c = CROPS[crop], col = planet.colony;
  if (on(10) && CROP_OLD[crop]) return 'Nobody sells these seeds any more.';
  if (c.only && !c.only.includes(planet.type)) return `Only grows on ${c.only.map(t => PTYPES[t].name).join(' or ')} planets.`;
  if (c.unlock.tech && !world.players[col.owner].tech.includes(c.unlock.tech)) return `Needs the ${TECH[c.unlock.tech].name} research.`;
  if (c.unlock.farm && maxFarm(col) < c.unlock.farm) return `Needs a level ${c.unlock.farm} Farming Station.`;
  if (c.unlock.tier && derive(planet).tier < c.unlock.tier) return `Needs a ${CFG.tiers[c.unlock.tier].name} colony.`;
  return null;
}
function newColony(planet, key, name, buildingKinds, pop) {
  const t0 = now();
  let n = 0;
  planet.colony = {
    owner: key, ownerName: name, founded: t0, t: t0, pop, nextB: 0, theme: 'day',
    buildings: buildingKinds.map(kind => ({ id: 'b' + (++n), kind, level: 1, done: null, started: t0, dep: null })),
    plots: [], buf: {}, farmUp: [],
  };
  planet.colony.nextB = n;
  syncPlots(planet);
  for (const b of planet.colony.buildings) if (b.kind === 'mine') b.dep = bestDeposit(planet, b);
}

// ---------- ships ----------
function shipStats(s, m) {
  const c = SHIPS[s.cls], lv = 1 + 0.15 * (s.lvl - 1);
  const st = {
    atk: round(c.atk * lv * (1 + (m.atk || 0)), 1), def: round(c.def * lv, 1), spd: round(c.spd * lv * (1 + (m.shipSpeed || 0)), 1),
    shd: round(c.shd * lv * (1 + (m.shd || 0)), 1), cargo: Math.round(c.cargo * lv * (1 + (m.cargo || 0))),
  };
  st.maxHp = Math.round(st.def * 10 + st.shd * 4);
  st.power = round((st.atk + st.def * 0.5 + st.shd * 0.5) * (c.alien || 1) * (1 + (m.alienAtk || 0)), 1);
  return st;
}
const travelMs = (d, spd) => Math.round((CFG.travelBaseMin + d / (Math.max(1, spd) * CFG.travelUnit)) * 60000 / CFG.speed);
const surveyMs = (p, d, m = {}) => (on(25) && p.trips ? Math.round((CFG.surveyBase + Math.max(0, d - CFG.surveyFrom) * CFG.surveyPer) / (1 + (m.exploreSpeed || 0)) * 60000 / CFG.speed) : 0); // Ion Thrusters help here too
const settleMs = p => (on(25) ? Math.round(CFG.settleHours[Math.min(CFG.settleHours.length - 1, p.colonies.length)] * H / CFG.speed) : 0);
function shipPos(s) {
  const at = world.planets[s.at];
  const ms = s.mission, t = now();
  if (!ms) return at ? { x: at.x, y: at.y } : null;
  const a = world.planets[ms.from] || at, b = ms.xy || world.planets[ms.to]; // a signal has no planet
  if (!a || !b) return null;
  const lerp = (p, q, f) => ({ x: Math.round(p.x + (q.x - p.x) * f), y: Math.round(p.y + (q.y - p.y) * f) });
  const there = ms.there || ms.arrive; // stage 25: a ship that surveys or prepares a landing waits at the planet
  if (t < there) return lerp(a, b, clamp((t - ms.depart) / (there - ms.depart), 0, 1));
  if (ms.back && t < ms.back) return lerp(b, a, clamp((t - ms.leave) / (ms.back - ms.leave), 0, 1));
  return { x: b.x, y: b.y };
}
function shipView(s, m) {
  const st = shipStats(s, m);
  const p = on(32) && s.lvl >= CFG.maxLevel && s.lvl < shipTop(s) ? world.players[s.owner] : null;
  return { id: s.id, cls: s.cls, name: s.name, lvl: s.lvl, hp: Math.floor(s.hp), paint: s.paint, at: s.at, mission: s.mission, stats: st, pos: shipPos(s), ...(on(32) ? { top: shipTop(s), ...(p ? { up: shipUpCost(p, s) } : {}) } : {}) };
}
// passive repair while docked
function healShip(s, p, t) {
  if (!s.hpT) s.hpT = t;
  const st = shipStats(s, mods(p));
  if (!s.mission && s.hp < st.maxHp) {
    const at = world.planets[s.at];
    const rate = at && at.colony && at.colony.owner === s.owner && spaceportLevel(at) > 0 ? CFG.repairDockedPerHour : CFG.repairDockedPerHour / 10;
    s.hp = Math.min(st.maxHp, s.hp + st.maxHp * rate * (t - s.hpT) / H * CFG.speed);
  }
  s.hpT = t;
}

// Finish research, the shipyard and missions that came due for one player.
function settlePlayer(key, t = now()) {
  const p = world.players[key];
  if (!p) return;
  if (p.research && p.research.done <= t) {
    const id = p.research.id;
    p.research = null;
    const deep = deepOf(id);
    if (deep) { const k = id.slice(5); p.deep = p.deep || {}; p.deep[k] = (p.deep[k] || 0) + 1; logTo(key, deep.icon, `Deep research finished: ${deep.name} level ${p.deep[k]}. ${deep.desc}`); }
    else {
      if (!p.tech.includes(id)) p.tech.push(id);
      logTo(key, TECH[id].icon, `Research finished: ${TECH[id].name}! ${(on(24) && TECH24[id] || TECH[id]).desc}`);
    }
    if (!deep && TECH[id].eff.plotsPerFarm) for (const cid of p.colonies) if (world.planets[cid] && world.planets[cid].colony) syncPlots(world.planets[cid]);
  }
  if (p.yard && p.yard.done <= t) {
    const y = p.yard;
    p.yard = null;
    const n = ++p.nextShip;
    const s = { id: 's' + n, cls: y.cls, name: `${SHIPS[y.cls].name} ${n}`, lvl: 1, hp: 1, hpT: t, at: y.at, owner: key, mission: null, paint: 'aqua' };
    s.hp = shipStats(s, mods(p)).maxHp;
    p.ships.push(s);
    st(p).shipsBuilt++;
    logTo(key, SHIPS[y.cls].icon, `Your new ${SHIPS[y.cls].name} is ready at ${world.planets[y.at] ? world.planets[y.at].name : 'the spaceport'}!`);
  }
  for (const mv of [...(p.moves || [])]) if (mv.arrive <= t) moveArrive(p, key, mv, t); // stage 28 shuttles land even if the stage was switched off again: nobody is left in space
  for (const s of [...p.ships]) {
    s.owner = key;
    healShip(s, p, t);
    const ms = s.mission;
    if (!ms) continue;
    if (ms.type === 'exp' && !ms.back && !expOf(ms.exp)) homeward(s, t); // the expedition is gone (or stage 9 was switched off): nobody stays stranded
    if (!ms.arrived && ms.arrive <= t) { ms.arrived = true; arrive(p, key, s, ms); }
    if (s.mission && s.mission.back && s.mission.back <= t) { if (s.mission.type === 'tour') tourReturn(p, key, s, s.mission, t); else if (s.mission.type === 'ceo') ceoReturn(p, key, s, s.mission); s.mission = null; s.hpT = t; }
  }
}
function arrive(p, key, s, ms) {
  const target = world.planets[ms.to];
  if (ms.type === 'station') { s.at = ms.to; s.mission = null; logTo(key, SHIPS[s.cls].icon, `${s.name} arrived at ${target.name}.`); return; }
  if (ms.type === 'explore') {
    const m = mods(p), T = PTYPES[target.type];
    let loot = scaleAmt(T.loot, (0.7 + rand() * 0.6) * (1 + (m.exploreLoot || 0)));
    loot.science = (loot.science || 0) + Math.round(10 + rand() * 15);
    loot.money = Math.round(15 * (1 + (m.exploreLoot || 0)));
    let rare = '';
    if (rand() < 0.15 + (m.exploreRare || 0)) { const r = rand() < 0.5 ? 'alientech' : 'quantum'; loot[r] = (loot[r] || 0) + 1 + Math.floor(rand() * 2); rare = ' A rare find!'; }
    if (target.explored) {
      loot = growAmt(scaleAmt(loot, 0.5), growOf(key));
      logTo(key, '🔭', `${s.name} reached ${target.name}, but ${target.discoveredBy || 'someone'} explored it first. Still found ${amtText(loot)}.`);
    } else {
      loot = growAmt(loot, growOf(key));
      target.explored = true; target.discoveredBy = p.name; target.discoveredAt = now();
      st(p).discoveries++;
      logTo(key, '🔭', `${s.name} discovered ${target.name}, a ${T.name} planet! Found ${amtText(loot)}.${rare}`);
      broadcast(`🔭 discovered ${target.name}, a ${T.name} planet.`, p.name);
    }
    gain(p.res, loot);
    ms.loot = loot;
    return;
  }
  if (ms.type === 'colonize') {
    if (!target.colony && target.explored && p.colonies.length < maxColonies(p)) {
      newColony(target, key, p.name, ['dome'], 3);
      p.colonies.push(target.id);
      p.ships.splice(p.ships.indexOf(s), 1);
      logTo(key, '🏳️', `Your Colony Pod landed! ${target.name} is now your colony.`);
      broadcast(`🏳️ founded a new colony on ${target.name}.`, p.name);
    } else {
      logTo(key, '🏳️', `${s.name} couldn’t land on ${target.name} (${target.colony ? 'someone lives there now' : 'you have too many colonies'}). It’s flying home.`);
      if (ms.paid) { gain(p.res, { money: ms.paid }); ms.paid = 0; }
    }
    return;
  }
  if (ms.type === 'tour') { tourArrive(p, key, s, ms, target); return; }
  if (ms.type === 'ceo') { ceoArrive(p, key, s, ms, target); return; }
  if (ms.type === 'nest') { nestArrive(p, key, s, ms); return; }
  if (ms.type === 'salvage') { salvageArrive(p, key, s, ms); return; }
  if (ms.type === 'exp') { expArrive(p, key, s, ms); return; }
  // defend: nothing happens until the battle
}
// ---------- tourism (stage D) ----------
function tourPay(n, hostTier) {
  const T = CFG.tour;
  return { fare: n * T.farePer, spend: Math.round(n * T.spendPer * (1 + T.tierBonus * (hostTier || 0))) };
}
function tourArrive(p, key, s, ms, target) {
  const col = target && target.colony, T = on(34) ? { ...CFG.tour, paidTrips: CFG.tourTrips34 } : CFG.tour, today = dayKey();
  if (!col || col.owner === key) { ms.leave = now(); logTo(key, '🛳️', `${s.name} found nobody to visit at ${target ? target.name : 'that planet'} and is flying the tourists home.`); return; }
  settle(target);
  const host = world.players[col.owner], d = derive(target), pay = tourPay(ms.tourists, d.tier);
  let hostCap = T.hostDailyCap;
  if (on(24)) { const h = Math.round((d.rates.money || 0) * (on(34) ? CFG.tourHours34 : CFG.tourHours) * Math.min(1, ms.tourists / T.seats)); pay.fare = Math.max(pay.fare, h); pay.spend = Math.max(pay.spend, Math.round(h * CFG.tourHost)); hostCap = Math.max(hostCap, pay.spend * T.paidTrips); } // stage 24: holidays follow what the colony earns
  if (!p.tourPay || p.tourPay.day !== today) p.tourPay = { day: today, trips: 0 };
  const paid = p.tourPay.trips < T.paidTrips;
  if (paid) p.tourPay.trips++;
  const fare = paid ? { money: pay.fare } : {};
  gain(p.res, fare);
  let spend = {};
  if (host) {
    if (!host.tourHost || host.tourHost.day !== today) host.tourHost = { day: today, got: 0 };
    const m = Math.max(0, Math.min(pay.spend, hostCap - host.tourHost.got));
    host.tourHost.got += m;
    if (m) spend = { money: m };
    gain(host.res, spend);
    st(host).tourists = (st(host).tourists || 0) + ms.tourists;
  }
  st(p).tours = (st(p).tours || 0) + 1;
  ms.fare = fare.money || 0; ms.spend = spend.money || 0; ms.hostName = col.ownerName;
  logTo(key, '🛳️', `${s.name} landed on ${target.name} with ${ms.tourists} of your colonists on holiday. ${paid ? 'Fares: ' + amtText(fare) + '.' : 'No fares today (you already ran ' + T.paidTrips + ' paid tours).'} They fly home in ${T.stayMin} minutes.`);
  logTo(col.owner, '🛳️', `${ms.tourists} tourists from ${p.name}’s colony arrived on ${target.name}! ${spend.money ? 'They spent ' + amtText(spend) + '.' : 'They loved it, but your tourist takings are maxed for today.'}`);
  notify(col.owner, 'civ', { kind: 'tourists', planet: target.id });
  broadcast(`🛳️ ${ms.tourists} tourists landed on ${col.ownerName}’s colony ${target.name}.`, p.name);
}
// tourists going home (or lost, if their colony is gone)
function tourReturn(p, key, s, ms, t) {
  if (ms.returned) return; ms.returned = true;
  const home = world.planets[ms.home];
  if (home && home.colony && home.colony.owner === key) {
    settle(home, t);
    const room = Math.max(0, derive(home).housing - home.colony.pop), back = Math.min(ms.tourists, room);
    if (on(27)) folkTourBack(home, ms.folk, back); // the same people come home, not new babies
    home.colony.pop = round(home.colony.pop + back, 3);
    logTo(key, '🛳️', `${s.name} brought ${back} happy tourists home to ${home.name}.${back < ms.tourists ? ' ' + (ms.tourists - back) + ' found no room and moved away.' : ''}`);
  } else logTo(key, '🛳️', `${s.name} came back, but its tourists’ home colony is gone. They settled somewhere else.`);
}
function toursAt(planetId) {
  const out = [], t = now();
  for (const p of Object.values(world.players)) for (const s of p.ships) {
    const ms = s.mission;
    if (ms && ms.type === 'tour' && ms.to === planetId && ms.arrived && t < ms.leave) out.push({ owner: p.name, n: ms.tourists, leave: ms.leave });
  }
  return out;
}

// ---------- aliens ----------
function devOf(col) { return col.buildings.reduce((a, b) => a + (on(32) && b.level > CFG.maxLevel ? CFG.maxLevel + CFG.devTop32 * (b.level - CFG.maxLevel) : b.level), 0); }
function activeInvasion(planetId) { return world.invasions.find(i => i.planet === planetId && i.status === 'coming'); }
const raidersOf = (planet, dev) => Object.entries(FACTIONS).filter(([, f]) => dev >= f.minDev && !(on(3) && f.immuneOn || []).includes(planet.type)).map(([k, f]) => [k, f.likes.includes(planet.type) ? 3 : 1]); // who can come here, and how likely
const orderBonus = () => (on(18) ? [CFG.orderMatch18, CFG.orderOther18] : [CFG.orderMatch, CFG.orderOther]); // a standing order: against the aliens it is made for, against the rest
const raidStrength = (f, dev, sq = CFG.raidPerLevelSq) => f.base * (1 + CFG.raidPerLevel * dev + sq * dev * dev);
// stage 18: normal raids on this player follow the stronger curve from week raidWeek18 of their own month. Elite raids never use it
const raidSqOf = key => { const p = world.players[key]; return on(18) && p && now() >= seasonOf(p).t + (CFG.raidWeek18 - 1) * weekMs() ? (on(24) ? CFG.raidSq24 : CFG.raidSq18) : CFG.raidPerLevelSq; };
// stage 11: raids go easy on a small player and get serious with a big one. It looks at all colonies together, so a new outpost doesn't make anything easier.
function raidEase(key) {
  if (!on(11)) return 1;
  let n = 0; for (const id of world.players[key].colonies) { const pl = world.planets[id]; if (pl && pl.colony) n += devOf(pl.colony); }
  return (CFG.softRaid + (1 - CFG.softRaid) * clamp(n / CFG.softLevels, 0, 1)) * (1 + CFG.lateRaid * clamp((n - CFG.lateFrom) / (CFG.lateFull - CFG.lateFrom), 0, 1));
}
// a fortress draws a share of the raids that were meant for its owner's other colonies, unless it's already under attack
function drawnTo(planet) {
  if (!on(13) || roleOf(planet.colony) === 'fortress') return planet;
  const forts = world.players[planet.colony.owner].colonies.map(id => world.planets[id]).filter(x => x && x.colony && x !== planet && roleOf(x.colony) === 'fortress' && !activeInvasion(x.id));
  return forts.length && rand() < CFG.roleDraw ? forts[Math.floor(rand() * forts.length)] : planet;
}
function spawnInvasion(planet, factionKey, meant = planet) {
  const col = planet.colony, dev = devOf(col), m = modsOf(col.owner);
  const fk = factionKey || pickW(raidersOf(planet, dev));
  const f = FACTIONS[fk];
  const t = now();
  const inv = {
    id: 'i' + (world.nextId++), planet: planet.id, faction: fk, owner: col.owner,
    strength: Math.round(raidStrength(f, dev, raidSqOf(col.owner)) * (0.85 + rand() * 0.3) * raidEase(col.owner)),
    spawn: t, hitAt: t + Math.round((CFG.invasionWarnMin * (1 + (m.warn || 0)) + (m.warnMin || 0) + (petBonus(col.owner, planet.id).warnMin || 0)) * 60000 / CFG.speed), status: 'coming',
  };
  if (roleOf(col)) inv.role = roleOf(col); // the role it had when the alarm went counts for the whole raid
  if (on(11)) { const e = raidEase(col.owner); if (Math.abs(e - 1) > 0.02) inv.ease = round(e, 2); }
  if (meant !== planet) inv.drawn = meant.name;
  world.invasions.push(inv);
  col.lastInv = t;
  if (on(11)) {
    inv.open = oddsOf(inv).win; // the chance to hold before anybody did anything
    if (hasOrders(world.players[col.owner]) && ORDERS[col.order]) { usePrep(planet, ORDERS[col.order].as); inv.order = col.order; }
  }
  const mins = Math.round((inv.hitAt - t) / 60000);
  logTo(col.owner, f.icon, `${f.name} inbound to ${planet.name}! Contact in ${mins} minutes. Strength about ${attackPower(inv)}; your defense is ${defensePower(inv).total}. ${inv.drawn ? `Your fortress drew them away from ${inv.drawn}. ` : ''}${on(3) ? hintOf(f) : 'If they break through they will take supplies, kill colonists and wreck buildings.'} ${inv.order ? `Your standing order “${ORDERS[inv.order].name}” is running. Open the colony to do more.` : on(2) ? 'Open the colony to choose a preparation, station ships, or call for help.' : 'Station ships or call for help.'}`, true);
  notify(col.owner, 'civ', { kind: 'invasion', inv: invasionView(inv) });
  broadcast(`🚨 ${f.icon} ${f.name} inbound to ${planet.name}. Contact in ${mins} min; send ships from the Star Map to help.`, col.ownerName);
  save();
  return inv;
}
// Ships that will fight: the owner's docked combat ships plus ships sent to defend in time.
function defenders(inv) {
  const list = [];
  for (const [key, p] of Object.entries(world.players)) {
    for (const s of p.ships) {
      if (!SHIPS[s.cls].combat || s.hp <= 0) continue;
      const home = s.at === inv.planet && !s.mission; // the owner's ships, and fighting ships friends parked there
      const sent = s.mission && s.mission.type === 'defend' && s.mission.inv === inv.id && s.mission.arrive <= inv.hitAt;
      if (home || sent) list.push({ key, p, s });
    }
  }
  return list;
}
// What this raid is worth against this colony, and what the colony's defense is worth against it. Profiles and counters are
// looked up by key on the faction, never by faction name, so a new faction is only a new FACTIONS entry.
const hintOf = f => !on(3) ? undefined : on(5) ? f.counterHint : f.counterHint.replace(', and the EMP Grid research hits it hard', ''); // that research comes with stage 5
// several 'what if' questions about one colony in a row: derive it once. Nothing may change inside f().
let held = null;
const derived = planet => (held && held.id === planet.id ? held.v : derive(planet));
function holding(planet, f) { const was = held; held = { id: planet.id, v: derive(planet) }; try { return f(); } finally { held = was; } }
const roleFoe = inv => !!(inv.role && ROLES[inv.role].foes.includes(inv.faction)); // aliens that this colony's role is weak against
function attackPower(inv) {
  const pl = world.planets[inv.planet], pr = FACTIONS[inv.faction].profile || {};
  if (!on(3) || !pl || !pl.colony) return inv.strength;
  let k = 1;
  if (pr.vsIndustry && pl.colony.buildings.some(b => b.kind === 'mine' && b.level >= 3)) k += pr.vsIndustry;
  if (pr.scaleHab) k += pr.scaleHab * derived(pl).habTotal;
  if (roleFoe(inv)) k += CFG.roleFoe;
  return Math.round(inv.strength * k);
}
function defensePower(inv, prep = inv.prep, sup = inv.sup || {}) { // prep and sup can be given to ask 'what if'
  const planet = world.planets[inv.planet], f = FACTIONS[inv.faction], pr = on(3) && f.profile || {}, ct = on(3) && f.counters || {};
  const pk = inv.packs || {}; // stage 13
  let base = 0, parts = {};
  if (planet && planet.colony) {
    const dv = derived(planet), D = dv.def, m = modsOf(planet.colony.owner), jam = inv.jam == null ? 1 : inv.jam; // jam and plan: elite raids only
    parts = { core: D.core, turret: D.turret * jam * (1 - (pr.ignoreTurret || 0)) * (ct.turret || 1), shield: D.shield * (1 - (pr.ignoreGuard || 0)) * (ct.shield || 1), tech: D.tech * (1 - (pr.ignoreGuard || 0)), special: 0 };
    for (const b of planet.colony.buildings) parts.special += (on(3) && (f.buildDef || {})[b.kind] || 0) * levelOf(b);
    const raw = D.core + D.turret * jam + D.shield + D.tech;
    base = (on(3) ? Math.max(raw * CFG.defenseFloor, Object.values(parts).reduce((a, b) => a + b, 0)) : dv.defense) * (1 + (m['vs_' + inv.faction] || 0));
    const a = on(2) && inv.alert ? CFG.alertDefenseBonus : 0, was = on(24) && ORDERS[inv.order || inv.was];
    const v = on(2) && prep === 'divert' ? Math.max(CFG.prepDivertBonus, was && was.as === 'divert' && was.vs.includes(inv.faction) ? orderBonus()[0] : 0) : 0; // stage 24: diverting power by hand keeps what a fitting order gave
    const ot = on(24) && ['evacuate', 'shelter'].includes(prep || (inv.order && ORDERS[inv.order].as)) ? CFG.prepOther : 0; // Seal and Shelter help the defense a little too
    const od = !prep && inv.order && ORDERS[inv.order].as === 'divert' ? (ORDERS[inv.order].vs.includes(inv.faction) ? orderBonus()[0] : orderBonus()[1]) : 0; // a choice of your own takes its place
    if (on(8)) base *= 1 + a + v + od + ot + (inv.plan || 0) + (sup.ammo ? CFG.ammoDefenseBonus : 0) + (sup.guards ? CFG.guardsBonus : 0) + (inv.role && ROLES[inv.role].def ? CFG.roleDef : 0) + (pk.parts ? CFG.packPower : 0); // from stage 8 the bonuses add up instead of multiplying
    else { base *= 1 + a; base *= 1 + v; }
  }
  let ships = 0, who, m; const crew = defenders(inv);
  for (const { p, s } of crew) { if (p !== who) { who = p; m = mods(p); } const st = shipStats(s, m); ships += st.power * shipVs(s.cls, inv.faction) * (0.5 + 0.5 * s.hp / st.maxHp); } // research is the same for a whole fleet
  ships *= auraOf(crew.map(d => d.s));
  if (on(8) && (sup.plating || pk.rations)) ships *= 1 + (sup.plating ? CFG.platingPower : 0) + (pk.rations ? CFG.packPower : 0);
  return { base: Math.round(base), ships: Math.round(ships), total: Math.round(base + ships), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)])) };
}
// ships on their way to (or waiting at) a raid that isn't happening any more fly home
function standDown(inv, t = now()) {
  for (const p of Object.values(world.players)) for (const s of p.ships) {
    const ms = s.mission;
    if (!ms || ms.type !== 'defend' || ms.inv !== inv.id) continue;
    const out = Math.min(t, ms.arrive) - ms.depart;
    ms.arrived = true; ms.arrive = Math.min(ms.arrive, t); ms.leave = t; ms.back = t + out;
  }
}
const shipVs = (cls, faction) => (on(3) && (FACTIONS[faction].counters || {})[cls] || 1) * ((SHIPS[cls].vs || {})[faction] || 1);
const tenders = list => Math.min(CFG.tenderMax, list.filter(s => SHIPS[s.cls].aura && s.hp > 0).length);
const auraOf = list => 1 + CFG.tenderAura * tenders(list); // what Shield Tenders make of the whole group
// the chance to hold, from the same rolls as resolveInvasion(): both sides ±15%, once per wave. part = some waves held, not all
function raidOdds(total, strength, waves) {
  const n = 60, k = total / Math.max(1, strength);
  let w = 0;
  for (let i = 0; i < n; i++) w += clamp((k * (0.85 + 0.3 * (i + 0.5) / n) - 0.85) / 0.3, 0, 1) / n;
  const win = w ** waves, pct = x => Math.round(x * 100);
  return { win: pct(win), part: waves > 1 ? pct(1 - win - (1 - w) ** waves) : 0 };
}
const wavesOf = inv => on(3) && (FACTIONS[inv.faction].profile || {}).split || 1;
const oddsOf = (inv, prep = inv.prep, sup = inv.sup || {}) => raidOdds(defensePower(inv, prep, sup).total, attackPower(inv), wavesOf(inv));
const SUP24 = { plating: { metal: 1, titanium: 0.4 }, ammo: { metal: 2, crystal: 0.3 } }; // stage 24: what supplies cost per point of strength
const supplyCost = (inv, id) => scaleAmt(id === 'guards' ? { money: CFG.guardsMoney } : on(24) ? SUP24[id] : SUPPLIES[id].cost, attackPower(inv));
// for the owner's raid card: what each choice does to the odds, and the most that a lost raid can cost right now
// stage 24: the share of a stockpile that raiders can reach. Every Resource Storage level puts a bit of it behind thick walls
const reach = p => CFG.raidWalletShare * (on(24) ? 1 - Math.min(CFG.vaultMax, CFG.vaultPer * p.colonies.reduce((a, id) => a + (world.planets[id] && world.planets[id].colony ? kindLevels(world.planets[id], 'storage') : 0), 0)) : 1);
const stealCap = inv => { const [a, b] = on(24) ? CFG.lossSteal : CFG.raidStealCap; return a + inv.strength * b; };
// stage 24: what a lost raid breaks. sev and soft are already cut for a raid that was partly held, an owner who is away, and Fortified Domes
const lossHits = (inv, col, sev, soft = 1) => Math.max(1, Math.round(devOf(col) * (CFG.lossLevels[0] * soft + CFG.lossLevels[1] * sev) * (prepIs(inv) === 'shelter' ? CFG.shelterHits : 1))); // sheltered crews put out the fires at once
const highLevel = strength => strength >= CFG.wipeStrength;
function lossFix(inv, strength, sev, soft) { // { hours, cost } of the repairs. Colonists in shelters can start at once: half of both
  const k = prepIs(inv) === 'shelter' ? 0.5 : 1, fast = 1 - (mods(world.players[inv.owner]).fixFast || 0), n = Math.round(CFG.fixCost * strength * (0.25 * soft + sev) * k);
  return { hours: round((CFG.fixHours[0] * soft + CFG.fixHours[1] * sev) * k * fast), cost: { minerals: n, energy: n, money: Math.round(n * CFG.fixMoney / CFG.fixCost) } };
}
function raidPlan(inv) {
  const pl = world.planets[inv.planet], col = pl.colony, o = world.players[inv.owner], soft = mods(o).fortify ? 0.5 : 1, sup = inv.sup || {}, take = {};
  if (prepIs(inv) !== 'evacuate') for (const r of FACTIONS[inv.faction].steals) {
    const n = Math.floor(Math.min(stealCap(inv), (col.buf[r] || 0) + (o.res[r] || 0) * reach(o)) * soft);
    if (n > 0) take[r] = n;
  }
  return {
    preps: Object.fromEntries(Object.keys(PREPS).map(k => [k, oddsOf(inv, k).win])),
    sup: Object.fromEntries(Object.keys(SUPPLIES).map(k => [k, { has: !!sup[k], cost: supplyCost(inv, k), win: oddsOf(inv, inv.prep, { ...sup, [k]: 1 }).win }])),
    ...(on(19) ? { guards: { has: !!sup.guards, cost: supplyCost(inv, 'guards'), win: oddsOf(inv, inv.prep, { ...sup, guards: 1 }).win } } : {}),
    ships: defenders(inv).length,
    ...(on(13) && rolesOpen(inv.owner) ? { packs: Object.fromEntries(Object.keys(PACKS).map(k => [k, { n: packsOf(o)[k], has: !!(inv.packs || {})[k], win: oddsOf({ ...inv, packs: { ...inv.packs, [k]: 1 } }).win }])) } : {}),
    risk: { take, pop: prepIs(inv) === 'shelter' ? 0 : Math.max(0, Math.min(Math.floor(col.pop) - 1, Math.floor(col.pop * (CFG.raidPopLoss[0] + CFG.raidPopLoss[1]) * soft))), levels: on(24) ? lossHits(inv, col, worstSev(inv) * soft, soft) : Math.round(CFG.raidBuildingHits * soft), wipe: o.home !== inv.planet && (on(24) ? prepIs(inv) !== 'evacuate' && worstSev(inv) >= (highLevel(attackPower(inv)) ? CFG.wipe24 : defenders(inv).length ? 2 : CFG.wipeSeverity) : !defenders(inv).length),
      ...(on(24) ? { fix: lossFix(inv, attackPower(inv), worstSev(inv) * soft, soft) } : {}) },
  };
}
// the worst that the dice can do: their best roll against your worst one
const worstSev = inv => { const A = attackPower(inv) * 1.15, d = defensePower(inv).total * 0.85; return clamp((A - d) / Math.max(1, A), 0.05, 1); };
function invasionView(inv) {
  const pl = world.planets[inv.planet], f = FACTIONS[inv.faction];
  return { id: inv.id, planet: inv.planet, planetName: pl ? pl.name : '?', owner: pl && pl.colony ? pl.colony.ownerName : '?', ownerKey: inv.owner, faction: inv.faction, name: f.name, icon: f.icon, strength: attackPower(inv), alert: !!inv.alert, prep: inv.prep || null, hitAt: inv.hitAt, spawn: inv.spawn, status: inv.status, wipeRisk: !!(pl && world.players[inv.owner] && world.players[inv.owner].home !== inv.planet && (!on(24) || pl.colony && raidPlan(inv).risk.wipe)), defense: defensePower(inv), ...(on(8) ? { odds: oddsOf(inv), waves: wavesOf(inv) } : {}), ...(on(11) ? { order: inv.order || null, ease: inv.ease } : {}), ...(inv.role || inv.drawn ? { role: inv.role, foe: roleFoe(inv), drawn: inv.drawn } : {}), helpers: [...new Set(defenders(inv).filter(d => d.key !== inv.owner).map(d => d.p.name))] };
}
// stage 19: the standing purchase. Hires guards for a raid nobody is there for, when it helps, if the Money is there, at most guardsPerDay a day
function autoGuards(inv, col, owner) {
  if (!col.guards || inv.alert || (inv.sup || {}).guards || oddsOf(inv).win >= CFG.guardsBelow) return;
  const d = dayKey(inv.hitAt), g = owner.guardDay && owner.guardDay.d === d ? owner.guardDay : (owner.guardDay = { d, n: 0 });
  const cost = supplyCost(inv, 'guards');
  if (g.n >= CFG.guardsPerDay || !canPay(owner.res, cost)) return;
  pay(owner.res, cost); g.n++;
  (inv.sup = inv.sup || {}).guards = 1; inv.guardsAuto = cost.money;
}
function resolveInvasion(inv) {
  const planet = world.planets[inv.planet];
  if (planet && planet.colony) settle(planet, inv.hitAt); // before the raid is done: a preparation still holds until now
  if (!planet || !planet.colony) { inv.status = 'done'; return; }
  const f = FACTIONS[inv.faction], owner = world.players[inv.owner], m = mods(owner);
  if (on(13) && !inv.alert && inv.order && ORDERS[inv.order].as === 'divert') for (const k of Object.keys(PACKS)) // nobody home: the standing order opens the packs that are needed
    if (packsOf(owner)[k] > 0 && !(inv.packs || {})[k] && (PACKS[k].base || defenders(inv).length) && oddsOf(inv).win < CFG.packBelow) takePack(owner, inv, k);
  if (on(19)) autoGuards(inv, planet.colony, owner);
  const ds = defenders(inv), dp = defensePower(inv), why = on(11) ? raidWhy(inv, ds) : null;
  // one roll each, or one per wave: every wave has to be held
  const waves = wavesOf(inv), strength = attackPower(inv);
  let defRoll = 0, alienRoll = 0, lostSev = 0, won = true, held = 0;
  for (let i = 0; i < waves; i++) {
    const dr = Math.round(dp.total / waves * (0.85 + rand() * 0.3)), ar = Math.round(strength / waves * (0.85 + rand() * 0.3));
    defRoll += dr; alienRoll += ar;
    if (ar > dr) { won = false; lostSev += (ar - dr) / Math.max(1, ar) / waves; } else held++;
  }
  const part = on(8) && !won && held > 0, plated = on(8) && !!(inv.sup || {}).plating; // part: some waves got through, not all
  inv.status = 'done';
  inv.won = won;
  // Survival rules: ships take real damage and a ship at 0 health after a lost battle is destroyed.
  const severity = won ? 0 : clamp(lostSev, 0.05, 1);
  const mercy = t => t - (owner.seen || 0) >= (on(24) ? CFG.mercy24 : CFG.mercyHours) * H; // owner away: softer raid, no wipe-out
  const away = mercy(inv.hitAt);
  const shipsOut = [], destroyed = [], calmer = 1 - CFG.tenderGuard * tenders(ds.map(d => d.s));
  for (const { key, p, s } of ds) {
    const sst = shipStats(s, mods(p));
    const dmg = Math.round(sst.maxHp * clamp(strength / Math.max(1, dp.total), 0.15, 1.6) * (won ? 0.3 : part ? 0.5 : 0.7) * (0.6 + rand() * 0.6) * (plated ? CFG.platingDamage : 1) * calmer);
    s.hp = Math.max(0, s.hp - dmg);
    if ((won || part) && s.hp < 1) s.hp = 1; // a won battle never costs a ship, and neither does a half won one
    const lostShip = !won && s.hp <= 0;
    shipsOut.push({ owner: p.name, name: s.name, cls: s.cls, dmg, hp: Math.floor(s.hp), maxHp: sst.maxHp, destroyed: lostShip });
    if (lostShip) { p.ships.splice(p.ships.indexOf(s), 1); destroyed.push({ key, s }); continue; }
    if (s.mission && s.mission.type === 'defend') { // fly home
      const from = world.planets[s.mission.from];
      s.mission.leave = inv.hitAt;
      s.mission.back = inv.hitAt + (from ? travelMs(dist(from, planet), sst.spd) : 0);
    }
  }
  const helpers = [...new Set(ds.filter(d => d.key !== inv.owner).map(d => d.key))];
  const report = { ...(why ? why.tell : {}), id: inv.id, ts: inv.hitAt, planet: planet.name, planetId: planet.id, owner: planet.colony.ownerName, faction: inv.faction, strength, parts: dp.parts, alert: !!inv.alert, prep: inv.prep || null, ...(on(8) ? { sup: Object.keys(inv.sup || {}), partial: part, held } : {}), ...(on(13) ? { role: inv.role, foe: roleFoe(inv), packs: Object.keys(inv.packs || {}), drawn: inv.drawn } : {}), waves, hint: hintOf(f), base: dp.base, shipPower: dp.ships, defRoll, alienRoll, won, ships: shipsOut, helpers: helpers.map(k => world.players[k].name) };
  if (on(18) && !won) report.reason = raidReason(inv, dp, strength, waves, why);
  if (inv.guardsAuto) report.guardsAuto = inv.guardsAuto;
  if (won) {
    const scale = inv.strength / f.base;
    const loot = scaleAmt(f.reward, scale);
    loot.money = Math.round(25 * scale);
    gain(owner.res, loot);
    st(owner).wins++;
    const [bb, bd, bc] = (on(6) ? CFG : CFG.before).raidBubbles, bub = Math.min(bc, bb + Math.round(inv.strength / bd)), hb = (on(6) ? CFG : CFG.before).helperBubbles;
    award(inv.owner, bub);
    report.loot = loot; report.bubbles = bub;
    let trophy = !owner.trophies[inv.faction] || rand() < 0.35;
    if (trophy) owner.trophies[inv.faction] = (owner.trophies[inv.faction] || 0) + 1;
    report.trophy = trophy;
    for (const k of helpers) {
      const hp = world.players[k], hl = scaleAmt(f.reward, scale * 0.5);
      gain(hp.res, hl); award(k, hb); st(hp).helped++;
      const ht = rand() < 0.25 || !hp.trophies[inv.faction];
      if (ht) hp.trophies[inv.faction] = (hp.trophies[inv.faction] || 0) + 1;
      addReport(k, { ...report, loot: hl, bubbles: hb, trophy: ht, helped: true });
      logTo(k, '🛡️', `You helped ${planet.colony.ownerName} hold ${planet.name} against the ${f.name}. Got ${amtText(hl)} and 🫧 ${hb} Bubbles${ht ? ', and a trophy' : ''}.`, true);
    }
    if (why) { seasonWin(inv.owner, inv, why); for (const k of helpers) seasonWin(k, inv, null); if (why.tough) report.tough = true; }
    addReport(inv.owner, report);
    logTo(inv.owner, '🛡️', `${planet.name} held against the ${f.name}. (${defRoll} vs ${alienRoll}) Salvage: ${amtText(loot)} and 🫧 ${bub} Bubbles${trophy ? ', plus a trophy' : ''}. Repair your ships before the next wave.`, true);
    broadcast(`🛡️ ${planet.name} held against the ${f.name}.${helpers.length ? ` ${helpers.map(k => world.players[k].name).join(', ')} fought alongside.` : ''}`, planet.colony.ownerName);
  } else {
    const col = planet.colony, lost = {}, isHome = owner.home === planet.id;
    const soft = (m.fortify ? 0.5 : 1) * (away ? 0.5 : 1) * (part ? CFG.partialLoss : 1), sev = severity * (away ? 0.5 : 1) * (part ? CFG.partialLoss : 1);
    report.severity = Math.round(severity * 100); report.mercy = away;
    // 1) supplies stolen
    const capAmt = stealCap(inv);
    if (prepIs(inv) !== 'evacuate') for (const r of f.steals) {
      let want = Math.min(capAmt, (col.buf[r] || 0) + (owner.res[r] || 0) * reach(owner)) * (0.5 + 0.5 * severity) * soft;
      const fromBuf = Math.min(col.buf[r] || 0, want); col.buf[r] = round((col.buf[r] || 0) - fromBuf, 3); want -= fromBuf;
      const fromWallet = Math.min(owner.res[r] || 0, want); owner.res[r] = round((owner.res[r] || 0) - fromWallet, 3);
      if (fromBuf + fromWallet >= 1) lost[r] = Math.round(fromBuf + fromWallet);
    }
    report.lost = lost;
    // 2) would they wipe the colony out? only undefended, one-sided raids on an outpost whose owner was around recently
    const wipe = !part && !isHome && !away && !(on(24) && prepIs(inv) === 'evacuate') && (!ds.length && severity >= CFG.wipeSeverity || on(24) && highLevel(strength) && severity >= CFG.wipe24);
    if (wipe) {
      report.wiped = true; report.killed = Math.round(col.pop);
      for (const s of [...owner.ships]) {
        if (s.at !== planet.id) continue;
        if (!s.mission) { owner.ships.splice(owner.ships.indexOf(s), 1); destroyed.push({ key: inv.owner, s }); continue; }
        s.at = owner.home; if (s.mission.from === planet.id) s.mission.from = owner.home;
      }
      if (on(24)) { // friends' ships that were parked here fly home, and the businesses here close their doors
        for (const p of Object.values(world.players)) if (p !== owner) for (const s of p.ships) { if (s.at === planet.id) s.at = p.home; if (s.mission && s.mission.from === planet.id) s.mission.from = p.home; }
        if (on(17)) for (const b of bizIn(planet.id)) if (!b.broke) { b.price = clampP(CFG.bizBroke); b.broke = { day: exch().day, rescue: null }; }
      }
      if (owner.yard && owner.yard.at === planet.id) { gain(owner.res, scaleAmt(owner.yard.paid || SHIPS[owner.yard.cls].cost, 0.5)); owner.yard = null; }
      planet.colony = null;
      owner.colonies = owner.colonies.filter(id => id !== planet.id);
    } else {
      // 3) colonists killed
      const killed = prepIs(inv) === 'shelter' ? 0 : Math.min(Math.max(0, col.pop - 1), Math.floor(col.pop * (CFG.raidPopLoss[0] + CFG.raidPopLoss[1] * sev) * (m.fortify ? 0.5 : 1)));
      const fk = on(27) ? folkKill(planet, killed, inv.faction) : { n: killed }; // stage 27: kids are safe, raids only take grown-ups
      col.pop = round(col.pop - fk.n, 3);
      report.killed = fk.n;
      if (on(27)) Object.assign(report, { lostFolk: fk.lost, kidsSafe: fk.kidsSafe, kidsMoved: fk.moved });
      // 4) buildings knocked down a level (outposts can lose them entirely; the home always keeps level 1)
      const hits = on(24) ? lossHits(inv, col, sev * (m.fortify ? 0.5 : 1), soft) : (on(2) && away) || part ? 0 : Math.max(1, Math.round(CFG.raidBuildingHits * sev * (m.fortify ? 0.5 : 1)));
      const damaged = [];
      for (let i = 0; i < hits; i++) {
        const pool = col.buildings.filter(b => !b.done && b.level >= (isHome ? 2 : 1));
        if (!pool.length) break;
        // defenses get hit first
        const d = pool.filter(b => BUILD[b.kind].defense || BUILD[b.kind].guard);
        const from = d.length && rand() < 0.5 ? d : pool;
        const b = from[Math.floor(rand() * from.length)] || pool[0];
        if (on(26)) b.top = Math.max(b.top || 0, b.level);
        b.level -= 1;
        damaged.push({ name: BUILD[b.kind].name, icon: BUILD[b.kind].icon, level: b.level });
        if (b.level <= 0) col.buildings.splice(col.buildings.indexOf(b), 1);
      }
      report.damaged = damaged;
      if (on(24)) {
        const fx = lossFix(inv, strength, sev * (m.fortify ? 0.5 : 1), soft), until = inv.hitAt + Math.round(fx.hours * H / CFG.speed), old = col.fix;
        col.fix = { until: Math.max(until, old ? old.until : 0), from: inv.hitAt, cost: Object.fromEntries(Object.entries(fx.cost).map(([k, v]) => [k, v + (old ? old.cost[k] || 0 : 0)])) };
        report.fix = { hours: fx.hours, cost: fx.cost };
      }
      if (on(19) && CFG.lossShieldHours && !part) { col.calmTo = inv.hitAt + CFG.lossShieldHours * H / CFG.speed; report.calm = CFG.lossShieldHours; } // time to recover: no new raid here for a while
      syncPlots(planet);
      // 5) unarmed ships docked here can be caught on the pad
      for (const s of [...owner.ships]) {
        if (s.at !== planet.id || s.mission || SHIPS[s.cls].combat) continue;
        if (rand() < 0.5 * sev) { owner.ships.splice(owner.ships.indexOf(s), 1); destroyed.push({ key: inv.owner, s }); }
      }
    }
    report.shipsLost = destroyed.map(d => ({ owner: world.players[d.key].name, name: d.s.name, cls: d.s.cls }));
    addReport(inv.owner, report);
    for (const k of helpers) {
      const mine = destroyed.filter(d => d.key === k).map(d => d.s.name);
      addReport(k, { ...report, helped: true });
      logTo(k, '💥', `The ${f.name} broke through at ${planet.name}.${mine.length ? ` Lost: ${mine.join(', ')}.` : ' Your surviving ships are limping home.'}`, true);
    }
    const parts = [];
    if (Object.keys(lost).length) parts.push(`took ${amtText(lost)}`);
    if (report.killed) parts.push(`killed ${report.killed} colonist${report.killed === 1 ? '' : 's'}`);
    if (report.damaged && report.damaged.length) parts.push(`wrecked ${report.damaged.length} building level${report.damaged.length === 1 ? '' : 's'}`);
    const ownLost = destroyed.filter(d => d.key === inv.owner);
    if (ownLost.length) parts.push(`destroyed ${ownLost.length} ship${ownLost.length === 1 ? '' : 's'}`);
    if (wipe) {
      logTo(inv.owner, '☠️', `${planet.name} has fallen. The ${f.name} overran the undefended colony (${defRoll} vs ${alienRoll}). Nothing is left but the planet; you can settle it again with a Colony Pod.`, true);
      broadcast(`☠️ ${planet.name} was wiped out by the ${f.name}.`, col.ownerName);
    } else {
      logTo(inv.owner, f.icon, `${part ? `You held ${held} of ${waves} waves. The rest of the ${f.name} got through at` : `The ${f.name} broke through at`} ${planet.name} (${defRoll} vs ${alienRoll}) and ${parts.join(', ') || 'found little to take'}.${away ? ' You were away, so the damage was limited.' : ''}${report.reason ? ` ${report.reason.text}` : ''} Rebuild and harden your defenses: turrets, shields, Defenders.`, true);
      broadcast(`${f.icon} The ${f.name} raided ${planet.name}. They will be back.`, col.ownerName);
    }
  }
  notify(inv.owner, 'civ', { kind: 'battle', report });
  for (const k of helpers) notify(k, 'civ', { kind: 'battle', report });
  if (on(17)) exRaid(planet.id, won);
  if (on(8)) openNest(inv, planet);
}

// stage 18: the one main reason a raid was lost, in this order: the standing order, the aliens' profile, bad luck, simply outnumbered
function raidReason(inv, dp, strength, waves, why) {
  const f = FACTIONS[inv.faction], t = why ? why.tell : {}, c = t.could || {}, chance = t.chance != null ? t.chance : raidOdds(dp.total, strength, waves).win, O = ORDERS;
  if (!inv.prep && c.order && c.order !== inv.order && c.orderWin - chance >= CFG.reasonGap) {
    const had = inv.order && O[inv.order] ? `${O[inv.order].icon} ${O[inv.order].name} isn’t made for the ${f.name}.` : 'There was no standing order.';
    return { kind: 'order', order: c.order, win: c.orderWin, text: `${had} ${O[c.order].icon} ${O[c.order].name} would have given ${c.orderWin}% to hold instead of ${chance}%.` };
  }
  const planet = world.planets[inv.planet], pr = on(3) && f.profile || {};
  if (planet && planet.colony && (pr.ignoreTurret || pr.ignoreGuard)) {
    const D = derived(planet).def, raw = D.core + D.turret + D.shield + D.tech, full = pr.ignoreTurret ? D.turret : D.shield + D.tech, share = pr.ignoreTurret || pr.ignoreGuard;
    const cut = Math.min(full * share, raw * (1 - CFG.defenseFloor)), counted = Math.round(full - cut);
    if (raw > 0 && cut / (dp.total + cut) >= CFG.reasonCut) {
      const gone = Math.round(100 * cut / full), what = pr.ignoreTurret ? `slipped past ${gone === 50 ? 'half' : gone + '%'} of your turrets` : `went past ${gone === 100 ? 'all' : gone + '%'} of your shields`;
      return { kind: 'profile', counted, full: Math.round(full), text: `The ${f.name} ${what}: ${counted} of ${Math.round(full)} counted.` };
    }
  }
  if (chance >= CFG.reasonLuck) return { kind: 'luck', win: chance, text: `Bad luck: you had ${chance}% to hold.` };
  let m = 1; while (m < 5 && raidOdds(dp.total * m, strength, waves).win < 50) m += 0.05;
  const more = Math.max(1, Math.round(dp.total * (m - 1)));
  return { kind: 'outnumbered', more, text: `Simply outnumbered: ${strength} against your ${dp.total}. About ${more} more defense would have given you even odds.` };
}
// ---------- month 1 (stage 11): ranks, weekly goals, standing orders ----------
// What a raid report tells: the chance before anybody did anything, the chance when they came, and what would have helped. The same odds as everywhere else.
function raidWhy(inv, ds) {
  const p = world.players[inv.owner], mine = ds.some(d => d.key === inv.owner && d.s.mission && d.s.mission.type === 'defend'), o = ORDERS[inv.order];
  const self = !!(inv.prep || Object.keys(inv.sup || {}).length || mine || inv.packSelf), planned = !inv.prep && !!o && o.vs.includes(inv.faction); // a fitting order is a plan too
  const bare = { ...inv, prep: null, order: null, sup: {}, packs: {} }, best = Object.keys(ORDERS).find(k => ORDERS[k].as === 'divert' && ORDERS[k].vs.includes(inv.faction));
  return { self, tough: inv.open != null && inv.open <= CFG.toughOdds && (self || planned), tell: { open: inv.open, chance: oddsOf(inv).win, order: inv.prep ? null : inv.order || null, ease: inv.ease,
    could: { order: hasOrders(p) ? best : null, orderWin: oddsOf({ ...bare, order: best }).win, thereWin: oddsOf({ ...bare, alert: true }, 'divert', { ammo: 1 }).win } } };
}
const hasOrders = p => on(11) && !!(p && p.ranks && p.ranks.rookie);
const weekMs = () => CFG.weekDays * 24 * H / CFG.speed;
// p.season = { t: when this player's week 1 began, w: { week: what was done since it opened }, got: { 'm1:1:easy': when } }
function seasonOf(p) {
  if (!p.season) p.season = { t: Math.max(since(11) || now(), Math.min(now(), p.home && world.planets[p.home] && world.planets[p.home].colony ? world.planets[p.home].colony.founded || 0 : now())), w: {}, got: {} };
  if (!p.ranks) p.ranks = {};
  if (!p.deeds) p.deeds = { prepared: 0, tough: 0 };
  return p.season;
}
const weekOpen = (s, i) => on(weekAt(i).stage) && now() >= s.t + i * weekMs();
const weekBox = (s, i) => (s.w[i + 1] = s.w[i + 1] || { wins: 0, foes: [], tough: [] }); // what was done in a week
const goalId = (i, g) => `${MONTH.id}:${i + 1}:${g.level}`;
const goalHave = (s, i, g) => { const c = s.w[i + 1] || {}, v = c[g.of]; return Math.min(g.need, Array.isArray(v) ? v.length : v || 0); };
function seasonWin(key, inv, why) { // a won raid: your own (why), or one you helped with (null)
  const p = world.players[key], s = seasonOf(p), day = dayKey(inv.hitAt), add = (a, x) => { if (!a.includes(x)) a.push(x); };
  weeksOf(s).forEach((w, i) => {
    if (!weekOpen(s, i)) return;
    const c = weekBox(s, i);
    if (why) c.wins++;
    if (why && inv.role && w.stage >= 13) {
      c.rolewins = (c.rolewins || 0) + 1;
      if (roleFoe(inv)) { c.foewins = (c.foewins || 0) + 1; add(c.foeroles = c.foeroles || [], inv.role); }
    }
    add(c.foes, inv.faction);
    if (why && why.tough) add(c.tough, day); // one a day, so faking bad odds over and over is no use
  });
  if (why && why.self) p.deeds.prepared++;
  if (why && why.tough && p.deeds.toughDay !== day) { p.deeds.toughDay = day; p.deeds.tough++; }
  if (why && roleFoe(inv) && p.deeds.foeDay !== day) { p.deeds.foeDay = day; p.deeds.foe = (p.deeds.foe || 0) + 1; }
  rankUp(key);
}
function rankUp(key) {
  const p = world.players[key];
  for (const r of RANKS) if (on(r.stage) && r.needs.length && !p.ranks[r.id] && r.needs.every(n => (p.deeds[n.of] || 0) >= n.need)) {
    p.ranks[r.id] = now();
    if (r.item && !p.cosmetics.includes(r.item)) p.cosmetics.push(r.item);
    logTo(key, r.icon, `You are now a ${r.name}!${r.gives ? ` New: ${r.gives}.` : ''}${r.item ? ` You also got the ${COSMETICS[r.item].name}.` : ''}`, true);
    broadcast(`${r.icon} ${p.name} earned the rank of ${r.name}!`);
  }
}
const rankOf = p => { const r = on(11) && p && p.ranks && [...RANKS].reverse().find(x => p.ranks[x.id]); return r ? r.id : undefined; };
const seasonReady = p => { const s = p.season; return s ? weeksOf(s).reduce((n, w, i) => n + (weekOpen(s, i) ? w.goals.filter(g => goalHave(s, i, g) >= g.need && !s.got[goalId(i, g)]).length : 0), 0) : 0; };
function seasonView(key) {
  const p = world.players[key], s = seasonOf(p);
  return { name: MONTH.name, weeks: weeksOf(s).map((w, i) => { const opens = s.t + i * weekMs(), open = weekOpen(s, i);
    return { n: i + 1, patrol: w.patrol, name: w.name, desc: w.desc, opens, open, soon: !open && now() >= opens, goals: open ? w.goals.map(g => ({ id: goalId(i, g), level: g.level, icon: g.icon, name: g.name, text: g.text, need: g.need, have: goalHave(s, i, g), bubbles: g.bubbles, item: g.item, got: !!s.got[goalId(i, g)] })) : [] }; }),
  ranks: RANKS.map((r, i) => ({ id: r.id, name: r.name, icon: r.icon, week: i + 1, open: on(r.stage) && r.needs.length > 0, got: p.ranks[r.id] || null, gives: r.gives, item: r.item, needs: on(r.stage) ? r.needs.map(n => ({ text: n.text, need: n.need, have: Math.min(n.need, p.deeds[n.of] || 0) })) : [] })),
  toughOdds: CFG.toughOdds, tough: p.deeds.tough };
}
// For the owner: who is likely to raid this colony, and the chance to hold an average raid with each standing order while you are away
function ordersView(planet, role = roleOf(planet.colony)) {
  const col = planet.colony, p = world.players[col.owner], dev = devOf(col), list = raidersOf(planet, dev), sum = list.reduce((a, [, n]) => a + n, 0), ease = raidEase(col.owner), sq = raidSqOf(col.owner);
  return { open: hasOrders(p), now: ORDERS[col.order] ? col.order : null, raiders: list.map(([k, n]) => {
    const inv = { id: 'forecast', planet: planet.id, faction: k, owner: col.owner, strength: Math.round(raidStrength(FACTIONS[k], dev, sq) * ease), role };
    return { faction: k, share: Math.round(100 * n / sum), win: Object.fromEntries([['none', null], ...Object.keys(ORDERS).filter(o => ORDERS[o].as === 'divert').map(o => [o, o])].map(([o, v]) => [o, oddsOf({ ...inv, order: v }).win])) };
  }) };
}
// stage 18: the page gets who comes here and the odds under the order of now. Which order is for which aliens is in ORDERS (the counter chart)
function ordersPage(planet) {
  const V = ordersView(planet); if (!on(18)) return V;
  const k = V.now && ORDERS[V.now].as === 'divert' ? V.now : 'none';
  return { open: V.open, now: V.now, chart: true, raiders: V.raiders.map(x => ({ faction: x.faction, share: x.share, win: { [k]: x.win[k] } })) };
}
const ROLE_WEEK = MONTH.weeks.findIndex(w => w.stage === 13);
const rolesOpen = key => { const p = world.players[key]; return on(13) && !!p && !!p.home && weekOpen(seasonOf(p), ROLE_WEEK); };
const roleWait = p => (p.ranks && p.ranks.commander ? CFG.roleHoursCommander : CFG.roleHours) * H / CFG.speed;
// when this colony may take another role, and what that costs. The first one is free and starts at once
const roleNext = (p, col) => (col.role ? { at: col.role.t + roleWait(p), cost: ROLE_COST } : { at: 0, cost: {} });
// For the owner, on request only (four forecasts): who comes here, and the chance to hold an average raid as it is now and with every role, under the standing order of now
function roleLook(planet) {
  const col = planet.colony, p = world.players[col.owner], ids = ['none', ...Object.keys(ROLES)], order = col.order && ORDERS[col.order] && ORDERS[col.order].as === 'divert' ? col.order : 'none';
  const V = holding(planet, () => Object.fromEntries(ids.map(id => [id, ordersView(planet, id === 'none' ? null : id).raiders])));
  return { order, raiders: V.none.map((x, i) => ({ faction: x.faction, share: x.share, win: Object.fromEntries(ids.map(id => [id, V[id][i].win[order]])) })), avg: Object.fromEntries(ids.map(id => [id, Math.round(V[id].reduce((a, x) => a + x.share * x.win[order], 0) / V[id].reduce((a, x) => a + x.share, 0))])), next: roleNext(p, col) };
}
// doing a preparation, by hand or by standing order
function usePrep(planet, id) {
  settle(planet); // what was made so far was made at the old rates
  const col = planet.colony;
  if (id === 'evacuate') { const got = {}; for (const [k, v] of Object.entries(col.buf)) { const n = Math.floor(v); if (n > 0) { got[k] = n; col.buf[k] = round(v - n, 3); } } gain(world.players[col.owner].res, got); }
  if (id === 'shelter') for (const p of col.plots) if (p.crop && p.ready > now()) p.ready += CFG.prepShelterMin * 60000 / CFG.speed;
}

// ---------- raider nests (stage 8) ----------
// A raid gives away where it came from. For a few hours everybody can send fighting ships there. They really fly, so they can't guard a colony
// meanwhile. One nest at a time in the whole galaxy: world.nest = { id, faction, planet, hp, dmg, by: { key: damage }, end, dead, wreck }.
const liveNest = (t = now()) => (on(8) && world.nest && world.nest.end > t ? world.nest : null);
function openNest(inv, from) {
  const t = now();
  if (!CFG.nestHours || liveNest(t)) return;
  const free = Object.values(world.planets).filter(p => !p.colony && !p.home && p.id !== from.id).sort((a, b) => (b.explored ? 1 : 0) - (a.explored ? 1 : 0) || dist(a, from) - dist(b, from))[0];
  if (!free) return;
  const f = FACTIONS[inv.faction];
  world.nextNest = (world.nextNest || 0) + 1;
  world.nest = { id: 'n' + world.nextNest, faction: inv.faction, planet: free.id, hp: Math.max(20, Math.round(inv.strength * CFG.nestHealth * Math.min(1, CFG.nestCrew[0] + CFG.nestCrew[1] * activePlayers(t).length))), dmg: 0, by: {}, end: t + CFG.nestHours * H / CFG.speed, dead: false, wreck: null };
  broadcast(`${f.icon} The trail of the ${f.name} leads to their nest. Strike it together from the 🌟 Hub in the next ${CFG.nestHours} hours.`);
  for (const k of activePlayers(t)) notify(k, 'civ', { kind: 'nest', open: f.name, hours: CFG.nestHours });
}
function nestArrive(p, key, s, ms) { // one strike per flight
  const n = world.nest;
  if (!on(8) || !n || n.id !== ms.nest || n.dead || ms.arrive > n.end) { logTo(key, '👾', `${s.name} found the nest empty and is flying home.`); return; }
  const f = FACTIONS[n.faction], sst = shipStats(s, mods(p));
  const hit = Math.max(1, Math.round(sst.power * shipVs(s.cls, n.faction) * (0.85 + rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp)));
  s.hp = Math.max(1, Math.round(s.hp - sst.maxHp * (0.15 + rand() * 0.15))); s.hpT = ms.arrive; // it comes home hurt, never destroyed
  const did = Math.min(hit, n.hp - n.dmg);
  n.dmg += did; n.by[key] = (n.by[key] || 0) + did;
  logTo(key, '💥', `${s.name} hit the nest of the ${f.name} for ${hit} damage.`);
  if (n.dmg >= n.hp) clearNest(n, ms.arrive);
  for (const k of activePlayers()) notify(k, 'civ', { kind: 'nest' });
}
function clearNest(n, t) {
  const f = FACTIONS[n.faction], pool = scaleAmt(f.reward, n.hp / CFG.nestHealth / f.base * CFG.nestLoot), names = [];
  n.dead = true; n.end = Math.max(now(), t) + CFG.wreckHours * H / CFG.speed;
  n.wreck = { metal: Math.round(n.hp * CFG.wreckMetal), titanium: Math.max(1, Math.round(n.hp * CFG.wreckTitanium)) };
  for (const [k, d] of Object.entries(n.by)) {
    const p = world.players[k]; if (!p) continue;
    const loot = scaleAmt(pool, d / n.hp), bub = (on(6) ? CFG : CFG.before).helperBubbles;
    gain(p.res, loot); award(k, bub); names.push(p.name);
    for (const id of p.colonies) if (world.planets[id] && world.planets[id].colony) world.planets[id].colony.lastInv = Math.max(world.planets[id].colony.lastInv || 0, t); // peace starts over
    logTo(k, '🏴', `The nest of the ${f.name} is gone! Your share: ${amtText(loot)} and 🫧 ${bub} Bubbles. Your colonies get ${CFG.invasionCooldownHours} hours of peace. Send a Cargo Ship for the wreck.`, true);
  }
  broadcast(`🏴 The nest of the ${f.name} was destroyed by ${names.join(', ')}.`);
}
function salvageArrive(p, key, s, ms) {
  const n = world.nest, room = shipStats(s, mods(p)).cargo, got = {};
  if (on(8) && n && n.id === ms.nest && n.wreck && ms.arrive <= n.end) {
    let left = room;
    for (const r of ['titanium', 'metal']) { const x = Math.min(left, n.wreck[r] || 0); if (x > 0) { got[r] = x; n.wreck[r] -= x; left -= x; } }
  }
  if (!Object.keys(got).length) { logTo(key, '📦', `${s.name} found nothing left at the wreck.`); return; }
  gain(p.res, got); ms.loot = got;
  logTo(key, '📦', `${s.name} salvaged ${amtText(got)} from the wreck.`);
  for (const k of activePlayers()) notify(k, 'civ', { kind: 'nest' });
}
function nestView(key) {
  const n = liveNest(); if (!n) return null;
  const f = FACTIONS[n.faction], pl = world.planets[n.planet], me = world.players[key], m = mods(me);
  return { id: n.id, faction: n.faction, name: f.name, planet: n.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, hp: n.hp, dmg: n.dmg, mine: n.by[key] || 0, helpers: Object.keys(n.by).length, end: n.end, dead: n.dead, wreck: n.wreck, best: Object.keys(f.counters || {}).filter(k => SHIPS[k]),
    ships: me.ships.filter(s => !s.mission && s.hp > 0 && (n.dead ? SHIPS[s.cls].cargo >= 100 : SHIPS[s.cls].combat)).map(s => { // who could go now: flight time, and about how hard it would hit
      const sst = shipStats(s, m); return { id: s.id, eta: travelMs(dist(world.planets[s.at], pl), sst.spd), hit: Math.round(sst.power * shipVs(s.cls, n.faction) * (0.5 + 0.5 * s.hp / sst.maxHp)), cargo: sst.cargo };
    }) };
}
// ---------- the Hive Ark (stage 14): a boss for the whole galaxy, over several days ----------
// It comes when the first player's week 4 opens, and stays until it is beaten: its damage never heals. It has arkShields shields, each led by one kind
// of alien, and it can lose only one a day. A shield's health follows the fleets of the players active right now, so it shrinks when players drop out.
// Strikes (fighting ships), supplies (Rations, or food) and repairs (Spare Parts, or metal) all count as points. Everything is in the card: no hidden rules.
// world.ark = { n, planet, factions, shield, shields, faction, hp, dmg, at, up, by: { key: points }, sh: { key: { s, u, r } }, dead, fell, players }.
// world.arkNext: the next Ark comes no sooner. world.monument = { planet, pts, tier, by }. world.signal: when the mystery signal came.
const ARK_WEEK = MONTH.weeks.findIndex(w => w.stage === 14);
// The ships that hit a shield harder (arkCounter), by the aliens who lead it. Every fighting ship is the answer to someone.
const ARK_COUNTERS = { blob: ['interceptor', 'cruiser'], gremlin: ['defender', 'interceptor'], mushroom: ['cruiser', 'defender'], crystal: ['defender', 'interceptor'], robot: ['cruiser', 'interceptor'] };
const arkCounters = f => [...(ARK_COUNTERS[f] || []), ...(on(24) ? Object.keys(SHIPS).filter(k => (SHIPS[k].vs || {})[f]) : [])].filter(k => SHIPS[k]);
const combatShips = p => p.ships.filter(s => SHIPS[s.cls].combat);
const fleetPower = p => { const m = mods(p); return combatShips(p).reduce((a, s) => a + shipStats(s, m).power, 0); };
const avgShip = p => { const c = combatShips(p); return c.length ? fleetPower(p) / c.length : CFG.arkPackFloor; };
const arkActive = (t = now()) => Object.keys(world.players).filter(k => { const p = world.players[k]; return p.home && t - (p.seen || 0) < CFG.arkActiveDays * 24 * H / CFG.speed; });
const liveArk = () => (on(14) && world.ark && !world.ark.dead ? world.ark : null);
const arkPack = p => Math.max(1, Math.round(avgShip(p) * CFG.arkPackShips));
const arkReady = (s, t = now()) => (s.arkT || 0) + CFG.arkStrikeHours * H / CFG.speed;
function arkOpensAt() { // the first player's week 4, but never before world.arkNext
  let t = Infinity;
  for (const p of Object.values(world.players)) if (p.home) t = Math.min(t, seasonOf(p).t + ARK_WEEK * weekMs());
  return Math.max(t, world.arkNext || 0);
}
function arkWhen() { // the next moment the Ark changes by itself (tick, and the simulation)
  if (!on(14)) return Infinity;
  const a = world.ark;
  return a && !a.dead ? a.up || Infinity : arkOpensAt();
}
function arkTick(t) {
  if (!on(14)) return false;
  const a = world.ark;
  if (a && !a.dead) { if (a.up && a.up <= t) { raiseShield(a, a.up); return true; } return false; }
  if (t < arkOpensAt()) return false;
  openArk(t); return true;
}
function openArk(t) {
  const n = (world.ark ? world.ark.n : 0) + 1, pick = rng(hashStr(`${world.seed}:ark${n}`));
  const taken = [world.nest && world.nest.planet, world.monument && world.monument.planet, world.ark && world.ark.planet];
  const free = Object.values(world.planets).filter(p => !p.colony && !p.home && !taken.includes(p.id));
  if (!free.length) { world.arkNext = t + H / CFG.speed; return; }
  const pl = free[Math.floor(pick() * free.length)];
  const factions = Object.keys(FACTIONS).map(k => [pick(), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]).slice(0, CFG.arkShields);
  world.ark = { n, open: t, planet: pl.id, factions, shield: -1, shields: factions.length, faction: null, hp: 0, dmg: 0, at: t, up: t, by: {}, sh: {}, dead: false, fell: null, players: 0 };
  broadcast(`⚔️ The Hive Ark has entered the galaxy! Break its ${factions.length} shields together, one a day. Open the 🌟 Hub in Star Colonies.`);
  raiseShield(world.ark, t);
}
function raiseShield(a, t) {
  const act = arkActive(t), pow = act.reduce((x, k) => x + fleetPower(world.players[k]), 0);
  a.shield++; a.faction = a.factions[a.shield]; a.at = t; a.up = null; a.dmg = 0; a.sh = {}; a.players = act.length;
  a.hp = Math.max(CFG.arkFloor, Math.round(pow * CFG.arkHealth));
  if (a.shield > 0) broadcast(`⚔️ The Hive Ark raised shield ${a.shield + 1} of ${a.shields}, led by the ${FACTIONS[a.faction].name}.`);
  for (const k of Object.keys(world.players)) arkAuto(k);
  for (const k of arkActive(t)) notify(k, 'civ', { kind: 'ark' });
}
function arkHit(key, pts, kind, counter) { // kind: s = strike, u = supplies, r = repairs
  const a = world.ark, p = world.players[key], t = now(), did = Math.max(0, Math.min(pts, a.hp - a.dmg)), add = (x, v) => { if (!x.includes(v)) x.push(v); };
  a.dmg += did; a.by[key] = (a.by[key] || 0) + did;
  const sh = a.sh[key] = a.sh[key] || { s: 0, u: 0, r: 0 }; sh[kind]++;
  const s = seasonOf(p), day = dayKey(t);
  weeksOf(s).forEach((w, i) => {
    if (w.stage < 14 || !weekOpen(s, i)) return;
    const c = weekBox(s, i);
    c.arkhits = (c.arkhits || 0) + 1;
    if (counter) add(c.arkshields = c.arkshields || [], `${a.n}:${a.shield}`);
    const d = c.ahd && c.ahd.day === day ? c.ahd : (c.ahd = { day, s: 0, u: 0, r: 0 }); d[kind] = 1;
    if (d.s && d.u && d.r) add(c.allhands = c.allhands || [], day);
  });
  if (counter && p.deeds.arkDay !== day) { p.deeds.arkDay = day; p.deeds.arkday = (p.deeds.arkday || 0) + 1; rankUp(key); }
  if (a.dmg >= a.hp) shieldDown(a, t);
  for (const k of arkActive(t)) notify(k, 'civ', { kind: 'ark' });
  return did;
}
function shieldDown(a, t) {
  if (a.shield + 1 >= a.shields) { arkFall(a, t); return; }
  a.up = Math.max(t, a.at + CFG.arkShieldHours * H / CFG.speed);
  broadcast(`⚔️ Shield ${a.shield + 1} of the Hive Ark is down! The next one goes up in ${fmtHours(a.up - t)}.`);
  if (a.up <= t) raiseShield(a, t);
}
const fmtHours = ms => { const h = Math.round(ms * CFG.speed / H); return h < 1 ? 'under an hour' : `${h} hour${h === 1 ? '' : 's'}`; };
function arkFall(a, t) {
  a.dead = true; a.fell = t; a.up = null; world.arkNext = t + CFG.arkNextDays * 24 * H / CFG.speed;
  const helpers = Object.keys(a.by).filter(k => a.by[k] > 0 && world.players[k]), total = helpers.reduce((x, k) => x + a.by[k], 0);
  const share = total / Math.max(1, arkActive(t).length), avg = total / Math.max(1, helpers.length), [lo, hi, mid] = CFG.arkBubbles;
  for (const k of helpers) {
    const p = world.players[k], bub = Math.max(lo, Math.min(hi, Math.round(mid * a.by[k] / avg))), hero = a.by[k] >= CFG.arkHeroShare * share;
    award(k, bub);
    if (!p.cosmetics.includes('flag:ark')) p.cosmetics.push('flag:ark');
    if (hero) { seasonOf(p); p.deeds.ark = (p.deeds.ark || 0) + 1; }
    logTo(k, '⚔️', `The Hive Ark is down! You did ${fmtN(a.by[k])} of its ${fmtN(total)} points: 🫧 ${bub} Bubbles and the Ark Buster Flag.${hero ? ' It counts for the Hero rank.' : ` The Hero rank needs ${fmtN(Math.ceil(CFG.arkHeroShare * share))} points in one Ark.`}`, true);
    rankUp(k);
  }
  if (!world.monument) world.monument = { planet: a.planet, pts: 0, tier: 0, by: {} };
  broadcast(`⚔️ The Hive Ark is down, thanks to ${helpers.map(k => world.players[k].name).join(', ') || 'nobody'}! A monument can be built where it fell.`);
  if (!world.signal) { world.signal = t; broadcast('📡 Something in the wreck of the Ark is still sending. A signal, from past the edge of the galaxy...'); }
}
const fmtN = n => Math.round(n).toLocaleString('en-US');
function arkSend(key, kind, byRes) { // a supply (Rations) or a repair (Spare Parts) for the Ark, from your store or paid in resources
  const a = liveArk(), p = world.players[key], letter = kind === 'rations' ? 'u' : 'r';
  if (!a || a.up) return 'The Ark has no shield up right now.';
  if ((a.sh[key] || {})[letter] >= CFG.arkPackMax) return `You already sent ${CFG.arkPackMax} ${kind === 'rations' ? 'supplies' : 'repairs'} for this shield.`;
  if (byRes) { const cost = kind === 'rations' ? { food: CFG.arkFood } : { metal: CFG.arkMetal }; if (!canPay(p.res, cost)) return `That needs ${amtText(cost)}.`; pay(p.res, cost); }
  else { if (packsOf(p)[kind] < 1) return `You have no ${PACKS[kind].name}.`; usePack(p, kind); }
  const ap = p.arkp = p.arkp || {}, pts = arkPack(p);
  if (kind === 'rations') ap.fed = (ap.fed || 0) + 1; else ap.fix = (ap.fix || 0) + 1;
  arkHit(key, pts, letter, false);
  logTo(key, PACKS[kind].icon, `You sent ${byRes ? 'a load' : PACKS[kind].name} to the Hive Ark: ${fmtN(pts)} points.`);
  return null;
}
function arkAuto(key) { // spare packs go to the Ark by themselves, if you asked for that
  const p = world.players[key];
  if (!p || !(p.arkp || {}).auto || !p.packs) return;
  for (const k of ['rations', 'parts']) while (liveArk() && !world.ark.up && p.packs[k] > CFG.arkAutoKeep && !arkSend(key, k, false)) { /* sends one each time */ }
}
function arkStrike(key, ids) {
  const a = liveArk(), p = world.players[key], m = mods(p), t0 = now(), ships = [];
  if (!a || a.up) return [null, 'The Ark has no shield up right now.'];
  for (const id of new Set(ids)) {
    const s = p.ships.find(x => x.id === id);
    if (!s) return [null, 'That ship isn’t in your fleet.'];
    if (!SHIPS[s.cls].combat) return [null, `${s.name} isn’t a fighting ship.`];
    if (s.mission) return [null, `${s.name} is busy.`];
    if (s.hp <= 0) return [null, `${s.name} needs repairs first.`];
    if (arkReady(s) > t0) return [null, `${s.name} can strike again in ${fmtHours(arkReady(s) - t0)}.`];
    ships.push(s);
  }
  if (!ships.length) return [null, 'Pick at least one fighting ship.'];
  const ap = p.arkp = p.arkp || {}, fed = (ap.fed || 0) > 0, fix = (ap.fix || 0) > 0, best = arkCounters(a.faction);
  let dealt = 0, counter = false; const aura = auraOf(ships), calm = 1 - CFG.tenderGuard * tenders(ships);
  for (const s of ships) {
    const sst = shipStats(s, m), c = best.includes(s.cls); if (c) counter = true;
    dealt += Math.max(1, Math.round(sst.power * (c ? CFG.arkCounter : 1) * (fed ? 1 + CFG.packPower : 1) * aura * (1 + (m.elitePow || 0)) * (0.85 + rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp)));
    if (!fix) s.hp = Math.max(1, Math.round(s.hp - sst.maxHp * calm * (CFG.arkHurt[0] + rand() * CFG.arkHurt[1])));
    s.hpT = t0; s.arkT = t0;
    s.mission = { type: 'ark', from: s.at, to: s.at, depart: t0, arrive: t0, arrived: true, leave: t0, back: t0 + Math.round(CFG.arkAwayMin * 60000 / CFG.speed) };
  }
  if (fed) ap.fed--; if (fix) ap.fix--;
  const did = arkHit(key, dealt, 's', counter);
  logTo(key, '⚔️', `Your ships hit the Hive Ark for ${fmtN(did)} points${counter ? ' (the right ships for these aliens)' : ''}. They’ll be back in ${CFG.arkAwayMin} minutes.`);
  return [{ dealt: did, counter, back: t0 + Math.round(CFG.arkAwayMin * 60000 / CFG.speed) }, null];
}
function arkView(key) {
  const a = on(14) && world.ark; if (!a) return null;
  const p = world.players[key], pl = world.planets[a.planet], F = FACTIONS[a.faction] || {}, ap = p.arkp || {}, t = now();
  return { n: a.n, planet: a.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, shield: a.shield + 1, shields: a.shields,
    faction: a.faction, name: F.name, hp: a.hp, dmg: a.dmg, up: a.up, dead: a.dead, fell: a.fell, next: a.dead ? arkOpensAt() : null, players: a.players,
    mine: a.by[key] || 0, helpers: Object.keys(a.by).filter(k => a.by[k] > 0).length, best: arkCounters(a.faction), sent: a.sh[key] || { s: 0, u: 0, r: 0 },
    fed: ap.fed || 0, fix: ap.fix || 0, auto: !!ap.auto, pack: arkPack(p), packs: packsOf(p),
    ready: combatShips(p).filter(s => !s.mission && s.hp > 0 && arkReady(s) <= t).length };
}
function monumentView(key) {
  const M = on(14) && world.monument; if (!M) return null;
  const pl = world.planets[M.planet], goal = Math.round(CFG.monFirst * CFG.monStep ** M.tier), name = k => (world.players[k] || {}).name;
  return { planet: M.planet, where: pl.explored ? pl.name : 'an unexplored planet', x: pl.x, y: pl.y, tier: M.tier, pts: M.pts, goal, mine: M.by[key] || 0,
    chunk: CFG.monChunk, statue: CFG.monStatue, heroes: Object.keys(world.players).filter(k => (world.players[k].ranks || {}).hero).map(name),
    top: Object.entries(M.by).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => ({ name: name(k), pts: v })) };
}
function monumentGive(key) {
  const M = world.monument, p = world.players[key];
  if (!on(14) || !M) return 'There’s no monument yet. It is built where the first Hive Ark falls.';
  if (!canPay(p.res, CFG.monChunk)) return `A gift is ${amtText(CFG.monChunk)}.`;
  pay(p.res, CFG.monChunk);
  const pts = Object.values(CFG.monChunk).reduce((x, v) => x + v, 0);
  M.pts += pts; M.by[key] = (M.by[key] || 0) + pts;
  let up = 0;
  while (M.pts >= Math.round(CFG.monFirst * CFG.monStep ** M.tier)) { M.pts -= Math.round(CFG.monFirst * CFG.monStep ** M.tier); M.tier++; up++; }
  if (M.by[key] >= CFG.monStatue && !p.cosmetics.includes('flag:monument')) { p.cosmetics.push('flag:monument'); logTo(key, '🏛️', 'You got the Monument Flag for your colonies.', true); }
  if (up) broadcast(`🏛️ The monument where the Hive Ark fell grew to tier ${M.tier}, thanks to ${p.name}.`, p.name);
  return null;
}
// ---------- the Galaxy Market (stage 16) ----------
// p.mkt = { at, buy: { res: lots left }, sell: { res: lots left } }. Lots come back at the daily rate, up to marketDays days' worth.
const goods = () => on(20) ? { ...CFG.market, ...CFG.goodsExtra } : CFG.market;
// stage 20: world.goods = { res: { f, t } }: buying a lot lifts a price for everybody, selling one lowers it, and it drifts home
function goodsPrice(r, t = now()) {
  const g = on(20) && world.goods && world.goods[r];
  return g ? 1 + (g.f - 1) * (1 - CFG.goodsHome) ** ((t - g.t) / (24 * H)) : 1;
}
function goodsMove(r, side, lots = 1) {
  if (!on(20)) return;
  const n = Object.values(world.players).filter(p => p.home).length, st = CFG.goodsStep / (1 + n), f = goodsPrice(r) * (side === 'buy' ? (1 + st) ** lots : (1 - st) ** lots); // lots can be a part of one (stage 25 selling, stage 29 buying)
  (world.goods = world.goods || {})[r] = { f: round(Math.max(CFG.goodsLow, Math.min(CFG.goodsTop, f)), on(25) ? 9 : 4), t: now() };
}
const buyPrice = (p, r, t = now()) => Math.round(goods()[r][1] * goodsPrice(r, t) * (1 - perkOf(p, 'post'))); // stage 24: a Trading Post of yours gets you better prices
// stage 25: any amount can be sold, at one set rate: twice as much pays twice as much. How much the Market takes stays the same: the lots left, counted in single pieces
const goodsRate = r => { const [amt, price] = goods()[r]; return price * CFG.marketSell * goodsPrice(r) / amt; }; // Money for one piece
const sellMax = (r, m) => Math.floor(m.sell[r] * goods()[r][0] + 1e-6);
function marketSellAny(p, r, n) {
  if (!Number.isSafeInteger(n) || n < 1) return 'Type how much you want to sell, in whole numbers.';
  const m = marketFill(p), max = sellMax(r, m), back = Math.floor(n * goodsRate(r) + 1e-6);
  if (!canPay(p.res, { [r]: n })) return `You don’t have ${amtText({ [r]: n })}.`;
  if (n > max) return max ? `The Market takes ${amtText({ [r]: max })} from you right now. It takes more every hour.` : `The Market can’t take more ${RES[r].name} from you right now. It takes more every hour.`;
  if (back < 1) return `${amtText({ [r]: n })} is worth less than 1 Money. Sell a bit more at once.`;
  pay(p.res, { [r]: n }); gain(p.res, { money: back });
  const x = n / goods()[r][0]; m.sell[r] = Math.max(0, m.sell[r] - x); goodsMove(r, 'sell', x);
  return { sold: n, money: back };
}
// stage 29: any amount can be bought too, at the lot's price split into single pieces. How much the Market sells stays the same: the lots left, counted in pieces.
// The price is rounded up on every buy and goes up a little after each one, so buying a lot in small pieces never costs less than buying it at once.
// A piece always costs more than selling it pays (marketSell is under 1 minus the best Trading Post perk), so buying and selling never loops.
const buyRate = (p, r, t = now()) => { const [amt, price] = goods()[r]; return price * goodsPrice(r, t) * (1 - perkOf(p, 'post')) / amt; }; // Money for one piece
const buyMax = (r, m) => Math.floor(m.buy[r] * goods()[r][0] + 1e-6);
const buyCost = (p, r, n) => Math.max(1, Math.ceil(n * buyRate(p, r) - 1e-6));
function marketBuyAny(p, r, n) {
  if (!Number.isSafeInteger(n) || n < 1) return 'Type how much you want to buy, in whole numbers.';
  const m = marketFill(p), max = buyMax(r, m), cost = buyCost(p, r, n);
  if (n > max) return max ? `The Market sells you ${amtText({ [r]: max })} right now. It has more every hour.` : `No ${RES[r].name} left to buy for now. More comes in about ${Math.max(1, Math.round((marketNext(m, 'buy', r) - now()) / H))} h.`;
  if (!canPay(p.res, { money: cost })) return `${amtText({ [r]: n })} costs ${amtText({ money: cost })}.`;
  pay(p.res, { money: cost }); gain(p.res, { [r]: n });
  const x = n / goods()[r][0]; m.buy[r] = Math.max(0, m.buy[r] - x); goodsMove(r, 'buy', x);
  return { bought: n, money: cost };
}
function marketFill(p, t = now()) {
  const m = p.mkt = p.mkt || { at: t, buy: {}, sell: {} }, days = Math.max(0, (t - m.at) / (24 * H));
  for (const [r, [, , n]] of Object.entries(goods())) for (const side of ['buy', 'sell']) {
    const v = m[side][r];
    m[side][r] = v === undefined ? n : Math.min(n * CFG.marketDays, v + n * days);
  }
  m.at = t;
  return m;
}
// when the next whole lot comes, or null when it's full
function marketNext(m, side, r, t = now()) {
  const n = goods()[r][2], v = m[side][r];
  return v >= n * CFG.marketDays ? null : t + Math.ceil((1 - (v - Math.floor(v))) / n * 24 * H);
}
function marketView(key) {
  const p = world.players[key]; if (!on(16) || !p.home) return null;
  const m = marketFill(p), t = now();
  return { days: CFG.marketDays, sellShare: CFG.marketSell, items: Object.entries(goods()).map(([res, [amt, price, perDay]]) => ({
    res, amt, price: buyPrice(p, res, t), sell: Math.round(price * CFG.marketSell * goodsPrice(res, t)), ...(on(20) ? { usual: price } : {}), perDay, ...(on(24) && CFG.noBuy.includes(res) ? { noBuy: true } : {}), buyLeft: Math.floor(m.buy[res]), sellLeft: Math.floor(m.sell[res]), ...(on(25) ? { rate: goodsRate(res), sellMax: sellMax(res, m) } : {}), ...(on(29) && !(on(24) && CFG.noBuy.includes(res)) ? { buyRate: buyRate(p, res, t), buyMax: buyMax(res, m) } : {}),
    buyNext: marketNext(m, 'buy', res, t), sellNext: marketNext(m, 'sell', res, t) })) };
}
function marketTrade(key, r, side, n) {
  const p = world.players[key], G = goods(), L = Object.hasOwn(G, r) && G[r];
  if (!L) return 'The market doesn’t trade that.';
  if (!p.home) return 'Settle a home colony first.';
  if (side === 'buy' && on(24) && CFG.noBuy.includes(r)) return `${RES[r].name} can’t be bought. It is won from aliens, mined and found.`;
  if (side === 'sell' && on(25)) return marketSellAny(p, r, n === undefined ? L[0] : Number(n)); // no amount = one lot, as before
  if (side === 'buy' && on(29)) return marketBuyAny(p, r, n === undefined ? L[0] : Number(n)); // the same for buying, from stage 29
  const m = marketFill(p), amt = L[0], price = buyPrice(p, r), back = Math.round(L[1] * CFG.marketSell * goodsPrice(r));
  if (m[side][r] < 1) return `No ${RES[r].name} left to ${side} for now. Another lot comes in about ${Math.max(1, Math.round((marketNext(m, side, r) - now()) / H))} h.`;
  if (side === 'buy') {
    if (!canPay(p.res, { money: price })) return `A lot of ${RES[r].name} costs ${amtText({ money: price })}.`;
    pay(p.res, { money: price }); gain(p.res, { [r]: amt });
  } else {
    if (!canPay(p.res, { [r]: amt })) return `Selling takes a whole lot: ${amtText({ [r]: amt })}.`;
    pay(p.res, { [r]: amt }); gain(p.res, { money: back });
  }
  m[side][r] -= 1; goodsMove(r, side);
  return null;
}
// ---------- the Galaxy Exchange (stage 17) ----------
// world.exch = { day, biz: { id: business }, feed, raids: { planet: [won, lost] }, war, warNext }. One settle a day (exchSettle), caught up in tick().
// A business: { id, owner, planet, name, kind, tick, price, p0, hist: closes, next: tomorrow's rolled move, mood: { k, left }, broke: { day, rescue } }.
// p.ex = { held: { id: shares }, cs: { planet: colony shares }, savvy, talk: [day, n], round, paper, dbl, lock: { id: day }, rum: [], traded }
const BIZ_KINDS = { cantina: { name: 'Cantina', icon: '🏮' }, yard: { name: 'Shipwright', icon: '🔧' }, lab: { name: 'Lab Supply', icon: '🧪' }, post: { name: 'Trading Post', icon: '📦' } }, BIZ_PORT_KINDS = { mine: { name: 'Mining Company', icon: '⛏️' } }; // mining companies only on the trading planets
const BIZ_TIER = ['', 'Backer', 'Partner', 'Co-owner'];
// stage 32: the material each kind of business makes
const MAT_OF = { yard: 'alloy', lab: 'cores', cantina: 'luxury', post: 'contracts', mine: 'alloy' };
function exch() { return world.exch = world.exch || { day: 0, n: 0, biz: {}, feed: [], raids: {}, war: null, warNext: CFG.bizWarEvery }; }
const exDay = (t = now()) => Math.floor((t - since(17)) / (24 * H));
const exAt = d => since(17) + d * 24 * H; // when day d's settle runs
function exNews(text, cls = '') { const E = exch(); E.feed.unshift({ d: E.day, text, cls, ...(on(20) && E.mk ? { at: mkAt(E.mk.d) } : {}) }); E.feed.length = Math.min(E.feed.length, 60); }
function exMe(p) { return p.ex = p.ex || { held: {}, cs: {}, savvy: CFG.bizSavvy, talk: [-1, 0], round: -1, paper: -1, dbl: -1, lock: {}, rum: [], traded: -1, side: null, ...(on(24) ? { low: {} } : {}) }; }
// stage 24: shares pay once they were held a whole day (X.low = the fewest since the last payday), at the day's average price. Buying just before payday and selling right after pays nothing
const heldDay = (X, id) => (on(24) && X.low ? Math.min(X.held[id] || 0, X.low[id] || 0) : X.held[id] || 0);
const payPrice = b => { const h = on(24) && b.h ? b.h.slice(-Math.round(24 / CFG.mkHours)) : []; return h.length ? h.reduce((a, x) => a + x, 0) / h.length : b.price; };
const bizIn = id => Object.values(exch().biz).filter(b => b.planet === id);
const clampP = x => Math.max(CFG.bizMin, Math.min(CFG.bizTop, Math.round(x * 100) / 100));
function colIndex(id, back = 0) { // the colony ticker: 100 x today's prices / their starting prices, like the mini game's city index
  const L = bizIn(id); if (L.length < 2) return null;
  let a = 0, b = 0; for (const z of L) { a += back ? z.hist[Math.max(0, z.hist.length - 1 - back)] : z.price; b += z.p0; }
  return Math.round(10000 * a / b) / 100;
}
function colStatus(id) {
  const L = bizIn(id); if (!L.length) return null;
  if (on(20)) { const c = exch().mk && exch().mk.c[id]; return c && c.ral ? 'Booming' : c && c.bad ? 'Slow' : 'Steady'; }
  const i = L.length > 1 ? colIndex(id) : 100 * L[0].price / L[0].p0;
  return i >= CFG.bizStatus[1] ? 'Booming' : i < CFG.bizStatus[0] ? 'Slow' : 'Steady';
}
const sellRate = id => colStatus(id) === 'Booming' ? CFG.bizSellBoom : CFG.bizSell;
function heldIn(p, id) { // Money's worth of one player's shares in one colony
  const X = exMe(p); let v = 0;
  for (const b of bizIn(id)) v += (X.held[b.id] || 0) * b.price;
  return v + (X.cs[id] || 0) * (colIndex(id) || 0);
}
function tierIn(p, b) { const v = (exMe(p).held[b.id] || 0) * b.price; return CFG.bizTiers.filter(t => v >= t).length; }
// stage 31: a part that grows in a straight line between the points [Money's worth, part], and stays at the last point after it
function stakeAt(pts, v) {
  if (!(v > 0)) return 0;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; if (v < x1) return y0 + (y1 - y0) * (v - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
// the share of a business's daily takings a stake of this Money's worth gets on top, and its part of the perk. Before stage 31 they jump at the tiers
const stakeCut = v => (on(34) ? stakeAt(CFG.stakeCut34, v) : on(31) ? stakeAt(CFG.stakeCut31, v) : CFG.bizCut[CFG.bizTiers.filter(t => v >= t).length]);
const bizYield = () => (on(34) ? CFG.bizYield34 : CFG.bizYield);
// stage 34: the Backer's bonus. How many other players' businesses this player backs with at least backFrom34 (on payday: what was held all day), and what that adds to the takings of their own businesses
function backCount(key, due) {
  const p = world.players[key]; if (!on(34) || !p || !p.ex || !world.exch) return 0;
  let n = 0; for (const id in world.exch.biz) { const b = world.exch.biz[id]; if (!b.owner || b.owner === key || b.broke) continue; if ((due ? heldDay(p.ex, id) * payPrice(b) : (p.ex.held[id] || 0) * b.price) >= CFG.backFrom34) n++; }
  return n;
}
const backBoost = (key, due) => Math.min(CFG.backBoostMax34, round(CFG.backBoost34 * backCount(key, due), 3));
// ---------- stage 34: CEO pitches ----------
// b.ceo = { name, away: pitch id or null }; E.pitch = { id: { id, biz, owner, host, planet, money, lockH, opens, ends, ship, done } }; p.ex.pitch = { business id: { n, until, lock } }
const CEO_FIRST = ['Vela', 'Orrin', 'Marla', 'Juno', 'Cass', 'Teodor', 'Nyx', 'Rhea', 'Bram', 'Idris', 'Sola', 'Quill'], CEO_LAST = ['Sterling', 'Goldwyn', 'Marr', 'Ashcombe', 'Vantage', 'Prosper', 'Ledger', 'Crane', 'Holloway', 'Banks'];
const ceoOf = b => (b.ceo = b.ceo || { name: CEO_FIRST[Math.floor(rand() * CEO_FIRST.length)] + ' ' + CEO_LAST[Math.floor(rand() * CEO_LAST.length)], away: null });
const pitchMax = b => Math.max(CFG.ceo34.floor, Math.round(CFG.ceo34.share * stockValue(b) / 100) * 100);
function stockValue(b) { // the Money's worth of this business's shares that other players can hold: what a pitch's 10% is of
  const pl = world.planets[b.planet]; if (!pl || !pl.colony) return 0;
  if (isCo(b)) return Math.round(coUnits() * b.price);
  return Math.round(CFG.mkCap[derive(pl).tier] * Math.max(1, b.lvl || 1) ** 0.5 * CFG.capFriend24);
}
const pitchLive = (X, id, t = now()) => { const q = X && X.pitch && X.pitch[id]; return q && q.until > t ? q : null; }; // a pitch's boost that still runs
// the part of a stake that came from an accepted pitch whose boost still runs (0 to 1); `have` is the shares that count
const pitchPart = (X, id, have) => { const q = pitchLive(X, id); return q && have > 0 ? Math.min(1, q.n / have) : 0; };
function ceoAsk(key, b, body) { // stage 37: the other kinds of offer: some of the owner's own shares ('swap') or of the shares nobody holds yet ('new'), for an amount of one resource (or Money) the owner names. null: fine
  const n = Math.floor(Number(body.shares) || 0), amt = Math.floor(Number(body.amt) || 0), X = exMe(world.players[key]), fresh = body.kind === 'new', have = fresh ? coLeft(b) : Math.floor((X.held[b.id] || 0) / CFG.co37.unit);
  if (!have) return fresh ? `All ${CFG.co37.shares} shares of ${b.name} are taken.` : `You hold no shares of ${b.name} to offer. Buy some first.`;
  if (n < 1 || n > have) return `You can offer 1 to ${have} ${fresh ? 'unsold' : 'of your own'} shares.`;
  if (!RES_KEYS.includes(body.res)) return 'Pick what you want for the shares.';
  if (amt < 1 || amt > 1e9) return `Say how much ${RES[body.res].name} you want.`;
  return null;
}
function ceoSend(key, body) {
  const me = world.players[key], E = exch(), b = get(E.biz, String(body.biz || ''));
  if (!b || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  const fresh = body.kind === 'new', swap = isCo(b) && (body.kind === 'swap' || fresh); if (swap) { const e = ceoAsk(key, b, body); if (e) return e; }
  if (isCo(b) && !swap && !coLeft(b)) return `All ${CFG.co37.shares} shares of ${b.name} are taken. You can still offer your own shares for something.`;
  const ceo = ceoOf(b); if (ceo.away) return `${ceo.name}, the CEO of ${b.name}, is already out on a trip. One pitch at a time.`;
  const ship = me.ships.find(x => x.id === String(body.ship || ''));
  if (!ship || ship.cls !== 'tourist') return 'Pick one of your Tourist Liners. The CEO travels on a Liner.';
  if (ship.mission) return `${ship.name} is busy.`;
  if (ship.hp <= 0) return `${ship.name} needs repairs first.`;
  const from = world.planets[ship.at], to = get(world.planets, String(body.planet || ''));
  if (!from) return `${ship.name} has to be at a planet first.`;
  if (!to || !to.colony || to.colony.owner === key || !world.players[to.colony.owner]) return 'Pick another player’s colony to visit.';
  const max = pitchMax(b), money = Math.floor(Number(body.money) || 0), lockH = swap ? 0 : Math.floor(Number(body.lockH) || 0);
  if (!swap && (money < CFG.ceo34.floor || money > max)) return `A pitch can ask for ${amtText({ money: CFG.ceo34.floor })} to ${amtText({ money: max })}.`;
  if (isCo(b) && !swap && money < CFG.co37.unit * b.price) return `Ask for at least the price of one share: ${amtText({ money: Math.ceil(CFG.co37.unit * b.price) })}.`;
  if (lockH < 0 || lockH > CFG.ceo34.lockMaxH) return `The lock can be 0 to ${CFG.ceo34.lockMaxH} hours.`;
  const fly = travelMs(dist(from, to), shipStats(ship, mods(me)).spd), t0 = now(), stay = CFG.ceo34.stayH * H, id = 'pi' + t0.toString(36) + Math.floor(rand() * 1296).toString(36);
  E.pitch = E.pitch || {};
  E.pitch[id] = { id, biz: b.id, owner: key, host: to.colony.owner, planet: to.id, money, lockH, opens: t0 + fly, ends: t0 + fly + stay, ship: ship.id, done: null, ...(swap ? { swap: { n: Math.floor(Number(body.shares)), res: body.res, amt: Math.floor(Number(body.amt)), ...(fresh ? { fresh: 1 } : {}) } } : {}) };
  ship.mission = { type: 'ceo', pitch: id, from: ship.at, to: to.id, home: ship.at, fly, depart: t0, arrive: t0 + fly, leave: t0 + fly + stay, back: t0 + 2 * fly + stay };
  ceo.away = id;
  logTo(key, '💼', `${ceo.name}, the CEO of ${b.name}, left on ${ship.name} for ${to.colony.ownerName}’s colony ${to.name}. ${swap ? `The offer: ${Math.floor(Number(body.shares))} ${fresh ? 'unsold' : 'of your'} shares for ${amtText({ [body.res]: Math.floor(Number(body.amt)) })}` : `The pitch asks for ${amtText({ money })}`}${lockH ? `, locked for ${lockH} hours` : ''}.`);
  return null;
}
function ceoArrive(p, key, s, ms, target) {
  const q = (exch().pitch || {})[ms.pitch], b = q && exch().biz[q.biz];
  if (!q || !b || !target.colony || target.colony.owner !== q.host) { ms.leave = now(); ms.back = ms.leave + ms.fly; if (q) q.done = 'gone'; logTo(key, '💼', `${s.name} found nobody to pitch to at ${target.name}. The CEO is flying home.`); return; }
  q.opens = now(); q.ends = Math.min(q.ends, ms.leave);
  logTo(q.host, '💼', `${ceoOf(b).name}, the CEO of ${p.name}’s ${b.name}, has landed on ${target.name} with an investment offer. Click the CEO in your colony to see it. It is open for ${CFG.ceo34.stayH} hours.`, true);
  notify(q.host, 'civ', { kind: 'ceo', planet: target.id });
}
function ceoReturn(p, key, s, ms) {
  const E = exch(), q = (E.pitch || {})[ms.pitch], b = q && E.biz[q.biz];
  if (b && b.ceo && b.ceo.away === ms.pitch) b.ceo.away = null;
  if (q) { if (!q.done) logTo(key, '💼', `${b ? ceoOf(b).name : 'Your CEO'} is back home. Nobody took the pitch this time.`); delete E.pitch[ms.pitch]; }
}
function ceoRecall(key, biz) { // the owner calls the CEO home, on the way there or while the offer is open: nobody can take it any more
  const E = exch(), b = get(E.biz, biz); if (!b || b.owner !== key) return 'That isn’t your business.';
  const ceo = ceoOf(b), q = ceo.away && (E.pitch || {})[ceo.away], t = now(); if (!q) return `${ceo.name} is already home.`;
  if (q.done || q.ends <= t) return `${ceo.name} is already flying home.`;
  const ship = world.players[key].ships.find(x => x.id === q.ship), ms = ship && ship.mission, seen = q.opens <= t && ms && ms.arrived;
  q.done = 'recalled';
  if (ms && ms.pitch === q.id) {
    if (ms.arrived) { ms.leave = t; ms.back = t + ms.fly; } // still flying: it turns around where it is
    else { const out = Math.max(1000, t - ms.depart); ms.arrived = true; ms.arrive = t; ms.back = t + out; ms.leave = Math.min(t, ms.back - ms.fly); }
  } else ceo.away = null;
  logTo(key, '💼', `You called ${ceo.name} back. The offer for ${b.name} is off, and the CEO is flying home.`);
  if (seen) { logTo(q.host, '💼', `${world.players[key].name} took back the offer for ${b.name}. ${ceo.name} is flying home.`); notify(q.host, 'civ', { kind: 'ceogone', planet: q.planet }); }
  return null;
}
function pitchAnswer(key, id, yes) {
  const E = exch(), q = (E.pitch || {})[String(id || '')], t = now();
  if (!q || q.host !== key || q.done || !(q.opens <= t && q.ends > t)) return 'That offer isn’t open any more.';
  const b = E.biz[q.biz], o = world.players[q.owner], ship = o && o.ships.find(x => x.id === q.ship);
  const home = () => { if (ship && ship.mission && ship.mission.pitch === q.id) { ship.mission.leave = t; ship.mission.back = t + ship.mission.fly; } };
  if (!b || b.broke || !o) { q.done = 'gone'; home(); return 'That business can’t take Money right now.'; }
  if (!yes) { q.done = 'no'; home(); logTo(q.owner, '💼', `${world.players[key].name} turned down ${ceoOf(b).name}’s pitch for ${b.name}. The CEO is flying home.`); return null; }
  if (q.swap) { // shares from the owner's own pile, or the ones nobody holds yet (fresh), and the payment goes to the owner
    const w = q.swap, me = world.players[key], Y = exMe(me), Z = exMe(o), n = w.n * CFG.co37.unit, cost = { [w.res]: w.amt };
    if (!isCo(b) || b.owner !== q.owner || (w.fresh ? coLeft(b) < w.n : (Z.held[b.id] || 0) < n)) { q.done = 'gone'; home(); return w.fresh ? `Those shares of ${b.name} have been sold meanwhile. The CEO is flying home.` : `${o.name} doesn’t have those shares any more. The CEO is flying home.`; }
    if (heldIn(me, b.planet) + n * b.price > exCap(key, b.planet)) return `That passes your ${amtText({ money: exCap(key, b.planet) })} cap on ${exName(b.planet)}.`;
    if (!canPay(me.res, cost)) return `The offer costs ${amtText(cost)}.`;
    const worth = Math.round(n * b.price);
    pay(me.res, cost); gain(o.res, cost);
    if (!w.fresh) { Z.held[b.id] -= n; if (Z.low && Z.low[b.id] > Z.held[b.id]) Z.low[b.id] = Z.held[b.id]; if (!Z.held[b.id]) delete Z.held[b.id]; }
    Y.held[b.id] = (Y.held[b.id] || 0) + n; life(Y).put += w.res === 'money' ? w.amt : worth; life(Z).got += w.res === 'money' ? w.amt : worth; coNote(b, w.n);
    q.done = 'yes'; home();
    logTo(q.owner, '💼', `${me.name} took ${ceoOf(b).name}’s offer: ${w.n} ${w.fresh ? 'unsold' : 'of your'} ${b.name} shares for ${amtText(cost)}. The CEO is flying home.`, true);
    exNews(`💼 ${me.name} gets ${w.n} share${w.n === 1 ? '' : 's'} of ${b.name} (${b.tick}) from its CEO.`, 'good');
    return null;
  }
  const p = world.players[key], X = exMe(p), n = isCo(b) ? coFit(b, q.money) : Math.floor(q.money / b.price);
  if (isCo(b) && !coLeft(b)) return `All ${CFG.co37.shares} shares of ${b.name} are taken.`;
  if (n < 1) return 'The shares cost more than the pitch asks for.';
  const Q = mkQuote(b, b.planet, n, false);
  if (!canPay(p.res, { money: Q.money })) return `Backing ${b.name} costs ${amtText({ money: Q.money })}.`;
  pay(p.res, { money: Q.money }); Q.go(); life(X).put += Q.money; X.held[b.id] = (X.held[b.id] || 0) + n; if (isCo(b)) coNote(b, n / CFG.co37.unit); // a pitch may go past your usual cap on this colony
  X.pitch = X.pitch || {}; const was = pitchLive(X, b.id, t);
  X.pitch[b.id] = { n: (was ? was.n : 0) + n, until: t + CFG.ceo34.boostDays * 24 * H, lock: Math.max(was ? was.lock : 0, t + q.lockH * H) };
  q.done = 'yes'; home();
  logTo(q.owner, '💼', `${p.name} accepted ${ceoOf(b).name}’s pitch and put ${amtText({ money: Q.money })} into ${b.name}. For ${CFG.ceo34.boostDays} days their shares lift your takings 1.5 times as much. The CEO is flying home.`, true);
  exNews(`💼 ${p.name} backs ${b.name} (${b.tick}) after a visit from its CEO.`, 'good');
  return null;
}
function visitorsAt(pid, viewer) { // stage 34: tourists and CEOs who are on this colony right now
  const t = now(), E = exch(), out = [];
  for (const [k, p] of Object.entries(world.players)) for (const s of p.ships) {
    const ms = s.mission; if (!ms || ms.to !== pid || !ms.arrived || !(ms.leave > t)) continue;
    if (ms.type === 'tour') out.push({ kind: 'tour', id: s.id, from: p.name, n: ms.tourists });
    else if (ms.type === 'ceo') {
      const q = (E.pitch || {})[ms.pitch], b = q && E.biz[q.biz]; if (!b) continue;
      out.push({ kind: 'ceo', id: s.id, name: ceoOf(b).name, from: p.name, biz: b.name, tick: b.tick, bizKind: b.kind, lvl: b.lvl || 1, price: round(b.price * (isCo(b) ? CFG.co37.unit : 1), 2),
        ...(q.host === viewer && !q.done ? { pitch: { id: q.id, ...(q.swap ? { swap: q.swap } : {}), money: q.money, n: isCo(b) ? coFit(b, q.money) / CFG.co37.unit : Math.floor(q.money / b.price), lockH: q.lockH, ends: q.ends, boostDays: CFG.ceo34.boostDays, x: CFG.ceo34.backerX, ownerX: CFG.ceo34.ownerX } } : {}) });
    }
  }
  return out;
}
// ---------- stage 37: 100 shares in every player's business ----------
// X.held keeps counting the market's own small shares, co37.unit of them to one company share; only trades, pitches and the page speak in company shares.
const isCo = b => on(37) && !!b && !!b.owner;
const coUnits = () => CFG.co37.shares * CFG.co37.unit;
const coOut = b => Object.values(world.players).reduce((a, p) => a + ((p.ex && p.ex.held[b.id]) || 0), 0); // in players' hands
const coLeft = b => Math.max(0, Math.floor((coUnits() - coOut(b)) / CFG.co37.unit)); // company shares nobody holds yet
function coDay(b) { // what one company share pays a day
  const pl = world.planets[b.planet]; if (b.broke || !pl || !pl.colony) return 0;
  return CFG.co37.pool / CFG.co37.shares * (1 + CFG.co37.lvl * ((b.lvl || 1) - 1)) * (bizLow(b) ? CFG.bizLow31 : 1);
}
function coInit() { // once: old holdings become whole company shares, at most 100 in all. What doesn't fit is paid back at today's price
  const E = exch(); if (!on(37)) { delete E.co37; return 0; }
  if (E.co37) return 0; E.co37 = 1;
  const U = CFG.co37.unit;
  for (const b of Object.values(E.biz)) if (b.owner) {
    const f = Math.min(1, coUnits() / Math.max(1, coOut(b)));
    for (const [k, p] of Object.entries(world.players)) {
      const X = p.ex, n = X && X.held[b.id]; if (!n) continue;
      const keep = Math.floor(n * f / U + 1e-9) * U, money = Math.round((n - keep) * b.price);
      if (keep) X.held[b.id] = keep; else delete X.held[b.id];
      if (X.low && X.low[b.id] > keep) X.low[b.id] = keep;
      if (X.pitch && X.pitch[b.id]) { X.pitch[b.id].n = Math.min(keep, Math.floor(X.pitch[b.id].n / U) * U); if (!X.pitch[b.id].n) delete X.pitch[b.id]; }
      if (money > 0) { gain(p.res, { money }); life(X).got += money; }
      logTo(k, '🎩', `${b.name} now has ${CFG.co37.shares} shares in all. You hold ${keep / U}${money > 0 ? `, and got ${amtText({ money })} back for the rest` : ''}.`);
    }
  }
  return 1;
}
// a trade by somebody who isn't the owner: n company shares, under 0 when sold. It moves the price later (coMoves), never at once
function coNote(b, n) {
  const M = exch().mk, day = Math.round(24 / CFG.mkHours); if (!n || !M) return;
  if (!b.win) b.win = { end: M.d + day, n: 0 };
  b.win.n += n;
}
function coMoves(b, d) { // one market day: close the day's buying, then a step of every move that is on its way
  if (b.win && d >= b.win.end) {
    const n = Math.max(-CFG.co37.shares, Math.min(CFG.co37.shares, b.win.n)), size = CFG.co37.moves.findIndex(([top]) => Math.abs(n) <= top); delete b.win;
    if (n) {
      const steps = Math.round(CFG.co37.moves[size][1] * 24 / CFG.mkHours), total = 1 + CFG.co37.per * Math.abs(n);
      (b.moves = b.moves || []).push({ f: (n > 0 ? total : 1 / total) ** (1 / steps), left: steps, n, size });
    }
  }
  if (!b.moves) return;
  for (const v of b.moves) { v.left--; b.price *= v.f; b.base = Math.min(CFG.bizTop, b.base * v.f); }
  b.moves = b.moves.filter(v => v.left > 0); if (!b.moves.length) delete b.moves;
}
function coBuyBack(key, id, from, n) { // the owner can always take shares back from a player, for back x today's price. Nobody can refuse
  const E = exch(), b = get(E.biz, id), me = world.players[key], U = CFG.co37.unit; from = String(from || '').toLowerCase(); n = Math.floor(Number(n) || 0);
  if (!b || !isCo(b) || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  const p = from !== key && get(world.players, from), have = p && p.ex ? Math.floor((p.ex.held[id] || 0) / U) : 0;
  if (!have) return 'That player holds no shares in it.';
  if (n < 1 || n > have) return `Pick 1 to ${have} shares.`;
  const money = Math.ceil(n * U * b.price * CFG.co37.back); if (!canPay(me.res, { money })) return `Buying back ${n} share${n === 1 ? '' : 's'} costs ${amtText({ money })}.`;
  pay(me.res, { money }); gain(p.res, { money }); const X = p.ex, mine = exMe(me), left = X.held[id] - n * U;
  if (left) X.held[id] = left; else delete X.held[id];
  if (X.low && X.low[id] > left) X.low[id] = left;
  if (X.pitch && X.pitch[id]) { X.pitch[id].n = Math.min(left, X.pitch[id].n); if (!left) delete X.pitch[id]; }
  life(X).got += money; life(mine).put += money; mine.held[id] = (mine.held[id] || 0) + n * U;
  logTo(from, '🎩', `${me.name} bought back ${n} of your ${b.name} shares at ${CFG.co37.back} times the price. You got ${amtText({ money })}.`, true);
  logTo(key, '🎩', `You bought back ${n} ${b.name} share${n === 1 ? '' : 's'} from ${p.name} for ${amtText({ money })}.`);
  return null;
}
function coFit(b, money) { // the most of the market's shares, in whole company shares, that this Money buys and that are left
  const U = CFG.co37.unit; let n = Math.min(coLeft(b), Math.floor(money / b.price / U)) * U;
  while (n > 0 && mkQuote(b, b.planet, n, false).money > money) n -= U;
  return n;
}
const stakePerk = v => (on(31) ? stakeAt(CFG.stakePerk31, v) : CFG.perkPartner[CFG.bizTiers.filter(t => v >= t).length]);
const warFreeze = id => { const w = exch().war; return !!w && (w.a === id || w.b === id); };
function uniqTick(name, taken) { // 4 letters from the name; on a clash a number takes the end (ORI2 ... ORI9, OR10 ... OR99, O100 ...)
  const base = (name.replace(/[^A-Za-z]/g, '').toUpperCase() + 'XXXX').slice(0, 4);
  if (!taken.includes(base)) return base;
  for (let i = 2; i < 10000; i++) { const n = String(i), t = base.slice(0, 4 - n.length) + n; if (!taken.includes(t)) return t; }
  return base;
}
function exRaid(planetId, won) { const E = exch(); if (!bizIn(planetId).length) return; if (on(20)) return mkRaid(planetId, won); const r = E.raids[planetId] = E.raids[planetId] || [0, 0]; r[won ? 0 : 1]++; }
// ---------- business deals: takeovers, offers, bidding wars ----------
// E.offers = { id: { id, biz, from, money, at } } (the Money is held until answered); E.bw = { business id: { by, at, end, a, o } } (stakes)
const aiBiz = () => on(20) ? Object.values(exch().biz).filter(b => !b.owner) : [];
const bizFull = () => on(20) && !!exch().mk && !aiBiz().length; // every AI business has been taken over: buy one, or pay bizFoundX times
const bizCostNow = key => { // stage 24: your first business is cheap and each next one costs more
  const c = on(24) ? scaleAmt(CFG.bizCost24, CFG.bizCostX ** bizCount(key)) : CFG.bizCost;
  return bizFull() ? Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * CFG.bizFoundX])) : c;
};
const bizMinBid = b => Math.round(CFG.bizCost.money * Math.max(1, b.price / CFG.bizStart));
const bizCount = key => Object.values(exch().biz).filter(b => b.owner === key).length;
// stage 31: a player runs at most one business per colony, and opens one only in a Thriving colony or better. A business whose colony drops below Thriving keeps running, on less
const bizMineIn = (key, id) => Object.values(exch().biz).some(b => b.owner === key && b.planet === id);
const bizLow = b => { if (!on(31) || !b.owner) return false; const pl = world.planets[b.planet]; return !!(pl && pl.colony && derive(pl).tier < CFG.bizTier31); };
function bizNoRoom(key, id) { // why this colony of yours has no room for a new business of yours, or null
  const pl = world.planets[id]; if (!pl || !pl.colony) return 'Pick one of your colonies.';
  if (bizIn(id).length >= CFG.bizPerColony) return `A colony has room for ${CFG.bizPerColony} businesses.`;
  if (!on(31)) return null;
  if (bizMineIn(key, id)) return `You already run a business on ${pl.name}. You can run one business in each colony.`;
  const t = derive(pl).tier; if (t < CFG.bizTier31) return `A new business needs a ${CFG.tiers[CFG.bizTier31].name} colony (habitability ${CFG.tiers[CFG.bizTier31].min} or more). ${pl.name} is ${CFG.tiers[t].name}.`;
  return null;
}
const bizOneMsg = b => `You already run a business on ${exName(b.planet)}. You can run one business in each colony.`;
function bizClose(b) { const b0 = b.price; // an AI business is taken over: everybody holding its shares is paid out, its traders and fund cash out, it leaves its planet
  const E = exch(), M = E.mk, id = b.planet, L = bizIn(id), i = L.indexOf(b), c = M && M.c[id], ci = colIndex(id);
  // stage 24: the pay-out is what all those shares would fetch together, so nobody drives a price up just before a friend's takeover
  const P = Object.values(world.players).filter(p => p.ex), all = P.reduce((a, p) => a + (p.ex.held[b.id] || 0), 0), allC = ci === null ? 0 : P.reduce((a, p) => a + (p.ex.cs[id] || 0), 0); let fb = 1, fc = 1;
  if (on(24) && c) { if (all) { const Q = mkQuote(b, id, all, true); fb = Q.money / CFG.bizSell / (all * b.price); Q.go(); } if (allC) fc = mkQuote(null, id, allC, true).money / CFG.bizSell / (allC * ci); }
  const px = all && on(24) && c ? b0 : b.price;
  for (const [k, p] of Object.entries(world.players)) {
    const X = p.ex; if (!X) continue;
    const n = X.held[b.id] || 0, cs = ci !== null ? X.cs[id] || 0 : 0, got = Math.floor(n * px * Math.min(1, fb)) + Math.floor(cs * ci * Math.min(1, fc));
    delete X.held[b.id]; delete X.lock[b.id]; if (cs) delete X.cs[id];
    if (got) { gain(p.res, { money: got }); life(X).got += got; logTo(k, '🎩', `${b.name} was taken over and closed: your ${n ? `${n} shares` : ''}${n && cs ? ' and ' : ''}${cs ? `${cs} ${exName(id)} planet shares` : ''} were bought out for ${amtText({ money: got })}.`, true); }
  }
  if (c && i >= 0) {
    for (const t of M.T) if (t.c === id) { t.g = Math.round(t.g + (t.h[i] || 0) * b.price); t.R = Math.round(t.R + (t.r[i] || 0) * b.price); t.h.splice(i, 1); t.r.splice(i, 1); if (t.like >= t.h.length) t.like = 0; if (t.hate >= t.h.length) t.hate = -1; }
    c.cash = Math.round(c.cash + (c.sh[i] || 0) * b.price); c.sh.splice(i, 1);
    M.Q = M.Q.filter(q => !(q.c === id && q.i === i)).map(q => q.c === id && q.i > i ? { ...q, i: q.i - 1 } : q);
  }
  for (const [oid, o] of Object.entries(E.offers || {})) if (o.biz === b.id) bizOfferEnd(oid, true);
  delete E.biz[b.id];
  if (c && !bizIn(id).length) { delete M.c[id]; M.T = M.T.filter(t => t.c !== id); M.Q = M.Q.filter(q => q.c !== id); exNews(`🪐 ${exName(id)} has no businesses left and closes its market.`); }
}
function bizOfferEnd(oid, refund) {
  const E = exch(), o = E.offers[oid]; if (!o) return; delete E.offers[oid];
  const p = world.players[o.from]; if (refund && p) gain(p.res, { money: o.money });
}
function bizOffer(key, bizId, money) {
  const p = world.players[key], E = exch(), b = get(E.biz, bizId); money = Math.floor(Number(money) || 0);
  if (!bizFull()) return 'Players can buy each other’s businesses once every AI business has been taken over.';
  if (!b || !b.owner || b.owner === key) return 'Pick another player’s business.';
  if (bizCount(key) >= CFG.bizMax) return `You can run ${CFG.bizMax} businesses.`;
  if (on(31) && bizMineIn(key, b.planet)) return bizOneMsg(b);
  if (money < 1) return 'Offer some Money.';
  if (Object.values(E.offers = E.offers || {}).some(o => o.biz === b.id && o.from === key)) return 'You already have an offer on it: take that one back first.';
  if (!canPay(p.res, { money })) return `You don’t have ${amtText({ money })}.`;
  pay(p.res, { money });
  const id = 'o' + (++E.n); E.offers[id] = { id, biz: b.id, from: key, money, at: now() };
  logTo(b.owner, '💼', `${p.name} offers ${amtText({ money })} for ${b.name}. Answer on the Exchange (Business deals).`, true);
  return null;
}
function bizAnswer(key, oid, yes) {
  const E = exch(), o = (E.offers || {})[oid], b = o && E.biz[o.biz];
  if (!o || !b || b.owner !== key) return 'That offer is gone.';
  const buyer = world.players[o.from];
  if (!yes) { bizOfferEnd(oid, true); logTo(o.from, '💼', `${world.players[key].name} said no to your offer for ${b.name}. Your ${amtText({ money: o.money })} is back.`, true); return null; }
  if ((E.bw || {})[b.id]) return 'A bidding war is on for it: wait until it ends.';
  if (!buyer || bizCount(o.from) >= CFG.bizMax) { bizOfferEnd(oid, true); return `${buyer ? buyer.name : 'They'} already run${buyer ? 's' : ''} ${CFG.bizMax} businesses. The offer was taken back.`; }
  if (on(31) && bizMineIn(o.from, b.planet)) { bizOfferEnd(oid, true); return `${buyer.name} already runs a business on ${exName(b.planet)}, and a player can run one in each colony. The offer was taken back.`; }
  bizOfferEnd(oid, false); gain(world.players[key].res, { money: o.money });
  b.owner = o.from;
  for (const [id2, o2] of Object.entries(E.offers)) if (o2.biz === b.id && o2.from === o.from) bizOfferEnd(id2, true);
  exNews(`💼 ${buyer.name} buys ${b.name} (${b.tick}) from ${world.players[key].name}.`, 'good');
  logTo(o.from, '💼', `${world.players[key].name} accepted: ${b.name} is yours for ${amtText({ money: o.money })}.`, true);
  return null;
}
function bizOfferBack(key, oid) {
  const o = (exch().offers || {})[oid]; if (!o || o.from !== key) return 'That offer is gone.';
  bizOfferEnd(oid, true); return null;
}
function bizBid(key, bizId, money) { // start a bidding war, or add to your side of one
  const p = world.players[key], X = exMe(p), E = exch(), b = get(E.biz, bizId); money = Math.floor(Number(money) || 0);
  if (!b || !b.owner) return 'Pick another player’s business.';
  E.bw = E.bw || {}; const w = E.bw[b.id];
  if (w) {
    const side = w.by === key ? 'a' : b.owner === key ? 'o' : null;
    if (!side) return 'A bidding war is already on for it.';
    if (money < 1) return 'Put in some Money.';
    if (!canPay(p.res, { money })) return `You don’t have ${amtText({ money })}.`;
    pay(p.res, { money }); w[side] += money;
    logTo(side === 'a' ? b.owner : w.by, '⚔️', `${p.name} puts ${amtText({ money })} more into the bidding war for ${b.name}.`, true);
    return null;
  }
  if (!bizFull()) return 'Bidding wars open once every AI business has been taken over.';
  if (b.owner === key) return 'That’s already yours.';
  if (X.bwNext > now()) return `You can start another bidding war in ${Math.ceil((X.bwNext - now()) / H)} h.`;
  if (Object.values(E.bw).some(x => x.by === key)) return 'You already have a bidding war going.';
  if (bizCount(key) >= CFG.bizMax) return `You can run ${CFG.bizMax} businesses.`;
  if (on(31) && bizMineIn(key, b.planet)) return bizOneMsg(b);
  const min = bizMinBid(b); if (money < min) return `To start a bidding war for ${b.name} put in at least ${amtText({ money: min })}.`;
  if (!canPay(p.res, { money })) return `You don’t have ${amtText({ money })}.`;
  pay(p.res, { money }); E.bw[b.id] = { by: key, at: now(), end: now() + CFG.bizBidHours * H, a: money, o: 0 };
  exNews(`⚔️ HOSTILE TAKEOVER: ${p.name} starts a bidding war for ${b.name} (${b.tick}). ${world.players[b.owner].name} has ${CFG.bizBidHours} hours to hold on.`, 'war');
  logTo(b.owner, '⚔️', `${p.name} started a bidding war for ${b.name} with ${amtText({ money })}! To keep it, put in more than half of what they put in, within ${CFG.bizBidHours} hours (Exchange, Business deals).`, true);
  return null;
}
function bizDeals(t) { // offers run out, bidding wars end; how many things changed
  const E = exch(); let ch = 0;
  for (const [oid, o] of Object.entries(E.offers || {})) if (t - o.at >= CFG.bizOfferDays * 24 * H) { ch++; bizOfferEnd(oid, true); logTo(o.from, '💼', `Your offer ran out after ${CFG.bizOfferDays} days; the Money is back.`); }
  for (const [id, w] of Object.entries(E.bw || {})) {
    if (t < w.end) continue; delete E.bw[id]; ch++;
    const b = E.biz[id], A = world.players[w.by], O = b && world.players[b.owner];
    if (!b || !O) { if (A) gain(A.res, { money: w.a }); if (O) gain(O.res, { money: w.o }); continue; }
    const aWins = w.a >= CFG.bizBidMul * w.o, wk = aWins ? w.by : b.owner, lk = aWins ? b.owner : w.by, ws = aWins ? w.a : w.o, ls = aWins ? w.o : w.a, W = world.players[wk], Lp = world.players[lk];
    const back = Math.floor(ls * CFG.bizBidBack), co = isCo(b), n = co ? coFit(b, ws) : mkStake(b, ws); let spent = ws;
    if (co) { const Q = mkQuote(b, b.planet, n, false); spent = n ? Q.money : 0; if (n) Q.go(); if (W && ws > spent) gain(W.res, { money: ws - spent }); } // only what the shares cost: the rest comes back
    if (back && Lp) gain(Lp.res, { money: back });
    if (n && W) { const X = exMe(W); X.held[b.id] = (X.held[b.id] || 0) + n; life(X).put += spent; }
    if (aWins) b.owner = w.by;
    if (A) exMe(A).bwNext = t + CFG.bizBidCool * 24 * H;
    exNews(`⚔️ ${aWins ? `${A.name} wins the bidding war: ${b.name} (${b.tick}) is theirs.` : `${O.name} holds on to ${b.name} (${b.tick}).`}`, 'war');
    if (W) logTo(wk, '⚔️', `You won the bidding war for ${b.name}${aWins ? ': it’s yours now' : ''}. ${co ? `You got ${n / CFG.co37.unit} of its shares for ${amtText({ money: spent })}${ws > spent ? `, and ${amtText({ money: ws - spent })} back` : ''}.` : `Your ${amtText({ money: ws })} went into ${n} of its shares.`}`, true);
    if (Lp) logTo(lk, '⚔️', `You lost the bidding war for ${b.name}. You get half of your stake back: ${amtText({ money: back })}.`, true);
  }
  return ch;
}
function bizStart(key, planetId, name, kind, target) {
  const p = world.players[key], pl = world.planets[planetId], E = exch();
  if (!pl || !pl.colony || pl.colony.owner !== key) return 'Pick one of your colonies.';
  if (!BIZ_KINDS[kind]) return 'Pick a kind of business.';
  name = String(name || '').replace(/[^\w '&.-]/g, '').trim().slice(0, 24);
  if (name.length < 3) return 'Give it a name of 3 letters or more.';
  if (Object.values(E.biz).some(b => b.name.toLowerCase() === name.toLowerCase() && !(on(20) && !b.owner && b.id === String(target || '')))) return 'That name is taken.';
  const room = bizNoRoom(key, planetId); if (room) return room;
  if (Object.values(E.biz).filter(b => b.owner === key).length >= CFG.bizMax) return `You can run ${CFG.bizMax} businesses.`;
  const AI = aiBiz(), tgt = AI.length ? AI.find(b => b.id === String(target || '')) : null, cost = bizCostNow(key);
  if (AI.length && !tgt) return 'Pick the AI business your new one takes over.';
  if (!canPay(p.res, cost)) return `A business costs ${amtText(cost)}${bizFull() ? ` now: every AI business is taken, so a new one costs ${CFG.bizFoundX}×` : ''}.`;
  pay(p.res, cost);
  if (tgt) { exNews(`🦈 Hostile takeover: ${p.name} takes over ${tgt.name} (${tgt.tick}) on ${exName(tgt.planet)}. It closes, and its shareholders are paid out.`, 'war'); bizClose(tgt); }
  const id = 'z' + (++E.n), b = E.biz[id] = { id, owner: key, planet: planetId, name, kind, tick: uniqTick(name, Object.values(E.biz).map(x => x.tick)), price: CFG.bizStart, p0: CFG.bizStart, hist: [CFG.bizStart], next: (rand() * 2 - 1) * CFG.bizMove, mood: null, broke: null, made: E.day };
  if (on(24) && bizIn(planetId).length > 2) { const L = bizIn(planetId).filter(x => x !== b), was = L.reduce((a, x) => a + x.price, 0) / L.reduce((a, x) => a + x.p0, 0); if (was > 0) b.p0 = b.price / was; } // the planet ticker stays where it was
  if (on(20)) mkJoin(b);
  exNews(`🎩 New on the Exchange: ${b.name} (${b.tick}), a ${BIZ_KINDS[kind].name} on ${pl.name}, at ${b.price}.`, 'good');
  if (bizIn(planetId).length === 2) { const L = bizIn(planetId); pl.colony.exTick = uniqTick(pl.name, Object.values(world.planets).map(x => x.colony && x.colony.exTick).filter(Boolean)); exNews(`🎩 ${pl.name} now has its own planet ticker, ${pl.colony.exTick}, which follows ${L.map(z => z.name).join(' and ')}.`, 'good'); }
  logTo(key, '🎩', `You opened ${b.name} on ${pl.name}. It pays you about ${amtText({ money: on(24) ? bizTakes(b) : CFG.bizTake })} a day at its starting price.`);
  return null;
}
function exTrade(key, body) {
  const p = world.players[key], X = exMe(p), E = exch(), n = Math.max(1, Math.min(100000, Math.floor(Number(body.n) || 1))), sell = !!body.sell;
  if (on(20)) return mkTrade(key, body, n, sell);
  const b = body.biz ? E.biz[String(body.biz)] : null, col = body.col ? world.planets[String(body.col)] : null;
  if (!b && !(col && col.colony && colIndex(col.id) !== null)) return 'Pick a business or a planet ticker.';
  const id = b ? b.planet : col.id, price = b ? b.price : colIndex(id), have = b ? X.held[b.id] || 0 : X.cs[id] || 0;
  if (b && b.broke) return `${b.name} is bust: no trading until it is rescued.`;
  if (sell) {
    if (warFreeze(id)) return 'A price war is on there: nobody can sell until it ends.';
    if (b && X.lock[b.id] > E.day) return `You promised to stand by ${b.name}: no selling until day ${X.lock[b.id]}.`;
    if (have < n) return `You have ${have} of those shares.`;
    const got = Math.floor(n * price * sellRate(id));
    gain(p.res, { money: got });
    if (b) X.held[b.id] = have - n; else X.cs[id] = have - n;
  } else {
    const cost = Math.ceil(n * price * (b ? 1 - (CFG.bizTierOff[tierIn(p, b) - 1] || 0) : 1));
    if (!canPay(p.res, { money: cost })) return `${n} shares cost ${amtText({ money: cost })}.`;
    if (heldIn(p, id) + n * price > CFG.bizCap) return `That passes the ${amtText({ money: CFG.bizCap })} cap in one colony.`;
    pay(p.res, { money: cost });
    if (b) X.held[b.id] = have + n; else X.cs[id] = have + n;
  }
  if (X.traded !== E.day) { X.traded = E.day; X.savvy = Math.min(100, X.savvy + 1); }
  return null;
}
function exTruth(sv) { return CFG.bizTruth[CFG.bizSavvyTiers.filter(t => sv >= t).length]; }
function exTalk(key) { // one rumour from the spaceport bar about tomorrow's move
  const p = world.players[key], X = exMe(p), E = exch(), L = Object.values(E.biz).filter(b => !b.broke);
  if (X.talk[0] !== E.day) X.talk = [E.day, 0];
  if (X.talk[1] >= CFG.bizTalks) return { error: 'The bar has run dry of gossip today. Come back tomorrow.' };
  if (!L.length) return { error: 'Nobody has opened a business yet: there is nothing to gossip about.' };
  X.talk[1]++;
  if (on(20)) return mkTalk(X);
  const b = L[Math.floor(rand() * L.length)], pl = world.planets[b.planet], truth = rand() < exTruth(X.savvy), up = (b.next + (b.mood ? (b.mood.k === 'boom' ? 1 : -1) * (b.mood.k === 'boom' ? CFG.bizBoom[1] : CFG.bizBust[1]) : 0)) >= 0;
  const say = truth ? up : !up, size = Math.round(Math.abs(b.next) * 1000) / 10, sv = X.savvy;
  const text = sv < CFG.bizSavvyTiers[1] ? `Things look ${say ? 'bright' : 'grim'} on ${pl.name} tomorrow, if you ask me.`
    : sv < CFG.bizSavvyTiers[3] ? `${b.name} (${b.tick}) will ${say ? 'rise' : 'fall'} tomorrow. Mark my words.`
    : `${b.name} (${b.tick}) will ${say ? 'rise' : 'fall'} about ${Math.max(0.5, size)}% tomorrow.`;
  const r = { d: E.day, biz: b.id, up: say, truth, text, who: ['Old Zed', 'Pip the Docker', 'Captain Mira', 'A Zorbian trader', 'The barbot'][Math.floor(rand() * 5)], from: b.price };
  X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12);
  return { rumour: r };
}
function exRound(key) {
  const p = world.players[key], X = exMe(p), E = exch();
  if (X.round === E.day) return 'You already bought a round today.';
  if (!canPay(p.res, { money: CFG.bizRoundCost })) return `A round costs ${amtText({ money: CFG.bizRoundCost })}.`;
  pay(p.res, { money: CFG.bizRoundCost }); X.round = E.day; X.savvy = Math.min(100, X.savvy + CFG.bizRound);
  if (X.talk[0] === E.day) X.talk[1] = Math.max(0, X.talk[1] - 1);
  return null;
}
function exPaperBuy(key) {
  const p = world.players[key], X = exMe(p), E = exch();
  if (X.paper === E.day) return null;
  if (!canPay(p.res, { money: CFG.bizPaper })) return `Today's paper costs ${amtText({ money: CFG.bizPaper })}.`;
  pay(p.res, { money: CFG.bizPaper }); X.paper = E.day;
  return null;
}
function exPaper() { // The Orbit Ledger: yesterday's biggest moves, the lead story, and one name to watch
  const E = exch(), L = Object.values(E.biz).filter(b => !b.broke && b.hist.length > 1), ch = b => 100 * (b.price / b.hist[b.hist.length - 2] - 1);
  const mv = L.map(b => ({ name: b.name, tick: b.tick, ch: Math.round(ch(b) * 10) / 10 })).sort((x, y) => y.ch - x.ch);
  const today = E.feed.filter(f => f.d === E.day), lead = today.find(f => f.cls === 'war') || today.find(f => /BREAKING|bust/i.test(f.text)) || today.find(f => /Boom|Bust/.test(f.text)) || today[0];
  const soon = on(20) && E.mk.Q.filter(q => q.i >= 0).sort((x, y) => x.d - y.d)[0], watch = on(20) ? soon && bizIn(soon.c)[soon.i] : L.slice().sort((x, y) => Math.abs(y.next) - Math.abs(x.next))[0];
  return { day: E.day, lead: lead ? lead.text : 'A quiet day on the Galaxy Exchange.', up: mv.slice(0, 3).filter(m => m.ch > 0), down: mv.slice(-3).reverse().filter(m => m.ch < 0), watch: watch ? `${watch.name} (${watch.tick}) is set for a big day ${on(20) ? 'soon' : 'tomorrow'}.` : null };
}
function exRescue(key, id) {
  const p = world.players[key], X = exMe(p), E = exch(), b = E.biz[id];
  if (!b || !b.broke) return 'Only a business that went bust can be rescued.';
  if (b.broke.rescue) return `${world.players[b.broke.rescue.by].name} is already sending help.`;
  if (!canPay(p.res, CFG.bizRescue)) return `A rescue costs ${amtText(CFG.bizRescue)}.`;
  pay(p.res, CFG.bizRescue);
  b.broke.rescue = { by: key, lands: E.day + CFG.bizRescueDays };
  X.dbl = E.day + CFG.bizRescueBonus; X.lock[id] = E.day + CFG.bizRescueLock;
  exNews(`🚀 ${p.name} sends help to ${b.name}. It lands in ${CFG.bizRescueDays} days.`, 'good');
  logTo(key, '🚀', `Help for ${b.name} lands in ${CFG.bizRescueDays} days. Your dividends are doubled for ${CFG.bizRescueBonus} days, and you can't sell ${b.name} shares for ${CFG.bizRescueLock} days.`);
  return null;
}
function warBack(w, side) { // what one side's backers add to its chest: a tenth of their shares in that colony each, the side's total at most half a chest
  let v = 0; for (const [k, s] of Object.entries(w.back)) if (s === side && world.players[k]) v += heldIn(world.players[k], side) / 10;
  return Math.min(CFG.bizWarChest / 2, v);
}
function warOdds(w) { // the chance side a wins today's contest
  const a = warBack(w, w.a), b = warBack(w, w.b), C = CFG.bizWarChest, r = side => CFG.bizRally * Math.max(0, ...Object.entries(w.rally || {}).filter(([k]) => w.back[k] === side).map(([, v]) => v));
  return Math.max(0.05, Math.min(0.95, (C + a) / (2 * C + a + b) + r(w.a) - r(w.b)));
}
function exSettle() { // one day on the Exchange
  const E = exch(), d = ++E.day, L = Object.values(E.biz), held = new Set();
  for (const b of L) {
    if (b.broke) {
      held.add(b);
      const r = b.broke.rescue;
      if (r && d >= r.lands) { b.broke = null; b.price = CFG.bizRescuePrice; exNews(`✅ Help lands: ${b.name} trades again at ${b.price}.`, 'good'); }
      else if (!r && d - b.broke.day >= CFG.bizSelfDays) { b.broke = null; b.price = CFG.bizSelfPrice; exNews(`✅ ${b.name} pulled through on its own and trades again at ${b.price}.`, 'good'); }
      b.hist.push(b.price); b.hist.length > 15 && b.hist.shift();
      continue;
    }
    if (on(20)) continue; // the living market moves prices by itself
    const [w, l] = E.raids[b.planet] || [0, 0];
    let m = b.next + w * CFG.bizRaidWin - l * CFG.bizRaidLoss;
    if (b.mood) { m += b.mood.k === 'boom' ? CFG.bizBoom[1] : -CFG.bizBust[1]; if (--b.mood.left <= 0) b.mood = null; }
    b.price = clampP(b.price * (1 + m));
    b.next = (rand() * 2 - 1) * CFG.bizMove;
  }
  E.raids = {};
  const w = E.war;
  if (w) { // today's contest
    const oa = warOdds(w), aWins = rand() < oa, win = aWins ? w.a : w.b, lose = aWins ? w.b : w.a;
    for (const b of bizIn(win)) if (!b.broke) b.price = clampP(b.price * (1 + CFG.bizWarWin));
    for (const b of bizIn(lose)) if (!b.broke) b.price = clampP(b.price * (1 - CFG.bizWarLose));
    w.won.push(win); w.left--; w.rally = {};
    exNews(`⚔️ Price war, day ${w.won.length}: ${world.planets[win].name} beats ${world.planets[lose].name} (its odds were ${Math.round(100 * (aWins ? oa : 1 - oa))}%).`, 'war');
    if (w.left <= 0) { E.war = null; E.warNext = d + CFG.bizWarEvery; exNews('⚔️ The price war is over. Shares there can be sold again.', 'war'); }
  }
  for (const b of L) if (!b.broke && !held.has(b)) {
    if (b.price <= CFG.bizBroke) { b.broke = { day: d, rescue: null }; b.mood = null; exNews(`💥 BREAKING: ${b.name} (${b.tick}) has gone bust. Anyone can send help to rescue it.`, 'bad'); }
    else if (on(20)) mkTake(b);
    else { const o = world.players[b.owner]; if (o) gain(o.res, { money: Math.round(CFG.bizTake * b.price / 100) }); }
    b.hist.push(b.price); b.hist.length > 15 && b.hist.shift();
  }
  for (const id of new Set(L.map(b => b.planet))) { // booms and busts start tomorrow, so rumours and the paper can hear of them
    if (on(20)) break;
    const B = bizIn(id).filter(b => !b.broke && !b.mood); if (!B.length) continue;
    const pl = world.planets[id], r = rand();
    if (r < CFG.bizBoom[0]) { for (const b of B) b.mood = { k: 'boom', left: CFG.bizBoom[2] }; exNews(`🚀 Boom on ${pl.name}: everyone wants in.`, 'good'); }
    else if (r < CFG.bizBoom[0] + CFG.bizBust[0]) { for (const b of B) b.mood = { k: 'bust', left: CFG.bizBust[2] }; exNews(`🚨 Panic on ${pl.name}: everyone is selling.`, 'bad'); }
  }
  for (const [k, p] of Object.entries(world.players)) {
    const X = p.ex; if (!X) continue;
    for (const r of X.rum) if (r.due === undefined && r.md === undefined && r.d < d) { const b = E.biz[r.biz]; r.due = d; r.right = !!b && (b.price >= r.from) === r.up; }
    if (d % CFG.bizDividendDays) { if (on(24)) X.low = { ...X.held }; continue; }
    let v = 0; for (const [id, n] of Object.entries(X.held)) { const b = E.biz[id]; if (b && !b.broke && n > 0 && !isCo(b)) v += heldDay(X, id) * payPrice(b); }
    let div = Math.floor(v * CFG.bizDividend * (X.dbl >= d ? 2 : 1));
    if (div >= 1) { gain(p.res, { money: div }); if (on(20)) life(X).pay += div; logTo(k, '🪙', `Dividends from the Galaxy Exchange: ${amtText({ money: div })}${X.dbl >= d ? ' (doubled for your rescue)' : ''}.`); }
    if (on(24)) X.low = { ...X.held };
  }
  if (on(32)) upkeepDay(exAt(d));
  if (!E.war && d >= E.warNext) { // the two biggest colony tickers clash
    const C = Object.values(world.planets).filter(pl => pl.colony && colIndex(pl.id) !== null).map(pl => [pl.id, bizIn(pl.id).reduce((a, b) => a + b.price, 0)]).sort((x, y) => y[1] - x[1]);
    if (C.length >= 2) { const [a, b] = [C[0][0], C[1][0]]; E.war = { a, b, left: CFG.bizWarDays, won: [], back: {}, rally: {}, start: d }; exNews(`⚔️ PRICE WAR: ${world.planets[a].name} and ${world.planets[b].name} go head to head for ${CFG.bizWarDays} days. Pick a side; nobody can sell shares there until it ends.`, 'war'); }
    else E.warNext = d + 1;
  }
}
// stage 32: every building level above 5 costs Money each day. Paid in full, or none of it: then those buildings work at level 5 until a payday is paid
function upkeepDay(t) {
  for (const [k, p] of Object.entries(world.players)) {
    const cols = p.colonies.map(id => world.planets[id]).filter(pl => pl && pl.colony && pl.colony.owner === k);
    const due = cols.reduce((a, pl) => a + upkeepOf(pl.colony), 0);
    if (!due) continue;
    for (const pl of cols) settle(pl, Math.min(t, now())); // up to now at the old working levels
    const paid = (p.res.money || 0) >= due, was = cols.some(pl => pl.colony.buildings.some(b => b.lapse));
    if (paid) pay(p.res, { money: due });
    for (const pl of cols) for (const b of pl.colony.buildings) if (b.level > CFG.maxLevel) { if (paid) delete b.lapse; else b.lapse = true; }
    p.upkeep = { due, paid, d: exch().day };
    if (!paid) logTo(k, '🏚️', `You couldn’t pay today’s upkeep of ${amtText({ money: due })} for your buildings above level ${CFG.maxLevel}, so they work at level ${CFG.maxLevel} until a day it is paid.`);
    else if (was) logTo(k, '🏗️', `Upkeep paid (${amtText({ money: due })}): your buildings above level ${CFG.maxLevel} work at full strength again.`);
  }
}
function exTick(t) {
  if (!on(17) || !since(17)) return false;
  const E = exch(), to = exDay(t); let n = 0, m = 0;
  if (on(20)) mkInit(t);
  if (on(20)) m += coInit();
  while (E.day < to && n++ < 60) { if (on(20)) m += mkCatchUp(exAt(E.day + 1)); exSettle(); }
  if (E.day < to) E.day = to;
  if (on(20)) m += mkCatchUp(t);
  const dl = on(20) ? bizDeals(t) : 0;
  return n + m + dl > 0;
}
// ---------- the living market (stage 20) ----------
// world.exch.mk = { d: market day, c: { planet: city }, T: [traders], Q: [planned news] }. Prices sit on the businesses themselves:
// b.base = its usual price, b.h = its last closes, b.flow = shares bought minus sold today, b.lvl = its level.
// A city: { w: how wild, bad: in a panic, since, calm, ral: { end, peak, ups }, lastR, hang, step, ev, cash, sh: the fund's shares }.
// A trader: { c: planet, st: style, d: how eager, s: start purse, g: cash, R: savings, like, hate, out: pulled out, h / r: shares bought with each }.
// Every market day has its own dice (from the galaxy's seed), so catching up late gives the same prices as being there.
const MK_STYLES = ['momentum', 'value', 'loyal', 'spite', 'omens', 'show-off'];
const MK_NEWS = { cantina: ['a famous band books the season', 'a health scare empties the tables'], yard: ['it wins a fleet contract', 'a dry dock fire stops work'], lab: ['a new serum sells out', 'a bad batch is recalled'],
  post: ['it opens a new trade route', 'a convoy goes missing'], mine: ['a rich vein turns up', 'a shaft collapses'] };
const MK_PORT_BIZ = [[['The Soft Landing', 'SOFT', 'cantina'], ['Haven Drydock', 'DOCK', 'yard'], ['Clearwater Labs', 'CLRW', 'lab'], ['Harbor Exchange Co.', 'HARB', 'post'], ['Bluevein Mining', 'BLUV', 'mine']],
  [['The Ember Cup', 'EMBR', 'cantina'], ['Slagworks', 'SLAG', 'yard'], ['Brightcoil Supply', 'COIL', 'lab'], ['Cinder Freight', 'FRGT', 'post']],
  [['Last Light Salvage', 'LAST', 'yard'], ['Oddity Labs', 'ODDT', 'lab'], ['Rimrunner Post', 'RIMR', 'post'], ['Deep Frost Mining', 'FRST', 'mine']]];
const mkMs = () => CFG.mkHours * H, mkAt = d => since(20) + d * mkMs(), mkDay = t => Math.floor((t - since(20)) / mkMs());
const mkPort = id => CFG.mkPorts.find(p => p[0] === id);
const exName = id => { const p = mkPort(id); return p ? p[1] : world.planets[id] ? world.planets[id].name : '?'; };
const life = X => X.life = X.life || { put: 0, got: 0, pay: 0 }; // Money put into shares, got for them, and paid by them since stage 20
const mkPct = m => `${m >= 1 ? 'up' : 'down'} ${Math.round(Math.abs(m - 1) * 100)}%`;
const mkUsual = b => b.h.slice(-31).reduce((a, x) => a + x, 0) / Math.min(31, b.h.length);
function mkDice(n) { return rng(((world.seed | 0) ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0); }
function mkCity(id, w) { // a planet joins the market, with its own traders and a fund
  const M = exch().mk, L = bizIn(id), r = mkDice(hashId(id)), c = M.c[id] = { w, bad: 0, since: 0, calm: -99, ral: null, lastR: -99, hang: 0, step: 1, ev: -9, cash: CFG.mkFund[w] / 2, sh: [] };
  for (const b of L) { b.base = b.base || b.price; b.h = b.h || [b.price]; b.flow = 0; }
  for (let i = 0; i < CFG.mkTraders; i++) {
    const s = Math.round(CFG.mkPurse[0] * (CFG.mkPurse[1] / CFG.mkPurse[0]) ** r()), like = Math.floor(r() * L.length);
    const t = { c: id, st: i % 6, d: round(0.2 + 0.7 * r(), 2), s, g: Math.round(s * 0.6), R: Math.round(s * 0.6), like, hate: L.length > 2 ? (like + 1) % L.length : -1, out: 0, h: L.map(() => 0), r: L.map(() => 0) };
    t.h[like] = Math.floor(s * 0.4 / L[like].price); M.T.push(t);
  }
  c.sh = L.map(b => Math.floor(c.cash / L.length / b.price));
}
function hashId(id) { let h = 7; for (const x of id) h = Math.imul(h, 31) + x.charCodeAt(0) | 0; return h; }
function mkJoin(b) { // a new business on a colony: its planet joins, or its traders get one more to trade
  const M = exch().mk, c = M.c[b.planet]; if (!c) return mkCity(b.planet, 1);
  b.base = b.price; b.h = [b.price]; b.flow = 0; c.sh.push(0);
  for (const t of M.T) if (t.c === b.planet) { t.h.push(0); t.r.push(0); }
}
function mkInit(t) {
  const E = exch(); if (E.mk) return;
  E.mk = { d: Math.max(0, mkDay(t)), c: {}, T: [], Q: [] };
  for (const b of Object.values(E.biz)) b.mood = null;
  for (const id of new Set(Object.values(E.biz).map(b => b.planet))) mkCity(id, 1);
  CFG.mkPorts.forEach(([id], w) => {
    MK_PORT_BIZ[w].forEach(([name, tick, kind], i) => { const k = id + i; E.biz[k] = { id: k, owner: null, planet: id, name, kind, tick: uniqTick(tick, Object.values(E.biz).map(x => x.tick)), price: CFG.bizStart, p0: CFG.bizStart, hist: [CFG.bizStart], next: 0, mood: null, broke: null, made: E.day }; });
    mkCity(id, w);
  });
  for (const p of Object.values(world.players)) if (p.ex) { const X = p.ex; let v = 0; for (const [id, n] of Object.entries(X.held)) if (E.biz[id]) v += n * E.biz[id].price; for (const [id, n] of Object.entries(X.cs)) v += n * (colIndex(id) || 0); life(X).put = Math.round(v); }
  exNews(`🪐 The Galaxy Exchange opens its trading planets: ${CFG.mkPorts.map(p => p[1]).join(', ')}. Traders there buy and sell day and night.`, 'good');
}
function mkCatchUp(t) {
  const M = exch().mk, to = mkDay(t); let n = 0;
  if (to - M.d > CFG.mkCatch) { const skip = to - M.d - CFG.mkCatch; M.d += skip; for (const q of M.Q) q.d += skip; for (const c of Object.values(M.c)) { c.since += skip; c.calm += skip; c.lastR += skip; if (c.ral) c.ral.end += skip; } }
  while (M.d < to) { mkStep(); n++; }
  return n;
}
function mkMove(b, w, q, k = 1) { // q shares bought (or sold, under 0) move the price
  if (!q || b.broke) return;
  b.price = Math.max(CFG.bizMin, Math.min(CFG.bizTop, b.price * Math.max(0.7, Math.min(1.3, 1 + k * CFG.mkImpact[w] * q / (1 + b.price / 100))))); b.flow += q;
}
function mkStep() { // one market day: wobble, news, traders, panics and rallies, the fund, the crowd
  const E = exch(), M = E.mk, d = ++M.d, r = mkDice(d), ru = (a, b) => a + r() * (b - a), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[Math.floor(r() * a.length)], fee = CFG.bizSell;
  const L = {}, T = {}, ids = Object.keys(M.c); for (const id of ids) { L[id] = []; T[id] = []; }
  for (const b of Object.values(E.biz)) if (L[b.planet]) { b.flow = 0; L[b.planet].push(b); }
  for (const t of M.T) T[t.c].push(t);
  const buy = (t, i, money, cash, sh) => { const b = L[t.c][i]; if (b.broke) return; const q = Math.floor(Math.min(t[cash], money) / b.price); if (q > 0) { t[cash] = Math.round(t[cash] - q * b.price); t[sh][i] += q; mkMove(b, M.c[t.c].w, q); } };
  const sell = (t, i, n, cash, sh) => { const b = L[t.c][i], q = Math.min(Math.floor(n), t[sh][i]); if (q > 0 && !b.broke) { t[sh][i] -= q; t[cash] = Math.round(t[cash] + q * b.price * fee); mkMove(b, M.c[t.c].w, -q); } };
  const idx = (id, back = 0) => { let a = 0; for (const b of L[id]) a += (back ? b.h[Math.max(0, b.h.length - back)] : b.price) / b.p0; return 100 * a / L[id].length; };
  const jump = (b, m) => { if (!b.broke) b.price = Math.max(CFG.bizMin, Math.min(CFG.bizTop, b.price * m)); };
  const panic = id => { const c = M.c[id]; c.bad = 1; c.since = d; c.ral = null; exNews(`🚨 Panic on ${exName(id)}: traders pull their Money out.`, 'bad'); for (const t of T[id]) { t.out = 1; L[id].forEach((_, i) => sell(t, i, t.r[i], 'R', 'r')); } };
  const bad = (b, m) => { // bad news for one business: the same kind on other planets picks up the trade
    const g = Math.min(CFG.mkRivalMax, (1 - m) * CFG.mkRival), out = [];
    for (const id of ids) if (id !== b.planet) { const S = L[id].filter(x => x.kind === b.kind && !x.broke); for (const x of S) { jump(x, 1 + g / S.length); out.push(x.name); } }
    return out.length ? ` Rivals gain: ${out.slice(0, 3).join(', ')}.` : '';
  };
  for (const id of ids) { const c = M.c[id]; for (const b of L[id]) { if (b.base < CFG.mkGrowTop) b.base *= 1 + CFG.mkGrow; if (b.broke) continue; b.price *= 1 + ru(-1, 1) * CFG.mkNoise[c.w]; b.price += (b.base - b.price) * CFG.mkPull; if (isCo(b)) coMoves(b, d); } }
  // news is fixed days ahead; insiders trade on it early, so a price creeps before the headline
  for (const id of ids) if (r() < CFG.mkStory[M.c[id].w]) { const wide = r() < CFG.mkWide && L[id].length > 1; M.Q.push({ d: d + CFG.mkLead, c: id, i: wide ? -1 : ri(0, L[id].length - 1), m: pick(wide ? CFG.mkWideMoves : CFG.mkMoves) }); }
  for (const q of M.Q) if (q.i >= 0 && d < q.d && d >= q.d - CFG.mkInsiders) for (const t of T[q.c]) if (r() < CFG.mkInsShare) { if (q.m > 1) buy(t, q.i, t.g * 0.15, 'g', 'h'); else { sell(t, q.i, t.h[q.i] * 0.45, 'g', 'h'); sell(t, q.i, t.r[q.i] * 0.45, 'R', 'r'); } }
  for (const q of M.Q) if (q.d === d) {
    if (q.i < 0) { for (const b of L[q.c]) jump(b, q.m); exNews(`${q.m > 1 ? '🟢' : '🚩'} ${q.m > 1 ? 'Good' : 'Bad'} news across ${exName(q.c)}: every business is ${mkPct(q.m)}.`, q.m > 1 ? 'good' : 'bad'); }
    else { const b = L[q.c][q.i]; if (b.broke) continue; jump(b, q.m); exNews(`${q.m > 1 ? '🟢' : '🚩'} ${b.name} (${b.tick}): ${(MK_NEWS[b.kind] || MK_NEWS.post)[q.m > 1 ? 0 : 1]}, ${mkPct(q.m)}.${q.m < 1 ? bad(b, q.m) : ''}`, q.m > 1 ? 'good' : 'bad'); }
  }
  M.Q = M.Q.filter(q => q.d > d);
  for (const id of ids) if (r() < CFG.mkShock[M.c[id].w] && r() < Math.min(1, L[id].length / 3)) { // big frontier news: the whole planet stampedes
    const i = ri(0, L[id].length - 1), b = L[id][i], up = r() < 0.65, big = r() < 0.15, m = up ? 1 + (big ? ru(0.35, 0.5) : ru(0.1, 0.25)) : 1 - (big ? ru(0.4, 0.55) : ru(0.18, 0.33)); if (b.broke) continue;
    jump(b, m); exNews(`${up ? '🚀' : '💥'} BREAKING: ${b.name} (${b.tick}): ${(MK_NEWS[b.kind] || MK_NEWS.post)[up ? 0 : 1]}, ${mkPct(m)} at once.${up ? '' : bad(b, m)}`, up ? 'good' : 'bad');
    for (const t of T[id]) if (r() < 0.6) { if (up) { buy(t, i, t.R * ru(0.2, 0.6), 'R', 'r'); buy(t, i, t.g * 0.3, 'g', 'h'); } else { const f = ru(0.5, 1); sell(t, i, t.r[i] * f, 'R', 'r'); sell(t, i, t.h[i] * f, 'g', 'h'); } }
  }
  for (const t of M.T) { // every trader follows their own style
    const B = L[t.c], wage = t.s / 100; if (t.g < t.s * 3) t.g = Math.round(t.g + wage);
    let save = t.R; B.forEach((b, i) => { save += t.r[i] * b.price; }); if (save < t.s * 1.5) t.R = Math.round(t.R + wage * 2);
    if (r() >= 0.15 + t.d * 0.6) continue;
    let best = -1e3, worst = 1e3, bi = -1, si = -1; const st = MK_STYLES[t.st];
    B.forEach((b, i) => {
      if (b.broke) return;
      const ratio = b.price / b.base, week = (b.price / b.h[Math.max(0, b.h.length - 8)] - 1) * 100; let x, y;
      if (st === 'momentum') x = y = week; else if (st === 'value') x = y = (1 - ratio) * 100;
      else if (st === 'loyal') { x = (1 - ratio) * 50 + (i === t.like ? 15 : 0); y = 50 - (ratio - 1) * 100; }
      else if (st === 'show-off') { x = b.price / 10; y = ru(-20, 40); } else if (st === 'omens') { x = ru(-20, 20); y = ru(-20, 20); }
      else { x = (1 - ratio) * 40 + (i === t.like ? 20 : 0); y = 10; if (i === t.hate) x = y = -1e3; }
      if (x > best) { best = x; bi = i; } if (t.h[i] > 0 && y < worst) { worst = y; si = i; }
    });
    const out = si >= 0 && (st === 'momentum' ? worst < -4 : st === 'value' ? worst < -8 : st === 'loyal' ? worst < 35 : st === 'spite' ? worst < -500 || r() < 0.15 : worst < 0 && r() < 0.5);
    if (out) sell(t, si, t.h[si] / 3 + 1, 'g', 'h');
    else if (bi >= 0 && (st === 'momentum' ? best > 3 : st === 'value' ? best > 6 : st === 'loyal' ? best > 10 : st === 'omens' ? best > 5 : st === 'spite' ? best > 12 : t.g > t.s / 2)) buy(t, bi, t.g * ru(0.1, 0.3), 'g', 'h');
  }
  for (const id of ids) {
    const c = M.c[id], B = L[id], R = T[id], i0 = idx(id), was = idx(id, 7), old = B[0].h.length >= 7;
    if (c.hang > 0) { c.hang--; for (const b of B) jump(b, 1 / c.step); }
    if (c.bad) { if (d - c.since >= 7 && r() < 0.1 * (d - c.since - 6)) { c.bad = 0; c.calm = d; exNews(`✨ Confidence returns to ${exName(id)}.`, 'good'); if (r() < CFG.mkRelief) c.ev = d; } }
    else if (old && !c.ral && c.hang <= 0 && d - c.calm >= CFG.mkCool && i0 < was * (1 - CFG.mkPanic[c.w])) panic(id);
    if (!c.bad) for (const t of R) if (t.out && r() < 0.15) t.out = 0;
    if (c.ral) {
      c.ral.peak = Math.max(c.ral.peak, i0);
      if (d >= c.ral.end || i0 < c.ral.peak * 0.9) { c.hang = CFG.mkHang; c.step = round((1 + CFG.mkRallyMove) ** (c.ral.ups * CFG.mkGive / CFG.mkHang), 6); c.ral = null; c.lastR = d; exNews(`🪐 The rally on ${exName(id)} is over. Prices cool off.`); for (const t of R) if (r() < 0.5) B.forEach((_, i) => sell(t, i, t.r[i] * 0.2, 'R', 'r')); }
      else { c.ral.ups++; for (const b of B) jump(b, 1 + CFG.mkRallyMove); for (const t of R) if (!t.out) B.forEach((_, i) => buy(t, i, t.R * 0.15 / B.length, 'R', 'r')); }
    } else if (!c.bad && c.hang <= 0 && old && d - c.lastR >= CFG.mkCool && (i0 > was * (1 + CFG.mkRally[c.w]) || c.ev >= d - 1)) {
      c.ral = { end: d + ri(...CFG.mkRallyDays), peak: i0, ups: 0 }; exNews(`🚀 Rally on ${exName(id)}: everyone wants in.`, 'good');
      for (const t of R) if (!t.out) B.forEach((_, i) => { buy(t, i, t.R * 0.35 / B.length, 'R', 'r'); buy(t, i, t.g * 0.2 / B.length, 'g', 'h'); });
    }
    let v = 0; B.forEach((b, i) => { v += c.sh[i] * b.price; }); c.cash += (c.cash + v) * 0.01 / 7; // the planet's fund leans in when prices are high, out when they're low
    const norm = B.reduce((a, b) => a + b.price / b.base, 0) / B.length, part = c.bad ? 0 : c.ral ? 0.75 : norm >= 1.04 ? 0.75 : norm < 0.97 ? 0.25 : 0.5, gap = (part * (c.cash + v) - v) * (c.bad ? 0.5 : 0.2) / B.length;
    B.forEach((b, i) => { if (b.broke) return; const q = gap > 0 ? Math.floor(Math.min(gap, c.cash) / b.price) : -Math.min(c.sh[i], Math.floor(-gap / b.price)); if (q) { c.sh[i] += q; c.cash -= q * b.price * (q < 0 ? fee : 1); mkMove(b, c.w, q); } });
    c.cash = Math.round(c.cash);
    const fl = B.map(b => b.flow), thr = c.ral ? 5 : 20; // the crowd follows big buying and selling
    for (const t of R) { if (t.out) continue; if (t.R > 500 && !c.bad) buy(t, r() < 0.5 ? t.like : ri(0, B.length - 1), t.R * 0.05, 'R', 'r'); fl.forEach((x, i) => { if (x >= thr) buy(t, i, t.R * Math.min(0.3, x / 600), 'R', 'r'); else if (x <= -thr) sell(t, i, t.r[i] * Math.min(0.3, -x / 600), 'R', 'r'); }); }
    for (const b of B) { b.price = clampP(b.price); b.base = round(b.base, 3); b.h.push(b.price); if (b.h.length > 43) b.h.shift(); }
  }
  for (const [k, p] of Object.entries(world.players)) if (p.ex) {
    for (const x of p.ex.rum) if (x.md !== undefined && x.due === undefined && x.md <= d) { x.due = E.day; x.right = x.truth; }
  }
}
function mkRaid(id, won) { // a raid on a colony moves its businesses at once
  const m = won ? 1 + CFG.bizRaidWin : 1 - CFG.bizRaidLoss;
  for (const b of bizIn(id)) if (!b.broke) b.price = clampP(b.price * m);
  if (!won) exNews(`🚩 Raiders hit ${exName(id)}: its businesses are ${mkPct(m)}.`, 'bad');
}
const exCap = (key, id) => { // Money's worth of shares one player can hold on a planet
  const P = CFG.mkPorts.findIndex(p => p[0] === id); if (P >= 0) return CFG.mkPortCap[P];
  const pl = world.planets[id]; if (!pl || !pl.colony) return CFG.mkCap[0];
  return Math.round(CFG.mkCap[derive(pl).tier] * Math.max(1, ...bizIn(id).map(b => b.lvl || 1)) ** 0.5 * (pl.colony.owner === key ? (on(24) ? CFG.capOwn24 : CFG.mkCapOwn) : on(24) ? CFG.capFriend24 : 1));
};
const ownCap = b => { const pl = world.planets[b.planet]; return Math.round(CFG.mkCap[pl && pl.colony ? derive(pl).tier : 0] * CFG.capOwn24); }; // stage 24: shares in your own business, wherever it stands
// Stage 24: the price slides along one curve however a trade is cut up. With the old step rule (at most 30% a trade) buying in bits and selling in one go was endless Money
const mkSlope = w => CFG.mkPlayer * CFG.mkImpact[w];
function mkSlide(p0, kq) { // price after a trade; kq = slope x shares, under 0 when selling: ln(p1 / p0) + (p1 - p0) / 100 = kq
  const f = p => Math.log(p / p0) + (p - p0) / 100; if (kq >= f(CFG.bizTop)) return CFG.bizTop; if (kq <= f(CFG.bizMin)) return CFG.bizMin;
  let p = p0; for (let i = 0; i < 40; i++) { const d = (f(p) - kq) / (1 / p + 0.01); p = Math.max(CFG.bizMin, Math.min(CFG.bizTop, p - d)); if (Math.abs(d) < 1e-9) break; } return p;
}
function mkWorth(p0, k, q) { // [Money for q shares, the price after]; past the lowest and highest price the rest trades at that price
  const p1 = mkSlide(p0, k * q), used = (Math.log(p1 / p0) + (p1 - p0) / 100) / k; return [Math.abs((p1 - p0 + (p1 * p1 - p0 * p0) / 200) / k) + Math.max(0, Math.abs(q) - Math.abs(used)) * p1, p1];
}
function mkStake(b, money) { // the stake of a bidding war buys shares at what they really cost; how many
  const c = exch().mk && exch().mk.c[b.planet]; if (!on(24) || !c) return Math.floor(money / b.price);
  const k = mkSlope(c.w), p0 = b.price, p1 = Math.min(CFG.bizTop, Math.sqrt(10000 + 200 * (k * money + p0 + p0 * p0 / 200)) - 100), cost = (p1 - p0 + (p1 * p1 - p0 * p0) / 200) / k;
  const n = Math.floor((Math.log(p1 / p0) + (p1 - p0) / 100) / k + Math.max(0, money - cost) / p1); b.price = clampP(p1); b.flow = (b.flow || 0) + n; return n;
}
// What a trade would do: [Money paid or got, what to move]. Planet shares spread over every business there
function mkQuote(b, id, n, sell) {
  if (isCo(b)) return { money: sell ? Math.floor(n * b.price * CFG.bizSell) : Math.ceil(n * b.price), go() {} }; // stage 37: today's price for every share; what others buy moves it later (coNote)
  const w = exch().mk.c[id].w, L = b ? [b] : bizIn(id).filter(x => !x.broke), sum = b ? 0 : bizIn(id).reduce((a, x) => a + x.price, 0), q = b ? n : n * colIndex(id) / sum; let v = b ? 0 : q * bizIn(id).filter(x => x.broke).reduce((a, x) => a + x.price, 0);
  if (on(24)) { const to = L.map(x => { const [m, p1] = mkWorth(x.price, mkSlope(w), sell ? -q : q); v += m; return p1; }); return { money: sell ? Math.floor(v * CFG.bizSell) : Math.ceil(v), go: () => L.forEach((x, i) => { x.flow = (x.flow || 0) + (sell ? -q : q); x.price = clampP(to[i]); }) }; }
  for (const x of L) { const p1 = Math.max(CFG.bizMin, Math.min(CFG.bizTop, x.price * Math.max(0.7, Math.min(1.3, 1 + (sell ? -1 : 1) * CFG.mkPlayer * CFG.mkImpact[w] * q / (1 + x.price / 100))))); v += q * (x.price + p1) / 2; }
  return { money: sell ? Math.floor(v * CFG.bizSell) : Math.ceil(v), go: () => { for (const x of L) { mkMove(x, w, sell ? -q : q, CFG.mkPlayer); x.price = clampP(x.price); } } };
}
// Block 2 stage 1: the most shares one "Buy max" can get: what your Money and the caps allow, with the price rising as you buy
function mkMaxBuy(key, b, id) {
  const p = world.players[key], X = exMe(p), have = b ? X.held[b.id] || 0 : X.cs[id] || 0, co = isCo(b), cap = co && b.owner === key ? Infinity : exCap(key, id), used = heldIn(p, id);
  const fits = n => { const m = mkQuote(b, id, n, false).money; return canPay(p.res, { money: m }) && used + m <= cap && !(on(24) && !co && b && b.owner === key && have * b.price + m > ownCap(b)); };
  if (co) { let n = coLeft(b); while (n > 0 && !fits(n * CFG.co37.unit)) n--; return n * CFG.co37.unit; }
  let lo = 0, hi = 100000;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid - 1; }
  return lo;
}
function mkTrade(key, body, n, sell) {
  const p = world.players[key], X = exMe(p), E = exch(), b = body.biz ? get(E.biz, String(body.biz)) : null, id = b ? b.planet : String(body.col || ''), co = isCo(b), U = co ? CFG.co37.unit : 1; // stage 37: n counts company shares
  n *= U;
  if (!b && !(Object.hasOwn(E.mk.c, id) && colIndex(id) !== null)) return 'Pick a business or a planet ticker.';
  const bag = b ? X.held : X.cs, k = b ? b.id : id, have = bag[k] || 0;
  if (b && b.broke) return `${b.name} is bust: no trading until it is rescued.`;
  if (body.max === true) { // sell: everything not held back by a promise to a CEO. buy: as many as you can
    const q = sell && on(34) && b && X.pitch && X.pitch[k];
    n = sell ? have - (q && q.lock > now() ? Math.min(have, q.n) : 0) : mkMaxBuy(key, b, id);
    if (n < 1) { if (!sell && co && !coLeft(b)) return `All ${CFG.co37.shares} shares of ${b.name} are taken. Somebody has to sell first.`; if (!sell) return 'You can’t buy any more here: not enough Money, or you are at your cap.'; if (!have) return 'You have no shares there.'; n = U; } // n = 1 gets the promise message below
  }
  if (sell) {
    if (warFreeze(id)) return 'A price war is on there: nobody can sell until it ends.';
    if (b && X.lock[b.id] > E.day) return `You promised to stand by ${b.name}: no selling until day ${X.lock[b.id]}.`;
    if (have < n) return `You have ${have / U} of those shares.`;
    if (on(34) && b && X.pitch && X.pitch[k]) { const q = X.pitch[k]; if (q.lock > now() && have - n < q.n) return `You promised to hold ${fmtN(q.n / U)} shares of ${b.name} until ${new Date(q.lock).toUTCString().slice(5, 22)} UTC. You can sell ${fmtN(Math.max(0, have - q.n) / U)} now.`; if (have - n < q.n) delete X.pitch[k]; }
    const Q = mkQuote(b, id, n, true); Q.go(); gain(p.res, { money: Q.money }); life(X).got += Q.money; bag[k] = have - n; if (co && b.owner !== key) coNote(b, -n / U); if (b && X.low && X.low[k] > have - n) X.low[k] = have - n;
    if (!bag[k]) delete bag[k];
  } else {
    if (on(24) && !b && bizIn(id).some(x => x.broke)) return `A business on ${exName(id)} is bust: no new planet shares until it is rescued.`;
    if (co && n > coLeft(b) * U) { const l = coLeft(b); return l ? `Only ${l} of the ${CFG.co37.shares} shares of ${b.name} ${l === 1 ? 'is' : 'are'} left.` : `All ${CFG.co37.shares} shares of ${b.name} are taken. Somebody has to sell first.`; }
    const Q = mkQuote(b, id, n, false), cap = co && b.owner === key ? Infinity : exCap(key, id);
    if (!canPay(p.res, { money: Q.money })) return `${n / U} shares cost ${amtText({ money: Q.money })}.`;
    if (on(24) && !co && b && b.owner === key) { const own = ownCap(b); if (have * b.price + Q.money > own) return `You can hold at most ${amtText({ money: own })} in shares of your own business. Let other players back it, and put your Money into theirs.`; }
    if (heldIn(p, id) + Q.money > cap) return `That passes your ${amtText({ money: cap })} cap on ${exName(id)}.`;
    pay(p.res, { money: Q.money }); Q.go(); life(X).put += Q.money; bag[k] = have + n; if (co && b.owner !== key) coNote(b, n / U);
  }
  if (X.traded !== E.day) { X.traded = E.day; X.savvy = Math.min(100, X.savvy + 1); }
  return null;
}
function mkTalk(X) { // a rumour about news that is already on its way
  const E = exch(), M = E.mk, sv = X.savvy, reach = CFG.mkReach[CFG.bizSavvyTiers.filter(t => sv >= t).length], C = M.Q.filter(q => q.d - M.d <= reach), truth = rand() < exTruth(sv), ids = Object.keys(M.c);
  let pl, b, up, md, m;
  if (truth && C.length) { const q = C[Math.floor(rand() * C.length)]; pl = q.c; b = q.i < 0 ? null : bizIn(pl)[q.i]; up = q.m > 1; md = q.d; m = q.m; }
  else if (truth) { pl = ids[Math.floor(rand() * ids.length)]; const c = M.c[pl]; const r = { d: E.day, biz: null, up: !c.bad, truth: true, right: true, due: E.day, who: 'The barbot', text: `${c.ral ? `They're piling in on ${exName(pl)}. It won't last for ever` : c.bad ? `Nobody dares to buy on ${exName(pl)} right now` : `Nothing big is coming on ${exName(pl)} that I know of`}.` }; X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12); return { rumour: r }; }
  else { pl = ids[Math.floor(rand() * ids.length)]; const L = bizIn(pl); b = rand() < CFG.mkWide ? null : L[Math.floor(rand() * L.length)]; const S = b ? CFG.mkMoves : CFG.mkWideMoves; m = S[Math.floor(rand() * S.length)]; up = m > 1; md = M.d + 1 + Math.floor(rand() * reach); }
  const what = b ? `${b.name} (${b.tick})` : `everything on ${exName(pl)}`, hrs = Math.max(1, Math.round((mkAt(md) - now()) / H));
  const text = sv < CFG.bizSavvyTiers[1] ? `Things look ${up ? 'bright' : 'grim'} on ${exName(pl)}, if you ask me.` : sv < CFG.bizSavvyTiers[3] ? `${up ? 'Good' : 'Bad'} news is coming for ${what}. Mark my words.`
    : `${up ? 'Good' : 'Bad'} news for ${what} in about ${hrs} h: ${mkPct(m)}.`;
  const r = { d: E.day, biz: b ? b.id : null, up, truth, text, md, who: ['Old Zed', 'Pip the Docker', 'Captain Mira', 'A Zorbian trader', 'The barbot'][Math.floor(rand() * 5)] };
  X.rum.unshift(r); X.rum.length = Math.min(X.rum.length, 12);
  return { rumour: r };
}
const bizOutside = (b, due) => Object.entries(world.players).reduce((a, [k, p]) => { if (k === b.owner || !p.ex) return a; const n = due ? heldDay(p.ex, b.id) : p.ex.held[b.id] || 0, v = n * (due ? payPrice(b) : b.price); return a + v * (on(34) ? 1 + (CFG.ceo34.ownerX - 1) * pitchPart(p.ex, b.id, n) : 1); }, 0); // what other players hold in it (stage 34: shares from a CEO's pitch count ownerX)
const bizBonus = (b, due) => Math.min(on(24) ? CFG.bizBackMax24 : CFG.bizBackMax, CFG.bizBack * bizOutside(b, due) / CFG.bizBackPer);
// stage 24: what a business is follows from where it stands: 85% of its takings for sure, and up to 35% more from the colony around it
const BIZ_SITE = {
  cantina: { per: 0.005, text: 'Earns more with more colonists.', of: (pl, d) => pl.colony.pop },
  yard: { per: 0.07, text: 'Earns more next to a big Spaceport.', of: pl => spaceportLevel(pl) },
  lab: { per: 0.03, text: 'Earns more with more Research Lab levels.', of: pl => kindLevels(pl, 'lab') },
  post: { per: 0.04, text: 'Earns more with more Trade Market levels.', of: pl => kindLevels(pl, 'market') },
};
const kindLevels = (pl, kind) => pl.colony.buildings.reduce((a, b) => a + (b.kind === kind ? levelOf(b) : 0), 0);
const bizSite = (pl, kind) => { const S = BIZ_SITE[kind]; return S && pl && pl.colony ? round(0.85 + Math.min(0.35, S.per * S.of(pl)), 2) : 1; };
const bizTakes = (b, due) => { // due = today's payday: only what was held all day counts
  // a business whose colony fell makes nothing until somebody lives there again. Its owner can live somewhere else (business deals)
  const base = (on(24) ? CFG.bizTake24 : CFG.bizTake) * payPrice(b) / 100 * (1 + CFG.bizGrowTake * ((b.lvl || 1) - 1)) * (1 + bizBonus(b, due)), pl = world.planets[b.planet];
  if (!on(24) || !b.owner) return Math.round(base);
  return pl && pl.colony ? Math.round(base * (bizSite(pl, b.kind) + (mods(world.players[b.owner]).bizMore || 0) + (on(34) ? backBoost(b.owner, due) : 0) + (roleOf(pl.colony) === 'factory' ? CFG.factoryBiz : 0) + CFG.cargoBiz * Math.min(3, dockedAt(pl).filter(s => s.cls === 'cargo').length)) * (bizLow(b) ? CFG.bizLow31 : 1)) : 0;
};
function mkTake(b) { // a business's takings for the day: the owner, and a cut on top for Partners and Co-owners (from stage 31 for every stake, in proportion to its size)
  const o = world.players[b.owner]; if (!o) return;
  const v = bizTakes(b, true), co = isCo(b), per = co ? coDay(b) / CFG.co37.unit : 0; gain(o.res, { money: v }); // per: stage 37, what one of the market's shares pays
  if (co && o.ex) { const m = Math.round(per * heldDay(o.ex, b.id)); if (m) { gain(o.res, { money: m }); life(o.ex).pay += m; } }
  const mat = on(32) && MAT_OF[b.kind], made = mat && v > 0 ? Math.max(b.lvl || 1, Math.round(v / CFG.matPer32)) : 0; // stage 32: the owner keeps matOwn32 of what it makes, and every stake gets a part on top
  if (made) { const own = Math.max(1, Math.round(made * CFG.matOwn32)); gain(o.res, { [mat]: own }); life(o.ex || exMe(o)).made = (life(o.ex).made || 0) + own; }
  for (const [k, p] of Object.entries(world.players)) if (k !== b.owner && p.ex) {
    if (made) { const w = heldDay(p.ex, b.id) * payPrice(b), m = round(made * CFG.matPart32 * stakePerk(w), 2); if (m > 0) { gain(p.res, { [mat]: m }); life(p.ex).mat = round((life(p.ex).mat || 0) + m, 2); } }
    const boost = on(34) ? 1 + (CFG.ceo34.backerX - 1) * pitchPart(p.ex, b.id, heldDay(p.ex, b.id)) : 1; // stage 34: shares from a CEO's pitch pay backerX
    const cut = Math.round(boost * (co ? per * heldDay(p.ex, b.id) : v * (on(24) ? stakeCut(heldDay(p.ex, b.id) * payPrice(b)) * (made ? 1 - CFG.matSwap32 : 1) : CFG.bizCut[tierIn(p, b)]) + (on(24) && v ? bizYield() * heldDay(p.ex, b.id) * payPrice(b) : 0))); if (cut) { gain(p.res, { money: cut }); life(p.ex).pay += cut; }
  }
}
const BIZ_GROW = { cantina: { money: 12000, food: 1500 }, yard: { money: 12000, metal: 8000, titanium: 80 }, lab: { money: 12000, science: 2500, crystal: 150 }, post: { money: 12000, minerals: 5000, energy: 5000 } }; // stage 24: every kind grows on something else
const growCost = b => (on(24) ? scaleAmt(BIZ_GROW[b.kind] || BIZ_GROW.post, CFG.bizGrowX24 ** ((b.lvl || 1) - 1)) : { money: Math.round(CFG.bizGrow * CFG.bizGrowX ** ((b.lvl || 1) - 1)) });
// what the next level still needs from other players' shares, or 0
const backNeed = b => { const n = on(24) && CFG.bizNeed[(b.lvl || 1) + 1] || 0; return n && Object.entries(world.players).some(([k, p]) => k !== b.owner && p.home) ? Math.max(0, Math.ceil(n - bizOutside(b))) : 0; };
// stage 24: every kind of business has a perk for its owner, and a part of it for Partners and Co-owners: the best one you own plus the best one you back
const BIZ_PERK = { cantina: { step: 0.03, text: 'Money from your taxes and markets' }, yard: { step: 0.06, text: 'off building and upgrading ships' }, lab: { step: 0.04, text: 'off all research' }, post: { step: 0.04, text: 'off what you buy at the Galaxy Market' } };
function perkOf(p, kind) {
  if (!on(24) || !p || !world.exch) return 0;
  let own = 0, part = 0;
  for (const id in world.exch.biz) {
    const b = world.exch.biz[id]; if (b.kind !== kind || b.broke || !b.owner) continue;
    const pl = world.planets[b.planet]; if (!pl || !pl.colony || !world.players[b.owner]) continue;
    if (world.players[b.owner] === p) own = Math.max(own, b.lvl || 1);
    else if (p.ex && p.ex.held[id]) part = Math.max(part, (b.lvl || 1) * (on(31) ? stakePerk(p.ex.held[id] * b.price) : CFG.perkPartner[tierIn(p, b)]));
  }
  return own || part ? Math.min(CFG.perkMax, round(BIZ_PERK[kind].step * (own + part), 3)) : 0;
}
function bizGrow(key, id) {
  const p = world.players[key], b = get(exch().biz, id);
  if (!b || b.owner !== key) return 'That isn’t your business.';
  if (b.broke) return `${b.name} is bust: rescue it first.`;
  if ((b.lvl || 1) >= CFG.bizLevels) return 'It’s already at the top level.';
  const need = backNeed(b); if (need) return `Level ${(b.lvl || 1) + 1} needs backers: other players have to hold ${amtText({ money: need })} more in shares of ${b.name}. They earn from it too.`;
  const cost = growCost(b); if (!canPay(p.res, cost)) return `Its next level costs ${amtText(cost)}.`;
  pay(p.res, cost); b.lvl = (b.lvl || 1) + 1;
  if (isCo(b)) { const f = 1 + CFG.co37.lvlWorth; b.price = clampP(b.price * f); if (b.base) b.base = Math.min(CFG.bizTop, b.base * f); }
  exNews(`🏗️ ${b.name} (${b.tick}) grows to level ${b.lvl}.`, 'good');
  return null;
}
const coX = b => (isCo(b) ? CFG.co37.unit : 1); // the page shows company shares and their price
function coTrend(b) { // what buying by other players is doing to the price: still to come in percent, and in how many hours
  const L = b.moves || []; return { pct: round(100 * (L.reduce((a, v) => a * v.f ** v.left, 1) - 1), 1), hours: Math.max(0, ...L.map(v => v.left)) * CFG.mkHours, size: L.length ? Math.max(...L.map(v => v.size)) : null, today: b.win ? b.win.n : 0 };
}
function mkView(key) { // what the living market adds to the Exchange screen
  const E = exch(), M = E.mk, p = world.players[key], X = exMe(p), ids = Object.keys(M.c), r1 = x => Math.round(x * 10) / 10;
  const worth = ids.reduce((a, id) => a + heldIn(p, id), 0), l = life(X);
  return { md: M.d, next: mkAt(M.d + 1), start: since(20), traders: M.T.length, worth: Math.round(worth), life: { ...l, profit: Math.round(worth + l.got + l.pay - l.put) },
    cities: Object.fromEntries(ids.map(id => { const c = M.c[id], L = bizIn(id), n = Math.min(...L.map(b => b.h.length)), P = L.reduce((a, b) => a + b.p0, 0);
      return [id, { mood: c.ral ? 'rally' : c.bad ? 'panic' : c.hang > 0 ? 'cooling' : 'steady', wild: c.w, port: !!mkPort(id), type: mkPort(id) ? mkPort(id)[3] : world.planets[id].type, cap: exCap(key, id), hist: Array.from({ length: n }, (_, i) => r1(100 * L.reduce((a, b) => a + b.h[b.h.length - n + i], 0) / P)) }]; })),
    biz: Object.fromEntries(Object.values(E.biz).map(b => [b.id, { h: b.h.map(x => r1(x * coX(b))), usual: r1(mkUsual(b) * coX(b)), lvl: b.lvl || 1, grow: b.owner === key && (b.lvl || 1) < CFG.bizLevels ? growCost(b) : null, bonus: Math.round(100 * bizBonus(b)), ...(on(24) && b.owner ? { need: backNeed(b), out: Math.round(bizOutside(b)) } : {}) }])) };
}
function exchView(key) {
  if (!on(17)) return undefined;
  const E = exch(), p = world.players[key], X = exMe(p), d = E.day;
  const ch = (b, k) => b.hist.length > k ? Math.round(1000 * (b.price / b.hist[b.hist.length - 1 - k] - 1)) / 10 : 0;
  const cols = [...new Set(Object.values(E.biz).map(b => b.planet))].map(id => { const pl = world.planets[id], i = colIndex(id), y = colIndex(id, 1);
    return { planet: id, name: exName(id), owner: pl ? (world.players[pl.colony && pl.colony.owner] || {}).name : undefined, tick: i === null ? null : pl ? pl.colony && pl.colony.exTick : mkPort(id)[2], index: i, ch: i !== null && y ? Math.round(1000 * (i / y - 1)) / 10 : 0,
      status: colStatus(id), sell: sellRate(id), held: X.cs[id] || 0, worth: Math.round(heldIn(p, id)), war: warFreeze(id) }; });
  const w = E.war;
  return { day: d, next: exAt(d + 1), savvy: X.savvy, truth: exTruth(X.savvy), talks: CFG.bizTalks - (X.talk[0] === d ? X.talk[1] : 0), round: X.round === d, dbl: X.dbl >= d ? X.dbl : null,
    paper: X.paper === d ? exPaper() : null, rumours: X.rum.slice(0, 6), feed: E.feed.slice(0, on(20) ? 25 : 15), ...(on(20) ? { mk: mkView(key) } : {}),
    biz: Object.values(E.biz).map(b => ({ id: b.id, name: b.name, kind: b.kind, tick: b.tick, planet: b.planet, where: exName(b.planet), owner: (world.players[b.owner] || {}).name, mine: b.owner === key,
      price: round(b.price * coX(b), 2), ch: ch(b, 1), wk: ch(b, 7), hist: isCo(b) ? b.hist.map(x => round(x * coX(b), 2)) : b.hist, held: (X.held[b.id] || 0) / coX(b),
      ...(isCo(b) ? { co: { left: coLeft(b), ...(b.moves || b.win ? { move: coTrend(b) } : {}), day: round(coDay(b), 2), next: round(CFG.co37.pool / CFG.co37.shares * CFG.co37.lvl, 2) } } : {}), tier: tierIn(p, b), ...(on(31) && b.owner && b.owner !== key && X.held[b.id] ? { cut: round(stakeCut(X.held[b.id] * b.price), 4), part: round(stakePerk(X.held[b.id] * b.price), 3) } : {}), mood: b.mood && b.mood.k, take: b.broke ? 0 : on(20) ? bizTakes(b) : Math.round(CFG.bizTake * b.price / 100),
      broke: b.broke ? { day: b.broke.day, by: b.broke.rescue ? (world.players[b.broke.rescue.by] || {}).name : null, lands: b.broke.rescue ? b.broke.rescue.lands : null, self: b.broke.day + CFG.bizSelfDays } : null,
      lock: X.lock[b.id] > d ? X.lock[b.id] : null, ...(bizLow(b) ? { low: true } : {}), ...(on(36) && b.owner === key ? { holders: holdersOf(b) } : {}) })),
    cols, war: w ? { a: w.a, b: w.b, an: world.planets[w.a].name, bn: world.planets[w.b].name, left: w.left, won: w.won, side: w.back[key] || null, odds: Math.round(100 * warOdds(w)), rallied: key in (w.rally || {}),
      backA: Math.round(warBack(w, w.a)), backB: Math.round(warBack(w, w.b)), mine: { [w.a]: Math.round(heldIn(p, w.a) / 10), [w.b]: Math.round(heldIn(p, w.b) / 10) } } : null,
    warNext: w ? null : exAt(E.warNext),
    room: p.colonies.filter(id => world.planets[id] && world.planets[id].colony && !bizNoRoom(key, id)).map(id => ({ id, name: world.planets[id].name })),
    ...(on(31) ? { noRoom: p.colonies.filter(id => world.planets[id] && world.planets[id].colony && bizNoRoom(key, id)).map(id => ({ id, name: world.planets[id].name, why: bizNoRoom(key, id) })) } : {}),
    mineN: Object.values(E.biz).filter(b => b.owner === key).length, ...(on(34) ? { backN: backCount(key), boost: backBoost(key), ceo: ceoView(key) } : {}), ...(on(20) ? dealsView(key) : {}),
    ...(on(24) ? { cost: bizCostNow(key), perks: Object.fromEntries(Object.keys(BIZ_PERK).map(k => [k, perkOf(p, k)])), sites: Object.fromEntries(p.colonies.map(id => [id, Object.fromEntries(Object.keys(BIZ_KINDS).map(k => [k, bizSite(world.planets[id], k)]))])) } : {}) };
}
// stage 36: who holds shares in a business, for its owner only. Biggest stake first. part = their share of the business's perk
function holdersOf(b) {
  return Object.entries(world.players).filter(([k, o]) => k !== b.owner && o.ex && (o.ex.held[b.id] || 0) > 0).map(([, o]) => { const n = o.ex.held[b.id], v = n * b.price;
    return { name: o.name, ...(isCo(b) ? { back: Math.ceil(CFG.co37.unit * b.price * CFG.co37.back) } : {}), n: n / coX(b), worth: Math.round(v), tier: tierIn(o, b), part: round(stakePerk(v), 3) }; }).sort((x, y) => y.n - x.n || (x.name < y.name ? -1 : 1));
}
function ceoView(key) { // stage 34: your businesses' CEOs, your idle Liners, the colonies they can visit, and your boosted stakes
  const p = world.players[key], E = exch(), t = now(), pn = id => (world.planets[id] || {}).name || '?';
  return {
    mine: Object.values(E.biz).filter(b => b.owner === key && !b.broke).map(b => { const c = ceoOf(b), q = c.away && (E.pitch || {})[c.away];
      return { biz: b.id, name: b.name, ceo: c.name, max: pitchMax(b), ...(isCo(b) ? { have: Math.floor((exMe(p).held[b.id] || 0) / CFG.co37.unit), left: coLeft(b) } : {}), away: q ? { to: pn(q.planet), host: (world.players[q.host] || {}).name, money: q.money, ...(q.swap ? { swap: q.swap } : {}), lockH: q.lockH, opens: q.opens, ends: q.ends, done: q.done, ...(on(37) ? { back: ((p.ships.find(x => x.id === q.ship) || {}).mission || {}).back } : {}) } : null }; }),
    liners: p.ships.filter(s => s.cls === 'tourist' && !s.mission && s.hp > 0 && world.planets[s.at]).map(s => ({ id: s.id, name: s.name, at: pn(s.at) })),
    to: Object.entries(world.players).filter(([k]) => k !== key).flatMap(([k, o]) => o.colonies.filter(id => world.planets[id] && world.planets[id].colony).map(id => ({ id, name: pn(id), owner: o.name }))),
    held: Object.entries((p.ex && p.ex.pitch) || {}).filter(([id, q]) => q.until > t && E.biz[id]).map(([id, q]) => ({ biz: id, name: E.biz[id].name, n: q.n / (isCo(E.biz[id]) ? CFG.co37.unit : 1), until: q.until, lock: q.lock > t ? q.lock : null })),
    open: Object.values(E.pitch || {}).filter(q => q.host === key && !q.done && q.opens <= t && q.ends > t && E.biz[q.biz]).map(q => ({ id: q.id, biz: q.biz, name: E.biz[q.biz].name, ceo: ceoOf(E.biz[q.biz]).name, planet: pn(q.planet), planetId: q.planet, ...(on(37) ? { v: visitorsAt(q.planet, key).find(v => v.pitch && v.pitch.id === q.id) } : {}) })),
  };
}
function dealsView(key) { // the takeover picker, the cost of a new business, offers and bidding wars
  const E = exch(), X = exMe(world.players[key]), nm = k => (world.players[k] || {}).name || '?', bn = id => E.biz[id] ? E.biz[id].name : '?', full = bizFull();
  return { ai: aiBiz().map(b => ({ id: b.id, name: b.name, tick: b.tick, where: exName(b.planet), price: b.price })).sort((x, y) => x.price - y.price), full, startCost: bizCostNow(key),
    minBid: full ? Object.fromEntries(Object.values(E.biz).filter(b => b.owner && b.owner !== key).map(b => [b.id, bizMinBid(b)])) : {}, bwNext: X.bwNext > now() ? X.bwNext : null,
    offersIn: Object.values(E.offers || {}).filter(o => E.biz[o.biz] && E.biz[o.biz].owner === key).map(o => ({ id: o.id, biz: o.biz, name: bn(o.biz), from: nm(o.from), money: o.money, ends: o.at + CFG.bizOfferDays * 24 * H })),
    offersOut: Object.values(E.offers || {}).filter(o => o.from === key).map(o => ({ id: o.id, biz: o.biz, name: bn(o.biz), owner: nm((E.biz[o.biz] || {}).owner), money: o.money, ends: o.at + CFG.bizOfferDays * 24 * H })),
    bw: Object.entries(E.bw || {}).filter(([id]) => E.biz[id]).map(([id, w]) => ({ biz: id, name: bn(id), by: nm(w.by), owner: nm(E.biz[id].owner), a: w.a, o: w.o, end: w.end, side: w.by === key ? 'a' : E.biz[id].owner === key ? 'o' : null })) };
}

// ---------- expeditions (stage 9) ----------
// Signals are for everyone, and each captain can go to each one once, so nobody has to race a friend.
// world.signals = [{ id, kind, lvl, x, y, end, by: { key: 1 } }]. world.expeditions = [{ id, sig, kind, lvl, x, y, lead, crew: { key: 1 }, arrive, here }].
// The ships of an expedition carry mission { type: 'exp', exp, xy }. They have no way back (back: null) until the lead chooses.
const expOf = id => (on(9) && (world.expeditions || []).find(x => x.id === id)) || null;
const expShips = (x, k) => (world.players[k] ? world.players[k].ships.filter(s => s.mission && s.mission.type === 'exp' && s.mission.exp === x.id) : []);
function homeward(s, t, extra = 0) { // turn round: the way back is as long as the way so far
  const ms = s.mission, out = Math.max(0, Math.min(t, ms.arrive) - ms.depart);
  ms.arrived = true; ms.arrive = Math.min(ms.arrive, t); ms.leave = t; ms.back = t + out + extra;
}
function skillsOf(s, m) {
  const a = shipStats(s, m), fit = 0.5 + 0.5 * clamp(s.hp / a.maxHp, 0, 1);
  return { fight: round(a.power * fit, 1), haul: Math.round(a.cargo * fit), scout: round(a.spd * (SHIPS[s.cls].explore ? 2 : 1) * fit, 1) };
}
const expChance = (o, lvl, have, m) => (!o.skill ? 1 : clamp(CFG.expEven * have / SKILLS[o.skill].need[lvl - 1] + (m.detect ? CFG.expDetect : 0), CFG.expMin, CFG.expMax));
const expLoot = (o, lvl, m, f = 1) => growAmt(scaleAmt(o.loot, CFG.expLevel[lvl - 1] * (1 + (m.exploreLoot || 0))), f);
const expOptions = kind => [...SIGNALS[kind].options, SAFE];
const expFly = (s, m, xy) => travelMs(dist(world.planets[s.at], xy), shipStats(s, m).spd * (1 + (m.exploreSpeed || 0)));
function addSignal(t = now()) {
  const xs = world.systems.map(s => s.x), ys = world.systems.map(s => s.y), x0 = Math.min(...xs), y0 = Math.min(...ys), all = [...world.systems, ...Object.values(world.planets)];
  let best = null; // an open spot between the systems: the roomiest of a few tries
  for (let i = 0; i < 40; i++) {
    const q = { x: Math.round(x0 + rand() * (Math.max(...xs) - x0)), y: Math.round(y0 + rand() * (Math.max(...ys) - y0)) };
    q.room = Math.min(...all.map(p => dist(p, q)), ...world.signals.map(p => dist(p, q) / 2));
    if (!best || q.room > best.room) best = q;
  }
  const kinds = Object.keys(SIGNALS).filter(k => !world.signals.some(s => s.kind === k)), kind = kinds[Math.floor(rand() * kinds.length)] || 'wreck';
  const easy = world.signals.some(s => s.lvl === 1 && s.end > t); // always one that a beginner can do
  const lvl = easy ? pickW(CFG.expStars.map((w, i) => [i + 1, w])) : 1, [a, b] = CFG.signalHours;
  world.nextSig = (world.nextSig || 0) + 1;
  world.signals.push({ id: 'g' + world.nextSig, kind, lvl, x: best.x, y: best.y, end: t + Math.round((a + rand() * (b - a)) * H / CFG.speed), by: {} });
  if (lvl === 3) broadcast(`🛰️ A strong signal: ${SIGNALS[kind].icon} ${SIGNALS[kind].name} ★★★. Captains may want to team up for this one.`);
}
function expTick(t = now()) { // signals come and go, and a captain who stays away gets the safe choice. True if anything changed
  if (!on(9)) return false;
  world.signals = world.signals || []; world.expeditions = world.expeditions || [];
  let changed = false;
  for (const x of [...world.expeditions]) if (x.arrive + CFG.expWaitHours * H / CFG.speed <= t) { settlePlayer(x.lead, t); expDecide(x, SAFE, t, true); changed = true; }
  const n = world.signals.length;
  world.signals = world.signals.filter(g => g.end > t || world.expeditions.some(x => x.sig === g.id)); // a visited one is remembered until everybody is done there
  if (n !== world.signals.length) changed = true;
  if (activePlayers(t).length) while (world.signals.filter(g => g.end > t).length < CFG.signals) { addSignal(t); changed = true; }
  if (changed) for (const k of activePlayers(t)) notify(k, 'civ', { kind: 'exp' });
  return changed;
}
const expName = x => `${SIGNALS[x.kind].name} ${'★'.repeat(x.lvl)}`;
function expArrive(p, key, s, ms) {
  const x = expOf(ms.exp); if (!x) return;
  if (key === x.lead) {
    if (x.here) return; // the first ship speaks for all of them: they fly together
    x.here = true;
    logTo(key, SIGNALS[x.kind].icon, `Your expedition reached the ${expName(x)}. Open the 🌟 Hub and choose what to do.`, true);
  } else if (expShips(x, key).every(q => q.mission.arrive <= ms.arrive)) logTo(x.lead, '🤝', `${p.name} arrived at the ${expName(x)} to help you.`, true);
  for (const k of Object.keys(x.crew)) notify(k, 'civ', { kind: 'exp' });
}
// what the ships that are there (or that fly with the lead) add up to
function expHave(x, t = now()) {
  const sum = { fight: 0, haul: 0, scout: 0 };
  for (const k of Object.keys(x.crew)) for (const s of expShips(x, k)) if (s.mission.arrive <= Math.max(t, x.arrive)) for (const [q, v] of Object.entries(skillsOf(s, mods(world.players[k])))) sum[q] += v;
  return sum;
}
function expDecide(x, o, t = now(), auto = false) {
  const have = expHave(x, t), chance = expChance(o, x.lvl, have[o.skill], mods(world.players[x.lead])), won = !o.skill || rand() < chance, bad = !won && SKILLS[o.skill].bad;
  const names = Object.keys(x.crew).map(k => world.players[k].name);
  const find = on(10) && won && o.skill ? addFind(x, names, t) : null;
  for (const k of Object.keys(x.crew)) { // everybody gets a full share: helping costs nobody anything
    const p = world.players[k], m = mods(p), f = growOf(k), got = won ? expLoot(o, x.lvl, m, f) : scaleAmt(expLoot(SAFE, x.lvl, m, f), 0.5), bub = (won && o.skill ? CFG.expBubbles * x.lvl : 0) + (find && find.full ? CFG.findBubbles : 0), hurt = [];
    let rare = false;
    if (won && o.skill && rand() < CFG.expRare + (m.exploreRare || 0)) { const r = rand() < 0.5 ? 'alientech' : 'quantum'; got[r] = (got[r] || 0) + x.lvl; rare = true; }
    for (const s of expShips(x, k)) {
      const there = s.mission.arrive <= t;
      if (bad === 'hurt' && there) { const a = shipStats(s, m); s.hp = Math.max(1, Math.round(s.hp - a.maxHp * (CFG.expHurt[0] + rand() * CFG.expHurt[1]))); s.hpT = t; hurt.push(s.name); }
      homeward(s, t, bad === 'lost' && there ? CFG.expLostMin * 60000 / CFG.speed : 0);
    }
    gain(p.res, got); if (bub) award(k, bub);
    const r = { ts: t, kind: x.kind, lvl: x.lvl, choice: o.name, safe: !o.skill, won, auto, got, bub, rare, hurt, lost: bad === 'lost', crew: names.filter(n => n !== p.name), ...(find ? { find } : {}) };
    p.expTrips = [r, ...(p.expTrips || [])].slice(0, 5); // p.trips is the count of exploring trips (stage 20)
    if (o.skill && won) st(p).expeditions = (st(p).expeditions || 0) + 1;
    logTo(k, SIGNALS[x.kind].icon, `${expName(x)}: ${!o.skill ? `${auto ? 'nobody chose in time, so your ships played it safe' : 'you played it safe'}. You got ${amtText(got)}.`
      : won ? `“${o.name}” worked! You got ${amtText(got)}${bub ? ` and 🫧 ${bub} Bubbles` : ''}.${rare ? ' A rare find!' : ''}${find && find.id ? ` For the museum: ${find.icon} ${find.name}!` : ''}`
      : `“${o.name}” went wrong. ${bad === 'lost' ? `Your ships got lost and come home ${CFG.expLostMin} minutes later` : 'Your ships are damaged'}, with ${amtText(got)}.`}`, true);
  }
  if (won && x.lvl === 3 && o.skill) broadcast(`${SIGNALS[x.kind].icon} ${names.join(', ')} came home from the ${expName(x)} with full holds.`);
  world.expeditions.splice(world.expeditions.indexOf(x), 1);
  for (const k of Object.keys(x.crew)) notify(k, 'civ', { kind: 'exp' });
  return world.players[x.lead].expTrips[0];
}
// ---------- the discovery museum (stage 10) ----------
// world.museum = { finds: { id: { by: [names], ts } }, done: { kind: ts } }. One find per expedition, for everyone who was on it. Missing ones come first.
function museum() { return (world.museum = world.museum || { finds: {}, done: {} }); }
function addFind(x, names, t) {
  if (rand() >= CFG.findChance[x.lvl - 1]) return null;
  const M = museum(), G = SETS[x.kind], open = G.finds.filter(f => !M.finds[f.id]);
  if (!open.length) return { full: true };
  const f = open[Math.min(open.length - 1, Math.floor(rand() * open.length))], n = G.finds.length - open.length + 1;
  if (open.length === 1) settleAll(t); // what was made so far was made without the perk
  M.finds[f.id] = { by: names, ts: t };
  broadcast(`🏛️ ${names.join(', ')} found ${f.icon} ${f.name} for the museum. ${G.name}: ${n} of ${G.finds.length}.`);
  if (open.length === 1) {
    M.done[x.kind] = t;
    const all = Object.keys(SETS).every(k => M.done[k]);
    broadcast(all ? '🏛️ The museum is complete! Everyone gets the Museum Flag and the Museum Night sky.' : `🏛️ The ${G.name} collection is complete! For everyone, for good: ${G.desc}`);
    for (const [k, p] of Object.entries(world.players)) if (p.home) {
      logTo(k, '🏛️', `The museum finished its ${G.name} collection. ${G.desc}`, true);
      if (museumGift(p)) logTo(k, '🏛️', 'The museum is complete! You got the Museum Flag and the Museum Night sky. Use them from your colony’s Overview.', true);
    }
  }
  for (const k of activePlayers(t)) notify(k, 'civ', { kind: 'museum' });
  return { id: f.id, icon: f.icon, name: f.name, set: G.name };
}
const MUSEUM_GIFTS = ['flag:museum', 'sky:museum'];
function museumGift(p) { // also for who joins later
  if (!world.museum || !Object.keys(SETS).every(k => world.museum.done[k])) return false;
  const add = MUSEUM_GIFTS.filter(id => !p.cosmetics.includes(id)); p.cosmetics.push(...add);
  return add.length > 0;
}
const cosOf = p => (on(10) ? p.cosmetics : p.cosmetics.filter(id => !MUSEUM_GIFTS.includes(id)));
const museumCount = () => Object.fromEntries(Object.entries(SETS).map(([k, g]) => [k, g.finds.filter(f => museum().finds[f.id]).length]));
// ---------- supply orders (stage 10) ----------
// p.orders = { day, given, list: [{ id, who, from, icon, text, need, got, by: { key: worth }, paid: { key: money }, end }] }. p.orderHelp = { day, ids }.
// Goods are paid for as they come in, so a half-filled order that runs out costs nobody anything.
const orderWorth = amt => Object.entries(amt).reduce((a, [k, v]) => a + v * CFG.orderWorth[k], 0);
const orderLeft = o => Object.fromEntries(Object.entries(o.need).map(([k, v]) => [k, v - (o.got[k] || 0)]).filter(([, v]) => v > 0));
function orderTick(key, t = now()) { // new ones turn up when the captain is here. True if anything changed
  const p = world.players[key]; if (!p.home) return false;
  const q = p.orders = p.orders || { day: '', given: 0, list: [] }, n = q.list.length, today = dayKey(t);
  q.list = q.list.filter(o => o.end > t);
  let changed = n !== q.list.length;
  if (q.day !== today) { q.day = today; q.given = 0; changed = true; }
  while (q.given < CFG.ordersPerDay && q.list.length < CFG.ordersPerDay) { q.list.push(newOrder(p, t, q.given === 0)); q.given++; changed = true; }
  return changed;
}
function newOrder(p, t, meal) {
  const make = {}, homes = p.colonies.map(id => world.planets[id]).filter(pl => pl && pl.colony);
  for (const pl of homes) { const d = derive(pl); make.food = (make.food || 0) + d.plots * 12; for (const [k, v] of Object.entries(d.rates)) if (CFG.orderWorth[k]) make[k] = (make[k] || 0) + v; }
  let can = Object.keys(CFG.orderWorth).filter(k => make[k] > 0);
  for (const k of ['food', 'metal', 'minerals']) if (can.length < 2 && !can.includes(k)) can.push(k); // a brand-new colony starts with these
  if (meal && !can.includes('food')) meal = false; // the first order of the day always wants Food, if you can grow it
  const fits = SUPPLY_ASKS.filter(r => r.goods.filter(k => can.includes(k)).length >= 2 && (!meal || r.goods.includes('food'))), why = fits[Math.floor(rand() * fits.length)];
  let goods = why.goods.filter(k => can.includes(k));
  while (goods.length > (rand() < 0.5 ? 2 : 3)) { const drop = goods.filter(k => !meal || k !== 'food'); const d = drop[Math.floor(rand() * drop.length)]; goods = goods.filter(k => k !== d); }
  const [a, b] = CFG.orderAmount, need = Object.fromEntries(goods.map(k => [k, clamp(Math.round((make[k] || 0) * CFG.orderRateHours * (0.75 + rand() * 0.5) / 5) * 5, a, b)]));
  const pl = homes[Math.floor(rand() * homes.length)], people = citizensOf(pl);
  world.nextOrder = (world.nextOrder || 0) + 1;
  return { id: 'o' + world.nextOrder, who: people[Math.floor(rand() * people.length)].name, from: pl.name, icon: why.icon, text: why.text, need, got: {}, by: {}, paid: {}, end: t + Math.round(CFG.orderHours * H / CFG.speed) };
}
// ---------- bargain buys (stage 37): supply orders the other way round ----------
// p.bargains = { day, list: [{ id, tier, goods, worth, cost, got }] }. Every bundle once a day; prices are set when they turn up, from this player's own Market prices.
function bargainTick(key, t = now()) { // true if there are new ones
  const p = world.players[key], today = dayKey(t); if (!on(37) || !p || !p.home || (p.bargains && p.bargains.day === today)) return false;
  const f = growOf(key);
  p.bargains = { day: today, list: CFG.deals37.map((D, tier) => {
    const can = D.from.filter(k => Object.hasOwn(goods(), k) && !CFG.noBuy.includes(k)), pick = []; while (pick.length < D.n && can.length) pick.push(can.splice(Math.floor(rand() * can.length), 1)[0]);
    const w = pick.map(() => 0.75 + rand() * 0.5), sum = w.reduce((a, b) => a + b, 0), got = {};
    pick.forEach((k, i) => { const n = D.worth * f * w[i] / sum / buyRate(p, k, t); got[k] = Math.max(1, n >= 50 ? Math.round(n / 5) * 5 : Math.round(n)); });
    const worth = Object.entries(got).reduce((a, [k, n]) => a + n * buyRate(p, k, t), 0), back = Object.entries(got).reduce((a, [k, n]) => a + n * goodsRate(k), 0);
    return { id: today + ':' + tier, tier, goods: got, worth: Math.round(worth), cost: Math.ceil(Math.max(worth * (1 - D.off), back * 1.1)), got: false }; // back: selling it on never pays
  }) };
  return true;
}
const bargainsView = key => ((world.players[key].bargains || {}).list || []).map(d => ({ id: d.id, name: CFG.deals37[d.tier].name, icon: CFG.deals37[d.tier].icon, goods: d.goods, worth: d.worth, cost: d.cost, off: Math.round(100 * (1 - d.cost / d.worth)), got: d.got }));
function bargainBuy(key, id) {
  const p = world.players[key], d = ((p.bargains || {}).list || []).find(x => x.id === id);
  if (!d) return { error: 'That bargain is gone. Look at today’s.' };
  if (d.got) return { error: 'You already bought that one today.' };
  if (!canPay(p.res, { money: d.cost })) return { error: `The ${CFG.deals37[d.tier].name} costs ${amtText({ money: d.cost })}.` };
  pay(p.res, { money: d.cost }); gain(p.res, d.goods); d.got = true;
  return { bought: d.goods, money: d.cost };
}
const helpsLeft = p => Math.max(0, CFG.orderHelps - (p.orderHelp && p.orderHelp.day === dayKey() ? p.orderHelp.ids.length : 0));
function orderView(o, key, owner) {
  const me = world.players[key];
  return { id: o.id, who: o.who, from: o.from, icon: o.icon, text: o.text, need: o.need, got: o.got, end: o.end, owner: owner === key ? null : world.players[owner].name, money: Math.round(orderWorth(orderLeft(o)) * CFG.orderMoney),
    helpers: Object.keys(o.by).filter(k => k !== owner && world.players[k]).map(k => world.players[k].name), can: owner === key || helpsLeft(me) > 0 || me.orderHelp.ids.includes(o.id) };
}
function suppliesView(key) { // stage 10 supply orders (ordersView is the standing orders of stage 11)
  const t = now(), open = k => ((world.players[k].orders || {}).list || []).filter(o => o.end > t).map(o => orderView(o, key, k));
  return { mine: open(key), friends: activePlayers(t).filter(k => k !== key).flatMap(open), helps: helpsLeft(world.players[key]) };
}
function orderFill(key, owner, o, give) {
  const me = world.players[key], p = world.players[owner], worth = orderWorth(give), t = now(), full = orderWorth(o.need);
  const due = (k, w, f) => { const was = o.paid[k] || 0, m = Math.round(w * CFG.orderMoney * f); o.paid[k] = m; return m - was; }; // rounded over the whole order, so small gifts don't pay more
  pay(me.res, give);
  for (const [k, v] of Object.entries(give)) o.got[k] = (o.got[k] || 0) + v;
  o.by[key] = (o.by[key] || 0) + worth;
  const money = due(key, o.by[key], 1); let thanks = 0;
  gain(me.res, { money });
  if (key !== owner) {
    const helped = Object.entries(o.by).filter(([k]) => k !== owner).reduce((a, [, v]) => a + v, 0);
    thanks = due('#thanks', helped, CFG.orderThanks); gain(p.res, { money: thanks });
    const today = dayKey(); if (!me.orderHelp || me.orderHelp.day !== today) me.orderHelp = { day: today, ids: [] };
    if (!me.orderHelp.ids.includes(o.id)) me.orderHelp.ids.push(o.id);
    logTo(owner, '🧺', `${me.name} brought ${amtText(give)} for ${o.who}’s order.${thanks ? ` ${o.who} gave you 🪙 ${thanks} as a thank-you.` : ''}`, true);
  }
  const done = !Object.keys(orderLeft(o)).length; let bub = 0;
  if (done) {
    for (const [k, w] of Object.entries(o.by)) if (world.players[k]) {
      const n = Math.max(1, Math.round(CFG.orderBubbles * w / full)); award(k, n); if (k === key) bub = n;
      st(world.players[k]).orders = (st(world.players[k]).orders || 0) + 1;
    }
    p.orders.list.splice(p.orders.list.indexOf(o), 1);
    logTo(owner, o.icon, `${o.who} on ${o.from} has everything they asked for. Thank you!`);
  }
  if (key !== owner) notify(owner, 'civ', { kind: 'orders' });
  return { money, bubbles: bub, done, who: o.who };
}
function expView(x, key) {
  const t = now(), have = expHave(x, t), me = world.players[key], lm = mods(world.players[x.lead]);
  return { id: x.id, sig: x.sig, kind: x.kind, lvl: x.lvl, x: x.x, y: x.y, lead: world.players[x.lead].name, mine: x.lead === key, bonus: lm.detect ? CFG.expDetect : 0, arrive: x.arrive, here: !!x.here, until: x.arrive + Math.round(CFG.expWaitHours * H / CFG.speed),
    crew: Object.keys(x.crew).map(k => ({ name: world.players[k].name, ships: expShips(x, k).map(s => s.name), arrive: Math.max(...expShips(x, k).map(s => s.mission.arrive)) })), have,
    options: expOptions(x.kind).map(o => ({ id: o.id, chance: Math.round(expChance(o, x.lvl, have[o.skill], lm) * 100), loot: expLoot(o, x.lvl, mods(me), growOf(key)) })) };
}
// the signals as one captain sees them: who is there, and who of their own could go
function signalsView(key) {
  const me = world.players[key], m = mods(me), t = now(), f = growOf(key);
  return (world.signals || []).filter(g => g.end > t).map(g => ({ id: g.id, kind: g.kind, lvl: g.lvl, x: g.x, y: g.y, end: g.end, been: !!g.by[key],
    loot: Object.fromEntries(expOptions(g.kind).map(o => [o.id, expLoot(o, g.lvl, m, f)])), bonus: m.detect ? CFG.expDetect : 0,
    join: (world.expeditions || []).filter(x => x.sig === g.id && !x.crew[key] && Object.keys(x.crew).length < CFG.expCrew).map(x => ({ ...expView(x, key) })),
    ships: g.by[key] ? [] : me.ships.filter(s => canExp(s) && !s.mission && s.hp > 0).map(s => ({ id: s.id, eta: expFly(s, m, g), ...skillsOf(s, m) })) }));
}
const canExp = s => !SHIPS[s.cls].colonize && !SHIPS[s.cls].tour;
// ---------- the welcome-back card (stage 9) ----------
// After a few hours away: what came in, what was raided, what finished. p.lastRes is the stockpile after their last move.
function recap(key, from, t = now()) {
  const p = world.players[key];
  if (!p.home || t - from < CFG.recapHours * H) return;
  const old = p.recap, start = old ? old.from : from, change = { ...(old ? old.change : {}) }; // not seen yet: the two absences become one
  if (p.lastRes) for (const k of RES_KEYS) { const d = Math.round((p.res[k] || 0) - (p.lastRes[k] || 0)); if (d) change[k] = (change[k] || 0) + d; }
  const dead = on(10) ? (old && old.starved || 0) + (p.starved || 0) - (p.lastStarved || 0) : 0;
  p.recap = { from: start, to: t, change, ...(dead >= 1 ? { starved: Math.round(dead) } : {}) };
}
function recapView(key) {
  const p = world.players[key], r = p.recap, t = now(); if (!r) return null;
  const wait = {}, crops = { ripe: 0, wilted: 0 };
  for (const id of p.colonies) {
    const pl = world.planets[id], col = pl && pl.colony; if (!col) continue;
    for (const [k, v] of Object.entries(col.buf)) if (v >= 1) wait[k] = (wait[k] || 0) + Math.floor(v);
    for (const x of col.plots) if (x.crop && x.ready <= t) crops[t > wiltAt(pl, x) ? 'wilted' : 'ripe']++;
  }
  const raids = p.reports.filter(x => x.ts > r.from && x.ts <= r.to).map(x => ({ name: FACTIONS[x.faction] ? FACTIONS[x.faction].name : 'raiders', faction: x.faction, planet: x.planet, won: !!x.won, helped: !!x.helped }));
  return { ...r, wait, crops, raids, coming: world.invasions.filter(i => i.owner === key && i.status === 'coming').length,
    done: p.log.filter(e => e.ts > r.from && e.ts <= r.to && /^(Research finished|Your new )|( finished on | reached level )/.test(e.text)).map(e => ({ icon: e.icon, text: e.text.replace(/^(Research finished: [^!]+)!.*$/, '$1.') })).slice(0, 8),
    trips: (p.expTrips || []).filter(x => x.ts > r.from && x.ts <= r.to), choose: (world.expeditions || []).filter(x => x.lead === key && x.here).length };
}
function addReport(key, r) {
  const p = world.players[key];
  p.reports.unshift(r);
  p.reports.length = Math.min(p.reports.length, CFG.reportsMax);
}
// ---------- elite raids (stage 12) ----------
// p.elite = { n: chances made so far, t: when the clock for the next one started, list: [{ id, faction, twist }], run: the one going on }
// Kept apart from world.invasions on purpose: normal raids, nests, standing orders, trophies and tough wins never see them.
const ELITE_WEEK = MONTH.weeks.findIndex(w => w.stage === 12);
const biggest = p => Math.max(1, ...p.colonies.map(id => world.planets[id]).filter(pl => pl && pl.colony).map(pl => devOf(pl.colony)));
function eliteOf(key) { // null until week 2 is open. Chances build up while you are away; with a full store the clock waits
  const p = world.players[key];
  if (!on(12) || !p || !p.home) return null;
  const s = seasonOf(p), open = s.t + ELITE_WEEK * weekMs(), step = CFG.eliteHours * H / CFG.speed, t = now();
  if (!weekOpen(s, ELITE_WEEK)) return null;
  const E = p.elite = p.elite || { n: 0, t: Math.min(t, Math.max(open, since(12) || open)), list: [], run: null };
  const add = () => { // every twist comes once in four, in an order of its own, so the goals never depend on luck
    const n = E.n++, r = rng(hashStr(`${world.seed}:${key}:${Math.floor(n / 4)}`)), bag = Object.keys(TWISTS).map(k => [r(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const q = rng(hashStr(`${world.seed}:${key}:e${n}`)), dev = biggest(p), who = raidersOf(world.planets[p.home], dev); q();
    let x = q() * who.reduce((a, [, w]) => a + w, 0), f = who[0][0]; for (const [k, w] of who) { f = k; if ((x -= w) < 0) break; }
    E.list.push({ id: 'e' + E.n, faction: f, twist: bag[n % bag.length] });
  };
  while (E.n < CFG.eliteStart) add();
  while (E.list.length < CFG.eliteMax && t - E.t >= step) { add(); E.t += step; }
  if (E.list.length >= CFG.eliteMax) E.t = t;
  return E;
}
// What an elite raid comes down to with these ships, supplies and level: the same sums for the preview, the start and the report.
function eliteLook(key, offer, planet, ships, sup = {}, level = 1) {
  const p = world.players[key], m = mods(p), T = TWISTS[offer.twist];
  const inv = { id: 'elite', planet: planet.id, faction: offer.faction, owner: key, alert: true, strength: Math.round(raidStrength({ base: CFG.eliteBase }, biggest(p)) * raidEase(key) * (level === 2 ? CFG.eliteTwo : 1)) };
  const strength = attackPower(inv), plans = {}, power = {}, waves = T.split ? 2 : wavesOf(inv);
  for (const k of Object.keys(ELITE_PLANS)) {
    const ease = x => (x < 1 && k === 'dig' ? x + (1 - x) * CFG.eliteDig : x), all = k === 'dig' ? CFG.eliteDigAll : 0;
    const base = defensePower({ ...inv, jam: ease(T.turret == null ? 1 : T.turret), plan: all + (k === 'guns' ? CFG.elitePlan : 0) }, null, sup).base;
    let fl = 0;
    for (const s of ships) {
      const st = shipStats(s, m), v = st.power * shipVs(s.cls, offer.faction) * (0.5 + 0.5 * s.hp / st.maxHp) * ease(T.ships == null ? 1 : T.ships) * ease(T.fast ? T.fast[s.cls] || T.fast.rest : 1);
      fl += v; if (k === 'guns') power[s.id] = Math.round(v);
    }
    fl = Math.round(fl * auraOf(ships) * (1 + all + (k === 'patrol' ? CFG.elitePlan : 0) + (sup.plating ? CFG.platingPower : 0) + (m.elitePow || 0)));
    const fights = T.split ? [[base, strength * T.split], [fl, strength * T.split]] : Array.from({ length: waves }, () => [(base + fl) / waves, strength / waves]);
    const win = T.split ? Math.round(raidOdds(...fights[0], 1).win * raidOdds(...fights[1], 1).win / 100) : raidOdds(base + fl, strength, waves).win;
    plans[k] = { base, ships: fl, win, fights };
  }
  const out = { strength, waves, plans, power, cost: Object.fromEntries(Object.keys(SUPPLIES).map(k => [k, supplyCost(inv, k)])) };
  if (on(18)) out.rating = scoutOf(Math.max(...Object.values(plans).map(x => x.win)));
  return out;
}
const scoutOf = best => (best < CFG.eliteTough ? 'tough' : best >= CFG.eliteEasy ? 'easy' : 'even'); // stage 18: one word instead of each plan's odds
const eliteTwo = p => !!(p.ranks && p.ranks.captain);
const underRaid = p => p.colonies.some(id => activeInvasion(id));
function eliteAsk(key, body) { // reads and checks what the player put together: { error } or { offer, planet, ships, sup, level, look }
  const p = world.players[key], E = eliteOf(key);
  if (!E) return { error: 'Elite raids start in week 2.' };
  const offer = E.list.find(x => x.id === String(body.offer || '')); if (!offer) return { error: 'That elite raid is gone.' };
  const [planet, bad] = ownColony(key, body.planet); if (bad) return bad;
  const level = Number(body.level || 1); if (level !== 1 && level !== 2) return { error: 'Unknown level.' };
  if (level === 2 && !eliteTwo(p)) return { error: 'Level II opens with the rank of Captain.' };
  const ids = [...new Set(Array.isArray(body.ships) ? body.ships.slice(0, 40).map(String) : [])]; if (ids.length > CFG.eliteShips) return { error: `You can send ${CFG.eliteShips} ships at most.` };
  const ships = [];
  for (const id of ids) {
    const [s, no] = ownShip(p, id); if (no) return no;
    if (!SHIPS[s.cls].combat) return { error: `${s.name} isn’t a fighting ship.` };
    if (s.mission || !p.colonies.includes(s.at)) return { error: `${s.name} isn’t docked at one of your colonies.` };
    if (s.hp <= 0) return { error: `${s.name} needs repairs first.` };
    ships.push(s);
  }
  const sup = {}; for (const k of Array.isArray(body.sup) ? body.sup.slice(0, 4).map(String) : []) { if (!get(SUPPLIES, k)) return { error: 'Unknown supplies.' }; sup[k] = 1; }
  if (sup.plating && !ships.length) return { error: 'There are no ships to plate.' };
  return { offer, planet, ships, sup, level, look: holding(planet, () => eliteLook(key, offer, planet, ships, sup, level)) };
}
function eliteView(key) {
  const E = eliteOf(key), p = world.players[key]; if (!E) return undefined;
  const r = E.run;
  return { list: E.list, next: E.list.length < CFG.eliteMax ? E.t + CFG.eliteHours * H / CFG.speed : null, two: eliteTwo(p), raid: underRaid(p),
    run: r ? { id: r.id, faction: r.faction, twist: r.twist, planet: r.planet, plan: r.plan, level: r.level, ...(on(18) ? { rating: r.rating } : { win: r.win }), strength: r.strength, hitAt: r.hitAt, ships: r.ships.length } : null };
}
function resolveElite(key) {
  const p = world.players[key], r = p.elite.run, f = FACTIONS[r.faction], m = mods(p), pl = world.planets[r.planet], T = TWISTS[r.twist];
  p.elite.run = null;
  let defRoll = 0, alienRoll = 0, held = 0;
  for (const [d, a] of r.fights) { const x = Math.round(d * (0.85 + rand() * 0.3)), y = Math.round(a * (0.85 + rand() * 0.3)); defRoll += x; alienRoll += y; if (x >= y) held++; }
  const won = held === r.fights.length, ships = [], calm = 1 - CFG.tenderGuard * tenders(r.ships.map(id => p.ships.find(x => x.id === id)).filter(Boolean));
  for (const id of r.ships) {
    const s = p.ships.find(x => x.id === id); if (!s) continue;
    const max = shipStats(s, m).maxHp, dmg = Math.min(Math.max(0, Math.floor(s.hp) - 1), Math.round(max * CFG.eliteHurt * (won ? 0.4 : 1) * (0.6 + rand() * 0.4) * (r.sup.plating ? CFG.platingDamage : 1) * calm));
    s.hp -= dmg; s.hpT = r.hitAt; if (s.mission && s.mission.type === 'elite') s.mission = null;
    ships.push({ owner: p.name, name: s.name, cls: s.cls, dmg, hp: Math.floor(s.hp), maxHp: max, destroyed: false });
  }
  const report = { elite: true, id: r.id, ts: r.hitAt, planet: pl ? pl.name : '?', planetId: r.planet, owner: p.name, faction: r.faction, twist: r.twist, plan: r.plan, level: r.level, strength: r.strength, base: r.base, shipPower: r.shipPower,
    defRoll, alienRoll, won, held, waves: r.fights.length, chance: r.win, plans: r.could, sup: Object.keys(r.sup), ships, helpers: [], ...(r.rating ? { rating: r.rating } : {}) };
  if (won) {
    const more = 1 + (m.eliteLoot || 0), loot = scaleAmt(f.reward, CFG.eliteLoot * more * r.strength / f.base), bub = Math.round(CFG.eliteBubbles * more * r.level); gain(p.res, loot); award(key, bub);
    report.loot = loot; report.bubbles = bub;
    const s = seasonOf(p), put = (c, k) => { c[k] = c[k] || []; if (!c[k].includes(r.twist)) c[k].push(r.twist); };
    weeksOf(s).forEach((w, i) => { if (w.stage < 12 || !weekOpen(s, i)) return; const c = weekBox(s, i); c.wins++; put(c, 'twists'); if (r.level === 2) put(c, 'twists2'); }); // week 1 and tough wins are for raids that come by themselves
    p.deeds.elite = (p.deeds.elite || 0) + 1;
    if (on(13) && r.level === 2) p.deeds.elite2 = (p.deeds.elite2 || 0) + 1;
    logTo(key, '🛡️', `Elite raid won! ${pl ? pl.name : 'Your colony'} held against the ${f.name} (${T.name}). Got ${amtText(loot)} and 🫧 ${report.bubbles} Bubbles.`, true);
    if (r.level === 2) broadcast(`🛡️ ${p.name} went looking for trouble and beat a level II elite raid of the ${f.name}.`, p.name);
  } else if (on(18)) {
    if (CFG.eliteLossHours) { p.elite.t += CFG.eliteLossHours * H / CFG.speed; report.delay = CFG.eliteLossHours; }
    report.reason = eliteReason(r);
    logTo(key, f.icon, `The elite raid of the ${f.name} got through (${T.name}). ${report.reason.text}${report.delay ? ` Your next chance comes ${report.delay} hours later.` : ''}`, true);
  } else logTo(key, f.icon, `The elite raid of the ${f.name} got through (${T.name}). Nothing was stolen and nobody died. The battle report says what would have worked better.`, true);
  addReport(key, report);
  if (won) rankUp(key);
  notify(key, 'civ', { kind: 'battle', report });
}
// stage 18: the one main reason an elite raid was lost
function eliteReason(r) {
  const top = Object.keys(r.could).sort((a, b) => r.could[b] - r.could[a])[0], P = ELITE_PLANS[top];
  if (top !== r.plan && r.could[top] - r.win >= CFG.reasonGap) return { kind: 'plan', plan: top, win: r.could[top], text: `The wrong plan for this twist: ${P.icon} ${P.name} would have given ${r.could[top]}% to hold instead of ${r.win}%.` };
  if (r.win >= CFG.reasonLuck) return { kind: 'luck', text: `Bad luck: you had ${r.win}% to hold.` };
  return { kind: 'outnumbered', text: `Too strong for this setup: ${r.win}% to hold with the best plan. Stronger ships, another colony or supplies would have helped.` };
}
function resolveDue(t = now()) {
  let changed = false;
  if (on(12)) for (const [k, p] of Object.entries(world.players)) if (p.elite && p.elite.run && p.elite.run.hitAt <= t) { resolveElite(k); changed = true; }
  for (const inv of world.invasions) if (inv.status === 'coming' && inv.hitAt <= t) { resolveInvasion(inv); changed = true; }
  const before = world.invasions.length;
  world.invasions = world.invasions.filter(i => i.status === 'coming' || t - i.hitAt < 24 * H);
  return changed || before !== world.invasions.length;
}

// ---------- social: shop cosmetics, quests, daily crates, trading, cheers, galaxy events ----------
// Cosmetics never change how the game plays.
const COSMETICS = {
  'sky:candy': { kind: 'sky', name: 'Cotton Candy Sky', icon: '🍭', price: 120, desc: 'Pink and blue swirls over your colony.' },
  'sky:sakura': { kind: 'sky', name: 'Petal Breeze Sky', icon: '🌸', price: 150, desc: 'A soft spring sky with drifting petals.' },
  'sky:galaxy': { kind: 'sky', name: 'Galaxy Sky', icon: '🌌', price: 200, desc: 'Swirling purple nebulas, day and night.' },
  'paint:rainbow': { kind: 'paint', name: 'Rainbow Paint', icon: '🌈', price: 150, desc: 'Every color at once, for any ship.' },
  'paint:gold': { kind: 'paint', name: 'Gold Paint', icon: '🥇', price: 200, desc: 'Shiny! For ships that mean business.' },
  'paint:galaxy': { kind: 'paint', name: 'Galaxy Paint', icon: '🌌', price: 180, desc: 'Deep purple with a starry shine.' },
  'hat:party': { kind: 'hat', name: 'Party Hats', icon: '🥳', price: 80, desc: 'Every colonist gets a party hat.' },
  'hat:flower': { kind: 'hat', name: 'Flower Crowns', icon: '🌼', price: 80, desc: 'Daisy crowns for the whole colony.' },
  'hat:cowboy': { kind: 'hat', name: 'Space Cowboy Hats', icon: '🤠', price: 120, desc: 'Yee-haw, in zero gravity.' },
  'hat:crown': { kind: 'hat', name: 'Tiny Crowns', icon: '👑', price: 160, desc: 'Royalty, every last one of them.' },
  'flag:heart': { kind: 'flag', name: 'Heart Flag', icon: '💖', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:star': { kind: 'flag', name: 'Star Flag', icon: '⭐', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:moon': { kind: 'flag', name: 'Moon Flag', icon: '🌙', price: 60, desc: 'A flag for your colony and your map tag.' },
  'flag:paw': { kind: 'flag', name: 'Paw Flag', icon: '🐾', price: 60, desc: 'A flag for your colony and your map tag.' },
  // earned with ranks and weekly goals
  'flag:rookie': { kind: 'flag', name: 'Rookie Flag', icon: '🎖️', stage: 11, from: 'Rookie rank', desc: 'You won a raid because you were ready for it.' },
  'flag:scout': { kind: 'flag', name: 'Scout Flag', icon: '🧭', stage: 11, from: 'Weekly goal', desc: 'For those who know their enemy.' },
  'sky:dawn': { kind: 'sky', name: 'Ember Dawn Sky', icon: '🌅', stage: 11, from: 'Heroic goal', desc: 'The first light after a night you should have lost.' },
  'paint:crimson': { kind: 'paint', name: 'Captain’s Crimson', icon: '⭐', stage: 12, from: 'Captain rank', desc: 'Raiders know this red, and they don’t like it.' },
  'flag:storm': { kind: 'flag', name: 'Storm Flag', icon: '⚡', stage: 12, from: 'Weekly goal', desc: 'For those who have an answer to everything.' },
  'sky:ion': { kind: 'sky', name: 'Ion Storm Sky', icon: '⚡', stage: 12, from: 'Heroic goal', desc: 'You asked for this weather.' },
  'flag:guild': { kind: 'flag', name: 'Guild Flag', icon: '🎯', stage: 13, from: 'Weekly goal', desc: 'You know your weak spot, and you held it.' },
  'sky:forge': { kind: 'sky', name: 'Forge Light Sky', icon: '🔥', stage: 13, from: 'Heroic goal', desc: 'The warm glow of a colony that can do every job.' },
  'paint:hero': { kind: 'paint', name: 'Hero’s Violet', icon: '👑', stage: 14, from: 'Hero rank', desc: 'Worn by those who brought down the Hive Ark.' },
  'flag:ark': { kind: 'flag', name: 'Ark Buster Flag', icon: '⚔️', stage: 14, from: 'The Hive Ark', desc: 'You helped bring down the Hive Ark.' },
  'flag:monument': { kind: 'flag', name: 'Monument Flag', icon: '🏛️', stage: 14, from: 'The monument', desc: 'You helped build the monument where the Ark fell.' },
  'sky:starfall': { kind: 'sky', name: 'Starfall Sky', icon: '🌠', stage: 14, from: 'Heroic goal', desc: 'The night the Ark came down.' },
  // earned in co-op events, not sold
  'flag:lantern': { kind: 'flag', name: 'Star Lantern Flag', icon: '🏮', desc: 'Earned by helping light the Great Star Lantern.' },
  'flag:museum': { kind: 'flag', name: 'Museum Flag', icon: '🏛️', desc: 'For everyone, once the museum is complete.' },
  'sky:museum': { kind: 'sky', name: 'Museum Night Sky', icon: '🏛️', desc: 'For everyone, once the museum is complete.' },
  'hat:helmet': { kind: 'hat', name: 'Mothership Buster Helmets', icon: '⛑️', desc: 'Earned by helping bring down the Harrower Mothership.' },
};
const EVENTS = {
  festival: { name: 'Harvest Festival', icon: '🌾', desc: 'Crops come out 30% bigger everywhere!', hours: 4, eff: { cropYield: 0.3 } },
  meteor: { name: 'Meteor Shower', icon: '☄️', desc: 'Explorers bring back 60% more, and rare finds are likelier.', hours: 4, eff: { exploreLoot: 0.6, exploreRare: 0.15 } },
  orerush: { name: 'Comet Ore Rush', icon: '🌠', desc: 'Mines dig 30% faster everywhere.', hours: 4, eff: { mineRate: 0.3 } },
  drive: { name: 'Star Lantern Drive', icon: '🏮', desc: 'Everyone chips in resources to light the Great Star Lantern. Reach the goal together and every helper gets Bubbles, a reward crate and the Lantern flag.', hours: 8, coop: true },
  mothership: { name: 'Harrower Mothership', icon: '🛸', desc: 'A Harrower mothership has entered the galaxy and is stripping it bare. Send fighting ships to strike it together. Bring it down in time and every pilot gets Bubbles, salvage and Buster helmets.', hours: 6, coop: true },
};
// small thank-yous for finishing a tutorial chapter (once each)
const TUTORIAL = { basics: { food: 40, metal: 40 }, build: { metal: 60, minerals: 40 }, farm: { food: 60 }, collect: { energy: 40, metal: 40 }, hab: { minerals: 60 }, research: { science: 30 }, ships: { metal: 80, energy: 40 }, hub: { food: 50, metal: 50 }, enemy: { metal: 60, energy: 40 }, market: { minerals: 50, energy: 50 }, alien: { science: 40, titanium: 10 }, pets: { food: 60 } };
const EV_POINTS = { food: 1, energy: 1, metal: 1, minerals: 1, science: 2, crystal: 6, titanium: 6, quantum: 25, alientech: 40 };
const QUESTS = [
  { id: 'found', icon: '🚀', name: 'Land your first colony', reward: { metal: 60, food: 60 }, test: p => !!p.home },
  { id: 'harvest', icon: '🌾', name: 'Harvest a crop', reward: { food: 80, energy: 40 }, test: p => st(p).harvests >= 1 },
  { id: 'research', icon: '🧪', name: 'Finish your first research', reward: { science: 40 }, test: p => p.tech.length >= 1 },
  { id: 'cozy', icon: '🏘️', name: 'Make a colony Settled (habitability 40)', reward: { metal: 150, minerals: 100 }, bubbles: 10, test: p => bestTier(p) >= 1 },
  { id: 'spaceport', icon: '🛰️', name: 'Build a Spaceport', reward: { metal: 120, energy: 60 }, test: p => fleetCap(p) > CFG.fleetBase },
  { id: 'ship', icon: '🚀', name: 'Build your first ship', reward: { metal: 80, energy: 60 }, test: p => st(p).shipsBuilt >= 1 || p.ships.length >= 1 },
  { id: 'explore', icon: '🔭', name: 'Discover a planet', reward: { science: 40, crystal: 10 }, bubbles: 10, test: p => st(p).discoveries >= 1 },
  { id: 'cheer', icon: '💖', name: 'Cheer for a friend’s colony', reward: { food: 60, science: 10 }, test: p => st(p).cheers >= 1 },
  { id: 'trade', icon: '🤝', name: 'Trade with someone or send a gift', reward: { metal: 80, minerals: 80 }, test: p => st(p).trades >= 1 },
  { id: 'colony2', icon: '🏳️', name: 'Settle a second colony', reward: { food: 200, metal: 200 }, bubbles: 20, test: p => p.colonies.length >= 2 },
  { id: 'defend', icon: '🛡️', name: 'Repel an alien raid', reward: { metal: 150, energy: 100 }, bubbles: 10, test: p => st(p).wins >= 1 },
  { id: 'helper', icon: '🤗', name: 'Help defend a friend’s colony', reward: { titanium: 10, science: 40 }, bubbles: 10, test: p => st(p).helped >= 1 },
  { id: 'event', icon: '🌟', name: 'Help in a co-op galaxy event', reward: { science: 60 }, bubbles: 10, test: p => st(p).events >= 1 },
  { id: 'thriving', icon: '🌈', name: 'Make a colony Thriving (habitability 65)', reward: { crystal: 25, titanium: 20 }, bubbles: 20, test: p => bestTier(p) >= 2 },
  { id: 'tech10', icon: '🎓', name: 'Finish 10 researches', reward: { quantum: 3, science: 100 }, bubbles: 20, test: p => p.tech.length >= 10 },
];
function st(p) { return (p.stats = p.stats || { harvests: 0, shipsBuilt: 0, discoveries: 0, wins: 0, helped: 0, trades: 0, cheers: 0, events: 0 }); }
function bestTier(p) {
  let t = 0;
  for (const id of p.colonies) { const pl = world.planets[id]; if (pl && pl.colony) { settle(pl); t = Math.max(t, derive(pl).tier); } }
  return t;
}
function dayKey(t = now()) { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function dailyReward(streak, f = 1) {
  const s = clamp(streak, 1, 7);
  const r = { food: 80 + 20 * s, metal: 80 + 20 * s, energy: 50 + 10 * s, minerals: 50 + 10 * s, science: 10 * s, money: 15 + 5 * s };
  if (s >= 4) r.crystal = 5 * (s - 3);
  if (streak % 7 === 0) r.quantum = 1;
  return growAmt(r, f);
}
function nextStreak(p, t = now()) {
  const y = dayKey(t - 24 * H);
  return p.daily && p.daily.day === y ? p.daily.streak + 1 : 1;
}
function cleanAmt(o) {
  if (!o || typeof o !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (!has(RES, k) || RES[k].mat) return null;
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
    if (n > 0) out[k] = n;
  }
  return out;
}
function activePlayers(t = now()) { return Object.entries(world.players).filter(([, p]) => p.home && t - (p.seen || 0) < CFG.invasionActiveDays * 24 * H).map(([k]) => k); }
function activeEvent(t = now()) { const e = world && world.event; return e && e.status === 'on' && e.end > t ? e : null; }
function settleAll(t = now()) { for (const p of Object.values(world.planets)) if (p.colony) settle(p, t); }
function addNews(text) {
  if (!world) return;
  world.news = world.news || [];
  world.news.unshift({ ts: now(), text });
  world.news.length = Math.min(world.news.length, 25);
}
function startEvent(kind) {
  const t = now(), E = EVENTS[kind], n = Math.max(1, activePlayers(t).length);
  settleAll(t); // bonuses only count from now on
  world.nextEv = (world.nextEv || 0) + 1;
  world.event = { id: 'e' + world.nextEv, kind, start: t, end: t + Math.round(E.hours * H / CFG.speed), status: 'on', goal: kind === 'drive' ? 2000 + 1500 * n : kind === 'mothership' ? 250 + 300 * n : 0, progress: 0, contrib: {}, attacked: [] };
  broadcast(`${E.icon} Galaxy event: ${E.name}! ${E.desc} Open the 🌟 Hub in Star Colonies.`);
  for (const k of Object.keys(world.players)) notify(k, 'civ', { kind: 'event', event: eventView(k) });
  save();
  return world.event;
}
function finishEvent(success) {
  const ev = world.event, E = EVENTS[ev.kind], t = now();
  if (!ev || ev.status !== 'on') return;
  settleAll(Math.min(t, ev.end));
  ev.status = 'done'; ev.success = !!success; ev.ended = Math.min(t, ev.end);
  const helpers = Object.keys(ev.contrib);
  if (E.coop) {
    for (const k of helpers) {
      const p = world.players[k];
      if (!p) continue;
      const c = ev.contrib[k];
      if (success) {
        st(p).events++;
        let loot, bub;
        if (ev.kind === 'drive') { loot = { science: 40 + Math.round(c / 20), crystal: 10, quantum: 1, money: 40 }; bub = 10 + Math.min(20, Math.round(c / 100)); }
        else { loot = { metal: 150, crystal: 15, alientech: 1 + (c >= 100 ? 1 : 0), money: 60 }; bub = 10 + Math.min(25, Math.round(c / 15)); }
        loot = growAmt(loot, growOf(k));
        gain(p.res, loot); award(k, bub);
        const cos = ev.kind === 'drive' ? 'flag:lantern' : 'hat:helmet';
        const newCos = !p.cosmetics.includes(cos);
        if (newCos) p.cosmetics.push(cos);
        logTo(k, E.icon, `${E.name} complete! Thanks for helping. You got ${amtText(loot)}, 🫧 ${bub} Bubbles${newCos ? ` and the ${COSMETICS[cos].name}` : ''}.`, true);
      } else {
        const loot = { science: 15 };
        gain(p.res, loot);
        logTo(k, E.icon, `${E.name} ended before the goal (${Math.floor(ev.progress)}/${ev.goal}). Thanks for trying! Here’s ${amtText(loot)}.`);
      }
    }
    broadcast(success ? `${E.icon} The galaxy did it! ${ev.kind === 'drive' ? 'The Great Star Lantern is shining' : 'The Harrower Mothership is wreckage'}, thanks to ${helpers.map(k => world.players[k].name).join(', ')}.`
      : `${E.icon} ${E.name} is over. The galaxy got ${Math.round(ev.progress / ev.goal * 100)}% of the way there.`);
  } else broadcast(`${E.icon} The ${E.name} is over. Thanks for playing!`);
  world.lastEvent = { kind: ev.kind, success: ev.success, ended: ev.ended, helpers: helpers.map(k => world.players[k] && world.players[k].name).filter(Boolean) };
  world.nextEventAt = t + Math.round((CFG.eventGapHours[0] + rand() * (CFG.eventGapHours[1] - CFG.eventGapHours[0])) * H / CFG.speed);
  for (const k of Object.keys(world.players)) notify(k, 'civ', { kind: 'event', event: null });
}
function eventView(key) {
  const ev = activeEvent();
  if (!ev) return null;
  const E = EVENTS[ev.kind];
  return { id: ev.id, kind: ev.kind, name: E.name, icon: E.icon, desc: on(9) && ev.kind === 'meteor' ? 'Explorers and expeditions bring back 60% more, and rare finds are likelier.' : E.desc, coop: !!E.coop, start: ev.start, end: ev.end, goal: ev.goal, progress: Math.floor(ev.progress), mine: Math.floor(ev.contrib[key] || 0), helpers: Object.keys(ev.contrib).length, attacked: ev.attacked };
}
function tradeView(tr, key) { return { id: tr.id, fromName: tr.fromName, toName: tr.toName || null, give: tr.give, want: tr.want, note: tr.note, made: tr.made, expires: tr.expires, mine: tr.from === key, forMe: tr.to === key }; }
function contractView(c, key) { return { id: c.id, buyerName: c.buyerName, sellerName: c.sellerName || null, toName: c.toName || null, pay: c.pay, res: c.res, share: c.share, hours: c.hours, status: c.status, made: c.made, expires: c.expires, start: c.start || null, taxFrom: c.taxFrom || null, end: c.end || null, got: Math.floor(c.got || 0), cancelReq: !!c.cancelReq, cancelled: !!c.cancelled, mine: c.buyer === key, selling: c.seller === key, forMe: c.status === 'open' && c.to === key }; }
function contractsFor(key) { // an ended contract shows once to each side ("ended · you got N"), then it is gone for them
  const out = world.contracts.filter(c => (c.buyer === key || c.seller === key || (c.status === 'open' && (!c.to || c.to === key))) && !(c.status === 'done' && (c.seen || {})[key]));
  for (const c of out) if (c.status === 'done') (c.seen = c.seen || {})[key] = 1;
  return out.map(c => contractView(c, key));
}
const soldShare = (key, res) => world.contracts.filter(c => c.status === 'active' && c.seller === key && c.res === res).reduce((a, c) => a + c.share, 0);
function tradesFor(key) { return world.trades.filter(tr => !tr.to || tr.to === key || tr.from === key).map(tr => tradeView(tr, key)); }
function leaders() {
  return Object.values(world.players).filter(p => p.home).map(p => {
    let dev = 0, cheers = 0;
    for (const id of p.colonies) { const pl = world.planets[id]; if (pl && pl.colony) { dev += devOf(pl.colony); cheers += pl.colony.cheers || 0; } }
    return { name: p.name, rank: rankOf(p), dev, colonies: p.colonies.length, tech: p.tech.length, trophies: Object.values(p.trophies).reduce((a, b) => a + b, 0), discoveries: st(p).discoveries, cheers };
  }).sort((a, b) => b.dev - a.dev || b.tech - a.tech).slice(0, 20);
}
function hubView(key) {
  const p = world.players[key], today = dayKey();
  const opened = !!p.daily && p.daily.day === today;
  return {
    project: on(7) ? { ...projectView(key), leftToday: pledgeLeft(p) } : undefined,
    season: on(11) && p.home ? seasonView(key) : undefined,
    exchange: on(17) && p.home ? exchView(key) : undefined,
    ...(on(37) ? { bargains: bargainsView(key) } : {}), ...(on(10) ? { orders: suppliesView(key), museum: museum() } : {}),
    daily: { opened, streak: opened ? p.daily.streak : nextStreak(p), reward: dailyReward(opened ? p.daily.streak + 1 : nextStreak(p), growOf(key)) },
    quests: QUESTS.map(q => ({ id: q.id, icon: q.icon, name: q.name, reward: q.reward, bubbles: q.bubbles || 0, done: !!q.test(p), claimed: p.quests.includes(q.id) })),
    trades: tradesFor(key), contracts: contractsFor(key), event: eventView(key), lastEvent: world.lastEvent || null, nextEventAt: world.nextEventAt || null,
    leaders: leaders(), news: world.news || [], cosmetics: cosOf(p),
    players: Object.entries(world.players).filter(([k, x]) => k !== key && x.home).map(([, x]) => x.name).sort(),
  };
}

// ---------- named colonists (from the Legacy build: same names there, same people) ----------
const FIRST = ['Ada', 'Bram', 'Cleo', 'Dov', 'Esme', 'Finn', 'Greta', 'Hal', 'Iris', 'Jory', 'Kit', 'Lena', 'Milo', 'Nell', 'Oren', 'Pia', 'Quill', 'Rosa', 'Sol', 'Tova', 'Ugo', 'Vera', 'Wren', 'Xan', 'Yara', 'Zed', 'Ansel', 'Bea', 'Cass', 'Dara', 'Eli', 'Fern', 'Gus', 'Hana', 'Ivo', 'June'];
const LAST = ['Abara', 'Brightwater', 'Castell', 'Dunmore', 'Ekwe', 'Farrow', 'Gale', 'Holm', 'Ishida', 'Juno', 'Kestrel', 'Lark', 'Moreau', 'Nakai', 'Okafor', 'Pell', 'Quint', 'Rook', 'Sato', 'Teague', 'Underhill', 'Vance', 'Wilde', 'Yoon'];
const TRAITS = {
  green: { name: 'Green Thumb', desc: 'Grew up on a farm deck.' }, spark: { name: 'Sparky', desc: 'Can fix any generator.' },
  digger: { name: 'Digger', desc: 'Happiest underground.' }, cheer: { name: 'Cheerful', desc: 'Keeps everyone going.' },
  brave: { name: 'Steady Nerves', desc: 'Was there for the raids.' }, quiet: { name: 'Quiet', desc: 'Says little, sees a lot.' },
  sharp: { name: 'Sharp Eyes', desc: 'Spots things others miss.' }, builder: { name: 'Builder', desc: 'Raised half the old domes.' },
};
function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function citizensOf(pl, all = false) {
  const col = pl.colony, n = Math.max(1, Math.floor(col.pop)), r = rng(hashStr(pl.id + ':' + col.founded)), keys = Object.keys(TRAITS);
  const out = [];
  for (let i = 0; i < (all ? n : Math.min(n, 30)); i++) out.push({ id: pl.id + '-' + i, name: FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)], trait: keys[Math.floor(r() * keys.length)], colony: pl.name });
  return out;
}
// ---------- citizen lives (stage 27) ----------
// Every colonist is a person with a home, a family and an age. Nobody arrives from nowhere any more: every new colonist
// is born, to a grown-up in a home with room. Kids grow 1 year an hour and start work at 12. Raids only take grown-ups.
// The numbers (pop, growth per hour, housing, crew) are exactly today's: this only names, sorts and ages them.
const FOLK = { workAge: 12, yearMs: 3600000, homeCap: 6 };
function folkHomes(pl) {
  const col = pl.colony, d = derive(pl), out = [];
  const pods = Math.max(1, Math.ceil(CFG.basePop / FOLK.homeCap));
  for (let i = 0; i < pods; i++) out.push({ label: 'Landing pod', icon: '🏠' });
  col.buildings.filter(b => b.kind === 'dome').forEach((b, n) => { for (let l = 1; l <= b.level; l++) out.push({ label: `Dome ${n + 1}, level ${l}`, icon: '🏠' }); });
  while (out.length * FOLK.homeCap < d.housing) out.push({ label: 'Spare rooms', icon: '🏠' });
  return out;
}
const folkAge = (p, t = now()) => { const yrs = (t - p.t0) / FOLK.yearMs; return p.age0 < FOLK.workAge ? Math.floor(Math.min(p.age0 + yrs, FOLK.workAge + Math.max(0, p.age0 + yrs - FOLK.workAge) / 24)) : Math.floor(p.age0 + yrs / 24); };
const isKid = (p, t) => folkAge(p, t) < FOLK.workAge;
const fullName = p => `${p.first} ${p.last}`;
function folkPerson(r, home, last, age0, t) {
  const keys = Object.keys(TRAITS);
  return { id: 'f' + Math.floor(r() * 1e9).toString(36), first: FIRST[Math.floor(r() * FIRST.length)], last, age0, t0: t, home, trait: keys[Math.floor(r() * keys.length)], born: age0 === 0 ? t : null };
}
// a quiet line in the colony log: births happen about 3 times an hour, too often for a popup each
function folkLog(key, icon, text) { const p = world.players[key]; if (!p) return; p.log.unshift({ ts: now(), icon, text, alert: false }); p.log.length = Math.min(p.log.length, CFG.logMax); }
function syncFolk(pl) {
  const col = pl.colony, t = now(), homes = folkHomes(pl), r = rng(hashStr(pl.id + ':folk:' + (col.folkN || 0) + ':' + (col.folk ? col.folk.length : 0)));
  const n = Math.max(1, Math.floor(col.pop));
  const inHome = h => col.folk.filter(p => p.home === h).length, bigsIn = h => col.folk.filter(p => p.home === h && !isKid(p, t));
  if (!col.folk) { // first time (a new colony, or one from before this feature): everyone here is a grown-up, in families
    col.folk = []; col.lost = col.lost || [];
    let h = 0;
    while (col.folk.length < n) {
      const last = LAST[Math.floor(r() * LAST.length)], size = Math.min(n - col.folk.length, 2 + Math.floor(r() * 3));
      for (let i = 0; i < size; i++) col.folk.push(folkPerson(r, Math.min(h, homes.length - 1), last, 20 + Math.floor(r() * 40), t));
      h++;
    }
  }
  for (const p of col.folk) if (p.home >= homes.length) p.home = homes.map((_, k) => k).find(k => inHome(k) < FOLK.homeCap) ?? 0; // a lost dome: move in where there's room
  // fewer colonists than people (housing shrank, a dome was knocked down): grown-ups without kids at home move away first, never kids
  while (col.folk.length > n) {
    const bigs = col.folk.filter(p => !isKid(p, t)), lone = bigs.filter(p => !col.folk.some(q => q.home === p.home && isKid(q, t)) || bigsIn(p.home).length > 1);
    const p = (lone.length ? lone : bigs.length ? bigs : col.folk).slice(-1)[0];
    col.folk.splice(col.folk.indexOf(p), 1); folkLog(col.owner, '🧳', `${fullName(p)} found no room on ${pl.name} and moved away.`);
  }
  // every new colonist is a baby, born to a grown-up in a home with room
  while (col.folk.length < n) {
    col.folkN = (col.folkN || 0) + 1;
    let fam = homes.map((_, h) => h).filter(h => inHome(h) < FOLK.homeCap && bigsIn(h).length);
    if (!fam.length) { // the grown-ups' homes are full: a couple (or one grown-up) moves into an empty home first
      const empty = homes.map((_, h) => h).find(h => inHome(h) === 0);
      if (empty == null) break; // no room at all: can't happen while pop < housing, but never make a baby with no home
      const from = homes.map((_, h) => h).filter(h => bigsIn(h).length).sort((a, b) => inHome(b) - inHome(a))[0];
      if (from == null) break; // every grown-up is away (on holiday, say): no baby until one is home. This used to crash the tick
      const movers = bigsIn(from).slice(-2);
      movers.forEach(p => { p.home = empty; }); folkLog(col.owner, '🏠', `${movers.map(fullName).join(' and ')} moved into a home of their own (${homes[empty].label}).`);
      fam = [empty];
    }
    const h = fam.sort((a, b) => inHome(a) - inHome(b))[0], parents = bigsIn(h).slice(0, 2), b = folkPerson(r, h, parents[0].last, 0, t);
    b.parents = parents.map(p => p.first);
    col.folk.push(b);
    folkLog(col.owner, '🍼', `${fullName(b)} was born on ${pl.name}, to ${b.parents.join(' and ')}.`);
  }
  for (const p of col.folk) if (p.age0 < FOLK.workAge && !p.grown && !isKid(p, t)) {
    p.grown = t;
    const job = folkJobs(pl)[p.id];
    logTo(col.owner, '🎂', `${fullName(p)} turned ${FOLK.workAge} and started work${job ? ' at the ' + job : ''}.`);
    const empty = homes.map((_, k) => k).find(k => inHome(k) === 0);
    if (empty != null) { p.home = empty; folkLog(col.owner, '🏠', `${fullName(p)} moved into a home of their own (${homes[empty].label}).`); }
  }
  return homes;
}
function folkJobs(pl) {
  const col = pl.colony, t = now(), out = {}, slots = [];
  for (const b of col.buildings) { const c = (BUILD[b.kind].crew || 0) * b.level; for (let i = 0; i < c; i++) slots.push(BUILD[b.kind].name); }
  let k = 0;
  for (const p of col.folk || []) if (!isKid(p, t) && k < slots.length) out[p.id] = slots[k++];
  return out;
}
// kids left with no grown-up at home move in with a family that has room
function folkOrphans(pl) {
  const col = pl.colony, t = now(), homes = folkHomes(pl), moved = [];
  for (let h = 0; h < homes.length; h++) {
    const here = col.folk.filter(p => p.home === h);
    if (!here.length || here.some(p => !isKid(p, t))) continue;
    const to = homes.map((_, k) => k).filter(k => k !== h && col.folk.some(p => p.home === k && !isKid(p, t)) && col.folk.filter(p => p.home === k).length + here.length <= FOLK.homeCap)[0];
    if (to == null) continue;
    here.forEach(p => { p.home = to; });
    moved.push(`${here.map(p => p.first).join(' and ')} moved in with the ${col.folk.find(p => p.home === to && !isKid(p, t)).last} family`);
  }
  return moved;
}
// raids take grown-ups only; returns who was lost
function folkKill(pl, killed, faction) {
  const col = pl.colony, t = now(); syncFolk(pl);
  const adults = col.folk.filter(p => !isKid(p, t)), take = [];
  const n = Math.min(killed, Math.max(0, adults.length - 1));
  for (let i = 0; i < n; i++) take.push(adults.splice(Math.floor(rand() * adults.length), 1)[0]);
  col.folk = col.folk.filter(p => !take.includes(p));
  const lost = take.map(p => ({ name: fullName(p), trait: TRAITS[p.trait].name, age: folkAge(p, t), kids: col.folk.filter(q => isKid(q, t) && q.last === p.last && (q.parents || []).includes(p.first)).map(q => `${q.first} (${folkAge(q, t)})`), ts: t, faction: FACTIONS[faction].name }));
  col.lost = [...lost, ...(col.lost || [])].slice(0, 12);
  return { n, lost, kidsSafe: col.folk.filter(p => isKid(p, t)).length, moved: folkOrphans(pl) };
}
// hunger (stage 10) takes grown-ups only: the kids and at least one grown-up are always left, as in raids
function folkFloor(pl) { const col = pl.colony, t = now(); syncFolk(pl); const kids = col.folk.filter(p => isKid(p, t)).length; return kids + Math.min(1, col.folk.length - kids); }
function folkStarve(pl) {
  const col = pl.colony, t = now(), n = Math.max(1, Math.floor(col.pop)), gone = [];
  while (col.folk.length > n) {
    const bigs = col.folk.filter(p => !isKid(p, t)); if (bigs.length <= 1) break;
    const lone = bigs.filter(p => !col.folk.some(q => q.home === p.home && isKid(q, t)) || bigs.filter(q => q.home === p.home).length > 1), p = (lone.length ? lone : bigs).slice(-1)[0];
    col.folk.splice(col.folk.indexOf(p), 1); gone.push(p);
  }
  if (!gone.length) return;
  const lost = gone.map(p => ({ name: fullName(p), trait: TRAITS[p.trait].name, age: folkAge(p, t), kids: col.folk.filter(q => isKid(q, t) && q.last === p.last && (q.parents || []).includes(p.first)).map(q => `${q.first} (${folkAge(q, t)})`), ts: t, cause: 'hunger' }));
  col.lost = [...lost, ...(col.lost || [])].slice(0, 12);
  folkLog(col.owner, '🕯️', `${gone.map(fullName).join(', ')} died of hunger on ${pl.name}. The kids were fed first.`);
  folkOrphans(pl);
}
// tourists: grown-ups go, kids stay home; a home with kids keeps at least one grown-up
function folkTourGo(pl, n) {
  const col = pl.colony, t = now(); syncFolk(pl);
  const go = [];
  for (const p of [...col.folk].reverse()) {
    if (go.length >= n || isKid(p, t)) continue;
    const kids = col.folk.some(q => q.home === p.home && isKid(q, t)), bigs = col.folk.filter(q => q.home === p.home && !isKid(q, t) && !go.includes(q)).length;
    if (kids && bigs <= 1) continue;
    go.push(p);
  }
  while (go.length < n) { const p = col.folk.find(q => !isKid(q, t) && !go.includes(q)); if (!p) break; go.push(p); }
  col.folk = col.folk.filter(p => !go.includes(p));
  return go;
}
function folkTourBack(pl, people, back) {
  const col = pl.colony; syncFolk(pl);
  const homes = folkHomes(pl), list = (people || []).slice(0, back);
  for (const p of list) { const old = col.folk.filter(q => q.home === p.home).length < FOLK.homeCap ? p.home : null; p.home = old ?? homes.map((_, k) => k).find(k => col.folk.filter(q => q.home === k).length < FOLK.homeCap) ?? 0; col.folk.push(p); }
}
// ---------- moving between colonies (stage 28) ----------
// A shuttle takes a whole home (kids go with their family) or some grown-ups (never a home's last grown-up with kids) to another
// of your colonies. They pay on boarding, are away for the flight (no taxes, no work) and move into a home with room when they land.
const moveEach = key => Math.max(CFG.move.money, Math.round(moneyPerHour(key) * CFG.move.hours)); // Money per grown-up
function movePrice(key, adults, kids) {
  const k = adults + kids * CFG.move.kidShare;
  return { money: Math.round(moveEach(key) * k), food: Math.round(CFG.move.food * k) };
}
const movesOf = p => p.moves || []; // read only: a view must not add an empty list to the save
const movingTo = (p, id) => movesOf(p).filter(m => m.to === id).reduce((a, m) => a + m.folk.length, 0);
const moveMs = (a, b) => travelMs(dist(a, b), CFG.move.spd) + Math.round(CFG.move.boardMin * 60000 / CFG.speed);
const moveRoom = (p, pl) => Math.max(0, Math.floor(derive(pl).housing - pl.colony.pop + 1e-9) - movingTo(p, pl.id)); // room left, after the shuttles already on the way
function movePick(pl, body) { // who boards: { go } or { e }
  const col = pl.colony, t = now(), homes = syncFolk(pl);
  if (body.home != null && body.home !== '') {
    const h = Math.floor(Number(body.home));
    if (!(h >= 0 && h < homes.length)) return { e: 'No such home.' };
    const fam = col.folk.filter(p => p.home === h);
    if (!fam.length) return { e: 'Nobody lives in that home.' };
    if (fam.length > CFG.move.seats) return { e: `A shuttle has ${CFG.move.seats} seats.` };
    return { go: fam };
  }
  const n = Math.floor(Number(body.n));
  if (!(n >= 1 && n <= CFG.move.seats)) return { e: `A shuttle takes 1 to ${CFG.move.seats} grown-ups.` };
  const go = [];
  for (const p of [...col.folk].reverse()) { // the newest grown-ups first; a home with kids keeps one grown-up
    if (go.length >= n || isKid(p, t)) continue;
    const kids = col.folk.some(q => q.home === p.home && isKid(q, t)), bigs = col.folk.filter(q => q.home === p.home && !isKid(q, t) && !go.includes(q)).length;
    if (kids && bigs <= 1) continue;
    go.push(p);
  }
  if (go.length < n) return { e: go.length ? `Only ${go.length} grown-up${go.length === 1 ? '' : 's'} can go: every family with kids keeps a grown-up at home.` : 'Nobody can go: every grown-up here is the last one at home with kids. Move a whole family instead.' };
  return { go };
}
function folkMoveIn(pl, people, from) { // new neighbours: one home together if there is one with room, else wherever there is room
  if (!people.length) return;
  const col = pl.colony, t = now(), homes = syncFolk(pl), inHome = h => col.folk.filter(q => q.home === h).length, ids = homes.map((_, h) => h);
  const whole = ids.filter(h => inHome(h) + people.length <= FOLK.homeCap).sort((a, b) => inHome(a) - inHome(b))[0];
  for (const x of people) {
    x.home = whole ?? ids.filter(h => inHome(h) < FOLK.homeCap).sort((a, b) => inHome(a) - inHome(b))[0] ?? 0;
    x.moved = t; x.from = from;
    col.folk.push(x);
  }
  col.pop = round(col.pop + people.length, 3);
}
function moveArrive(p, key, mv, t) {
  p.moves.splice(p.moves.indexOf(mv), 1); if (!p.moves.length) delete p.moves;
  const to = world.planets[mv.to], from = world.planets[mv.from], mine = pl => pl && pl.colony && pl.colony.owner === key;
  const room = pl => { settle(pl, t); return Math.max(0, Math.floor(derive(pl).housing - pl.colony.pop + 1e-9)); };
  const fit = (pl, list) => { if (!list.length || !mine(pl)) return []; const r = room(pl); return r >= list.length ? list : list.some(x => isKid(x, t)) ? [] : list.slice(0, r); }; // a family with kids stays together
  const landed = fit(to, mv.folk), rest = mv.folk.filter(x => !landed.includes(x)), back = fit(from, rest), gone = rest.filter(x => !back.includes(x));
  folkMoveIn(to, landed, from ? from.name : '');
  if (mine(from)) folkMoveIn(from, back, from.name);
  const who = list => list.length <= 3 ? list.map(fullName).join(', ').replace(/, ([^,]*)$/, ' and $1') : `${list.length} people`;
  if (landed.length) logTo(key, '🚚', `${who(landed)} moved in on ${to.name}${landed.length > 1 ? ', in a home together' : ''}. Welcome to the neighbourhood!`);
  if (back.length) logTo(key, '🚚', `${to && to.colony ? to.name + ' had no room' : 'Their new colony is gone'}, so ${who(back)} flew back to ${from.name}.`, true);
  if (gone.length) logTo(key, '🚚', `${who(gone)} found no room anywhere and settled on another world.`, true);
  notify(key, 'civ', { kind: 'colony', planet: mv.to });
}
function moveView(planet) { // the People tab's shuttle box
  const col = planet.colony, p = world.players[col.owner], t = now(), M = CFG.move;
  const name = id => (world.planets[id] || {}).name || 'a lost colony';
  return {
    each: moveEach(col.owner), food: M.food, kidShare: M.kidShare, seats: M.seats, keep: M.keep, atOnce: M.atOnce, busy: movesOf(p).length, raid: !!activeInvasion(planet.id),
    dests: p.colonies.filter(id => id !== planet.id && world.planets[id] && world.planets[id].colony).map(id => { const pl = world.planets[id]; return { id, name: pl.name, room: moveRoom(p, pl), ms: moveMs(planet, pl), raid: !!activeInvasion(id) }; }),
    trips: movesOf(p).filter(m => m.to === planet.id || m.from === planet.id).map(m => ({ n: m.folk.length, kids: m.folk.filter(x => isKid(x, t)).length, names: m.folk.map(fullName), out: m.from === planet.id, from: name(m.from), to: name(m.to), arrive: m.arrive })),
  };
}
function folkView(pl) {
  const col = pl.colony, t = now(), homes = syncFolk(pl), jobs = folkJobs(pl);
  const person = p => ({ id: p.id, name: fullName(p), age: folkAge(p, t), kid: isKid(p, t), trait: p.trait, job: jobs[p.id] || null, home: p.home, inWork: isKid(p, t) ? Math.max(0, Math.round((FOLK.workAge - (p.age0 + (t - p.t0) / FOLK.yearMs)) * 60)) : 0, here: Math.max(0, Math.floor((t - (p.born || col.founded)) / 864e5)), born: p.born || null, moved: p.moved || null, from: p.from || null, parents: p.parents || null, grown: p.grown || null, tn: TRAITS[p.trait].name, td: TRAITS[p.trait].desc, suit: hashStr(p.last) % 6 }); // a family wears one suit colour
  const people = col.folk.map(person), d = derive(pl);
  return {
    workAge: FOLK.workAge, cap: FOLK.homeCap,
    homes: homes.map((h, i) => { const m = people.filter(p => p.home === i), ln = {}; m.forEach(p => { const l = p.name.split(' ')[1]; ln[l] = (ln[l] || 0) + 1; }); const top = Object.entries(ln).sort((a, b) => b[1] - a[1])[0]; return { ...h, name: m.length ? (top && top[1] >= 2 ? `${top[0]} home` : 'Shared home') : 'Empty home', members: m }; }),
    kids: people.filter(p => p.kid).sort((a, b) => b.age - a.age), adults: people.filter(p => !p.kid).length, lost: col.lost || [],
    births: people.filter(p => p.born).sort((a, b) => b.born - a.born).slice(0, 4),
    nextBirth: Math.floor(col.pop) < d.housing ? Math.max(1, Math.round((1 - (col.pop % 1)) / Math.max(0.001, CFG.popGrowthPerHour * Math.max(0.2, d.habTotal / 50) * (1 + CFG.mealGrowth * (d.fed ? 1 : 0))) * 60)) : null,
    full: Math.floor(col.pop) >= d.housing,
  };
}
const petHome = key => { const p = world.players[key]; return p.petAt && p.colonies.includes(p.petAt) ? p.petAt : p.home; };

// ---------- the galaxy project ----------
function project() {
  if (!world.project) world.project = { i: 0, stage: 1, given: 0, goal: projectGoal(0), by: {} };
  return world.project;
}
const projectPts = k => EV_POINTS[k] * (CFG.projectWeight[k] ?? 1); // what one of these is worth to a project
const pledgedToday = p => p.pledged && p.pledged.day === dayKey() ? p.pledged.n : 0;
const pledgeLeft = p => Math.max(0, CFG.projectDayPoints - pledgedToday(p));
// Cuts a gift down to what still counts today, before anything is paid: common things go in first, rare ones and Bubbles last.
function trimPledge(give, bub, left) {
  const out = { give: {}, bub: 0, pts: 0 };
  for (const k of Object.keys(EV_POINTS)) {
    const n = Math.min(give[k] || 0, Math.floor((left - out.pts) / projectPts(k)));
    if (n > 0) { out.give[k] = n; out.pts += n * projectPts(k); }
  }
  out.bub = Math.min(bub, Math.floor((left - out.pts) / CFG.bubblePoints)); out.pts += out.bub * CFG.bubblePoints;
  return out;
}
const projectGoal = i => PROJECTS[i] ? Math.round(PROJECTS[i].goal * (0.5 + 0.5 * Math.max(1, activePlayers().length))) : 0; // fixed when a stage starts
function projectView(key) {
  const j = project(), P = PROJECTS[j.i];
  return { done: PROJECTS.slice(0, j.i).map(x => ({ name: x.name, icon: x.icon, desc: x.desc })), total: PROJECTS.length, now: P ? { name: P.name, icon: P.icon, desc: P.desc, stage: j.stage, stages: P.stages, given: Math.floor(j.given), goal: j.goal, mine: Math.floor(j.by[key] || 0), helpers: Object.keys(j.by).length } : null };
}
function pledgePoints(key, pts) {
  const j = project();
  j.given += pts; j.by[key] = (j.by[key] || 0) + pts;
  while (PROJECTS[j.i] && j.given >= j.goal) {
    const P = PROJECTS[j.i], names = Object.keys(j.by).map(k => world.players[k] && world.players[k].name).filter(Boolean), last = j.stage >= P.stages;
    for (const k of Object.keys(j.by)) if (world.players[k]) { award(k, 15); logTo(k, P.icon, `${P.name}: stage ${j.stage} of ${P.stages} is finished. Thanks for building it! 🫧 15 Bubbles.`); }
    broadcast(last ? `${P.icon} The ${P.name} is complete! ${P.desc} Built by ${names.join(', ')}.` : `${P.icon} ${P.name}: stage ${j.stage} of ${P.stages} is finished.`);
    const extra = j.given - j.goal;
    if (last) { settleAll(); world.perks = world.perks || {}; for (const [k, v] of Object.entries(P.perks)) world.perks[k] = (world.perks[k] || 0) + v; j.i++; j.stage = 1; } else j.stage++;
    j.by = {}; j.goal = projectGoal(j.i); j.given = PROJECTS[j.i] ? extra : 0;
    if (extra > 0 && PROJECTS[j.i]) j.by[key] = extra;
  }
}

// ---------- views ----------
function colonyView(planet, viewerKey) {
  settle(planet);
  const col = planet.colony, own = col.owner === viewerKey;
  const d = derive(planet);
  const inv = activeInvasion(planet.id);
  const v = {
    planet: planetView(planet, viewerKey), own, owner: col.ownerName, ownerKey: col.owner, founded: col.founded, theme: col.theme || 'day',
    pop: round(col.pop, 2), buildings: col.buildings.map(b => ({ id: b.id, kind: b.kind, level: b.level, done: b.done, started: b.started, dep: b.dep ?? null, ...(own && on(26) && b.top > b.level ? { againMs: buildMs(b.kind, b.level + 1, modsOf(col.owner), b.top) } : {}), ...(own && on(32) && !BUILD[b.kind].decor && b.level >= CFG.maxLevel ? { ...(b.level < CFG.top32 ? { up: upCost(b.kind, b.level + 1), upMs: buildMs(b.kind, b.level + 1, modsOf(col.owner)) } : {}), ...(b.lapse ? { lapse: 1 } : {}) } : {}) })),
    plots: col.plots.map(p => { const w = wiltAt(planet, p); return { crop: p.crop, planted: p.planted, ready: p.ready, wilt: w === Infinity ? null : w }; }), farmUp: col.farmUp, ...(on(37) ? { reseed: col.reseed || '' } : {}), derived: d, t: col.t,
    docked: dockedAt(planet).map(s => ({ id: s.id, cls: s.cls, name: s.name, paint: s.paint })),
    invasion: inv ? { ...invasionView(inv), ...(own && on(8) ? { plan: raidPlan(inv) } : {}) } : null,
    trophies: (world.players[col.owner] || {}).trophies || {},
    cheers: col.cheers || 0, ...(on(37) ? { cheerUp: { until: cheersOn(col) ? col.cheerUp.until : 0, by: cheersOn(col) ? col.cheerUp.by || [] : [], plus: CFG.cheer37.plus, hours: CFG.cheer37.hours } } : {}), hat: col.hat || null, flag: col.flag || null, ownerPres: presLoc(col.owner) === planet.id && !(walkers[planet.id] || {})[col.owner] ? presOf(world.players[col.owner]) : null, ownerHere: presLoc(col.owner) === planet.id, ...(on(34) ? { visitors: visitorsAt(planet.id, viewerKey) } : {}), walkers: walkersAt(planet.id, viewerKey), tourists: toursAt(planet.id),
    cheered: !!viewerKey && !!world.players[viewerKey] && (world.players[viewerKey].cheered || {})[planet.id] === dayKey(),
  };
  if (on(13) && (roleOf(col) || col.look)) v.look = col.look || roleOf(col); // how it looks, for every visitor
  if (on(32)) { v.wonder = col.wonder ? { on: !!col.wonder.on, at: col.wonder.at } : null; if (own) v.upkeep = upkeepOf(col); }
  v.people = citizensOf(planet).slice(0, 14).map(c => c.name);
  if (on(27)) { // citizen lives: everyone has a home, a family and an age
    v.folk = folkView(planet);
    const walk = v.folk.homes.flatMap(h => h.members).filter(m => m.age >= 4); // babies stay home in their bubble pods
    walk.sort((a, b) => (b.kid ? 1 : 0) - (a.kid ? 1 : 0)); // the kids are out playing, so they're in the sample you see
    v.people = walk.slice(0, 14).map(c => c.name);
    v.kidNames = v.folk.kids.filter(k => k.age >= 4).map(k => k.name);
    v.suits = Object.fromEntries(walk.slice(0, 14).map(m => [m.name, m.suit]));
  }
  if (own) {
    if (on(28) && v.folk) v.move = moveView(planet);
    if (on(10)) v.feast = { until: feasting(col) ? col.feast : 0, cost: feastCost(col), hours: CFG.feastHours, bonus: CFG.feastBonus };
    if (on(10)) v.hunger = { hours: col.hungry || 0, grace: hungerGrace(), rate: CFG.starveRate, floor: CFG.starveFloor };
    if (on(6)) { v.pet = petHome(col.owner) === planet.id; v.shieldReady = (col.shieldUsed || '') !== dayKey(); }
    if (on(11)) v.orders = holding(planet, () => ordersPage(planet));
    if (on(19)) { v.guards = !!col.guards; if (col.calmTo > now()) v.calmTo = col.calmTo; }
    if (on(13)) v.role = { open: rolesOpen(col.owner), id: col.role && col.role.id || null, on: !!roleOf(col), from: col.role && col.role.id ? col.role.from : null, look: col.look || null, next: roleNext(world.players[col.owner], col), looks: !!world.players[col.owner].ranks && !!world.players[col.owner].ranks.commander, packs: packsOf(world.players[col.owner]), packAt: roleOf(col) && ROLES[col.role.id].pack ? col.role.pack + CFG.packHours * H / CFG.speed : null };
    v.buf = col.buf;
    if (damaged(col)) v.fix = col.fix;
    if (on(24)) v.land = { n: col.land || 0, max: CFG.landMax, cost: landPrice(col) };
    if (on(24) && modsOf(col.owner).autoBuild) v.autoBuild = !world.players[col.owner].noAuto;
    v.yields = Object.fromEntries(Object.keys(CROPS).map(k => [k, { yield: cropYield(planet, k), ms: growMs(planet, k), locked: cropLocked(planet, k) }]));
    v.buildMs = Object.fromEntries(Object.keys(BUILD).map(k => [k, [1, 2, 3, 4, 5].map(L => buildMs(k, L, modsOf(viewerKey)))]));
  }
  return v;
}
// who is walking around which colony right now (memory only, not saved): planetId -> { key: { name, pres, f, d, t } }
const walkers = {};
const emoteAt = {}; // key -> last emote time (memory)
const WALK_TTL = 30000; // a visitor who stops pinging for this long has left
function walkersAt(pid, except) {
  const m = walkers[pid]; if (!m) return [];
  const t = now();
  for (const [k, w] of Object.entries(m)) if (t - w.t > WALK_TTL) delete m[k];
  if (!Object.keys(m).length) { delete walkers[pid]; return []; }
  return Object.entries(m).filter(([k]) => k !== except).map(([k, w]) => ({ id: k, name: w.name, pres: w.pres, f: w.f, d: w.d, wave: w.wave || 0 }));
}
function pushWalkers(pid, skip) { // the owner and every visitor there sees everyone else
  const pl = world.planets[pid], to = new Set([pl && pl.colony && pl.colony.owner, ...Object.keys(walkers[pid] || {})]);
  const ownerHere = !!(pl && pl.colony && presLoc(pl.colony.owner) === pid);
  for (const k of to) if (k && k !== skip) notify(k, 'civ', { kind: 'walkers', planet: pid, list: walkersAt(pid, k), ownerHere });
}
const lastAt = {}; // key -> own colony the president last walked (memory)
// where a president is right now: the colony they are walking, else the own colony they last walked, else their home
function presLoc(k) {
  const t = now();
  for (const [id, m] of Object.entries(walkers)) if (m[k] && t - m[k].t <= WALK_TTL) return id;
  const p = world.players[k], la = lastAt[k], pl = la && world.planets[la];
  if (pl && pl.colony && pl.colony.owner === k) return la;
  return p ? p.home : null;
}
function visitView(p, planetId) {
  const pay = p.visitPay && p.visitPay.day === dayKey() ? p.visitPay.got : 0, pl = world.planets[planetId], host = pl && pl.colony && pl.colony.owner;
  if (!on(24)) { const v = (p.visits || {})[planetId]; return { greeted: !!(v && v.greeted), paidToday: pay, share: CFG.visit.greetShare }; }
  const shakeAt = host ? ((p.shakes || {})[host] || 0) + CFG.visit.greetEveryH * H : 0; // when the Handshake button comes back
  return { greeted: shakeAt > now(), shakeAt, paidToday: pay };
}
// a player's Money per hour right now: colony taxes + markets, plus Money contracts coming in, minus the ones going out
function moneyPerHour(k) {
  const rateOf = k2 => { let m = 0; for (const id of (world.players[k2] || {}).colonies || []) { const pl = world.planets[id]; if (pl && pl.colony) m += derive(pl).rates.money || 0; } return m; };
  const t = now(); let m = rateOf(k);
  for (const c of world.contracts || []) if (c.res === 'money' && c.status === 'active' && c.end > t && t >= (c.taxFrom || 0)) {
    const flow = rateOf(c.seller) * c.share / 100;
    if (c.buyer === k) m += flow; if (c.seller === k) m -= flow;
  }
  return Math.max(0, m);
}
function planetView(p, viewerKey) {
  const known = p.explored || (p.colony && p.colony.owner === viewerKey);
  const v = { id: p.id, sys: p.sys, x: p.x, y: p.y, size: p.size, hue: p.hue, ring: p.ring, moon: p.moon, explored: !!known, home: p.home };
  if (!known) { if (viewerKey && modsOf(viewerKey).detect) v.type = p.type; return v; }
  Object.assign(v, { name: p.name, type: p.type, deposits: p.deposits, habBase: p.habBase, discoveredBy: p.discoveredBy });
  if (p.colony) {
    settle(p);
    const d = derive(p);
    Object.assign(v, { owner: p.colony.ownerName, ownerKey: p.colony.owner, rank: rankOf(world.players[p.colony.owner]), mine: p.colony.owner === viewerKey, flag: p.colony.flag || null, hab: d.habTotal, tier: d.tier, pop: Math.floor(p.colony.pop), dev: devOf(p.colony), ...(cheersOn(p.colony) ? { cheered: p.colony.cheerUp.until } : {}) });
  }
  const inv = activeInvasion(p.id);
  if (inv) v.invasion = { id: inv.id, faction: inv.faction, hitAt: inv.hitAt };
  return v;
}
// The battle reports are most of every answer, so a page that says it has the newest ones (body.rk) doesn't get them again.
const repKey = p => (p.reports.length ? `${p.reports[0].id}:${p.reports[0].ts}:${p.reports.length}` : '');
let pageHas; // of the request that is being answered
function playerView(key) {
  const p = world.players[key], m = mods(p);
  return {
    res: p.res, home: p.home, colonies: p.colonies, log: p.log, tech: p.tech, research: p.research, yard: p.yard,
    ships: p.ships.map(s => shipView(s, m)), reports: pageHas && pageHas === repKey(p) ? undefined : p.reports, trophies: p.trophies, mods: m,
    maxColonies: maxColonies(p), fleetCap: fleetCap(p), seen: p.seen, protectedUntil: (p.made || 0) + Math.round(CFG.newPlayerShieldHours * H / CFG.speed),
    ...(isAdmin(key) ? { admin: true, seed: world.seed } : {}), cosmetics: cosOf(p), tut: p.tut, pres: { ...presOf(p), owned: p.pres.owned }, event: eventView(key), dailyReady: !!p.home && !(p.daily && p.daily.day === dayKey()),
    questsReady: QUESTS.filter(q => !p.quests.includes(q.id) && q.test(p)).length,
    invasions: world.invasions.filter(i => i.status === 'coming').map(i => invasionView(i)), nest: on(8) ? nestView(key) : undefined, foodCap: on(8) ? foodCap(p) : undefined,
    ...(on(11) && p.home ? { rank: rankOf(p), seasonReady: seasonReady(p), away: p.away } : {}),
    ...(on(12) ? { elite: eliteView(key) } : {}),
    ...(on(14) ? { ark: arkView(key), monument: monumentView(key), signal: world.signal || null } : {}),
    ...(on(16) && p.home ? { market: marketView(key) } : {}),
    ...(on(24) ? { alien: { have: p.alien || {}, all: alienSum(p), cost: alienCost(p) }, deep: p.deep || {}, deepNext: Object.fromEntries(Object.keys(DEEP).map(k => [k, { cost: labCost(p, 'deep:' + k), ms: labMs(p, 'deep:' + k), lock: deepLocked(p, k) }])), off: { ship: perkOf(p, 'yard'), lab: perkOf(p, 'lab') } } : {}),
    ...(on(26) ? { labFast: round(labFast(p), 3), labHaste: round((mods(p).haste || 0) + labFast(p), 3) } : {}), // how much faster research goes: from labs, and in all
    ...(on(20) ? { fares: { explore: tripCost(p, 'explore'), colonize: tripCost(p, 'colonize') } } : {}),
    ...(on(9) ? { signals: signalsView(key), trips: p.expTrips || [], exps: (world.expeditions || []).filter(x => x.crew[key]).map(x => expView(x, key)), recap: recapView(key) } : {}), ...(on(10) ? { museum: museumCount() } : {}),
  };
}
const STATIC = {
  CFG: { tiers: CFG.tiers, maxLevel: CFG.maxLevel, costGrowth: CFG.costGrowth, timeGrowth: CFG.timeGrowth, builders: CFG.builders, speed: CFG.speed, tour: CFG.tour, demolishRefund: CFG.demolishRefund, exploreRange: CFG.exploreRange, travelBaseMin: CFG.travelBaseMin, travelUnit: CFG.travelUnit, repairCostPerHp: CFG.repairCostPerHp, repairMoneyPerHp: CFG.repairMoneyPerHp, rushPerMin: CFG.rushPerMin, rushMin: CFG.rushMin, shipUpgradeGrowth: CFG.shipUpgradeGrowth, turretDefense: CFG.turretDefense, light: { alert: CFG.alertDefenseBonus, overflowKeep: CFG.overflowKeep, offlineHours: CFG.offlineHours, wiltYield: CFG.wiltYield, shieldBubbles: CFG.shieldBubbles, repairBubblesPerHp: CFG.repairBubblesPerHp, bubblePoints: CFG.bubblePoints, mealBonus: CFG.mealBonus, mealGrowth: CFG.mealGrowth, mealReserve: CFG.mealReserve, foodCapPerStorage: CFG.foodCapPerStorage, projectDayPoints: CFG.projectDayPoints, projectWeight: CFG.projectWeight, shieldHours: CFG.newPlayerShieldHours } },
  RES, PTYPES, MINE, RICH, BUILD, CROPS, FARM_UP, THEMES, BRANCHES, TIER_COST, TECH, SHIPS, PAINTS, FACTIONS, PREPS,
  COSMETICS, EVENTS, EV_POINTS, TUTORIAL, PRES: { parts: PRES_PARTS, prices: CFG.presPrices }, giftsPerDay: CFG.giftsPerDay, maxTrades: CFG.maxTrades, tradeHours: CFG.tradeHours,
  contract: { graceMin: CFG.contractGraceMin, minShare: CFG.contractMinShare, maxShare: CFG.contractMaxShare, maxTotal: CFG.contractMaxTotal, minHours: CFG.contractMinHours, maxHours: CFG.contractMaxHours },
};

// ---------- the API ----------
function ownColony(key, id) {
  const p = get(world.planets, id);
  if (!p || !p.colony) return [null, err('That colony doesn’t exist.', 404)];
  if (p.colony.owner !== key) return [null, err('That isn’t your colony.', 403)];
  settle(p);
  return [p, null];
}
function ownShip(me, id) {
  const s = me.ships.find(x => x.id === String(id || ''));
  if (!s) return [null, err('That ship isn’t in your fleet.', 404)];
  return [s, null];
}
const ok = (key, planet, extra = {}) => ({ me: playerView(key), colony: planet ? colonyView(planet, key) : undefined, ...extra });
// The rule book as the page gets it: whatever belongs to a later stage is left out, so nothing on screen talks about it.
const paintLive = k => { const c = COSMETICS['paint:' + k]; return !c || !c.stage || on(c.stage); };
function staticView() {
  const S = { ...STATIC, CFG: { ...STATIC.CFG, light: { ...STATIC.CFG.light, stage: CFG.lightStage, off: [...CFG.stagesOff, ...Object.keys(CFG.lateStages).map(Number).filter(n => CFG.lightStage >= n && !on(n))], order: orderBonus()[0], orderOther: orderBonus()[1] } } };
  if (!on(32)) S.RES = Object.fromEntries(Object.entries(RES).filter(([, v]) => !v.mat)); // stage 32's materials
  const each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  if (!on(2)) S.PREPS = {};
  if (on(8)) {
    S.SUPPLIES = SUPPLIES;
    if (on(19)) S.GUARDS = { ...GUARDS, bonus: CFG.guardsBonus, money: CFG.guardsMoney, below: CFG.guardsBelow, perDay: CFG.guardsPerDay, calm: CFG.lossShieldHours };
    S.BUILD = { ...BUILD, storage: { ...BUILD.storage, desc: BUILD.storage.desc + ` Each level also makes room for ${CFG.foodCapPerStorage} more Food from your harvests.` } };
  }
  if (on(9)) {
    S.SIGNALS = each(SIGNALS, g => ({ ...g, options: [...g.options, SAFE].map(({ loot, ...o }) => o) })); S.SKILLS = SKILLS;
    S.EXP = { ships: CFG.expShips, crew: CFG.expCrew, waitHours: CFG.expWaitHours, even: CFG.expEven, min: CFG.expMin, max: CFG.expMax, bubbles: CFG.expBubbles, lostMin: CFG.expLostMin };
  }
  if (on(10)) {
    S.SETS = each(SETS, ({ perk, ...g }) => g); S.FINDS = { chance: CFG.findChance, bubbles: CFG.findBubbles };
    S.ORDER = { helps: CFG.orderHelps, bubbles: CFG.orderBubbles, perDay: CFG.ordersPerDay, worth: CFG.orderWorth, money: CFG.orderMoney };
    S.CROPS = each(CROPS, c => ({ ...c })); for (const k of Object.keys(CROPS)) if (CROP_OLD[k]) S.CROPS[k].old = true; else S.CROPS[k].job = CROP_JOB[k];
    S.CFG.light = { ...S.CFG.light, mealReserve: 0, hungerGrace: hungerGrace() }; // from stage 10 they eat the last Food too, and starve after this many hours without
  } else {
    S.COSMETICS = Object.fromEntries(Object.entries(COSMETICS).filter(([k]) => !MUSEUM_GIFTS.includes(k)));
    const { museum: _, ...skies } = THEMES; S.THEMES = skies;
  }
  S.FACTIONS = each(FACTIONS, f => { const { profile, counters, buildDef, immuneOn, counterHint, ...old } = f; return on(3) ? { ...f, counterHint: hintOf(f) } : old; });
  if (on(37)) S.FARM_UP = { ...FARM_UP, replant: { ...FARM_UP.replant, desc: 'Harvested plots plant themselves again with the crop you pick, and ripe crops are brought in just before they wilt.' } };
  if (!on(4)) {
    S.CROPS = each(CROPS, ({ window, ...c }) => c);
    S.BUILD = { ...BUILD, storage: { ...BUILD.storage, desc: 'Holds more between visits, so less goes to waste.' } };
    S.FARM_UP = { ...FARM_UP, replant: { ...FARM_UP.replant, desc: 'Harvested plots plant the same seed again by themselves.' } };
  }
  if (on(11)) { S.ORDERS = ORDERS; S.RANKS = RANKS.map(({ id, name, icon }) => ({ id, name, icon })); }
  for (const k of ['COSMETICS', 'THEMES']) S[k] = Object.fromEntries(Object.entries(S[k]).filter(([, v]) => !v.stage || on(v.stage)));
  S.PAINTS = Object.fromEntries(Object.entries(PAINTS).filter(([k]) => paintLive(k))); // a paint without its shop item would look free to everybody
  if (on(12)) Object.assign(S, { TWISTS, ELITE_PLANS, ELITE: { hours: CFG.eliteHours, max: CFG.eliteMax, mins: CFG.eliteMins, ships: CFG.eliteShips, two: CFG.eliteTwo, hurt: CFG.eliteHurt, bubbles: CFG.eliteBubbles, ...(on(18) ? { scout: [CFG.eliteTough, CFG.eliteEasy], loss: CFG.eliteLossHours } : {}) } });
  if (on(13)) Object.assign(S, { ROLES, PACKS, ROLE: { settle: CFG.roleSettleHours, hours: CFG.roleHours, commander: CFG.roleHoursCommander, foe: CFG.roleFoe, packHours: CFG.packHours, packMax: CFG.packMax, packKeep: CFG.packKeep, below: CFG.packBelow } });
  if (on(17)) S.EXCH = { kinds: BIZ_KINDS, portKinds: BIZ_PORT_KINDS, cost: CFG.bizCost, perColony: CFG.bizPerColony, max: CFG.bizMax, take: CFG.bizTake, start: CFG.bizStart, move: CFG.bizMove, raidWin: CFG.bizRaidWin, raidLoss: CFG.bizRaidLoss, sell: CFG.bizSell, sellBoom: CFG.bizSellBoom, cap: CFG.bizCap, tiers: CFG.bizTiers, tierOff: CFG.bizTierOff, tierNames: BIZ_TIER, dividend: CFG.bizDividend, dividendDays: CFG.bizDividendDays, boom: CFG.bizBoom, bust: CFG.bizBust, status: CFG.bizStatus, broke: CFG.bizBroke, rescue: CFG.bizRescue, rescueDays: CFG.bizRescueDays, rescuePrice: CFG.bizRescuePrice, rescueBonus: CFG.bizRescueBonus, rescueLock: CFG.bizRescueLock, selfDays: CFG.bizSelfDays, selfPrice: CFG.bizSelfPrice, talks: CFG.bizTalks, savvyTiers: CFG.bizSavvyTiers, truth: CFG.bizTruth, roundCost: CFG.bizRoundCost, round: CFG.bizRound, paper: CFG.bizPaper, warEvery: CFG.bizWarEvery, warDays: CFG.bizWarDays, warChest: CFG.bizWarChest, warWin: CFG.bizWarWin, warLose: CFG.bizWarLose, rally: CFG.bizRally };
  if (on(20)) {
    S.CFG.upMoney = { build: CFG.buildMoney, buildFrom: CFG.buildMoneyFrom, ship: CFG.shipMoney, shipFrom: CFG.shipMoneyFrom };
    S.EXCH.deals = { foundX: CFG.bizFoundX, offerDays: CFG.bizOfferDays, bidHours: CFG.bizBidHours, bidMul: CFG.bizBidMul, bidBack: CFG.bizBidBack, bidCool: CFG.bizBidCool };
    S.EXCH.mk = { start: since(20), hours: CFG.mkHours, levels: CFG.bizLevels, growTake: CFG.bizGrowTake, back: CFG.bizBack, backPer: CFG.bizBackPer, backMax: CFG.bizBackMax, cut: CFG.bizCut, reach: CFG.mkReach, goods: [CFG.goodsLow, CFG.goodsTop], goodsHome: CFG.goodsHome };
  }
  if (on(25)) S.CFG.pace = { base: CFG.surveyBase, from: CFG.surveyFrom, per: CFG.surveyPer, max: CFG.surveysAtOnce, settle: CFG.settleHours };
  if (on(16)) S.MARKET = { items: goods(), days: CFG.marketDays, sell: CFG.marketSell };
  if (on(14)) S.ARK = { shieldHours: CFG.arkShieldHours, health: CFG.arkHealth, activeDays: CFG.arkActiveDays, counter: CFG.arkCounter, strikeHours: CFG.arkStrikeHours, awayMin: CFG.arkAwayMin, hurt: CFG.arkHurt, packShips: CFG.arkPackShips, packMax: CFG.arkPackMax, food: CFG.arkFood, metal: CFG.arkMetal, keep: CFG.arkAutoKeep, nextDays: CFG.arkNextDays, heroShare: CFG.arkHeroShare, bubbles: CFG.arkBubbles, packPower: CFG.packPower, monChunk: CFG.monChunk, monFirst: CFG.monFirst, monStep: CFG.monStep, monStatue: CFG.monStatue };
  if (on(24)) {
    S.TECH = Object.fromEntries(Object.entries(S.TECH).map(([k, t]) => [k, { ...t, ...(TECH24[k] || {}) }]));
    S.PTYPES = Object.fromEntries(Object.entries(S.PTYPES).map(([k, t]) => [k, { ...t, ...(PT24[k] || {}) }]));
    S.PREPS = { ...S.PREPS, divert: { ...PREPS.divert, desc: '+50% colony defense. If your standing order fits these aliens, you keep its higher bonus.' },
      evacuate: { ...PREPS.evacuate, desc: `+${pc(CFG.prepOther)} colony defense, raiders can steal nothing, and they can’t destroy the colony. Best for a young colony or a big stockpile when the fight looks lost.` },
      shelter: { ...PREPS.shelter, desc: `+${pc(CFG.prepOther)} colony defense, nobody dies if they break through, half as many building levels are lost, and the repairs take half as long and cost half as much. Best for a big colony when the fight looks lost.` } };
    S.ORDERS = { ...ORDERS, seal: { ...ORDERS.seal, desc: `+${pc(CFG.prepOther)} colony defense. If they win, they can steal nothing and can’t destroy the colony.` }, shelter: { ...ORDERS.shelter, desc: `+${pc(CFG.prepOther)} colony defense. If they win, nobody dies and half as much is wrecked.` } };
    const add = (k, t) => { S.BUILD[k] = { ...S.BUILD[k], desc: S.BUILD[k].desc + ' ' + t }; }; S.BUILD = { ...S.BUILD };
    add('storage', `Each level, in any colony, keeps ${pc(CFG.vaultPer)} more of your stockpile out of reach for raiders (up to ${pc(CFG.vaultMax)}).`);
    add('lab', `Its scientists study the raiders: +${Math.round(1000 * CFG.labDef) / 10}% colony defense per level (up to ${pc(CFG.labDefMax)}).`);
    add('water', `Crops here grow ${pc(CFG.waterPer)} faster per level (up to ${pc(CFG.waterMax)}), and there is room for ${CFG.waterRoom} more colonists per level.`);
    for (const k of ['oxygen', 'water', 'climate', 'park']) add(k, 'In a Paradise it adds Comfort, which opens more building spots.');
    for (const k of Object.keys(BUILD)) if (BUILD[k].decor) add(k, 'Takes no building spot and adds Comfort.');
    S.SHIPS = { ...SHIPS, cargo: { ...SHIPS.cargo, role: `Docked at a colony, adds 250 storage there and ${pc(CFG.cargoBiz)} to the takings of your businesses there. Hauls salvage.` } };
    for (const k of Object.keys(S.SHIPS)) S.SHIPS[k] = { ...S.SHIPS[k], cost: shipBase(k) };
    S.ALIEN = { max: CFG.alienMax, all: CFG.alienAll, lines: Object.fromEntries(Object.entries(ALIEN).map(([k, { name, icon, kind, desc }]) => [k, { name, icon, kind, desc }])) };
    S.ROLES = { ...ROLES, farm: { ...ROLES.farm, gives: `+${pc(CFG.roleMore)} harvests, which also sell for ${CFG.farmSell} Money per Food, and ${pc(CFG.farmRoom)} more room for colonists. Packs Rations.` }, factory: { ...ROLES.factory, gives: `+${pc(CFG.roleMore)} from mines and markets, ${pc(CFG.factoryCap)} more storage, ${pc(CFG.factoryBiz)} more from the businesses there, and one more construction at once. Packs Spare Parts.` } };
    S.DEEP = Object.fromEntries(Object.entries(DEEP).map(([k, { name, icon, desc, step, step2, b }]) => [k, { name, icon, desc, step, step2, b }]));
    S.S24 = { forge: [CFG.forgeAlien, CFG.forgeTitanium], comfortPer: CFG.comfortPer, comfortMax: CFG.comfortMax, fixSlow: CFG.fixSlow, wipe: CFG.wipeStrength, tourHours: on(34) ? CFG.tourHours34 : CFG.tourHours, tourHost: CFG.tourHost };
    S.TIER_COST = TIER_COST.map((x, i) => (x && CFG.techMoney[i] ? { ...x, cost: { ...x.cost, money: CFG.techMoney[i] } } : x));
    S.CFG.upMoney = { ...S.CFG.upMoney, build: CFG.buildMoney24, buildFrom: CFG.buildMoneyFrom24 }; S.CFG.upRare = { from: CFG.buildRareFrom, crystal: CFG.buildCrystal, quantum: CFG.buildQuantum };
    if (on(34)) { S.EXCH.back = { from: CFG.backFrom34, step: CFG.backBoost34, max: CFG.backBoostMax34 }; S.EXCH.ceo = { ...CFG.ceo34 }; S.TOUR34 = { hours: CFG.tourHours34, trips: CFG.tourTrips34 }; }
    if (on(37)) S.CHEER = CFG.cheer37;
    if (on(37)) S.CO = { ...CFG.co37, price: CFG.bizStart * CFG.co37.unit };
    if (on(32)) S.LATE = { top: CFG.top32, from: CFG.maxLevel, upkeep: CFG.upkeep32, matOf: MAT_OF, part: CFG.matPart32, swap: CFG.matSwap32, per: CFG.matPer32, wonders: WONDERS, wonderCost: CFG.wonder32, wonderHours: CFG.wonderHours32, wonderMoney: CFG.wonderMoney32, shipTop: CFG.shipTop32, ships: LATE_SHIPS, mats: LATE_MAT, shipMat: CFG.shipMat32 };
    S.EXCH = { ...S.EXCH, take: CFG.bizTake24, mk: { ...S.EXCH.mk, backMax: CFG.bizBackMax24 }, perks: BIZ_PERK, perkPart: CFG.perkPartner, ...(on(31) ? { stake: { cut: on(34) ? CFG.stakeCut34 : CFG.stakeCut31, perk: CFG.stakePerk31 }, one: { tier: CFG.tiers[CFG.bizTier31].name, hab: CFG.tiers[CFG.bizTier31].min, low: CFG.bizLow31 } } : {}), yield: bizYield(), needs: CFG.bizNeed, sites: Object.fromEntries(Object.entries(BIZ_SITE).map(([k, v]) => [k, v.text])) };
  }
  if (on(5)) { // descriptions that were no longer true (2026-12-18)
    S.CFG.industryHab = CFG.industryHab; S.BUILD = { ...S.BUILD };
    if (on(24)) { S.CFG.rushPerMin = CFG.rushPerMin24; S.CFG.rushMin = CFG.rushMin24; }
    if (on(34)) S.CFG.rushSci = CFG.rushSci34;
    // ChrisChat stage 36: say what each level adds and that the gain stops at the cap, while industry doesn't
    S.BUILD.mine = { ...S.BUILD.mine, desc: S.BUILD.mine.desc + ` Each level adds ${BUILD.mine.hab.infra} Infrastructure (only while Infrastructure is under ${CFG.habCaps.infra}) and takes away ${CFG.industryHab.mine} for industry until you research Clean Extraction.` };
    S.BUILD.spaceport = { ...S.BUILD.spaceport, desc: S.BUILD.spaceport.desc + ` Each level adds ${BUILD.spaceport.hab.tech} Technology (only while Technology is under ${CFG.habCaps.tech}) and takes away ${CFG.industryHab.spaceport} for industry until you research Clean Extraction.` };
    S.BUILD.turret = { ...S.BUILD.turret, desc: S.BUILD.turret.desc.replace(' Raiders target colonies without them.', '') };
  }
  if (on(26)) S.BUILD = { ...S.BUILD, lab: { ...S.BUILD.lab, desc: S.BUILD.lab.desc + ` Every level, in any colony, also makes your research ${Math.round(1000 * CFG.labSpeed) / 10}% faster (up to ${pc(CFG.labSpeedMax)}).` } };
  if (on(25)) S.TIER_COST = S.TIER_COST.map((x, t) => x && { cost: on(26) ? { ...x.cost, science: CFG.techScience25[t] } : x.cost, mins: tierMins(t) });
  if (!on(24)) S.SHIPS = Object.fromEntries(Object.entries(SHIPS).filter(([, v]) => !v.stage));
  if (on(9)) { S.TECH = { ...S.TECH }; for (const [id, x] of Object.entries({ scanners: 'They also bring back more from expeditions.', thrusters: 'Expeditions are faster too.', discovery: 'Rare finds on expeditions too.', detect: `Every risky choice on your expeditions is ${CFG.expDetect * 100}% likelier to work.`, survey: 'Expeditions bring back more too.' })) if (S.TECH[id]) S.TECH[id] = { ...S.TECH[id], desc: S.TECH[id].desc + ' ' + x }; } // exploring never runs out now
  if (!on(5)) S.TECH = Object.fromEntries(Object.entries(TECH).filter(([, t]) => !t.alt).map(([k, { excludes, ...t }]) => [k, t]));
  return S;
}
const techCost = id => { const t = TECH[id].t, c = tierCost(t), m = on(24) ? CFG.techMoney[t] : 0; return m ? { ...c, money: m } : c; };
// stage 25: what a tier costs and how long it takes
const tierCost = t => on(26) ? { ...TIER_COST[t].cost, science: CFG.techScience25[t] } : TIER_COST[t].cost;
const tierMins = t => on(26) ? CFG.techMins26[t] : on(25) ? CFG.techMins25[t] : TIER_COST[t].mins; // stages 25 and 26
const techMs = id => Math.round(tierMins(TECH[id].t) * 60000 / CFG.speed);
function shipBuildMs(cls, planet, m) { return Math.round(SHIPS[cls].mins * 60000 * (1 - 0.08 * (spaceportLevel(planet) - 1)) * (1 + (m.shipBuild || 0)) / (1 + (m.haste || 0)) / CFG.speed); }
const shipUpgradeCost = s => {
  const c = scaleAmt(shipBase(s.cls), 0.6 * CFG.shipUpgradeGrowth ** (s.lvl - 1));
  if (on(20) && s.lvl >= CFG.shipMoneyFrom) c.money = (c.money || 0) + Math.round(CFG.shipMoney * (c.metal || 0));
  return c;
};

function api(key, name, body) {
  const r = play(key, name, body), p = on(9) && world && world.players[key];
  if (p) { p.lastRes = { ...p.res }; if (on(10)) p.lastStarved = p.starved || 0; } // for the welcome-back card
  return r;
}
function play(key, name, body) {
  if (!world) return err('The galaxy is still loading.', 503);
  const t = String(body.type).slice(4);
  const me = player(key, name);
  pageHas = body.rk;
  if (on(17) && exTick(now())) save();
  if (on(2) && resolveDue()) save(); // before me.seen moves: a raid that landed while you were away is an away raid
  if (on(10)) settleMeals([key]); // before me.seen moves (the night was spent without you), and before any colony is worked out on its own
  if (on(4) && now() - (me.seen || 0) > H) for (const id of me.colonies) if (world.planets[id] && world.planets[id].colony) settle(world.planets[id]);
  const last = me.seen || now();
  if (on(11) && me.home && me.seen && now() - me.seen >= CFG.awayReportHours * H) { // raids you missed: one report, kept until you have read it
    const ids = me.reports.filter(r => !r.helped && r.ts > me.seen).map(r => r.id);
    if (ids.length) me.away = { from: me.away ? me.away.from : me.seen, to: now(), ids: [...ids, ...(me.away ? me.away.ids : [])].slice(0, CFG.reportsMax) };
  }
  me.seen = now();
  if (!on(2) && resolveDue()) save();
  if (on(2)) for (const inv of world.invasions) if (inv.owner === key && inv.status === 'coming' && !inv.alert) { inv.alert = true; save(); } // Garrison Alert: you're here for it
  settlePlayer(key);
  if (on(9)) { if (expTick()) save(); recap(key, last); }
  if (on(10)) { museumGift(me); if (orderTick(key)) save(); }
  if (bargainTick(key)) save();
  let planet, e, ship;
  switch (t) {
    case 'state':
      return { me: playerView(key), static: body.static ? staticView() : undefined, now: now() };
    case 'map': {
      return {
        systems: world.systems, planets: Object.values(world.planets).map(p => planetView(p, key)), me: playerView(key),
        traffic: Object.entries(world.players).flatMap(([k, p]) => p.ships.filter(s => s.mission && s.mission.type !== 'event' && s.mission.type !== 'elite' && s.mission.type !== 'ark' && world.planets[s.mission.from] && (s.mission.xy || world.planets[s.mission.to])).map(s => { const ms = s.mission, f = world.planets[ms.from], to = ms.xy || world.planets[ms.to]; return { id: s.id, cls: s.cls, name: s.name, owner: p.name, mine: k === key, paint: s.paint, type: ms.type, pos: shipPos(s), from: { x: f.x, y: f.y }, to: { x: to.x, y: to.y }, depart: ms.depart, arrive: ms.arrive, leave: ms.leave, back: ms.back, there: ms.there }; })),
      };
    }
    case 'found': {
      if (me.home) return err('You already have a home colony.');
      const type = String(body.ptype || '');
      if (!get(PTYPES, type) || !PTYPES[type].home) return err('Pick one of the home world types.');
      const nm = clean(body.name, 20) || makeName(Math.random);
      const counts = world.systems.map(s => Object.values(world.planets).filter(p => p.sys === s.id && p.home).length);
      let sys = counts.indexOf(Math.min(...counts));
      if (counts[sys] >= CFG.homesPerSystem) { // the galaxy is full of homes: open a new system
        const r = rng(world.seed + world.systems.length);
        const i = world.systems.length, cols = 3;
        world.systems.push({ id: i, name: SYS_NAMES[i % SYS_NAMES.length] + ' ' + (Math.floor(i / SYS_NAMES.length) + 2), x: Math.round(200 + (i % cols) * 400 + (r() - 0.5) * 120), y: Math.round(170 + Math.floor(i / cols) * 330), star: STAR_COLORS[i % 4] });
        sys = i; counts[sys] = 0;
      }
      const r = rng(world.seed ^ (world.nextId * 7919));
      const p = newPlanet(r, { type, sys, slot: CFG.planetsPerSystem + counts[sys], home: true, name: nm });
      for (const res of ['metal', 'minerals']) if (!p.deposits.some(d => d.res === res)) p.deposits.unshift({ res, rich: 1 });
      for (const d of p.deposits) if (d.res === 'metal') d.rich = Math.max(d.rich, CFG.homeMetalRich);
      p.deposits = p.deposits.slice(0, 4);
      p.discoveredBy = name;
      newColony(p, key, name, ['dome', 'farm', 'solar', 'mine'], CFG.startPop);
      me.home = p.id;
      me.colonies.push(p.id);
      logTo(key, '🚀', `You landed on ${p.name} and founded your first colony!`);
      save();
      return ok(key, p);
    }
    case 'colony': {
      const p = get(world.planets, body.planet);
      if (!p || !p.colony) return err('No colony there.', 404);
      return { me: playerView(key), colony: colonyView(p, key) };
    }
    case 'collect': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const { got, find } = collectAt(key, planet);
      save();
      return ok(key, planet, { got, find });
    }
    case 'build': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const kind = String(body.kind || ''), d = get(BUILD, kind), col = planet.colony, m = mods(me);
      if (!d) return err('Unknown building.');
      const dv = derive(planet);
      if ((d.tier || 0) > dv.tier) return err(`Needs a ${CFG.tiers[d.tier].name} colony (habitability ${CFG.tiers[d.tier].min}+).`);
      if (d.trophy && !me.trophies[d.trophy]) return err(`Win a battle against the ${FACTIONS[d.trophy].name} to earn this trophy.`);
      if (dv.slotsUsed >= dv.slots && !(on(24) && d.decor)) return err('No room left. Raise habitability to unlock more building spots.');
      if ((d.decor || d.unique) && col.buildings.some(b => b.kind === kind)) return err('You already have one of those here.');
      if (col.buildings.filter(b => b.done).length >= crewsOf(col, m)) return err(damaged(col) ? 'Your builders are repairing the colony after the raid. Wait, or pay for the repairs.' : 'Your builders are busy. Wait for the current construction to finish.');
      const cost = buildCost(d.cost, 1);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      const t0 = now();
      col.buildings.push({ id: 'b' + (++col.nextB), kind, level: 0, started: t0, done: t0 + buildMs(kind, 1, m), dep: null });
      save();
      return ok(key, planet);
    }
    case 'upgrade': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, b = col.buildings.find(x => x.id === body.building), m = mods(me);
      if (!b) return err('That building isn’t there.', 404);
      const d = BUILD[b.kind];
      if (d.decor) return err('Decorations don’t have levels.');
      if (b.done) return err('It’s already being built.');
      if (b.level >= buildTop()) return err('Already at the top level!');
      if (on(32) && b.level >= CFG.maxLevel && tierFor(derive(planet).habTotal) < CFG.bizTier31) return err(`Levels above ${CFG.maxLevel} need a Thriving colony or better.`);
      if (col.buildings.filter(x => x.done).length >= crewsOf(col, m)) return err(damaged(col) ? 'Your builders are repairing the colony after the raid. Wait, or pay for the repairs.' : 'Your builders are busy. Wait for the current construction to finish.');
      const cost = upCost(b.kind, b.level + 1);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.${on(32) && Object.keys(cost).some(k => RES[k].mat) && Object.keys(cost).some(k => RES[k].mat && (me.res[k] || 0) < cost[k]) ? ' Materials come from businesses: run one, or buy shares in other players’ businesses.' : ''}`);
      pay(me.res, cost);
      b.started = now(); b.done = b.started + buildMs(b.kind, b.level + 1, m, b.top);
      save();
      return ok(key, planet);
    }
    case 'wonder': { // stage 32: start this colony's Wonder
      if (!on(32)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const w = wonderStart(key, planet); if (w) return err(w);
      save();
      return ok(key, planet);
    }
    case 'cancel': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, i = col.buildings.findIndex(x => x.id === body.building), b = col.buildings[i];
      if (!b || !b.done) return err('Nothing is being built there.');
      gain(me.res, on(24) && b.started < since(24) ? oldBuildCost(BUILD[b.kind].cost, b.level + 1) : upCost(b.kind, b.level + 1)); // a construction from before stage 24 gives back what it cost then
      if (b.level === 0) col.buildings.splice(i, 1); else b.done = null;
      save();
      return ok(key, planet);
    }
    case 'pres': { // dress your president: colours and hair are free, styles must be owned
      const set = body.set && typeof body.set === 'object' ? body.set : {};
      const next = { ...presOf(me) };
      for (const [k, n] of Object.entries(PRES_PARTS)) {
        if (set[k] === undefined) continue;
        const v = set[k];
        if (!Number.isInteger(v) || v < 0 || v >= n) return err('That outfit part doesn’t exist.');
        if (presPrice(k, v) && !me.pres.owned.includes(k + ':' + v)) return err('Buy that first.');
        next[k] = v;
      }
      Object.assign(me.pres, next);
      save();
      return { me: playerView(key) };
    }
    case 'presbuy': { // buy an outfit piece with Money, and put it on
      const [k, vs] = String(body.item || '').split(':'), v = Number(vs);
      if (!Object.hasOwn(CFG.presPrices, k) || !Number.isInteger(v) || v < 0 || v >= PRES_PARTS[k]) return err('That isn’t for sale.');
      const price = presPrice(k, v);
      if (!price) return err('That one is free: just put it on.');
      if (me.pres.owned.includes(k + ':' + v)) return err('You already own that.');
      const cost = { money: price };
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      me.pres.owned.push(k + ':' + v);
      me.pres[k] = v;
      save();
      return { me: playerView(key), cost };
    }
    case 'rush': { // finish a construction now, for Money
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const b = planet.colony.buildings.find(x => x.id === body.building);
      if (!b || !b.done) return err('Nothing is being built there.');
      const cost = on(34) && body.with === 'science' ? { science: rushCost(b) * CFG.rushSci34 } : { money: rushCost(b) };
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      finish(planet, b); goOn(planet, b, now());
      save();
      return ok(key, planet, { cost });
    }
    case 'repair': { // stage 24: pay for the repairs after a lost raid, so the colony runs at full speed again
      if (!on(24)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const fx = planet.colony.fix; if (!fx) return err('Nothing needs repairs here.');
      if (!canPay(me.res, fx.cost)) return err(`You need ${shortBy(me.res, fx.cost)} more.`);
      pay(me.res, fx.cost); repaired(planet);
      save();
      return ok(key, planet, { cost: fx.cost });
    }
    case 'land': { // stage 24: buy land for one more building spot
      if (!on(24)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, cost = landPrice(col); if (!cost) return err('There is no more land to buy here.');
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost); col.land = (col.land || 0) + 1;
      save();
      return ok(key, planet, { cost });
    }
    case 'autobuild': { // Orbital Assembly: let the crews go on by themselves, or not
      if (!on(24)) return err('Unknown request.');
      if (body.on === false) me.noAuto = true; else delete me.noAuto;
      save();
      return ok(key, null);
    }
    case 'alien': { // a permanent Alien upgrade
      const k = String(body.line || ''); if (!on(24) || !me.home || !has(ALIEN, k)) return err('Unknown upgrade.');
      const n = (me.alien || {})[k] || 0, cost = alienCost(me);
      if (n >= CFG.alienMax) return err('Already at the top level!');
      if (alienSum(me) >= CFG.alienAll) return err(`All ${CFG.alienAll} Alien upgrades are in use. They are for good.`);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      for (const id of me.colonies) if (world.planets[id]) settle(world.planets[id]); // what was made until now counts at the old rate
      pay(me.res, cost); me.alien = { ...(me.alien || {}), [k]: n + 1 };
      logTo(key, ALIEN[k].icon, `${ALIEN[k].name} level ${n + 1}, for good. ${ALIEN[k].desc}`);
      save();
      return ok(key, null);
    }
    case 'forge': { // the Alien Forge: Alien Tech into Titanium
      if (!on(24) || !me.home) return err('Unknown request.');
      const n = Number(body.n === undefined ? 1 : body.n); if (!Number.isInteger(n) || n < 1 || n > 1000) return err('That amount doesn’t look right.');
      const cost = { alientech: CFG.forgeAlien * n }; if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost); gain(me.res, { titanium: CFG.forgeTitanium * n });
      save();
      return ok(key, null, { got: { titanium: CFG.forgeTitanium * n } });
    }
    case 'demolish': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, i = col.buildings.findIndex(x => x.id === body.building), b = col.buildings[i];
      if (!b) return err('That building isn’t there.', 404);
      if (b.done) return err('Cancel the construction first.');
      if (b.kind === 'dome' && col.buildings.filter(x => x.kind === 'dome').length === 1) return err('Your colonists need at least one dome.');
      if (b.kind === 'spaceport' && me.yard && me.yard.at === planet.id) return err('A ship is being built here. Wait for it first.');
      const refund = {};
      for (let L = 1; L <= b.level; L++) for (const [k, v] of Object.entries(scaleCost(BUILD[b.kind].cost, L))) refund[k] = (refund[k] || 0) + Math.floor(v * CFG.demolishRefund);
      gain(me.res, refund);
      col.buildings.splice(i, 1);
      if (b.kind === 'farm') syncPlots(planet);
      col.pop = Math.min(col.pop, derive(planet).housing);
      save();
      return ok(key, planet, { refund });
    }
    case 'mine': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const b = planet.colony.buildings.find(x => x.id === body.building && x.kind === 'mine');
      if (!b || !b.level) return err('That mine isn’t ready.');
      const i = Number(body.deposit), dep = planet.deposits[i];
      if (!dep) return err('No such deposit.');
      const need = mineLevel(dep.res, mods(me));
      if (b.level < need) return err(`${RES[dep.res].name} needs a level ${need} mine.`);
      b.dep = i;
      save();
      return ok(key, planet);
    }
    case 'plant': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, crop = String(body.crop || '');
      if (!get(CROPS, crop)) return err('Unknown seed.');
      const locked = cropLocked(planet, crop);
      if (locked) return err(locked);
      const idx = body.plot === 'all' ? col.plots.map((p, i) => p.crop ? -1 : i).filter(i => i >= 0) : [Number(body.plot)];
      if (!idx.length) return err('All your plots are already planted.');
      let planted = 0;
      for (const i of idx) {
        const p = col.plots[i];
        if (!p) return err('No such plot.');
        if (p.crop) { if (body.plot === 'all') continue; return err('Something is already growing there.'); }
        if (!canPay(me.res, CROPS[crop].seed)) { if (planted) break; return err(`Seeds cost ${shortBy(me.res, CROPS[crop].seed)} more.`); }
        pay(me.res, CROPS[crop].seed);
        p.crop = crop; p.planted = now(); p.ready = p.planted + growMs(planet, crop);
        planted++;
      }
      save();
      return ok(key, planet, { planted });
    }
    case 'reseed': { // what the Auto-Replanter plants: { crop }, or no crop for the same one again
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, crop = String(body.crop || '');
      if (!on(37)) return err('Unknown request.');
      if (!col.farmUp.includes('replant')) return err('This colony has no Auto-Replanter yet.');
      if (crop) { if (!get(CROPS, crop)) return err('Unknown seed.'); const locked = cropLocked(planet, crop); if (locked) return err(locked); col.reseed = crop; } else delete col.reseed;
      save(); return ok(key, planet, {});
    }
    case 'harvest': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const { got, n, replanted, foodLost } = harvestAt(me, planet, body.plot === 'all' ? planet.colony.plots.map((p, i) => i) : [Number(body.plot)]);
      if (!n) return err(body.plot === 'all' ? 'Nothing is ready to harvest yet.' : 'That crop isn’t ready yet.');
      save();
      return ok(key, planet, { got, harvested: n, replanted, ...(foodLost ? { foodLost } : {}) });
    }
    case 'gather': { // harvest and collect in every colony at once: the same as pressing the two buttons in each of them
      if (!on(12) || !me.home) return err('Unknown request.');
      const got = {}; let n = 0, replanted = 0, foodLost = 0, spots = 0;
      for (const id of me.colonies) {
        const pl = world.planets[id]; if (!pl || !pl.colony) continue;
        settle(pl);
        const a = harvestAt(me, pl, pl.colony.plots.map((p, i) => i)), b = collectAt(key, pl);
        n += a.n; replanted += a.replanted; foodLost += a.foodLost; gain(got, a.got); gain(got, b.got);
        if (a.n || Object.keys(b.got).length) spots++;
      }
      save();
      const here = get(world.planets, body.planet);
      return ok(key, here && here.colony && here.colony.owner === key ? here : null, { got, harvested: n, replanted, spots, ...(foodLost ? { foodLost } : {}) });
    }
    case 'elitelook': { // what a raid comes down to, before saying yes. Changes nothing
      if (!on(12)) return err('Unknown request.');
      const a = eliteAsk(key, body); if (a.error) return err(a.error, a.code);
      const pw = eliteLook(key, a.offer, a.planet, me.ships.filter(s => SHIPS[s.cls].combat && !s.mission && s.hp > 0 && me.colonies.includes(s.at))).power;
      if (on(18)) return { look: { strength: a.look.strength, waves: a.look.waves, cost: a.look.cost, power: pw, rating: a.look.rating } }; // the scout's word, not the odds
      return { look: { strength: a.look.strength, waves: a.look.waves, cost: a.look.cost, power: pw, plans: Object.fromEntries(Object.entries(a.look.plans).map(([k, { fights, ...v }]) => [k, v])) } };
    }
    case 'elitestart': {
      if (!on(12)) return err('Unknown request.');
      const a = eliteAsk(key, body); if (a.error) return err(a.error, a.code);
      const plan = String(body.plan || ''), E = me.elite, t0 = now(), cost = {};
      if (!get(ELITE_PLANS, plan)) return err('Choose a battle plan.');
      if (E.run) return err('One elite raid at a time.');
      if (underRaid(me)) return err('Raiders are already on their way to you. Deal with them first.');
      for (const k of Object.keys(a.sup)) gain(cost, a.look.cost[k]);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      const L = a.look, w = L.plans[plan], hitAt = t0 + Math.round(CFG.eliteMins * 60000 / CFG.speed);
      E.list.splice(E.list.indexOf(a.offer), 1);
      E.run = { id: a.offer.id, faction: a.offer.faction, twist: a.offer.twist, planet: a.planet.id, plan, level: a.level, sup: a.sup, ships: a.ships.map(s => s.id), start: t0, hitAt, strength: L.strength, base: w.base, shipPower: w.ships, win: w.win, fights: w.fights,
        could: Object.fromEntries(Object.entries(L.plans).map(([k, v]) => [k, v.win])), ...(L.rating ? { rating: L.rating } : {}) };
      for (const s of a.ships) s.mission = { type: 'elite', from: s.at, to: a.planet.id, depart: t0, arrive: t0, arrived: true, leave: hitAt, back: hitAt };
      save();
      return ok(key, null, on(18) ? { hitAt } : { win: w.win, hitAt });
    }
    case 'farmup': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony, id = String(body.up || ''), u = get(FARM_UP, id);
      if (!u) return err('Unknown upgrade.');
      if (col.farmUp.includes(id)) return err('You already have that.');
      if (u.need.farm && maxFarm(col) < u.need.farm) return err(`Needs a level ${u.need.farm} Farming Station.`);
      if (u.need.tier && derive(planet).tier < u.need.tier) return err(`Needs a ${CFG.tiers[u.need.tier].name} colony.`);
      if (!canPay(me.res, u.cost)) return err(`You need ${shortBy(me.res, u.cost)} more.`);
      pay(me.res, u.cost);
      col.farmUp.push(id);
      if (u.grow) for (const p of col.plots) if (p.crop && p.ready > now()) p.ready = now() + Math.round((p.ready - now()) * (1 - u.grow));
      save();
      return ok(key, planet);
    }
    case 'rename': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const nm = clean(body.name, 20);
      if (nm.length < 2) return err('Planet names need 2–20 characters.');
      planet.name = nm;
      save();
      return ok(key, planet);
    }
    case 'theme': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const th = get(THEMES, body.theme);
      if (!th) return err('Unknown sky.');
      if (th.shop && !me.cosmetics.includes(th.shop)) return err('Get this sky in the 🌟 Hub shop.');
      if (derive(planet).tier < th.tier) return err(`Unlocks when the colony is ${CFG.tiers[th.tier].name}.`);
      planet.colony.theme = String(body.theme);
      save();
      return ok(key, planet);
    }

    // ----- research -----
    case 'research': {
      const id = String(body.tech || ''), tc = get(TECH, id);
      if (on(24) && id.startsWith('deep:') && has(DEEP, id.slice(5))) {
        if (me.research) return err(`Your scientists are busy with ${labName(me.research.id)}.`);
        const lock = deepLocked(me, id.slice(5)); if (lock) return err(lock);
        const cost = labCost(me, id);
        if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
        pay(me.res, cost);
        me.research = { id, started: now(), done: now() + labMs(me, id), paid: cost };
        save();
        return ok(key, null);
      }
      if (!tc || (tc.alt && !on(5))) return err('Unknown research.');
      if (me.tech.includes(id)) return err('Already researched.');
      if (me.research) return err(`Your scientists are busy with ${labName(me.research.id)}.`);
      const rival = (on(5) && tc.excludes || []).find(x => me.tech.includes(x));
      if (rival) return err(`You chose ${TECH[rival].name}, so ${tc.name} is closed to you.`);
      const missing = tc.req.filter(r => !me.tech.includes(r));
      if (missing.length) return err(`Research ${missing.map(r => TECH[r].name).join(' and ')} first.`);
      const cost = labCost(me, id);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      const t0 = now();
      me.research = { id, started: t0, done: t0 + labMs(me, id), ...(on(24) ? { paid: cost } : {}) };
      save();
      return ok(key, null);
    }
    case 'cancelresearch': {
      if (!me.research) return err('Nothing is being researched.');
      gain(me.res, me.research.paid || TIER_COST[TECH[me.research.id].t].cost);
      me.research = null;
      save();
      return ok(key, null);
    }

    // ----- ships -----
    case 'shipbuild': {
      const cls = String(body.cls || ''), c = get(SHIPS, cls), m = mods(me);
      if (!c || c.stage && !on(c.stage)) return err('Unknown ship.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!spaceportLevel(planet)) return err('This colony needs a Spaceport to build ships.');
      if (c.tech && !me.tech.includes(c.tech)) return err(`Needs the ${TECH[c.tech].name} research.`);
      if (me.yard) return err('Your shipyard is already building something.');
      if (me.ships.length >= fleetCap(me)) return err(`Your fleet is full (${fleetCap(me)} ships). Upgrade a Spaceport for more room.`);
      const cost = shipCost(me, cls);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      const t0 = now();
      me.yard = { cls, at: planet.id, started: t0, done: t0 + shipBuildMs(cls, planet, m), ...(on(24) ? { paid: cost } : {}) };
      save();
      return ok(key, null);
    }
    case 'shipcancel': {
      if (!me.yard) return err('Nothing is being built.');
      gain(me.res, me.yard.paid || SHIPS[me.yard.cls].cost);
      me.yard = null;
      save();
      return ok(key, null);
    }
    case 'shipupgrade': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return err('Wait until the ship is home.');
      if (ship.lvl >= shipTop(ship)) return err(on(32) && !LATE_SHIPS.includes(ship.cls) ? 'Only warships and Cargo Ships go above level 5.' : 'Already at the top level!');
      const cost = shipUpCost(me, ship);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      const before = shipStats(ship, mods(me)).maxHp;
      ship.lvl++;
      ship.hp += shipStats(ship, mods(me)).maxHp - before;
      save();
      return ok(key, null);
    }
    case 'shiprepair': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return err('Wait until the ship is home.');
      const missing = Math.ceil(shipStats(ship, mods(me)).maxHp - ship.hp);
      if (missing <= 0) return err('It’s already in perfect shape.');
      if (on(6) && body.pay === 'bubbles') {
        const b = Math.max(1, Math.ceil(missing * CFG.repairBubblesPerHp)), left = spend(key, b);
        if (left === false) return err(`You need 🫧 ${b} Bubbles for that.`);
        ship.hp = shipStats(ship, mods(me)).maxHp;
        save();
        return ok(key, null, { cost: {}, bubbles: left });
      }
      const cost = body.pay === 'money' ? { money: Math.max(1, Math.ceil(missing * CFG.repairMoneyPerHp)) } : { metal: missing * CFG.repairCostPerHp };
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      ship.hp = shipStats(ship, mods(me)).maxHp;
      save();
      return ok(key, null, { cost });
    }
    case 'shippaint': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (!get(PAINTS, body.paint) || !paintLive(body.paint)) return err('Unknown paint.');
      if (has(COSMETICS, 'paint:' + body.paint) && !me.cosmetics.includes('paint:' + body.paint)) return err('Get this paint in the 🌟 Hub shop.');
      ship.paint = String(body.paint);
      save();
      return ok(key, null);
    }
    case 'shiprename': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      const nm = clean(body.name, 20);
      if (nm.length < 2) return err('Ship names need 2–20 characters.');
      ship.name = nm;
      save();
      return ok(key, null);
    }
    case 'shipscrap': {
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      if (ship.mission) return err('Wait until the ship is home.');
      const refund = scaleAmt(shipBase(ship.cls), 0.25);
      gain(me.res, refund);
      me.ships.splice(me.ships.indexOf(ship), 1);
      save();
      return ok(key, null, { refund });
    }
    case 'send': { // explore | colonize | station | tour
      [ship, e] = ownShip(me, body.ship); if (e) return e;
      const kind = String(body.mission || ''), c = SHIPS[ship.cls], m = mods(me), st = shipStats(ship, m);
      const target = get(world.planets, body.planet), from = world.planets[ship.at];
      if (!target) return err('No such planet.', 404);
      if (ship.mission) return err(`${ship.name} is busy.`);
      if (ship.hp <= 0) return err(`${ship.name} needs repairs first.`);
      if (target.id === ship.at) return err('It’s already there.');
      const d = dist(from, target);
      let spd = st.spd;
      if (kind === 'explore') {
        if (!c.explore) return err('Only Explorers and Star Cruisers can explore.');
        if (target.explored) return err('That planet has already been explored.');
        if (!m.deepSpace && d > CFG.exploreRange) return err('Too far for now. Research Deep-Space Charts, or explore from a closer colony.');
        if (Object.values(world.players).some(p => p.ships.some(s => s.mission && s.mission.type === 'explore' && s.mission.to === target.id && !s.mission.arrived) && p === me)) return err('One of your ships is already on its way there.');
        if (on(25) && me.ships.filter(s => s.mission && s.mission.type === 'explore' && !s.mission.arrived).length >= CFG.surveysAtOnce) return err(`You can explore ${CFG.surveysAtOnce} planets at once. Wait until a ship is done.`);
        spd *= 1 + (m.exploreSpeed || 0);
      } else if (kind === 'colonize') {
        if (!c.colonize) return err('You need a Colony Pod to found a colony.');
        if (!target.explored) return err('Explore that planet first.');
        if (target.colony) return err('Someone already lives there.');
        if (me.colonies.length >= maxColonies(me)) return err(`You can run ${maxColonies(me)} colonies for now. Research Deep-Space Charts or Terraforming for more.`);
        if (on(25) && me.ships.some(s => s.mission && s.mission.type === 'colonize' && !s.mission.arrived)) return err('You can settle one planet at a time. Wait until your Colony Pod is done.');
        if (on(25)) for (const p of Object.values(world.players)) if (p.ships.some(s => s.mission && s.mission.type === 'colonize' && s.mission.to === target.id && !s.mission.arrived)) return err(`${p.name} is already settling there.`);
      } else if (kind === 'station') {
        if (!target.colony || target.colony.owner !== key) { // fighting ships fly anywhere you know about (and guard friends' colonies)
          if (!c.combat) return err('Only fighting ships can fly to other worlds. Other ships station at your own colonies.');
          if (!target.explored && !target.colony) return err('Discover that world first.');
        }
      } else if (kind === 'tour') {
        if (!c.tour) return err('Only a Tourist Liner can take tourists.');
        if (!target.colony || target.colony.owner === key) return err('Tourists visit a friend’s colony, not your own.');
        if (!from || !from.colony || from.colony.owner !== key) return err('Tourists board at one of your own colonies.');
        settle(from);
      } else return err('Unknown mission.');
      const fly = travelMs(d, spd), go = fly + (kind === 'explore' ? surveyMs(me, d, m) : kind === 'colonize' ? settleMs(me) : 0), t0 = now(), fare = on(20) ? tripCost(me, kind) : 0;
      if (!canPay(me.res, { money: fare })) return err(`${kind === 'explore' ? 'This trip' : 'Landing there'} costs ${amtText({ money: fare })}.`);
      if (kind === 'tour') {
        const n = Math.min(CFG.tour.seats, Math.floor(from.colony.pop - CFG.tour.keepHome));
        if (n < 1) return err(`${from.name} needs more than ${CFG.tour.keepHome} colonists before anyone can go on holiday.`);
        const folkGo = on(27) ? folkTourGo(from, n) : undefined; // grown-ups go on holiday, kids stay home
        from.colony.pop = round(from.colony.pop - n, 3);
        const stay = Math.round(CFG.tour.stayMin * 60000 / CFG.speed);
        ship.mission = { type: 'tour', folk: folkGo, from: ship.at, to: target.id, home: ship.at, tourists: n, depart: t0, arrive: t0 + go, leave: t0 + go + stay, back: t0 + 2 * go + stay };
        logTo(key, '🛳️', `${ship.name} left ${from.name} with ${n} tourists for ${target.colony.ownerName}’s colony ${target.name}.`);
        save();
        return ok(key, null, { eta: go, tourists: n });
      }
      ship.mission = { type: kind, from: ship.at, to: target.id, depart: t0, arrive: t0 + go, leave: t0 + go, back: kind === 'station' ? null : t0 + go + fly, ...(go > fly ? { there: t0 + fly } : {}) }; // the way back is only the flight; for a pod, only if it can't land
      if (on(20) && kind === 'explore') me.trips = (me.trips || 0) + 1;
      if (fare) { pay(me.res, { money: fare }); if (kind === 'colonize') ship.mission.paid = fare; } // paid back if it can't land
      save();
      return ok(key, null, { eta: go });
    }
    case 'defend': {
      const inv = world.invasions.find(i => i.id === String(body.invasion || '') && i.status === 'coming');
      if (!inv) return err('That invasion is already over.');
      const target = world.planets[inv.planet];
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [];
      if (!ids.length) return err('Pick at least one ship.');
      const sent = [], t0 = now(), m = mods(me);
      for (const id of ids) {
        const s = me.ships.find(x => x.id === id);
        if (!s) return err('That ship isn’t in your fleet.');
        if (!SHIPS[s.cls].combat) return err(`${s.name} isn’t a fighting ship.`);
        if (s.mission) return err(`${s.name} is busy.`);
        if (s.hp <= 0) return err(`${s.name} needs repairs first.`);
        if (s.at === inv.planet) return err(`${s.name} is already there and will defend.`);
        const go = travelMs(dist(world.planets[s.at], target), shipStats(s, m).spd);
        if (t0 + go > inv.hitAt) return err(`${s.name} can’t get there in time (needs ${Math.ceil(go / 60000)} min).`);
        sent.push([s, go]);
      }
      for (const [s, go] of sent) s.mission = { type: 'defend', inv: inv.id, from: s.at, to: inv.planet, depart: t0, arrive: t0 + go, leave: inv.hitAt, back: inv.hitAt + go };
      if (inv.owner !== key) { logTo(inv.owner, '🤝', `${me.name} is sending ${sent.length} ship${sent.length > 1 ? 's' : ''} to help defend ${target.name}!`, true); }
      save();
      return ok(key, null, { sent: sent.length });
    }

    case 'prep': { // one preparation per raid, while the warning runs
      if (!on(2)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.prep || ''), pr = get(PREPS, id), inv = activeInvasion(planet.id);
      if (!pr) return err('Unknown preparation.');
      if (!inv || inv.hitAt <= now()) return err('There’s no raid coming here.');
      if (inv.prep) return err(`You already chose: ${PREPS[inv.prep].name}.`);
      if (prepIs(inv) !== id || id === 'evacuate') usePrep(planet, id); else settle(planet); // the fields fall behind only once
      inv.prep = id;
      if (on(24) && inv.order) inv.was = inv.order;
      delete inv.order;
      logTo(key, pr.icon, `${planet.name}: ${pr.name}. ${pr.desc}`);
      save();
      return ok(key, planet);
    }
    case 'order': { // the standing order of a colony: what it does when raiders come and you are not there
      if (!on(11)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.order || '');
      if (!hasOrders(me)) return err('Standing orders come with the rank of Rookie. Win a raid you prepared for.');
      if (id && !get(ORDERS, id)) return err('Unknown order.');
      if (id) planet.colony.order = id; else delete planet.colony.order;
      save();
      return ok(key, planet);
    }
    case 'guards': { // stage 19: the standing purchase of Hired guards for this colony, on or off
      if (!on(19)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!hasOrders(me)) return err('Standing orders come with the rank of Rookie. Win a raid you prepared for.');
      if (body.on === true) planet.colony.guards = true; else delete planet.colony.guards;
      save();
      return ok(key, planet);
    }
    case 'rolelook': { // what every role would do here. Changes nothing
      if (!on(13)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (!rolesOpen(key)) return err('Colony roles start in week 3.');
      return { look: roleLook(planet) };
    }
    case 'role': { // give a colony a role, or make it all-round again (role: '')
      if (!on(13)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.role || ''), col = planet.colony, nx = roleNext(me, col), t0 = now();
      if (!rolesOpen(key)) return err('Colony roles start in week 3.');
      if (id && !get(ROLES, id)) return err('Unknown role.');
      if (((col.role || {}).id || '') === id) return err(id ? `It already is a ${ROLES[id].name}.` : 'It already is all-round.');
      if (activeInvasion(planet.id)) return err('Raiders are on their way. Wait until the raid is over.');
      if (!id) { col.role.id = null; col.role.on = false; logTo(key, '🏳️', `${planet.name} is all-round again.`); save(); return ok(key, planet); }
      if (t0 < nx.at) return err(`This colony changed its role not long ago. The next change is possible in ${Math.ceil((nx.at - t0) / H)} hours.`);
      if (!canPay(me.res, nx.cost)) return err(`You need ${shortBy(me.res, nx.cost)} more.`);
      pay(me.res, nx.cost);
      const first = !col.role, from = first ? t0 : t0 + CFG.roleSettleHours * H / CFG.speed;
      col.role = { id, t: t0, from, on: first, pack: from };
      logTo(key, ROLES[id].icon, first ? `${planet.name} is a ${ROLES[id].name} now.` : `${planet.name} turns into a ${ROLES[id].name}. That takes ${CFG.roleSettleHours} hours, and until then it is all-round.`);
      save();
      return ok(key, planet);
    }
    case 'look': { // Commander: the look of any role on any colony. '' = the look of its own role
      if (!on(13)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.look || '');
      if (!(me.ranks && me.ranks.commander)) return err('Colony looks come with the rank of Commander.');
      if (id && !get(ROLES, id)) return err('Unknown look.');
      if (id) planet.colony.look = id; else delete planet.colony.look;
      save();
      return ok(key, planet);
    }
    case 'pack': { // Rations or Spare Parts for one raid, while the warning runs
      if (!on(13)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.pack || ''), P = get(PACKS, id), inv = activeInvasion(planet.id);
      if (!P) return err('Unknown pack.');
      if (!inv || inv.hitAt <= now()) return err('There’s no raid coming here.');
      if ((inv.packs || {})[id]) return err(`${P.name} are already in use here.`);
      if (!(packsOf(me)[id] > 0)) return err(`You have no ${P.name}. A ${id === 'rations' ? 'Farm' : 'Factory'} makes them.`);
      if (P.ships && !defenders(inv).length) return err('There are no fighting ships here to feed.');
      takePack(me, inv, id); inv.packSelf = true;
      logTo(key, P.icon, `${planet.name}: ${P.name}. ${P.desc}`);
      save();
      return ok(key, planet);
    }
    case 'goal': { // claim a weekly goal
      if (!on(11) || !me.home) return err('Unknown request.');
      const s = seasonOf(me); let hit = null;
      weeksOf(s).forEach((w, i) => { if (weekOpen(s, i)) for (const g of w.goals) if (goalId(i, g) === String(body.goal || '')) hit = [i, g]; });
      if (!hit) return err('Unknown goal.');
      const [i, g] = hit, id = goalId(i, g);
      if (s.got[id]) return err('You already claimed that one.');
      if (goalHave(s, i, g) < g.need) return err('Not done yet!');
      s.got[id] = now();
      if (g.item && !me.cosmetics.includes(g.item)) me.cosmetics.push(g.item);
      award(key, g.bubbles);
      save();
      return ok(key, null, { bubbles: g.bubbles, item: g.item || null, hub: hubView(key) });
    }
    case 'awayseen': { // the report of what happened while you were away has been read
      if (!on(11)) return err('Unknown request.');
      delete me.away; save();
      return ok(key, null);
    }
    case 'supply': { // raid supplies: each one once per raid, while the warning runs
      if (!on(8)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const id = String(body.supply || ''), su = id === 'guards' ? (on(19) ? GUARDS : null) : get(SUPPLIES, id), inv = activeInvasion(planet.id);
      if (!su) return err('Unknown supplies.');
      if (!inv || inv.hitAt <= now()) return err('There’s no raid coming here.');
      if ((inv.sup || {})[id]) return err(`${su.name} is already on its way.`);
      if (id === 'plating' && !defenders(inv).length) return err('There are no fighting ships here to plate.');
      const cost = supplyCost(inv, id);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost);
      (inv.sup = inv.sup || {})[id] = 1;
      logTo(key, su.icon, `${planet.name}: ${su.name} for ${amtText(cost)}. ${su.desc}`);
      save();
      return ok(key, planet, { cost });
    }
    case 'arklook': { // the fighting ships that could strike the Ark now, and about how hard. Changes nothing
      const a = liveArk(); if (!a) return err('There’s no Hive Ark right now.');
      const m = mods(me), best = arkCounters(a.faction), ap = me.arkp || {};
      return { ships: combatShips(me).map(s => { const sst = shipStats(s, m), c = best.includes(s.cls);
        return { id: s.id, counter: c, ready: arkReady(s), busy: !!s.mission, hit: Math.round(sst.power * (c ? CFG.arkCounter : 1) * ((ap.fed || 0) > 0 ? 1 + CFG.packPower : 1) * (1 + (m.elitePow || 0)) * (0.5 + 0.5 * s.hp / sst.maxHp)) }; }) };
    }
    case 'arkstrike': { // strike the Hive Ark with fighting ships
      if (!on(14)) return err('Unknown request.');
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 40) : [];
      const [r, e] = arkStrike(key, ids); if (e) return err(e);
      save(); return ok(key, null, r);
    }
    case 'arksend': { // supplies (Rations) or repairs (Spare Parts), from the store or paid in food or metal
      if (!on(14)) return err('Unknown request.');
      const kind = body.kind === 'rations' || body.kind === 'parts' ? body.kind : null; if (!kind) return err('Send rations or parts.');
      const e = arkSend(key, kind, body.pay === 'res'); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'arkauto': { // send spare packs to the Ark by themselves (keeps arkAutoKeep of each for raids)
      if (!on(14)) return err('Unknown request.');
      (me.arkp = me.arkp || {}).auto = !!body.on; if (me.arkp.auto) arkAuto(key);
      save(); return ok(key, null);
    }
    case 'bizstart': { // open a business on one of your colonies
      if (!on(17)) return err('Unknown request.');
      const e = bizStart(key, String(body.planet || ''), body.name, String(body.kind || ''), body.target); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'extrade': { // buy or sell shares: { biz | col, n, sell }
      if (!on(17)) return err('Unknown request.');
      const e = exTrade(key, body); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'bizceo': case 'bizpitch': { // stage 34: send your business's CEO on a Liner with a pitch: { biz, ship, planet, money, lockH } / answer one: { pitch, yes }
      if (!on(34)) return err('Unknown request.');
      const e = t === 'bizceo' ? ceoSend(key, body) : pitchAnswer(key, body.pitch, !!body.yes); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'bizrecall': { // call a CEO and the offer back: { biz }
      if (!on(37)) return err('Unknown request.');
      const e = ceoRecall(key, String(body.biz || '')); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'bizback': { // stage 37: the owner buys shares back from a player: { biz, from, n }
      if (!on(37)) return err('Unknown request.');
      const e = coBuyBack(key, String(body.biz || ''), body.from, body.n); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'bizgrow': { // stage 20: spend Money on your business's next level
      if (!on(20)) return err('Unknown request.');
      const e = bizGrow(key, String(body.biz || '')); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'bizoffer': case 'bizanswer': case 'bizofferback': case 'bizbid': { // business deals: { biz, money } / { offer, yes } / { offer } / { biz, money }
      if (!on(20)) return err('Unknown request.');
      const e = t === 'bizoffer' ? bizOffer(key, String(body.biz || ''), body.money) : t === 'bizanswer' ? bizAnswer(key, String(body.offer || ''), !!body.yes)
        : t === 'bizofferback' ? bizOfferBack(key, String(body.offer || '')) : bizBid(key, String(body.biz || ''), body.money);
      if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'extalk': { // a rumour from the spaceport bar
      if (!on(17)) return err('Unknown request.');
      const r = exTalk(key); if (r.error) return err(r.error);
      save(); return ok(key, null, { rumour: r.rumour });
    }
    case 'exround': case 'expaper': { // a round for the bar; today's paper
      if (!on(17)) return err('Unknown request.');
      const e = body.type === 'civ.exround' ? exRound(key) : exPaperBuy(key); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'exrescue': { // send help to a business that went bust
      if (!on(17)) return err('Unknown request.');
      const e = exRescue(key, String(body.biz || '')); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'exside': { // back a side in the price war, or stay neutral (side: a planet id or '')
      if (!on(17)) return err('Unknown request.');
      const w = exch().war; if (!w) return err('There is no price war on.');
      const s = String(body.side || ''); if (s && s !== w.a && s !== w.b) return err('Pick one of the two colonies.');
      if (s) w.back[key] = s; else delete w.back[key];
      save(); return ok(key, null);
    }
    case 'exrally': { // the rhythm game before today's contest: score 0 to 1 adds up to bizRally to your side's odds. Once a day
      if (!on(17)) return err('Unknown request.');
      const w = exch().war; if (!w || !w.back[key]) return err('Back a side in a price war first.');
      if (key in (w.rally = w.rally || {})) return err('You already rallied the crowd today.');
      w.rally[key] = Math.max(0, Math.min(1, Number(body.score) || 0));
      save(); return ok(key, null);
    }
    case 'market': { // buy one lot at the Galaxy Market, or sell one (from stage 25: sell any amount, n; from stage 29: buy any amount too)
      if (!on(16)) return err('Unknown request.');
      const e = marketTrade(key, String(body.res || ''), body.sell ? 'sell' : 'buy', body.n); if (typeof e === 'string') return err(e);
      save(); return ok(key, null, e || {});
    }
    case 'monument': { // give one gift of metal and money to the monument
      if (!on(14)) return err('Unknown request.');
      const e = monumentGive(key); if (e) return err(e);
      save(); return ok(key, null);
    }
    case 'nestsend': { // strike the nest with fighting ships, or salvage its wreck with cargo ships
      if (!on(8)) return err('Unknown request.');
      const n = liveNest(), salvage = !!(n && n.dead), m = mods(me), t0 = now(), go = [];
      if (!n) return err('There’s no raider nest right now.');
      if (salvage && !Object.values(n.wreck).some(v => v > 0)) return err('The wreck is empty.');
      for (const id of new Set(Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [])) {
        const [s, bad] = ownShip(me, id); if (bad) return bad;
        if (salvage ? SHIPS[s.cls].cargo < 100 : !SHIPS[s.cls].combat) return err(salvage ? `${s.name} can’t carry salvage. Send a Cargo Ship or a Star Cruiser.` : `${s.name} isn’t a fighting ship.`);
        if (s.mission) return err(`${s.name} is busy.`);
        if (s.hp <= 0) return err(`${s.name} needs repairs first.`);
        const ms = travelMs(dist(world.planets[s.at], world.planets[n.planet]), shipStats(s, m).spd);
        if (t0 + ms > n.end) return err(`${s.name} can’t get there in time (needs ${Math.ceil(ms / 60000)} min).`);
        go.push([s, ms]);
      }
      if (!go.length) return err('Pick at least one ship.');
      for (const [s, ms] of go) s.mission = { type: salvage ? 'salvage' : 'nest', nest: n.id, from: s.at, to: n.planet, depart: t0, arrive: t0 + ms, leave: t0 + ms, back: t0 + 2 * ms };
      save();
      return ok(key, null, { flying: go.length, eta: Math.max(...go.map(x => x[1])), hub: hubView(key) });
    }
    case 'expsend': { // start an expedition to a signal, or join a friend's
      if (!on(9)) return err('Unknown request.');
      const t0 = now(), g = world.signals.find(q => q.id === String(body.signal || '') && q.end > t0), m = mods(me), go = [];
      if (!me.home) return err('Found your colony first.');
      if (!g) return err('That signal is gone.');
      if (g.by[key]) return err('You already went there. Each captain can visit a signal once.');
      const x = body.join ? world.expeditions.find(q => q.id === String(body.join) && q.sig === g.id) : null;
      if (body.join && !x) return err('That expedition is already over.');
      if (x && Object.keys(x.crew).length >= CFG.expCrew) return err('That expedition is full.');
      const ids = new Set(Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : []);
      if (!ids.size) return err('Pick at least one ship.');
      if (ids.size > CFG.expShips) return err(`You can bring up to ${CFG.expShips} ships.`);
      for (const id of ids) {
        const [s, bad] = ownShip(me, id); if (bad) return bad;
        if (!canExp(s)) return err(`${s.name} isn’t built for expeditions.`);
        if (s.mission) return err(`${s.name} is busy.`);
        if (s.hp <= 0) return err(`${s.name} needs repairs first.`);
        go.push(s);
      }
      const eta = Math.max(...go.map(s => expFly(s, m, g))); // they fly together, as fast as the slowest
      if (x ? t0 + eta > x.arrive + CFG.expWaitHours * H / CFG.speed : t0 + eta > g.end) return err('Your ships can’t get there in time.');
      let mine = x;
      if (!x) {
        world.nextExp = (world.nextExp || 0) + 1;
        mine = { id: 'x' + world.nextExp, sig: g.id, kind: g.kind, lvl: g.lvl, x: g.x, y: g.y, lead: key, crew: {}, arrive: t0 + eta, here: false };
        world.expeditions.push(mine);
      }
      g.by[key] = 1; mine.crew[key] = 1;
      for (const s of go) s.mission = { type: 'exp', exp: mine.id, xy: { x: g.x, y: g.y }, from: s.at, to: null, depart: t0, arrive: t0 + eta, leave: t0 + eta, back: null };
      if (x) logTo(x.lead, '🤝', `${me.name} is joining your expedition to the ${expName(x)}, and gets there in ${Math.ceil(eta / 60000)} min.`, true);
      for (const k of activePlayers()) if (k !== key) notify(k, 'civ', { kind: 'exp' });
      save();
      return ok(key, null, { eta, flying: go.length });
    }
    case 'expchoose': {
      if (!on(9)) return err('Unknown request.');
      const x = expOf(String(body.exp || ''));
      if (!x || !x.crew[key]) return err('That expedition is already over.');
      if (x.lead !== key) return err(`${world.players[x.lead].name} leads this expedition, and chooses what to do.`);
      if (!x.here) return err('Your ships aren’t there yet.');
      const o = expOptions(x.kind).find(q => q.id === String(body.choice || ''));
      if (!o) return err('Pick one of the choices.');
      for (const k of Object.keys(x.crew)) if (k !== key) settlePlayer(k);
      const result = expDecide(x, o);
      save();
      return ok(key, null, { result });
    }
    case 'expleave': { // a helper can call their ships home. The lead can always play it safe instead
      if (!on(9)) return err('Unknown request.');
      const x = expOf(String(body.exp || ''));
      if (!x || !x.crew[key]) return err('That expedition is already over.');
      if (x.lead === key) return err('You lead this one. Choose “Play it safe” to go home.');
      for (const s of expShips(x, key)) homeward(s, now());
      delete x.crew[key];
      logTo(x.lead, '↩️', `${me.name} called their ships home from the ${expName(x)}.`);
      notify(x.lead, 'civ', { kind: 'exp' });
      save();
      return ok(key, null);
    }
    case 'dealbuy': { // one of today's bargains: { deal }
      if (!on(37)) return err('Unknown request.');
      const r = bargainBuy(key, String(body.deal || '')); if (r.error) return err(r.error);
      save(); return ok(key, null, { ...r, hub: hubView(key) });
    }
    case 'orderfill': { // bring goods for a supply order, your own or a friend's. Without `give`: everything you have that it still needs
      if (!on(10)) return err('Unknown request.');
      if (!me.home) return err('Found your colony first.');
      const id = String(body.order || ''), owner = Object.keys(world.players).find(k => ((world.players[k].orders || {}).list || []).some(o => o.id === id && o.end > now()));
      if (!owner) return err('That order is already done.');
      const o = world.players[owner].orders.list.find(q => q.id === id), left = orderLeft(o), want = body.give == null ? left : cleanAmt(body.give);
      if (owner !== key && !helpsLeft(me) && !me.orderHelp.ids.includes(id)) return err(`You can help with ${CFG.orderHelps} orders a day. Come back tomorrow!`);
      if (!want || Object.keys(want).some(k => !has(o.need, k))) return err('They didn’t ask for that.');
      const give = {};
      for (const [k, v] of Object.entries(want)) { const n = Math.min(v, left[k] || 0, Math.floor(me.res[k] || 0)); if (n > 0) give[k] = n; }
      if (!Object.keys(give).length) return err('You don’t have anything they still need.');
      const r = orderFill(key, owner, o, give);
      save();
      return ok(key, null, { ...r, gave: give, hub: hubView(key) });
    }
    case 'move': { // stage 28: a family (body.home) or some grown-ups (body.n) take a shuttle to another of your colonies (body.to), for Money and Food
      if (!on(28)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const to = get(world.planets, body.to), M = CFG.move;
      if (!to || !to.colony || to.colony.owner !== key) return err('Pick another of your own colonies.');
      if (to.id === planet.id) return err('They already live there.');
      for (const x of [planet, to]) if (activeInvasion(x.id)) return err(`Raiders are on their way to ${x.name}. Nobody can move until the raid is over.`);
      if (movesOf(me).length >= M.atOnce) return err(`You can have ${M.atOnce} shuttles on the way at once. Wait until one lands.`);
      settle(to);
      const pick = movePick(planet, body); if (pick.e) return err(pick.e);
      const col = planet.colony, t = now(), go = pick.go, kids = go.filter(x => isKid(x, t)).length, left = col.folk.filter(x => !go.includes(x));
      if (Math.floor(col.pop + 1e-9) - go.length < M.keep || !left.some(x => !isKid(x, t))) return err(`${planet.name} has to keep at least ${M.keep} colonists, with a grown-up among them.`);
      const room = moveRoom(me, to);
      if (room < go.length) return err(room ? `${to.name} has room for ${room} more. Build Habitat Dome levels there to make room for ${go.length}.` : `${to.name} has no room. Build Habitat Dome levels there first.`);
      const cost = movePrice(key, go.length - kids, kids);
      if (!canPay(me.res, cost)) return err(`Moving ${go.length === 1 ? 'them' : 'these ' + go.length} costs ${amtText(cost)}.`);
      pay(me.res, cost);
      col.folk = left; col.pop = round(col.pop - go.length, 3);
      folkOrphans(planet);
      const ms = moveMs(planet, to);
      (me.moves = me.moves || []).push({ id: 'mv' + t.toString(36) + movesOf(me).length, from: planet.id, to: to.id, folk: go, depart: t, arrive: t + ms, cost });
      st(me).moved = (st(me).moved || 0) + go.length;
      logTo(key, '🚚', `${go.length <= 3 ? go.map(fullName).join(', ').replace(/, ([^,]*)$/, ' and $1') : go.length + ' colonists'} left ${planet.name} for ${to.name}${kids ? `, kids and all` : ''}. Paid ${amtText(cost)}.`);
      save();
      return ok(key, planet, { eta: ms, cost, moved: go.length });
    }
    case 'feast': { // Food for a while of extra production
      if (!on(10)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const col = planet.colony; settle(planet);
      if (feasting(col)) return err('The party is still going!');
      if (col.pop < 1) return err('Nobody lives here yet.');
      const cost = feastCost(col);
      if (!canPay(me.res, cost)) return err(`You need ${shortBy(me.res, cost)} more.`);
      pay(me.res, cost); col.feast = now() + Math.round(CFG.feastHours * H / CFG.speed);
      logTo(key, '🎉', `${planet.name} is having a feast! Everything is made ${Math.round(CFG.feastBonus * 100)}% faster for ${CFG.feastHours} hours.`);
      save();
      return ok(key, planet);
    }
    case 'recapok': if (!on(9)) return err('Unknown request.'); me.recap = null; save(); return ok(key, null);
    case 'galaxy2': { // Galaxy 2.0: the admin's button. Checked here, not just hidden on the page
      if (!isAdmin(key)) return err('Only the admin can start Galaxy 2.0.', 403);
      if (body.confirm !== 'RESET' || body.seed !== world.seed) return err('Galaxy 2.0 did not start: open the window and confirm again.'); // a second click, or one from an old screen, can't reset the new galaxy
      const bad = galaxy2();
      if (bad) return err(bad, 500);
      player(key, name);
      return { done: true, me: playerView(key) };
    }
    case 'bubbleshield': { // Emergency Shield: the raid turns back
      if (!on(6)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const inv = activeInvasion(planet.id), col = planet.colony;
      if (!inv || inv.hitAt <= now()) return err('There’s no raid coming here.');
      if (col.shieldUsed === dayKey()) return err('This colony already used its Emergency Shield today.');
      const left = spend(key, CFG.shieldBubbles);
      if (left === false) return err(`You need 🫧 ${CFG.shieldBubbles} Bubbles for that.`);
      settle(planet);
      col.shieldUsed = dayKey();
      inv.status = 'done'; inv.cancelled = true; inv.hitAt = now();
      standDown(inv);
      logTo(key, '🫧', `Emergency Shield! The ${FACTIONS[inv.faction].name} turned away from ${planet.name}.`, true);
      broadcast(`🫧 ${planet.name} raised an Emergency Shield and the ${FACTIONS[inv.faction].name} turned away.`, me.name);
      for (const k of Object.keys(world.players)) notify(k, 'civ', { kind: 'player' });
      save();
      return ok(key, planet, { bubbles: left });
    }
    case 'petpost': { // the pet lives in one colony and helps out there
      if (!on(6)) return err('Unknown request.');
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      if (petHome(key) === planet.id) return err('Your pet already lives here.');
      const wait = (me.petMoved || 0) + CFG.petMoveHours * H / CFG.speed - now();
      if (wait > 0) return err(`Your pet just moved. Wait ${Math.ceil(wait / 60000)} more minutes.`);
      settleAll();
      me.petAt = planet.id; me.petMoved = now();
      logTo(key, '🐾', `Your pet moved to ${planet.name}.`);
      save();
      return ok(key, planet);
    }
    case 'pledge': { // the galaxy project: resources (weighted like the Lantern drive) or Bubbles
      if (!on(7)) return err('Unknown request.');
      if (!me.home) return err('Found your colony first.');
      if (!PROJECTS[project().i]) return err('Every galaxy project is finished.');
      const give = cleanAmt(body.give), bub = Math.floor(Number(body.bubbles) || 0);
      if (give === null || bub < 0 || bub > 10000) return err('Those amounts don’t look right.');
      for (const k of Object.keys(give)) if (!EV_POINTS[k]) return err(`The project can’t use ${RES[k].name}.`);
      if (!Object.keys(give).length && !bub) return err('Pick something to give.');
      if (!canPay(me.res, give)) return err(`You need ${shortBy(me.res, give)} more.`);
      const room = pledgeLeft(me), g = trimPledge(give, bub, room);
      if (room < 1) return err(`You’ve given all ${CFG.projectDayPoints} project points you can today. Thank you! The builders will be ready for more tomorrow.`);
      if (!g.pts) return err(`Only ${Math.floor(room)} more project points fit today, and one of those is worth more than that. Try something smaller, or come back tomorrow.`);
      let left;
      if (g.bub) { left = spend(key, g.bub); if (left === false) return err(`You need 🫧 ${g.bub} Bubbles for that.`); }
      pay(me.res, g.give);
      me.pledged = { day: dayKey(), n: pledgedToday(me) + g.pts };
      pledgePoints(key, g.pts);
      save();
      const trimmed = g.bub < bub || Object.keys(give).some(k => (g.give[k] || 0) < give[k]);
      return ok(key, null, { points: g.pts, gave: g.give, gaveBubbles: g.bub, trimmed, leftToday: pledgeLeft(me), hub: hubView(key), ...(g.bub ? { bubbles: left } : {}) });
    }

    // ----- social -----
    case 'hub': return ok(key, null, { hub: hubView(key) });
    case 'tutorial': {
      const ch = String(body.chapter || ''), reward = get(TUTORIAL, ch);
      if (!reward) return err('Unknown tutorial chapter.');
      if (me.tut.includes(ch)) return ok(key, null, { got: null });
      me.tut.push(ch);
      gain(me.res, reward);
      save();
      return ok(key, null, { got: reward });
    }
    case 'daily': {
      if (!me.home) return err('Found your colony first.');
      const today = dayKey();
      if (me.daily && me.daily.day === today) return err('You already opened today’s crate. Come back tomorrow!');
      const streak = nextStreak(me), got = dailyReward(streak, growOf(key));
      me.daily = { day: today, streak };
      gain(me.res, got);
      save();
      return ok(key, null, { got, streak, hub: hubView(key) });
    }
    case 'quest': {
      const q = QUESTS.find(x => x.id === String(body.quest || ''));
      if (!q) return err('Unknown goal.');
      if (me.quests.includes(q.id)) return err('You already claimed that one.');
      if (!q.test(me)) return err('Not done yet!');
      me.quests.push(q.id);
      gain(me.res, q.reward);
      if (q.bubbles) award(key, q.bubbles);
      save();
      return ok(key, null, { got: q.reward, bubbles: q.bubbles || 0, hub: hubView(key) });
    }
    case 'cheer': {
      planet = get(world.planets, body.planet);
      if (!planet || !planet.colony) return err('That colony doesn’t exist.', 404);
      const col = planet.colony;
      if (col.owner === key) return err('You can’t cheer for your own colony (but it’s very nice).');
      const today = dayKey();
      for (const [k, d] of Object.entries(me.cheered)) if (d !== today) delete me.cheered[k];
      if (me.cheered[planet.id] === today) return err('You already cheered here today. Come back tomorrow!');
      me.cheered[planet.id] = today;
      settle(planet);
      const mine = on(37) ? {} : { food: 15, science: 5 }, theirs = on(37) ? {} : { food: 25, energy: 15 }; // stage 37: a boost instead of gifts
      gain(me.res, mine);
      const owner = world.players[col.owner];
      if (owner) gain(owner.res, theirs);
      col.cheers = (col.cheers || 0) + 1;
      if (on(37)) col.cheerUp = { until: now() + CFG.cheer37.hours * H, by: [...new Set([...(cheersOn(col) ? col.cheerUp.by || [] : []), me.name])].slice(-5) };
      st(me).cheers++;
      logTo(col.owner, '💖', on(37) ? `${me.name} cheered for ${planet.name}! It makes ${Math.round(100 * CFG.cheer37.plus)}% more for ${CFG.cheer37.hours} hours.` : `${me.name} visited ${planet.name} and cheered for your colonists! They left ${amtText(theirs)}.`);
      save();
      return ok(key, planet, { got: mine });
    }
    case 'visit': { // your president lands on a friend's colony: one encounter per colony per day
      planet = get(world.planets, body.planet);
      if (!planet || !planet.colony) return err('That colony doesn’t exist.', 404);
      const col = planet.colony;
      if (col.owner === key) return err('That’s your own colony: you live here!');
      const today = dayKey();
      me.visits = me.visits || {};
      for (const [k, v] of Object.entries(me.visits)) if (!v || v.day !== today) delete me.visits[k];
      let v = me.visits[planet.id];
      if (!v) {
        v = me.visits[planet.id] = { day: today, greeted: false };
        settle(planet);
        const owner = world.players[col.owner], tip = growAmt({ money: CFG.visit.hostMoney }, growOf(col.owner));
        if (owner) gain(owner.res, tip);
        st(me).visits = (st(me).visits || 0) + 1;
        logTo(col.owner, '🎩', `President ${me.name} came for a walk around ${planet.name} and waved at your colonists. Tourists spend money: ${amtText(tip)}.`);
        save();
      }
      return { me: playerView(key), visit: visitView(me, planet.id) };
    }
    case 'walk': { // where your president is on a friend's colony, so the owner and other visitors see you walk
      planet = get(world.planets, body.planet);
      if (!planet || !planet.colony) return err('That colony doesn’t exist.', 404);
      const pid = planet.id;
      if (planet.colony.owner === key && !body.leave) lastAt[key] = pid; // presidents are in one place: where you last walked at home
      if (body.leave) { if (walkers[pid]) delete walkers[pid][key]; }
      else {
        const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
        for (const [id, m] of Object.entries(walkers)) if (id !== pid && m[key]) { delete m[key]; pushWalkers(id); } // you can only be in one place
        (walkers[pid] = walkers[pid] || {})[key] = { name: me.name, pres: presOf(me), f: round(num(body.f, 0, 1), 4), d: Math.round(num(body.d, 0, 240)), wave: body.wave ? 1 : 0, t: now() };
      }
      pushWalkers(pid, key);
      return { ok: true };
    }
    case 'emote': { // presidents on the same colony: say something, flirt, or a (harmless) slap. Shown live to everyone there.
      planet = get(world.planets, body.planet);
      if (!planet || !planet.colony) return err('That colony doesn’t exist.', 404);
      const pid = planet.id, owner = planet.colony.owner, here = k => k === owner || !!walkersAt(pid).find(w => w.id === k);
      if (!here(key)) return err('Walk around that colony first.');
      const kind = ['say', 'flirt', 'slap'].includes(body.kind) ? body.kind : null;
      if (!kind) return err('Say, flirt or slap?');
      const to = body.to ? String(body.to) : null;
      if (kind !== 'say' && (!to || to === key || !here(to))) return err('Walk up to another president first.');
      const text = kind === 'say' ? clean(body.text, 60) : '';
      if (kind === 'say' && !text) return err('Say something!');
      const t = now();
      if (t - (emoteAt[key] || 0) < 100) return { ok: true }; // only a flood guard: talk, flirt and slap as much as you like
      emoteAt[key] = t;
      const who = new Set([owner, ...walkersAt(pid).map(w => w.id)]);
      for (const k of who) notify(k, 'civ', { kind: 'pact', planet: pid, act: kind, from: k === key ? 'me' : key, fromName: me.name, to: to && (k === to ? 'me' : to), text });
      return { ok: true };
    }
    case 'greet': { // the Handshake button next to a friend's president: Money, once per president every greetEveryH hours
      planet = get(world.planets, body.planet);
      const v = planet && (me.visits || {})[planet.id];
      if (!v || v.day !== dayKey()) return err('Start a visit first.');
      const host = planet.colony.owner, t = now(), K = CFG.visit;
      if (!on(24)) { // the old handshake: walking up, greetShare of an hour, once per colony and president a day
        if (v.greeted) return err('You already said hello here today.');
        v.greeted = true;
        const today = dayKey();
        if (!me.visitPay || me.visitPay.day !== today) me.visitPay = { day: today, got: 0, from: [] };
        me.visitPay.from = me.visitPay.from || [];
        const first = !me.visitPay.from.includes(host), money = first ? Math.max(1, Math.round(moneyPerHour(host) * K.greetShare)) : 0, got = money ? { money } : {};
        if (first) me.visitPay.from.push(host);
        me.visitPay.got += money; gain(me.res, got); save();
        return { me: playerView(key), visit: visitView(me, planet.id), got };
      }
      me.shakes = me.shakes || {};
      const next = (me.shakes[host] || 0) + K.greetEveryH * H;
      if (t < next) return err(`You already shook hands with President ${world.players[host].name}. Again in ${Math.ceil((next - t) / H)} h.`);
      const money = Math.max(K.greetMin, Math.min(K.greetMax, Math.round(moneyPerHour(host) * K.greetHours))), got = { money };
      me.shakes[host] = t; v.greeted = true;
      const today = dayKey();
      if (!me.visitPay || me.visitPay.day !== today) me.visitPay = { day: today, got: 0, from: [] };
      me.visitPay.got += money;
      gain(me.res, got);
      save();
      return { me: playerView(key), visit: visitView(me, planet.id), got };
    }
    case 'tradeoffer': {
      if (!me.home) return err('Found your colony first.');
      const give = cleanAmt(body.give), want = cleanAmt(body.want);
      if (give === null || want === null) return err('Those amounts don’t look right.');
      if (!Object.keys(give).length) return err('Pick something to give.');
      const toKey = clean(body.to, 24).toLowerCase();
      let to = null;
      if (toKey) {
        to = get(world.players, toKey);
        if (!to || !to.home) return err('That player doesn’t have a colony yet.');
        if (toKey === key) return err('You can’t trade with yourself.');
      }
      if (!canPay(me.res, give)) return err(`You need ${shortBy(me.res, give)} more.`);
      const t0 = now();
      if (!Object.keys(want).length) { // a gift
        if (!to) return err('Ask for something in return, or pick a friend to gift it to.');
        const today = dayKey(t0);
        if (!me.gifts || me.gifts.day !== today) me.gifts = { day: today, n: 0 };
        if (me.gifts.n >= CFG.giftsPerDay) return err(`You can send ${CFG.giftsPerDay} gifts a day. Try again tomorrow!`);
        me.gifts.n++;
        pay(me.res, give); gain(to.res, give);
        st(me).trades++;
        logTo(toKey, '🎁', `${me.name} sent you a gift: ${amtText(give)}!`, true);
        logTo(key, '🎁', `You sent ${to.name} ${amtText(give)}.`);
        save();
        return ok(key, null, { gift: true });
      }
      if (world.trades.filter(tr => tr.from === key).length >= CFG.maxTrades) return err(`You can have ${CFG.maxTrades} open offers at a time.`);
      pay(me.res, give); // held until someone accepts or it's cancelled
      world.nextTrade = (world.nextTrade || 0) + 1;
      const tr = { id: 't' + world.nextTrade, from: key, fromName: me.name, to: toKey || null, toName: to ? to.name : null, give, want, note: clean(body.note, 60), made: t0, expires: t0 + CFG.tradeHours * H };
      world.trades.push(tr);
      if (to) logTo(toKey, '🤝', `${me.name} offered you a trade: ${amtText(give)} for ${amtText(want)}. Open the 🌟 Hub to answer.`, true);
      else for (const k of activePlayers()) if (k !== key) notify(k, 'civ', { kind: 'trades' });
      save();
      return ok(key, null, { trade: tradeView(tr, key) });
    }
    case 'tradeaccept': {
      const i = world.trades.findIndex(x => x.id === String(body.trade || ''));
      if (i < 0) return err('That offer is gone. Someone may have taken it already.', 404);
      const tr = world.trades[i];
      if (tr.from === key) return err('That’s your own offer.');
      if (tr.to && tr.to !== key) return err('That offer is for someone else.', 403);
      if (!canPay(me.res, tr.want)) return err(`You need ${shortBy(me.res, tr.want)} more.`);
      const seller = world.players[tr.from];
      world.trades.splice(i, 1);
      pay(me.res, tr.want); gain(me.res, tr.give);
      if (seller) { gain(seller.res, tr.want); st(seller).trades++; }
      st(me).trades++;
      logTo(tr.from, '🤝', `${me.name} took your trade! You got ${amtText(tr.want)}.`, true);
      logTo(key, '🤝', `Trade done with ${tr.fromName}: you got ${amtText(tr.give)}.`);
      save();
      return ok(key, null, { got: tr.give });
    }
    case 'logistics': { // every colony's output per hour, storage, and contract flows
      const rateOf = k2 => { const out = {}; for (const id of (world.players[k2] || {}).colonies || []) { const pl = world.planets[id]; if (pl && pl.colony) for (const [r, v] of Object.entries(derive(pl).rates)) out[r] = (out[r] || 0) + v; } return out; };
      const cols = me.colonies.map(id => world.planets[id]).filter(pl => pl && pl.colony).map(pl => {
        settle(pl); const d = derive(pl);
        return { id: pl.id, name: pl.name, type: pl.type, pop: Math.floor(pl.colony.pop), rates: d.rates, buf: pl.colony.buf, caps: d.caps };
      });
      const t = now(), run = c => c.status === 'active' && c.end > t;
      const flows = world.contracts.filter(c => run(c) && (c.buyer === key || c.seller === key)).map(c => {
        const theirs = rateOf(c.seller)[c.res] || 0;
        return { id: c.id, res: c.res, share: c.share, out: c.seller === key, other: c.seller === key ? c.buyerName : c.sellerName, perHour: round(theirs * c.share / 100, 2), started: t >= c.taxFrom, taxFrom: c.taxFrom, end: c.end };
      });
      return { me: playerView(key), logistics: { colonies: cols, flows } };
    }
    case 'contractoffer': { // "I pay this now for share% of your <res> production for N hours"
      if (!me.home) return err('Found your colony first.');
      const payAmt = cleanAmt(body.pay);
      if (!payAmt || !Object.keys(payAmt).length) return err('Pick what you pay upfront.');
      const res = String(body.res || ''), share = Math.floor(Number(body.share)), hours = Math.floor(Number(body.hours));
      if (!has(RES, res) || RES[res].mat) return err('Pick a resource.');
      if (!(share >= CFG.contractMinShare && share <= CFG.contractMaxShare)) return err(`The share must be ${CFG.contractMinShare}–${CFG.contractMaxShare}%.`);
      if (!(hours >= CFG.contractMinHours && hours <= CFG.contractMaxHours)) return err(`The contract must last ${CFG.contractMinHours}–${CFG.contractMaxHours} hours.`);
      const toKey = clean(body.to, 24).toLowerCase();
      let to = null;
      if (toKey) {
        to = get(world.players, toKey);
        if (!to || !to.home) return err('That player doesn’t have a colony yet.');
        if (toKey === key) return err('You can’t make a contract with yourself.');
      }
      if (world.contracts.filter(c => c.status === 'open' && c.buyer === key).length >= CFG.maxTrades) return err(`You can have ${CFG.maxTrades} open contract offers at a time.`);
      if (!canPay(me.res, payAmt)) return err(`You need ${shortBy(me.res, payAmt)} more.`);
      pay(me.res, payAmt); // held until accepted or cancelled
      const t0 = now();
      world.nextTrade = (world.nextTrade || 0) + 1;
      const c = { id: 'k' + world.nextTrade, buyer: key, buyerName: me.name, to: toKey || null, toName: to ? to.name : null, pay: payAmt, res, share, hours, status: 'open', made: t0, expires: t0 + CFG.tradeHours * H, got: 0 };
      world.contracts.push(c);
      if (to) logTo(toKey, '📜', `${me.name} offers ${amtText(payAmt)} now for ${share}% of your ${RES[res].name} for ${hours}h. Open the 🌟 Hub > Trade to answer.`, true);
      else for (const k of activePlayers()) if (k !== key) notify(k, 'civ', { kind: 'trades' });
      save();
      return ok(key, null, { contract: contractView(c, key) });
    }
    case 'contractaccept': {
      const c = world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'open');
      if (!c) return err('That contract is gone. Someone may have taken it already.', 404);
      if (c.buyer === key) return err('That’s your own contract.');
      if (c.to && c.to !== key) return err('That contract is for someone else.', 403);
      if (!me.home) return err('Found your colony first.');
      if (soldShare(key, c.res) + c.share > CFG.contractMaxTotal) return err(`You can sell at most ${CFG.contractMaxTotal}% of your ${RES[c.res].name} at once (${soldShare(key, c.res)}% sold now).`);
      settlePlayer(key); // production before now stays all yours
      const t0 = now();
      Object.assign(c, { status: 'active', seller: key, sellerName: me.name, start: t0, taxFrom: t0 + Math.round(CFG.contractGraceMin * 60000 / CFG.speed), end: t0 + Math.round(CFG.contractGraceMin * 60000 / CFG.speed) + Math.round(c.hours * H / CFG.speed) });
      gain(me.res, c.pay);
      st(me).trades++; if (world.players[c.buyer]) st(world.players[c.buyer]).trades++;
      logTo(c.buyer, '📜', `${me.name} signed your contract: you get ${c.share}% of their ${RES[c.res].name} for ${c.hours}h, starting in ${CFG.contractGraceMin} minutes.`, true);
      logTo(key, '📜', `Contract signed with ${c.buyerName}: you got ${amtText(c.pay)}. In ${CFG.contractGraceMin} minutes ${c.share}% of your ${RES[c.res].name} goes to them for ${c.hours}h.`);
      save();
      return ok(key, null, { got: c.pay });
    }
    case 'contractcancelask': { // the signer asks the contract's creator to end it early
      const c = world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'active');
      if (!c) return err('That contract isn’t running.', 404);
      if (c.seller !== key) return err('Only the player who signed it can ask to cancel.', 403);
      if (c.cancelReq) return err('You already asked. Waiting for ' + c.buyerName + '.');
      c.cancelReq = { at: now() };
      logTo(c.buyer, '📜', `${me.name} asks to cancel your contract (${c.share}% of their ${RES[c.res].name}). Agree or refuse in 🌟 Hub > Trade.`, true);
      save();
      return ok(key, null);
    }
    case 'contractcancelanswer': { // the creator agrees (contract ends now: no more payments, nothing refunded) or refuses
      const c = world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'active');
      if (!c) return err('That contract isn’t running.', 404);
      if (c.buyer !== key) return err('Only the player who made the contract can answer.', 403);
      if (!c.cancelReq) return err('Nobody asked to cancel it.');
      c.cancelReq = null;
      if (!body.agree) {
        logTo(c.seller, '📜', `${me.name} refused to cancel the contract. It keeps running.`, true);
        save();
        return ok(key, null, { agreed: false });
      }
      const t = now(), sp = world.players[c.seller];
      if (sp && c.taxFrom <= t) for (const id of sp.colonies) if (world.planets[id] && world.planets[id].colony) settle(world.planets[id], Math.min(t, c.end)); // share owed up to now
      c.end = t; c.status = 'done'; c.cancelled = true;
      world.contracts.splice(world.contracts.indexOf(c), 1); // cancelled: gone from the list at once (both sides get a log line)
      logTo(c.seller, '📜', `${me.name} agreed: the contract is cancelled. No more ${RES[c.res].name} goes to them; what was already paid stays paid.`, true);
      logTo(key, '📜', `Contract with ${c.sellerName} cancelled. You got ${Math.floor(c.got || 0)} ${RES[c.res].name} in total; no refunds.`);
      save();
      return ok(key, null, { agreed: true });
    }
    case 'contractcancel': {
      const c = world.contracts.find(x => x.id === String(body.contract || '') && x.status === 'open');
      if (!c) return err('That contract offer is gone.', 404);
      if (c.buyer !== key) return err('That isn’t your contract.', 403);
      world.contracts.splice(world.contracts.indexOf(c), 1);
      gain(me.res, c.pay);
      save();
      return ok(key, null, { refunded: c.pay });
    }
    case 'tradecancel': {
      const i = world.trades.findIndex(x => x.id === String(body.trade || ''));
      if (i < 0) return err('That offer is gone.', 404);
      const tr = world.trades[i];
      if (tr.from !== key) return err('That isn’t your offer.', 403);
      world.trades.splice(i, 1);
      gain(me.res, tr.give);
      save();
      return ok(key, null, { refunded: tr.give });
    }
    case 'eventgive': {
      const ev = activeEvent();
      if (!ev || ev.kind !== 'drive') return err('There’s no donation drive right now.');
      const give = cleanAmt(body.give);
      if (give === null) return err('Those amounts don’t look right.');
      if (!Object.keys(give).length) return err('Pick something to give.');
      if (!canPay(me.res, give)) return err(`You need ${shortBy(me.res, give)} more.`);
      pay(me.res, give);
      const pts = Object.entries(give).reduce((a, [k, v]) => a + v * (EV_POINTS[k] || 1), 0);
      ev.progress += pts;
      ev.contrib[key] = (ev.contrib[key] || 0) + pts;
      if (ev.progress >= ev.goal) finishEvent(true);
      else for (const k of activePlayers()) notify(k, 'civ', { kind: 'eventprogress', progress: Math.floor(ev.progress), goal: ev.goal });
      save();
      return ok(key, null, { points: pts, hub: hubView(key) });
    }
    case 'eventattack': {
      const ev = activeEvent();
      if (!ev || ev.kind !== 'mothership') return err('There’s no mothership to strike right now.');
      const ids = Array.isArray(body.ships) ? body.ships.map(String).slice(0, 20) : [];
      const m = mods(me), t0 = now(), ships = [];
      for (const id of new Set(ids)) {
        const s = me.ships.find(x => x.id === id);
        if (!s) return err('That ship isn’t in your fleet.', 404);
        if (!SHIPS[s.cls].combat) return err(`${s.name} isn’t a fighting ship.`);
        if (s.mission) return err(`${s.name} is busy.`);
        if (s.hp <= 0) return err(`${s.name} needs repairs first.`);
        if (ev.attacked.includes(key + ':' + s.id)) return err(`${s.name} already had a go at this mothership.`);
        ships.push(s);
      }
      if (!ships.length) return err('Pick at least one fighting ship.');
      let dealt = 0;
      for (const s of ships) {
        const sst = shipStats(s, m);
        dealt += Math.round(sst.power * (0.85 + rand() * 0.3) * (0.5 + 0.5 * s.hp / sst.maxHp));
        s.hp = Math.max(0, Math.round(s.hp - sst.maxHp * (0.15 + rand() * 0.15)));
        s.hpT = t0;
        s.mission = { type: 'event', from: s.at, to: s.at, depart: t0, arrive: t0, arrived: true, leave: t0, back: t0 + Math.round(CFG.eventAwayMin * 60000 / CFG.speed) };
        ev.attacked.push(key + ':' + s.id);
      }
      ev.progress += dealt;
      ev.contrib[key] = (ev.contrib[key] || 0) + dealt;
      logTo(key, '🛸', `Your ships hit the Harrower Mothership for ${dealt} damage. They’ll be back in ${CFG.eventAwayMin} minutes.`);
      if (ev.progress >= ev.goal) finishEvent(true);
      else for (const k of activePlayers()) notify(k, 'civ', { kind: 'eventprogress', progress: Math.floor(ev.progress), goal: ev.goal });
      save();
      return ok(key, null, { dealt, hub: hubView(key) });
    }
    case 'shopbuy': {
      const id = String(body.item || ''), it = get(COSMETICS, id);
      if (!it || !it.price) return err('That isn’t in the shop.');
      if (me.cosmetics.includes(id)) return err('You already have that one.');
      const left = spend(key, it.price);
      if (left === false) return err(`You need 🫧 ${it.price} Bubbles for that.`);
      me.cosmetics.push(id);
      logTo(key, '🛍️', `You bought ${it.name}! Use it from ${it.kind === 'paint' ? 'the 🛸 Hangar' : 'your colony’s Overview'}.`);
      save();
      return ok(key, null, { item: id, bubbles: left });
    }
    case 'hat':
    case 'flag': {
      [planet, e] = ownColony(key, body.planet); if (e) return e;
      const v = String(body[t] || '');
      if (v && !me.cosmetics.includes(`${t}:${v}`)) return err('You don’t have that one yet. Find it in the 🌟 Hub shop.');
      planet.colony[t] = v || null;
      save();
      return ok(key, planet);
    }
    default: return err('Unknown request.');
  }
}

// Names of a player's colonies, for the pet's adventure stories.
function colonyNames(key) {
  const p = world && world.players[key];
  return p ? (p.colonies || []).map(id => world.planets[id]).filter(x => x && x.name).map(x => x.name) : [];
}
// A short summary for Get Info.
function summary(key) {
  const p = world && world.players[key];
  if (!p || !p.home) return null;
  const home = world.planets[p.home];
  if (!home || !home.colony) return null;
  settle(home);
  const d = derive(home);
  return { planet: home.id, name: home.name, type: home.type, hab: d.habTotal, tier: d.tier, pop: Math.floor(home.colony.pop), colonies: p.colonies.length, ships: (p.ships || []).length, trophies: Object.keys(p.trophies || {}).length };
}

// Every 30 s: battles, finished research/ships/missions, constructions, ripe crops, and new invasions.
function tick() {
  if (!world) return;
  const t = now();
  let changed = resolveDue(t);
  if (exTick(t)) changed = true;
  for (const [key, p] of Object.entries(world.players)) {
    const due = (p.research && p.research.done <= t) || (p.yard && p.yard.done <= t) || (p.ships || []).some(s => s.mission && ((!s.mission.arrived && s.mission.arrive <= t) || (s.mission.back && s.mission.back <= t))) || (p.moves || []).some(m => m.arrive <= t);
    if (due) { settlePlayer(key, t); changed = true; notify(key, 'civ', { kind: 'player' }); }
  }
  for (const p of Object.values(world.planets)) {
    const col = p.colony;
    if (!col) continue;
    if (roleDue(col, t)) { settle(p, t); changed = true; notify(col.owner, 'civ', { kind: 'colony', planet: p.id }); }
    if (col.buildings.some(b => b.done && b.done <= t)) { settle(p, t); changed = true; notify(col.owner, 'civ', { kind: 'colony', planet: p.id }); }
    const ready = col.plots.filter(x => x.crop && x.ready <= t).length;
    if (ready && ready > (col.notifiedReady || 0)) {
      col.notifiedReady = ready; changed = true;
      notify(col.owner, 'civ', { kind: 'crops', planet: p.id, name: p.name, ready });
    }
    if (on(4) && ready && !col.farmUp.includes('replant')) { // halfway through the window: one reminder per batch
      const old = col.plots.filter(x => x.crop && x.ready <= t && t >= (Math.max(x.ready, since(4)) + wiltAt(p, x)) / 2).length;
      if (old > (col.wiltWarned || 0)) { col.wiltWarned = old; changed = true; notify(col.owner, 'civ', { kind: 'wilt', planet: p.id, name: p.name, n: old }); }
    } else if (!ready) col.wiltWarned = 0;
    // maybe some aliens show up
    const owner = world.players[col.owner];
    if (owner && devOf(col) >= CFG.invasionMinDev && t - col.founded >= CFG.invasionGraceHours * H / CFG.speed && t - (col.lastInv || 0) >= (!on(2) ? CFG.before.invasionCooldownHours : t - (owner.seen || 0) >= CFG.mercyHours * H ? CFG.absentCooldownHours : CFG.invasionCooldownHours) * H / CFG.speed
      && t - (owner.seen || 0) < (on(2) ? CFG.absentMaxDays : CFG.invasionActiveDays) * 24 * H && t - (owner.made || 0) >= CFG.newPlayerShieldHours * H / CFG.speed && t >= (col.calmTo || 0) && !activeInvasion(p.id)) {
      const chance = (30 * CFG.speed) / ((on(2) ? CFG : CFG.before).invasionHours * 3600) * (1 + (mods(owner).invFreq || 0));
      if (rand() < chance) { spawnInvasion(drawnTo(p), null, p); changed = true; }
    }
  }
  // old trade offers go back to their owners
  for (const tr of [...world.trades]) if (tr.expires <= t) {
    world.trades.splice(world.trades.indexOf(tr), 1);
    const p = world.players[tr.from];
    if (p) { gain(p.res, tr.give); logTo(tr.from, '🤝', `Nobody took your trade offer, so ${amtText(tr.give)} came back to you.`); }
    changed = true;
  }
  // contracts: unsigned offers go back; running ones pay out as the seller's colonies settle, and end on time
  for (const c of [...world.contracts]) {
    if (c.status === 'open' && c.expires <= t) {
      world.contracts.splice(world.contracts.indexOf(c), 1);
      const p = world.players[c.buyer];
      if (p) { gain(p.res, c.pay); logTo(c.buyer, '📜', `Nobody signed your contract, so ${amtText(c.pay)} came back to you.`); }
      changed = true;
    } else if (c.status === 'active' && c.taxFrom <= t) {
      const sp = world.players[c.seller];
      if (sp) for (const id of sp.colonies) if (world.planets[id] && world.planets[id].colony) settle(world.planets[id], Math.min(t, c.end));
      if (c.end <= t) {
        c.status = 'done';
        logTo(c.buyer, '📜', `Your contract with ${c.sellerName} ended. You got ${Math.floor(c.got)} ${RES[c.res].name} in total.`);
        logTo(c.seller, '📜', `Your contract with ${c.buyerName} ended. Your ${RES[c.res].name} is all yours again.`);
      }
      changed = true;
    }
  }
  world.contracts = world.contracts.filter(c => c.status !== 'done' || (!c.cancelled && !(c.seen && c.seen[c.buyer] && c.seen[c.seller]) && t - c.end < 24 * H)); // ended: kept until both sides saw it (a day at most); cancelled: gone
  if (expTick(t)) changed = true;
  if (on(10) && settleMeals(Object.keys(world.players), t)) changed = true;
  if (world.nest && world.nest.end <= t) { // the nest moved on, or the wreck drifted apart
    const n = world.nest; world.nest = null; changed = true;
    if (!n.dead) for (const k of Object.keys(n.by)) if (world.players[k]) logTo(k, '👾', `The ${FACTIONS[n.faction].name} moved their nest before it fell. Next time, bring more ships.`);
    for (const k of activePlayers(t)) notify(k, 'civ', { kind: 'nest' });
  }
  if (arkTick(t)) changed = true; // stage 14: the Hive Ark
  // galaxy events
  if (world.event && world.event.status === 'on' && world.event.end <= t) { finishEvent(world.event.progress >= world.event.goal && EVENTS[world.event.kind].coop); changed = true; }
  if (!world.nextEventAt) { world.nextEventAt = t + Math.round(CFG.eventFirstMin * 60000 / CFG.speed); changed = true; }
  if (!activeEvent(t) && t >= world.nextEventAt) {
    if (activePlayers(t).length) {
      const kinds = Object.keys(EVENTS).filter(k => !world.lastEvent || k !== world.lastEvent.kind);
      startEvent(kinds[Math.floor(rand() * kinds.length)]);
    } else world.nextEventAt = t + H;
    changed = true;
  }
  if (changed) save();
}

let tickTimer = null;
function init({ dataDir, notify: n, broadcast: b, award: a, spend: sp, petOf: po, isAdmin: ia, resetBubbles: rb, store: stl } = {}) {
  if (stl) store = stl;
  if (dataDir) DATA_DIR = dataDir;
  if (n) notify = n;
  if (b) broadcast = (text, who) => { addNews(who ? `${who}: ${text}` : text); b(text, who); };
  if (a) award = a;
  if (sp) spend = sp;
  if (po) petOf = po;
  if (ia) isAdmin = ia;
  if (rb) resetBubbles = rb;
  load();
  clearInterval(tickTimer);
  tickTimer = setInterval(tick, 30000);
  tickTimer.unref();
}

module.exports = { _coMoves: coMoves, _coDay: coDay, _coLeft: coLeft, _coInit: coInit, _mkTake: mkTake, _backBoost: backBoost, _upkeepDay: t => upkeepDay(t), _upCost: upCost, _devOf: devOf, _folk: pl => syncFolk(pl), _shipBase: shipBase, _mods: mods, _bizTakes: bizTakes, _mkStep: mkStep, _exRaid: exRaid, _mkInit: mkInit, _tripCost: tripCost, _goodsPrice: goodsPrice, _buildCost: buildCost, _odds: raidOdds, init, api, flush, summary, colonyNames, tick, _world: () => world, _cfg: CFG, _factions: FACTIONS, _defense: defensePower, _attack: attackPower, _derive: derive, _settle: settle, _spawn: (id, f) => spawnInvasion(world.planets[id], f), _setRand: f => { rand = f || Math.random; }, _startEvent: k => startEvent(k), _finishEvent: ok => finishEvent(ok), _moneyPerHour: k => moneyPerHour(k), _presLoc: k => presLoc(k), _fleetPower: k => fleetPower(world.players[k]), _ships: SHIPS, _patrol: k => patrolWeek(k), _exch: () => exch(), _exSettle: () => exSettle(), _uniqTick: uniqTick, _signal: addSignal, _sets: SETS };
