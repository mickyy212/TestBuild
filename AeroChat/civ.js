// civ.js: "Star Colonies", the galaxy survival game inside AeroChat. The game itself is in the civ folder; the server and the tests load this file.
// Everything here runs on the server: the page only shows results and asks for actions.
// Timers use the server clock and are worked out lazily ("settled") whenever a colony or
// player is read or changed, so nothing depends on anyone being online or on browser timers.
//
// The order matters: a file may use an earlier one while it loads, and any of them once the game runs.
//   data.js      every tuning number (CFG) and the catalogs: buildings, crops, research, ships, aliens
//   core.js      the saved galaxy, helpers, world making, players, colony math, ships, tourists
//   raids.js     raids, ranks and weekly goals, standing orders, raider nests, the Hive Ark
//   market.js    the Galaxy Market, the Exchange, CEO offers, shares, takeovers
//   explore.js   expeditions, the museum, supply orders, bargain buys, the welcome-back card
//   elite.js     elite raids
//   social.js    cosmetics, the Captain’s Guide, daily crates, trades, galaxy events
//   citizens.js  colonists: names, families, moving between colonies
//   views.js     the galaxy project, and what the page gets to see
//   together.js  the crew goal, the first-day path, the evening line in the Lobby
//   api.js       every request from the page, the clock, start-up
// A new system gets its own file: `const civ = require('./shared')`, then Object.assign(civ, { what others use }), and a line below.
'use strict';
require('./civ/data');
require('./civ/core');
require('./civ/raids');
require('./civ/market');
require('./civ/explore');
require('./civ/elite');
require('./civ/social');
require('./civ/citizens');
require('./civ/views');
require('./civ/together');
module.exports = require('./civ/api');
