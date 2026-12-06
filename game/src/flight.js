// Flight: the ship's drift, the giant's pull, storm weather, the course plotter
// and the rover's crawl. Nothing here decides what the player earns — that is
// actions.js — it only moves things through the Reach and says what it costs.

import { CONFIG } from './config.js';
import { distanceToSegment } from './random.js';
import { logLine, terrainHeight, surgeActive } from './sector.js';

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
}

export function insideStorm(state, x, y) {
  return state.storms.some((s) => Math.hypot(s.x - x, s.y - y) < s.radius);
}

// One tick of flight. Thrust burns fuel and the ship keeps drifting with the
// engine off; the giant tugs anything that wanders close; storms chew hull and
// drink fuel; skimming the giant's air refills the tank and heats the hull.
export function stepShip(state, keys, dt) {
  const ship = state.ship;
  const stormNow = insideStorm(state, ship.x, ship.y);
  state.inStorm = stormNow;
  const fuelRate = stormNow ? CONFIG.stormFuelMultiplier : 1;
  const stormDamage = CONFIG.stormHullPerSecond * (state.surge ? CONFIG.surgeStormMultiplier : 1)
    * (state.refits.shield ? 0.5 : 1);

  if (keys.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustFuelPerSecond * fuelRate * dt);
  }
  if (keys.left) ship.angle -= 2.6 * dt;
  if (keys.right) ship.angle += 2.6 * dt;
  if (keys.brake && ship.fuel > 0) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
    ship.fuel = Math.max(0, ship.fuel - CONFIG.brakeFuelPerSecond * fuelRate * dt);
  }

  // The giant's pull: a gentle tug inside its reach, stronger the closer you fly.
  const g = state.giant;
  const gdx = g.x - ship.x;
  const gdy = g.y - ship.y;
  const gd = Math.hypot(gdx, gdy);
  if (gd < CONFIG.giantPullRadius && gd > g.radius + 10) {
    const pull = 90 * (1 - gd / CONFIG.giantPullRadius);
    ship.vx += (gdx / gd) * pull * dt;
    ship.vy += (gdy / gd) * pull * dt;
  }

  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(CONFIG.reachWidth - 30, ship.x));
  ship.y = Math.max(30, Math.min(CONFIG.reachHeight - 30, ship.y));

  // Skimming: inside the giant's air the scoops drink ember gas, but the heat
  // climbs fast and an overheated hull starts taking damage.
  const skimBand = gd < g.radius + CONFIG.skimRadius && gd > g.radius;
  state.skimming = skimBand && ship.fuel < ship.maxFuel;
  if (skimBand) {
    const heatRate = CONFIG.skimHeatPerSecond * (state.refits.shield ? 0.6 : 1);
    ship.heat = Math.min(100, ship.heat + heatRate * dt);
    if (ship.fuel < ship.maxFuel) {
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + CONFIG.skimFuelPerSecond * dt);
    }
    if (ship.heat >= 100) {
      ship.hull = Math.max(0, ship.hull - CONFIG.skimHeatDamage * dt);
    }
  } else {
    ship.heat = Math.max(0, ship.heat - 30 * dt);
  }

  if (stormNow) {
    ship.hull = Math.max(0, ship.hull - stormDamage * dt);
  }

  // Storms wander: each cell drifts on its own heading and bounces off the Reach.
  for (const s of state.storms) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 120 || s.x > CONFIG.reachWidth - 120) s.vx *= -1;
    if (s.y < 120 || s.y > CONFIG.reachHeight - 120) s.vy *= -1;
  }

  if (state.scanAnim) {
    state.scanAnim.t += dt;
    if (state.scanAnim.t > 1.4) state.scanAnim = null;
  }
  if (state.warpFlash > 0) state.warpFlash = Math.max(0, state.warpFlash - dt * 1.5);
  if (state.ping) {
    state.ping.t += dt;
    if (state.ping.t > 7) state.ping = null;
  }
}

// A plotted course: ETA at cruise speed and a fuel estimate, with the slingshot
// discount when the leg bends past the giant. The estimate is honest — the
// same numbers the ship actually burns at — so the plotter never lies.
export function plotCourse(state, target) {
  const ship = state.ship;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const cruise = 260;
  const eta = Math.max(1, Math.round(dist / cruise));
  let fuel = Math.round((dist / cruise) * CONFIG.thrustFuelPerSecond * 0.3);
  const bendsPastGiant = distanceToSegment(
    state.giant.x, state.giant.y, ship.x, ship.y, target.x, target.y,
  ) < CONFIG.slingshotRadius;
  if (bendsPastGiant) fuel = Math.round(fuel * CONFIG.slingshotFuelFactor);
  return { target, dist: Math.round(dist), eta, fuel, slingshot: bendsPastGiant };
}

// One tick of the rover: drive, hop, and gravity that always pulls it back to
// the ground it belongs on.
export function stepRover(state, keys, dt) {
  const r = state.rover;
  if (!r) return;
  const speed = state.refits.treads ? 260 : 180;
  if (keys.left) r.vx = Math.max(-speed, r.vx - 700 * dt);
  if (keys.right) r.vx = Math.min(speed, r.vx + 700 * dt);
  if (keys.thrust && r.onGround) {
    r.vy = -260;
    r.onGround = false;
  }
  r.vy += 620 * dt;
  r.x += r.vx * dt;
  r.y += r.vy * dt;
  const ground = terrainHeight(r.phases, r.x);
  if (r.y >= ground) {
    r.y = ground;
    r.vy = 0;
    r.onGround = true;
  }
  r.x = Math.max(60, Math.min(CONFIG.roverWidth - 60, r.x));
  r.vx *= Math.max(0, 1 - 1.4 * dt);
}

// Advance the expedition clock. A sol is 20 seconds; every sixth sol the Ember
// Tide surges — ember yields double, storms hit harder — and the Reach says so.
export function stepClock(state, dt) {
  state.timeLeft -= dt;
  const sol = CONFIG.solsTotal - Math.floor(state.timeLeft / CONFIG.solSeconds);
  const clampedSol = Math.max(1, Math.min(CONFIG.solsTotal, sol));
  if (clampedSol !== state.sol) {
    state.sol = clampedSol;
    const surging = surgeActive(state);
    if (surging !== state.surge) {
      state.surge = surging;
      if (surging) {
        logLine(state, 'EMBER TIDE SURGE — ember yields doubled, storms raging. Make it count.');
      } else {
        logLine(state, 'The tide ebbs. The Reach settles back to its cold quiet.');
      }
    }
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    return 'expired';
  }
  return 'ok';
}
