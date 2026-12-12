// Emberwick game state and rules: five seeded hedge mazes, brass keys, a
// locked golden gate, ember shards that feed the lantern, and gloom moths
// that steal your light. A run is timed, every step is counted.
import { carveMaze, keyOf, LEVELS } from './maze.js';
import { findPath, hintTarget } from './path.js';
import { makeRng, pick } from './rng.js';
import { sfx } from './audio.js';

export const DIFFICULTIES = {
  wanderer: { label: 'Wanderer', oilDrain: 0.55, mothSpeed: 0.55, flares: 4, scoreMul: 1 },
  keeper: { label: 'Keeper', oilDrain: 0.8, mothSpeed: 0.8, flares: 3, scoreMul: 1.5 },
  nightmare: { label: 'Nightmare', oilDrain: 1.1, mothSpeed: 1.1, flares: 2, scoreMul: 2.5 },
};

export function newRun(seed = 20261212, difficulty = 'keeper') {
  const s = {
    seed, difficulty, diff: DIFFICULTIES[difficulty],
    level: 0, phase: 'title', // title | playing | paused | levelclear | gameover | victory
    score: 0, totalMoves: 0, totalTime: 0, shardsGot: 0,
    log: [], particles: [], hoverPath: null, hintPath: null, hintUntil: 0, flareUntil: 0,
    rng: makeRng(seed ^ 0x51ab),
  };
  loadLevel(s, 0);
  log(s, 'The hedge maze wakes. <b>Find the brass key.</b>');
  return s;
}

export function loadLevel(s, level) {
  s.level = level;
  s.maze = carveMaze(level, s.seed);
  s.player = { ...s.maze.start };
  s.renderPos = { ...s.maze.start };
  s.from = { ...s.maze.start }; s.to = null; s.stepT = 1; s.moving = false;
  s.pathQueue = [];
  s.explored = new Set();
  s.moves = 0; s.levelTime = 0; s.keysHeld = 0;
  s.oil = s.maze.cfg.oil; s.oilMax = s.maze.cfg.oil;
  s.flares = s.diff.flares;
  s.moths = s.maze.mothStarts.map(m => ({ x: m.x, y: m.y, tx: m.x, ty: m.y, phase: s.rng() * 6.28, wait: 0 }));
  s.hintPath = null; s.hoverPath = null; s.particles = [];
  s.chalk = new Set(); // keeper's chalk crosses: mark a dead end, never re-walk it
  reveal(s, 3.4);
}

export function log(s, html) {
  s.log.unshift(html);
  s.log = s.log.slice(0, 4);
}

// The map fills: everything within lantern reach becomes explored forever.
export function reveal(s, radius) {
  const { cols, rows } = s.maze;
  for (let y = Math.max(0, s.player.y - 9); y <= Math.min(rows - 1, s.player.y + 9); y++)
    for (let x = Math.max(0, s.player.x - 9); x <= Math.min(cols - 1, s.player.x + 9); x++)
      if (Math.hypot(x - s.player.x, y - s.player.y) <= radius) s.explored.add(keyOf(x, y));
}
export function exploredPct(s) {
  let floors = 0;
  for (let y = 0; y < s.maze.rows; y++) for (let x = 0; x < s.maze.cols; x++)
    if (!s.maze.wall.has(keyOf(x, y))) floors++;
  let seen = 0;
  for (const k of s.explored) {
    const [x, y] = k.split(',').map(Number);
    if (!s.maze.wall.has(keyOf(x, y))) seen++;
  }
  return Math.round(100 * seen / floors);
}

export function startRun(s) {
  if (s.phase === 'title' || s.phase === 'gameover' || s.phase === 'victory') {
    const fresh = newRun(s.seed + (s.phase === 'title' ? 0 : 1), s.difficulty);
    Object.assign(s, fresh);
  }
  s.phase = 'playing';
  log(s, `Level 1 · <b>${s.maze.cfg.name}</b> — par ${s.maze.cfg.par}s.`);
}
export function nextLevel(s) {
  if (s.level + 1 >= LEVELS.length) { s.phase = 'victory'; sfx.win(); return; }
  loadLevel(s, s.level + 1);
  s.phase = 'playing';
  log(s, `Level ${s.level + 1} · <b>${s.maze.cfg.name}</b> — ${s.maze.keys.length} key${s.maze.keys.length > 1 ? 's' : ''}, par ${s.maze.cfg.par}s.`);
}

function burst(s, x, y, color, n = 14) {
  for (let i = 0; i < n; i++)
    s.particles.push({ x, y, r: 2 + s.rng() * 3, color, life: 1, vx: (s.rng() - 0.5) * 0.06, vy: -s.rng() * 0.05 });
}

// One grid step. Returns false when a hedge (or the locked gate) says no.
export function tryStep(s, dx, dy) {
  if (s.phase !== 'playing' || s.to) return false;
  const nx = s.player.x + dx, ny = s.player.y + dy;
  if (s.maze.wall.has(keyOf(nx, ny))) { sfx.bump(); return false; }
  const atGate = nx === s.maze.exit.x && ny === s.maze.exit.y;
  if (atGate && s.keysHeld < s.maze.keys.length) {
    sfx.bump();
    log(s, `The gate is locked. <b>${s.maze.keys.length - s.keysHeld} key${s.maze.keys.length - s.keysHeld > 1 ? 's' : ''}</b> still hidden.`);
    return false;
  }
  s.from = { ...s.player };
  s.player = { x: nx, y: ny };
  s.to = { x: nx, y: ny }; s.stepT = 0; s.moving = true;
  s.moves++; s.totalMoves++;
  sfx.step();
  reveal(s, 3.4);
  onEnterCell(s);
  return true;
}

function onEnterCell(s) {
  const { x, y } = s.player;
  for (const sh of s.maze.shards) {
    if (!sh.taken && sh.x === x && sh.y === y) {
      sh.taken = true; s.shardsGot++;
      s.oil = Math.min(s.oilMax, s.oil + 9);
      const pts = Math.round(60 * s.diff.scoreMul);
      s.score += pts;
      burst(s, x, y, '#ffb347'); sfx.shard();
      log(s, `Ember shard! <b>+${pts}</b> · lantern +9 oil.`);
    }
  }
  for (const k of s.maze.keys) {
    if (!k.taken && k.x === x && k.y === y) {
      k.taken = true; s.keysHeld++;
      const pts = Math.round(300 * s.diff.scoreMul);
      s.score += pts;
      burst(s, x, y, '#7ee0c3', 22); sfx.key();
      log(s, s.keysHeld >= s.maze.keys.length
        ? `Brass key! <b>+${pts}</b> — the golden gate is <b>open</b>.`
        : `Brass key ${s.keysHeld}/${s.maze.keys.length}! <b>+${pts}</b>`);
    }
  }
  if (x === s.maze.exit.x && y === s.maze.exit.y && s.keysHeld >= s.maze.keys.length) {
    const timeBonus = Math.max(0, Math.round((s.maze.cfg.par - s.levelTime) * 8 * s.diff.scoreMul));
    const mapBonus = exploredPct(s) * 2;
    const oilBonus = Math.round(s.oil * 2);
    s.lastClear = { timeBonus, mapBonus, oilBonus, moves: s.moves, time: s.levelTime };
    s.score += 500 + timeBonus + mapBonus + oilBonus;
    burst(s, x, y, '#ffd873', 34); sfx.gate();
    s.phase = s.level + 1 >= LEVELS.length ? 'victory' : 'levelclear';
    if (s.phase === 'victory') sfx.win();
    log(s, `<b>${s.maze.cfg.name} cleared</b> in ${fmtTime(s.levelTime)} · ${s.moves} moves.`);
  }
}

// Click-to-walk: only to tiles the lantern has already shown you.
export function walkTo(s, tile) {
  if (s.phase !== 'playing') return false;
  if (s.maze.wall.has(keyOf(tile.x, tile.y)) || !s.explored.has(keyOf(tile.x, tile.y))) return false;
  const path = findPath(s.maze, s.player, tile);
  if (!path || !path.length) return false;
  s.pathQueue = path;
  return true;
}
export function hoverTo(s, tile) {
  if (s.phase !== 'playing' || s.maze.wall.has(keyOf(tile.x, tile.y)) || !s.explored.has(keyOf(tile.x, tile.y))) {
    s.hoverPath = null; return;
  }
  s.hoverPath = findPath(s.maze, s.player, tile);
}

export function useFlare(s, now) {
  if (s.phase !== 'playing' || s.flares <= 0) return false;
  s.flares--;
  s.flareUntil = now + 2600;
  reveal(s, 8.5);
  burst(s, s.player.x, s.player.y, '#ffe9b0', 26);
  sfx.flare();
  log(s, `Lantern flare! The map drinks in the light. <b>${s.flares} left.</b>`);
  return true;
}
export function toggleChalk(s) {
  if (s.phase !== 'playing') return false;
  const k = keyOf(s.player.x, s.player.y);
  if (s.chalk.has(k)) s.chalk.delete(k); else s.chalk.add(k);
  return true;
}
export function useThread(s, now) {
  if (s.phase !== 'playing') return false;
  const target = hintTarget(s);
  s.hintPath = findPath(s.maze, s.player, target);
  s.hintUntil = now + 3400;
  s.score = Math.max(0, s.score - 120);
  log(s, `A red thread unspools toward the ${s.keysHeld >= s.maze.keys.length ? 'gate' : 'key'}. <b>−120</b>`);
  return true;
}

function mothTouch(s) {
  s.oil = Math.max(0, s.oil - 14);
  s.score = Math.max(0, s.score - 150);
  burst(s, s.player.x, s.player.y, '#b388ff', 20);
  sfx.moth();
  log(s, `A gloom moth brushes the lantern! <b>−14 oil, −150</b>`);
  // The moth flees to a far corridor; the run goes on, poorer.
  for (const m of s.moths) if (Math.hypot(m.x - s.player.x, m.y - s.player.y) < 1.2) {
    const far = s.maze.mothStarts[0];
    m.x = m.tx = far.x; m.y = m.ty = far.y; m.wait = 2.5;
  }
}

// Advance timers, smooth steps, moth patrols, oil burn. dt in seconds.
export function tick(s, dt, now) {
  for (const p of s.particles) { p.x += p.vx; p.y += p.vy; p.life -= dt * 1.4; }
  s.particles = s.particles.filter(p => p.life > 0);
  if (s.to) {
    s.stepT += dt / 0.115;
    const t = Math.min(1, s.stepT);
    const ease = t * t * (3 - 2 * t);
    s.renderPos = { x: s.from.x + (s.to.x - s.from.x) * ease, y: s.from.y + (s.to.y - s.from.y) * ease };
    if (t >= 1) { s.to = null; s.moving = false; s.renderPos = { ...s.player }; }
  }
  if (s.phase !== 'playing') return;
  s.levelTime += dt; s.totalTime += dt;
  s.oil -= s.diff.oilDrain * dt;
  if (s.oil <= 0) {
    s.oil = 0; s.phase = 'gameover'; sfx.lose();
    log(s, 'The lantern gutters and dies in the hedge dark.');
    return;
  }
  if (!s.to && s.pathQueue.length) {
    const next = s.pathQueue.shift();
    if (!tryStep(s, next.x - s.player.x, next.y - s.player.y)) s.pathQueue = [];
  }
  for (const m of s.moths) {
    if (m.wait > 0) { m.wait -= dt; continue; }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    const speed = s.diff.mothSpeed * (1 + s.level * 0.12);
    if (d < 0.05) {
      // Patrol: drift toward the keeper when close, wander otherwise.
      const near = Math.hypot(s.player.x - m.x, s.player.y - m.y) < 6;
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([ox, oy]) => ({ x: Math.round(m.x) + ox, y: Math.round(m.y) + oy }))
        .filter(p => !s.maze.wall.has(keyOf(p.x, p.y)));
      if (options.length) {
        const chosen = near
          ? options.sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[s.rng() < 0.75 ? 0 : options.length - 1]
          : pick(s.rng, options);
        m.tx = chosen.x; m.ty = chosen.y;
      }
    } else {
      m.x += dx / d * speed * dt; m.y += dy / d * speed * dt;
    }
    if (Math.hypot(m.x - s.player.x, m.y - s.player.y) < 0.55) mothTouch(s);
  }
  if (s.flareUntil > now) reveal(s, 8.5);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
