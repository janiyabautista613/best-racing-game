// Sunset Slipstream — bootstrap: build the world, run the loop, wire the
// buttons, and expose the race for playtests. One clear job: start the game.

import { Track } from './track.js';
import { Race, MODE_TITLE, MODE_COUNTDOWN, MODE_RACING, MODE_PAUSED, MODE_FINISHED } from './race.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Particles } from './particles.js';
import { stageShot } from './shots.js';
import { CAR } from './config.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const track = new Track();
const race = new Race(track, seed);
const renderer = new Renderer(canvas, track, seed);
const input = new Input(canvas);
const sound = new SoundBank();
const particles = new Particles();

let shotMode = null;
if (shotName) {
  shotMode = stageShot(shotName, race, renderer);
  // A staged frame is already the game: render it once, then hold it.
  race.events.length = 0;
  renderer.draw(race, 0, particles);
  window.__shotReady = true;
}

window.__slip = { race, track, renderer, input, sound, particles, CAR };

function inside(button, x, y) {
  return button && x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

function handleClicks() {
  if (!input.mouse.clicked) return;
  sound.unlock();
  const { x, y } = input.mouse;
  if (race.mode === MODE_TITLE && inside(renderer.buttons.start, x, y)) {
    sound.unlock();
    race.startCountdown();
  } else if (race.mode === MODE_FINISHED && inside(renderer.buttons.restart, x, y)) {
    race.startCountdown();
  }
}

function handleKeys() {
  if (input.wasPressed('KeyM')) {
    sound.unlock();
    sound.toggleMute();
  }
  if (race.mode === MODE_TITLE && input.confirmPressed()) {
    sound.unlock();
    race.startCountdown();
  } else if (race.mode === MODE_RACING && (input.wasPressed('KeyP') || input.wasPressed('Escape'))) {
    race.pausedFrom = MODE_RACING;
    race.mode = MODE_PAUSED;
    sound.engineOff();
  } else if (race.mode === MODE_PAUSED && (input.wasPressed('KeyP') || input.wasPressed('Escape'))) {
    race.mode = MODE_RACING;
  } else if ((race.mode === MODE_PAUSED || race.mode === MODE_FINISHED) && input.wasPressed('KeyR')) {
    race.startCountdown();
  } else if (race.mode === MODE_FINISHED && input.confirmPressed()) {
    race.startCountdown();
  }
}

const STEP = 1 / 120;
let last = performance.now();
let accumulator = 0;
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shotMode) return;
  frames += 1;

  handleClicks();
  handleKeys();
  if (race.mode === MODE_COUNTDOWN) {
    race.update(dt, { drive: () => ({ throttle: 0, brake: 0, steer: 0, handbrake: 0 }) }, sound);
  } else if (race.mode === MODE_RACING) {
    accumulator += dt;
    while (accumulator >= STEP) {
      race.update(STEP, input, sound);
      accumulator -= STEP;
    }
    // Exhaust, sparks and dust from what the cars just did.
    for (const car of race.cars) {
      const backX = car.x - Math.cos(car.angle) * 20;
      const backY = car.y - Math.sin(car.angle) * 20;
      if (car.boostTimer > 0) particles.flame(backX, backY, car.angle, 3);
      if (car.wallHit) particles.spark(car.x, car.y, '#ffd166', 8);
      if (car.offTrack && Math.abs(car.speed) > 120) particles.dust(backX, backY, 1);
      if (car.drift) {
        particles.skid(car.x, car.y, car.angle, 0.8);
        if (frames % 3 === 0) particles.dust(backX, backY, 1);
      }
    }
    const p = race.player;
    sound.engineNote(Math.min(1, Math.abs(p.speed) / 840), p.boostTimer > 0);
  } else if (race.mode === MODE_TITLE) {
    race.time += dt;
  }
  particles.update(dt);
  renderer.draw(race, dt, particles);
  input.endFrame();
}

if (!shotMode) {
  renderer.snapTo(track.x[track.startIndex] + 260, track.y[track.startIndex] - 40, 0.5);
  requestAnimationFrame(frame);
}
