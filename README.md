# Emberwick — The Lantern Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zalana28/best-maze-game-20261212-1200/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zalana28/best-maze-game-20261212-1200/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/c/best-maze-game-20261212-1200).

Five seeded hedge mazes, one lantern. Find every brass key, slip past the
gloom moths that steal your light, gather ember shards to feed the flame, and
reach the golden gate before the oil runs dry. Your map fills in as you
explore; every run is timed and every step counted, against a par time.

## How to play

Serve the `game/` folder with any static server (or run `node serve.ts`) and
open it in a desktop browser. No network, no build step, no assets to fetch —
art and sound are drawn and synthesised in code.

- **WASD / arrow keys** — walk the maze
- **Mouse click** on a lit tile — walk there (hover previews the route)
- **F** — lantern flare: reveal a wide ring, fill the map (limited)
- **H** — red thread hint toward the next key or the gate (−120 score)
- **C** — chalk cross on this tile, so a dead end stays marked
- **P** pause · **R** restart · **M** sound on/off

Levels grow from 21×15 to 37×23, gain loop-braiding, extra keys, and more
moths. Three difficulties (Wanderer / Keeper / Nightmare) trade oil drain and
moth speed against score. Clearing a level pays for speed, map explored, and
oil to spare.

## Layout

- `game/index.html`, `game/style.css` — page and panel
- `game/src/maze.js` — seeded maze carving, braiding, key/shard/moth placement
- `game/src/path.js` — BFS routes (click-to-walk, thread, moths)
- `game/src/game.js` — state, rules, timers, scoring
- `game/src/render.js` — lantern-lit board + filling minimap
- `game/src/audio.js` — WebAudio synth effects
- `game/src/main.js` — input, HUD, overlays
- `main.ts` — hand-in program: copies `game/` + `screenshots/` out and writes
  `dossier.json` via `vendor/makefun-game.ts`

MIT licensed. Original idea, art, names, and sounds.
