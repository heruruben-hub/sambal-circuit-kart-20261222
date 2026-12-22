// Every picture in the game is drawn here with canvas paths — no image files.
// Karts are chunky rear-view vector shapes in each racer's colours; scenery is
// palms, warung stalls, banners and grandstands around a volcano circuit.

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Draw a kart centred at (x, y) where y is the ground contact line and w is
// its width in pixels. opts: steer (-1..1 lean), spin (radians), boost (bool),
// shield (bool), isPlayer, name (label above), wheelSpin (phase).
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.78;
  const lean = (opts.steer || 0) * w * 0.05;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.translate(lean, 0);

  // Ground shadow.
  ctx.fillStyle = 'rgba(20,24,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost flames behind the exhausts.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.24;
      const flick = 0.85 + 0.3 * Math.sin((opts.time || 0) * 40 + side);
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, h * 0.22 * flick);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.4, '#ffb703');
      grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.16);
      ctx.lineTo(fx + w * 0.07, -h * 0.16);
      ctx.lineTo(fx, h * 0.24 * flick);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with hubcaps and tread ticks.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.4;
    ctx.fillStyle = '#1d1f24';
    rr(ctx, wx - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#3a3f47';
    rr(ctx, wx - w * 0.11, -h * 0.34, w * 0.07, h * 0.34, w * 0.04);
    ctx.fill();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.arc(wx, -h * 0.17, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b929e';
    ctx.lineWidth = Math.max(1, w * 0.012);
    const phase = (opts.wheelSpin || 0) + (side > 0 ? 0.6 : 0);
    for (let i = 0; i < 3; i++) {
      const a = phase + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(wx, -h * 0.17);
      ctx.lineTo(wx + Math.cos(a) * w * 0.05, -h * 0.17 + Math.sin(a) * w * 0.05);
      ctx.stroke();
    }
  }
  // Front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#23262c';
    rr(ctx, side * w * 0.34 - w * 0.07, -h * 0.42, w * 0.14, h * 0.24, w * 0.05);
    ctx.fill();
  }

  // Chassis body with a lighter top deck and side pods.
  ctx.fillStyle = shade(racer.kart, 0.72);
  rr(ctx, -w * 0.42, -h * 0.46, w * 0.84, h * 0.3, w * 0.09);
  ctx.fill();
  ctx.fillStyle = racer.kart;
  rr(ctx, -w * 0.4, -h * 0.58, w * 0.8, h * 0.34, w * 0.12);
  ctx.fill();
  ctx.fillStyle = shade(racer.kart, 1.25);
  rr(ctx, -w * 0.34, -h * 0.62, w * 0.68, h * 0.16, w * 0.08);
  ctx.fill();
  // Racing stripe down the middle.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, -w * 0.055, -h * 0.62, w * 0.11, h * 0.38, w * 0.04);
  ctx.fill();
  // Exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#9aa3ad';
    rr(ctx, side * w * 0.24 - w * 0.045, -h * 0.24, w * 0.09, h * 0.1, w * 0.03);
    ctx.fill();
    ctx.fillStyle = '#4a5058';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.24, -h * 0.145, w * 0.032, h * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rear spoiler on two struts.
  ctx.fillStyle = shade(racer.kart, 0.6);
  for (const side of [-1, 1]) ctx.fillRect(side * w * 0.26 - w * 0.02, -h * 0.78, w * 0.04, h * 0.2);
  ctx.fillStyle = shade(racer.kart, 0.85);
  rr(ctx, -w * 0.46, -h * 0.86, w * 0.92, h * 0.1, w * 0.04);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `900 ${Math.max(6, w * 0.075)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (w > 46) ctx.fillText(racer.name.toUpperCase(), 0, -h * 0.805);

  // Driver: suit torso, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = racer.suit;
  rr(ctx, -w * 0.19, -h * 0.82, w * 0.38, h * 0.34, w * 0.1);
  ctx.fill();
  ctx.strokeStyle = shade(racer.suit, 0.8);
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.17, -h * 0.72);
    ctx.lineTo(side * w * 0.27, -h * 0.56);
    ctx.stroke();
  }
  // Steering wheel rim.
  ctx.strokeStyle = '#23262c';
  ctx.lineWidth = Math.max(1.5, w * 0.028);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.58, w * 0.17, h * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Helmet.
  ctx.fillStyle = racer.helmet;
  ctx.beginPath();
  ctx.arc(0, -h * 0.92, w * 0.165, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(racer.kart, 1.0);
  ctx.beginPath();
  ctx.arc(0, -h * 0.92, w * 0.165, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineTo(0, -h * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.06, -h * 0.99, w * 0.045, h * 0.035, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Shield bubble.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(120,190,255,0.9)';
    ctx.fillStyle = 'rgba(120,190,255,0.16)';
    ctx.lineWidth = Math.max(1.5, w * 0.02);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.48, w * 0.58, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Name plate above rival karts (not the player).
  if (opts.name && w > 30) {
    ctx.save();
    ctx.font = `700 ${Math.max(10, Math.min(17, w * 0.16))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width;
    ctx.fillStyle = 'rgba(15,20,28,0.62)';
    rr(ctx, x - tw / 2 - 7, y - h * 1.32 - 11, tw + 14, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, x, y - h * 1.32);
    ctx.restore();
  }
}

// A floating item box: translucent cube with a glowing chili-heart glyph.
export function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3 + x * 0.01) * w * 0.06;
  const cy = y - w * 0.55 + bob;
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(Math.sin(time * 1.7) * 0.12);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, 'rgba(255,214,64,0.92)');
  grad.addColorStop(0.55, 'rgba(255,140,40,0.88)');
  grad.addColorStop(1, 'rgba(230,57,70,0.9)');
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(1.5, w * 0.05);
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, w * 0.03);
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0);
  ctx.moveTo(0, -w / 2); ctx.lineTo(0, w / 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.03);
  ctx.restore();
  // Soft shadow on the asphalt.
  ctx.fillStyle = 'rgba(20,24,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y - w * 0.04, w * 0.42, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPeel(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,24,20,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.5, w * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = w * 0.16;
  ctx.lineCap = 'round';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.08);
    ctx.quadraticCurveTo(Math.sin(a) * w * 0.4, -w * 0.42, Math.sin(a) * w * 0.55, -w * 0.12);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(0, -w * 0.1, w * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCoconut(ctx, x, y, w, time) {
  ctx.save();
  ctx.translate(x, y - w * 0.4);
  ctx.rotate(time * 9);
  ctx.fillStyle = '#6f4518';
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(-w * 0.12, -w * 0.14, w * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2708';
  for (const [dx, dy] of [[-0.14, -0.05], [0.1, -0.12], [0.02, 0.14]]) {
    ctx.beginPath();
    ctx.arc(dx * w, dy * w, w * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Roadside scenery. (x, y) is the ground point, w the sprite width in pixels.
export function drawScenery(ctx, kind, x, y, w, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'palm') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = w * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w * 0.12, -w * 0.7, w * 0.3, -w * 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#2e8b47';
    ctx.lineWidth = w * 0.055;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      const sway = Math.sin(time * 1.3 + i) * w * 0.02;
      ctx.beginPath();
      ctx.moveTo(w * 0.3, -w * 1.25);
      ctx.quadraticCurveTo(
        w * 0.3 + Math.cos(a) * w * 0.55, -w * 1.25 - Math.sin(a) * w * 0.42,
        w * 0.3 + Math.cos(a) * w * 0.85 + sway, -w * 1.25 - Math.sin(a) * w * 0.18 + w * 0.22,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#6f4518';
    for (const dx of [0.22, 0.38]) {
      ctx.beginPath();
      ctx.arc(w * dx, -w * 1.18, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tree') {
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(-w * 0.05, -w * 0.55, w * 0.1, w * 0.55);
    for (const [dx, dy, r, c] of [[0, -0.95, 0.52, '#2f7d3e'], [-0.34, -0.72, 0.36, '#35934a'], [0.34, -0.72, 0.36, '#2a7038'], [0, -1.25, 0.38, '#3da355']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(w * dx, w * dy, w * r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bush') {
    for (const [dx, r, c] of [[-0.3, 0.3, '#2f7d3e'], [0, 0.38, '#35934a'], [0.3, 0.3, '#2a7038']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(w * dx, -w * r * 0.7, w * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(w * (-0.35 + i * 0.17), -w * (0.32 + (i % 2) * 0.14), w * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#7d838d';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.32, -w * 0.42);
    ctx.lineTo(w * 0.05, -w * 0.58);
    ctx.lineTo(w * 0.42, -w * 0.3);
    ctx.lineTo(w * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#98a0aa';
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -w * 0.42);
    ctx.lineTo(w * 0.05, -w * 0.58);
    ctx.lineTo(w * 0.12, -w * 0.1);
    ctx.lineTo(-w * 0.18, -w * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'lamp') {
    ctx.fillStyle = '#39424e';
    ctx.fillRect(-w * 0.03, -w * 1.15, w * 0.06, w * 1.15);
    ctx.fillRect(-w * 0.03, -w * 1.18, w * 0.42, w * 0.06);
    ctx.fillStyle = '#ffe9a3';
    rr(ctx, w * 0.3, -w * 1.14, w * 0.16, w * 0.09, w * 0.03);
    ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-w * 0.035, -w * 0.8, w * 0.07, w * 0.8);
    ctx.fillStyle = '#e63946';
    rr(ctx, -w * 0.46, -w * 1.12, w * 0.92, w * 0.38, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${w * 0.21}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAMBAL', 0, -w * 0.93);
  } else if (kind === 'warung') {
    // A little food stall: striped awning, counter, hanging lanterns.
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-w * 0.55, -w * 0.52, w * 1.1, w * 0.52);
    ctx.fillStyle = '#6f4518';
    ctx.fillRect(-w * 0.55, -w * 0.52, w * 1.1, w * 0.1);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1e8' : '#e63946';
      ctx.beginPath();
      const x0 = -w * 0.68 + i * w * 0.227;
      ctx.moveTo(x0, -w * 0.98);
      ctx.lineTo(x0 + w * 0.227, -w * 0.98);
      ctx.lineTo(x0 + w * 0.18, -w * 0.62);
      ctx.lineTo(x0 - w * 0.05, -w * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(w * (-0.42 + i * 0.28), -w * 0.55, w * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff8e6';
    ctx.font = `900 ${w * 0.17}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('WARUNG', 0, -w * 0.24);
  } else if (kind === 'stand') {
    // Grandstand with a speckled crowd.
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.moveTo(-w * 0.9, 0);
    ctx.lineTo(-w * 0.62, -w * 0.95);
    ctx.lineTo(w * 0.62, -w * 0.95);
    ctx.lineTo(w * 0.9, 0);
    ctx.closePath();
    ctx.fill();
    const crowd = ['#e63946', '#ffd166', '#4361ee', '#2a9d8f', '#f72585', '#ffffff', '#fb8500'];
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = crowd[(row * 14 + i * 3) % crowd.length];
        const t = row / 5;
        const spread = w * (0.8 - t * 0.22);
        ctx.beginPath();
        ctx.arc(-spread + (i / 13) * spread * 2, -w * (0.14 + row * 0.16), w * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.moveTo(-w * 0.78, -w * 0.95);
    ctx.lineTo(0, -w * 1.28);
    ctx.lineTo(w * 0.78, -w * 0.95);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'banner' || kind === 'gantry') {
    // Overhead banner across the road; width w spans the whole asphalt.
    const top = kind === 'gantry' ? -w * 0.34 : -w * 0.3;
    ctx.fillStyle = '#39424e';
    ctx.fillRect(-w * 0.52, top, w * 0.035, -top);
    ctx.fillRect(w * 0.485, top, w * 0.035, -top);
    const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    grad.addColorStop(0, '#c1121f');
    grad.addColorStop(0.5, '#e63946');
    grad.addColorStop(1, '#c1121f');
    ctx.fillStyle = grad;
    rr(ctx, -w * 0.52, top - w * 0.085, w * 1.04, w * 0.085, w * 0.012);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${w * 0.052}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'gantry' ? 'SAMBAL CIRCUIT' : 'GO GO GO!', 0, top - w * 0.042);
    // Chequered flags at both ends.
    for (const side of [-1, 1]) {
      const fx = side * w * 0.52;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#ffffff' : '#22242a';
          ctx.fillRect(fx + (side > 0 ? c : -c - 1) * w * 0.016, top - w * 0.085 + r * w * 0.02, w * 0.016, w * 0.02);
        }
      }
    }
  }
  ctx.restore();
}

// Item glyphs for the HUD slot and pickup toast.
export function drawItemGlyph(ctx, item, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'cabai') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.42);
    ctx.quadraticCurveTo(w * 0.42, -w * 0.1, w * 0.1, w * 0.42);
    ctx.quadraticCurveTo(-w * 0.05, w * 0.1, -w * 0.2, -w * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2a9d8f';
    ctx.lineWidth = w * 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, -w * 0.36);
    ctx.quadraticCurveTo(w * 0.05, -w * 0.55, w * 0.24, -w * 0.52);
    ctx.stroke();
  } else if (item === 'kelapa') {
    drawCoconut(ctx, 0, w * 0.4, w * 1.05, 0.4);
  } else if (item === 'pisang') {
    drawPeel(ctx, 0, w * 0.34, w * 1.15);
  } else if (item === 'payung') {
    ctx.fillStyle = '#4361ee';
    ctx.beginPath();
    ctx.arc(0, w * 0.12, w * 0.46, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#90caf9';
    ctx.beginPath();
    ctx.arc(0, w * 0.12, w * 0.3, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#39424e';
    ctx.lineWidth = w * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.34);
    ctx.lineTo(0, w * 0.34);
    ctx.quadraticCurveTo(0, w * 0.5, w * 0.16, w * 0.46);
    ctx.stroke();
  } else if (item === 'jamu') {
    ctx.fillStyle = '#2a9d8f';
    rr(ctx, -w * 0.2, -w * 0.18, w * 0.4, w * 0.62, w * 0.1);
    ctx.fill();
    ctx.fillStyle = '#1d6f63';
    ctx.fillRect(-w * 0.09, -w * 0.42, w * 0.18, w * 0.26);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-w * 0.13, -w * 0.5, w * 0.26, w * 0.1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${w * 0.3}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', 0, w * 0.14);
  }
  ctx.restore();
}

export { rr, shade };
