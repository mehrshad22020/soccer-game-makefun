// Striker Cup — small deterministic helpers.
// Same seed, same match: replays and screenshots never wobble.

// A xorshift32 generator. Any seed works; seed 0 is swapped for a
// fixed non-zero start so the sequence never sticks.
export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    s ^= (s << 13) & 0xffffffff;
    s ^= s >>> 17;
    s ^= (s << 5) & 0xffffffff;
    s >>>= 0;
    return s / 4294967296;
  };
}

// A number between lo and hi, drawn from the given generator.
export function between(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

export function len(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Linear blend: 0 gives a, 1 gives b.
export function mix(a, b, t) {
  return a + (b - a) * t;
}
