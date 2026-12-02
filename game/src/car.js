// Sunset Slipstream — one racing car: arcade physics, track limits, boost
// pads, oil slicks and tyre stacks. One clear job: move like a race car.

import { CAR } from './config.js';

export class RaceCar {
  constructor(driver, track, slot) {
    this.driver = driver;
    this.track = track;
    this.isPlayer = !!driver.player;
    const grid = track.gridSlot(slot);
    this.x = grid.x;
    this.y = grid.y;
    this.angle = grid.angle;
    this.speed = 0;
    this.nearest = grid.index;
    this.progress = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.lapTimes = [];
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offTrack = false;
    this.wallHit = false;
    this.boostTimer = 0;
    this.oilTimer = 0;
    this.padCooldown = 0;
    this.slickCooldown = 0;
    this.drift = 0;
    this.slipAngle = 0;
    this.throttleVisual = 0;
  }

  reset(track, slot) {
    const fresh = new RaceCar(this.driver, track, slot);
    Object.assign(this, fresh);
  }

  /** Drive one step. `input` is { throttle, brake, steer, handbrake } in -1..1. */
  update(dt, input, time, events) {
    if (this.finished) {
      // A finished car coasts gently to the pits straight.
      this.speed = Math.max(0, this.speed - 300 * dt);
    } else {
      const top = this.boostTimer > 0 ? CAR.boostMax : CAR.maxSpeed * (this.driver.skill ?? 1);
      if (input.throttle > 0) this.speed += CAR.accel * input.throttle * dt;
      if (input.brake > 0) {
        this.speed -= (this.speed > 20 ? CAR.brake : CAR.accel * 0.6) * input.brake * dt;
        if (this.speed < -CAR.reverseMax) this.speed = -CAR.reverseMax;
      }
      const drag = this.offTrack ? CAR.offTrackDrag : CAR.drag;
      this.speed -= this.speed * drag * dt * 0.55;
      if (this.speed > top) this.speed = Math.max(top, this.speed - 500 * dt);
      if (this.speed < -CAR.reverseMax) this.speed = -CAR.reverseMax;
      if (Math.abs(this.speed) < 4 && input.throttle === 0 && input.brake === 0) this.speed = 0;
    }

    // Steering: sharper at low speed, steadier flat-out; the handbrake
    // throws the tail out and trades grip for angle. A parked car can still
    // turn its wheels a little, so a car pinned against the wall is never
    // stuck: it can always steer away and drive off.
    const speedFactor = 0.25 + 0.75 * Math.min(1, Math.abs(this.speed) / 260);
    const direction = this.speed >= 0 ? 1 : -1;
    let turn = CAR.turnRate * (1.25 - Math.min(0.45, Math.abs(this.speed) / 1600)) * speedFactor;
    this.drift = 0;
    if (input.handbrake && Math.abs(this.speed) > 120) {
      turn *= CAR.handbrakeTurn;
      this.drift = 1;
      this.speed -= this.speed * 0.35 * dt;
    }
    let steer = input.steer;
    if (this.oilTimer > 0) {
      steer += Math.sin(time * 9 + this.x * 0.01) * 0.55;
      turn *= 1.25;
    }
    this.angle += steer * turn * direction * dt;
    const targetSlip = this.drift ? steer * 0.45 : 0;
    this.slipAngle += (targetSlip - this.slipAngle) * Math.min(1, 10 * dt);

    const heading = this.angle + this.slipAngle;
    this.x += Math.cos(heading) * this.speed * dt;
    this.y += Math.sin(heading) * this.speed * dt;

    // Track limits: find the nearest centreline sample, then the wall.
    const prevNearest = this.nearest;
    this.nearest = this.track.nearestIndex(this.x, this.y, prevNearest);
    let di = this.nearest - prevNearest;
    if (di > this.track.count / 2) di -= this.track.count;
    if (di < -this.track.count / 2) di += this.track.count;
    this.progress += di;
    const lat = this.track.lateral(this.x, this.y, this.nearest);
    this.offTrack = Math.abs(lat) > this.track.halfWidth;
    this.wallHit = false;
    const limit = this.track.halfWidth + this.track.runoff;
    if (Math.abs(lat) > limit) {
      // Push the car back inside the wall and scrub its speed.
      const a = this.track.angle[this.nearest];
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      const over = Math.abs(lat) - limit;
      const sign = lat > 0 ? 1 : -1;
      this.x -= nx * sign * over;
      this.y -= ny * sign * over;
      if (Math.abs(this.speed) > 60) {
        this.speed *= 0.55;
        this.wallHit = true;
        if (events) events.push({ type: 'wall', car: this });
      }
    }

    // Timers.
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.oilTimer > 0) this.oilTimer -= dt;
    if (this.padCooldown > 0) this.padCooldown -= dt;
    if (this.slickCooldown > 0) this.slickCooldown -= dt;

    if (!this.finished) this.checkHazards(events);
    this.throttleVisual += ((input.throttle > 0 ? 1 : 0) - this.throttleVisual) * Math.min(1, 8 * dt);
  }

  checkHazards(events) {
    const track = this.track;
    if (this.padCooldown <= 0) {
      for (const pad of track.boostPads) {
        const dx = this.x - pad.x;
        const dy = this.y - pad.y;
        if (dx * dx + dy * dy < (pad.size * 0.9) * (pad.size * 0.9)) {
          this.boostTimer = 0.9;
          this.speed = Math.min(CAR.boostMax, this.speed + 260);
          this.padCooldown = 1.5;
          if (events) events.push({ type: 'boost', car: this });
          break;
        }
      }
    }
    if (this.slickCooldown <= 0 && this.oilTimer <= 0) {
      for (const slick of track.oilSlicks) {
        const dx = this.x - slick.x;
        const dy = this.y - slick.y;
        if (dx * dx + dy * dy < slick.size * slick.size) {
          this.oilTimer = 1.2;
          this.slickCooldown = 2.5;
          if (events) events.push({ type: 'oil', car: this });
          break;
        }
      }
    }
    for (const stack of track.tyreStacks) {
      const dx = this.x - stack.x;
      const dy = this.y - stack.y;
      const r = stack.size + CAR.width * 0.6;
      if (dx * dx + dy * dy < r * r) {
        const d = Math.hypot(dx, dy) || 1;
        this.x = stack.x + (dx / d) * r;
        this.y = stack.y + (dy / d) * r;
        this.speed *= 0.6;
        // Bounce the nose back toward the road, so a car can never wedge
        // itself nose-first between a stack and the wall.
        const road = track.angle[this.nearest];
        let diff = road - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += diff * 0.25;
        if (events) events.push({ type: 'tyre', car: this });
      }
    }
  }

  /** Lap the car is on, from continuous progress past the start line. */
  lapFromProgress() {
    return Math.floor(this.progress / this.track.count) + 1;
  }
}
