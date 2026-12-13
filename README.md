# Lantern Keeper of Fog Harbor

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/PixelFoundryLab/lantern-keeper-fog-harbor/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/PixelFoundryLab/lantern-keeper-fog-harbor/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original maze game built for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200). One rainy night in Fog Harbor: you are the lantern keeper, and the last ferry leaves at full tide. Cross three stone-alley maze districts — the Fish Market, the Shipyard, Beacon Cliff — light each district's signal beacon, and reach the dock before the rising tide seals the streets.

## The run

- **A maze you can see** — procedurally carved harbor alleys with loops, copper doors and keys placed by route distance, so every district asks for a detour: key first, door, then beacon.
- **A way out worth finding** — each beacon throws a beam into the fog once lit; the exit gate / ferry dock glows green, but the gate keeper turns you away until the beacon burns.
- **A map that fills as you go** — the harbor chart starts as dark water and fills alley by alley inside your lantern radius, with charted percentage, flooded streets, keys, beacon and exit plotted as the fog lifts.
- **Timed and counted** — run clock, step counter, beacon progress, keys and score are always on screen; the tide gauge shows exactly when low alleys flood (35%) and when all streets go under (85%).
- **Depth** — patrol watchmen sweep honest light cones (walls block them; caught means back to the gate, +15s), flooded alleys slow your wading and deep water blocks you without boots, and between districts a chandler offers one of three route-changing tools: Storm Lantern (wider light), Wading Boots (flood-proof), Pocket Watch (freeze the tide 8s).
- **Feel** — hover any alley to chalk the shortest safe route with its step cost, click to walk it; synthesized rain, fog bell, puddle footsteps and beacon chimes via WebAudio, no audio files.

## Controls

WASD / arrow keys walk · mouse hover = route preview · click = walk the chalked route · SPACE = pocket watch · R = restart district · M = mute rain · 1/2/3 or click to choose an upgrade.

## Running it

Static files, no build step, no network requests. Serve `game/` with any static server (or `node serve.ts`) and open it in desktop Chrome. `node main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored make.fun library.

## Source layout

`game/src/` is split by system: `mazeGenerator` (carving + BFS route maths), `fogOfWarMap` (the filling chart), `tideSystem` (flood clock), `patrolLanterns` (watchmen + light cones), `routePreview` (chalk routes), `upgradeShop` (the chandler), `achievements` (honors + logbook), `audioSynth` (rain and bells), `worldRenderer` (stone, water, fog, figures), `hudRenderer` (timed-and-counted HUD), `config` (districts and tuning), `main` (loop and state).

MIT licensed. Built with an AI coding agent for make.fun.
