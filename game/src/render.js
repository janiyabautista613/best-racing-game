// Sunset Slipstream — everything on screen: the desert, the circuit, the
// cars, the particles, the HUD, the minimap and every menu. One clear job:
// draw the race so one screenshot tells the whole story.

import { LAPS_TO_WIN, PALETTE, mulberry32 } from './config.js';
import { MODE_TITLE, MODE_COUNTDOWN, MODE_RACING, MODE_PAUSED, MODE_FINISHED, formatTime, gradeFor } from './race.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas, track, seed = 1) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = track;
    this.cam = { x: 0, y: 0, scale: 0.85 };
    this.buttons = {};
    // Deterministic desert dressing: rocks and scrub outside the road.
    const rand = mulberry32(seed * 7919 + 13);
    this.dressing = [];
    for (let i = 0; i < 260; i += 1) {
      const x = rand() * 2600;
      const y = rand() * 1800;
      const idx = track.nearestIndex(x, y, 0);
      if (Math.abs(track.lateral(x, y, idx)) < track.halfWidth + 90) continue;
      this.dressing.push({ x, y, r: 3 + rand() * 9, kind: rand() < 0.55 ? 'rock' : 'scrub', shade: rand() });
    }
  }

  /** Ease the camera toward the player; `wide` pulls back for the title. */
  follow(player, wide, dt) {
    const targetScale = wide ? 0.5 : 0.95;
    const speedZoom = player ? Math.min(0.06, Math.abs(player.speed) * 0.00004) : 0;
    const want = targetScale - speedZoom;
    this.cam.scale += (want - this.cam.scale) * Math.min(1, 3 * dt);
    const tx = player ? player.x : this.track.x[this.track.startIndex];
    const ty = player ? player.y : this.track.y[this.track.startIndex];
    this.cam.x += (tx - this.cam.x) * Math.min(1, 6 * dt);
    this.cam.y += (ty - this.cam.y) * Math.min(1, 6 * dt);
  }

  snapTo(x, y, scale) {
    this.cam.x = x;
    this.cam.y = y;
    this.cam.scale = scale;
  }

  draw(race, dt, particles) {
    const ctx = this.ctx;
    const player = race.player;
    this.follow(player, race.mode === MODE_TITLE, dt);
    const shakeX = race.shake > 0 ? (Math.random() - 0.5) * race.shake * 7 : 0;
    const shakeY = race.shake > 0 ? (Math.random() - 0.5) * race.shake * 7 : 0;

    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
    ctx.scale(this.cam.scale, this.cam.scale);
    ctx.translate(-this.cam.x, -this.cam.y);
    this.drawGround(ctx);
    this.drawTrack(ctx);
    particles.draw(ctx);
    this.drawCars(ctx, race);
    ctx.restore();

    this.drawHud(ctx, race);
    if (race.mode === MODE_TITLE) this.drawTitle(ctx, race);
    if (race.mode === MODE_COUNTDOWN) this.drawCountdown(ctx, race);
    if (race.mode === MODE_PAUSED) this.drawPaused(ctx);
    if (race.mode === MODE_FINISHED) this.drawResults(ctx, race);
    if (race.mode === MODE_RACING && race.time < race.goFlashUntil) this.drawGo(ctx);
  }

  drawGround(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 1800);
    g.addColorStop(0, '#f0b26a');
    g.addColorStop(0.55, PALETTE.sand);
    g.addColorStop(1, '#c97e4e');
    ctx.fillStyle = g;
    ctx.fillRect(-300, -300, 3200, 2400);
    // Dusk haze at the edges of the world.
    ctx.fillStyle = 'rgba(122, 74, 110, 0.16)';
    ctx.fillRect(-300, -300, 3200, 2400);
    for (const d of this.dressing) {
      if (d.kind === 'rock') {
        ctx.fillStyle = d.shade < 0.5 ? '#b57a4a' : '#9c6640';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = PALETTE.scrub;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  trackPath(ctx) {
    const t = this.track;
    ctx.beginPath();
    ctx.moveTo(t.x[0], t.y[0]);
    for (let i = 1; i < t.count; i += 1) ctx.lineTo(t.x[i], t.y[i]);
    ctx.closePath();
  }

  drawTrack(ctx) {
    const t = this.track;
    // White edge, then asphalt, then a dashed centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.trackPath(ctx);
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = t.width + 10;
    ctx.stroke();
    this.trackPath(ctx);
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = t.width;
    ctx.stroke();
    this.trackPath(ctx);
    ctx.strokeStyle = PALETTE.asphaltCentre;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Start/finish: a chequered band across the road.
    const si = t.startIndex;
    const sx = t.x[si];
    const sy = t.y[si];
    const sa = t.angle[si];
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sa);
    const cols = 8;
    const rows = 2;
    const cw = t.width / cols;
    const ch = 9;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#11101a' : '#f5f0e6';
        ctx.fillRect(-t.halfWidth + c * cw, -ch + r * ch, cw, ch);
      }
    }
    ctx.restore();

    // Boost pads: glowing cyan chevrons on the asphalt.
    for (const pad of t.boostPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = PALETTE.boost;
      ctx.globalAlpha = 0.85;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 26 - 8, -26);
        ctx.lineTo(k * 26 + 10, 0);
        ctx.lineTo(k * 26 - 8, 26);
        ctx.lineTo(k * 26 + 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Oil slicks: dark glossy pools.
    for (const slick of t.oilSlicks) {
      ctx.fillStyle = PALETTE.oil;
      ctx.beginPath();
      ctx.arc(slick.x, slick.y, slick.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 90, 200, 0.5)';
      ctx.beginPath();
      ctx.arc(slick.x - slick.size * 0.3, slick.y - slick.size * 0.3, slick.size * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tyre stacks.
    for (const stack of t.tyreStacks) {
      ctx.fillStyle = '#17141f';
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, stack.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d3548';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, stack.size * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawCars(ctx, race) {
    for (const car of race.cars) {
      const d = car.driver;
      ctx.save();
      ctx.translate(car.x, car.y);
      // Shadow.
      ctx.fillStyle = 'rgba(20, 10, 20, 0.35)';
      roundRect(ctx, -15, -7, 34, 18, 6);
      ctx.fill();
      ctx.rotate(car.angle + car.slipAngle);
      // Body.
      ctx.fillStyle = d.color;
      roundRect(ctx, -17, -9, 34, 18, 6);
      ctx.fill();
      ctx.fillStyle = d.dark;
      roundRect(ctx, -17, -9, 8, 18, 4);
      ctx.fill();
      // Cockpit and nose stripe.
      ctx.fillStyle = '#14121f';
      roundRect(ctx, -3, -6, 10, 12, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(8, -6, 3, 12);
      // Rear wing.
      ctx.fillStyle = d.dark;
      ctx.fillRect(-19, -11, 4, 22);
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(d.number), -1, 0.5);
      ctx.restore();
      // Player marker.
      if (car.isPlayer) {
        ctx.save();
        ctx.translate(car.x, car.y - 30);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(-7, -4);
        ctx.lineTo(7, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawHud(ctx, race) {
    const player = race.player;
    if (race.mode === MODE_TITLE) return;
    ctx.textBaseline = 'alphabetic';
    // Lap + position, top left.
    this.panel(ctx, 18, 16, 218, 86);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lapText = player.finished ? `LAP ${LAPS_TO_WIN}/${LAPS_TO_WIN}` : `LAP ${Math.min(LAPS_TO_WIN, player.lap)}/${LAPS_TO_WIN}`;
    ctx.fillText(lapText, 34, 52);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(`POS ${race.playerPlace()}/4`, 34, 84);
    // Race clock + laps, top centre.
    this.panel(ctx, 530, 16, 220, 86);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(formatTime(race.raceTime), 640, 50);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(`BEST ${formatTime(player.bestLap ?? race.bestLapEver)}`, 640, 78);
    // Speed, top right.
    this.panel(ctx, 1044, 16, 218, 86);
    const kmh = Math.round(Math.abs(player.speed) * 0.36);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${kmh}`, 1190, 58);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('km/h', 1246, 58);
    const ratio = Math.min(1, Math.abs(player.speed) / 840);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 1060, 76, 186, 8, 4);
    ctx.fill();
    ctx.fillStyle = player.boostTimer > 0 ? PALETTE.boost : '#ff7a1a';
    roundRect(ctx, 1060, 76, 186 * ratio, 8, 4);
    ctx.fill();
    // Message banner.
    if (race.message && race.time < race.messageUntil) {
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = 'rgba(20,12,32,0.9)';
      ctx.lineWidth = 5;
      ctx.strokeText(race.message, 640, 160);
      ctx.fillText(race.message, 640, 160);
    }
    this.drawMinimap(ctx, race);
    // Controls hint, early in the race only.
    if (race.mode === MODE_RACING && race.raceTime < 9) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,247,230,0.85)';
      ctx.fillText('WASD / arrows to drive • SPACE handbrake • P pause • M mute', 20, 700);
    }
  }

  drawMinimap(ctx, race) {
    const t = this.track;
    const mw = 208;
    const mh = 148;
    const mx = VIEW_W - mw - 18;
    const my = VIEW_H - mh - 18;
    this.panel(ctx, mx, my, mw, mh);
    const sx = (mw - 24) / 2600;
    const sy = (mh - 24) / 1800;
    const s = Math.min(sx, sy);
    const ox = mx + 12 + (mw - 24 - 2600 * s) / 2;
    const oy = my + 12 + (mh - 24 - 1800 * s) / 2;
    ctx.beginPath();
    for (let i = 0; i < t.count; i += 6) {
      const px = ox + t.x[i] * s;
      const py = oy + t.y[i] * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,247,230,0.75)';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Start line tick.
    const si = t.startIndex;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + t.x[si] * s - 4, oy + t.y[si] * s);
    ctx.lineTo(ox + t.x[si] * s + 4, oy + t.y[si] * s);
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.driver.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  drawTitle(ctx, race) {
    // Dusk veil so the type reads over the track.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, 'rgba(30, 12, 48, 0.55)');
    g.addColorStop(1, 'rgba(30, 12, 48, 0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('M A K E . F U N   P R E S E N T S', 640, 108);
    ctx.fillStyle = '#fff7e6';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('SUNSET', 640, 200);
    ctx.fillText('SLIPSTREAM', 640, 288);
    ctx.fillStyle = '#ff9a3d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('3 laps. 4 drivers. One sunset circuit.', 640, 336);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Boost pads launch you. Oil slicks spin you. The wall does not forgive.', 640, 368);
    // Start button.
    const bx = 520;
    const by = 412;
    const bw = 240;
    const bh = 64;
    this.buttons.start = { x: bx, y: by, w: bw, h: bh };
    ctx.fillStyle = '#ff7a1a';
    roundRect(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('START RACE', 640, by + 42);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('or press ENTER', 640, by + 92);
    ctx.fillStyle = 'rgba(255,247,230,0.9)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — drive      SPACE — handbrake      P — pause      M — mute', 640, 570);
    if (race.bestLapEver !== null) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(`BEST LAP ${formatTime(race.bestLapEver)}`, 640, 610);
    }
  }

  drawCountdown(ctx, race) {
    const n = Math.ceil(race.countdown);
    if (n <= 0) return;
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(20,12,32,0.9)';
    ctx.lineWidth = 10;
    ctx.strokeText(String(n), 640, 400);
    ctx.fillText(String(n), 640, 400);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff7e6';
    ctx.fillText('GET READY', 640, 460);
  }

  drawGo(ctx) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillStyle = '#a3e635';
    ctx.strokeStyle = 'rgba(20,12,32,0.9)';
    ctx.lineWidth = 10;
    ctx.strokeText('GO!', 640, 380);
    ctx.fillText('GO!', 640, 380);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(20, 12, 32, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7e6';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('P to resume  •  R to restart', 640, 380);
  }

  drawResults(ctx, race) {
    ctx.fillStyle = 'rgba(20, 12, 32, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const rows = race.results();
    const mine = rows.find((r) => r.isPlayer);
    const grade = gradeFor(mine.place);
    const pw = 620;
    const ph = 150 + rows.length * 52;
    const px = (VIEW_W - pw) / 2;
    const py = 96;
    this.panel(ctx, px, py, pw, ph);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7e6';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('RACE COMPLETE', 640, py + 58);
    ctx.fillStyle = grade === 'S' ? '#ffd166' : '#ff9a3d';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`YOU FINISHED ${mine.place}${['st', 'nd', 'rd', 'th'][mine.place - 1]}  •  GRADE ${grade}`, 640, py + 100);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(`TIME ${formatTime(mine.time)}   •   BEST LAP ${formatTime(mine.bestLap)}`, 640, py + 132);
    ctx.textAlign = 'left';
    rows.forEach((r, i) => {
      const y = py + 168 + i * 52;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = r.isPlayer ? '#ffd166' : '#fff7e6';
      ctx.fillText(`${r.place}.  ${r.name}  #${r.number}`, px + 36, y);
      ctx.textAlign = 'right';
      ctx.fillText(r.time !== null ? formatTime(r.time) : `LAP ${r.laps}/${LAPS_TO_WIN}`, px + pw - 36, y);
      ctx.textAlign = 'left';
    });
    const bx = 520;
    const by = py + ph + 24;
    this.buttons.restart = { x: bx, y: by, w: 240, h: 60 };
    ctx.fillStyle = '#ff7a1a';
    roundRect(ctx, bx, by, 240, 60, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE AGAIN', 640, by + 40);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('or press R', 640, by + 88);
  }
}
