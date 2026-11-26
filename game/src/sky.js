// The island chain of Sky Courier: Storm Run. Distances are metres; x grows
// east from the home runway, altitude is metres above sea level (0). The
// terrain, the ring course, the clouds and the wind all come from the seed,
// so the same seed always flies the same storm.
import { clamp, fractalNoise, makeRng } from './noise.js';

export const SEA_LEVEL = 0;
export const HOME_STRIP_START = 0;
export const HOME_STRIP_END = 380;
export const FAR_STRIP_START = 34200;
export const FAR_STRIP_END = 35000;
export const CEILING_M = 420;
export const RING_SPACING_M = 550;
export const RING_RADIUS_M = 26;
export const COURSE_RINGS = 60;

export class IslandChain {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    // Rolling hills after the home strip, higher toward the far end.
    this.hillBase = 46;
    this.hillRough = 30;
    this.clouds = [];
    for (let i = 0; i < 30; i += 1) {
      this.clouds.push({
        x: this.rng() * 36000,
        y: 290 + this.rng() * 100,
        s: 46 + this.rng() * 80,
        drift: 2 + this.rng() * 5,
      });
    }
    this.stars = [];
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({ x: this.rng(), y: this.rng() * 0.42, r: 0.6 + this.rng() * 1.3 });
    }
    // Rain streaks for storm weather, scattered over the whole course.
    this.drops = [];
    for (let i = 0; i < 240; i += 1) {
      this.drops.push({ x: this.rng() * 36000, y: this.rng() * 420, len: 14 + this.rng() * 22 });
    }
  }

  // Ground elevation (metres) at distance x. Negative means open sea.
  groundAt(x) {
    if (x >= HOME_STRIP_START && x < HOME_STRIP_END) return 0;
    if (x >= FAR_STRIP_START && x < FAR_STRIP_END) return 0;
    const t = (x - HOME_STRIP_END) / 1000;
    const rolling = fractalNoise(t * 1.25 + this.seed * 0.017);
    const rough = fractalNoise(t * 3.7 + 29.3);
    let e = this.hillBase * (rolling - 0.5) * 2 + this.hillRough * (rough - 0.5) * 2;
    e += this.hillBase * 0.32;
    // Carve a sea stretch every few kilometres so the course alternates
    // between green hills and open water with low islands.
    const seaPhase = fractalNoise(t * 0.29 + 4.2);
    if (seaPhase > 0.6) e -= (seaPhase - 0.6) * 250;
    // Flatten the ground just before the far strip so the landing reads.
    if (x > FAR_STRIP_START - 900 && x < FAR_STRIP_START) {
      const k = (x - (FAR_STRIP_START - 900)) / 900;
      e *= 1 - k * 0.85;
    }
    return clamp(e, -18, 150);
  }

  // Far mountain ridge for the parallax backdrop (metres, drawn as skyline).
  ridgeAt(x) {
    return 60 + fractalNoise(x / 2600 + 11.1) * 130;
  }

  // Is the ground at x open water?
  isSea(x) {
    return this.groundAt(x) < 0;
  }

  // Wind at distance x and time t: metres per second, north positive.
  // A steady sea breeze plus gusts that roll along the course.
  windAt(x, t) {
    const gust = fractalNoise(x / 1400 + t * 0.11 + 2.2) - 0.5;
    const swell = Math.sin(x / 5200 + t * 0.05) * 0.5;
    return (gust * 2 + swell) * 14;
  }

  // Target rings along the course. Ring i sits east of the home runway.
  ringAt(i) {
    const x = 900 + i * RING_SPACING_M + fractalNoise(i * 0.77 + 3.3) * 240;
    const alt = 90 + fractalNoise(i * 1.31 + 9.9) * 210;
    const north = (fractalNoise(i * 2.17 + 5.5) - 0.5) * 150;
    return { x, alt, north, r: RING_RADIUS_M, index: i };
  }

  ringCount() {
    return COURSE_RINGS;
  }

  // Clouds drift slowly east; wrap them across a window around the camera.
  cloudPositions(camX, timeS) {
    const out = [];
    for (const c of this.clouds) {
      let x = (c.x + timeS * c.drift) % 36000;
      if (x < camX - 900) x += 36000;
      if (x > camX + 2200) x -= 36000;
      out.push({ x, y: c.y, s: c.s });
    }
    return out;
  }

  // Rain streaks near the camera, for storm weather.
  rainPositions(camX, timeS) {
    const out = [];
    for (const d of this.drops) {
      let x = (d.x - timeS * 260) % 36000;
      if (x < 0) x += 36000;
      if (x < camX - 700 || x > camX + 1600) continue;
      const y = (d.y + timeS * 520) % 430;
      out.push({ x, y, len: d.len });
    }
    return out;
  }
}
