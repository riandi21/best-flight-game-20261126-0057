// All drawing for Storm Run: storm sky, island terrain, sea, two airstrips,
// rings, pickups, three courier liveries, a lit instrument panel and the
// HUD. Everything is drawn with the 2D canvas API; no images, no fonts and
// no network are needed.
import { clamp, lerp } from './noise.js';
import { FAR_STRIP_END, FAR_STRIP_START, HOME_STRIP_END } from './sky.js';

const W = 1280;
const H = 720;
const SCALE = 2.2; // pixels per metre for the world
const PANEL_H = 108;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  // game: { sky, plane, run, contract, state, timeS, cam, best, muted,
  // flash, burst, explosion, msg, selectedPlane, selectedContract }
  render(game) {
    const { ctx } = this;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    this.drawSky(game);
    this.drawMountains(game);
    this.drawClouds(game);
    this.drawTerrain(game);
    this.drawStrips(game);
    this.drawRings(game);
    this.drawPickups(game);
    this.drawPlane(game);
    this.drawParticles(game);
    if (game.contract && game.contract.rain) this.drawRain(game);
    this.drawHud(game);
    this.drawPanel(game);
    if (game.state === 'title') this.drawTitle(game);
    if (game.state === 'paused') this.drawPaused(game);
    if (game.state === 'landed') this.drawLanded(game);
    if (game.state === 'gameover') this.drawGameOver(game);
    if (game.flash) this.drawFlash(game);
    ctx.restore();
  }

  // World x (metres) -> screen x (px). World altitude (metres) -> screen y.
  sx(cam, x) {
    return (x - cam.x) * SCALE;
  }

  sy(cam, alt) {
    return H - (alt - cam.alt0) * SCALE;
  }

  drawSky(game) {
    const { ctx } = this;
    const storm = game.contract && game.contract.storm;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (storm) {
      g.addColorStop(0, '#0b1020');
      g.addColorStop(0.45, '#232a44');
      g.addColorStop(0.72, '#5a3a44');
      g.addColorStop(0.88, '#8a5a3c');
      g.addColorStop(1, '#4a2f28');
    } else {
      g.addColorStop(0, '#141c3a');
      g.addColorStop(0.45, '#3a3f6e');
      g.addColorStop(0.72, '#c65f3c');
      g.addColorStop(0.88, '#f2a35e');
      g.addColorStop(1, '#7a4a3a');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Dusk sun, fixed on the right so every shot has the same warm light.
    const sunX = 1030;
    const sunY = 250;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.45)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Faint early stars in the upper sky.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const s of game.sky.stars) {
      if (s.y > 0.34) continue;
      ctx.globalAlpha = 0.25 + s.r * 0.3;
      ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  drawMountains(game) {
    const { ctx } = this;
    const cam = game.cam;
    ctx.fillStyle = '#2c2f55';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 16) {
      const wx = cam.x + (sx / SCALE) * 0.25 + 4000;
      const ridge = game.sky.ridgeAt(wx);
      const y = H - (ridge + 190 - cam.alt0 * 0.25) * SCALE * 0.32;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  drawClouds(game) {
    const { ctx } = this;
    const cam = game.cam;
    const storm = game.contract && game.contract.storm;
    ctx.fillStyle = storm ? 'rgba(70, 74, 96, 0.9)' : 'rgba(255, 236, 220, 0.85)';
    for (const c of game.sky.cloudPositions(cam.x, game.timeS)) {
      const x = this.sx(cam, c.x) * 0.5 + 320;
      const y = H - (c.y - cam.alt0 * 0.5) * SCALE * 0.55;
      if (x < -160 || x > W + 160) continue;
      ctx.beginPath();
      ctx.ellipse(x, y, c.s, c.s * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(x - c.s * 0.55, y + 6, c.s * 0.6, c.s * 0.26, 0, 0, Math.PI * 2);
      ctx.ellipse(x + c.s * 0.55, y + 5, c.s * 0.62, c.s * 0.27, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRain(game) {
    const { ctx } = this;
    const cam = game.cam;
    ctx.strokeStyle = 'rgba(180, 200, 235, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of game.sky.rainPositions(cam.x, game.timeS)) {
      const x = this.sx(cam, d.x);
      const y = H - (d.y - cam.alt0) * SCALE * 0.5;
      if (x < -20 || x > W + 20 || y < -30 || y > H + 30) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + d.len);
    }
    ctx.stroke();
  }

  drawTerrain(game) {
    const { ctx } = this;
    const cam = game.cam;
    const { sky } = game;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 8) {
      const wx = cam.x + sx / SCALE;
      ctx.lineTo(sx, this.sy(cam, sky.groundAt(wx)));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, H * 0.4, 0, H);
    grad.addColorStop(0, '#4c8a45');
    grad.addColorStop(0.5, '#2f6b3a');
    grad.addColorStop(1, '#1d4023');
    ctx.fillStyle = grad;
    ctx.fill();
    // Sea: where the ground dips below 0, paint water from the surface down
    // to the seabed, column by column, so hills keep their grass.
    const waterY = this.sy(cam, 0);
    if (waterY > 0 && waterY < H) {
      for (let sx = 0; sx < W; sx += 8) {
        const wx = cam.x + sx / SCALE;
        const g = sky.groundAt(wx);
        if (g >= 0) continue;
        ctx.fillStyle = '#1d5f8a';
        ctx.fillRect(sx, waterY, 8, this.sy(cam, g) - waterY);
      }
      ctx.strokeStyle = 'rgba(190, 225, 255, 0.55)';
      ctx.lineWidth = 1.5;
      for (let sx = 0; sx < W; sx += 46) {
        const wx = cam.x + sx / SCALE;
        if (sky.groundAt(wx) >= 0) continue;
        const wob = Math.sin(sx * 0.05 + game.timeS * 1.6) * 3;
        ctx.beginPath();
        ctx.moveTo(sx, waterY + 8 + wob);
        ctx.lineTo(sx + 26, waterY + 8 + wob);
        ctx.stroke();
      }
    }
    // Grass speckles on the hills.
    ctx.fillStyle = 'rgba(20, 60, 25, 0.5)';
    for (let sx = 12; sx < W; sx += 37) {
      const wx = cam.x + sx / SCALE;
      const g = sky.groundAt(wx);
      if (g <= 0) continue;
      ctx.fillRect(sx, this.sy(cam, g) + 6, 5, 3);
    }
  }

  drawStripLights(ctx, x0, x1, y) {
    ctx.fillStyle = '#2b2f38';
    ctx.fillRect(x0, y - 7, x1 - x0, 9);
    ctx.fillStyle = '#e8e8e8';
    for (let x = x0 + 12; x < x1 - 14; x += 34) {
      ctx.fillRect(x, y - 4, 18, 3);
    }
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffc95e';
    for (let x = x0 + 6; x <= x1; x += 42) {
      ctx.beginPath();
      ctx.arc(x, y - 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawStrips(game) {
    const { ctx } = this;
    const cam = game.cam;
    const y = this.sy(cam, 0);
    // Home strip.
    const hx0 = this.sx(cam, 0);
    const hx1 = this.sx(cam, HOME_STRIP_END);
    if (hx1 > -50 && hx0 < W + 50) {
      this.drawStripLights(ctx, hx0, hx1, y);
      // Windsock and a small hangar at the west end.
      const sockX = this.sx(cam, -40);
      if (sockX > -80 && sockX < W + 80) {
        const wind = game.windNow || 0;
        ctx.strokeStyle = '#c9c9c9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sockX, y - 2);
        ctx.lineTo(sockX, y - 52);
        ctx.stroke();
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.moveTo(sockX, y - 52);
        ctx.lineTo(sockX + 26 + wind, y - 46 + Math.abs(wind) * 0.4);
        ctx.lineTo(sockX, y - 40);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a3f4a';
        ctx.fillRect(sockX - 120, y - 46, 96, 46);
        ctx.fillStyle = '#565e6e';
        ctx.fillRect(sockX - 120, y - 46, 96, 10);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(sockX - 100, y - 30, 18, 14);
      }
    }
    // Far strip: the landing goal, with approach lights and a beacon.
    const fx0 = this.sx(cam, FAR_STRIP_START);
    const fx1 = this.sx(cam, FAR_STRIP_END);
    if (fx1 > -50 && fx0 < W + 50) {
      this.drawStripLights(ctx, fx0, fx1, y);
      ctx.save();
      ctx.shadowColor = '#58d68d';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#58d68d';
      for (let x = fx0 - 60; x <= fx1 + 60; x += 90) {
        ctx.beginPath();
        ctx.arc(x, y - 12, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '700 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FAR STRIP — LAND HERE', (fx0 + fx1) / 2, y - 66);
    }
  }

  drawRings(game) {
    const { ctx } = this;
    const cam = game.cam;
    for (const ring of game.run.rings) {
      const x = this.sx(cam, ring.x);
      const y = this.sy(cam, ring.alt);
      if (x < -90 || x > W + 90 || y < -90 || y > H + 90) continue;
      const r = ring.r * SCALE;
      const isNext = ring.index === game.run.nextRing;
      const pulse = isNext ? 1 + Math.sin(game.timeS * 5) * 0.07 : 1;
      ctx.save();
      if (ring.status === 'hit') {
        ctx.strokeStyle = '#58d68d';
        ctx.shadowColor = '#58d68d';
      } else if (ring.status === 'missed') {
        ctx.strokeStyle = 'rgba(160,160,160,0.6)';
        ctx.shadowColor = 'rgba(160,160,160,0.4)';
      } else if (isNext) {
        ctx.strokeStyle = '#ffd23f';
        ctx.shadowColor = '#ffb347';
      } else {
        ctx.strokeStyle = '#37e0ff';
        ctx.shadowColor = '#37e0ff';
      }
      ctx.shadowBlur = 16;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isNext ? '#ffd23f' : '#eaf2ff';
      ctx.beginPath();
      ctx.arc(x, y - r * pulse, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Off-screen arrow toward the next ring, so the pilot never hunts blind.
    const next = game.run.rings[game.run.nextRing];
    if (next && game.state === 'playing') {
      const nx = this.sx(cam, next.x);
      const ny = this.sy(cam, next.alt);
      if (nx > W + 40 || ny < -40 || ny > H + 40) {
        const ax = clamp(nx, 60, W - 60);
        const ay = clamp(ny, 90, H - 140);
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(ax + 14, ay);
        ctx.lineTo(ax - 8, ay - 9);
        ctx.lineTo(ax - 8, ay + 9);
        ctx.closePath();
        ctx.fill();
        ctx.font = '700 12px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(Math.abs(next.x - game.plane.x))}m`, ax, ay + 24);
        ctx.restore();
      }
    }
  }

  drawPickups(game) {
    const { ctx } = this;
    const cam = game.cam;
    for (const pk of game.run.pickups) {
      if (pk.taken) continue;
      const bob = Math.sin(game.timeS * 2.4 + pk.x * 0.01) * 5;
      const x = this.sx(cam, pk.x);
      const y = this.sy(cam, pk.alt) + bob;
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
      ctx.save();
      ctx.shadowBlur = 14;
      if (pk.kind === 'fuel') {
        ctx.shadowColor = '#ffd23f';
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x - 16, y - 12, 32, 24);
        ctx.fillStyle = '#7a4a00';
        ctx.font = '900 18px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('F', x, y + 6);
      } else {
        ctx.shadowColor = '#58d68d';
        ctx.fillStyle = '#58d68d';
        ctx.fillRect(x - 16, y - 12, 32, 24);
        ctx.fillStyle = '#0d3d1e';
        ctx.fillRect(x - 3, y - 8, 6, 16);
        ctx.fillRect(x - 9, y - 3, 18, 6);
      }
      ctx.restore();
    }
  }

  drawPlane(game) {
    const { ctx } = this;
    const cam = game.cam;
    const p = game.plane;
    const m = p.model;
    const x = this.sx(cam, p.x);
    const y = this.sy(cam, p.alt);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((-p.pitch * Math.PI) / 180 + (p.bank * Math.PI) / 180 * 0.35);
    // Propeller wash disc.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.ellipse(52, -2, 8, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Tail fin and stabiliser, in the livery colour.
    ctx.fillStyle = m.tail;
    ctx.beginPath();
    ctx.moveTo(-38, -4);
    ctx.lineTo(-52, -26);
    ctx.lineTo(-40, -26);
    ctx.lineTo(-28, -6);
    ctx.closePath();
    ctx.fill();
    // Fuselage.
    const body = ctx.createLinearGradient(0, -14, 0, 12);
    body.addColorStop(0, m.light);
    body.addColorStop(0.45, m.body);
    body.addColorStop(1, m.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(56, -2);
    ctx.quadraticCurveTo(40, -14, 6, -13);
    ctx.quadraticCurveTo(-34, -12, -46, -4);
    ctx.quadraticCurveTo(-48, 4, -34, 7);
    ctx.quadraticCurveTo(10, 12, 40, 6);
    ctx.quadraticCurveTo(54, 3, 56, -2);
    ctx.closePath();
    ctx.fill();
    // White cheatline stripe.
    ctx.strokeStyle = '#fff4e0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-40, 1);
    ctx.quadraticCurveTo(0, -2, 48, -3);
    ctx.stroke();
    // Near wing (side view).
    ctx.fillStyle = m.dark;
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(-14, 26);
    ctx.lineTo(-2, 28);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    // Lit cockpit window.
    ctx.save();
    ctx.shadowColor = '#7fe7ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#bfefff';
    ctx.beginPath();
    ctx.moveTo(30, -11);
    ctx.quadraticCurveTo(40, -12, 44, -5);
    ctx.quadraticCurveTo(38, -2, 28, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Propeller blades, spinning.
    ctx.save();
    ctx.translate(56, -2);
    ctx.rotate(p.propAngle);
    ctx.strokeStyle = '#2b2f38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Navigation lights, blinking with time.
    if (Math.sin(game.timeS * 6) > 0) {
      ctx.save();
      ctx.shadowColor = '#ff3b30';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(-46, -6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = '#39ff88';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#39ff88';
    ctx.beginPath();
    ctx.arc(52, 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Landing light cone when low over the ground.
    if (p.alt < 70) {
      const grad = ctx.createLinearGradient(52, 0, 190, 46);
      grad.addColorStop(0, 'rgba(255, 240, 180, 0.34)');
      grad.addColorStop(1, 'rgba(255, 240, 180, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(52, -2);
      ctx.lineTo(190, 34);
      ctx.lineTo(190, 58);
      ctx.lineTo(52, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Fuel warning: a red blink on the tail when the tank is nearly dry.
    if (p.fuel < p.model.fuelCap * 0.2 && Math.sin(game.timeS * 8) > 0) {
      ctx.save();
      ctx.shadowColor = '#ff3b30';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(-40, -20, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawParticles(game) {
    const { ctx } = this;
    // Speed streaks when fast: short slipstream lines trailing the plane.
    if (game.plane.speed > 62 && game.state === 'playing') {
      const px = this.sx(game.cam, game.plane.x);
      const py = this.sy(game.cam, game.plane.alt);
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i += 1) {
        const yy = py - 150 + ((i * 53 + Math.floor(game.timeS * 300)) % 300);
        const xx = px - 120 - ((i * 67) % 380);
        const len = 30 + game.plane.speed * 0.5;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx - len, yy);
        ctx.stroke();
      }
    }
    // Ring-pass burst.
    if (game.burst && game.timeS - game.burst.t < 0.6) {
      const a = 1 - (game.timeS - game.burst.t) / 0.6;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i += 1) {
        const ang = (i / 10) * Math.PI * 2;
        const r0 = 30 + (game.timeS - game.burst.t) * 260;
        ctx.beginPath();
        ctx.moveTo(game.burst.x + Math.cos(ang) * r0, game.burst.y + Math.sin(ang) * r0);
        ctx.lineTo(game.burst.x + Math.cos(ang) * (r0 + 16), game.burst.y + Math.sin(ang) * (r0 + 16));
        ctx.stroke();
      }
      ctx.restore();
    }
    // Crash explosion.
    if (game.explosion && game.timeS - game.explosion.t < 0.9) {
      const k = (game.timeS - game.explosion.t) / 0.9;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#ff8c1a';
      ctx.beginPath();
      ctx.arc(game.explosion.x, game.explosion.y, 18 + k * 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(game.explosion.x, game.explosion.y, 10 + k * 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  bar(ctx, x, y, w, h, label, value, unit, accent) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(label, x + 10, y + 15);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 22px "Courier New", monospace';
    ctx.fillText(String(value), x + 10, y + 40);
    const vw = ctx.measureText(String(value)).width;
    ctx.fillStyle = accent;
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(unit, x + 16 + vw, y + 40);
  }

  meter(ctx, x, y, w, h, label, frac, good, warn) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(label, x + 10, y + 15);
    ctx.fillStyle = '#1d2a44';
    ctx.fillRect(x + 10, y + 26, w - 20, 10);
    const f = clamp(frac, 0, 1);
    ctx.fillStyle = f > 0.45 ? good : f > 0.2 ? warn : '#ff5a4e';
    ctx.fillRect(x + 10, y + 26, (w - 20) * f, 10);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillText(`${Math.round(f * 100)}%`, x + w - 44, y + 15);
  }

  drawHud(game) {
    const { ctx } = this;
    const p = game.plane;
    ctx.save();
    // The world pass leaves textAlign as 'center'; the HUD boxes are laid
    // out left-aligned, so reset it here or every label drifts left.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(6, 10, 20, 0.66)';
    ctx.fillRect(0, 0, W, 64);
    // Eight boxes across the strip: 8px margins, 6px gaps.
    const widths = [140, 140, 168, 132, 122, 192, 142, 150];
    let x = 8;
    const boxes = [
      ['ALTITUDE', p.altitudeFt(), 'FT', '#37e0ff'],
      ['AIRSPEED', p.speedKt(), 'KT', '#ffd23f'],
      ['HEADING', `${String(p.headingDeg()).padStart(3, '0')}°`, 'EAST', '#58d68d'],
      ['SCORE', p.score, 'PTS', '#ffd23f'],
      ['RINGS', `${p.ringsHit} / ${game.run.rings.length}`, '', '#37e0ff'],
    ];
    for (let i = 0; i < boxes.length; i += 1) {
      const [label, value, unit, accent] = boxes[i];
      this.bar(ctx, x, 8, widths[i], 48, label, value, unit, accent);
      x += widths[i] + 6;
    }
    this.meter(ctx, x, 8, widths[5], 48, 'FUEL', p.fuel / p.model.fuelCap, '#ffd23f', '#ff9f1a');
    x += widths[5] + 6;
    this.meter(ctx, x, 8, widths[6], 48, 'HULL', p.damage / 100, '#58d68d', '#ff9f1a');
    x += widths[6] + 6;
    // Wind box: arrow plus speed, so the gusts read at a glance.
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(x, 8, widths[7], 48);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.strokeRect(x + 0.5, 8.5, widths[7], 48);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText('WIND', x + 10, 23);
    const wind = game.windNow || 0;
    ctx.save();
    ctx.translate(x + 24, 42);
    ctx.rotate(wind >= 0 ? 0 : Math.PI);
    ctx.fillStyle = '#37e0ff';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 20px "Courier New", monospace';
    ctx.fillText(`${Math.abs(Math.round(wind * 1.94))} KT`, x + 46, 48);
    // Slim mission line under the strip: contract, plane, clock, lives.
    ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
    ctx.fillRect(0, 64, W, 22);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${p.model.name.toUpperCase()}  ·  ${game.contract.name.toUpperCase()}`, 12, 80);
    ctx.fillStyle = '#eaf2ff';
    ctx.textAlign = 'center';
    if (game.contract.timeLimit > 0) {
      const left = Math.max(0, game.run.timeLeft);
      const mm = String(Math.floor(left / 60)).padStart(2, '0');
      const ss = String(Math.floor(left % 60)).padStart(2, '0');
      ctx.fillText(`TIME ${mm}:${ss}`, W / 2, 80);
    } else if (game.state === 'landed') {
      ctx.fillText(`SORTIE COMPLETE  ·  +${game.landingBonus || 0} PTS`, W / 2, 80);
    } else if (game.run.nextRing >= game.run.rings.length) {
      ctx.fillText('ALL 60 RINGS', W / 2, 80);
    } else {
      ctx.fillText(`RING ${game.run.nextRing + 1} OF ${game.run.rings.length}  ·  NEXT ${Math.max(0, Math.round(game.run.rings[game.run.nextRing].x - p.x))}m`, W / 2, 80);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff5a4e';
    ctx.font = '700 13px Arial, sans-serif';
    let hearts = '';
    for (let i = 0; i < 3; i += 1) hearts += i < p.lives ? '♥ ' : '♡ ';
    ctx.fillText(hearts, W - 12, 80);
    ctx.restore();
  }

  dial(ctx, cx, cy, r, label, valueText) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = '#7fe7ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0d1526';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8fa8cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, -r + 16);
    ctx.font = '700 15px "Courier New", monospace';
    ctx.fillText(valueText, 0, r - 10);
    ctx.restore();
  }

  drawPanel(game) {
    const { ctx } = this;
    const p = game.plane;
    const y0 = H - PANEL_H;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
    ctx.fillRect(0, y0, W, PANEL_H);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, y0 + 0.5);
    ctx.lineTo(W, y0 + 0.5);
    ctx.stroke();
    // Attitude indicator: a ball that rolls with bank and slides with pitch.
    const ax = 90;
    const ay = y0 + PANEL_H / 2 - 6;
    const ar = 36;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.beginPath();
    ctx.arc(0, 0, ar, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate((-p.bank * Math.PI) / 180);
    ctx.translate(0, clamp(p.pitch, -28, 30) * 1.1);
    ctx.fillStyle = '#2f6fb2';
    ctx.fillRect(-ar, -ar * 2, ar * 2, ar * 2);
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-ar, 0, ar * 2, ar * 2);
    ctx.strokeStyle = '#eaf2ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ar, 0);
    ctx.lineTo(ar, 0);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(ax, ay);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, ar, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', ax, y0 + PANEL_H - 6);
    // Altimeter dial.
    this.dial(ctx, 220, ay, 40, 'ALT FT', String(p.altitudeFt()));
    ctx.save();
    ctx.translate(220, ay);
    const altAng = -Math.PI / 2 + ((p.alt % 1000) / 1000) * Math.PI * 2;
    ctx.strokeStyle = '#37e0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(altAng) * 30, Math.sin(altAng) * 30);
    ctx.stroke();
    ctx.restore();
    // Airspeed dial.
    this.dial(ctx, 330, ay, 40, 'SPD KT', String(p.speedKt()));
    ctx.save();
    ctx.translate(330, ay);
    const spdAng = -Math.PI / 2 + clamp(p.speedKt() / 225, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(spdAng) * 30, Math.sin(spdAng) * 30);
    ctx.stroke();
    ctx.restore();
    // Compass tape across the middle of the panel.
    const cx = 640;
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.4)';
    ctx.beginPath();
    ctx.moveTo(cx - 170, ay + 26);
    ctx.lineTo(cx + 170, ay + 26);
    ctx.stroke();
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    for (let d = -120; d <= 120; d += 30) {
      const hdg = ((Math.round(p.heading + d) % 360) + 360) % 360;
      const x = cx + d * 1.35;
      const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(hdg);
      ctx.fillText(label, x, ay + 18);
      ctx.beginPath();
      ctx.moveTo(x, ay + 22);
      ctx.lineTo(x, ay + 28);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(cx, ay - 16);
    ctx.lineTo(cx - 7, ay - 28);
    ctx.lineTo(cx + 7, ay - 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 16px "Courier New", monospace';
    // Baseline sits inside the panel: the old ay-44 put the digits' tops
    // above the panel edge, half-clipped by the world behind it.
    ctx.fillText(`${String(p.headingDeg()).padStart(3, '0')}°`, cx, ay - 34);
    ctx.restore();
    // Fuel gauge: a vertical tank on the right of the compass.
    const fx = 880;
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', fx, y0 + 16);
    ctx.fillStyle = '#1d2a44';
    ctx.fillRect(fx - 10, y0 + 24, 20, 64);
    const fuelFrac = p.fuel / p.model.fuelCap;
    ctx.fillStyle = fuelFrac > 0.45 ? '#ffd23f' : fuelFrac > 0.2 ? '#ff9f1a' : '#ff5a4e';
    const fh = 64 * clamp(fuelFrac, 0, 1);
    ctx.fillRect(fx - 10, y0 + 88 - fh, 20, fh);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 12px "Courier New", monospace';
    ctx.fillText(`${Math.round(p.fuel)}`, fx, y0 + PANEL_H - 8);
    // Throttle lever on the far right.
    const tx = 1130;
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THROTTLE', tx, y0 + 16);
    ctx.fillStyle = '#1d2a44';
    ctx.fillRect(tx - 8, y0 + 24, 16, 64);
    ctx.fillStyle = p.engineOut ? '#ff5a4e' : '#37e0ff';
    const thH = 64 * p.throttle;
    ctx.fillRect(tx - 8, y0 + 88 - thH, 16, thH);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 12px "Courier New", monospace';
    ctx.fillText(p.engineOut ? 'DRY' : `${Math.round(p.throttle * 100)}%`, tx, y0 + PANEL_H - 8);
    // Mute hint, kept clear of the throttle readout.
    ctx.fillStyle = '#5f7396';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('M mute · P pause · R restart', 1090, y0 + PANEL_H - 8);
    ctx.restore();
  }

  drawCard(ctx, x, y, w, h, selected, title, lines, accent) {
    ctx.save();
    ctx.fillStyle = selected ? 'rgba(38, 52, 86, 0.92)' : 'rgba(10, 15, 30, 0.85)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = selected ? accent : 'rgba(140, 170, 220, 0.4)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = selected ? accent : '#eaf2ff';
    ctx.font = '800 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 16, y + 30);
    ctx.fillStyle = '#c9d6ee';
    ctx.font = '400 14px Arial, sans-serif';
    const maxW = w - 32;
    let lineY = y + 56;
    for (const line of lines) {
      // Wrap long lines so no text ever runs past the card edge.
      const words = line.split(' ');
      let cur = '';
      for (const word of words) {
        const next = cur ? `${cur} ${word}` : word;
        if (ctx.measureText(next).width > maxW && cur) {
          ctx.fillText(cur, x + 16, lineY);
          lineY += 20;
          cur = word;
        } else {
          cur = next;
        }
      }
      if (cur) {
        ctx.fillText(cur, x + 16, lineY);
        lineY += 20;
      }
    }
    ctx.restore();
  }

  drawTitle(game) {
    const { ctx } = this;
    const planes = game.planeOptions;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
    ctx.fillRect(0, 0, W, H - PANEL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 72px Arial, sans-serif';
    ctx.shadowColor = '#ff7a1a';
    ctx.shadowBlur = 24;
    ctx.fillText('SKY COURIER', W / 2, 96);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText('— STORM RUN —', W / 2, 132);
    // Plane cards: 1/2/3 to pick.
    const cardW = 380;
    const gap = 30;
    const x0 = (W - (cardW * 3 + gap * 2)) / 2;
    planes.forEach((m, i) => {
      const x = x0 + i * (cardW + gap);
      const lines = [
        m.blurb,
        `Top ${Math.round(m.maxSpeed * 1.94)} kt · turn ${m.turnRate}°/s`,
        `Tank ${m.fuelCap} · burn ×${m.burn}`,
        `Press ${i + 1} or click`,
      ];
      this.drawCard(ctx, x, 156, cardW, 128, game.plane.model.id === m.id, m.name.toUpperCase(), lines, m.body);
    });
    // Contract cards: Q/W/E to pick.
    const keys = ['Q', 'W', 'E'];
    game.contractOptions.forEach((c, i) => {
      const x = x0 + i * (cardW + gap);
      const lines = [
        c.blurb,
        c.timeLimit > 0 ? `Clock ${Math.floor(c.timeLimit / 60)}:${String(c.timeLimit % 60).padStart(2, '0')} · ring +${c.ringSeconds}s` : 'No clock · fly the full route',
        `Ring ${c.ringPoints} pts · wind ×${c.wind}`,
        `Press ${keys[i]} or click`,
      ];
      this.drawCard(ctx, x, 300, cardW, 128, game.contract.id === c.id, c.name.toUpperCase(), lines, '#37e0ff');
    });
    ctx.fillStyle = '#c9d6ee';
    ctx.font = '400 18px Arial, sans-serif';
    ctx.fillText('↑ / W climb · ↓ / S descend · ← → / A D steer · E throttle · SPACE boost', W / 2, 462);
    ctx.fillText('Thread the rings in order. Mind fuel, wind and the hills — then land at the far strip.', W / 2, 492);
    const blink = Math.sin(game.timeS * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#37e0ff';
      ctx.font = '700 24px Arial, sans-serif';
      ctx.fillText('CLICK OR PRESS SPACE TO FLY', W / 2, 540);
    }
    if (game.best > 0) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '600 18px Arial, sans-serif';
      ctx.fillText(`Best score: ${game.best}`, W / 2, 576);
    }
    ctx.restore();
  }

  drawPaused(game) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '900 54px Arial, sans-serif';
    ctx.fillText('PAUSED', W / 2, 330);
    ctx.font = '400 20px Arial, sans-serif';
    ctx.fillStyle = '#c9d6ee';
    ctx.fillText('Press P or click to keep flying', W / 2, 372);
    ctx.restore();
    void game;
  }

  drawLanded(game) {
    const { ctx } = this;
    const p = game.plane;
    ctx.save();
    // Dim only the world area: the HUD strip and the instrument panel stay
    // crisp, so the end screen never makes the instruments look broken.
    ctx.fillStyle = 'rgba(6, 10, 20, 0.62)';
    ctx.fillRect(0, 86, W, H - 86 - PANEL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#58d68d';
    ctx.font = '900 60px Arial, sans-serif';
    ctx.fillText('DELIVERED!', W / 2, 240);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 26px Arial, sans-serif';
    const bonus = game.landingBonus || 0;
    ctx.fillText(`Rings ${p.ringsHit}  ·  Landing bonus +${bonus}  ·  Score ${p.score}`, W / 2, 296);
    ctx.fillStyle = '#c9d6ee';
    ctx.font = '400 20px Arial, sans-serif';
    ctx.fillText(`Fuel left ${Math.round(p.fuel)}  ·  Hull ${Math.round(p.damage)}%  ·  Best ${game.best}`, W / 2, 334);
    ctx.fillText('Press R or click to fly again', W / 2, 380);
    ctx.restore();
  }

  drawGameOver(game) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.62)';
    ctx.fillRect(0, 86, W, H - 86 - PANEL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4e';
    ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText('FLIGHT OVER', W / 2, 280);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 28px Arial, sans-serif';
    ctx.fillText(`Score ${game.plane.score}  ·  Rings ${game.plane.ringsHit}  ·  Best ${game.best}`, W / 2, 336);
    ctx.fillStyle = '#c9d6ee';
    ctx.font = '400 20px Arial, sans-serif';
    ctx.fillText('Press R or click to fly again', W / 2, 380);
    ctx.restore();
  }

  drawFlash(game) {
    const { ctx } = this;
    if (game.timeS - game.flash.t > 1.1) return;
    const a = 1 - (game.timeS - game.flash.t) / 1.1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = game.flash.color || '#ffd23f';
    ctx.font = '900 44px Arial, sans-serif';
    ctx.shadowColor = game.flash.color || '#ffd23f';
    ctx.shadowBlur = 18;
    ctx.fillText(game.flash.text, W / 2, 180);
    ctx.restore();
  }
}

export { W, H };
