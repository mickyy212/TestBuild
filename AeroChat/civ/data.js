// Star Colonies: every tuning number (CFG) and the catalogs: buildings, crops, research, ships, aliens.
// One of the files behind civ.js, which says how they fit together. Names from the other files are on `civ`.
'use strict';
const civ = require('./shared');
Object.assign(civ, {
  weeksOf, patrolWeek,
});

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
  // 38 is the crew goal, the first-day path and the evening line in the Lobby (together.js). Lowering lightStage to 37 switches it off.
  lightStage: Number(process.env.AEROCHAT_LIGHT_STAGE) || 38,
  crew38: { hours: 48, bubbles: 15, loot: { food: 120, metal: 120, science: 20 } }, // stage 38: a small goal for everybody together, a new one every 48 hours
  first38: { days: 7, bubbles: 30, loot: { food: 100, metal: 100, energy: 60 } },   // stage 38: the first-day path, for players this new
  recap38: { hour: 23 },    // stage 38: the evening line in the Lobby, from this hour on (UTC; 23 is 6 pm in New York in winter)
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
const effOf = id => (civ.on(24) && TECH24[id] && TECH24[id].eff) || (TECH[id] || {}).eff || {};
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
const deepBase = k => civ.on(26) ? Object.fromEntries(Object.entries(DEEP[k].cost).map(([r, n]) => [r, r === 'science' ? CFG.deepScience25 : RES[r].rare ? Math.round(n * CFG.deepRare25) : n])) : DEEP[k].cost;
const deepCost = (p, k) => civ.scaleAmt(deepBase(k), CFG.deepGrow ** ((p.deep || {})[k] || 0) * CFG.deepAll ** Object.values(p.deep || {}).reduce((a, b) => a + b, 0));
const labCost = (p, id) => { const c = deepOf(id) ? deepCost(p, id.slice(5)) : civ.techCost(id), off = civ.perkOf(p, 'lab'); return off ? civ.scaleAmt(c, 1 - off) : c; };
const shipBase = cls => { // stage 24: the more advanced a ship, the more Titanium it takes
  const c = SHIPS[cls], ti = civ.on(24) && c.tech ? CFG.shipTitanium[TECH[c.tech].t] : 0; return ti ? { ...c.cost, titanium: ti } : c.cost;
};
const shipCost = (p, cls) => { const off = civ.perkOf(p, 'yard'); return off ? civ.scaleAmt(shipBase(cls), 1 - off) : shipBase(cls); };
const shipUpCost = (p, ship) => { const off = civ.perkOf(p, 'yard'), c = civ.shipUpgradeCost(ship), x = off ? civ.scaleAmt(c, 1 - off) : c; if (civ.on(32) && ship.lvl >= CFG.maxLevel) for (const [k, v] of Object.entries(CFG.shipMat32)) x[k] = v * (ship.lvl + 1 - CFG.maxLevel); return x; }; // stage 32: levels above 5 need materials (the Shipwright perk takes nothing off them)
const labLevels = p => p.colonies.reduce((n, id) => n + (civ.world.planets[id] && civ.world.planets[id].colony ? civ.kindLevels(civ.world.planets[id], 'lab') : 0), 0);
const labFast = p => civ.on(26) ? Math.min(CFG.labSpeedMax, CFG.labSpeed * labLevels(p)) : 0; // stage 26
const labMs = (p, id) => Math.round((deepOf(id) ? Math.round(CFG.deepMins * 60000 / CFG.speed) : civ.techMs(id)) / (1 + (civ.mods(p).haste || 0) + labFast(p)));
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
  if (!civ.on(15)) return MONTH.weeks;
  const L = MONTH.weeks.length, n = Math.max(0, Math.floor((civ.now() - s.t) / civ.weekMs()) - L + 1) + 1;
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

Object.assign(civ, {
  CFG, BUILD, RES, PTYPES, RES_KEYS, SETS, effOf, DEEP, ALIEN, MINE, ORDERS, ROLES, PACKS, PT24, CROPS, CROP_OLD, FARM_UP, TECH, SHIPS, shipUpCost,
  deepOf, TECH24, FACTIONS, SUPPLIES, PREPS, weekAt, MONTH, RANKS, ROLE_COST, SKILLS, SIGNALS, SAFE, SUPPLY_ASKS, TWISTS, ELITE_PLANS, PROJECTS,
  alienSum, alienCost, labCost, labMs, deepLocked, labFast, RICH, THEMES, BRANCHES, TIER_COST, PAINTS, GUARDS, CROP_JOB, pc, shipBase, labName,
  shipCost,
});
