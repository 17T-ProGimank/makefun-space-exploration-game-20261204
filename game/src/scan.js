// Scan, dock and harvest: the verbs that turn flying into surveying. Every function
// here takes the world state and returns what happened, so the game loop can play the
// matching sound and the log already carries the story.
import { REFUEL, SHIP } from './config.js';
import { distanceTo } from './world.js';

/** Scan the nearest planet in range: reveal its resource, pay its survey value. */
export function tryScan(world) {
  const state = world.state;
  const planet = world.scannablePlanet();
  if (planet === null) return null;
  if (planet.surveyed) {
    state.addLog(`${planet.name} is already surveyed — ${planet.resource} logged.`, 'info');
    return { planet, already: true };
  }
  planet.surveyed = true;
  state.surveyed += 1;
  state.credits += planet.value;
  state.effects.push({ kind: 'scan', x: planet.x, y: planet.y, radius: planet.radius, age: 0 });
  state.addLog(
    `Surveyed ${planet.name}: ${planet.resource} — worth ${planet.value} credits. (${state.surveyed}/6 worlds)`,
    'good',
  );
  if (planet.kind === 'relic') {
    state.longRange = true;
    state.addLog('Relic array decoded — long-range scan unlocked (range 250).', 'good');
    return { planet, relic: true };
  }
  if (planet.kind === 'ice') {
    state.addLog('Thalassa ice can be cracked for cheap fuel — refuel here costs 5 credits.', 'info');
  }
  return { planet };
}

/** Dock with the nearest planet in range and start harvesting it. */
export function tryDock(world) {
  const state = world.state;
  const planet = world.dockablePlanet();
  if (planet === null) return null;
  if (state.docked === planet) return { planet, already: true };
  state.docked = planet;
  state.harvestProgress = 0;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.addLog(`Docked at ${planet.name}. Harvesting ${planet.resource}…`, 'info');
  return { planet };
}

/** Undock and drift free again. */
export function undock(world) {
  const state = world.state;
  if (state.docked === null) return false;
  state.addLog(`Undocked from ${state.docked.name}.`, 'info');
  state.docked = null;
  state.harvestProgress = 0;
  return true;
}

/**
 * Refuel at the station, or cheaply at an ice world the ship is docked with.
 * Returns the fuel bought, or 0 when there is nothing to buy or no credits to pay.
 */
export function refuel(world) {
  const state = world.state;
  const dockedIce = state.docked !== null && state.docked.kind === 'ice';
  const nearStation = world.distanceToStation() < 120;
  if (!dockedIce && !nearStation) return 0;
  const price = dockedIce ? REFUEL.iceWorld : REFUEL.station;
  const place = dockedIce ? state.docked.name : 'Starfall Station';
  const room = 100 - state.fuel;
  if (room <= 0) {
    state.addLog('Fuel tanks already full.', 'info');
    return 0;
  }
  const affordable = Math.floor(state.credits / price) * 30;
  const bought = Math.min(room, affordable);
  if (bought <= 0) {
    state.addLog(`No credits for fuel at ${place} (${price} credits per 30 fuel).`, 'warn');
    return 0;
  }
  const cost = Math.ceil(bought / 30) * price;
  state.credits -= cost;
  state.fuel += bought;
  state.stranded = false;
  state.addLog(`Refuelled ${Math.round(bought)} fuel at ${place} for ${cost} credits.`, 'good');
  return bought;
}

/** A rescue tow: when the ship is stranded, the station hauls it home for a fee. */
export function rescueTow(world) {
  const state = world.state;
  if (!state.stranded) return false;
  if (state.credits < 40) {
    state.addLog('Rescue tow costs 40 credits — not enough in the hold.', 'warn');
    return false;
  }
  state.credits -= 40;
  state.ship.x = state.galaxy.station.x + 70;
  state.ship.y = state.galaxy.station.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.fuel = 30;
  state.stranded = false;
  state.addLog('Rescue tow hauled the ship home (−40 credits, +30 fuel).', 'good');
  return true;
}

/** Estimate the fuel a plotted course will cost, from distance and a thrust rule. */
export function courseEstimate(world, target) {
  const state = world.state;
  const distance = distanceTo(state.ship.x, state.ship.y, target.x, target.y);
  const seconds = distance / 240;
  const eta = Math.max(4, Math.round(seconds));
  const fuel = Math.min(99, Math.round(distance / 2600 * 34 + 6));
  return { distance: Math.round(distance), eta, fuel };
}

/** The nearest unsurveyed planet, for the "next target" hint. */
export function nextUnsurveyed(world) {
  const state = world.state;
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.galaxy.planets) {
    if (planet.surveyed) continue;
    const d = distanceTo(state.ship.x, state.ship.y, planet.x, planet.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  return best;
}
