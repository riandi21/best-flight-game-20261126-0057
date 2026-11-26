// Seeded random numbers and smooth value noise for Sky Courier's terrain.
// Everything here is deterministic for a given seed, so the same seed always
// builds the same hills, sea and rings (screenshots included).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A stable hash of one integer: same input, same output, no stored state.
export function hash1(n) {
  let h = (n | 0) * 374761393 + 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (((h ^ (h >>> 16)) >>> 0) % 100000) / 100000;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// 1D value noise: interpolated lattice values, range roughly 0..1.
export function noise1(x) {
  const xi = Math.floor(x);
  const xf = x - xi;
  const a = hash1(xi);
  const b = hash1(xi + 1);
  return a + (b - a) * smooth(xf);
}

// Two octaves of value noise, range roughly 0..1, centred near 0.5.
export function fbm1(x) {
  return noise1(x) * 0.65 + noise1(x * 2.13 + 7.7) * 0.35;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
