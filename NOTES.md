# NOTES — Emberwick, The Lantern Maze (best-maze-game-20261212-1200)

Built 2026-12-12 ~19:51–20:00 WIB by builder subagent. No push, no bundle,
no submit, no repo creation (parent's job).

## Kit / anchor

- Kit: `~/workspace/makefun/best-maze-game-20261212-1200-kit/kit.tar.gz`
  from https://make.fun/c/best-maze-game-20261212-1200/kit
  sha256 `2ae700eb961269f478554225a51b4dc3dc032287a17b7d4015e2893cfe87cb14`
  (matches `x-kit-tarball-sha256` response header). Extracted nested at
  `best-maze-game-20261212-1200-kit/best-maze-game-20261212-1200-kit/`.
- `makefun init --license MIT` ran FIRST, before any game file:
  anchor root `0eaf74e55ef2a2d38e9caa340d7734c83bc6e2c3`, drand round 34758848,
  LICENSE commit `46c870e`. LICENSE first line `SPDX-License-Identifier: MIT`.
- `.makefun/freshness.json` is tracked in the anchor commit (kit init did
  that); parent: do NOT include it in the GitHub upload list, keep locally.
- `.makefun/owner.json` = wallet 9UUSuZVY8tTuAuUs2tr93miyp6fQb7vFhCvQXZyo3fcg.
- `vendor/makefun-game.ts` copied unchanged from kit starter,
  sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`
  (verified identical to kit copy).
- No execution-risk / prompt-injection flag hits in this session.

## The game

Original: you are a lantern-keeper in five seeded hedge mazes
(21×15 → 37×23, recursive-backtracker + increasing loop-braiding).
Find 1–3 brass keys hidden in far dead ends, reach the locked golden gate
(always marked on the map), gather ember shards (+score, +lantern oil),
dodge gloom moths that patrol and steal oil/score on touch. Lantern oil
drains constantly — wrong turns cost oil and time. Tools: flare (F, reveals
wide ring), red thread hint (H, −120), chalk marks (C). Map/minimap fills
only where explored; unexplored hedges are faint silhouettes on the board.
HUD: time, moves, score, level, oil meter, key/shard/flare chips, objective,
event log. Keyboard WASD/arrows + mouse click-to-walk with hover route
preview. Three difficulties, pause/restart/mute, title/level-clear/
game-over/victory screens, WebAudio synth only, zero network/external assets.
Files one job each: game/src/{rng,maze,path,audio,render,game,main}.js,
game/index.html, game/style.css; main.ts hands in via vendor library.
All core files authored fresh in-session with 2+ write passes.

## Verification (2026-12-12, headless Playwright Chromium, `node shots.mjs`)

- Staged screenshots are real renders of real staged runs (fixed seed,
  walked along real BFS paths, pickups/reveals/counters fire as in play):
  - 1-run.jpg (cover) 108,634 B — L2 mid-run, key + red thread visible,
    map 47% explored, TIME 0:16.8, MOVES 26, gate marked
  - 2-title.jpg 113,192 B — title/difficulty card over live L1 maze + gate
  - 3-gate.jpg 112,954 B — L3, keys 2/2, standing before open EXIT gate,
    map 68%, TIME 1:37.3, MOVES 156
  - 4-win.jpg 127,798 B — victory card over L5, map 60%, keys 3/3
  All JPEG 1280×720, each ≤256 KiB. Visually inspected: maze, exit/gate,
  filling map, timer + move counter readable in every shot.
- Real-flow playtest (no staging): title → Play click → arrow-key walking
  (moves counted, explored grows) → F flare (flares 3→2) → H thread log →
  C chalk (1 mark) → click-to-walk to explored tile (player arrived,
  moves increased) → P pause. Console errors: 0. Failed requests: 0.
- Determinism: `MAKEFUN_OUTPUT_DIR=/tmp/maze-out1 node main.ts` and
  `/tmp/maze-out2` → `diff -r` clean, BYTE-IDENTICAL.
  dossier.json sha256 `06a261aa60d32f6ef6c06aa1224742ce39e7994322e00551ee22e6f12a295ac2`,
  666,668 bytes (< 1.5 MiB cap).

## Files (bytes; sha256 in build report / git)

game/index.html 2176 · game/style.css 3890 · game/src/rng.js 793 ·
game/src/maze.js 4746 · game/src/path.js 1436 · game/src/audio.js 1792 ·
game/src/render.js 12758 · game/src/game.js 10117 · game/src/main.js 9770 ·
main.ts 1335 · serve.ts 1082 · shots.mjs 5464 · README.md 2339 ·
LICENSE 1131 · vendor/makefun-game.ts 56282 · screenshots 4× ~109–128 KB ·
.makefun/owner.json 57 · NOTES.md (this file)

README badges: make.fun/badge/best-maze-game-20261212-1200.svg +
.../zalana28/best-maze-game-20261212-1200/rank.svg + reward.svg,
linking https://make.fun/c/best-maze-game-20261212-1200.

Not done here (parent): repo creation/upload (exclude .makefun/freshness.json),
bundle, check, submit.
