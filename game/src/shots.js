// Sunset Slipstream — screenshot scenes behind ?shot=start|race|boost|finish.
// Each one plays the real rules forward from a fresh race with the autopilot
// driving the player, so the frame is what a real race looks like and the
// same seed always gives the same frame.

import { MODE_FINISHED, MODE_RACING } from './race.js';
import { autopilotPlayer } from './ai.js';

const STEP = 1 / 120;

/** Advance the race `seconds` with the autopilot at the wheel. */
function driveFor(race, seconds, sound) {
  const input = { drive: () => autopilotPlayer(race.player, race.track, race.time) };
  for (let t = 0; t < seconds; t += STEP) {
    race.update(STEP, input, sound);
    if (race.mode === MODE_FINISHED) break;
  }
}

/**
 * Stage the named scene and return the camera framing to use.
 * start: the grid at the title screen, wide on the home straight.
 * race: mid-race, lap 2, flat out with the field around the player.
 * boost: the player crossing a boost pad, flames out, lap 1.
 * finish: the results screen after a full race.
 */
export function stageShot(name, race, renderer) {
  const track = race.track;
  if (name === 'finish') {
    race.startCountdown();
    driveFor(race, 400, null);
    if (race.mode !== MODE_FINISHED) {
      // The autopilot should have finished; force the line if it is crawling.
      race.player.progress = 3 * track.count;
      race.player.finished = true;
      race.player.finishTime = race.raceTime;
      race.mode = MODE_FINISHED;
    }
    renderer.snapTo(race.player.x, race.player.y, 0.95);
    return { mode: MODE_FINISHED };
  }
  if (name === 'race') {
    race.startCountdown();
    driveFor(race, 3.2, null);
    driveFor(race, 20, null);
    renderer.snapTo(race.player.x, race.player.y, 0.95);
    return { mode: MODE_RACING };
  }
  if (name === 'boost') {
    race.startCountdown();
    driveFor(race, 3.2, null);
    // Drive until the player is on the first boost pad, then freeze.
    const pad = track.boostPads[0];
    let guard = 0;
    while (race.player.boostTimer <= 0 && guard < 60 * 120) {
      race.update(STEP, { drive: () => autopilotPlayer(race.player, track, race.time) }, null);
      guard += 1;
      if (race.mode === MODE_FINISHED) break;
    }
    renderer.snapTo(race.player.x, race.player.y, 0.95);
    return { mode: MODE_RACING };
  }
  // start (default): the title screen over the grid.
  race.reset();
  const si = track.startIndex;
  renderer.snapTo(track.x[si] + 260, track.y[si] - 40, 0.5);
  return { mode: 'title' };
}
