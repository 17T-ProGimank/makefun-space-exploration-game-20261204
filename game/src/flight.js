// Flight for EMBERWAKE: thrust with drift, braking, the giant's gravity assist,
// drifting Reach storm cells, and the course plotter that prices a route.

import { CONFIG } from './config.js';
import { clamp, distance, angleTo } from './random.js';
import { logLine } from './sector.js';

export function scanRangeOf(state) {
  return state.refits.scanner ? CONFIG.scannerRange : CONFIG.scanRange;
}

export function stormAt(state, x, y) {
  for (const s of state.storms) {
    if (distance(x, y, s.x, s.y) < s.radius) return s;
  }
  return null;
}

export function stepStorms(state, dt) {
  for (const s of state.storms) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.phase += dt * 0.9 * s.spin;
    if (s.x < s.radius) { s.x = s.radius; s.vx = Math.abs(s.vx); }
    if (s.x > CONFIG.reachWidth - s.radius) { s.x = CONFIG.reachWidth - s.radius; s.vx = -Math.abs(s.vx); }
    if (s.y < s.radius) { s.y = s.radius; s.vy = Math.abs(s.vy); }
    if (s.y > CONFIG.reachHeight - s.radius) { s.y = CONFIG.reachHeight - s.radius; s.vy = -Math.abs(s.vy); }
  }
}

// One physics step for the ship. keys: {thrust, left, right, brake}.
// Returns a note for the HUD when something worth saying happened.
export function stepShip(state, keys, dt) {
  const ship = state.ship;
  const storm = stormAt(state, ship.x, ship.y);
  const wasInStorm = state.inStorm;
  state.inStorm = storm !== null;
  if (state.inStorm && !wasInStorm && !state.stormWarned) {
    state.stormWarned = true;
    logLine(state, 'Storm front! Hull taking damage — burn clear or ride it out.');
  }
  if (!state.inStorm) state.stormWarned = false;

  const fuelBurn = state.inStorm ? CONFIG.stormFuelMultiplier : 1;
  if (keys.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustFuelPerSecond * fuelBurn * dt);
  }
  if (keys.left) ship.angle -= 2.6 * dt;
  if (keys.right) ship.angle += 2.6 * dt;
  if (keys.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, 320 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.brakeFuelPerSecond * dt);
    }
  }

  // Cindral's pull: the ringed giant bends every nearby course for free.
  const giant = state.giant;
  const dGiant = distance(ship.x, ship.y, giant.x, giant.y);
  if (dGiant < CONFIG.giantPullRadius + giant.radius && dGiant > giant.radius + 10) {
    const pull = 90 * (1 - dGiant / (CONFIG.giantPullRadius + giant.radius));
    const a = angleTo(ship.x, ship.y, giant.x, giant.y);
    ship.vx += Math.cos(a) * pull * dt;
    ship.vy += Math.sin(a) * pull * dt;
  }

  // Gentle drag keeps drift honest without killing it.
  ship.vx *= Math.pow(0.995, dt * 60);
  ship.vy *= Math.pow(0.995, dt * 60);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 40, CONFIG.reachWidth - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, CONFIG.reachHeight - 40);
  if (ship.x <= 40 || ship.x >= CONFIG.reachWidth - 40) ship.vx = 0;
  if (ship.y <= 40 || ship.y >= CONFIG.reachHeight - 40) ship.vy = 0;

  if (state.inStorm) {
    const damage = CONFIG.stormHullPerSecond * (state.refits.shield ? 0.5 : 1) * dt;
    ship.hull = Math.max(0, ship.hull - damage);
    if (ship.hull <= 0) return 'hull';
  }
  return null;
}

// Price a plotted course: distance, ETA at cruise speed, fuel, and whether the
// line bends past Cindral for a slingshot discount.
export function plotCourse(state, target) {
  const ship = state.ship;
  const dist = distance(ship.x, ship.y, target.x, target.y);
  const eta = Math.max(1, Math.round(dist / 260));
  let fuel = Math.round((dist / 2600) * 34);
  let slingshot = false;
  const giant = state.giant;
  if (giant && target.id !== giant.id) {
    const d = distancePointToSegment(giant.x, giant.y, ship.x, ship.y, target.x, target.y);
    if (d < CONFIG.slingshotRadius + giant.radius) {
      slingshot = true;
      fuel = Math.round(fuel * CONFIG.slingshotFuelFactor);
    }
  }
  return { targetId: target.id, dist: Math.round(dist), eta, fuel, slingshot };
}

function distancePointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return distance(px, py, x1 + t * dx, y1 + t * dy);
}

export function clearPlotIfArrived(state) {
  if (!state.plot) return;
  const target = state.worlds.find((w) => w.id === state.plot.targetId);
  if (!target) { state.plot = null; return; }
  if (distance(state.ship.x, state.ship.y, target.x, target.y) < target.radius + 60) {
    state.plot = null;
  }
}
