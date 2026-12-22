// Heads-up display and full-screen states: position, lap counter, race clock,
// item slot, speedometer, minimap with live dots, countdown, title, results.

import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, formatTime, ordinal, clamp } from './config.js';
import { drawItemGlyph, rr } from './sprites.js';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(13,20,30,${alpha})`;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state) {
  const player = state.racers[0];

  // Position + lap, top-left.
  panel(ctx, 22, 20, 252, 104);
  text(ctx, ordinal(player.place), 44, 62, 58, player.place === 1 ? '#ffd166' : '#ffffff');
  text(ctx, `of ${state.racers.length}`, 150, 76, 22, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 44, 106, 24, '#8be9c9');

  // Race clock + best lap, top-centre.
  panel(ctx, VIEW_W / 2 - 130, 20, 260, 74);
  text(ctx, formatTime(state.raceTime), VIEW_W / 2, 48, 36, '#ffffff', 'center');
  text(ctx, `best ${formatTime(state.bestLap)}`, VIEW_W / 2, 78, 17, 'rgba(255,255,255,0.72)', 'center', 600);

  // Item slot, top-right.
  panel(ctx, VIEW_W - 196, 20, 174, 104);
  text(ctx, 'ITEM  [Space]', VIEW_W - 109, 40, 15, 'rgba(255,255,255,0.7)', 'center', 700);
  if (state.itemRolling > 0) {
    const keys = Object.keys(ITEMS);
    const flash = keys[Math.floor(state.time * 14) % keys.length];
    drawItemGlyph(ctx, flash, VIEW_W - 109, 82, 52);
  } else if (player.item) {
    const item = ITEMS[player.item];
    ctx.save();
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 18;
    drawItemGlyph(ctx, player.item, VIEW_W - 109, 80, 56);
    ctx.restore();
    text(ctx, item.label, VIEW_W - 109, 112, 16, '#ffd166', 'center');
  } else {
    text(ctx, '— empty —', VIEW_W - 109, 82, 19, 'rgba(255,255,255,0.45)', 'center', 600);
  }

  // Speedometer, bottom-right, with a boost-tinted arc.
  const kmh = Math.round(state.speedRatio * 148);
  panel(ctx, VIEW_W - 216, VIEW_H - 118, 194, 96);
  const cx = VIEW_W - 168;
  const cy = VIEW_H - 62;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.strokeStyle = state.boostTime > 0 ? '#ffb703' : '#4cc9f0';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(state.speedRatio / 1.45, 0, 1)));
  ctx.stroke();
  text(ctx, String(kmh), cx, cy - 2, 30, '#ffffff', 'center');
  text(ctx, 'km/h', cx, cy + 20, 13, 'rgba(255,255,255,0.65)', 'center', 600);
  if (state.drifting) {
    const tier = state.driftCharge > 1.5 ? 'PINK TURBO!' : state.driftCharge > 0.75 ? 'BLUE TURBO' : 'drifting…';
    text(ctx, tier, VIEW_W - 62, VIEW_H - 62, 16, state.driftCharge > 0.75 ? '#4cc9f0' : '#ffd166', 'center');
  } else if (state.boostTime > 0) {
    text(ctx, 'BOOST!', VIEW_W - 62, VIEW_H - 62, 18, '#ffb703', 'center');
  }

  drawMinimap(ctx, state);
  drawStandings(ctx, state);

  // Centre banner messages (lap calls, item toasts, warnings).
  if (state.banner && state.bannerTime > 0) {
    const a = clamp(state.bannerTime, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '900 30px system-ui, sans-serif';
    const w = Math.max(340, ctx.measureText(state.banner).width + 90);
    panel(ctx, VIEW_W / 2 - w / 2, 128, w, 58, 0.62);
    text(ctx, state.banner, VIEW_W / 2, 158, 30, state.bannerColor || '#ffd166', 'center', 900);
    ctx.restore();
  }
  if (state.toast && state.toastTime > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(state.toastTime, 0, 1);
    panel(ctx, VIEW_W / 2 - 210, VIEW_H - 176, 420, 44, 0.55);
    text(ctx, state.toast, VIEW_W / 2, VIEW_H - 154, 19, '#ffffff', 'center', 700);
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const size = 168;
  const x0 = 26;
  const y0 = VIEW_H - size - 26;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16, 0.48);
  const pts = state.minimap;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x0 + p.x * size;
    const py = y0 + p.y * size;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,57,70,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start tick.
  const s = pts[3];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x0 + s.x * size - 5, y0 + s.y * size - 2, 10, 4);
  // Racer dots, player last and ringed.
  const sorted = [...state.racers].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const racer of sorted) {
    const idx = ((racer.segment % pts.length) + pts.length) % pts.length;
    const p = pts[idx];
    ctx.fillStyle = racer.def.kart;
    ctx.beginPath();
    ctx.arc(x0 + p.x * size, y0 + p.y * size, racer.isPlayer ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (racer.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
}

function drawStandings(ctx, state) {
  // Compact live order under the position panel.
  const x = 22;
  const y = 136;
  panel(ctx, x, y, 196, 26 + state.racers.length * 24, 0.42);
  text(ctx, 'STANDINGS', x + 14, y + 16, 13, 'rgba(255,255,255,0.65)', 'left', 700);
  const ordered = [...state.racers].sort((a, b) => a.place - b.place);
  ordered.forEach((racer, i) => {
    const ry = y + 40 + i * 24;
    ctx.fillStyle = racer.def.kart;
    ctx.beginPath();
    ctx.arc(x + 20, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    const label = `${racer.place}. ${racer.def.name}${racer.finished ? '  🏁' : ''}`;
    text(ctx, label, x + 36, ry, 16, racer.isPlayer ? '#ffd166' : '#ffffff', 'left', racer.isPlayer ? 900 : 600);
  });
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,24,0.28)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const label = state.countdown > 0.15 ? String(Math.min(3, n)) : 'GO!';
  const frac = state.countdown - Math.floor(state.countdown);
  const scale = 1 + (1 - frac) * 0.25;
  ctx.translate(VIEW_W / 2, VIEW_H * 0.38);
  ctx.scale(scale, scale);
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(13,20,30,0.75)';
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === 'GO!' ? '#2ee66b' : '#ffd166';
  ctx.fillText(label, 0, 0);
  ctx.restore();
  text(ctx, 'SAMBAL CIRCUIT — 3 laps, 8 karts, items on!', VIEW_W / 2, VIEW_H * 0.56, 26, '#ffffff', 'center', 800);
}

export function drawTitle(ctx, state) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(10,20,36,0.18)');
  grad.addColorStop(0.55, 'rgba(10,20,36,0.05)');
  grad.addColorStop(1, 'rgba(10,20,36,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(90,10,16,0.9)';
  ctx.strokeText('SAMBAL CIRCUIT', VIEW_W / 2, 128);
  const titleGrad = ctx.createLinearGradient(0, 70, 0, 185);
  titleGrad.addColorStop(0, '#ffe66d');
  titleGrad.addColorStop(0.55, '#ffb703');
  titleGrad.addColorStop(1, '#e63946');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SAMBAL CIRCUIT', VIEW_W / 2, 128);
  text(ctx, 'Kart racing around the volcano — drift, boost, and throw a coconut', VIEW_W / 2, 196, 25, '#ffffff', 'center', 700);

  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW_W / 2 - 250, 452, 500, 64, 0.66);
  text(ctx, 'CLICK or press ENTER to race', VIEW_W / 2, 485, 29, '#ffd166', 'center', 900);
  ctx.restore();

  panel(ctx, VIEW_W / 2 - 400, 536, 800, 128, 0.58);
  const lines = [
    '↑ / W accelerate    ↓ / S brake    ← → / A D steer    SHIFT drift → release for mini-turbo',
    'SPACE or CLICK use item    hold mouse + move to steer    P pause   R restart   M mute',
    'Grab the ? boxes: Cabai Turbo · Kelapa Lempar · Kulit Pisang · Payung Baja · Jamu Kuat',
    'Ride the orange boost pads, cut the dirt shortcut at the hairpin, finish 3 laps first!',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 562 + i * 29, 18.5, i === 3 ? '#8be9c9' : '#ffffff', 'center', 600);
  });
  ctx.restore();
}

export function drawResults(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.racers[0];
  const won = player.place === 1;
  panel(ctx, VIEW_W / 2 - 330, 92, 660, 520, 0.82);
  text(ctx, won ? '🏆 YOU WIN!' : `FINISH — ${ordinal(player.place)}`, VIEW_W / 2, 150, 54, won ? '#ffd166' : '#ffffff', 'center', 900);
  text(ctx, `Your time ${formatTime(player.finishTime)}   ·   best lap ${formatTime(state.bestLap)}`, VIEW_W / 2, 198, 21, 'rgba(255,255,255,0.8)', 'center', 600);
  const ordered = [...state.racers].sort((a, b) => a.place - b.place);
  ordered.forEach((racer, i) => {
    const ry = 248 + i * 40;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      rr(ctx, VIEW_W / 2 - 290, ry - 18, 580, 36, 10);
      ctx.fill();
    }
    ctx.fillStyle = racer.def.kart;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 252, ry, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${racer.place}.`, VIEW_W / 2 - 218, ry, 24, '#ffffff', 'left', 900);
    text(ctx, racer.def.name, VIEW_W / 2 - 168, ry, 24, racer.isPlayer ? '#ffd166' : '#ffffff', 'left', racer.isPlayer ? 900 : 600);
    const gap = racer.finishTime
      ? (racer.place === 1 ? formatTime(racer.finishTime) : `+${(racer.finishTime - ordered[0].finishTime).toFixed(2)}s`)
      : 'racing…';
    text(ctx, gap, VIEW_W / 2 + 262, ry, 21, 'rgba(255,255,255,0.78)', 'right', 600);
  });
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to race again', VIEW_W / 2, 580, 24, '#8be9c9', 'center', 800);
  ctx.restore();
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,24,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 20, 64, '#ffffff', 'center', 900);
  text(ctx, 'P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 34, 22, 'rgba(255,255,255,0.8)', 'center', 600);
  ctx.restore();
}
