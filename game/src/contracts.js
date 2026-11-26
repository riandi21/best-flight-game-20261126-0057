// The three contracts of Storm Run. One course, three ways to fly it: the
// contract sets the wind, the rain, the fuel burn, the clock and what a
// ring is worth. Picking a plane and a contract is the strategy of a run.
import { clamp } from './noise.js';

export const CONTRACTS = [
  {
    id: 'mail',
    name: 'Mail Run',
    blurb: 'Calm skies, full route.',
    wind: 0.5,
    rain: false,
    burn: 1.0,
    ringPoints: 100,
    timeLimit: 0, // no clock
    ringSeconds: 0,
    storm: false,
  },
  {
    id: 'trial',
    name: 'Time Trial',
    blurb: 'Against the clock.',
    wind: 0.8,
    rain: false,
    burn: 1.1,
    ringPoints: 100,
    timeLimit: 240,
    ringSeconds: 6,
    storm: false,
  },
  {
    id: 'storm',
    name: 'Storm Courier',
    blurb: 'Heavy gusts and rain.',
    wind: 2.2,
    rain: true,
    burn: 1.35,
    ringPoints: 200,
    timeLimit: 0,
    ringSeconds: 0,
    storm: true,
  },
];

// A run of one contract: the rings, the pickups along the course and the
// clock. The game in main.js owns the plane; this owns the mission.
export class Run {
  constructor(contract, sky) {
    this.contract = contract;
    this.rings = [];
    for (let i = 0; i < sky.ringCount(); i += 1) {
      const r = sky.ringAt(i);
      this.rings.push({ ...r, status: 'open' });
    }
    this.nextRing = 0;
    // The next ring is always the gold one.
    this.rings[0].status = 'next';
    // Fuel cans and repair kits along the course, placed by seed so every
    // run with the same seed finds them in the same places.
    this.pickups = [];
    for (let i = 5; i < sky.ringCount(); i += 7) {
      const r = sky.ringAt(i);
      this.pickups.push({
        kind: 'fuel',
        x: r.x + 260,
        alt: clamp(r.alt + 40, 30, 380),
        north: clamp(r.north * 0.5, -60, 60),
        taken: false,
      });
    }
    for (let i = 9; i < sky.ringCount(); i += 11) {
      const r = sky.ringAt(i);
      this.pickups.push({
        kind: 'repair',
        x: r.x + 320,
        alt: clamp(r.alt - 50, 30, 380),
        north: clamp(r.north * 0.5, -60, 60),
        taken: false,
      });
    }
    this.timeLeft = contract.timeLimit;
    this.finished = false;
  }

  // Points for one ring at the current combo (combo already raised).
  pointsFor(combo) {
    return this.contract.ringPoints * combo;
  }

  // Landing bonus: rings flown, fuel left and airframe left all pay.
  landingBonus(plane) {
    const ringPay = plane.ringsHit * 25;
    const fuelPay = Math.round((plane.fuel / plane.model.fuelCap) * 400);
    const hullPay = Math.round(plane.damage * 3);
    return ringPay + fuelPay + hullPay;
  }
}
