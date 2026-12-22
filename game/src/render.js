// Pseudo-3D renderer: projects road segments from the camera, paints the
// sunset volcano backdrop with parallax, then draws scenery, item boxes,
// hazards, rival karts and finally the player's kart, far to near.

import {
  VIEW_W, VIEW_H, SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH,
  PLAYER_Z, DRAW_DISTANCE, FOG_DENSITY, PALETTE, clamp,
} from './config.js';
import { findSegment, percentRemaining, roadColours, loopDistance } from './track.js';
import { drawKart, drawScenery, drawItemBox, drawPeel, drawCoconut } from './sprites.js';

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(VIEW_W / 2 + (p.screen.scale * p.camera.x * VIEW_W) / 2);
  p.screen.y = Math.round(VIEW_H / 2 - (p.screen.scale * p.camera.y * VIEW_H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * VIEW_W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function fogAlpha(distance) {
  const d = distance / DRAW_DISTANCE;
  return clamp((d - 0.5) / 0.5, 0, 1) ** 1.6 * (FOG_DENSITY / 5);
}

export function drawBackground(ctx, state) {
  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun with a warm halo.
  const sunX = VIEW_W * 0.78 - state.skyOffset * 0.35;
  const sunY = VIEW_H * 0.2;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,243,196,0.95)');
  halo.addColorStop(0.25, 'rgba(255,214,140,0.55)');
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds (positions wrap with the sky parallax).
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + 90 - state.skyOffset * 0.5 - state.time * 4) % (VIEW_W + 320) + VIEW_W + 320) % (VIEW_W + 320) - 160;
    const cy = 46 + (i % 3) * 44 + Math.sin(i * 2.1) * 10;
    const s = 0.7 + (i % 4) * 0.22;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const horizon = VIEW_H * 0.52;

  // The volcano, centred-ish, sliding slowly against the curves.
  const vx = VIEW_W * 0.42 - state.skyOffset * 0.8;
  ctx.fillStyle = PALETTE.volcano;
  ctx.beginPath();
  ctx.moveTo(vx - 360, horizon + 6);
  ctx.lineTo(vx - 70, horizon - 235);
  ctx.lineTo(vx + 55, horizon - 235);
  ctx.lineTo(vx + 370, horizon + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(vx - 70, horizon - 235);
  ctx.lineTo(vx + 55, horizon - 235);
  ctx.lineTo(vx + 120, horizon - 150);
  ctx.lineTo(vx - 20, horizon - 150);
  ctx.closePath();
  ctx.fill();
  // A lazy smoke plume.
  ctx.fillStyle = 'rgba(240,240,245,0.55)';
  for (let i = 0; i < 5; i++) {
    const t = (state.time * 0.14 + i * 0.2) % 1;
    ctx.beginPath();
    ctx.ellipse(vx - 8 + t * 90, horizon - 245 - t * 70, 16 + t * 42, 10 + t * 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layered hills.
  drawHillLayer(ctx, horizon + 4, 64, PALETTE.hillsFar, state.skyOffset * 1.4, 0.011, 37);
  drawHillLayer(ctx, horizon + 10, 42, PALETTE.hillsNear, state.skyOffset * 2.6, 0.017, 91);
  // Rice-terrace bands at the horizon line.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#6db457' : PALETTE.terraces;
    ctx.fillRect(0, horizon + 8 + i * 7, VIEW_W, 7);
  }
}

function drawHillLayer(ctx, baseY, amp, color, offset, freq, phase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= VIEW_W; x += 16) {
    const y = baseY - amp * (0.55 + 0.45 * Math.sin((x + offset) * freq + phase))
      - amp * 0.3 * Math.sin((x + offset) * freq * 2.7 + phase * 2);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, baseY);
  ctx.closePath();
  ctx.fill();
}

function renderSegment(ctx, seg, x1, y1, w1, x2, y2, w2, isStart) {
  const c = roadColours(seg);
  const r1 = w1 / 7;
  const r2 = w2 / 7;
  const l1 = w1 / 36;
  const l2 = w2 / 36;

  ctx.fillStyle = c.grass;
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  // Terrace stripes on the grass for speed sensation.
  if (seg.colour === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y2, VIEW_W, Math.max(1, (y1 - y2) * 0.4));
  }
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, c.rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, c.rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, c.road);

  if (isStart) {
    // Chequered start/finish line.
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const fx1 = x1 - w1 + (2 * w1 * i) / cols;
      const fx2 = x1 - w1 + (2 * w1 * (i + 1)) / cols;
      const gx1 = x2 - w2 + (2 * w2 * i) / cols;
      const gx2 = x2 - w2 + (2 * w2 * (i + 1)) / cols;
      polygon(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, i % 2 ? '#f4f1e8' : PALETTE.startLine);
    }
  } else if (c.lane) {
    for (const laneX of [-0.36, 0.36]) {
      polygon(
        ctx,
        x1 + laneX * w1 - l1 / 2, y1, x1 + laneX * w1 + l1 / 2, y1,
        x2 + laneX * w2 + l2 / 2, y2, x2 + laneX * w2 - l2 / 2, y2,
        c.lane,
      );
    }
  }

  if (seg.pad) {
    // Glowing boost pad chevrons.
    const pw1 = w1 * 0.52;
    const pw2 = w2 * 0.52;
    const grad = ctx.createLinearGradient(0, y1, 0, y2);
    grad.addColorStop(0, 'rgba(255,183,3,0.95)');
    grad.addColorStop(1, 'rgba(230,57,70,0.85)');
    polygon(ctx, x1 - pw1, y1, x1 + pw1, y1, x2 + pw2, y2, x2 - pw2, y2, grad);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const my = (y1 + y2) / 2;
    const mw = (pw1 + pw2) / 2;
    ctx.beginPath();
    ctx.moveTo(x1 - mw * 0.7, my + (y1 - y2) * 0.18);
    ctx.lineTo((x1 + x2) / 2, my - (y1 - y2) * 0.3);
    ctx.lineTo(x1 + mw * 0.7, my + (y1 - y2) * 0.18);
    ctx.lineTo(x1 + mw * 0.7, my + (y1 - y2) * 0.34);
    ctx.lineTo((x1 + x2) / 2, my - (y1 - y2) * 0.08);
    ctx.lineTo(x1 - mw * 0.7, my + (y1 - y2) * 0.34);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderWorld(ctx, state) {
  const { track } = state;
  const baseSegment = findSegment(track, state.position);
  const basePercent = percentRemaining(state.position, SEGMENT_LENGTH);
  const playerSegment = findSegment(track, state.position + PLAYER_Z);
  const playerPercent = percentRemaining(state.position + PLAYER_Z, SEGMENT_LENGTH);
  const playerY = playerSegment.p1.world.y
    + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const maxy = VIEW_H;

  drawBackground(ctx, state);

  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  let clipY = maxy;

  // Project and paint the road near-to-far, remembering clip lines for sprites.
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = fogAlpha(n);
    seg.clip = clipY;
    const camZ = state.position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, state.playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ);
    project(seg.p2, state.playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= clipY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    renderSegment(
      ctx, seg,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
      seg.index === 3,
    );
    clipY = seg.p1.screen.y;
  }

  // Sprites, hazards and karts far-to-near so nearer ones overlap correctly.
  const drawList = [];
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    if (seg.hidden) continue;
    drawList.push({ kind: 'segment', seg, n });
  }
  for (const item of drawList) {
    const seg = item.seg;
    const scale = seg.p1.screen.scale;
    const destX = seg.p1.screen.x;
    const destY = seg.p1.screen.y;

    ctx.save();
    if (seg.clip < VIEW_H) {
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, seg.clip);
      ctx.clip();
    }

    for (const sprite of seg.sprites) {
      const isOverhead = sprite.kind === 'banner' || sprite.kind === 'gantry';
      // Widths are fractions of the road half-width on screen at this segment:
      // a palm is about half a road-half wide, a warung nearly a full one.
      const widthFactor = {
        palm: 0.52, tree: 0.55, bush: 0.42, rock: 0.44, lamp: 0.4,
        sign: 0.5, warung: 0.95, stand: 1.15,
      }[sprite.kind] || 0.5;
      const w = isOverhead
        ? seg.p1.screen.w * 2.15
        : seg.p1.screen.w * widthFactor * sprite.scale;
      const sx = destX + (scale * sprite.offset * ROAD_WIDTH * VIEW_W) / 2;
      if (sx < -w || sx > VIEW_W + w) continue;
      drawScenery(ctx, sprite.kind, sx, destY, Math.max(2, w), state.time);
    }

    // Item boxes still on the road.
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const bx = destX + (scale * box.x * ROAD_WIDTH * VIEW_W) / 2;
      const bw = seg.p1.screen.w * 0.21;
      if (bw > 3) drawItemBox(ctx, bx, destY, bw, state.time);
    }

    // Dropped peels and flying coconuts sitting on this segment.
    for (const peel of state.peels) {
      if (peel.segment !== seg.index) continue;
      const px = destX + (scale * peel.x * ROAD_WIDTH * VIEW_W) / 2;
      const pw = seg.p1.screen.w * 0.19;
      if (pw > 3) drawPeel(ctx, px, destY, pw);
    }
    for (const shot of state.projectiles) {
      if (shot.segment !== seg.index) continue;
      const px = destX + (scale * shot.x * ROAD_WIDTH * VIEW_W) / 2;
      const pw = seg.p1.screen.w * 0.21;
      if (pw > 3) drawCoconut(ctx, px, destY, pw, state.time);
    }

    // Rival karts whose nose is on this segment.
    for (const racer of state.racers) {
      if (racer.isPlayer || racer.segment !== seg.index) continue;
      const kx = destX + (scale * racer.x * ROAD_WIDTH * VIEW_W) / 2;
      const kw = seg.p1.screen.w * 0.31;
      if (kw < 4 || kx < -kw || kx > VIEW_W + kw) continue;
      drawKart(ctx, kx, destY, kw, racer.def, {
        steer: racer.steerVis,
        spin: racer.spinAngle,
        boost: racer.boostTime > 0,
        shield: racer.shieldTime > 0,
        name: kw > 52 ? racer.def.name : null,
        wheelSpin: racer.wheel,
        time: state.time,
      });
    }

    // Distance haze.
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(214,232,240,${(seg.fog * 0.55).toFixed(3)})`;
      ctx.fillRect(0, seg.p2.screen.y, VIEW_W, seg.p1.screen.y - seg.p2.screen.y);
    }
    ctx.restore();
  }

  drawPlayerKart(ctx, state, playerSegment);
  drawParticles(ctx, state);

  // Speed lines when boosting.
  if (state.boostTime > 0 && state.speed > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 2;
      const r0 = 330 + ((i * 67) % 120);
      const cx = VIEW_W / 2 + Math.cos(a) * r0;
      const cy = VIEW_H / 2 + Math.sin(a) * r0 * 0.62;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 64, cy + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPlayerKart(ctx, state, playerSegment) {
  const bounce = state.speed > 0 ? Math.sin(state.time * 31) * clamp(state.speedRatio, 0, 1) * 2.2 : 0;
  const offroadShake = state.offroad && state.speedRatio > 0.15
    ? Math.sin(state.time * 47) * 4 : 0;
  const kartW = 352;
  const kartX = VIEW_W / 2 + offroadShake;
  const kartY = VIEW_H - 26 + bounce;
  const uphill = (playerSegment.p2.world.y - playerSegment.p1.world.y) / SEGMENT_LENGTH;

  ctx.save();
  ctx.translate(kartX, kartY);
  ctx.rotate(clamp(-uphill * 0.12, -0.05, 0.05) + (state.drifting ? state.driftDir * 0.06 : 0));
  ctx.translate(-kartX, -kartY);
  drawKart(ctx, kartX, kartY, kartW, state.racers[0].def, {
    steer: state.steerVis,
    spin: state.spinAngle,
    boost: state.boostTime > 0,
    shield: state.shieldTime > 0,
    wheelSpin: state.wheel,
    time: state.time,
  });
  ctx.restore();

  // Drift sparks at the rear wheels, colour = charge tier.
  if (state.drifting && state.driftCharge > 0.08) {
    const tier = state.driftCharge > 1.5 ? '#ff70a6' : state.driftCharge > 0.75 ? '#4cc9f0' : '#ffd166';
    for (const side of [-1, 1]) {
      const sx = kartX + side * kartW * 0.42;
      const sy = kartY - 8;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.15 + Math.random() * 0.7) * (side > 0 ? 1 : -1) + (side > 0 ? 0 : Math.PI);
        const len = 26 + Math.random() * 52 * clamp(state.driftCharge, 0.3, 2);
        ctx.strokeStyle = tier;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * len, sy + Math.abs(Math.sin(a)) * len * 0.5);
        ctx.stroke();
      }
    }
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Helper for main: where is a world z relative to the camera, for hit tests.
export function relativeZ(state, z) {
  return loopDistance(state.position, z, state.track.trackLength);
}
