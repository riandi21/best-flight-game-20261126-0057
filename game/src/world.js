// The world of Sky Courier: an endless island chain with one airstrip.
// Distances are metres; x grows east from the runway, y is altitude above sea
// level (0). Terrain, rings and clouds all come from the seed, so every run
// with the same seed flies the same course.
import { clamp, fbm1, mulberry32 } from './random.js';

export const SEA_LEVEL = 0;
export const RUNWAY_START = 0;
export const RUNWAY_END = 380;
export const CEILING_M = 420;
export const RING_SPACING_M = 700;
export const RING_RADIUS_M = 26;

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    // The runway sits on a flat coastal strip; hills rise after it.
    this.hillBase = 42;
    this.hillAmp = 58;
    this.hillAmp2 = 26;
    this.clouds = [];
    for (let i = 0; i < 26; i += 1) {
      this.clouds.push({
        x: this.rng() * 9000,
        y: 300 + this.rng() * 90,
        s: 40 + this.rng() * 70,
        drift: 2 + this.rng() * 4,
      });
    }
    this.stars = [];
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({ x: this.rng(), y: this.rng() * 0.42, r: 0.6 + this.rng() * 1.3 });
    }
  }

  // Ground elevation (metres above sea level) at distance x. Negative means sea.
  groundAt(x) {
    if (x < RUNWAY_END) return 0;
    const t = (x - RUNWAY_END) / 1000;
    const rolling = fbm1(t * 1.35 + this.seed * 0.013);
    const rough = fbm1(t * 3.9 + 31.7);
    let e = this.hillBase * (rolling - 0.5) * 2 + this.hillAmp2 * (rough - 0.5) * 2;
    e += this.hillBase * 0.35;
    // Carve a sea stretch every few kilometres so the course alternates
    // between green hills and open water with islands.
    const seaPhase = fbm1(t * 0.31 + 4.2);
    if (seaPhase > 0.62) e -= (seaPhase - 0.62) * 260;
    return clamp(e, -18, 150);
  }

  // Far mountain ridge for the parallax backdrop (metres, drawn as skyline).
  ridgeAt(x) {
    return 60 + fbm1(x / 2600 + 11.1) * 130;
  }

  // Is the ground at x open water?
  isSea(x) {
    return this.groundAt(x) < 0;
  }

  // Target rings along the course. Ring i sits east of the runway.
  ringAt(i) {
    const x = 900 + i * RING_SPACING_M + fbm1(i * 0.77 + 3.3) * 260;
    const alt = 90 + fbm1(i * 1.31 + 9.9) * 210;
    const north = (fbm1(i * 2.17 + 5.5) - 0.5) * 140;
    return { x, alt, north, r: RING_RADIUS_M, index: i };
  }

  ringCount() {
    return 40;
  }

  // Clouds drift slowly east; wrap them across a window around the camera.
  cloudPositions(camX, timeS) {
    const out = [];
    for (const c of this.clouds) {
      let x = (c.x + timeS * c.drift) % 9000;
      if (x < camX - 900) x += 9000;
      if (x > camX + 2200) x -= 9000;
      out.push({ x, y: c.y, s: c.s });
    }
    return out;
  }
}
