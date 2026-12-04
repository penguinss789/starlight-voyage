# starlight-voyage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/penguinss789/starlight-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/penguinss789/starlight-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game: pilot the survey ship SS Wayfarer across a seeded
star map, scan the planets, bring their finds home, and beat the 180-second
survey clock. Built for the make.fun competition
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

You are the survey pilot at Helios Gate. Seven named planets hang in the
system — Aurora Prime, Emberfall, Tidepool, Glassmere, Ironhold, Vesper,
Hollowstar — each hiding one find: water ice, a Helium-3 pocket, spore
meadows, an old survey cache, resonant crystals, an ancient beacon, a signal
fragment. Fly within a planet's ring and scan it; fly closer and the find
comes aboard. Three discoveries triangulate a distress signal and reveal an
eighth site, the wreck of the Kestrel, worth 100 points.

- **Fuel is the route.** Thrust burns it; dock at Helios Gate to refuel.
  Run dry far from home and the run ends stranded.
- **Time is the other route.** The survey window is 180 seconds. When it
  closes, leftover fuel pays a bonus and a full survey of every site pays
  +50.
- **Discoveries change the next move.** A Helium-3 find refuels you
  mid-route; the wreck only appears once you have found three things; the
  map rewards going further out.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

| Key | Action |
| --- | --- |
| ← → | Turn the ship |
| ↑ | Thrust (burns fuel) |
| ↓ | Brake |
| E / SPACE | Scan a planet in range |
| Mouse | Click a planet to set a waypoint · SCAN / pause / sound buttons |
| ESC / P | Pause / resume |
| M | Mute |

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Files

- `game/` — the playable game (plain canvas, no library): `index.html` plus
  `src/` split by job (`config`, `random`, `starmap`, `ship`, `survey`,
  `input`, `audio`, `render`, `autopilot`, `shots`, `main`).
- `screenshots/` — renders of the game itself: mid-survey, how-to-play, mission
  complete with the discovery log.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `shots.json` — the three screenshot scenes (`?shot=play|start|end&seed=1`).

## License

MIT — see `LICENSE`.
