// random.js — a tiny seeded random number generator (mulberry32) so a given
// seed always grows the same archipelago, the same gusts and the same shots.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}
