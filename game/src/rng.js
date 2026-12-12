// Seeded randomness: every Emberwick run is reproducible from its seed,
// so a level can be replayed, raced, and screenshot-staged identically.
export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function randInt(rng, lo, hi) { // inclusive both ends
  return lo + Math.floor(rng() * (hi - lo + 1));
}
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
// Same seed + same level = same maze, on every machine, forever.
