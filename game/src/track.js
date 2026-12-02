// Sunset Slipstream — the circuit itself: a closed Catmull-Rom spline sampled
// into a racing line, with nearest-point lookup, progress tracking and the
// start/finish line. One clear job: know where the road is.

import { TRACK_POINTS, TRACK_WIDTH, TRACK_HALF, RUNOFF, BOOST_PADS, OIL_SLICKS, TYRE_STACKS } from './config.js';

/** Sample a Catmull-Rom spline through closed control points. */
function sampleSpline(points, stepPx) {
  const raw = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / stepPx));
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      raw.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return raw;
}

export class Track {
  constructor() {
    const pts = sampleSpline(TRACK_POINTS, 7);
    this.count = pts.length;
    this.x = new Float32Array(this.count);
    this.y = new Float32Array(this.count);
    this.angle = new Float32Array(this.count);
    this.curve = new Float32Array(this.count);
    for (let i = 0; i < this.count; i += 1) {
      this.x[i] = pts[i][0];
      this.y[i] = pts[i][1];
    }
    for (let i = 0; i < this.count; i += 1) {
      const nx = this.x[(i + 1) % this.count] - this.x[(i - 1 + this.count) % this.count];
      const ny = this.y[(i + 1) % this.count] - this.y[(i - 1 + this.count) % this.count];
      this.angle[i] = Math.atan2(ny, nx);
    }
    // Curvature: how much the road turns over 8 samples either side. This
    // must run after every angle is known, or it reads zeroes.
    for (let i = 0; i < this.count; i += 1) {
      const a2 = this.angle[(i + 4) % this.count];
      const a1 = this.angle[(i - 4 + this.count) % this.count];
      let d = a2 - a1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.curve[i] = d;
    }
    // Total length, for lap timing sanity.
    let len = 0;
    for (let i = 0; i < this.count; i += 1) {
      len += Math.hypot(this.x[(i + 1) % this.count] - this.x[i], this.y[(i + 1) % this.count] - this.y[i]);
    }
    this.length = len;
    this.halfWidth = TRACK_HALF;
    this.width = TRACK_WIDTH;
    this.runoff = RUNOFF;

    // Start line: the sample nearest the second control point, on the long
    // bottom straight, so the grid forms up behind it.
    this.startIndex = this.nearestIndex(TRACK_POINTS[1][0], TRACK_POINTS[1][1]);
    // Hazards placed by lap fraction, resolved to world spots once.
    this.boostPads = BOOST_PADS.map((p) => this.place(p.at, p.offset, p.length));
    this.oilSlicks = OIL_SLICKS.map((p) => this.place(p.at, p.offset, p.radius));
    this.tyreStacks = TYRE_STACKS.map((p) => this.place(p.at, p.offset, 16));
  }

  /** World position of a lap fraction, shifted sideways by `offset` px. */
  place(fraction, offset, size) {
    const idx = Math.floor(fraction * this.count) % this.count;
    const a = this.angle[idx];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    return {
      index: idx,
      x: this.x[idx] + nx * offset,
      y: this.y[idx] + ny * offset,
      angle: a,
      size,
    };
  }

  /** Index of the sample nearest (x, y), searching around a hint first. */
  nearestIndex(x, y, hint = 0) {
    let best = hint;
    let bd = Infinity;
    // Coarse sweep near the hint, then a full sweep if that looks wrong.
    const sweep = (from, to) => {
      for (let i = from; i < to; i += 1) {
        const dx = this.x[i] - x;
        const dy = this.y[i] - y;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    };
    sweep(Math.max(0, hint - 60), Math.min(this.count, hint + 60));
    if (bd > 220 * 220) sweep(0, this.count);
    return best;
  }

  /** Signed distance from the centreline: positive is left of travel. */
  lateral(x, y, index) {
    const dx = x - this.x[index];
    const dy = y - this.y[index];
    const a = this.angle[index];
    return -dx * Math.sin(a) + dy * Math.cos(a);
  }

  /** True when (x, y) is on the asphalt. */
  onTrack(x, y, index) {
    return Math.abs(this.lateral(x, y, index)) <= this.halfWidth;
  }

  /** Grid slot for a car: two columns, staggered, behind the start line. */
  gridSlot(slot) {
    const back = 46 + Math.floor(slot / 2) * 62;
    const side = slot % 2 === 0 ? -34 : 34;
    const idx = (this.startIndex - back + this.count * 2) % this.count;
    const a = this.angle[idx];
    return {
      x: this.x[idx] - Math.sin(a) * side,
      y: this.y[idx] + Math.cos(a) * side,
      angle: a,
      index: idx,
    };
  }
}
