// Seeded randomness and smooth noise for Sky Courier: Storm Run.
// Every run with the same seed builds the same islands, sea, rings and
// weather, so screenshots and replays agree. Nothing here touches the DOM.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  let b = 0x9e3779b9;
  let c = 0x85ebca6b;
  let d = 0xc2b2ae35;
  return function next() {
    const t = (a + b + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + ((c << 3) | 0)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return ((t >>> 0) % 100000) / 100000;
  };
}

// A stable hash of one integer, in [0, 1): same input, same output.
export function hashInt(n) {
  let h = (n | 0) * 2654435761 + 40503;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (((h ^ (h >>> 16)) >>> 0) % 100000) / 100000;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

// 1D value noise: interpolated lattice values, range roughly 0..1.
export function valueNoise(x) {
  const xi = Math.floor(x);
  const xf = x - xi;
  const a = hashInt(xi);
  const b = hashInt(xi + 1);
  return a + (b - a) * smoothstep(xf);
}

// Two octaves of value noise, range roughly 0..1, centred near 0.5.
export function fractalNoise(x) {
  return valueNoise(x) * 0.62 + valueNoise(x * 2.31 + 5.1) * 0.38;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
