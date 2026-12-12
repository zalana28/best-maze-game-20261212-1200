// Breadth-first routes: click-to-walk, the thread hint, and moth patrols
// all share this one honest pathfinder (it never crosses a wall).
import { keyOf, neighbours } from './maze.js';

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of neighbours(maze.wall, cur.x, cur.y)) {
      const k = keyOf(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === to.x && n.y === to.y) {
        const path = [];
        let step = n;
        while (step && !(step.x === from.x && step.y === from.y)) {
          path.unshift(step);
          step = prev.get(keyOf(step.x, step.y));
        }
        return path;
      }
      queue.push(n);
    }
  }
  return null; // sealed off (should not happen in a carved maze)
}

// Nearest untaken key (by true walking distance), else the exit:
// that is what the red thread hint points at.
export function hintTarget(state) {
  const open = state.maze.keys.filter(k => !k.taken);
  if (!open.length) return state.maze.exit;
  let best = open[0], bestLen = Infinity;
  for (const k of open) {
    const p = findPath(state.maze, state.player, k);
    if (p && p.length < bestLen) { best = k; bestLen = p.length; }
  }
  return best;
}
