// The game's rules and state, with no drawing and no browser in it: the ship and its
// inertia, the planets and what they hold, the mission clock, fuel and credits, the
// discovery log, and the win/lose conditions. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens or sound.
import { MISSION, SHIP, WORLD } from './config.js';
import { generateGalaxy } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_HARVEST = 2;
export const EVENT_RELIC = 4;
export const EVENT_STORM = 8;
export const EVENT_STRANDED = 16;
export const EVENT_COMPLETE = 32;
export const EVENT_FAILED = 64;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_DONE = 'done';
export const PHASE_FAIL = 'fail';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function distanceTo(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Format a mission-clock reading as T+MM:SS. */
export function clockText(elapsed) {
  const total = Math.max(0, Math.floor(elapsed));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createWorld(seed) {
  const galaxy = generateGalaxy(seed);
  const ship = {
    x: galaxy.station.x + 70,
    y: galaxy.station.y,
    angle: 0,
    vx: 0,
    vy: 0,
    thrusting: false,
  };
  const state = {
    galaxy,
    ship,
    phase: PHASE_TITLE,
    paused: false,
    elapsed: 0,
    fuel: MISSION.startFuel,
    credits: MISSION.startCredits,
    ore: 0,
    surveyed: 0,
    longRange: false,
    docked: null,
    harvestProgress: 0,
    stranded: false,
    log: [],
    effects: [],
    course: null,
    failReason: '',
    complete: false,
  };

  /** Append a line to the discovery log, stamped with the mission clock. */
  function addLog(text, kind) {
    state.log.push({ time: clockText(state.elapsed), text, kind: kind ?? 'info' });
    if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
  }

  // The log writer lives on the state too, so the scan rules and the screenshot
  // staging can append lines without carrying the world object around.
  state.addLog = addLog;

  function reset() {
    const fresh = generateGalaxy(galaxy.seed);
    state.galaxy = fresh;
    ship.x = fresh.station.x + 70;
    ship.y = fresh.station.y;
    ship.angle = 0;
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    state.phase = PHASE_TITLE;
    state.paused = false;
    state.elapsed = 0;
    state.fuel = MISSION.startFuel;
    state.credits = MISSION.startCredits;
    state.ore = 0;
    state.surveyed = 0;
    state.longRange = false;
    state.docked = null;
    state.harvestProgress = 0;
    state.stranded = false;
    state.log = [];
    state.effects = [];
    state.course = null;
    state.failReason = '';
    state.complete = false;
  }

  function nearestPlanet(maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const planet of state.galaxy.planets) {
      const d = distanceTo(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = planet;
      }
    }
    return best === null ? null : { planet: best, gap: bestDistance };
  }

  function scanRange() {
    return state.longRange ? SHIP.longScanRange : SHIP.scanRange;
  }

  /** The planet the ship can scan right now, or null. */
  function scannablePlanet() {
    const found = nearestPlanet(scanRange());
    return found === null ? null : found.planet;
  }

  /** The planet the ship can dock with right now, or null. */
  function dockablePlanet() {
    const found = nearestPlanet(SHIP.dockGap);
    return found === null ? null : found.planet;
  }

  function distanceToStation() {
    return distanceTo(ship.x, ship.y, state.galaxy.station.x, state.galaxy.station.y);
  }

  /**
   * One fixed step. `controls` carries thrust (-1..1), turn (-1..1) and brake.
   * Returns the events that happened, as bit flags.
   */
  function step(dt, controls) {
    let events = 0;
    if (state.phase !== PHASE_PLAY) return events;
    state.elapsed += dt;

    // Turning and thrust: the ship keeps its velocity when the engine is off, so
    // every burn is a decision about where the drift will carry it.
    ship.angle += controls.turn * SHIP.turn * dt;
    ship.thrusting = controls.thrust > 0 && state.fuel > 0;
    if (ship.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      if (state.fuel === 0 && !state.stranded) {
        state.stranded = true;
        addLog('Fuel exhausted — drifting. Dock at the station for a rescue tow.', 'bad');
        events |= EVENT_STRANDED;
      }
    }
    if (controls.brake) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const cut = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
      }
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 20, WORLD.width - 20);
    ship.y = clamp(ship.y + ship.vy * dt, 20, WORLD.height - 20);
    if (ship.x <= 20 || ship.x >= WORLD.width - 20) ship.vx = 0;
    if (ship.y <= 20 || ship.y >= WORLD.height - 20) ship.vy = 0;

    // A storm world drains fuel from any ship that lingers in its weather.
    for (const planet of state.galaxy.planets) {
      if (planet.kind !== 'storm') continue;
      const gap = distanceTo(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (gap < 120 && state.fuel > 0) {
        state.fuel = Math.max(0, state.fuel - 4 * dt);
        if (Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - dt) * 2)) {
          addLog(`Maelstrom's storm is stripping fuel (${Math.round(state.fuel)} left).`, 'warn');
          events |= EVENT_STORM;
        }
      }
    }

    // Harvesting while docked: the yield ticks in over a few seconds.
    if (state.docked !== null) {
      const planet = state.docked;
      state.harvestProgress += dt;
      if (state.harvestProgress >= 3 && !planet.harvested) {
        planet.harvested = true;
        state.ore += planet.harvest;
        state.credits += planet.harvest;
        addLog(`Harvested ${planet.harvest} units of ${planet.resource} from ${planet.name}.`, 'good');
        events |= EVENT_HARVEST;
        state.harvestProgress = 0;
      }
    }

    // The mission ends on the clock, on completion, or on running dry far from help.
    const timeLeft = MISSION.timeLimit - state.elapsed;
    if (timeLeft <= 0) {
      state.phase = PHASE_FAIL;
      state.failReason = 'The mission clock ran out before the survey was complete.';
      addLog('Mission clock expired.', 'bad');
      events |= EVENT_FAILED;
    } else if (state.surveyed >= MISSION.surveyTarget && distanceToStation() < 120) {
      state.phase = PHASE_DONE;
      state.complete = true;
      addLog(`Survey complete — ${state.surveyed} worlds charted. Welcome home, Surveyor.`, 'good');
      events |= EVENT_COMPLETE;
    }
    return events;
  }

  return {
    state,
    galaxy: state.galaxy,
    reset,
    addLog,
    step,
    scannablePlanet,
    dockablePlanet,
    distanceToStation,
    scanRange,
    nearestPlanet,
    clockText,
  };
}
