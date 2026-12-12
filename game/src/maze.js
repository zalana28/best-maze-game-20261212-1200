// Maze carving: recursive-backtracker perfect maze, then braiding knocks
// extra loops into later levels so a wrong turn is a detour, not a wall.
import { makeRng, shuffle } from './rng.js';

export const LEVELS = [
  { name: 'The Wick Garden', cols: 21, rows: 15, braid: 2, shards: 7, moths: 1, keys: 1, oil: 100, par: 75 },
  { name: 'Cinder Rows', cols: 25, rows: 17, braid: 5, shards: 9, moths: 2, keys: 1, oil: 100, par: 105 },
  { name: 'The Brass Warren', cols: 29, rows: 19, braid: 9, shards: 11, moths: 2, keys: 2, oil: 105, par: 140 },
  { name: 'Mothlight Deep', cols: 33, rows: 21, braid: 14, shards: 13, moths: 3, keys: 2, oil: 110, par: 180 },
  { name: 'The Golden Gate', cols: 37, rows: 23, braid: 20, shards: 16, moths: 4, keys: 3, oil: 120, par: 230 },
];

export function keyOf(x, y) { return x + ',' + y; }
// Par times assume a keeper who explores, not a solver who already knows.

// Returns {cols, rows, wall:Set, start, exit, keys:[], shards:[], mothStarts:[]}
export function carveMaze(levelIndex, seed) {
  const cfg = LEVELS[levelIndex];
  const rng = makeRng(seed * 2654435761 + levelIndex * 97 + 11);
  const { cols, rows } = cfg;
  const wall = new Set();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) wall.add(keyOf(x, y));
  // Carve passages between odd-coordinate cells.
  const stack = [[1, 1]];
  wall.delete(keyOf(1, 1));
  const seen = new Set([keyOf(1, 1)]);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const dirs = shuffle(rng, [[2, 0], [-2, 0], [0, 2], [0, -2]])
      .filter(([dx, dy]) => {
        const nx = cx + dx, ny = cy + dy;
        return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && !seen.has(keyOf(nx, ny));
      });
    if (!dirs.length) { stack.pop(); continue; }
    const [dx, dy] = dirs[0];
    wall.delete(keyOf(cx + dx / 2, cy + dy / 2));
    wall.delete(keyOf(cx + dx, cy + dy));
    seen.add(keyOf(cx + dx, cy + dy));
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: remove some interior walls that join two corridors (loops).
  let braided = 0, guard = 0;
  while (braided < cfg.braid && guard++ < 4000) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (!wall.has(keyOf(x, y))) continue;
    const horiz = !wall.has(keyOf(x - 1, y)) && !wall.has(keyOf(x + 1, y));
    const vert = !wall.has(keyOf(x, y - 1)) && !wall.has(keyOf(x, y + 1));
    if (horiz !== vert) { wall.delete(keyOf(x, y)); braided++; }
  }
  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  const dist = distances(wall, cols, rows, start);
  const floors = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++)
    if (!wall.has(keyOf(x, y))) floors.push({ x, y, d: dist.get(keyOf(x, y)) ?? 0 });
  const far = floors.filter(f => f.d > 8 && !(f.x === exit.x && f.y === exit.y));
  shuffle(rng, far);
  // Keys hide in far dead-ends first: worth the detour, never on the exit path's doorstep.
  const deadEnds = far.filter(f => neighbours(wall, f.x, f.y).length === 1);
  const keySpots = [...deadEnds, ...far];
  const keys = [];
  for (const spot of keySpots) {
    if (keys.length >= cfg.keys) break;
    if (keys.every(k => Math.abs(k.x - spot.x) + Math.abs(k.y - spot.y) > 7))
      keys.push({ x: spot.x, y: spot.y, taken: false });
  }
  const used = new Set(keys.map(k => keyOf(k.x, k.y)));
  const shards = [];
  for (const spot of far) {
    if (shards.length >= cfg.shards) break;
    if (!used.has(keyOf(spot.x, spot.y)) && spot.d > 4) {
      shards.push({ x: spot.x, y: spot.y, taken: false });
      used.add(keyOf(spot.x, spot.y));
    }
  }
  const mothStarts = [];
  for (const spot of far) {
    if (mothStarts.length >= cfg.moths) break;
    if (spot.d > 14 && !used.has(keyOf(spot.x, spot.y)) &&
        mothStarts.every(m => Math.abs(m.x - spot.x) + Math.abs(m.y - spot.y) > 9))
      mothStarts.push({ x: spot.x, y: spot.y });
  }
  return { cfg, cols, rows, wall, start, exit, keys, shards, mothStarts, solution: dist.get(keyOf(exit.x, exit.y)) ?? 0 };
}

export function neighbours(wall, x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter(p => !wall.has(keyOf(p.x, p.y)));
}

export function distances(wall, cols, rows, from) {
  const dist = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i], d = dist.get(keyOf(cur.x, cur.y));
    for (const n of neighbours(wall, cur.x, cur.y)) {
      if (n.x < 0 || n.y < 0 || n.x >= cols || n.y >= rows) continue;
      if (!dist.has(keyOf(n.x, n.y))) { dist.set(keyOf(n.x, n.y), d + 1); queue.push(n); }
    }
  }
  return dist;
}
