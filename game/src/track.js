// The circuit itself: a loop of road segments with curves, hills, roadside
// scenery, item-box rows and a couple of boost pads. Built once, read every frame.
//
// A segment is { index, curve, p1, p2, sprites, boxes, pad, colour } where p1/p2
// are the near/far edges { world:{x,y,z}, camera:{}, screen:{} } filled by render.

import { SEGMENT_LENGTH, RUMBLE_LENGTH, PALETTE, makeRng, easeIn, easeInOut } from './config.js';

const LENGTH = { none: 0, short: 12, medium: 24, long: 38 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 20, medium: 40, high: 60 };

// Roadside kinds the sprite painter knows how to draw.
const SCENERY = ['palm', 'palm', 'tree', 'warung', 'sign', 'lamp', 'rock', 'bush'];

export function buildTrack(seed = 20261222) {
  const rng = makeRng(seed);
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      boxes: [],
      pad: false,
      shortcut: false,
      colour: Math.floor(n / RUMBLE_LENGTH) % 2,
      fog: 0,
      clip: 0,
      looped: false,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  }

  const straight = (n) => addRoad(n, n, n, 0, 0);
  const hill = (n, h) => addRoad(n, n, n, 0, h);
  const curve = (n, c, h) => addRoad(n, n, n, c, h);
  const sCurves = () => {
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.medium);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, -HILL.medium);
  };

  // --- The lap, in order. Start/finish straight first so the grid sits on it.
  straight(LENGTH.long);                       // start straight (grid + gantry)
  curve(LENGTH.medium, CURVE.easy, HILL.low);  // turn 1, gentle right, climbing
  sCurves();                                   // rice-terrace esses
  curve(LENGTH.long, CURVE.medium, HILL.high); // volcano climb
  straight(LENGTH.short);
  curve(LENGTH.medium, -CURVE.hard, -HILL.low); // hairpin left, the drift corner
  hill(LENGTH.medium, -HILL.high);             // downhill plunge
  curve(LENGTH.long, CURVE.hard, HILL.none);   // fast right sweeper (boost pads)
  sCurves();
  curve(LENGTH.medium, -CURVE.medium, HILL.medium);
  straight(LENGTH.medium);
  curve(LENGTH.long, -CURVE.easy, -HILL.high); // descending left onto the straight
  straight(LENGTH.short);

  // Close the loop smoothly back to height zero.
  const closing = 22;
  const startHeight = segments[0].p1.world.y;
  for (let n = 0; n < closing; n++) {
    addSegment(0, easeInOut(lastY, startHeight, (n + 1) / closing));
  }

  const trackLength = segments.length * SEGMENT_LENGTH;

  // --- Scenery: palms and warungs crowd the straights, rocks guard the hairpin.
  for (let n = 10; n < segments.length; n += 2) {
    const seg = segments[n];
    const side = rng() < 0.5 ? -1 : 1;
    const kind = SCENERY[Math.floor(rng() * SCENERY.length)];
    seg.sprites.push({ kind, offset: side * (2.1 + rng() * 2.6), scale: 0.85 + rng() * 0.5 });
    if (rng() < 0.55) {
      seg.sprites.push({
        kind: rng() < 0.6 ? 'palm' : 'tree',
        offset: -side * (2.4 + rng() * 3.2),
        scale: 0.9 + rng() * 0.6,
      });
    }
    if (n % 92 === 0) seg.sprites.push({ kind: 'banner', offset: 0, scale: 1 });
  }
  // Start gantry and grandstand right at the line.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
  segments[6].sprites.push({ kind: 'stand', offset: -4.3, scale: 0.95 });
  segments[9].sprites.push({ kind: 'stand', offset: 4.3, scale: 0.95 });
  segments[12].sprites.push({ kind: 'warung', offset: -3.3, scale: 0.95 });

  // --- Item boxes: rows of four across the road, roughly every sixth of a lap.
  const boxRows = [0.06, 0.22, 0.38, 0.54, 0.7, 0.86];
  for (const frac of boxRows) {
    const seg = segments[Math.floor(frac * segments.length)];
    for (const x of [-0.66, -0.22, 0.22, 0.66]) {
      seg.boxes.push({ x, taken: 0 }); // taken = seconds until it respawns
    }
  }

  // --- Boost pads on the fast sweeper and the downhill: hit one, fly.
  for (const frac of [0.47, 0.475, 0.63, 0.645, 0.9]) {
    const seg = segments[Math.floor(frac * segments.length)];
    seg.pad = true;
  }

  // --- A dirt shortcut chord across the hairpin infield (segments flagged so
  // the renderer paints packed earth and physics skips the off-road penalty).
  const hairpin = Math.floor(0.34 * segments.length);
  for (let n = hairpin; n < hairpin + 14; n++) segments[n % segments.length].shortcut = true;

  return { segments, trackLength };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}

export function segmentIndexAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return (idx + n) % n;
}

// Wrap a position around the loop, keeping it in [0, trackLength).
export function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function percentRemaining(n, total) {
  return (n % total) / total;
}

// Signed shortest distance from a to b along the loop (positive = b ahead).
export function loopDistance(a, b, trackLength) {
  let d = (b - a) % trackLength;
  if (d > trackLength / 2) d -= trackLength;
  if (d < -trackLength / 2) d += trackLength;
  return d;
}

export function roadColours(seg) {
  const light = seg.colour === 0;
  return {
    grass: seg.shortcut ? '#b08954' : (light ? PALETTE.grassLight : PALETTE.grassDark),
    rumble: light ? PALETTE.kerbRed : PALETTE.kerbWhite,
    road: light ? PALETTE.roadLight : PALETTE.roadDark,
    lane: light ? PALETTE.lane : null,
  };
}

// Outline points for the HUD minimap, integrating the curve of every segment.
export function minimapOutline(track) {
  const pts = [];
  let x = 0;
  let y = 0;
  let heading = -Math.PI / 2;
  const step = 1;
  for (const seg of track.segments) {
    heading += seg.curve * 0.0011;
    x += Math.cos(heading) * step;
    y += Math.sin(heading) * step;
    pts.push({ x, y });
  }
  // Centre and scale into a unit box.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  // Normalise each axis on its own so the outline fills the minimap panel
  // even though the integrated heading only approximates the true loop.
  return pts.map((p) => ({
    x: 0.06 + ((p.x - minX) / Math.max(1, maxX - minX)) * 0.88,
    y: 0.06 + ((p.y - minY) / Math.max(1, maxY - minY)) * 0.88,
  }));
}
