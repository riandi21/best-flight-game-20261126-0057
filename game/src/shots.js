// Deterministic screenshot scenes for Sky Courier.
// ?shot=start|play|ring|sea&seed=N renders one fixed frame of the game, so a
// screenshot tool gets the same picture every time. Shot mode never starts
// the animation loop and never touches audio.
export const SHOTS = {
  start: {
    label: 'On the runway, ready to fly',
    setup(game) {
      game.state = 'title';
      game.plane.reset();
      game.plane.x = 120;
      game.plane.alt = 2;
      game.plane.throttle = 0.3;
      game.timeS = 0.6;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
  play: {
    label: 'Mid-flight with a ring ahead',
    setup(game) {
      game.state = 'playing';
      game.plane.reset();
      game.plane.x = 2400;
      game.plane.alt = 175;
      game.plane.speed = 62;
      game.plane.pitch = 4;
      game.plane.heading = 90;
      game.plane.throttle = 0.7;
      game.plane.boost = 80;
      game.plane.score = 200;
      game.plane.ringsHit = 2;
      game.plane.combo = 2;
      game.nextRing = 2;
      game.rings = game.rings.map((r) => ({
        ...r,
        status: r.index < 2 ? 'hit' : r.index === 2 ? 'next' : 'open',
      }));
      game.timeS = 12.4;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
  ring: {
    label: 'Threading a ring',
    setup(game) {
      game.state = 'playing';
      game.plane.reset();
      const ring = game.rings[3];
      game.plane.x = ring.x - 8;
      game.plane.alt = ring.alt;
      game.plane.north = ring.north;
      game.plane.speed = 68;
      game.plane.pitch = 2;
      game.plane.heading = 90;
      game.plane.throttle = 0.75;
      game.plane.boost = 65;
      game.plane.score = 300;
      game.plane.ringsHit = 3;
      game.plane.combo = 3;
      game.nextRing = 4;
      game.rings = game.rings.map((r) => ({
        ...r,
        status: r.index < 3 ? 'hit' : r.index === 3 ? 'hit' : r.index === 4 ? 'next' : 'open',
      }));
      game.flash = { text: '+300', t: 12.4, color: '#ffd23f' };
      const cam = game.cam;
      game.burst = { x: (ring.x - cam.x) * 2.2, y: 720 - (ring.alt - cam.alt0) * 2.2, t: 12.4 };
      game.timeS = 12.4;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
      // Recompute the burst position now the camera is set.
      game.burst.x = (ring.x - game.cam.x) * 2.2;
      game.burst.y = 720 - (ring.alt - game.cam.alt0) * 2.2;
    },
  },
  sea: {
    label: 'Low over the coast at dusk, banking for a ring',
    setup(game) {
      game.state = 'playing';
      game.plane.reset();
      game.plane.x = 5050;
      game.plane.alt = 70;
      game.plane.speed = 70;
      game.plane.pitch = -2;
      game.plane.bank = -14;
      game.plane.heading = 96;
      game.plane.north = 0;
      game.plane.throttle = 0.8;
      game.plane.boost = 55;
      game.plane.score = 500;
      game.plane.ringsHit = 5;
      game.plane.combo = 1;
      game.nextRing = 6;
      game.rings = game.rings.map((r) => ({
        ...r,
        status: r.index < 5 ? 'hit' : r.index === 6 ? 'next' : 'open',
      }));
      game.timeS = 31.7;
      game.cam.x = game.plane.x - 200;
      game.cam.alt0 = game.plane.alt - 132;
    },
  },
};

export function shotNames() {
  return Object.keys(SHOTS);
}
