// The courier plane: position, speed, pitch, heading and lives.
// Units are metres, metres per second and degrees. The plane always moves
// east; banking (A/D) turns its heading, which drifts it north or south of
// the ring line, so rings are missed by flying wide as well as high or low.
import { clamp } from './random.js';
import { CEILING_M, RUNWAY_END } from './world.js';

export const STALL_SPEED = 28;
export const MAX_SPEED = 92;
export const CRUISE_SPEED = 58;

export class Plane {
  constructor() {
    this.reset();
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
    this.lives = 3;
    this.score = 0;
    this.ringsHit = 0;
    this.combo = 0;
    this.invulnerableUntil = 0;
    this.crashed = false;
    this.propAngle = 0;
  }

  // input: { pitchUp, pitchDown, bankLeft, bankRight, throttleUp, throttleDown, boost }
  // dt is seconds. Returns nothing; callers read the fields.
  step(input, dt, world, timeS) {
    this.propAngle += dt * (6 + this.speed * 0.55);
    if (this.crashed) return;

    // Throttle and boost.
    if (input.throttleUp) this.throttle = clamp(this.throttle + dt * 0.45, 0, 1);
    if (input.throttleDown) this.throttle = clamp(this.throttle - dt * 0.6, 0, 1);
    let target = 24 + this.throttle * 58;
    if (input.boost && this.boost > 0) {
      target += 26;
      this.boost = Math.max(0, this.boost - dt * 34);
    } else {
      this.boost = Math.min(100, this.boost + dt * 7);
    }
    this.speed += (target - this.speed) * Math.min(1, dt * 0.9);

    // Pitch: nose up climbs, nose down dives; a slow plane sinks.
    const pitchRate = 34;
    if (input.pitchUp) this.pitch = clamp(this.pitch + pitchRate * dt, -28, 30);
    else if (input.pitchDown) this.pitch = clamp(this.pitch - pitchRate * dt, -28, 30);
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
    const bankRate = 55;
    if (input.bankLeft) this.bank = clamp(this.bank - bankRate * dt, -32, 32);
    else if (input.bankRight) this.bank = clamp(this.bank + bankRate * dt, -32, 32);
    else this.bank += (0 - this.bank) * Math.min(1, dt * 1.8);
    this.heading = (this.heading + this.bank * 0.32 * dt + 360) % 360;
    const headRad = ((this.heading - 90) * Math.PI) / 180;
    this.north += Math.sin(headRad) * this.speed * dt;
    this.x += Math.cos(headRad) * this.speed * dt;
    void world;
    void timeS;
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

  get onRunway() {
    return this.x < RUNWAY_END && this.alt <= 3;
  }
}
