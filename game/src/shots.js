// Deterministic screenshot scenes for Storm Run.
// ?shot=cover|select|mail|landing&seed=N renders one fixed frame of the
// game, so a screenshot tool gets the same picture every time. Shot mode
// never starts the animation loop and never touches audio.
import { CONTRACTS } from './contracts.js';

function stageRings(game, hitCount) {
  game.run.rings = game.run.rings.map((r) => ({
    ...r,
    status: r.index < hitCount ? 'hit' : r.index === hitCount ? 'next' : 'open',
  }));
  game.run.nextRing = hitCount;
  game.plane.ringsHit = hitCount;
}

export const SHOTS = {
  cover: {
    label: 'Storm Courier, banking for a ring in the rain',
    setup(game) {
      game.selectContract('storm');
      game.plane.pickModel('falcon');
      game.plane.reset();
      game.state = 'playing';
      game.plane.speed = 96;
      game.plane.pitch = 3;
      game.plane.heading = 96;
      game.plane.bank = -14;
      game.plane.throttle = 0.82;
      game.plane.boost = 60;
      game.plane.fuel = 46;
      game.plane.damage = 72;
      game.plane.score = 2400;
      game.plane.combo = 3;
      game.plane.lives = 2;
      stageRings(game, 18);
      // Park the plane just short of the next (gold) ring, level with it.
      const ring = game.run.rings[18];
      game.plane.x = ring.x - 250;
      game.plane.alt = ring.alt;
      game.plane.north = ring.north;
      game.flash = { text: '+600', t: 180.2, color: '#ffd23f' };
      game.timeS = 180.2;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
  select: {
    label: 'Hangar: pick a plane and a contract',
    setup(game) {
      game.selectContract('mail');
      game.plane.pickModel('kestrel');
      game.plane.reset();
      game.state = 'title';
      game.plane.x = 120;
      game.plane.alt = 2;
      game.plane.throttle = 0.3;
      game.timeS = 0.6;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
  mail: {
    label: 'Mail Run low over the coast, fuel can ahead',
    setup(game) {
      game.selectContract('mail');
      game.plane.pickModel('kestrel');
      game.plane.reset();
      game.state = 'playing';
      game.plane.speed = 62;
      game.plane.pitch = 2;
      game.plane.heading = 90;
      game.plane.bank = 6;
      game.plane.throttle = 0.65;
      game.plane.boost = 80;
      game.plane.fuel = 78;
      game.plane.damage = 96;
      game.plane.score = 900;
      game.plane.combo = 2;
      game.plane.lives = 3;
      stageRings(game, 9);
      // Park the plane just short of the next (gold) ring, level with it.
      const ring = game.run.rings[9];
      game.plane.x = ring.x - 250;
      game.plane.alt = ring.alt;
      game.plane.north = ring.north;
      // Put a fuel can just ahead of the plane for the shot.
      const can = game.run.pickups.find((p) => p.kind === 'fuel');
      if (can) {
        can.x = game.plane.x + 180;
        can.alt = game.plane.alt + 25;
        can.north = game.plane.north;
      }
      game.timeS = 95.4;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
  landing: {
    label: 'Sortie complete on the far strip at dusk',
    setup(game) {
      game.selectContract('mail');
      game.plane.pickModel('albatross');
      game.plane.reset();
      // The sortie is done: every ring hit, plane parked on the far strip.
      game.state = 'landed';
      game.plane.x = 34500;
      game.plane.alt = 2;
      game.plane.north = 0;
      game.plane.speed = 0;
      game.plane.pitch = 0;
      game.plane.heading = 90;
      game.plane.bank = 0;
      game.plane.throttle = 0;
      game.plane.boost = 40;
      game.plane.fuel = 92;
      game.plane.damage = 88;
      game.plane.score = 5200;
      game.plane.combo = 4;
      game.plane.lives = 3;
      stageRings(game, 60);
      game.landingBonus = 900;
      game.timeS = 420.7;
      // Pull the camera back so the plane sits clear of the results box.
      game.cam.x = game.plane.x - 500;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
};

export function shotNames() {
  return Object.keys(SHOTS);
}

export function contractList() {
  return CONTRACTS;
}
