// Storm Run: boot, game loop and state machine.
// States: title -> playing <-> paused -> landed -> playing, or
// playing -> gameover -> playing. A ring counts when the plane crosses its
// x within its radius in altitude and cross-track; missing the next ring
// breaks the combo. Fuel, wind and damage turn every sortie into decisions.
import { IslandChain } from './sky.js';
import { Courier, PLANES } from './planes.js';
import { CONTRACTS, Run } from './contracts.js';
import { Renderer } from './render.js';
import { Controls } from './input.js';
import { SoundBoard } from './sound.js';
import { SHOTS } from './shots.js';
import { clamp } from './noise.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';

const sky = new IslandChain(seed);
const plane = new Courier();
const renderer = new Renderer(canvas);
const input = new Controls(canvas);
const sound = new SoundBoard();

const game = {
  sky,
  plane,
  run: null,
  contract: CONTRACTS[0],
  planeOptions: PLANES,
  contractOptions: CONTRACTS,
  state: 'title',
  timeS: 0,
  cam: { x: -80, alt0: -130 },
  best: 0,
  muted: false,
  flash: null,
  burst: null,
  explosion: null,
  msg: null,
  crashAt: 0,
  respawnAt: null,
  windNow: 0,
  landingBonus: 0,
  selectContract(id) {
    const found = CONTRACTS.find((c) => c.id === id);
    if (!found) return;
    this.contract = found;
    this.run = new Run(found, sky);
    this.plane.reset();
  },
  selectPlane(id) {
    this.plane.pickModel(id);
    this.plane.reset();
  },
};

try {
  game.best = Number(window.localStorage.getItem('skycourier.stormrun.best') || '0') || 0;
} catch {
  game.best = 0;
}

game.selectContract('mail');

function saveBest() {
  if (plane.score > game.best) {
    game.best = plane.score;
    try {
      window.localStorage.setItem('skycourier.stormrun.best', String(game.best));
    } catch {
      // Best score is a nicety; a blocked store must not break the game.
    }
  }
}

function startGame() {
  game.selectContract(game.contract.id);
  game.plane.pickModel(game.plane.model.id);
  plane.reset();
  game.state = 'playing';
  game.flash = null;
  game.burst = null;
  game.explosion = null;
  game.respawnAt = null;
  game.landingBonus = 0;
  game.cam.x = plane.x - 200;
  game.cam.alt0 = plane.alt - 132;
  sound.unlock();
  sound.click();
}

function crash() {
  plane.crashed = true;
  plane.lives -= 1;
  plane.combo = 0;
  game.crashAt = game.timeS;
  const cam = game.cam;
  game.explosion = {
    x: (plane.x - cam.x) * 2.2,
    y: 720 - (plane.alt - cam.alt0) * 2.2,
    t: game.timeS,
  };
  sound.crash();
  sound.setEngine(0, 0);
  if (plane.lives <= 0) {
    saveBest();
    game.state = 'gameover';
  } else {
    // Respawn just behind the next ring, or at the runway if none passed,
    // with enough fuel to keep flying.
    const passed = game.run.rings.filter((r) => r.status === 'hit');
    const anchor = passed.length > 0 ? passed[passed.length - 1] : null;
    game.respawnAt = anchor ? { x: anchor.x - 350, alt: anchor.alt } : { x: 120, alt: 2 };
    game.flash = { text: 'CRASH!', t: game.timeS, color: '#ff5a4e' };
  }
}

function land() {
  const bonus = game.run.landingBonus(plane);
  game.landingBonus = bonus;
  plane.score += bonus;
  saveBest();
  game.state = 'landed';
  sound.landed();
  sound.setEngine(0, 0);
}

function timeUp() {
  saveBest();
  game.state = 'gameover';
  game.msg = 'OUT OF TIME';
  sound.setEngine(0, 0);
}

function update(dt) {
  const p = plane;
  if (game.state !== 'playing') return;
  // Wind this frame: the sky's gusts scaled by the contract.
  game.windNow = sky.windAt(p.x, game.timeS) * game.contract.wind;
  const wasAlive = p.alive;
  p.step(input.control(), dt, sky, game.timeS, game.windNow);
  sound.setFlight(p.throttle, clamp(p.speed / 116, 0, 1), clamp(Math.abs(game.windNow) / 20, 0, 1));

  // The clock, for the Time Trial contract.
  if (game.contract.timeLimit > 0) {
    game.run.timeLeft -= dt;
    if (game.run.timeLeft <= 0) {
      game.run.timeLeft = 0;
      timeUp();
      return;
    }
  }

  // Storm turbulence: fast flight in heavy gusts slowly wrecks the plane.
  if (game.contract.storm && Math.abs(game.windNow) > 10 && p.speed > 75 && p.alive) {
    p.damage = Math.max(0, p.damage - 6 * dt);
    if (p.damage <= 0) {
      crash();
      return;
    }
  }

  // Ring crossings: the plane passes a ring's x this frame.
  for (const ring of game.run.rings) {
    if (ring.status !== 'open' && ring.status !== 'next') continue;
    const prevX = p.x - p.speed * dt;
    if (prevX < ring.x && p.x >= ring.x) {
      const dAlt = Math.abs(p.alt - ring.alt);
      const dNorth = Math.abs(p.north - ring.north);
      if (dAlt < ring.r && dNorth < ring.r) {
        ring.status = 'hit';
        p.combo = Math.min(5, p.combo + 1);
        const pts = game.run.pointsFor(p.combo);
        p.score += pts;
        p.ringsHit += 1;
        game.run.nextRing = ring.index + 1;
        if (game.run.nextRing < game.run.rings.length) {
          game.run.rings[game.run.nextRing].status = 'next';
        }
        if (game.contract.ringSeconds > 0) game.run.timeLeft += game.contract.ringSeconds;
        game.flash = { text: `+${pts}`, t: game.timeS, color: '#ffd23f' };
        const cam = game.cam;
        game.burst = {
          x: (ring.x - cam.x) * 2.2,
          y: 720 - (ring.alt - cam.alt0) * 2.2,
          t: game.timeS,
        };
        sound.ring();
      } else {
        ring.status = 'missed';
        p.combo = 0;
        if (ring.index === game.run.nextRing) game.run.nextRing = ring.index + 1;
      }
    }
  }

  // Pickups: fuel cans and repair kits floating along the course.
  for (const pk of game.run.pickups) {
    if (pk.taken) continue;
    if (Math.abs(p.x - pk.x) < 30 && Math.abs(p.alt - pk.alt) < 30 && Math.abs(p.north - pk.north) < 30) {
      pk.taken = true;
      if (pk.kind === 'fuel') {
        p.fuel = Math.min(p.model.fuelCap, p.fuel + 35);
        game.flash = { text: '+FUEL', t: game.timeS, color: '#ffd23f' };
      } else {
        p.damage = Math.min(100, p.damage + 40);
        game.flash = { text: '+REPAIR', t: game.timeS, color: '#58d68d' };
      }
      sound.pickup();
    }
  }

  // Landing: gentle on the far strip completes the sortie; a hot landing
  // hurts the airframe and bounces the plane back into the air.
  if (wasAlive && p.alive) {
    if (p.onFarStrip) {
      if (p.speed < 55 && Math.abs(p.pitch) <= 10) {
        land();
        return;
      }
      if (p.speed >= 55 && p.alt <= 3) {
        const destroyed = p.hurt(20, game.timeS);
        if (destroyed) {
          crash();
          return;
        }
        p.alt = 8;
        p.speed *= 0.7;
        p.pitch = 8;
        game.flash = { text: 'HARD LANDING!', t: game.timeS, color: '#ff5a4e' };
      }
    }
  }

  // Terrain and sea collisions. Rolling on either strip is always safe.
  if (wasAlive && p.alive) {
    const ground = sky.groundAt(p.x);
    const onStrip = (p.onHomeStrip || p.onFarStrip) && p.alt <= 3;
    if (p.alt <= ground && !onStrip) {
      crash();
    } else if (p.alt <= 0 && sky.isSea(p.x)) {
      crash();
    }
  }

  // Crash pause, then respawn or stay on the game-over screen.
  if (!p.alive && game.state === 'playing' && game.timeS - game.crashAt > 1.1 && game.respawnAt) {
    const at = game.respawnAt;
    game.respawnAt = null;
    p.respawnAt(at.x, at.alt);
    p.fuel = Math.max(p.fuel, 30);
    game.cam.x = p.x - 200;
    game.cam.alt0 = p.alt - 132;
  }

  // Camera follows the plane, eased.
  const targetX = p.x - 200;
  const targetAlt0 = p.alt - 132;
  game.cam.x += (targetX - game.cam.x) * Math.min(1, dt * 4);
  game.cam.alt0 += (targetAlt0 - game.cam.alt0) * Math.min(1, dt * 4);
}

// Title card hitboxes, matching the renderer's layout.
function titleCardAt(x, y) {
  const cardW = 380;
  const gap = 30;
  const x0 = (1280 - (cardW * 3 + gap * 2)) / 2;
  for (let i = 0; i < 3; i += 1) {
    const cx = x0 + i * (cardW + gap);
    if (x >= cx && x <= cx + cardW) {
      if (y >= 156 && y <= 284) return { kind: 'plane', index: i };
      if (y >= 300 && y <= 428) return { kind: 'contract', index: i };
    }
  }
  return null;
}

function handleKeysAndClicks() {
  const clicks = input.takeClicks();
  if (input.pressed('KeyM')) {
    game.muted = !game.muted;
    sound.muted = game.muted;
  }
  if (game.state === 'title') {
    if (input.pressed('Digit1')) game.selectPlane('kestrel');
    if (input.pressed('Digit2')) game.selectPlane('albatross');
    if (input.pressed('Digit3')) game.selectPlane('falcon');
    if (input.pressed('KeyQ')) game.selectContract('mail');
    if (input.pressed('KeyW')) game.selectContract('trial');
    if (input.pressed('KeyE')) game.selectContract('storm');    for (const c of clicks) {
      if (c.kind !== 'pointer') continue;
      const hit = titleCardAt(c.x, c.y);
      if (hit && hit.kind === 'plane') game.selectPlane(PLANES[hit.index].id);
      if (hit && hit.kind === 'contract') game.selectContract(CONTRACTS[hit.index].id);
    }
    if (clicks.length > 0 || input.pressed('Space', 'Enter')) {
      // A click on a card only selects; anywhere else starts the flight.
      const onCard = clicks.some((c) => c.kind === 'pointer' && titleCardAt(c.x, c.y));
      if (!onCard) {
        startGame();
      }
    }
    return;
  }
  if (game.state === 'gameover' || game.state === 'landed') {
    if (clicks.length > 0 || input.pressed('KeyR', 'Space', 'Enter')) {
      startGame();
    }
    return;
  }
  if (input.pressed('KeyP')) {
    game.state = game.state === 'paused' ? 'playing' : 'paused';
    sound.click();
  }
  if (game.state === 'paused' && clicks.length > 0) {
    game.state = 'playing';
  }
}

function frame(nowMs) {
  const dt = 1 / 60;
  game.timeS += dt;
  handleKeysAndClicks();
  input.flushPressed();
  update(dt);
  renderer.render(game);
  window.requestAnimationFrame(frame);
  void nowMs;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName && SHOTS[shotName]) {
  // Screenshot mode: one fixed frame, then stop. No loop, no audio.
  SHOTS[shotName].setup(game);
  // The wind readout is computed in the loop during play; fill it in here
  // so a still frame shows the real gust at the plane.
  game.windNow = sky.windAt(game.plane.x, game.timeS) * game.contract.wind;
  renderer.render(game);
  window.__shotReady = true;
  document.title = 'shot-ready';
} else {
  window.requestAnimationFrame(frame);
}

// Debug handle, only when asked for: lets a test harness read live state.
if (params.get('debug') === '1') {
  window.__game = game;
}
