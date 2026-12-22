// Sambal Circuit — shared constants, palette and the racer roster.
// Everything in the game is original: names, colours and artwork are invented here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEGMENT_LENGTH = 200;      // world units per road segment
export const RUMBLE_LENGTH = 3;         // segments per red/white kerb stripe
export const ROAD_WIDTH = 2100;         // half-width of the asphalt in world units
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;       // 1 / tan(fov/2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 190;       // segments drawn ahead of the camera
export const FOG_DENSITY = 4.2;
export const CENTRIFUGAL = 0.31;        // how hard curves push the kart outward
export const TOTAL_LAPS = 3;
export const MAX_SPEED = SEGMENT_LENGTH * 62;
export const OFFROAD_LIMIT = MAX_SPEED * 0.34;
export const BOOST_SPEED = MAX_SPEED * 1.42;

export const PALETTE = {
  skyTop: '#2b6cb0',
  skyMid: '#63b3d9',
  skyLow: '#fbd9a0',
  sun: '#fff3c4',
  volcano: '#5b4a68',
  volcanoSnow: '#e8e4f0',
  hillsFar: '#3e7d5a',
  hillsNear: '#2f6b45',
  grassLight: '#3f9142',
  grassDark: '#357a38',
  terraces: '#6db457',
  roadLight: '#5b6068',
  roadDark: '#51565f',
  kerbRed: '#d64541',
  kerbWhite: '#f4f1e8',
  lane: '#f7e8b0',
  startLine: '#22242a',
};

// The eight racers. The player is always index 0 ("Kamu" = you).
// skill: top-speed factor, nerve: how late they brake for curves,
// temper: how often they reach for an item.
export const RACERS = [
  { name: 'Kamu',   kart: '#e63946', suit: '#ffd166', helmet: '#f1fa8c', skill: 1.0,  nerve: 1.0,  temper: 0.5 },
  { name: 'Rara',   kart: '#4361ee', suit: '#caf0f8', helmet: '#ffffff', skill: 0.985, nerve: 0.92, temper: 0.7 },
  { name: 'Bimo',   kart: '#2a9d8f', suit: '#e9f5db', helmet: '#264653', skill: 0.978, nerve: 0.85, temper: 0.45 },
  { name: 'Sinta',  kart: '#f72585', suit: '#ffe5ec', helmet: '#7209b7', skill: 0.972, nerve: 0.97, temper: 0.8 },
  { name: 'Dimas',  kart: '#fb8500', suit: '#fff3e0', helmet: '#023047', skill: 0.966, nerve: 0.8,  temper: 0.55 },
  { name: 'Laras',  kart: '#8338ec', suit: '#e0aaff', helmet: '#ffea00', skill: 0.96,  nerve: 0.9,  temper: 0.65 },
  { name: 'Fajar',  kart: '#06d6a0', suit: '#073b4c', helmet: '#ffd166', skill: 0.954, nerve: 0.76, temper: 0.4 },
  { name: 'Intan',  kart: '#ffbe0b', suit: '#3a0ca3', helmet: '#e63946', skill: 0.948, nerve: 0.88, temper: 0.75 },
];

// Item table. `weight` is rolled against the player's current place:
// trailing racers draw the strong comeback items more often.
export const ITEMS = {
  cabai:   { label: 'Cabai Turbo',   short: 'CABAI',   color: '#e63946', blurb: 'Boost api 2 detik' },
  kelapa:  { label: 'Kelapa Lempar', short: 'KELAPA',  color: '#8a5a2b', blurb: 'Lempar ke depan, bikin spin' },
  pisang:  { label: 'Kulit Pisang',  short: 'PISANG',  color: '#ffd60a', blurb: 'Jatuhkan di belakang' },
  payung:  { label: 'Payung Baja',   short: 'PAYUNG',  color: '#4361ee', blurb: 'Tameng satu kali kena' },
  jamu:    { label: 'Jamu Kuat',     short: 'JAMU',    color: '#2a9d8f', blurb: 'Kebal + ngebut 3 detik' },
};

export function itemWeightsForPlace(place) {
  // place 1 = leading. Leaders get defence, trailers get comebacks.
  if (place <= 2) return { cabai: 2, kelapa: 3, pisang: 5, payung: 5, jamu: 0 };
  if (place <= 5) return { cabai: 5, kelapa: 5, pisang: 3, payung: 3, jamu: 1 };
  return { cabai: 7, kelapa: 5, pisang: 1, payung: 2, jamu: 4 };
}

export function rollItem(place, rand) {
  const weights = itemWeightsForPlace(place);
  let total = 0;
  for (const key of Object.keys(weights)) total += weights[key];
  let roll = rand() * total;
  for (const key of Object.keys(weights)) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return 'cabai';
}

// Small deterministic RNG so screenshot scenes and AI jitter are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half1 = (w1 * pct) / 2;
  const half2 = (w2 * pct) / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
};

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
