// Everything the eye sees: the starfield and nebulae, the planets as places with their
// own colours and rings, the station, the ship with its thrust flame and drift vector,
// the scan rings, the plotted course, and the minimap. The HUD text lives in the DOM;
// this file only paints the canvas.
import { FIELD, PALETTE, WORLD } from './config.js';
import { distanceTo } from './world.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** The camera: follow mode trails the ship; fit mode shows the whole galaxy at once. */
export function createCamera() {
  return { mode: 'follow', zoom: 0.85, x: WORLD.width / 2, y: WORLD.height / 2 };
}

export function fitCamera(camera) {
  camera.mode = 'fit';
  camera.zoom = Math.min(FIELD.width / WORLD.width, FIELD.height / WORLD.height);
  camera.x = WORLD.width / 2;
  camera.y = WORLD.height / 2;
}

export function followCamera(camera, ship) {
  camera.mode = 'follow';
  camera.zoom = 0.85;
  camera.x = clamp(ship.x, FIELD.width / 2 / camera.zoom, WORLD.width - FIELD.width / 2 / camera.zoom);
  camera.y = clamp(ship.y, FIELD.height / 2 / camera.zoom, WORLD.height - FIELD.height / 2 / camera.zoom);
}

function toScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + FIELD.width / 2,
    y: (y - camera.y) * camera.zoom + FIELD.height / 2,
  };
}

function drawBackground(ctx, galaxy, time) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const blob of galaxy.nebulae) {
    const gradient = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.radius);
    gradient.addColorStop(0, blob.color);
    gradient.addColorStop(1, 'rgba(5, 7, 15, 0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = gradient;
    ctx.fillRect(blob.x - blob.radius, blob.y - blob.radius, blob.radius * 2, blob.radius * 2);
  }
  ctx.globalAlpha = 1;
  for (const star of galaxy.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.warm ? '#ffe9c4' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, WORLD.width - 8, WORLD.height - 8);
}

function drawPlanet(ctx, planet, time, camera) {
  const screen = toScreen(camera, planet.x, planet.y);
  const radius = planet.radius * camera.zoom;
  if (screen.x < -radius - 80 || screen.x > FIELD.width + radius + 80 || screen.y < -radius - 80 || screen.y > FIELD.height + radius + 80) return;

  if (planet.ring) {
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = planet.light;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(2, 5 * camera.zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.7, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const gradient = ctx.createRadialGradient(
    screen.x - radius * 0.35, screen.y - radius * 0.4, radius * 0.1,
    screen.x, screen.y, radius,
  );
  gradient.addColorStop(0, planet.light);
  gradient.addColorStop(0.45, planet.color);
  gradient.addColorStop(1, planet.dark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Terrain bands: a few arcs across the disc so each world reads as a surface.
  ctx.save();
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = planet.dark;
  for (let band = 0; band < 3; band += 1) {
    const offset = ((planet.seed + band * 0.33) % 1 - 0.5) * radius * 1.4;
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y + offset, radius * 1.05, radius * 0.22, 0.12 * band, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(screen.x - radius * 0.3, screen.y - radius * 0.45, radius * 0.5, radius * 0.28, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // A surveyed world wears a green ring; a storm world crackles.
  if (planet.surveyed) {
    ctx.strokeStyle = PALETTE.good;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (planet.kind === 'storm') {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.7)';
    ctx.lineWidth = 1.5;
    const flicker = Math.sin(time * 9 + planet.seed * 20) > 0.4;
    if (flicker) {
      ctx.beginPath();
      ctx.moveTo(screen.x - radius * 0.5, screen.y - radius * 0.7);
      ctx.lineTo(screen.x - radius * 0.1, screen.y - radius * 0.2);
      ctx.lineTo(screen.x + radius * 0.3, screen.y - radius * 0.6);
      ctx.stroke();
    }
  }

  // Name and state: always legible, even when the frame is shrunk to a contact sheet.
  const labelSize = Math.max(12, 15 * camera.zoom + 4);
  ctx.font = `700 ${labelSize}px ${'"Segoe UI", system-ui, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(planet.name.toUpperCase(), screen.x, screen.y - radius - 10);
  ctx.font = `600 ${Math.max(11, labelSize - 3)}px ${'"Segoe UI", system-ui, sans-serif'}`;
  if (planet.surveyed) {
    ctx.fillStyle = PALETTE.good;
    ctx.fillText(`✓ ${planet.resource} · ${planet.value} cr`, screen.x, screen.y + radius + 18);
  } else {
    ctx.fillStyle = 'rgba(147, 167, 196, 0.95)';
    ctx.fillText('◆ UNSURVEYED', screen.x, screen.y + radius + 18);
  }
}

function drawStation(ctx, station, time, camera) {
  const screen = toScreen(camera, station.x, station.y);
  const radius = station.radius * camera.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = Math.max(2, 3 * camera.zoom);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = (spoke * Math.PI) / 2 + time * 0.15;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * radius * 0.45, Math.sin(angle) * radius * 0.45);
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.5 + blink * 0.5})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, 5 * camera.zoom), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `700 ${Math.max(12, 14 * camera.zoom + 4)}px ${'"Segoe UI", system-ui, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STARFALL STATION', screen.x, screen.y - radius - 10);
  ctx.font = `600 ${Math.max(11, 12)}px ${'"Segoe UI", system-ui, sans-serif'}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('HOME · REFUEL · RESCUE', screen.x, screen.y + radius + 18);
}

function drawShip(ctx, ship, camera, time) {
  const screen = toScreen(camera, ship.x, ship.y);
  const scale = camera.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);

  // The drift vector: a faint line showing where the ship is actually going.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 20) {
    ctx.rotate(0);
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo((ship.vx / speed) * Math.min(70, speed * 0.35), (ship.vy / speed) * Math.min(70, speed * 0.35));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
    flame.addColorStop(0, '#fff0b0');
    flame.addColorStop(0.5, '#ff9d5c');
    flame.addColorStop(1, 'rgba(255, 107, 107, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }

  // The ship itself: a dart hull with swept wings and a lit cockpit.
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#5b7a9e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18 * scale, 0);
  ctx.lineTo(-8 * scale, -11 * scale);
  ctx.lineTo(-4 * scale, 0);
  ctx.lineTo(-8 * scale, 11 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(6 * scale, 0, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCourse(ctx, state, camera) {
  if (state.course === null) return;
  const from = toScreen(camera, state.ship.x, state.ship.y);
  const to = toScreen(camera, state.course.x, state.course.y);
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`COURSE → ${state.course.name.toUpperCase()}`, to.x + 14, to.y - 8);
}

function drawEffects(ctx, state, camera, dt) {
  for (let i = state.effects.length - 1; i >= 0; i -= 1) {
    const effect = state.effects[i];
    effect.age += dt;
    if (effect.kind === 'scan') {
      const progress = effect.age / 1.2;
      if (progress >= 1) {
        state.effects.splice(i, 1);
        continue;
      }
      const screen = toScreen(camera, effect.x, effect.y);
      const radius = (effect.radius + progress * 260) * camera.zoom;
      ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 * (1 - progress)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.7 * (1 - progress)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Paint one frame of the galaxy. `time` is seconds, for twinkle and flicker. */
export function drawScene(ctx, state, camera, time, dt) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  ctx.restore();
  const galaxy = state.galaxy;
  drawBackground(ctx, galaxy, time);
  ctx.save();
  for (const planet of galaxy.planets) drawPlanet(ctx, planet, time, camera);
  drawStation(ctx, galaxy.station, time, camera);
  drawCourse(ctx, state, camera);
  drawShip(ctx, state.ship, camera, time);
  drawEffects(ctx, state, camera, dt);
  ctx.restore();
}

/** The minimap: the whole galaxy on a small canvas, with ship, planets and station. */
export function drawMinimap(mini, state) {
  const ctx = mini.getContext('2d');
  const width = mini.width;
  const height = mini.height;
  const scale = Math.min(width / WORLD.width, height / WORLD.height);
  const offsetX = (width - WORLD.width * scale) / 2;
  const offsetY = (height - WORLD.height * scale) / 2;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.9)';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  ctx.strokeRect(offsetX, offsetY, WORLD.width * scale, WORLD.height * scale);
  for (const planet of state.galaxy.planets) {
    ctx.fillStyle = planet.surveyed ? PALETTE.good : PALETTE.accent;
    ctx.beginPath();
    ctx.arc(offsetX + planet.x * scale, offsetY + planet.y * scale, planet.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(offsetX + state.galaxy.station.x * scale - 3, offsetY + state.galaxy.station.y * scale - 3, 6, 6);
  const shipX = offsetX + state.ship.x * scale;
  const shipY = offsetY + state.ship.y * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(shipX, shipY - 5);
  ctx.lineTo(shipX - 4, shipY + 4);
  ctx.lineTo(shipX + 4, shipY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 8, 0, Math.PI * 2);
  ctx.stroke();
}
