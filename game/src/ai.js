// Sunset Slipstream — the rival drivers: follow the racing line, brake for
// corners, and stay in the fight with a little rubber-banding. One clear job:
// make the other three cars race, not parade.

import { CAR } from './config.js';

/** Steer a car toward a point ahead on the centreline. Returns -1..1. */
export function steerToward(car, tx, ty) {
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let d = want - car.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.max(-1, Math.min(1, d * 2.2));
}

/**
 * Drive one step for an AI car. `playerProgress` is the player's continuous
 * progress, used only for rubber-banding: a rival far behind gets a little
 * extra pace, one far ahead eases off, so the field stays close all race.
 */
export function driveAI(car, track, dt, time, playerProgress, wobble) {
  const look = Math.floor(20 + Math.abs(car.speed) * 0.1);
  const idx = (car.nearest + look) % track.count;
  // Aim a touch inside the corner: cut toward the apex when the road bends.
  const curve = track.curve[idx];
  const aimLat = Math.max(-38, Math.min(38, -curve * 260));
  const a = track.angle[idx];
  const tx = track.x[idx] - Math.sin(a) * aimLat + Math.sin(time * 0.7 + wobble) * 6;
  const ty = track.y[idx] + Math.cos(a) * aimLat + Math.cos(time * 0.6 + wobble) * 6;

  // Brake for the tightest bend just ahead, so the car arrives at a hairpin
  // slow enough to turn inside it. The scan starts a braking distance out:
  // at full speed the car needs ~230 px to shed 380 px/s, so look further
  // ahead the faster it goes. Only the next stretch counts: scanning half
  // the lap would brake for corners long past.
  let worstBend = 0;
  const scanFrom = Math.floor(12 + Math.abs(car.speed) * 0.05);
  for (let k = scanFrom; k < scanFrom + 45; k += 3) {
    worstBend = Math.max(worstBend, Math.abs(track.curve[(car.nearest + k) % track.count]));
  }
  const wantSpeed = worstBend > 0.25 ? 260 : worstBend > 0.12 ? 350 : worstBend > 0.08 ? 470 : 640;
  const gap = car.progress - playerProgress;
  const banded = wantSpeed * (gap < -150 ? 1.07 : gap > 150 ? 0.94 : 1);

  const steer = steerToward(car, tx, ty);
  const throttle = car.speed < banded * car.driver.skill ? 1 : 0;
  const brake = car.speed > banded * car.driver.skill + 60 ? 1 : 0;
  return { throttle, brake, steer, handbrake: 0 };
}

/** The same steering brain, used to autopilot the player for screenshots. */
export function autopilotPlayer(car, track, time) {
  return driveAI(car, track, 0, time, car.progress, 0.3);
}
