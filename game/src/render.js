// All drawing for Sky Courier: dusk sky, island terrain, sea, runway, rings,
// the courier plane, a lit instrument panel and the HUD. Everything is drawn
// with the 2D canvas API; no images, no fonts and no network are needed.
import { clamp, lerp } from './random.js';
import { RUNWAY_END } from './world.js';

const W = 1280;
const H = 720;
const SCALE = 2.2; // pixels per metre for the world
const PANEL_H = 108;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  // game: { world, plane, rings, state, timeS, cam, best, muted, flash, msg }
  render(game) {
    const { ctx } = this;
    const { world, plane } = game;
    const cam = game.cam;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    this.drawSky(game);
    this.drawMountains(game);
    this.drawClouds(game);
    this.drawTerrain(game);
    this.drawRunway(game);
    this.drawRings(game);
    this.drawPlane(game);
    this.drawParticles(game);
    this.drawHud(game);
    this.drawPanel(game);
    if (game.state === 'title') this.drawTitle(game);
    if (game.state === 'paused') this.drawPaused(game);
    if (game.state === 'gameover') this.drawGameOver(game);
    if (game.flash) this.drawFlash(game);
    ctx.restore();
    void world;
    void plane;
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
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#141c3a');
    g.addColorStop(0.45, '#3a3f6e');
    g.addColorStop(0.72, '#c65f3c');
    g.addColorStop(0.88, '#f2a35e');
    g.addColorStop(1, '#7a4a3a');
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
    for (const s of game.world.stars) {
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
      const ridge = game.world.ridgeAt(wx);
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
    ctx.fillStyle = 'rgba(255, 236, 220, 0.85)';
    for (const c of game.world.cloudPositions(cam.x, game.timeS)) {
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

  drawTerrain(game) {
    const { ctx } = this;
    const cam = game.cam;
    const { world } = game;
    // Ground line across the screen.
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 8) {
      const wx = cam.x + sx / SCALE;
      const g = world.groundAt(wx);
      ctx.lineTo(sx, this.sy(cam, g));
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
        const g = world.groundAt(wx);
        if (g >= 0) continue;
        ctx.fillStyle = '#1d5f8a';
        ctx.fillRect(sx, waterY, 8, this.sy(cam, g) - waterY);
      }
      ctx.strokeStyle = 'rgba(190, 225, 255, 0.55)';
      ctx.lineWidth = 1.5;
      for (let sx = 0; sx < W; sx += 46) {
        const wx = cam.x + sx / SCALE;
        if (world.groundAt(wx) >= 0) continue;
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
      const g = world.groundAt(wx);
      if (g <= 0) continue;
      ctx.fillRect(sx, this.sy(cam, g) + 6, 5, 3);
    }
  }

  drawRunway(game) {
    const { ctx } = this;
    const cam = game.cam;
    const x0 = this.sx(cam, 0);
    const x1 = this.sx(cam, RUNWAY_END);
    if (x1 < -50 || x0 > W + 50) return;
    const y = this.sy(cam, 0);
    // Asphalt strip.
    ctx.fillStyle = '#2b2f38';
    ctx.fillRect(x0, y - 7, x1 - x0, 9);
    ctx.fillStyle = '#e8e8e8';
    for (let x = x0 + 12; x < x1 - 14; x += 34) {
      ctx.fillRect(x, y - 4, 18, 3);
    }
    // Amber edge lights, glowing.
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
    // Windsock and a small hangar at the west end.
    const sockX = this.sx(cam, -40);
    if (sockX > -80 && sockX < W + 80) {
      ctx.strokeStyle = '#c9c9c9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sockX, y - 2);
      ctx.lineTo(sockX, y - 52);
      ctx.stroke();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(sockX, y - 52);
      ctx.lineTo(sockX + 26, y - 46);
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

  drawRings(game) {
    const { ctx } = this;
    const cam = game.cam;
    for (const ring of game.rings) {
      const x = this.sx(cam, ring.x);
      const y = this.sy(cam, ring.alt);
      if (x < -90 || x > W + 90 || y < -90 || y > H + 90) continue;
      const r = ring.r * SCALE;
      const isNext = ring.index === game.nextRing;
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
      // Small beacon light on top of the ring.
      ctx.fillStyle = isNext ? '#ffd23f' : '#eaf2ff';
      ctx.beginPath();
      ctx.arc(x, y - r * pulse, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPlane(game) {
    const { ctx } = this;
    const cam = game.cam;
    const p = game.plane;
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
    // Tail fin and stabiliser.
    ctx.fillStyle = '#d94f1e';
    ctx.beginPath();
    ctx.moveTo(-38, -4);
    ctx.lineTo(-52, -26);
    ctx.lineTo(-40, -26);
    ctx.lineTo(-28, -6);
    ctx.closePath();
    ctx.fill();
    // Fuselage.
    const body = ctx.createLinearGradient(0, -14, 0, 12);
    body.addColorStop(0, '#ffb37a');
    body.addColorStop(0.45, '#ff7a1a');
    body.addColorStop(1, '#c24e0e');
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
    ctx.fillStyle = '#e85d10';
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
    // Unit sits on the same baseline, right after the value.
    const vw = ctx.measureText(String(value)).width;
    ctx.fillStyle = accent;
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(unit, x + 16 + vw, y + 40);
  }

  drawHud(game) {
    const { ctx } = this;
    const p = game.plane;
    ctx.save();
    // Top strip.
    ctx.fillStyle = 'rgba(6, 10, 20, 0.66)';
    ctx.fillRect(0, 0, W, 64);
    this.bar(ctx, 12, 8, 150, 48, 'ALTITUDE', p.altitudeFt(), 'FT', '#37e0ff');
    this.bar(ctx, 172, 8, 150, 48, 'AIRSPEED', p.speedKt(), 'KT', '#ffd23f');
    this.bar(ctx, 332, 8, 190, 48, 'HEADING', `${String(p.headingDeg()).padStart(3, '0')}°`, 'EAST', '#58d68d');
    this.bar(ctx, 532, 8, 150, 48, 'SCORE', p.score, 'PTS', '#ffd23f');
    // Rings, lives, boost.
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(692, 8, 190, 48);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.strokeRect(692.5, 8.5, 190, 48);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText('RINGS', 702, 24);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 20px "Courier New", monospace';
    ctx.fillText(`${p.ringsHit} / ${game.rings.length}`, 702, 46);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText('LIVES', 802, 24);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < p.lives ? '#ff5a4e' : 'rgba(120,120,120,0.4)';
      ctx.beginPath();
      ctx.moveTo(806 + i * 24, 40);
      ctx.lineTo(814 + i * 24, 32);
      ctx.lineTo(822 + i * 24, 40);
      ctx.lineTo(814 + i * 24, 48);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(892, 8, 150, 48);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.strokeRect(892.5, 8.5, 150, 48);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText('BOOST  [SPACE]', 902, 24);
    ctx.fillStyle = '#1d2a44';
    ctx.fillRect(902, 32, 130, 10);
    ctx.fillStyle = p.boost > 25 ? '#37e0ff' : '#ff5a4e';
    ctx.fillRect(902, 32, 130 * (p.boost / 100), 10);
    // Cross-track needle: how far north/south of the ring line you are.
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(1052, 8, 216, 48);
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.strokeRect(1052.5, 8.5, 216, 48);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText('X-TRACK (M)', 1062, 24);
    const xt = clamp(p.north, -100, 100);
    ctx.strokeStyle = '#3a4a6a';
    ctx.beginPath();
    ctx.moveTo(1062, 42);
    ctx.lineTo(1258, 42);
    ctx.stroke();
    ctx.fillStyle = '#37e0ff';
    ctx.beginPath();
    ctx.arc(1160 + xt * 0.95, 42, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillText(`${p.north >= 0 ? '+' : ''}${Math.round(p.north)}`, 1210, 26);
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
    const spdAng = -Math.PI / 2 + clamp(p.speedKt() / 179, 0, 1) * Math.PI * 1.5;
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
    ctx.moveTo(cx, ay - 26);
    ctx.lineTo(cx - 7, ay - 38);
    ctx.lineTo(cx + 7, ay - 38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 16px "Courier New", monospace';
    ctx.fillText(`${String(p.headingDeg()).padStart(3, '0')}°`, cx, ay - 44);
    ctx.restore();
    // Throttle lever on the right.
    const tx = 1130;
    ctx.fillStyle = '#8fa8cc';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THROTTLE', tx, y0 + 16);
    ctx.fillStyle = '#1d2a44';
    ctx.fillRect(tx - 8, y0 + 24, 16, 64);
    ctx.fillStyle = '#37e0ff';
    const thH = 64 * p.throttle;
    ctx.fillRect(tx - 8, y0 + 88 - thH, 16, thH);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 12px "Courier New", monospace';
    ctx.fillText(`${Math.round(p.throttle * 100)}%`, tx, y0 + PANEL_H - 8);
    // Mute hint, kept clear of the throttle readout.
    ctx.fillStyle = '#5f7396';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('M mute · P pause · R restart', 1090, y0 + PANEL_H - 8);
    ctx.restore();
  }

  drawTitle(game) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.45)';
    ctx.fillRect(0, 0, W, H - PANEL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.shadowColor = '#ff7a1a';
    ctx.shadowBlur = 26;
    ctx.fillText('SKY COURIER', W / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 30px Arial, sans-serif';
    ctx.fillText('— RING RUN —', W / 2, 268);
    ctx.font = '400 19px Arial, sans-serif';
    ctx.fillStyle = '#c9d6ee';
    ctx.fillText('Fly the island course. Thread every glowing ring. Don\'t kiss the hills.', W / 2, 312);
    ctx.fillText('↑ / W climb    ↓ / S descend    ← → / A D steer    E throttle    SPACE boost', W / 2, 352);
    ctx.fillText('Mouse or tap works too. Three lives — mind the sea.', W / 2, 382);
    ctx.fillStyle = '#37e0ff';
    ctx.font = '700 24px Arial, sans-serif';
    const blink = Math.sin(game.timeS * 4) > -0.2;
    if (blink) ctx.fillText('CLICK OR PRESS SPACE TO FLY', W / 2, 440);
    if (game.best > 0) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '600 18px Arial, sans-serif';
      ctx.fillText(`Best score: ${game.best}`, W / 2, 478);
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

  drawGameOver(game) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.62)';
    ctx.fillRect(0, 0, W, H);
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
