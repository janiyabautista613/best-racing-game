// Sunset Slipstream — configuration: the circuit, the cars, the hazards.
// One clear job: every number that defines the race lives here, so the rest
// of the game reads the track instead of inventing it.

export const GAME_NAME = 'Sunset Slipstream';
export const LAPS_TO_WIN = 3;
export const WORLD = { width: 2600, height: 1800 };

// The circuit: control points for a closed Catmull-Rom loop, driven
// clockwise. The start/finish straight runs along the bottom. The points are
// spaced so no corner turns more than the cars can steer: flowing sweepers,
// one tight hairpin on the right, one S through the top-left.
export const TRACK_POINTS = [
  [520, 1380],
  [900, 1380],
  [1600, 1380],
  [2200, 1350],
  [2400, 1150],
  [2380, 850],
  [2200, 620],
  [1800, 520],
  [1400, 560],
  [1150, 500],
  [950, 540],
  [880, 640],
  [800, 720],
  [700, 900],
  [560, 1080],
  [400, 1180],
  [360, 1300],
  [430, 1360],
];
export const TRACK_WIDTH = 150;
export const TRACK_HALF = TRACK_WIDTH / 2;
// How far past the asphalt a car may run before the wall stops it.
export const RUNOFF = 58;

// Speeds are px per second. 640 px/s reads as about 230 km/h on the HUD.
export const CAR = {
  length: 34,
  width: 18,
  accel: 430,
  brake: 760,
  reverseMax: 190,
  maxSpeed: 640,
  boostMax: 840,
  drag: 0.32,
  offTrackDrag: 1.5,
  turnRate: 3.0,
  handbrakeTurn: 1.55,
  grip: 8.5,
};

// The four drivers. The player is always the sunset-orange #7.
export const DRIVERS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', number: 7, skill: 1.0, player: true },
  { name: 'MARLOWE', color: '#19c2b8', dark: '#0d7d78', number: 12, skill: 0.985, ai: true },
  { name: 'VEX', color: '#8b5cf6', dark: '#5b21b6', number: 23, skill: 0.965, ai: true },
  { name: 'JUNO', color: '#a3e635', dark: '#4d7c0f', number: 41, skill: 0.94, ai: true },
];

// Boost pads: progress fraction along the lap, and a lateral offset in px.
export const BOOST_PADS = [
  { at: 0.1, offset: -30, length: 80 },
  { at: 0.1, offset: 30, length: 80 },
  { at: 0.44, offset: 0, length: 90 },
  { at: 0.70, offset: -25, length: 80 },
];

// Oil slicks: progress fraction, lateral offset, radius. All sit on straights,
// so they punish a careless line, never a corner entry.
export const OIL_SLICKS = [
  { at: 0.34, offset: 20, radius: 34 },
  { at: 0.63, offset: -15, radius: 32 },
  { at: 0.93, offset: 25, radius: 34 },
];

// Tyre stacks guarding the outside of the fast corners.
export const TYRE_STACKS = [
  { at: 0.27, offset: -95 },
  { at: 0.28, offset: -105 },
  { at: 0.56, offset: 100 },
  { at: 0.57, offset: 110 },
  { at: 0.84, offset: -100 },
  { at: 0.88, offset: 105 },
];

// Palette: a desert sunset — hot sand, purple dusk, asphalt, neon accents.
export const PALETTE = {
  sand: '#e8a35c',
  sandDark: '#d18a45',
  scrub: '#7a4a6e',
  asphalt: '#33313e',
  asphaltEdge: '#f5f0e6',
  asphaltCentre: '#ffd166',
  kerbA: '#ff5d5d',
  kerbB: '#f5f0e6',
  boost: '#22d3ee',
  oil: '#14121f',
  hud: '#fff7e6',
  hudDim: '#ffd9a0',
  panel: 'rgba(20, 12, 32, 0.72)',
  panelEdge: 'rgba(255, 209, 102, 0.55)',
};

// Small deterministic random helper: the whole game seeds from one number so
// a screenshot scene always renders the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
