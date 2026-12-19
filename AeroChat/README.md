# AeroChat

A classic-messenger-style group chat with a glossy Frutiger Aero look. It's built for a small group of friends. One PC hosts the chat, and friends reach it from anywhere through [Tailscale](https://tailscale.com) Funnel. They only need the AeroChat app and an invite code.

## Features

- **Screen names with passwords**, automatic sign-on, and getting bumped off if the same name signs on somewhere else.
- **Chat rooms** that hold 23 people each (Lobby overflows into Lobby 2, 3 and so on), private rooms, room topics, invites, `/me`, `//roll` dice, and `/help`.
- **Buddy List** with groups, Everyone Online and Offline sections, sign-on/off sounds, and Buddy Pounce.
- **Statuses:** Available, Away (saved away messages; `%n` becomes the other person's name), Busy, Invisible, automatic Idle, and a "What's on your mind?" line.
- **IMs** with typing indicators, away auto-replies, and messages that wait for someone who's offline.
- **Text formatting** (font, size, bold, italic, underline, colour, highlight), an emoji picker, and classic text smileys.
- **Profiles**, buddy icons (an emoji or your own picture), Get Info, a Member Directory, Warn and Block.
- **A virtual pet** that lives on the server, even while you're offline. It hatches from an egg and grows up (Baby, Child, Teen, then a Radiant, Cheery or Scruffy Adult depending on care mistakes). It gets hungry and bored, poops, sleeps at night (turn the lights off), gets sick (medicine), misbehaves (scold it), and plays a left-or-right guessing game. Neglected for about 2½ days, it floats off to the stars and you hatch a new egg; past pets are kept in the Star Garden. Daycare pauses everything for 15 Bubbles a day. Dress it up with *Bubbles* (points) from the daily sign-on bonus, streaks and games. Rules are in `pet.js`.
- **Invite codes:** the 🎟 button in the Buddy List makes a one-use code (7 days) for a friend's new screen name.
- **My Little Galaxy:** a cartoon space scene with planets, suns, decorations and themes to buy, which friends can visit.

See [SECURITY.md](SECURITY.md) for security notes and known weaknesses.

## Layout

| Path | What it is |
| --- | --- |
| `server.js` | The chat server. Node.js, no dependencies. |
| `public/index.html` | The whole chat page: HTML, CSS and JS in one file. |
| `civ.js` | Star Colonies game rules. All of it runs on the server; tuning numbers are in `CFG` at the top. Saves to `world.json`. |
| `public/civ-ui.js` | Star Colonies screens, the tutorial and hover tips. |
| `tests/` | Test scripts. They use port 8799 and throwaway data, never the live chat. |
| `Start AeroChat.bat` | Runs the server without the desktop app. |
| `desktop/` | The Electron desktop app (window, tray icon, notifications). On the host PC it runs the server itself. |

## Star Colonies

A cozy galaxy-building game inside the chat. Open it with the 🚀 Star Colonies button under your pet.

- **Colonies:** pick a home world, then build, farm, mine and collect. Habitability tiers (Cozy, Thriving, Paradise) unlock more.
- **Research and ships:** a 30-tech tree, a Spaceport and 7 ship types. Explore the shared Star Map and settle more planets.
- **Raiders (survival rules):** alien raids hit growing colonies after a warning. A lost raid steals supplies, kills colonists, knocks building levels out and can destroy ships; an undefended outpost can be wiped out (the home colony always survives). Turrets, Environment Shields, defense research and Defenders matter. Fairness: brand-new players get 24 h of protection, and owners away 12 h+ take half damage and can't lose a colony. Friends can send ships to help; wins give salvage, Bubbles and trophies.
- **🌟 Hub:** a daily crate, a goal list, trading and gifts, galaxy events (bonus and co-op), a Bubbles shop (looks only) and a leaderboard.
- **📖 Tutorial:** 8 guided chapters with highlighted tooltips, plus hover tips everywhere.

Timers run on the server clock, so colonies keep going while everyone is offline.

## Tests

Run from this folder: `node tests/civ-test.js`, `civ34-test.js`, `civ56-test.js`, `server-test.js` and `economy-test.js`, with `AEROCHAT_TEST_SIGNUP=1` set (it lets those scripts make accounts without invite codes). `tests/pet-sim-test.js` fast-forwards a pet's life, and `tests/invite-test.js` checks invite codes and the address checks. Run the screen tests with Electron, for example `desktop/node_modules/electron/dist/electron.exe tests/ui-civtut-test.js`; add `W=420 H=860` to test phone size. The test scripts load the server from `C:/Users/Fekre/aero-chat`, so change that path if your copy lives somewhere else.

## Hosting

1. Install Node.js and Tailscale on the host PC.
2. Either run `Start AeroChat.bat`, or install the desktop app. The app hosts automatically on the PC whose Tailscale IP matches `HOST_IP` in `desktop/main.js`, so **change that to your own Tailscale IP** first, and set `REMOTE` to your own Funnel address.
3. Turn on the public address once: `tailscale funnel --bg 8790` (approve Funnel in the Tailscale admin console the first time). Turn it off with `tailscale funnel --https=443 off`.
4. Send friends the installer and an invite code from the 🎟 button. The first screen name on a new server needs no code.

The server listens only on `127.0.0.1` and the host's Tailscale address, not on the home network; Funnel forwards public HTTPS traffic to `127.0.0.1`. It refuses requests for other host names and POSTs from other websites (see `SECURITY.md`). Chat data (`accounts.json`, `rooms.json`) is stored next to `server.js`, or in `%APPDATA%\AeroChat` when the desktop app hosts. Passwords are stored as scrypt hashes.

## Building the desktop app

```sh
cd desktop
npm install
node node_modules/electron/install.js   # npm 11 skips Electron's download step
npx electron-builder --win nsis          # makes dist/AeroChat-Setup.exe
```

The build copies `../server.js` and `../public` into the app. To regenerate the icon, run `desktop/build/make-icon.ps1`.
