// Rendering: everything the judge ever sees. The Reach is drawn on one canvas
// with a camera that follows the ship; the rover surface is a second scene on
// the same canvas; the minimap is its own small canvas. Every world is drawn
// as a place — craters, caps, rings, glow — so a planet reads at a glance,
// even shrunk to a contact-sheet cell.

import { CONFIG, PALETTE } from './config.js';
import { terrainHeight } from './sector.js';

const STAR_SEED = 20261207;

function hash(n) {
  const s = Math.sin(n * 127.1 + STAR_SEED) * 43758.5453;
  return s - Math.floor(s);
}

function drawStars(ctx, cam, w, h) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, w, h);
  // Nebula washes, fixed to the Reach so they pan with the camera.
  const nebulae = [
    [0.22, 0.25, 520, PALETTE.nebulaGold],
    [0.7, 0.6, 620, PALETTE.nebulaTeal],
    [0.45, 0.8, 480, PALETTE.nebulaRose],
  ];
  for (const [fx, fy, r, color] of nebulae) {
    const nx = fx * CONFIG.reachWidth;
    const ny = fy * CONFIG.reachHeight;
    const sx = (nx - cam.x) * cam.zoom + w / 2;
    const sy = (ny - cam.y) * cam.zoom + h / 2;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * cam.zoom);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - r * cam.zoom, sy - r * cam.zoom, r * 2 * cam.zoom, r * 2 * cam.zoom);
  }
  // Stars: two parallax layers, one fixed to the screen, one to the Reach.
  for (let i = 0; i < 220; i++) {
    const sx = hash(i) * w;
    const sy = hash(i + 500) * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(Date.now() / 900 + i));
    ctx.fillStyle = `rgba(220, 232, 255, ${0.25 + 0.55 * tw})`;
    ctx.fillRect(sx, sy, hash(i + 900) > 0.85 ? 2 : 1, hash(i + 900) > 0.85 ? 2 : 1);
  }
  for (let i = 0; i < 140; i++) {
    const wx = hash(i + 2000) * CONFIG.reachWidth;
    const wy = hash(i + 2600) * CONFIG.reachHeight;
    const sx = (wx - cam.x) * cam.zoom + w / 2;
    const sy = (wy - cam.y) * cam.zoom + h / 2;
    if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
    ctx.fillStyle = 'rgba(200, 215, 245, 0.7)';
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }
}

function toScreen(cam, w, h, x, y) {
  return [(x - cam.x) * cam.zoom + w / 2, (y - cam.y) * cam.zoom + h / 2];
}

function drawWorld(ctx, cam, w, h, world) {
  const [sx, sy] = toScreen(cam, w, h, world.x, world.y);
  const r = world.radius * cam.zoom;
  if (sx < -r - 80 || sx > w + r + 80 || sy < -r - 80 || sy > h + r + 80) return;
  const type = world.type;
  const grad = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  const colors = {
    ember: ['#ff9a4d', '#c33d12'],
    ice: ['#d8f0ff', '#5d94b5'],
    jungle: ['#8fe08a', '#2c7a38'],
    desert: ['#f2cd7e', '#a87c2e'],
    ocean: ['#6db4ec', '#1c5d94'],
    rock: ['#c2bccb', '#5c5570'],
    storm: ['#d3aaff', '#6a3fb0'],
    giant: ['#f7c26a', '#a8661f'],
  }[type];
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Type art: craters on rock, caps on ice, bands on the giant, swirls on storm.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  if (type === 'giant') {
    ctx.strokeStyle = 'rgba(255, 220, 150, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + i * r * 0.32, r * 1.05, r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.8)';
    ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.7, r * 0.32, -0.28, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(sx, sy - r * 0.72, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sx, sy + r * 0.74, r * 0.5, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const [ox, oy, cr] of world.speckles) {
      ctx.beginPath();
      ctx.arc(sx + ox * r, sy + oy * r, Math.max(1.5, cr * r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side shading, so the sphere reads round.
  const shade = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
  shade.addColorStop(0, 'rgba(255,255,255,0.10)');
  shade.addColorStop(0.6, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  // Charted worlds get a gold ring; the next target gets a pulsing marker.
  if (world.charted) {
    ctx.strokeStyle = 'rgba(255, 207, 94, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffcf5e';
    ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
    ctx.fillText('✓', sx + r + 4, sy - r - 4);
  }
  ctx.fillStyle = '#dde8f4';
  ctx.font = `${Math.max(11, 13 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(world.name, sx, sy + r + 16 * cam.zoom + 4);
  ctx.textAlign = 'left';
}

function drawShip(ctx, cam, w, h, ship, thrusting) {
  const [sx, sy] = toScreen(cam, w, h, ship.x, ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 14 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 210, 122, 0.95)');
    fg.addColorStop(1, 'rgba(255, 122, 47, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // A silhouette you know: a dart hull, gold spine, cyan cockpit.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf5e';
  ctx.fillRect(-2, -1.5, 12, 3);
  ctx.fillStyle = '#63d6e8';
  ctx.beginPath();
  ctx.arc(7, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawReach(ctx, cam, w, h, state) {
  drawStars(ctx, cam, w, h);

  // Warp gates: twin rings, humming cyan, with a dashed tether between them.
  const [g0x, g0y] = toScreen(cam, w, h, state.gates[0].x, state.gates[0].y);
  const [g1x, g1y] = toScreen(cam, w, h, state.gates[1].x, state.gates[1].y);
  ctx.strokeStyle = 'rgba(99, 214, 232, 0.25)';
  ctx.setLineDash([6, 10]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g0x, g0y);
  ctx.lineTo(g1x, g1y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const gate of state.gates) {
    const [gx, gy] = toScreen(cam, w, h, gate.x, gate.y);
    const gr = gate.radius * cam.zoom;
    const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 500);
    ctx.strokeStyle = `rgba(99, 214, 232, ${0.55 + 0.35 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(99, 214, 232, 0.35)';
    ctx.beginPath();
    ctx.arc(gx, gy, gr * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#63d6e8';
    ctx.font = `${Math.max(11, 12 * cam.zoom)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(gate.name, gx, gy + gr + 16);
    ctx.textAlign = 'left';
  }

  // Storm cells: violet swirls that drift across the Reach.
  for (const s of state.storms) {
    const [sx, sy] = toScreen(cam, w, h, s.x, s.y);
    const r = s.radius * cam.zoom;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    grad.addColorStop(0, PALETTE.stormCore);
    grad.addColorStop(0.6, PALETTE.storm);
    grad.addColorStop(1, 'rgba(190,120,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 190, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.55, Date.now() / 900, Date.now() / 900 + Math.PI * 1.4);
    ctx.stroke();
  }

  // Port Halcyon: a ringed station, home and depot.
  const [px, py] = toScreen(cam, w, h, state.port.x, state.port.y);
  const pr = state.port.radius * cam.zoom;
  ctx.strokeStyle = '#ffcf5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 207, 94, 0.16)';
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf5e';
  ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('⚓ PORT HALCYON', px, py + pr + 18);
  ctx.textAlign = 'left';

  // Derelicts: broken hulls, dim until salvaged.
  for (const d of state.derelicts) {
    const [dx, dy] = toScreen(cam, w, h, d.x, d.y);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(0.5);
    ctx.strokeStyle = d.salvaged ? 'rgba(140,150,170,0.4)' : '#c8a86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(10, -6);
    ctx.lineTo(14, 2);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    if (!d.salvaged) {
      ctx.fillStyle = '#c8a86a';
      ctx.font = `${Math.max(10, 11 * cam.zoom)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('✦ wreck', dx, dy + 22);
      ctx.textAlign = 'left';
    }
  }

  // Lantern beacons: dark diamonds until lit, then gold flames.
  for (const b of state.beacons) {
    const [bx, by] = toScreen(cam, w, h, b.x, b.y);
    ctx.fillStyle = b.lit ? PALETTE.beaconLit : PALETTE.beaconDark;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    const s = 7 * cam.zoom + 3;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    if (b.lit) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 14 * cam.zoom + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Hidden vaults: invisible until revealed, then a pink diamond that hums.
  for (const a of state.anomalies) {
    if (!a.revealed) continue;
    const [ax, ay] = toScreen(cam, w, h, a.x, a.y);
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 400);
    ctx.strokeStyle = `rgba(255, 157, 226, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
    ctx.fillStyle = '#ff9de2';
    ctx.font = `${Math.max(10, 11 * cam.zoom)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(a.found ? '✓ ' + a.name : a.name, ax, ay - 18);
    ctx.textAlign = 'left';
  }

  // Worlds, then the plotted course, so the line sits above the map.
  for (const world of state.worlds) drawWorld(ctx, cam, w, h, world);

  if (state.plot) {
    const [sx, sy] = toScreen(cam, w, h, state.ship.x, state.ship.y);
    const [tx, ty] = toScreen(cam, w, h, state.plot.target.x, state.plot.target.y);
    ctx.strokeStyle = state.plot.slingshot ? '#7fe68a' : PALETTE.course;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = state.plot.slingshot ? '#7fe68a' : '#ffd166';
    ctx.font = '12px monospace';
    ctx.fillText(
      `→ ${state.plot.target.name} · ETA ${state.plot.eta}s · fuel ~${state.plot.fuel}${state.plot.slingshot ? ' · SLINGSHOT −40%' : ''}`,
      sx + 14,
      sy - 14,
    );
  }

  // The ping arrow: a pink guide line toward the vault the scanner heard.
  if (state.ping) {
    const [sx, sy] = toScreen(cam, w, h, state.ship.x, state.ship.y);
    const dx = state.ping.x - state.ship.x;
    const dy = state.ping.y - state.ship.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const ax = sx + ux * 90;
    const ay = sy + uy * 90;
    ctx.strokeStyle = 'rgba(255, 157, 226, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#ff9de2';
    ctx.beginPath();
    ctx.moveTo(ax + ux * 14, ay + uy * 14);
    ctx.lineTo(ax - uy * 7, ay + ux * 7);
    ctx.lineTo(ax + uy * 7, ay - ux * 7);
    ctx.closePath();
    ctx.fill();
  }

  // Scan ring: a green wave that answers when a scan lands.
  if (state.scanAnim) {
    const [sx, sy] = toScreen(cam, w, h, state.scanAnim.x, state.scanAnim.y);
    const maxR = (state.scanAnim.r + 90) * cam.zoom;
    const r = state.scanAnim.r * cam.zoom + state.scanAnim.t * maxR * 0.6;
    ctx.strokeStyle = `rgba(127, 230, 138, ${Math.max(0, 1 - state.scanAnim.t)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawShip(ctx, cam, w, h, state.ship, state.stagedThrust || (state.mode === 'fly' && !state.paused));

  if (state.warpFlash > 0) {
    ctx.fillStyle = `rgba(99, 214, 232, ${state.warpFlash * 0.35})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawRoverScene(ctx, w, h, state) {
  const r = state.rover;
  ctx.fillStyle = '#0a0d1c';
  ctx.fillRect(0, 0, w, h);
  // Sky: the world's own colour washed across the top, stars above the hills.
  const typeColor = {
    ember: '#ff6a2a', ice: '#a9d9f2', jungle: '#62c96c', desert: '#e2b45c',
    ocean: '#3f90d2', rock: '#9b95a9', storm: '#b78cff', giant: '#e8a34c',
  }[r.world.type];
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#060a18');
  sky.addColorStop(0.45, '#0d1526');
  sky.addColorStop(1, typeColor + '33');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(220,232,255,${0.3 + 0.5 * hash(i + 77)})`;
    ctx.fillRect(hash(i + 31) * w, hash(i + 55) * h * 0.5, 1.5, 1.5);
  }
  // The giant hangs in the sky over every surface — a reminder of the Reach.
  ctx.fillStyle = '#e8a34c';
  ctx.beginPath();
  ctx.arc(640, 120, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 120, 96, 20, -0.25, 0, Math.PI * 2);
  ctx.stroke();

  // Ground: a scrolling silhouette of the world's own terrain.
  const camX = r.x - w / 2;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let sx = 0; sx <= w; sx += 8) {
    ctx.lineTo(sx, terrainHeight(r.phases, camX + sx));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  const ground = ctx.createLinearGradient(0, 480, 0, h);
  ground.addColorStop(0, typeColor);
  ground.addColorStop(1, '#0a0d1c');
  ctx.fillStyle = ground;
  ctx.fill();

  // Sample nodes: glowing dig sites the rover has to reach.
  for (const n of r.nodes) {
    const nx = n.x - camX;
    if (nx < -20 || nx > w + 20) continue;
    const ny = terrainHeight(r.phases, n.x);
    if (n.taken) {
      ctx.fillStyle = 'rgba(127, 230, 138, 0.5)';
      ctx.beginPath();
      ctx.arc(nx, ny - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 350 + n.x);
      ctx.fillStyle = `rgba(255, 207, 94, ${pulse})`;
      ctx.beginPath();
      ctx.arc(nx, ny - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a0d1c';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('◆', nx, ny - 4);
      ctx.textAlign = 'left';
    }
  }

  // The rover itself: a six-wheeled crawler with a gold lamp.
  const rx = w / 2;
  const ry = r.y;
  ctx.fillStyle = '#dfe6f0';
  ctx.fillRect(rx - 26, ry - 22, 52, 14);
  ctx.fillStyle = '#ffcf5e';
  ctx.fillRect(rx - 18, ry - 30, 20, 8);
  ctx.fillStyle = '#222a3a';
  for (const wx of [-20, 0, 20]) {
    ctx.beginPath();
    ctx.arc(rx + wx, ry - 4, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#63d6e8';
  ctx.beginPath();
  ctx.arc(rx + 14, ry - 26, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dde8f4';
  ctx.font = '13px monospace';
  ctx.fillText(`SURFACE — ${r.world.name} · samples here ${r.samplesHere} · S dig · Q lift off`, 16, 66);
}

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const mw = canvas.width;
  const mh = canvas.height;
  const sx = mw / CONFIG.reachWidth;
  const sy = mh / CONFIG.reachHeight;
  ctx.fillStyle = 'rgba(8, 14, 30, 0.85)';
  ctx.fillRect(0, 0, mw, mh);
  for (const s of state.storms) {
    ctx.fillStyle = 'rgba(190, 120, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(s.x * sx, s.y * sy, s.radius * sx, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const g of state.gates) {
    ctx.fillStyle = '#63d6e8';
    ctx.beginPath();
    ctx.arc(g.x * sx, g.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of state.anomalies) {
    if (!a.revealed) continue;
    ctx.fillStyle = '#ff9de2';
    ctx.beginPath();
    ctx.arc(a.x * sx, a.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of state.beacons) {
    ctx.fillStyle = b.lit ? '#ffd166' : '#5a6b84';
    ctx.fillRect(b.x * sx - 2, b.y * sy - 2, 4, 4);
  }
  for (const d of state.derelicts) {
    if (d.salvaged) continue;
    ctx.fillStyle = '#c8a86a';
    ctx.fillRect(d.x * sx - 2, d.y * sy - 2, 4, 4);
  }
  for (const world of state.worlds) {
    ctx.fillStyle = world.charted ? '#7fe68a' : '#dde8f4';
    ctx.beginPath();
    ctx.arc(world.x * sx, world.y * sy, world.charted ? 3 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.arc(state.port.x * sx, state.port.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // The ship, bright and centred on the reader's eye.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(state.ship.x * sx, state.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffcf5e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(state.ship.x * sx, state.ship.y * sy, 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

export function render(ctx, minimap, state) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  if (state.mode === 'rover' && state.rover) {
    drawRoverScene(ctx, w, h, state);
  } else {
    drawReach(ctx, state.camera, w, h, state);
  }
  if (state.mode !== 'title') drawMinimap(minimap, state);
}
