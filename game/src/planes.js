// The three courier planes of Storm Run, and the flight model that flies
// them. Units are metres, metres per second and degrees. The plane always
// moves east; banking (A/D) turns its heading, which drifts it north or
// south of the ring line, and the wind pushes it sideways too, so rings are
// missed by flying wide as well as high or low.
import { clamp } from './noise.js';
import { CEILING_M, FAR_STRIP_END, FAR_STRIP_START, HOME_STRIP_END } from './sky.js';

export const STALL_SPEED = 26;

// The hangar: pick a plane before takeoff. Each one flies differently, so
// the choice is the first decision of every sortie.
export const PLANES = [
  {
    id: 'kestrel',
    name: 'Kestrel',
    blurb: 'Balanced courier, steady in wind.',
    maxSpeed: 92,
    cruise: 58,
    turnRate: 55,
    pitchRate: 34,
    fuelCap: 100,
    burn: 1.0,
    body: '#ff7a1a',
    dark: '#c24e0e',
    light: '#ffb37a',
    tail: '#d94f1e',
  },
  {
    id: 'albatross',
    name: 'Albatross',
    blurb: 'Heavy lifter, slow, big tank.',
    maxSpeed: 70,
    cruise: 46,
    turnRate: 40,
    pitchRate: 26,
    fuelCap: 165,
    burn: 0.65,
    body: '#3f8f5f',
    dark: '#2a6b44',
    light: '#8fd0a8',
    tail: '#276b3f',
  },
  {
    id: 'falcon',
    name: 'Falcon',
    blurb: 'Racer — very fast, twitchy, thirsty.',
    maxSpeed: 116,
    cruise: 74,
    turnRate: 72,
    pitchRate: 44,
    fuelCap: 80,
    burn: 1.55,
    body: '#3a6fd8',
    dark: '#24479c',
    light: '#8fb2f5',
    tail: '#22418f',
  },
];

export class Courier {
  constructor() {
    this.model = PLANES[0];
    this.reset();
  }

  pickModel(id) {
    const found = PLANES.find((m) => m.id === id);
    if (found) this.model = found;
  }

  reset() {
    this.x = 120;
    this.alt = 2;
    this.north = 0;
    this.speed = 0;
    this.pitch = 0; // degrees, positive = nose up
    this.heading = 90; // degrees, 90 = due east
    this.bank = 0; // degrees, positive = bank right
    this.throttle = 0.35;
    this.boost = 100;
    this.fuel = this.model.fuelCap;
    this.damage = 100;
    this.lives = 3;
    this.score = 0;
    this.ringsHit = 0;
    this.combo = 0;
    this.deliveries = 0;
    this.crashed = false;
    this.propAngle = 0;
    this.engineOut = false;
    this.invulnerableUntil = 0;
  }

  // input: { pitchUp, pitchDown, bankLeft, bankRight, throttleUp,
  // throttleDown, boost }. dt is seconds. windMps is the crosswind.
  // Returns nothing; callers read the fields.
  step(input, dt, sky, timeS, windMps) {
    this.propAngle += dt * (6 + this.speed * 0.55);
    if (this.crashed) return;
    const m = this.model;

    // Fuel: throttle burns it, boost burns it faster. An empty tank means
    // the engine is out and the plane only glides.
    if (this.fuel > 0) {
      const burn = (0.22 + this.throttle * 0.85) * m.burn * dt;
      this.fuel = Math.max(0, this.fuel - burn);
      if (input.boost && this.boost > 0) this.fuel = Math.max(0, this.fuel - 0.9 * dt);
    }
    this.engineOut = this.fuel <= 0;

    // Throttle and boost.
    if (!this.engineOut) {
      if (input.throttleUp) this.throttle = clamp(this.throttle + dt * 0.45, 0, 1);
      if (input.throttleDown) this.throttle = clamp(this.throttle - dt * 0.6, 0, 1);
    } else {
      this.throttle = Math.max(0, this.throttle - dt * 0.5);
    }
    let target = 24 + this.throttle * (m.cruise - 24) + (this.throttle * this.throttle) * (m.maxSpeed - m.cruise);
    if (input.boost && this.boost > 0 && !this.engineOut) {
      target += 26;
      this.boost = Math.max(0, this.boost - dt * 34);
    } else {
      this.boost = Math.min(100, this.boost + dt * 7);
    }
    this.speed += (target - this.speed) * Math.min(1, dt * 0.9);

    // Pitch: nose up climbs, nose down dives; a slow plane sinks.
    if (input.pitchUp) this.pitch = clamp(this.pitch + m.pitchRate * dt, -28, 30);
    else if (input.pitchDown) this.pitch = clamp(this.pitch - m.pitchRate * dt, -28, 30);
    else this.pitch += (0 - this.pitch) * Math.min(1, dt * 1.4);
    // Takeoff assist: once fast on the ground, the plane rotates by itself
    // so a new pilot lifts off instead of running off the runway end.
    if (this.alt <= 1 && this.speed > 45 && !input.pitchUp && !input.pitchDown) {
      this.pitch = clamp(this.pitch + 22 * dt, -28, 10);
    }
    const climb = Math.sin((this.pitch * Math.PI) / 180) * this.speed;
    const sink = this.speed < STALL_SPEED ? (STALL_SPEED - this.speed) * 0.55 : 0;
    this.alt += (climb - sink) * dt;
    // The ground is a hard floor at 0; the crash check in main.js handles
    // terrain and sea impacts above it.
    if (this.alt < 0) this.alt = 0;
    if (this.alt > CEILING_M) {
      this.alt = CEILING_M;
      if (this.pitch > 0) this.pitch = 0;
    }

    // Bank and heading: banking turns the plane; heading drifts it north.
    // The crosswind pushes the plane sideways on top of that.
    if (input.bankLeft) this.bank = clamp(this.bank - m.turnRate * dt, -32, 32);
    else if (input.bankRight) this.bank = clamp(this.bank + m.turnRate * dt, -32, 32);
    else this.bank += (0 - this.bank) * Math.min(1, dt * 1.8);
    this.heading = (this.heading + this.bank * 0.32 * dt + 360) % 360;
    const headRad = ((this.heading - 90) * Math.PI) / 180;
    this.north += Math.sin(headRad) * this.speed * dt + windMps * dt;
    this.x += Math.cos(headRad) * this.speed * dt;
    void sky;
    void timeS;
  }

  // Damage the airframe. Returns true when the damage destroys the plane.
  hurt(amount, timeS) {
    if (timeS < this.invulnerableUntil) return false;
    this.damage = Math.max(0, this.damage - amount);
    this.invulnerableUntil = timeS + 0.8;
    return this.damage <= 0;
  }

  // True while the plane is safe to fly (not in the crash pause).
  get alive() {
    return !this.crashed;
  }

  altitudeFt() {
    return Math.round(this.alt * 3.28084);
  }

  speedKt() {
    return Math.round(this.speed * 1.94384);
  }

  headingDeg() {
    return Math.round(this.heading) % 360;
  }

  respawnAt(x, alt) {
    this.x = x;
    this.alt = alt;
    this.north = 0;
    this.speed = 46;
    this.pitch = 0;
    this.heading = 90;
    this.bank = 0;
    this.throttle = 0.6;
    this.crashed = false;
  }

  get onHomeStrip() {
    return this.x < HOME_STRIP_END && this.alt <= 3;
  }

  get onFarStrip() {
    return this.x >= FAR_STRIP_START && this.x < FAR_STRIP_END && this.alt <= 3;
  }
}
