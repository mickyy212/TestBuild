[![Copyright © 2026 Nick Co. All rights reserved.](https://img.shields.io/badge/%C2%A9%202026-Nick%20Co%20%C2%B7%20All%20rights%20reserved-1565c0)](COPYRIGHT)

# Shared Wrecks: async multiplayer for Out There: Omega Edition

When you die, your ship (its type, cargo, tech, fuel, oxygen and hull) is sent to a small server.
Your friends then find it drifting in their own games as a **Beacon** they can board and salvage.
Nobody has to be online at the same time, and you don't need the same galaxy seed.

The mod uses the game's own (normally local-only) **Cemetery** feature, so shared wrecks look and play
like normal derelicts.

---

## Quick start

You need Windows, Out There: Omega Edition on Steam, and Git (or download this repo as a ZIP).

**One person is the host.** Their PC runs the server, and they play too.
**Everyone else is a player.**

### Host (once)
1. Clone the repo:
   ```
   git clone https://github.com/mickyy212/TestBuild.git
   ```
2. Close the game, then double-click **`Setup Host.bat`**. It:
   - installs Node.js and Tailscale if they're missing (Tailscale is a free private network, so friends can
     reach your PC without opening your router)
   - opens a Tailscale sign-in page: sign in with any Google/Microsoft/GitHub account
   - asks for admin permission once, to let **only Tailscale** traffic reach port 8787
   - installs the mod for you and asks for your pilot name
   - starts the server and prints the address to give your friends, e.g. `http://100.101.102.103:8787`
3. Share your PC with each friend in Tailscale: <https://login.tailscale.com/admin/machines>, then click the
   **...** next to your PC, then **Share**, then enter their email.

**Each time you play:** double-click **`Start Server.bat`** and leave that window open. Close it to stop the server.

### Or: an always-on server (no Tailscale for players)
Run `server/server.js` on any Linux box with Node, with `HOSTS=127.0.0.1` and a secret `KEY=...`, and put
it on the internet with HTTPS (for example `tailscale funnel --bg --https=8443 8787`). Players then enter
`https://your-host:8443/KEY` as the server address. Requests without the key get "not found".

### Player (once)
1. Install Tailscale from <https://tailscale.com/download> and sign in. Accept the host's share invite
   (it arrives by email).
2. Clone the repo (or download it as a ZIP and unzip it).
3. Close the game, then double-click **`Setup Player.bat`**. Enter:
   - the server address the host gave you, e.g. `http://100.101.102.103:8787`
   - your pilot name

That's it. Run setup again any time to change your name or server.

### Playing
- Start a **New Game** and tick **Cemetery**. Shared wrecks only appear in Cemetery runs.
  (The game itself turns leaderboards off for Cemetery runs.)
- On the galaxy map, stars with a wreck show an orange **"✖ wreck: *name*"** marker.
- Fly there and look for the **Beacon** in that system. Board it to salvage.
- When you die past the first star, your ship is uploaded for everyone else. You'll never see your own wrecks
  through the server.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Setup says "Can't reach server" | Is Tailscale connected (tray icon) on both PCs? Did the host share their PC with you? Is the host's server window open? |
| No markers or wrecks in game | Did you tick **Cemetery** in New Game? Has anyone else died yet? Wrecks only appear in star systems generated after they were downloaded (the mod checks every 60 s). |
| Setup says "close Out There first" | The game locks the mod file. Quit the game and rerun. |
| Want to see what the mod is doing | Open `...\OutThereOmega\BepInEx\LogOutput.log` and look for lines tagged `Shared Wrecks`. |
| Remove the mod | Double-click **`Uninstall.bat`**. To also remove BepInEx, run `scripts\uninstall.ps1 -RemoveBepInEx`. Steam's "Verify integrity" does not remove BepInEx. |

If the game isn't found automatically, setup asks for its folder (the one containing `outthereomega.exe`).

---

## How it works

| In game | What the mod does |
|---|---|
| You die and the game saves your wreck to its local cemetery | Uploads a copy to the server. If the server is off, it waits in `BepInEx\config\sharedwrecks_pending.json` and retries. |
| A star system is generated and the game asks "is there a wreck here?" | Also answers yes if another pilot died at that star number. |
| You board the Beacon | Marks that wreck as salvaged for **you** (`sharedwrecks_looted.txt`). Other players can still find it. |

- Wrecks are tied to star numbers. Star 0 is the start, and numbers grow outward in rings, so early deaths land near the start.
- Your own local cemetery wrecks take priority at a star. Otherwise the newest shared wreck there is used.

### Repo layout
```
Setup Host.bat / Setup Player.bat / Start Server.bat / Uninstall.bat   <- double-click these
scripts/   setup and uninstall scripts (PowerShell)
server/    server.js: no dependencies; stores wrecks in server/wrecks.json (not committed)
plugin/    SharedWrecks.cs (source), SharedWrecks.dll (prebuilt), build.ps1
```

### Server details
- `node server/server.js` listens on port 8787, on **127.0.0.1 and the Tailscale address only**, never on
  Wi-Fi/LAN. Set `HOSTS=0.0.0.0` (and `PORT`, `WRECKS_FILE`) to change that, for example on a VPS.
- Endpoints: `GET /health`, `GET /wrecks` (JSON), `GET /wrecks.txt` (format the game reads), `POST /wrecks`.
- It keeps one wreck per player: a new upload replaces that player's older one, so everyone sees each other pilot's last run. The mod also trims your own local Cemetery to your last run. WRECKS_KEEP=n caps the number of players kept (default 50). To delete one, stop the server, edit `server/wrecks.json`, and start it again.
- There's no login. Anyone who can reach the server can upload, which is why it stays on Tailscale.

### Config (`...\OutThereOmega\BepInEx\config\outthere.sharedwrecks.cfg`)
| Key | Meaning |
|---|---|
| `Url` | Server address |
| `Name` | Your pilot name, shown on your wrecks |
| `UploadMyWrecks` | `false` to stop sending your wrecks |
| `ShowMyOwnWrecks` | `true` to receive your own uploads (for testing alone) |
| `PollSeconds` | How often to download new wrecks |

### Rebuilding the plugin
`plugin\build.ps1` compiles with the C# compiler that ships with Windows (.NET Framework 4, C# 5 syntax).
It needs BepInEx already installed in the game folder. Copy the new `SharedWrecks.dll` into
`BepInEx\plugins\`, or rerun Setup Player. Targets the Steam build using Unity 2019.2.21, with the game code in `GAMECODE.dll`.

---

## God game

[`god-game/`](god-game/) is a separate project: **Tiny Genesis**, a pixel art civilization simulator that you play as
a god. Shape the land, call down disasters, change the climate, and watch little people adapt over generations.

Open [`god-game/index.html`](god-game/index.html) in a browser to play. There is nothing to install. Controls and a
file guide are in [`god-game/README.md`](god-game/README.md).

---

Copyright (c) 2026 Nick Co. All rights reserved. See [COPYRIGHT](COPYRIGHT).
