// Rendering for EMBERWAKE: the Reach star map with its 24 worlds, storms, beacons
// and derelicts, the ship with thrust and drift, the rover's surface, and the minimap.

import { CONFIG, PALETTE } from './config.js';
import { clamp, distance } from './random.js';
import { terrainHeight } from './actions.js';

// ---- shared helpers ----

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.font = `600 ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// ---- space view ----

function drawStars(ctx, state, cam, time) {
  for (const s of state.stars) {
    const sx = (s.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
    const sy = (s.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
    if (sx < -4 || sx > CONFIG.canvasWidth + 4 || sy < -4 || sy > CONFIG.canvasHeight + 4) continue;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.4 + s.twinkle);
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    circle(ctx, sx, sy, s.size * cam.zoom + 0.4, s.warm ? '#ffd9a0' : '#dfe9ff');
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, cam) {
  const blobs = [
    [0.22, 0.3, 420, PALETTE.nebulaEmber], [0.7, 0.24, 380, PALETTE.nebulaTeal],
    [0.55, 0.72, 460, PALETTE.nebulaViolet], [0.3, 0.8, 360, PALETTE.nebulaEmber],
  ];
  for (const [fx, fy, r, color] of blobs) {
    const x = fx * CONFIG.canvasWidth;
    const y = fy * CONFIG.canvasHeight;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawWorld(ctx, w, cam, time) {
  const sx = (w.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (w.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  const r = Math.max(3, w.radius * cam.zoom);
  if (sx < -r - 90 || sx > CONFIG.canvasWidth + r + 90 || sy < -r - 90 || sy > CONFIG.canvasHeight + r + 90) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.1);
  glow.addColorStop(0, w.color + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4);
  // Body with a lit hemisphere and dark side.
  circle(ctx, sx, sy, r, w.color);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = w.dark;
  ctx.beginPath();
  ctx.arc(sx + r * 0.45, sy + r * 0.3, r * 0.95, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: craters for rock, bands for giants, speckles otherwise.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  const marks = w.type === 'giant' ? 0 : 3;
  for (let i = 0; i < marks; i++) {
    const a = w.seedOffset + i * 2.1;
    circle(ctx, sx + Math.cos(a) * r * 0.45, sy + Math.sin(a * 1.3) * r * 0.4, r * 0.16, 'rgba(0,0,0,0.28)');
  }
  if (w.type === 'giant') {
    ctx.strokeStyle = 'rgba(255,220,170,0.55)';
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.15, r * 0.34, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (w.ring && w.type !== 'giant') {
    ctx.strokeStyle = 'rgba(220,230,255,0.5)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.5, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Charted tick, relic shimmer.
  if (w.charted) {
    ctx.strokeStyle = PALETTE.hudGreen;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + r + 8, sy - r - 2);
    ctx.lineTo(sx + r + 14, sy - r + 5);
    ctx.lineTo(sx + r + 24, sy - r - 8);
    ctx.stroke();
  }
  if (w.hasRelic && !w.relicFound && w.charted) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + w.id);
    ctx.globalAlpha = 0.5 + 0.5 * pulse;
    label(ctx, '◆', sx, sy - r - 16, 13, PALETTE.hudGold);
    ctx.globalAlpha = 1;
  }
  if (cam.zoom > 0.6) {
    label(ctx, w.name.toUpperCase(), sx, sy + r + 13, 11, w.charted ? '#cfe3ff' : PALETTE.hudDim);
    if (w.charted) label(ctx, w.resource, sx, sy + r + 27, 10, PALETTE.hudGold);
  }
}

function drawStormCell(ctx, s, cam, time) {
  const sx = (s.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (s.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  const r = s.radius * cam.zoom;
  if (sx < -r - 40 || sx > CONFIG.canvasWidth + r + 40 || sy < -r - 40 || sy > CONFIG.canvasHeight + r + 40) return;
  const g = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
  g.addColorStop(0, PALETTE.stormCore);
  g.addColorStop(0.7, PALETTE.storm);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  // Spiral arms.
  ctx.strokeStyle = 'rgba(240,210,255,0.65)';
  ctx.lineWidth = 2;
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    for (let t = 0; t <= 1.01; t += 0.08) {
      const a = s.phase + arm * (Math.PI * 2 / 3) + t * 3.4 * s.spin;
      const rr = r * (0.15 + 0.85 * t);
      const px = sx + Math.cos(a) * rr;
      const py = sy + Math.sin(a) * rr;
      if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Lightning flicker.
  if (Math.sin(time * 7 + s.id * 5) > 0.86) {
    ctx.strokeStyle = 'rgba(255,255,220,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const lx = sx + Math.cos(s.phase * 2) * r * 0.4;
    const ly = sy + Math.sin(s.phase * 2) * r * 0.4;
    ctx.moveTo(lx, ly - 14);
    ctx.lineTo(lx + 6, ly);
    ctx.lineTo(lx - 4, ly + 4);
    ctx.lineTo(lx + 8, ly + 18);
    ctx.stroke();
  }
  label(ctx, '⚠ STORM', sx, sy - r - 12, 11, '#e8c8ff');
}

function drawBeacon(ctx, b, cam, time) {
  const sx = (b.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (b.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  if (sx < -30 || sx > CONFIG.canvasWidth + 30 || sy < -30 || sy > CONFIG.canvasHeight + 30) return;
  if (b.lit) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.5 + b.id);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 46 * cam.zoom + 18);
    g.addColorStop(0, `rgba(255,209,102,${0.5 * pulse})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 64, sy - 64, 128, 128);
    ctx.fillStyle = PALETTE.beaconLit;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 10);
    ctx.lineTo(sx + 7, sy);
    ctx.lineTo(sx, sy + 10);
    ctx.lineTo(sx - 7, sy);
    ctx.closePath();
    ctx.fill();
    ring(ctx, sx, sy, 16 + 4 * Math.sin(time * 2 + b.id), 'rgba(255,209,102,0.6)', 1.5);
  } else {
    ctx.fillStyle = PALETTE.beaconUnlit;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 8);
    ctx.lineTo(sx + 6, sy);
    ctx.lineTo(sx, sy + 8);
    ctx.lineTo(sx - 6, sy);
    ctx.closePath();
    ctx.fill();
    ring(ctx, sx, sy, 12, 'rgba(120,140,170,0.5)', 1);
  }
  if (cam.zoom > 0.6) label(ctx, b.lit ? 'LANTERN LIT' : 'LANTERN', sx, sy + 22, 9, b.lit ? PALETTE.hudGold : PALETTE.hudDim);
}

function drawDerelict(ctx, d, cam) {
  const sx = (d.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (d.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  if (sx < -40 || sx > CONFIG.canvasWidth + 40 || sy < -40 || sy > CONFIG.canvasHeight + 40) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.5 + d.id * 0.7);
  ctx.fillStyle = d.salvaged ? '#3a4356' : '#8a7a5a';
  ctx.fillRect(-16, -4, 32, 8);
  ctx.fillStyle = d.salvaged ? '#2c3342' : '#6b5f45';
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.lineTo(26, 0);
  ctx.lineTo(16, 4);
  ctx.closePath();
  ctx.fill();
  if (!d.salvaged) {
    ctx.fillStyle = '#ffb347';
    circle(ctx, -6, 0, 2.5, '#ffb347');
    circle(ctx, 6, 0, 2, '#ffb347');
  }
  ctx.restore();
  if (cam.zoom > 0.6 && !d.salvaged) label(ctx, 'DERELICT', sx, sy + 26, 9, '#e8c890');
}

function drawPort(ctx, state, cam, time) {
  const p = state.port;
  const sx = (p.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (p.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  const r = 34 * cam.zoom;
  ring(ctx, sx, sy, r, '#7fb2e5', 3);
  ring(ctx, sx, sy, r * 0.62, '#7fb2e5', 2);
  ctx.fillStyle = '#274b73';
  circle(ctx, sx, sy, r * 0.42, '#274b73');
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  circle(ctx, sx + r * 0.7, sy - r * 0.7, 3 + blink, '#ffd166');
  if (cam.zoom > 0.6) {
    label(ctx, 'CINDERHOME', sx, sy + r + 14, 11, '#9fc4e8');
    label(ctx, 'PORT · DOCK WITH E', sx, sy + r + 28, 10, PALETTE.hudDim);
  }
}

function drawShip(ctx, state, cam, time, thrusting) {
  const ship = state.ship;
  const sx = (ship.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (ship.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-12 - flick * 0.55, 0);
    ctx.lineTo(-12, 3);
    ctx.closePath();
    ctx.fill();
  }
  // Emberwake silhouette: long nose, swept wings, ember stripe.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-14, -3);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-14, 3);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hudEmber;
  ctx.fillRect(-2, -1.5, 10, 3);
  ctx.fillStyle = '#9fd8ff';
  circle(ctx, 8, 0, 3, '#9fd8ff');
  ctx.restore();
  // Storm warning ring around the ship.
  if (state.inStorm) {
    const shake = Math.sin(time * 31) * 2;
    ring(ctx, sx + shake, sy, 26, 'rgba(255,107,107,0.8)', 2);
  }
}

function drawPlot(ctx, state, cam) {
  if (!state.plot) return;
  const target = state.worlds.find((w) => w.id === state.plot.targetId);
  if (!target) return;
  const x1 = (state.ship.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const y1 = (state.ship.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  const x2 = (target.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const y2 = (target.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = PALETTE.course;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ring(ctx, x2, y2, target.radius * cam.zoom + 10, PALETTE.course, 2);
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2 - 14;
  const text = `${target.name.toUpperCase()} · ETA ${state.plot.eta}s · FUEL ~${state.plot.fuel}${state.plot.slingshot ? ' · SLINGSHOT −40%' : ''}`;
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(8,14,30,0.85)';
  ctx.fillRect(midX - w / 2, midY - 11, w, 22);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(midX - w / 2, midY - 11, w, 22);
  label(ctx, text, midX, midY + 1, 12, PALETTE.course);
}

function drawScanAnim(ctx, state, cam, time) {
  const a = state.scanAnim;
  if (!a) return;
  a.t += 0.016;
  const sx = (a.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const sy = (a.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  const r = (a.r + a.t * 260) * cam.zoom;
  ctx.globalAlpha = Math.max(0, 1 - a.t / 1.2);
  ring(ctx, sx, sy, r, PALETTE.scanRing, 3);
  ring(ctx, sx, sy, r * 0.6, PALETTE.scanRing, 1.5);
  ctx.globalAlpha = 1;
  if (a.t > 1.2) {
    if (a.loop) a.t = 0;
    else state.scanAnim = null;
  }
}

export function drawSpace(ctx, state, time, thrusting) {
  const cam = state.camera;
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  drawNebula(ctx, cam);
  drawStars(ctx, state, cam, time);
  for (const s of state.storms) drawStormCell(ctx, s, cam, time);
  for (const b of state.beacons) drawBeacon(ctx, b, cam, time);
  for (const d of state.derelicts) drawDerelict(ctx, d, cam);
  for (const w of state.worlds) drawWorld(ctx, w, cam, time);
  drawPort(ctx, state, cam, time);
  drawPlot(ctx, state, cam);
  drawShip(ctx, state, cam, time, thrusting);
  drawScanAnim(ctx, state, cam, time);
  // Reach border.
  ctx.strokeStyle = 'rgba(120,150,200,0.35)';
  ctx.lineWidth = 2;
  const bx = (0 - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
  const by = (0 - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
  ctx.strokeRect(bx, by, CONFIG.reachWidth * cam.zoom, CONFIG.reachHeight * cam.zoom);
}

// ---- rover surface view ----

export function drawRover(ctx, state, time) {
  const r = state.rover;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  // Sky: ember dusk over a dark world.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1a0f2e');
  sky.addColorStop(0.45, '#4a1f3a');
  sky.addColorStop(0.75, '#8a3a22');
  sky.addColorStop(1, '#2a140f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Stars and the parent world hanging in the sky.
  for (let i = 0; i < 90; i++) {
    const sx = (i * 137.5) % W;
    const sy = (i * 71.3) % 260;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time + i));
    circle(ctx, sx, sy, 1.4, '#e8ecff');
  }
  ctx.globalAlpha = 1;
  const px = W - 190;
  const py = 120;
  circle(ctx, px, py, 64, r.color);
  ctx.fillStyle = r.dark;
  ctx.beginPath();
  ctx.arc(px + 26, py + 16, 52, 0, Math.PI * 2);
  ctx.fill();
  ring(ctx, px, py, 84, 'rgba(230,220,255,0.35)', 2);
  label(ctx, r.worldName.toUpperCase() + ' — SURFACE', 24, 74, 15, '#f5e8d8', 'left');
  label(ctx, 'ROVER · A/D drive · W hop · S dig · Q lift off', 24, 98, 12, PALETTE.hudDim, 'left');
  // Terrain.
  const camX = clamp(r.x - W / 2, 0, CONFIG.roverWidth - W);
  ctx.fillStyle = r.dark;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) {
    const wx = camX + sx;
    ctx.lineTo(sx, terrainHeight(r.phases, wx) - 120);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = r.color;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) {
    const wx = camX + sx;
    ctx.lineTo(sx, terrainHeight(r.phases, wx) - 120);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Sample nodes: glowing crystals in the dirt.
  for (const n of r.nodes) {
    if (n.taken) continue;
    const sx = n.x - camX;
    const sy = terrainHeight(r.phases, n.x) - 120;
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + n.x);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#7ee787';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 18);
    ctx.lineTo(sx + 6, sy - 4);
    ctx.lineTo(sx, sy + 2);
    ctx.lineTo(sx - 6, sy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    label(ctx, 'SAMPLE', sx, sy - 28, 9, '#b9f5c4');
  }
  // The relic: a golden obelisk humming under the ground.
  if (r.relic && !r.relic.found) {
    const sx = r.relic.x - camX;
    const sy = terrainHeight(r.phases, r.relic.x) - 120;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const g = ctx.createRadialGradient(sx, sy - 20, 2, sx, sy - 20, 60);
    g.addColorStop(0, `rgba(255,200,87,${0.55 * pulse})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 60, sy - 80, 120, 120);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.fillRect(sx - 5, sy - 42, 10, 42);
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 42);
    ctx.lineTo(sx, sy - 56);
    ctx.lineTo(sx + 5, sy - 42);
    ctx.closePath();
    ctx.fill();
    label(ctx, '◆ OLD RELIC — DIG WITH S ◆', sx, sy - 70, 11, PALETTE.hudGold);
  }
  // Rover: six wheels, a cab, a lantern mast.
  const rx = r.x - camX;
  const ry = r.y - 120;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.fillStyle = '#c8ccd4';
  ctx.fillRect(-26, -22, 52, 14);
  ctx.fillStyle = '#5a6b84';
  ctx.fillRect(6, -34, 18, 14);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(9, -32, 12, 10);
  ctx.fillStyle = PALETTE.hudEmber;
  ctx.fillRect(-26, -12, 52, 3);
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -22);
  ctx.lineTo(-20, -38);
  ctx.stroke();
  circle(ctx, -20, -40, 4, '#ffd166');
  ctx.fillStyle = '#20242e';
  for (const wx of [-20, 0, 20]) circle(ctx, wx, -2, 7, '#20242e');
  ctx.fillStyle = '#8a93a3';
  for (const wx of [-20, 0, 20]) circle(ctx, wx, -2, 3, '#8a93a3');
  ctx.restore();
  // Dust kicked up while driving.
  if (Math.abs(r.vx) > 40) {
    ctx.globalAlpha = 0.4;
    circle(ctx, rx - Math.sign(r.vx) * 30, ry + 4, 8 + Math.random() * 6, r.color);
    ctx.globalAlpha = 1;
  }
  // Sample progress strip.
  label(ctx, `SAMPLES HERE ${r.samplesHere} · TOTAL ${state.samples}/40`, W / 2, H - 26, 13, '#e8f0ff');
}

// ---- minimap ----

export function drawMinimap(ctx, state) {
  // Drawn in the minimap canvas's own 210x146 space, not the main canvas's.
  const mw = 210;
  const mh = 146;
  const sx = 0;
  const sy = 0;
  ctx.fillStyle = 'rgba(8,14,30,0.85)';
  ctx.fillRect(sx, sy, mw, mh);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(sx, sy, mw, mh);
  const kx = (mw - 16) / CONFIG.reachWidth;
  const ky = (mh - 16) / CONFIG.reachHeight;
  const px = (x) => sx + 8 + x * kx;
  const py = (y) => sy + 8 + y * ky;
  for (const s of state.storms) {
    ctx.fillStyle = 'rgba(190,120,255,0.35)';
    ctx.beginPath();
    ctx.arc(px(s.x), py(s.y), Math.max(4, s.radius * kx), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const w of state.worlds) {
    ctx.fillStyle = w.charted ? '#7ee787' : w.color;
    ctx.beginPath();
    ctx.arc(px(w.x), py(w.y), w.type === 'giant' ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of state.beacons) {
    ctx.fillStyle = b.lit ? '#ffd166' : '#5a6b84';
    ctx.fillRect(px(b.x) - 2.5, py(b.y) - 2.5, 5, 5);
  }
  ctx.fillStyle = '#7fb2e5';
  ctx.fillRect(px(state.port.x) - 3.5, py(state.port.y) - 3.5, 7, 7);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff7a2f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.textAlign = 'left';
  ctx.fillText('CINDER REACH', sx + 8, sy + 12);
}
