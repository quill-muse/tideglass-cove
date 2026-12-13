// Tideglass Cove — all canvas drawing: sky, pier, underwater world,
// fish, HUD and panels. Pure presentation; rules live in main.js.

import {
  W, H, WATER_Y, PIER_END_X, ANGLER_X, ANGLER_Y, ZONES, SPOTS, BAITS, GEAR,
  SPECIES, speciesById, baitById, periodAt, PERIOD_NAMES, formatTime,
  creelCapacity, DAY_END,
} from './species.js';

const PALETTES = {
  dawn: { top: '#3d4a7a', mid: '#c97b6a', bot: '#f2c48d', hill: '#4a5570', sun: '#ffd9a0', glow: 0.55 },
  day: { top: '#5db3dd', mid: '#a8dcf0', bot: '#e8f6f2', hill: '#6f9a8a', sun: '#fff3b0', glow: 0.25 },
  dusk: { top: '#2e3560', mid: '#b85c5e', bot: '#f0a868', hill: '#3c4460', sun: '#ffb37a', glow: 0.7 },
  night: { top: '#0a1430', mid: '#16264d', bot: '#27436b', hill: '#101d33', sun: '#e8eef7', glow: 0.9 },
};

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, color = '#fff', align = 'left', weight = 600, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function rodTip(state, t) {
  let bend = 0;
  if (state.phase === 'charging') bend = state.charge * 26;
  if (state.phase === 'fight' && state.fight) bend = 14 + state.fight.tension * 0.34;
  if (state.phase === 'bite') bend = 16;
  const sway = Math.sin(t * 1.3) * 2;
  const handX = ANGLER_X + 26;
  const handY = ANGLER_Y + 6;
  const angle = -0.92 + bend * 0.006;
  const len = 168;
  return {
    handX, handY,
    x: handX + Math.cos(angle) * len,
    y: handY + Math.sin(angle) * len + bend * 0.55 + sway,
    bend,
  };
}

function drawSky(ctx, state, t) {
  const period = periodAt(state.timeMin);
  const pal = PALETTES[period];
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.62, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  if (period === 'night' || period === 'dawn' || period === 'dusk') {
    for (let i = 0; i < 90; i += 1) {
      const sx = hash(i * 3 + 1) * W;
      const sy = hash(i * 7 + 2) * 190;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i));
      ctx.fillStyle = `rgba(255,255,240,${(period === 'night' ? 0.85 : 0.35) * tw})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  // Sun / moon travelling the day arc.
  const dayFrac = Math.max(0, Math.min(1, (state.timeMin - 330) / (DAY_END - 330)));
  const sunX = 140 + dayFrac * (W - 280);
  const sunY = period === 'night' ? 74 : 238 - Math.sin(dayFrac * Math.PI) * 168;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, pal.sun);
  glow.addColorStop(0.25, 'rgba(255,220,160,0.35)');
  glow.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.beginPath();
  ctx.arc(sunX, sunY, period === 'night' ? 24 : 30, 0, Math.PI * 2);
  ctx.fillStyle = pal.sun;
  ctx.fill();
  if (period === 'night') {
    ctx.beginPath();
    ctx.arc(sunX + 11, sunY - 6, 20, 0, Math.PI * 2);
    ctx.fillStyle = pal.top;
    ctx.fill();
  }

  // Drifting clouds.
  ctx.fillStyle = period === 'day' ? 'rgba(255,255,255,0.85)' : 'rgba(255,225,205,0.4)';
  for (let i = 0; i < 6; i += 1) {
    const cx = ((hash(i + 40) * 1400 + t * (4 + i)) % 1500) - 110;
    const cy = 42 + hash(i + 80) * 105;
    const s = 0.7 + hash(i + 9) * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 58 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 5 * s, 42 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38 * s, cy + 6 * s, 38 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far hills.
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 32) {
    const y = WATER_Y - 34 - Math.sin(x * 0.004 + 1.2) * 30 - hash(Math.floor(x / 128)) * 26;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();
  return pal;
}

function drawSkyline(ctx, state, t, pal) {
  const spot = SPOTS[state.spotIdx];
  const lit = periodAt(state.timeMin) !== 'day';
  if (spot.skyline === 'village') {
    for (let i = 0; i < 7; i += 1) {
      const hx = 560 + i * 96 + hash(i + 3) * 22;
      const hh = 34 + hash(i + 21) * 30;
      ctx.fillStyle = 'rgba(38,44,66,0.85)';
      ctx.fillRect(hx, WATER_Y - hh, 54, hh);
      ctx.beginPath();
      ctx.moveTo(hx - 5, WATER_Y - hh);
      ctx.lineTo(hx + 27, WATER_Y - hh - 20);
      ctx.lineTo(hx + 59, WATER_Y - hh);
      ctx.closePath();
      ctx.fillStyle = 'rgba(120,58,52,0.9)';
      ctx.fill();
      for (let wnd = 0; wnd < 3; wnd += 1) {
        ctx.fillStyle = lit ? 'rgba(255,196,96,0.95)' : 'rgba(210,230,240,0.7)';
        ctx.fillRect(hx + 8 + wnd * 16, WATER_Y - hh + 12 + (wnd % 2) * 14, 8, 10);
      }
    }
    // Lighthouse on the point.
    ctx.fillStyle = '#e8e2d4';
    ctx.fillRect(1186, WATER_Y - 118, 26, 118);
    ctx.fillStyle = '#c04a44';
    ctx.fillRect(1186, WATER_Y - 96, 26, 18);
    ctx.fillRect(1186, WATER_Y - 58, 26, 18);
    ctx.fillStyle = '#2c3248';
    ctx.fillRect(1181, WATER_Y - 132, 36, 16);
    if (lit) {
      const beam = ctx.createLinearGradient(1199, WATER_Y - 124, 860, WATER_Y - 60);
      beam.addColorStop(0, 'rgba(255,226,150,0.5)');
      beam.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(1199, WATER_Y - 130);
      ctx.lineTo(840, WATER_Y - 96 + Math.sin(t * 0.5) * 26);
      ctx.lineTo(840, WATER_Y - 30 + Math.sin(t * 0.5) * 26);
      ctx.lineTo(1199, WATER_Y - 116);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spot.skyline === 'reeds') {
    for (let i = 0; i < 46; i += 1) {
      const rx = 430 + hash(i + 5) * 830;
      const rh = 56 + hash(i + 31) * 74;
      const sway = Math.sin(t * 1.1 + i) * 4;
      ctx.strokeStyle = 'rgba(46,92,58,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_Y + 4);
      ctx.quadraticCurveTo(rx + sway, WATER_Y - rh * 0.6, rx + sway * 1.6, WATER_Y - rh);
      ctx.stroke();
      ctx.fillStyle = '#7a5a33';
      ctx.fillRect(rx + sway * 1.6 - 3, WATER_Y - rh - 14, 6, 20);
    }
  } else if (spot.skyline === 'rocks') {
    for (let i = 0; i < 8; i += 1) {
      const rx = 620 + i * 82;
      const rh = 40 + hash(i + 17) * 66;
      ctx.fillStyle = i % 2 ? '#4c5566' : '#5d6878';
      ctx.beginPath();
      ctx.moveTo(rx - 52, WATER_Y + 4);
      ctx.lineTo(rx - 18, WATER_Y - rh);
      ctx.lineTo(rx + 22, WATER_Y - rh * 0.72);
      ctx.lineTo(rx + 54, WATER_Y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(rx - 18, WATER_Y - rh);
      ctx.lineTo(rx + 22, WATER_Y - rh * 0.72);
      ctx.lineTo(rx + 6, WATER_Y - rh * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Open sea: the bell buoy.
    const bx = 1052;
    const bob = Math.sin(t * 1.6) * 5;
    ctx.fillStyle = '#c04a44';
    ctx.beginPath();
    ctx.moveTo(bx - 30, WATER_Y + bob);
    ctx.lineTo(bx + 30, WATER_Y + bob);
    ctx.lineTo(bx + 14, WATER_Y - 34 + bob);
    ctx.lineTo(bx - 14, WATER_Y - 34 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a3f52';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx, WATER_Y - 34 + bob);
    ctx.lineTo(bx, WATER_Y - 66 + bob);
    ctx.stroke();
    const blink = Math.sin(t * 2.4) > 0.55;
    ctx.beginPath();
    ctx.arc(bx, WATER_Y - 72 + bob, blink ? 9 : 6, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#ffe28a' : '#c9a24b';
    ctx.fill();
  }
  void pal;
}

function seabedY(x) {
  if (x < 566) return 612 + Math.sin(x * 0.01) * 8;
  if (x < 918) return 664 + Math.sin(x * 0.008 + 2) * 8;
  return 702;
}

function drawUnderwater(ctx, state, t) {
  const spot = SPOTS[state.spotIdx];
  const period = periodAt(state.timeMin);
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, spot.waterTint);
  grad.addColorStop(1, spot.deepTint);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  if (period === 'night') {
    ctx.fillStyle = 'rgba(4,12,34,0.34)';
    ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  }

  if (period === 'day' || period === 'dawn') {
    ctx.fillStyle = 'rgba(255,246,200,0.07)';
    for (let i = 0; i < 5; i += 1) {
      const rx = 360 + i * 190 + Math.sin(t * 0.3 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_Y);
      ctx.lineTo(rx + 54, WATER_Y);
      ctx.lineTo(rx + 150, H);
      ctx.lineTo(rx + 40, H);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Zone tints + labels on the seabed.
  for (const zone of ZONES) {
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(zone.x0, WATER_Y, zone.x1 - zone.x0, H - WATER_Y);
    text(ctx, zone.name.toUpperCase(), (zone.x0 + zone.x1) / 2, H - 18, {
      size: 13, color: 'rgba(230,245,240,0.55)', align: 'center', weight: 700,
    });
  }

  // Seabed.
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 24) ctx.lineTo(x, seabedY(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  const sand = ctx.createLinearGradient(0, 590, 0, H);
  sand.addColorStop(0, spot.id === 'marsh' ? '#5c6644' : '#9a8a62');
  sand.addColorStop(1, '#4c4433');
  ctx.fillStyle = sand;
  ctx.fill();

  // Rocks, coral, plants.
  for (let i = 0; i < 26; i += 1) {
    const px = 320 + hash(i + 101) * 930;
    const py = seabedY(px);
    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(70,80,92,0.9)';
      ctx.beginPath();
      ctx.ellipse(px, py - 6, 20 + hash(i) * 22, 11 + hash(i + 4) * 8, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    } else {
      const sway = Math.sin(t * 1.4 + i * 1.7) * 6;
      ctx.strokeStyle = spot.id === 'marsh' ? 'rgba(84,150,84,0.85)' : 'rgba(64,160,140,0.8)';
      ctx.lineWidth = 4;
      for (let blade = -1; blade <= 1; blade += 1) {
        ctx.beginPath();
        ctx.moveTo(px + blade * 7, py);
        ctx.quadraticCurveTo(px + blade * 9 + sway, py - 34, px + blade * 13 + sway * 1.7, py - 58 - hash(i + blade) * 26);
        ctx.stroke();
      }
    }
  }
  if (spot.id === 'rocky' || spot.id === 'buoy') {
    for (let i = 0; i < 7; i += 1) {
      const px = 700 + hash(i + 201) * 520;
      const py = seabedY(px);
      ctx.strokeStyle = i % 2 ? '#e08a7a' : '#d97ba8';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let branch = 0; branch < 4; branch += 1) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (branch - 1.5) * 13, py - 24 - hash(i * 4 + branch) * 20);
        ctx.stroke();
      }
    }
  }

  // Bubbles.
  ctx.strokeStyle = 'rgba(220,245,255,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i += 1) {
    const bx = 330 + hash(i + 301) * 900;
    const rise = ((t * (16 + hash(i) * 22) + hash(i + 7) * 380) % 380);
    const by = H - 30 - rise;
    if (by < WATER_Y + 16) continue;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 2 + i) * 4, by, 2 + hash(i + 3) * 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawFish(ctx, fish, t, opts = {}) {
  const species = speciesById(fish.speciesId);
  const scale = (opts.scale || fish.scale || 0.8);
  const len = (species.id === 'eel' ? 92 : 62) * scale;
  const hgt = (species.id === 'eel' ? 15 : 27) * scale;
  const wag = Math.sin(t * (opts.fast ? 13 : 6.5) + fish.phase) * 0.32;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir >= 0 ? 1 : -1, 1);
  if (opts.tilt) ctx.rotate(opts.tilt);
  if (opts.silhouette) ctx.globalAlpha = 0.92;
  const body = opts.silhouette ? '#22344a' : species.color;
  const belly = opts.silhouette ? '#22344a' : species.belly;
  const fin = opts.silhouette ? '#22344a' : species.fin;

  // Tail.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.68, -hgt * 0.72 + wag * hgt * 0.5);
  ctx.lineTo(-len * 0.6, wag * hgt * 0.35);
  ctx.lineTo(-len * 0.68, hgt * 0.72 + wag * hgt * 0.5);
  ctx.closePath();
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.05, -hgt * 0.95, len * 0.24, -hgt * 0.4);
  ctx.closePath();
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.34, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.56, -hgt * 0.08, len * 0.56, 0);
  ctx.quadraticCurveTo(len * 0.56, hgt * 0.14, len * 0.3, hgt * 0.4);
  ctx.quadraticCurveTo(-len * 0.12, hgt * 0.62, -len * 0.5, 0);
  ctx.fill();

  if (!opts.silhouette) {
    ctx.save();
    ctx.clip();
    if (species.pattern === 'stripes') {
      ctx.fillStyle = 'rgba(24,44,52,0.4)';
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.translate(-len * 0.28 + i * len * 0.17, 0);
        ctx.rotate(0.35);
        ctx.fillRect(-len * 0.035, -hgt * 0.7, len * 0.07, hgt * 1.4);
        ctx.restore();
      }
    } else if (species.pattern === 'spots') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 9; i += 1) {
        ctx.beginPath();
        ctx.arc(-len * 0.36 + hash(i + fish.id) * len * 0.78, (hash(i + 9 + fish.id) - 0.5) * hgt * 0.7, 2.6 * scale + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (species.pattern === 'scales') {
      ctx.strokeStyle = 'rgba(90,60,20,0.35)';
      ctx.lineWidth = 1.4;
      for (let row = 0; row < 3; row += 1) {
        for (let i = 0; i < 6; i += 1) {
          ctx.beginPath();
          ctx.arc(-len * 0.34 + i * len * 0.13 + (row % 2) * 5, -hgt * 0.24 + row * hgt * 0.24, len * 0.075, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
    } else if (species.pattern === 'glow' || species.pattern === 'crown') {
      for (let i = 0; i < 6; i += 1) {
        const gx = -len * 0.36 + i * len * 0.15;
        const pulse = 0.6 + 0.4 * Math.sin(t * 3 + i + fish.phase);
        ctx.fillStyle = species.pattern === 'crown'
          ? `rgba(255,214,110,${0.75 * pulse})` : `rgba(140,230,255,${0.8 * pulse})`;
        ctx.beginPath();
        ctx.arc(gx, hgt * 0.16, 3.2 * scale + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Pectoral fin.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.12, hgt * 0.16);
    ctx.quadraticCurveTo(len * 0.0, hgt * 0.62 + wag * 4, len * 0.26, hgt * 0.44);
    ctx.closePath();
    ctx.fill();
    // Gill + eye + mouth.
    ctx.strokeStyle = 'rgba(20,40,48,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(len * 0.42, -hgt * 0.14, 4.4 * scale + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14242e';
    ctx.beginPath();
    ctx.arc(len * 0.44, -hgt * 0.14, 2.4 * scale + 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,48,0.55)';
    ctx.beginPath();
    ctx.arc(len * 0.54, hgt * 0.08, 4 * scale, 0.4, 2.2);
    ctx.stroke();
    if (species.id === 'catfish') {
      ctx.lineWidth = 1.8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.52, hgt * 0.1);
        ctx.quadraticCurveTo(len * 0.72, hgt * (0.1 + 0.22 * s), len * 0.66, hgt * (0.16 + 0.42 * s));
        ctx.stroke();
      }
    }
    if (species.pattern === 'crown') {
      ctx.fillStyle = '#e8b84b';
      const cx = len * 0.34;
      const cy = -hgt * 0.52;
      ctx.beginPath();
      ctx.moveTo(cx - 13 * scale, cy);
      ctx.lineTo(cx - 13 * scale, cy - 11 * scale);
      ctx.lineTo(cx - 5 * scale, cy - 4 * scale);
      ctx.lineTo(cx, cy - 15 * scale);
      ctx.lineTo(cx + 5 * scale, cy - 4 * scale);
      ctx.lineTo(cx + 13 * scale, cy - 11 * scale);
      ctx.lineTo(cx + 13 * scale, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSurface(ctx, state, t) {
  ctx.strokeStyle = 'rgba(235,250,248,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.02 + t * 1.7) * 2.6 + Math.sin(x * 0.006 - t) * 2;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i += 1) {
    const sx = ((hash(i + 401) * 1300 + t * 14) % 1320) - 20;
    const sy = WATER_Y + 8 + hash(i + 9) * 26;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 22 + hash(i) * 30, sy);
    ctx.stroke();
  }
  for (const ripple of state.ripples) {
    ctx.strokeStyle = `rgba(240,255,250,${ripple.alpha})`;
    ctx.lineWidth = ripple.big ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(ripple.x, WATER_Y + 3, ripple.r, ripple.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ripple.x, WATER_Y + 3, ripple.r * 0.62, ripple.r * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPierAndAngler(ctx, state, t) {
  const spot = SPOTS[state.spotIdx];
  const period = periodAt(state.timeMin);
  const lit = period !== 'day';
  if (spot.id === 'buoy') {
    // Dinghy.
    const bob = Math.sin(t * 1.5) * 3;
    ctx.fillStyle = '#8a5a38';
    ctx.beginPath();
    ctx.moveTo(64, WATER_Y - 8 + bob);
    ctx.lineTo(PIER_END_X + 18, WATER_Y - 8 + bob);
    ctx.lineTo(PIER_END_X - 22, WATER_Y + 30 + bob);
    ctx.lineTo(104, WATER_Y + 30 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9744a';
    ctx.fillRect(64, WATER_Y - 16 + bob, PIER_END_X - 46, 10);
  } else {
    // Pier deck + posts.
    ctx.fillStyle = '#6e4f33';
    for (let x = 0; x < PIER_END_X; x += 34) {
      ctx.fillRect(x + 1, WATER_Y - 14, 32, 12);
    }
    ctx.fillStyle = '#54391f';
    ctx.fillRect(0, WATER_Y - 3, PIER_END_X, 6);
    for (const px of [36, 118, 198, 252]) {
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(px, WATER_Y - 2, 13, 128);
      ctx.fillStyle = 'rgba(90,150,130,0.5)';
      ctx.fillRect(px, WATER_Y + 44, 13, 30);
    }
    // Crates + bucket.
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(38, WATER_Y - 48, 38, 34);
    ctx.strokeStyle = '#654a28';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, WATER_Y - 48, 38, 34);
    ctx.beginPath();
    ctx.moveTo(38, WATER_Y - 48);
    ctx.lineTo(76, WATER_Y - 14);
    ctx.moveTo(76, WATER_Y - 48);
    ctx.lineTo(38, WATER_Y - 14);
    ctx.stroke();
    ctx.fillStyle = '#b8493f';
    ctx.beginPath();
    ctx.moveTo(96, WATER_Y - 14);
    ctx.lineTo(126, WATER_Y - 14);
    ctx.lineTo(121, WATER_Y - 42);
    ctx.lineTo(101, WATER_Y - 42);
    ctx.closePath();
    ctx.fill();
    // Lantern posts + string lights.
    for (const px of [24, 150]) {
      ctx.strokeStyle = '#3c2c1c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, WATER_Y - 14);
      ctx.lineTo(px, WATER_Y - 128);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(40,32,24,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24, WATER_Y - 128);
    ctx.quadraticCurveTo(87, WATER_Y - 104, 150, WATER_Y - 128);
    ctx.stroke();
    for (let i = 0; i <= 6; i += 1) {
      const f = i / 6;
      const lx = 24 + f * 126;
      const ly = WATER_Y - 128 + Math.sin(f * Math.PI) * 22 + 8;
      if (lit) {
        const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
        glow.addColorStop(0, 'rgba(255,196,96,0.75)');
        glow.addColorStop(1, 'rgba(255,196,96,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lx - 36, ly - 36, 72, 72);
      }
      ctx.fillStyle = lit ? '#ffcf7d' : '#e8dcc0';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5a2a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Angler.
  const ax = ANGLER_X;
  const ay = ANGLER_Y;
  const lean = state.phase === 'fight' ? -4 : state.phase === 'charging' ? state.charge * 5 : 0;
  ctx.lineCap = 'round';
  // Legs + boots.
  ctx.strokeStyle = '#37455e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(ax - 2, ay + 34);
  ctx.lineTo(ax - 9, ay + 62);
  ctx.moveTo(ax + 6, ay + 34);
  ctx.lineTo(ax + 13, ay + 62);
  ctx.stroke();
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(ax - 18, ay + 60, 18, 7);
  ctx.fillRect(ax + 7, ay + 60, 18, 7);
  // Coat.
  ctx.fillStyle = '#d97b3f';
  ctx.beginPath();
  ctx.moveTo(ax - 15 + lean, ay - 26);
  ctx.quadraticCurveTo(ax + 2 + lean, ay - 36, ax + 17 + lean, ay - 24);
  ctx.lineTo(ax + 14, ay + 38);
  ctx.lineTo(ax - 13, ay + 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b85f2c';
  ctx.fillRect(ax - 13, ay + 26, 27, 7);
  // Head + hat.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(ax + 3 + lean, ay - 42, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.ellipse(ax + 3 + lean, ay - 52, 19, 6, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax + 3 + lean, ay - 54, 12, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22303c';
  ctx.beginPath();
  ctx.arc(ax + 11 + lean, ay - 42, 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Arms to the rod handle.
  const tip = rodTip(state, t);
  ctx.strokeStyle = '#c96a33';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(ax + 12 + lean, ay - 18);
  ctx.quadraticCurveTo(ax + 24, ay - 2, tip.handX, tip.handY);
  ctx.stroke();
  ctx.strokeStyle = '#b85f2c';
  ctx.beginPath();
  ctx.moveTo(ax + 8 + lean, ay - 10);
  ctx.quadraticCurveTo(ax + 18, ay + 8, tip.handX - 8, tip.handY + 9);
  ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(tip.handX, tip.handY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Rod.
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(tip.handX - 14, tip.handY + 12);
  ctx.quadraticCurveTo(
    tip.handX + 74, tip.handY - 96 + tip.bend * 0.4,
    tip.x, tip.y,
  );
  ctx.stroke();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.handX + 40, tip.handY - 52 + tip.bend * 0.2);
  ctx.quadraticCurveTo(tip.handX + 96, tip.handY - 104 + tip.bend * 0.45, tip.x, tip.y);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9cfd6';
  ctx.beginPath();
  ctx.arc(tip.handX + 4, tip.handY + 12, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a6470';
  ctx.beginPath();
  ctx.arc(tip.handX + 4, tip.handY + 12, 3, 0, Math.PI * 2);
  ctx.fill();
  return tip;
}

function drawLineAndLure(ctx, state, t, tip) {
  const lure = state.lure;
  if (state.phase === 'idle' || state.phase === 'charging') {
    // Aim marker + dotted trajectory preview.
    const px = state.predictX;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(px, WATER_Y + 4, 26, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 1; i <= 9; i += 1) {
      const f = i / 10;
      const x = tip.x + (px - tip.x) * f;
      const y = tip.y + (WATER_Y - tip.y) * f - Math.sin(f * Math.PI) * 92;
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Short line + dangling bait.
    const dangleY = tip.y + 44 + Math.sin(t * 1.8) * 4;
    ctx.strokeStyle = 'rgba(240,248,250,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x + Math.sin(t * 1.8) * 5, dangleY);
    ctx.stroke();
    ctx.fillStyle = baitById(state.baitId).color;
    ctx.beginPath();
    ctx.arc(tip.x + Math.sin(t * 1.8) * 5, dangleY + 4, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (!lure.active && state.phase !== 'fight') return;

  let targetX = lure.x;
  let targetY = WATER_Y + state.bobberDip;
  if (state.phase === 'casting' && state.castAnim) {
    targetX = state.castAnim.x;
    targetY = state.castAnim.y;
  }
  if (state.phase === 'fight' && state.fight) {
    targetX = state.fight.fish.x;
    targetY = state.fight.fish.y;
  }
  const tension = state.phase === 'fight' && state.fight ? state.fight.tension : 18;
  const sag = Math.max(2, 46 - tension * 0.48);
  ctx.strokeStyle = tension > 82 ? 'rgba(255,120,100,0.95)' : 'rgba(240,248,250,0.88)';
  ctx.lineWidth = tension > 82 ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + targetX) / 2, Math.min(tip.y, targetY) + sag, targetX, targetY);
  ctx.stroke();

  if (state.phase === 'casting') {
    ctx.fillStyle = baitById(state.baitId).color;
    ctx.beginPath();
    ctx.arc(targetX, targetY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e84a3f';
    ctx.beginPath();
    ctx.arc(targetX, targetY - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (state.phase === 'fight') return;

  // Bobber.
  const bobY = WATER_Y + state.bobberDip + Math.sin(t * 2.1 + lure.x) * 2;
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.arc(lure.x, bobY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e84a3f';
  ctx.beginPath();
  ctx.arc(lure.x, bobY, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a2f28';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(lure.x, bobY - 8);
  ctx.lineTo(lure.x, bobY - 17);
  ctx.stroke();
  // Underwater line + bait.
  ctx.strokeStyle = 'rgba(230,245,248,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lure.x, bobY + 6);
  ctx.quadraticCurveTo(lure.x + lure.jiggle * 14, (bobY + lure.y) / 2, lure.x + lure.jiggle * 22, lure.y);
  ctx.stroke();
  const bait = baitById(state.baitId);
  const bx = lure.x + lure.jiggle * 22;
  if (bait.id === 'glow') {
    const glow = ctx.createRadialGradient(bx, lure.y, 2, bx, lure.y, 34);
    glow.addColorStop(0, 'rgba(184,242,109,0.8)');
    glow.addColorStop(1, 'rgba(184,242,109,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bx - 36, lure.y - 36, 72, 72);
  }
  ctx.fillStyle = bait.color;
  ctx.beginPath();
  ctx.ellipse(bx, lure.y, bait.id === 'spoon' ? 11 : 7, 4.6, lure.jiggle * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8dee2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx + 8, lure.y + 3, 4.6, -0.4, 2.4);
  ctx.stroke();

  // Nibble / bite markers.
  if (state.phase === 'nibble') {
    text(ctx, '?', lure.x, bobY - 44 + Math.sin(t * 6) * 3, {
      size: 30, color: '#ffe9a8', align: 'center', weight: 900,
    });
  }
  if (state.phase === 'bite' && state.encounter) {
    const frac = Math.max(0, state.encounter.timer / state.biteWindow);
    ctx.strokeStyle = '#ffdf6b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(lure.x, bobY - 52, 24, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    text(ctx, '!', lure.x, bobY - 52, {
      size: 40, color: '#ffdf6b', align: 'center', weight: 900,
    });
    text(ctx, 'SET THE HOOK!', lure.x, bobY - 96, {
      size: 21, color: '#fff', align: 'center', weight: 900,
    });
  }
}

function drawHud(ctx, state, t) {
  ctx.fillStyle = 'rgba(10,24,38,0.62)';
  roundRect(ctx, 14, 12, W - 28, 52, 14);
  ctx.fill();
  const period = periodAt(state.timeMin);
  text(ctx, `Day ${state.day}`, 34, 38, { size: 19, weight: 800 });
  text(ctx, `${formatTime(state.timeMin)} · ${PERIOD_NAMES[period]}`, 118, 38, { size: 18, color: '#ffe2ae' });
  // Day progress.
  const frac = (state.timeMin - 330) / (DAY_END - 330);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 268, 33, 150, 9, 5);
  ctx.fill();
  ctx.fillStyle = '#ffcf7d';
  roundRect(ctx, 268, 33, Math.max(8, 150 * frac), 9, 5);
  ctx.fill();
  text(ctx, SPOTS[state.spotIdx].name, 452, 38, { size: 18, weight: 800 });
  for (let i = 0; i < SPOTS.length; i += 1) {
    ctx.beginPath();
    ctx.arc(606 + i * 20, 38, 6, 0, Math.PI * 2);
    ctx.fillStyle = i === state.spotIdx ? '#ffdf6b' : state.unlocked[i] ? '#9fd8c9' : 'rgba(255,255,255,0.3)';
    ctx.fill();
    text(ctx, String(i + 1), 606 + i * 20, 39, { size: 9, color: '#17303c', align: 'center', weight: 900 });
  }
  const bait = baitById(state.baitId);
  ctx.fillStyle = bait.color;
  ctx.beginPath();
  ctx.arc(716, 38, 8, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${bait.name} ×${state.baitCounts[state.baitId] || 0}`, 732, 38, { size: 17 });
  text(ctx, `Creel ${state.creel.length}/${creelCapacity(state.gear)}`, 920, 38, { size: 17 });
  ctx.fillStyle = '#ffcf4d';
  ctx.beginPath();
  ctx.arc(1062, 38, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9931d';
  ctx.beginPath();
  ctx.arc(1062, 38, 6.4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, String(state.coins), 1080, 38, { size: 19, weight: 800 });
  text(ctx, state.muted ? 'M muted' : 'H help', 1244, 38, { size: 14, color: 'rgba(255,255,255,0.75)', align: 'right' });

  // Daily order card.
  if (state.order && !state.panel) {
    const orderSpecies = speciesById(state.order.speciesId);
    ctx.fillStyle = 'rgba(10,24,38,0.55)';
    roundRect(ctx, W - 252, 76, 238, 58, 12);
    ctx.fill();
    text(ctx, state.order.done ? 'Order filled ✓' : 'Marina order', W - 236, 94, {
      size: 14, color: '#ffe2ae', weight: 800,
    });
    text(ctx, `${orderSpecies.name}  ${Math.min(state.order.have, state.order.need)}/${state.order.need}  ·  ${state.order.reward}c`,
      W - 236, 117, { size: 15 });
  }

  // Toast.
  if (state.toast && state.toast.t > 0) {
    const alpha = Math.min(1, state.toast.t / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    const width = ctx.measureText(state.toast.text).width + 44;
    ctx.fillStyle = 'rgba(12,30,44,0.82)';
    roundRect(ctx, (W - width) / 2, 78, width, 42, 21);
    ctx.fill();
    text(ctx, state.toast.text, W / 2, 100, { size: 19, align: 'center', weight: 700 });
    ctx.restore();
  }

  // Contextual hint bar.
  let hint = '';
  if (state.panel === 'shop') hint = 'Click a row or ↑↓ + Enter · B / Esc close';
  else if (state.panel === 'log') hint = 'L / Esc close';
  else if (state.panel === 'help') hint = 'H / Esc close';
  else if (state.phase === 'idle') hint = 'Mouse aims · hold Space / mouse to charge, release to cast · Q/E bait · B shop · L log · 1–4 spots';
  else if (state.phase === 'charging') hint = 'Release to throw — land in the shallows, mid-water or the drop-off';
  else if (state.phase === 'waiting' || state.phase === 'nibble') hint = 'W/S lure depth · A/D jiggle · R reel in · a nibble (?) is a lie — wait for the bite (!)';
  else if (state.phase === 'bite') hint = 'SPACE / CLICK — set the hook now!';
  else if (state.phase === 'fight') hint = 'HOLD to reel · release in the red · never let it go slack · mind the surge';
  else if (state.phase === 'caught') hint = 'Space / click to keep fishing';
  if (hint && state.mode === 'play') {
    ctx.fillStyle = 'rgba(8,20,32,0.58)';
    roundRect(ctx, (W - 880) / 2, H - 44, 880, 32, 16);
    ctx.fill();
    text(ctx, hint, W / 2, H - 27, { size: 15, align: 'center', color: 'rgba(240,248,246,0.95)' });
  }
  void t;
}

function drawChargeAndFight(ctx, state, t) {
  if (state.phase === 'charging') {
    const x = ANGLER_X + 90;
    const y = 128;
    ctx.fillStyle = 'rgba(10,24,38,0.7)';
    roundRect(ctx, x - 14, y - 30, 308, 66, 14);
    ctx.fill();
    text(ctx, 'CAST POWER', x, y - 12, { size: 13, color: '#ffe2ae', weight: 800 });
    const grad = ctx.createLinearGradient(x, 0, x + 280, 0);
    grad.addColorStop(0, '#7fd4a8');
    grad.addColorStop(0.55, '#ffdf6b');
    grad.addColorStop(1, '#ff8a5c');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y + 2, 280, 16, 8);
    ctx.fill();
    ctx.fillStyle = grad;
    roundRect(ctx, x, y + 2, Math.max(10, 280 * state.charge), 16, 8);
    ctx.fill();
  }
  if (state.phase === 'fight' && state.fight) {
    const fight = state.fight;
    const species = speciesById(fight.speciesId);
    const x = (W - 620) / 2;
    const y = H - 128;
    ctx.fillStyle = 'rgba(10,24,38,0.72)';
    roundRect(ctx, x - 18, y - 40, 656, 92, 16);
    ctx.fill();
    text(ctx, `${species.name} · ${fight.kg.toFixed(2)} kg`, x, y - 20, { size: 17, weight: 800 });
    text(ctx, `${Math.max(0, fight.dist).toFixed(1)} m`, x + 620, y - 20, { size: 17, align: 'right', color: '#ffe2ae', weight: 800 });
    // Tension track with safe / warn / red bands.
    const safeTop = state.gear.includes('line') ? 78 : 68;
    const bands = [
      [0, 18, '#5c7a8a'], [18, safeTop, '#57b87a'], [safeTop, 88, '#e8b84b'], [88, 100, '#e84a3f'],
    ];
    for (const [a, b, color] of bands) {
      ctx.fillStyle = color;
      ctx.fillRect(x + (a / 100) * 620, y, ((b - a) / 100) * 620, 18);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, 620, 18);
    const mx = x + (Math.min(100, fight.tension) / 100) * 620;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(mx, y - 7);
    ctx.lineTo(mx - 8, y - 18);
    ctx.lineTo(mx + 8, y - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(mx - 2, y - 4, 4, 26);
    text(ctx, 'SLACK', x + 52, y + 32, { size: 11, align: 'center', color: 'rgba(255,255,255,0.7)', weight: 800 });
    text(ctx, 'TENSION', x + 310, y + 32, { size: 11, align: 'center', color: 'rgba(255,255,255,0.7)', weight: 800 });
    text(ctx, 'SNAP!', x + 586, y + 32, { size: 11, align: 'center', color: '#ff9a8a', weight: 800 });
    if (fight.slack > 0.15) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, x, y + 40, 220, 7, 4);
      ctx.fill();
      ctx.fillStyle = '#8fd0e8';
      roundRect(ctx, x, y + 40, 220 * Math.min(1, fight.slack), 7, 4);
      ctx.fill();
    }
    if (fight.surging > 0) {
      text(ctx, 'SURGE!', W / 2, y - 66 + Math.sin(t * 14) * 2, {
        size: 26, color: '#ff9a5c', align: 'center', weight: 900,
      });
    }
  }
}

export function shopRows(state) {
  const rows = [];
  const x = 322;
  const w = 636;
  let y = 176;
  const push = (row) => {
    rows.push({ x, y, w, h: 30, ...row });
    y += 33;
  };
  const creelValue = state.creel.reduce((sum, item) => sum + item.price, 0);
  push({
    id: 'sell', kind: 'sell',
    label: `Sell the creel (${state.creel.length} fish)`,
    detail: state.creel.length ? 'The Chandlery pays cash on the barrel' : 'Nothing to sell yet',
    price: creelValue, priceLabel: state.creel.length ? `+${creelValue}c` : '—',
    disabled: state.creel.length === 0,
  });
  for (const bait of BAITS) {
    push({
      id: `bait:${bait.id}`, kind: 'bait', baitId: bait.id,
      label: `${bait.name} ×${bait.pack}`,
      detail: `${bait.blurb}  (have ${state.baitCounts[bait.id] || 0})`,
      price: bait.price, priceLabel: `${bait.price}c`,
      disabled: state.coins < bait.price, color: bait.color,
    });
  }
  for (const gear of GEAR) {
    const owned = state.gear.includes(gear.id);
    push({
      id: `gear:${gear.id}`, kind: 'gear', gearId: gear.id,
      label: gear.name,
      detail: owned ? 'Already yours' : gear.blurb,
      price: gear.price, priceLabel: owned ? 'OWNED' : `${gear.price}c`,
      disabled: owned || state.coins < gear.price,
    });
  }
  SPOTS.forEach((spot, i) => {
    if (state.unlocked[i]) return;
    push({
      id: `spot:${i}`, kind: 'spot', spotIdx: i,
      label: `Unlock ${spot.name}`,
      detail: spot.blurb,
      price: spot.unlockCost, priceLabel: `${spot.unlockCost}c`,
      disabled: state.coins < spot.unlockCost,
    });
  });
  push({
    id: 'close', kind: 'close', label: 'Back to the water',
    detail: '', price: 0, priceLabel: '', disabled: false,
  });
  return rows;
}

function panelShell(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(6,16,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f6ecd8';
  roundRect(ctx, 290, 76, 700, 568, 20);
  ctx.fill();
  ctx.strokeStyle = '#b98a4e';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#2e6f6a';
  roundRect(ctx, 290, 76, 700, 64, 20);
  ctx.fill();
  ctx.fillRect(290, 116, 700, 24);
  text(ctx, title, W / 2, 104, { size: 30, align: 'center', weight: 900, color: '#fff6e0' });
  if (subtitle) text(ctx, subtitle, W / 2, 130, { size: 14, align: 'center', color: 'rgba(255,246,224,0.85)' });
}

function drawShop(ctx, state) {
  panelShell(ctx, '⚓ The Chandlery', `Coins: ${state.coins} · sell the creel, stock bait, upgrade gear`);
  const rows = shopRows(state);
  rows.forEach((row, i) => {
    const selected = i === state.shopSel;
    ctx.fillStyle = selected ? '#ffe9b8' : 'rgba(255,255,255,0.55)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 9);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#c9931d';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    if (row.color) {
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(row.x + 20, row.y + row.h / 2, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    const ink = row.disabled ? 'rgba(70,60,45,0.45)' : '#33302a';
    text(ctx, row.label, row.x + (row.color ? 38 : 16), row.y + row.h / 2, {
      size: 16, color: ink, weight: 800,
    });
    text(ctx, row.detail, row.x + 252, row.y + row.h / 2, {
      size: 13, color: row.disabled ? 'rgba(70,60,45,0.4)' : '#6a6250',
    });
    text(ctx, row.priceLabel, row.x + row.w - 16, row.y + row.h / 2, {
      size: 16, color: row.disabled ? 'rgba(70,60,45,0.45)' : '#9a6a14',
      align: 'right', weight: 900,
    });
  });
}

function drawLog(ctx, state, t) {
  const found = SPECIES.filter((s) => state.log[s.id] && state.log[s.id].count > 0).length;
  panelShell(ctx, '📖 Cove Log', `${found} of ${SPECIES.length} species · the Tideglass King rises only at dawn, in the drop-off`);
  SPECIES.forEach((species, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 316 + col * 166;
    const y = 160 + row * 158;
    const entry = state.log[species.id];
    const known = entry && entry.count > 0;
    ctx.fillStyle = known ? 'rgba(255,255,255,0.75)' : 'rgba(120,130,140,0.22)';
    roundRect(ctx, x, y, 154, 146, 14);
    ctx.fill();
    drawFish(ctx, {
      speciesId: species.id, x: x + 77, y: y + 46, dir: 1,
      scale: 0.92, phase: i * 1.3, id: i + 1,
    }, t, { silhouette: !known });
    text(ctx, known ? species.name : '???', x + 77, y + 86, {
      size: 15, align: 'center', weight: 800, color: '#33302a',
    });
    if (known) {
      text(ctx, `×${entry.count} · best ${entry.best.toFixed(2)} kg`, x + 77, y + 108, {
        size: 12.5, align: 'center', color: '#6a6250',
      });
      text(ctx, `loves ${baitById(species.bait).name}`, x + 77, y + 127, {
        size: 12.5, align: 'center', color: '#2e6f6a',
      });
    } else {
      text(ctx, species.periods.join(' · '), x + 77, y + 108, {
        size: 12.5, align: 'center', color: '#7a7466',
      });
      text(ctx, species.zones.join(' · '), x + 77, y + 127, {
        size: 12.5, align: 'center', color: '#7a7466',
      });
    }
  });
}

function drawHelp(ctx, state) {
  panelShell(ctx, 'How to fish the cove', 'A nibble is a lie. A bite is a promise.');
  const lines = [
    ['Aim & cast', 'Mouse aims the marker. Hold Space / mouse to charge, release to throw.'],
    ['', 'Shallows, mid-water and the drop-off hold different fish.'],
    ['Bait', 'Q/E switches bait. The right bait triples a species’ interest.'],
    ['Waiting', 'W/S sets lure depth, A/D jiggles to tempt, R reels in.'],
    ['Nibble vs bite', '“?” and a small dip = nibble. Hooking then scares the fish.'],
    ['', '“!” with the shrinking ring = bite. Space / click inside the window.'],
    ['The fight', 'Hold to reel, release to give line. Red tension snaps the line;'],
    ['', 'long slack lets the fish shake free. Surge = let it run a little.'],
    ['The day', '5:30–22:00. Dawn, day, dusk and night feed different fish.'],
    ['', 'The Tideglass King only rises at dawn, in the drop-off.'],
    ['Money', 'B: Chandlery — sell the creel, buy bait and gear, unlock spots.'],
    ['', 'Fill the marina’s daily order for a bonus. L: log. 1–4: travel.'],
    ['Keys', 'P pause · M mute · progress saves in your browser.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 184 + i * 34;
    if (head) text(ctx, head, 348, y, { size: 16, weight: 900, color: '#2e6f6a' });
    text(ctx, body, 520, y, { size: 15.5, color: '#3c382e' });
  });
  void state;
}

function drawCaught(ctx, state, t) {
  if (!state.caught) return;
  const species = speciesById(state.caught.speciesId);
  ctx.fillStyle = 'rgba(6,16,28,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = (W - 460) / 2;
  const y = 150;
  ctx.fillStyle = '#f6ecd8';
  roundRect(ctx, x, y, 460, 330, 22);
  ctx.fill();
  ctx.strokeStyle = species.id === 'king' ? '#e8b84b' : '#b98a4e';
  ctx.lineWidth = 5;
  ctx.stroke();
  text(ctx, state.caught.isNew ? 'NEW SPECIES!' : 'Caught!', W / 2, y + 42, {
    size: 30, align: 'center', weight: 900, color: '#2e6f6a',
  });
  drawFish(ctx, {
    speciesId: species.id, x: W / 2, y: y + 128, dir: 1,
    scale: 1.9, phase: 1, id: 7,
  }, t, { fast: true });
  text(ctx, species.name, W / 2, y + 196, { size: 27, align: 'center', weight: 900, color: '#33302a' });
  text(ctx, `${state.caught.kg.toFixed(2)} kg · worth ${state.caught.price}c${state.caught.isBest ? ' · personal best!' : ''}`,
    W / 2, y + 228, { size: 17, align: 'center', color: '#6a6250' });
  text(ctx, species.desc, W / 2, y + 258, { size: 14.5, align: 'center', color: '#7a7466' });
  text(ctx, 'Space / click to keep fishing', W / 2, y + 298, {
    size: 15, align: 'center', weight: 800, color: '#9a6a14',
  });
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(6,16,34,0.38)';
  ctx.fillRect(0, 0, W, H);
  const bob = Math.sin(t * 1.4) * 4;
  text(ctx, 'TIDEGLASS COVE', W / 2, 128 + bob, {
    size: 76, align: 'center', weight: 900, color: '#fff6e0',
  });
  text(ctx, 'a fishing day in a small lantern-lit cove', W / 2, 182 + bob, {
    size: 21, align: 'center', color: '#ffe2ae',
  });
  const lines = [
    'Cast into the shallows, mid-water or the drop-off — each zone, spot and hour holds different fish.',
    'A nibble is a lie and a bite is a promise. Fight on line tension, sell at the Chandlery,',
    'fill the daily order, unlock the marsh, the point and the deep buoy —',
    'and meet the Tideglass King, who only rises at dawn.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, W / 2, 492 + i * 27, { size: 16.5, align: 'center', color: 'rgba(244,250,248,0.95)' });
  });
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, state.day > 1 || state.stats.caught > 0 ? 'Press SPACE to continue your day' : 'Press SPACE to start fishing',
    W / 2, 632, { size: 24, align: 'center', weight: 900, color: '#ffdf6b' });
  ctx.restore();
  text(ctx, 'mouse aims · hold & release to cast · B shop · L log · H help', W / 2, 668, {
    size: 14, align: 'center', color: 'rgba(255,255,255,0.75)',
  });
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,30,0.62)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '🌙 The lanterns come on', W / 2, 220, { size: 44, align: 'center', weight: 900, color: '#fff6e0' });
  text(ctx, `Day ${state.day} is done. The cove keeps its secrets until dawn.`, W / 2, 272, {
    size: 19, align: 'center', color: '#ffe2ae',
  });
  text(ctx, `Fish caught today: ${state.dayCaught} · coins: ${state.coins} · creel: ${state.creel.length} fish`,
    W / 2, 330, { size: 18, align: 'center' });
  if (state.order) {
    const species = speciesById(state.order.speciesId);
    text(ctx, state.order.done
      ? `Marina order filled — ${species.name} delivered.`
      : `Marina order unfilled (${species.name} ${state.order.have}/${state.order.need}). Tomorrow, then.`,
    W / 2, 364, { size: 17, align: 'center', color: 'rgba(240,248,246,0.9)' });
  }
  text(ctx, 'Press SPACE for a new dawn (5:30)', W / 2, 440, {
    size: 23, align: 'center', weight: 900, color: '#ffdf6b',
  });
}

export function draw(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  const pal = drawSky(ctx, state, t);
  drawSkyline(ctx, state, t, pal);
  drawUnderwater(ctx, state, t);
  for (const fish of state.school) {
    if (state.fight && state.fight.fish === fish) continue;
    const isEncounter = state.encounter && state.encounter.fish === fish;
    drawFish(ctx, fish, t, { fast: fish.state === 'flee' || isEncounter });
  }
  if (state.fight) {
    drawFish(ctx, state.fight.fish, t, { fast: true, tilt: state.fight.fishTilt || 0 });
  }
  drawSurface(ctx, state, t);
  const tip = drawPierAndAngler(ctx, state, t);
  drawLineAndLure(ctx, state, t, tip);
  // Splash particles.
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(235,250,255,${Math.max(0, p.life)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawChargeAndFight(ctx, state, t);
  if (state.mode === 'play') drawHud(ctx, state, t);
  if (state.phase === 'caught') drawCaught(ctx, state, t);
  if (state.panel === 'shop') drawShop(ctx, state);
  if (state.panel === 'log') drawLog(ctx, state, t);
  if (state.panel === 'help') drawHelp(ctx, state);
  if (state.phase === 'dayend') drawDayEnd(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  if (state.paused && state.mode === 'play') {
    ctx.fillStyle = 'rgba(6,16,28,0.5)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'Paused', W / 2, H / 2 - 16, { size: 46, align: 'center', weight: 900, color: '#fff6e0' });
    text(ctx, 'P to resume', W / 2, H / 2 + 30, { size: 18, align: 'center', color: '#ffe2ae' });
  }
  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,10,20,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
