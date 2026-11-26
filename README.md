# Island Ring Rally

A complete, original flight game for the make.fun **best flight game** bounty: fly a piston prop plane over a tropical archipelago, thread glowing sky rings in order, mind your fuel and the gusts, and grease the landing on a grass-and-tarmac island strip. Three sorties — a calm home circuit, a breezy two-island hop, and a storm run past the lighthouse — each scored on rings, landing quality, time and fuel saved.

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/luckylawless1/island-ring-rally-v2/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/luckylawless1/island-ring-rally-v2/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

## Play it

The game is static files under `game/` — no build step, no network. Serve the folder with anything static, for example:

```
node serve.ts          # then open http://localhost:8080
```

or hand the entry in (copies `game/` + `screenshots/` to the output and writes `dossier.json`):

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W / S** — throttle up / down
- **↑ / ↓** or **mouse** — pitch (pull to climb)
- **← / →** or **mouse** — bank and turn
- **B** or **Space** — wheel brakes on the ground
- **P** — pause · **M** — mute · **R** — fly the sortie again

## What's in the game

- A hand-rolled software 3D renderer (no engine, no libraries): projected islands with beaches, cliffs, palm trees, harbour huts and a striped lighthouse, a low-poly plane in a chase view, and weather that changes the light.
- A flight model with the disciplines that make flying interesting: a real stall that drops the nose, banked coordinated turns, gusting wind that carries the plane, fuel that burns with throttle, and landings judged on sink rate, speed and alignment.
- Full instruments: airspeed, altitude and vertical speed, a heading tape, an artificial horizon, fuel and throttle gauges, a wind readout and a live minimap.
- Synthesised WebAudio sound — engine, wind, ring chimes, touchdown thuds — with no audio files.
- Deterministic world generation from a seed, and staged `?shot=` scenes used to take the screenshots in `screenshots/` (real renders of the game's own code).

## Layout

- `main.ts` — the handover program (Node 22, standard library only)
- `game/index.html` + `game/src/*.js` — the game: `world` (the archipelago and the sorties), `physics` (flight model and weather), `render` (the 3D renderer), `hud` (instruments and screens), `input`, `audio`, `config`, `random`
- `screenshots/` — four real renders of the game
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the competition kit unchanged

## License

MIT — see `LICENSE`.
