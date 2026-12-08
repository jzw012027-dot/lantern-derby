// A tiny seeded random generator (mulberry32). The match, the crowd and the screenshot
// scenes all draw from one seeded stream, so a given seed always builds the same frame.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random item of a non-empty array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
