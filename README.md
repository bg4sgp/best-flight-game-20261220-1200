# Cinder Coast Airlift

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A dawn rescue flight game in the browser. You fly the **Kestrel-9**, a twin-prop
floatplane, on three sorties over a volcanic archipelago at first light:
thread the beacon rings on Dawn Patrol, drop a supply crate to a fishing raft
taking water, then carry serum west to the Tern Clinic and climb past Mount
Vesper — always watching the fuel gauge, the hull, and the sink rate on final.

## Play

Serve the `game/` folder with any static server, or from the repo root:

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests: every script is a file under `game/`.

| Key | Action |
| --- | --- |
| Shift / Ctrl | throttle up / down |
| W S or ↑ ↓ | climb / descend |
| A D or ← → | bank left / right |
| drag mouse | stick |
| B | brakes |
| Space | drop supply crate |
| C | chase / cockpit camera |
| R / N | restart / next sortie |
| M | sound on / off |

Land on Cinder Strip (aligned, gentle) or put the floats on open water.
Stopping on the strip refuels, repairs the hull and reloads crates. Stall,
hard arrivals and terrain scrapes all cost hull; an empty tank costs the sortie.

## How it is built

- `game/src/world.js` — the archipelago as a pure height function (volcanic
  cones, the strip bench, beacon sites, a seeded cloud field).
- `game/src/flight.js` — throttle, lift, stall, coordinated turns, fuel burn,
  hull damage, runway and water landings.
- `game/src/missions.js` — the three sorties, leg scoring, crate-drop physics.
- `game/src/render.js` — projected heightfield terrain at dawn, the Kestrel-9
  as layered vector shapes, beacon rings, strip lights, cockpit frame.
- `game/src/hud.js` — speed/altitude tapes, heading ribbon, attitude ball,
  engine cluster, minimap, target marker.
- `game/src/input.js`, `game/src/audio.js` — keyboard/mouse stick and
  procedural twin-prop audio (no audio files).
- `main.ts` — hand-in: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.

Screenshots in `screenshots/` are real renders of the game (`?shot=1..4`
poses the same renderer mid-sortie with the clock frozen): the East Beacon
ring on Dawn Patrol, final approach to Cinder Strip, the cockpit on the
Tern Clinic run, and a crate falling toward raft K-7.

## License

MIT — see `LICENSE`.

---

Built for [make.fun](https://make.fun/r/gxfzhvwe) — enter a bounty of your own.
