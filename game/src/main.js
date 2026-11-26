// Sky Courier — Ring Run: boot, game loop and state machine.
// States: title -> playing <-> paused -> gameover -> playing.
// A ring counts when the plane crosses its x within its radius in both
// altitude and cross-track; missing the next ring breaks the combo.
import { World } from './world.js';
import { Plane } from './plane.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { SHOTS } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';

const world = new World(seed);
const plane = new Plane();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new Sound();

const game = {
  world,
  plane,
  rings: [],
  nextRing: 0,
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
};

try {
  game.best = Number(window.localStorage.getItem('skycourier.best') || '0') || 0;
} catch {
  game.best = 0;
}

function buildRings() {
  game.rings = [];
  for (let i = 0; i < world.ringCount(); i += 1) {
    const r = world.ringAt(i);
    game.rings.push({ ...r, status: 'open' });
  }
  game.nextRing = 0;
}

function saveBest() {
  if (plane.score > game.best) {
    game.best = plane.score;
    try {
      window.localStorage.setItem('skycourier.best', String(game.best));
    } catch {
      // Best score is a nicety; a blocked store must not break the game.
    }
  }
}

function startGame() {
  plane.reset();
  buildRings();
  game.state = 'playing';
  game.flash = null;
  game.burst = null;
  game.explosion = null;
  game.respawnAt = null;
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
    // Respawn just behind the next ring, or at the runway if none passed.
    const passed = game.rings.filter((r) => r.status === 'hit');
    const anchor = passed.length > 0 ? passed[passed.length - 1] : null;
    game.respawnAt = anchor ? { x: anchor.x - 350, alt: anchor.alt } : { x: 120, alt: 2 };
    game.flash = { text: 'CRASH!', t: game.timeS, color: '#ff5a4e' };
  }
}

function update(dt) {
  const p = plane;
  if (game.state !== 'playing') return;
  const wasAlive = p.alive;
  p.step(input.control(), dt, world, game.timeS);
  sound.setEngine(p.throttle, clamp(p.speed / 92, 0, 1));

  // Ring crossings: the plane passes a ring's x this frame.
  for (const ring of game.rings) {
    if (ring.status !== 'open' && ring.status !== 'next') continue;
    const prevX = p.x - p.speed * dt;
    if (prevX < ring.x && p.x >= ring.x) {
      const dAlt = Math.abs(p.alt - ring.alt);
      const dNorth = Math.abs(p.north - ring.north);
      if (dAlt < ring.r && dNorth < ring.r) {
        ring.status = 'hit';
        p.combo = Math.min(5, p.combo + 1);
        const pts = 100 * p.combo;
        p.score += pts;
        p.ringsHit += 1;
        game.nextRing = ring.index + 1;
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
        if (ring.index === game.nextRing) game.nextRing = ring.index + 1;
      }
    }
  }

  // Terrain and sea collisions. Rolling on the runway strip is always safe.
  if (wasAlive && p.alive) {
    const ground = world.groundAt(p.x);
    if (p.alt <= ground && !(p.x < 380 && p.alt <= 3)) {
      crash();
    } else if (p.alt <= 0 && world.isSea(p.x)) {
      crash();
    }
  }

  // Crash pause, then respawn or stay on the game-over screen.
  if (!p.alive && game.state === 'playing' && game.timeS - game.crashAt > 1.1 && game.respawnAt) {
    const at = game.respawnAt;
    game.respawnAt = null;
    p.respawnAt(at.x, at.alt);
    game.cam.x = p.x - 200;
    game.cam.alt0 = p.alt - 132;
  }

  // Camera follows the plane, eased.
  const targetX = p.x - 200;
  const targetAlt0 = p.alt - 132;
  game.cam.x += (targetX - game.cam.x) * Math.min(1, dt * 4);
  game.cam.alt0 += (targetAlt0 - game.cam.alt0) * Math.min(1, dt * 4);
}

function handleKeysAndClicks() {
  const clicks = input.takeClicks();
  if (input.pressed('KeyM')) {
    game.muted = !game.muted;
    sound.muted = game.muted;
    input.keys.delete('KeyM');
  }
  if (game.state === 'title') {
    if (clicks.length > 0 || input.pressed('Space', 'Enter')) {
      startGame();
      input.keys.delete('Space');
      input.keys.delete('Enter');
    }
    return;
  }
  if (game.state === 'gameover') {
    if (clicks.length > 0 || input.pressed('KeyR', 'Space', 'Enter')) {
      startGame();
      input.keys.delete('KeyR');
      input.keys.delete('Space');
      input.keys.delete('Enter');
    }
    return;
  }
  if (input.pressed('KeyP')) {
    game.state = game.state === 'paused' ? 'playing' : 'paused';
    input.keys.delete('KeyP');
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
buildRings();

if (shotName && SHOTS[shotName]) {
  // Screenshot mode: one fixed frame, then stop. No loop, no audio.
  SHOTS[shotName].setup(game);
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
