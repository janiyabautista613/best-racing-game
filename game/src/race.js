// Sunset Slipstream — the race itself: title, countdown, laps, timing,
// positions, results and the grade. One clear job: run the meeting.

import { LAPS_TO_WIN, DRIVERS } from './config.js';
import { RaceCar } from './car.js';
import { driveAI } from './ai.js';

export const MODE_TITLE = 'title';
export const MODE_COUNTDOWN = 'countdown';
export const MODE_RACING = 'racing';
export const MODE_PAUSED = 'paused';
export const MODE_FINISHED = 'finished';

const COUNTDOWN_SECONDS = 3;
const STEP = 1 / 120;

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function gradeFor(place) {
  return ['S', 'A', 'B', 'C'][place - 1] ?? 'C';
}

export class Race {
  constructor(track, seed = 1) {
    this.track = track;
    this.seed = seed;
    this.mode = MODE_TITLE;
    this.time = 0;
    this.countdown = 0;
    this.lastCount = 0;
    this.cars = DRIVERS.map((d, i) => new RaceCar(d, track, i));
    this.player = this.cars[0];
    this.events = [];
    this.raceTime = 0;
    this.message = '';
    this.messageUntil = 0;
    this.finishOrder = [];
    this.bestLapEver = null;
    this.pausedFrom = MODE_RACING;
    this.shake = 0;
    this.goFlashUntil = 0;
    this.finalLapShown = false;
    this.wobbles = this.cars.map((_, i) => i * 1.7 + 0.4);
  }

  reset() {
    const mode = this.mode;
    const best = this.bestLapEver;
    const fresh = new Race(this.track, this.seed);
    fresh.bestLapEver = best;
    Object.assign(this, fresh);
    this.mode = mode;
  }

  startCountdown() {
    this.reset();
    this.mode = MODE_COUNTDOWN;
    this.countdown = COUNTDOWN_SECONDS;
    this.lastCount = COUNTDOWN_SECONDS + 1;
    this.raceTime = 0;
    for (const car of this.cars) {
      car.lapStart = 0;
      car.lap = 1;
    }
  }

  /** Current running order: finished cars by finish time, then by progress. */
  positions() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  playerPlace() {
    return this.positions().indexOf(this.player) + 1;
  }

  update(dt, input, sound) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);

    if (this.mode === MODE_COUNTDOWN) {
      this.countdown -= dt;
      const shown = Math.ceil(this.countdown);
      if (shown !== this.lastCount && shown > 0) {
        this.lastCount = shown;
        if (sound) sound.countBeep(false);
      }
      if (this.countdown <= 0) {
        this.mode = MODE_RACING;
        this.goFlashUntil = this.time + 0.7;
        if (sound) sound.countBeep(true);
        for (const car of this.cars) car.lapStart = 0;
      }
      return;
    }
    if (this.mode !== MODE_RACING) return;

    this.raceTime += dt;
    this.events.length = 0;
    const playerInput = input.drive();
    for (let i = 0; i < this.cars.length; i += 1) {
      const car = this.cars[i];
      const drive = car.isPlayer
        ? playerInput
        : driveAI(car, this.track, dt, this.time, this.player.progress, this.wobbles[i]);
      car.update(dt, drive, this.time, this.events);
      // Lap bookkeeping from continuous progress.
      const lap = car.lapFromProgress();
      if (!car.finished && lap > car.lap) {
        const lapTime = this.raceTime - car.lapStart;
        car.lapTimes.push(lapTime);
        if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
        if (car.isPlayer && (this.bestLapEver === null || lapTime < this.bestLapEver)) {
          this.bestLapEver = lapTime;
          this.showMessage(`NEW BEST LAP ${formatTime(lapTime)}`, 2.2);
        }
        car.lap = lap;
        car.lapStart = this.raceTime;
        if (car.isPlayer) {
          if (lap === LAPS_TO_WIN) {
            this.showMessage('FINAL LAP!', 2.2);
            this.finalLapShown = true;
          } else if (lap <= LAPS_TO_WIN) {
            this.showMessage(`LAP ${lap}/${LAPS_TO_WIN}`, 1.6);
          }
        }
      }
      if (!car.finished && car.progress >= LAPS_TO_WIN * this.track.count) {
        car.finished = true;
        car.finishTime = this.raceTime;
        this.finishOrder.push(car);
        if (car.isPlayer && sound) sound.fanfare();
      }
    }
    this.handleEvents(sound);

    // The race ends when the player crosses the line.
    if (this.player.finished && this.mode === MODE_RACING) {
      this.mode = MODE_FINISHED;
      if (sound) sound.engineOff();
    }
  }

  handleEvents(sound) {
    for (const e of this.events) {
      if (!e.car.isPlayer) continue;
      if (e.type === 'wall' || e.type === 'tyre') {
        this.shake = 1;
        if (sound) sound.thud();
      } else if (e.type === 'boost') {
        this.showMessage('BOOST!', 1.0);
        if (sound) sound.whoosh();
      } else if (e.type === 'oil') {
        this.showMessage('OIL SLICK!', 1.4);
      }
    }
  }

  showMessage(text, seconds) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  /** Results table: every driver, finish time or laps completed. */
  results() {
    return this.positions().map((car, i) => ({
      place: i + 1,
      name: car.driver.name,
      color: car.driver.color,
      number: car.driver.number,
      time: car.finished ? car.finishTime : null,
      laps: Math.min(LAPS_TO_WIN, car.lap),
      bestLap: car.bestLap,
      isPlayer: car.isPlayer,
    }));
  }
}
