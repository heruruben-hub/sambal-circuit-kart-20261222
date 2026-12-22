// Sambal Circuit — race logic: grid start, countdown, player physics with
// drifting mini-turbos, seven AI rivals with rubber-banding, item boxes and
// five usable items, boost pads, a dirt shortcut, laps, places and results.
//
// Heru's standing approval for building entries like this one:
// "Okee cek secara berkala, kalau ada bounty baru langsung saja entry"

import {
  VIEW_W, VIEW_H, SEGMENT_LENGTH, MAX_SPEED, OFFROAD_LIMIT, BOOST_SPEED,
  CENTRIFUGAL, TOTAL_LAPS, RACERS, ITEMS, rollItem, makeRng, clamp,
} from './config.js';
import { buildTrack, findSegment, segmentIndexAt, increase, loopDistance, minimapOutline } from './track.js';
import { renderWorld } from './render.js';
import { drawHud, drawCountdown, drawTitle, drawResults, drawPaused } from './hud.js';
import { Input } from './input.js';
import { SoundBox } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBox();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 20261222);

const track = buildTrack(seed);
const START_Z = 3 * SEGMENT_LENGTH; // chequered line segment

const state = {
  track,
  minimap: minimapOutline(track),
  mode: 'title', // title | countdown | race | results
  paused: false,
  time: 0,
  raceTime: 0,
  countdown: 0,
  position: 0,
  playerX: 0,
  speed: 0,
  speedRatio: 0,
  steerVis: 0,
  wheel: 0,
  offroad: false,
  drifting: false,
  driftDir: 0,
  driftCharge: 0,
  boostTime: 0,
  shieldTime: 0,
  spinTime: 0,
  spinAngle: 0,
  itemRolling: 0,
  pendingItem: null,
  banner: '',
  bannerColor: '#ffd166',
  bannerTime: 0,
  toast: '',
  toastTime: 0,
  bestLap: Infinity,
  lapStart: 0,
  skyOffset: 0,
  racers: [],
  projectiles: [],
  peels: [],
  particles: [],
  rng: makeRng(seed ^ 0x9e3779b9),
  autoDrive: false,
  padCooldown: 0,
  finishedAt: 0,
};

function makeRacers() {
  // Grid slots: two columns, player starts 6th so the whole field is in view.
  const order = [1, 3, 2, 4, 6, 0, 5, 7]; // racer index per slot
  const racers = RACERS.map((def, i) => ({
    def,
    index: i,
    isPlayer: i === 0,
    z: 0, x: 0, speed: 0, progress: 0, lap: 1, place: i + 1,
    segment: 0, steerVis: 0, wheel: 0,
    spinTime: 0, spinAngle: 0, boostTime: 0, shieldTime: 0, invulnTime: 0,
    item: null, itemTimer: 0, finished: false, finishTime: 0,
    targetX: 0, thinkTimer: state.rng() * 2, wobble: state.rng() * Math.PI * 2,
  }));
  order.forEach((racerIndex, slot) => {
    const racer = racers[racerIndex];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const behind = 800 + row * 1180 + col * 300;
    racer.progress = -behind;
    racer.z = increase(START_Z, -behind, track.trackLength);
    racer.x = col === 0 ? -0.44 : 0.44;
    racer.targetX = racer.x;
    racer.segment = segmentIndexAt(track, racer.z);
  });
  return racers;
}

function resetRace() {
  state.rng = makeRng(seed ^ 0x9e3779b9);
  state.racers = makeRacers();
  state.projectiles = [];
  state.peels = [];
  state.particles = [];
  state.raceTime = 0;
  state.bestLap = Infinity;
  state.lapStart = 0;
  state.itemRolling = 0;
  state.pendingItem = null;
  state.bannerTime = 0;
  state.toastTime = 0;
  state.boostTime = 0;
  state.shieldTime = 0;
  state.spinTime = 0;
  state.spinAngle = 0;
  state.drifting = false;
  state.driftCharge = 0;
  state.padCooldown = 0;
  for (const seg of track.segments) for (const box of seg.boxes) box.taken = 0;
  syncPlayerFromRacer();
  updatePlaces();
}

function syncPlayerFromRacer() {
  const player = state.racers[0];
  state.position = increase(player.z, -460, track.trackLength);
  state.playerX = player.x;
  state.speed = player.speed;
  state.speedRatio = player.speed / MAX_SPEED;
}

function setBanner(text, color = '#ffd166', seconds = 2.2) {
  state.banner = text;
  state.bannerColor = color;
  state.bannerTime = seconds;
}

function setToast(text, seconds = 2.4) {
  state.toast = text;
  state.toastTime = seconds;
}

function spawnParticles(x, y, count, colors, spread = 260, up = 220) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (state.rng() - 0.5) * spread * 2,
      vy: -state.rng() * up,
      life: 0.7 + state.rng() * 0.9,
      maxLife: 1.4,
      size: 2.5 + state.rng() * 4.5,
      color: colors[Math.floor(state.rng() * colors.length)],
    });
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function updatePlaces() {
  const ordered = [...state.racers].sort((a, b) => b.progress - a.progress);
  ordered.forEach((racer, i) => { racer.place = i + 1; });
}

function applyHit(racer, source) {
  if (racer.finished) return;
  if (racer.shieldTime > 0) {
    racer.shieldTime = 0;
    racer.invulnTime = 1.6;
    if (racer.isPlayer) {
      state.shieldTime = 0;
      sound.shieldBreak();
      setToast('Payung Baja menahan serangan!');
    }
    return;
  }
  if (racer.invulnTime > 0 || racer.spinTime > 0) return;
  racer.spinTime = 1.15;
  racer.speed *= 0.22;
  racer.boostTime = 0;
  if (racer.isPlayer) {
    state.spinTime = racer.spinTime;
    state.boostTime = 0;
    sound.spin();
    setBanner(source === 'pisang' ? 'KEPELESAT PISANG!' : 'KENA KELAPA!', '#ff8fab', 1.6);
  }
}

function useItem(racer) {
  const item = racer.item;
  if (!item || racer.spinTime > 0) return;
  racer.item = null;
  if (item === 'cabai') {
    racer.boostTime = Math.max(racer.boostTime, 2.0);
    if (racer.isPlayer) { state.boostTime = racer.boostTime; sound.boost(); setToast('Cabai Turbo! 🔥'); }
  } else if (item === 'jamu') {
    racer.boostTime = Math.max(racer.boostTime, 3.0);
    racer.invulnTime = Math.max(racer.invulnTime, 3.0);
    if (racer.isPlayer) { state.boostTime = racer.boostTime; sound.boost(); setToast('Jamu Kuat — kebal dan ngebut!'); }
  } else if (item === 'payung') {
    racer.shieldTime = 12;
    if (racer.isPlayer) { state.shieldTime = 12; sound.useItem(); setToast('Payung Baja aktif'); }
  } else if (item === 'kelapa') {
    state.projectiles.push({
      z: increase(racer.z, 700, track.trackLength),
      progress: racer.progress + 700,
      x: racer.x,
      owner: racer.index,
      life: 4.5,
      segment: segmentIndexAt(track, increase(racer.z, 700, track.trackLength)),
    });
    if (racer.isPlayer) { sound.useItem(); setToast('Kelapa meluncur!'); }
  } else if (item === 'pisang') {
    const z = increase(racer.z, -650, track.trackLength);
    state.peels.push({ z, x: racer.x, owner: racer.index, age: 0, segment: segmentIndexAt(track, z) });
    if (racer.isPlayer) { sound.useItem(); setToast('Kulit pisang dijatuhkan'); }
  }
}

function grantItem(racer) {
  const item = rollItem(racer.place, state.rng);
  if (racer.isPlayer) {
    state.pendingItem = item;
    state.itemRolling = 0.85;
  } else {
    racer.item = item;
    racer.itemTimer = 1.2 + state.rng() * (4.5 - racer.def.temper * 2.4);
  }
}

function checkItemBoxes(racer, segment) {
  if (racer.item || (racer.isPlayer && state.itemRolling > 0)) return;
  for (const box of segment.boxes) {
    if (box.taken <= 0 && Math.abs(racer.x - box.x) < 0.4) {
      box.taken = 6;
      grantItem(racer);
      if (racer.isPlayer) sound.pickup();
      return;
    }
  }
}

function updateHazards(dt) {
  for (const seg of track.segments) {
    for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
  }
  // Flying coconuts.
  for (const shot of state.projectiles) {
    shot.life -= dt;
    const dz = MAX_SPEED * 1.28 * dt;
    shot.z = increase(shot.z, dz, track.trackLength);
    shot.progress += dz;
    shot.segment = segmentIndexAt(track, shot.z);
    for (const racer of state.racers) {
      if (racer.index === shot.owner || racer.finished) continue;
      if (Math.abs(loopDistance(shot.z, racer.z, track.trackLength)) < 420
        && Math.abs(shot.x - racer.x) < 0.42) {
        applyHit(racer, 'kelapa');
        shot.life = 0;
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((s) => s.life > 0);
  // Dropped peels.
  for (const peel of state.peels) {
    peel.age += dt;
    for (const racer of state.racers) {
      if (racer.finished) continue;
      if (peel.age < 0.6 && racer.index === peel.owner) continue;
      if (Math.abs(loopDistance(peel.z, racer.z, track.trackLength)) < 380
        && Math.abs(peel.x - racer.x) < 0.4) {
        applyHit(racer, 'pisang');
        peel.age = 999;
        break;
      }
    }
  }
  state.peels = state.peels.filter((p) => p.age < 30);
}

function curveAhead(z, segmentsAhead) {
  let worst = 0;
  const base = segmentIndexAt(track, z);
  for (let i = 4; i < segmentsAhead; i++) {
    const seg = track.segments[(base + i) % track.segments.length];
    if (Math.abs(seg.curve) > Math.abs(worst)) worst = seg.curve;
  }
  return worst;
}

function updateAi(racer, dt) {
  const player = state.racers[0];
  const curve = curveAhead(racer.z, 26);
  let target = MAX_SPEED * racer.def.skill;
  // Brake for hard corners, braver racers brake less.
  const curveLoad = Math.abs(curve);
  if (curveLoad > 3.4) target *= 1 - (curveLoad - 3.4) * 0.055 * (1.25 - racer.def.nerve);
  // Rubber-banding keeps the pack honest but catchable.
  const gap = racer.progress - player.progress;
  if (gap < -7000) target *= 1.055;
  else if (gap > 7000) target *= 0.945;
  if (racer.boostTime > 0) target = BOOST_SPEED * 0.98;
  if (racer.spinTime > 0) target = MAX_SPEED * 0.12;
  if (racer.finished) target = MAX_SPEED * 0.55;

  const accel = target > racer.speed ? MAX_SPEED * 0.34 : MAX_SPEED * 0.85;
  racer.speed += clamp(target - racer.speed, -accel * dt, accel * dt);

  // Steering: pick a lane, lean into the racing line, dodge peels.
  racer.thinkTimer -= dt;
  if (racer.thinkTimer <= 0) {
    racer.thinkTimer = 1.4 + state.rng() * 2.2;
    racer.targetX = clamp(-curve * 0.13 + (state.rng() - 0.5) * 0.9, -0.78, 0.78);
  }
  for (const peel of state.peels) {
    const ahead = loopDistance(racer.z, peel.z, track.trackLength);
    if (ahead > 300 && ahead < 2600 && Math.abs(peel.x - racer.x) < 0.45) {
      racer.targetX = clamp(peel.x + (racer.x >= peel.x ? 0.75 : -0.75), -0.85, 0.85);
    }
  }
  const steerRate = 1.5 * dt * clamp(racer.speed / MAX_SPEED, 0.2, 1);
  const before = racer.x;
  racer.x += clamp(racer.targetX - racer.x, -steerRate, steerRate);
  racer.steerVis = clamp((racer.x - before) / Math.max(dt, 0.001) * 0.6, -1, 1);
  racer.x = clamp(racer.x, -1.05, 1.05);

  if (racer.item && state.mode === 'race') {
    racer.itemTimer -= dt;
    if (racer.itemTimer <= 0) useItem(racer);
  }
}

function updatePlayer(dt) {
  const player = state.racers[0];
  const segment = findSegment(track, player.z);
  const speedRatio = player.speed / MAX_SPEED;

  let steer = 0;
  let accelerate = false;
  let brake = false;
  let wantDrift = false;
  if (state.autoDrive) {
    const curve = curveAhead(player.z, 24);
    const targetX = clamp(-curve * 0.14, -0.7, 0.7);
    steer = clamp((targetX - player.x) * 2.2, -1, 1);
    accelerate = true;
    wantDrift = Math.abs(curve) > 4.2 && speedRatio > 0.55;
    if (player.item && state.rng() < dt * 0.25) useItem(player);
  } else {
    steer = input.steer();
    accelerate = input.up || (input.mouseDown && Math.abs(input.mouseSteer) < 0.92);
    brake = input.down;
    wantDrift = input.drift;
    if (input.justPressed(' ', 'mouse') && player.item) useItem(player);
  }
  state.steerVis = steer;
  player.steerVis = steer;

  // Drift state machine: hold Shift + steer to charge, release for the turbo.
  if (!state.drifting && wantDrift && steer !== 0 && speedRatio > 0.42 && player.spinTime <= 0) {
    state.drifting = true;
    state.driftDir = Math.sign(steer);
    state.driftCharge = 0;
  }
  if (state.drifting) {
    if (!wantDrift || speedRatio < 0.3 || player.spinTime > 0) {
      if (state.driftCharge > 1.5) {
        player.boostTime = Math.max(player.boostTime, 1.7);
        setToast('PINK MINI-TURBO! 💨');
        sound.boost();
      } else if (state.driftCharge > 0.75) {
        player.boostTime = Math.max(player.boostTime, 1.05);
        setToast('Blue mini-turbo!');
        sound.boost();
      }
      state.drifting = false;
      state.driftCharge = 0;
    } else {
      state.driftCharge += dt * (1 + Math.abs(segment.curve) * 0.06);
      steer = state.driftDir * 0.85 + steer * 0.45;
    }
  }

  const dx = dt * 2.35 * clamp(speedRatio, 0, 1.25);
  if (player.spinTime <= 0) {
    player.x += steer * dx * (state.drifting ? 1.3 : 1);
    player.x -= dx * speedRatio * segment.curve * CENTRIFUGAL;
  }
  player.x = clamp(player.x, -2.4, 2.4);
  state.offroad = Math.abs(player.x) > 1 && !segment.shortcut;

  // Longitudinal physics.
  let target = 0;
  if (player.boostTime > 0) target = BOOST_SPEED;
  else if (accelerate) target = MAX_SPEED;
  if (brake) target = MAX_SPEED * 0.18;
  if (player.spinTime > 0) target = MAX_SPEED * 0.1;
  if (state.offroad && player.boostTime <= 0) target = Math.min(target, OFFROAD_LIMIT);
  const rate = target > player.speed
    ? MAX_SPEED * (player.boostTime > 0 ? 0.85 : 0.42)
    : MAX_SPEED * (brake ? 1.15 : 0.5);
  player.speed += clamp(target - player.speed, -rate * dt, rate * dt);
  if (state.offroad && player.speed > OFFROAD_LIMIT && state.rng() < dt * 22) {
    spawnParticles(VIEW_W / 2 + (state.rng() - 0.5) * 260, VIEW_H - 40, 2, ['#8a6b42', '#6db457', '#b08954'], 150, 130);
  }

  // Boost pads.
  state.padCooldown -= dt;
  if (segment.pad && Math.abs(player.x) < 0.58 && state.padCooldown <= 0 && player.spinTime <= 0) {
    player.boostTime = Math.max(player.boostTime, 1.25);
    state.padCooldown = 2.5;
    sound.boost();
    setToast('Boost pad! 🚀');
    spawnParticles(VIEW_W / 2, VIEW_H - 90, 16, ['#ffb703', '#ffffff', '#4cc9f0'], 320, 260);
  }

  state.boostTime = player.boostTime;
  state.shieldTime = player.shieldTime;
  state.spinTime = player.spinTime;
}

function advanceRacer(racer, dt) {
  const dz = racer.speed * dt;
  const prevSegment = racer.segment;
  racer.z = increase(racer.z, dz, track.trackLength);
  racer.progress += dz;
  racer.segment = segmentIndexAt(track, racer.z);
  racer.wheel += dt * (racer.speed / MAX_SPEED) * 22;
  if (racer.spinTime > 0) {
    racer.spinTime -= dt;
    racer.spinAngle += dt * 11;
    if (racer.spinTime <= 0) racer.spinAngle = 0;
  }
  racer.boostTime = Math.max(0, racer.boostTime - dt);
  racer.shieldTime = Math.max(0, racer.shieldTime - dt);
  racer.invulnTime = Math.max(0, racer.invulnTime - dt);

  if (racer.segment !== prevSegment) {
    checkItemBoxes(racer, track.segments[racer.segment]);
  }

  const newLap = racer.progress < 0 ? 1 : Math.floor(racer.progress / track.trackLength) + 1;
  if (newLap > racer.lap && !racer.finished) {
    racer.lap = newLap;
    if (racer.isPlayer && state.mode === 'race') {
      const lapTime = state.raceTime - state.lapStart;
      if (state.lapStart > 0 && lapTime > 5) state.bestLap = Math.min(state.bestLap, lapTime);
      state.lapStart = state.raceTime;
      if (newLap === TOTAL_LAPS) {
        setBanner('FINAL LAP!', '#ff8fab', 2.6);
        sound.lap(false);
      } else if (newLap <= TOTAL_LAPS) {
        setBanner(`LAP ${newLap}/${TOTAL_LAPS}`, '#8be9c9', 2.2);
        sound.lap(false);
      }
    }
  }
  if (!racer.finished && racer.progress >= TOTAL_LAPS * track.trackLength) {
    racer.finished = true;
    racer.finishTime = state.raceTime;
    if (racer.isPlayer && state.mode === 'race') finishRace();
  }
}

function kartCollisions() {
  for (let i = 0; i < state.racers.length; i++) {
    for (let j = i + 1; j < state.racers.length; j++) {
      const a = state.racers[i];
      const b = state.racers[j];
      const dz = loopDistance(a.z, b.z, track.trackLength);
      if (Math.abs(dz) < 430 && Math.abs(a.x - b.x) < 0.44) {
        const push = (0.44 - Math.abs(a.x - b.x)) * 0.5 * (a.x >= b.x ? 1 : -1);
        a.x = clamp(a.x + push, -1.6, 1.6);
        b.x = clamp(b.x - push, -1.6, 1.6);
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        if (faster.speed - slower.speed > MAX_SPEED * 0.18) {
          faster.speed = slower.speed + MAX_SPEED * 0.1;
          if (a.isPlayer || b.isPlayer) sound.bump();
        }
      }
    }
  }
}

function finishRace() {
  state.mode = 'results';
  state.finishedAt = state.time;
  updatePlaces();
  sound.fanfare();
  spawnParticles(VIEW_W / 2, 240, 90, ['#e63946', '#ffd166', '#4cc9f0', '#2ee66b', '#f72585'], 520, 420);
}

function updateRace(dt) {
  state.raceTime += dt;
  updatePlayer(dt);
  for (const racer of state.racers) {
    if (!racer.isPlayer) updateAi(racer, dt);
  }
  for (const racer of state.racers) advanceRacer(racer, dt);
  kartCollisions();
  updateHazards(dt);
  updatePlaces();
  syncPlayerFromRacer();
  state.skyOffset += findSegment(track, state.racers[0].z).curve
    * (state.speed / MAX_SPEED) * dt * 26;
  if (state.itemRolling > 0) {
    state.itemRolling -= dt;
    if (state.itemRolling <= 0 && state.pendingItem) {
      state.racers[0].item = state.pendingItem;
      const item = ITEMS[state.pendingItem];
      setToast(`${item.label} — ${item.blurb} [Space]`);
      state.pendingItem = null;
    }
  }
}

function update(dt) {
  state.time += dt;
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  state.toastTime = Math.max(0, state.toastTime - dt);
  updateParticles(dt);

  if (input.justPressed('m')) {
    const muted = sound.toggleMute();
    setToast(muted ? 'Sound off' : 'Sound on');
  }

  if (state.mode === 'title') {
    // Gentle sway behind the grid while the title floats over it.
    const player = state.racers[0];
    state.position = increase(player.z, -560 + Math.sin(state.time * 0.5) * 60, track.trackLength);
    state.playerX = Math.sin(state.time * 0.35) * 0.12;
    state.speed = 0;
    state.speedRatio = 0;
    if (input.justPressed('enter', ' ', 'mouse')) startCountdown();
  } else if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 0) sound.beep(after === 0);
    for (const racer of state.racers) racer.wheel += dt * 3;
    syncPlayerFromRacer();
    if (state.countdown <= 0) {
      state.mode = 'race';
      state.raceTime = 0;
      state.lapStart = 0;
      setBanner('GO!', '#2ee66b', 1.1);
      if (input.up || state.autoDrive) {
        state.racers[0].boostTime = 0.85; // rocket start for holding accelerate
        state.boostTime = 0.85;
      }
    }
  } else if (state.mode === 'race') {
    if (input.justPressed('p')) state.paused = !state.paused;
    if (input.justPressed('r')) { resetRace(); startCountdown(); }
    if (!state.paused) updateRace(dt);
  } else if (state.mode === 'results') {
    // Rivals keep rolling so their finish times fill in.
    for (const racer of state.racers) {
      if (!racer.isPlayer) updateAi(racer, dt);
      else racer.speed += clamp(MAX_SPEED * 0.4 - racer.speed, -MAX_SPEED * dt, MAX_SPEED * dt);
    }
    for (const racer of state.racers) advanceRacer(racer, dt);
    updateHazards(dt);
    updatePlaces();
    syncPlayerFromRacer();
    if (state.rng() < dt * 2.2) {
      spawnParticles(VIEW_W * (0.2 + state.rng() * 0.6), 180, 14,
        ['#e63946', '#ffd166', '#4cc9f0', '#2ee66b'], 300, 300);
    }
    if (input.justPressed('enter', ' ', 'mouse') && state.time - state.finishedAt > 1.2) {
      resetRace();
      startCountdown();
    }
  }

  sound.setEngine(state.speedRatio, state.mode === 'race' && !state.paused);
  sound.updateMusic(dt, state.mode === 'race' && !state.paused);
  input.endFrame();
}

function startCountdown() {
  sound.unlock();
  state.mode = 'countdown';
  state.countdown = 3.4;
  state.paused = false;
  sound.beep(false);
}

function draw() {
  renderWorld(ctx, state);
  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    if (state.mode === 'results') drawResults(ctx, state);
    if (state.paused) drawPaused(ctx);
  }
}

// --- Screenshot staging: deterministic scenes rendered by the game itself.
function stageShot(kind) {
  resetRace();
  state.autoDrive = true;
  if (kind === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.45;
    state.time = 1.2;
    syncPlayerFromRacer();
    state.playerX = 0; // centre the camera so both grid columns show
    return;
  }
  state.mode = 'race';
  state.racers[0].boostTime = 0.85;
  const seconds = kind === 'drift' ? 16 : kind === 'finish' ? 80 : 24;
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    state.time += 1 / 60;
    state.bannerTime = Math.max(0, state.bannerTime - 1 / 60);
    state.toastTime = Math.max(0, state.toastTime - 1 / 60);
    updateParticles(1 / 60);
    if (state.mode === 'race') updateRace(1 / 60);
    else break;
  }
  const player = state.racers[0];
  if (kind === 'race') {
    // Mid-race action on lap 2: item boxes dead ahead, a coconut in hand,
    // three rivals in frame and the lap banner up.
    const boxSeg = track.segments.findIndex((seg, i) => seg.boxes.length > 0 && i > track.segments.length * 0.4);
    const rowZ = boxSeg * SEGMENT_LENGTH;
    player.z = increase(rowZ, -2700, track.trackLength);
    player.segment = segmentIndexAt(track, player.z);
    player.progress = track.trackLength + rowZ - 2700;
    player.lap = 2;
    player.x = -0.15;
    player.speed = MAX_SPEED * 0.94;
    player.item = 'kelapa';
    player.shieldTime = 0;
    state.shieldTime = 0;
    state.itemRolling = 0;
    state.raceTime = 41.26;
    state.bestLap = 29.84;
    for (const seg of track.segments) for (const box of seg.boxes) box.taken = 0;
    setBanner('LAP 2/3 — KEJAR!', '#8be9c9', 3);
    setToast('Ambil ? box — Kelapa Lempar siap [Space]', 3);
    ensureRivalsAhead([3800, 5300, 7100]);
    syncPlayerFromRacer();
  } else if (kind === 'drift') {
    // Park the player on the hairpin, mid-drift with a pink charge.
    let best = 0;
    let bestCurve = 0;
    track.segments.forEach((seg, i) => {
      if (seg.curve < bestCurve) { bestCurve = seg.curve; best = i; }
    });
    player.z = best * SEGMENT_LENGTH;
    player.segment = best;
    player.x = 0.35;
    player.speed = MAX_SPEED * 0.82;
    player.item = 'cabai';
    player.shieldTime = 0;
    state.shieldTime = 0;
    state.bestLap = 29.84;
    state.drifting = true;
    state.driftDir = -1;
    state.driftCharge = 1.8;
    state.steerVis = -0.9;
    setBanner('DRIFT! Lepas SHIFT = PINK TURBO', '#ff70a6', 3);
    setToast('Percikan pink = mini-turbo terbesar', 3);
    ensureRivalsAhead([1700, 3000]);
    syncPlayerFromRacer();
  } else if (kind === 'finish') {
    // Cross the line first: results over the start straight.
    player.progress = TOTAL_LAPS * track.trackLength + 400;
    player.z = increase(START_Z, 900, track.trackLength);
    player.segment = segmentIndexAt(track, player.z);
    player.x = 0;
    player.speed = MAX_SPEED * 0.5;
    player.finished = true;
    player.lap = TOTAL_LAPS;
    player.item = null;
    state.raceTime = 92.47;
    player.finishTime = 92.47;
    state.bestLap = 29.84;
    state.racers.forEach((racer, i) => {
      if (racer.isPlayer) return;
      racer.progress = player.progress - 2600 - i * 3400;
      racer.z = increase(player.z, -1800 - i * 1500, track.trackLength);
      racer.segment = segmentIndexAt(track, racer.z);
      racer.finished = i < 4;
      racer.finishTime = racer.finished ? player.finishTime + 1.8 + i * 2.3 : 0;
    });
    state.mode = 'results';
    state.bannerTime = 0;
    state.toastTime = 0;
    state.finishedAt = state.time - 5;
    updatePlaces();
    spawnParticles(VIEW_W / 2, 220, 80, ['#e63946', '#ffd166', '#4cc9f0', '#2ee66b', '#f72585'], 520, 420);
    for (let i = 0; i < 26; i++) updateParticles(1 / 60);
    syncPlayerFromRacer();
  }
  updatePlaces();
  syncPlayerFromRacer();
}

function ensureRivalsAhead(offsets) {
  const player = state.racers[0];
  const rivals = state.racers.filter((r) => !r.isPlayer)
    .sort((a, b) => Math.abs(a.progress - player.progress) - Math.abs(b.progress - player.progress));
  offsets.forEach((offset, i) => {
    const racer = rivals[i];
    if (!racer) return;
    racer.progress = player.progress + offset;
    racer.z = increase(player.z, offset, track.trackLength);
    racer.x = [-0.42, 0.3, -0.05][i % 3];
    racer.segment = segmentIndexAt(track, racer.z);
    racer.speed = MAX_SPEED * 0.9;
    racer.spinTime = 0;
    racer.spinAngle = 0;
  });
}

resetRace();
if (shotMode) {
  document.body.classList.add('shot');
  stageShot(shotMode);
  draw();
  document.title = 'Sambal Circuit — shot ready';
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  canvas.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  window.addEventListener('keydown', () => sound.unlock(), { once: true });
}
