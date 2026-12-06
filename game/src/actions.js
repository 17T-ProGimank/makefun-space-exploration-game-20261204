// Actions for EMBERWAKE: everything the pilot can do — scan a world, dock at
// Cinderhome, salvage a derelict, light a lantern beacon, land the rover, dig up
// samples and relics, and file the chart that ends the run.

import { CONFIG, REFITS } from './config.js';
import { clamp, distance, mulberry32, range } from './random.js';
import { addCredits, checkContract, findWorld, logLine } from './sector.js';
import { scanRangeOf } from './flight.js';

export function scanWorld(state) {
  const ship = state.ship;
  const range = scanRangeOf(state);
  let best = null;
  let bestD = range;
  for (const w of state.worlds) {
    const d = distance(ship.x, ship.y, w.x, w.y) - w.radius;
    if (!w.charted && d < bestD) {
      bestD = d;
      best = w;
    }
  }
  if (!best) return 'Nothing in scan range. Close in on an uncharted world.';
  best.charted = true;
  state.worldsCharted += 1;
  state.ember += best.ember;
  addCredits(state, CONFIG.scanReward, 'scan');
  state.scanAnim = { x: best.x, y: best.y, r: best.radius, t: 0 };
  checkContract(state, 'chart', state.worldsCharted);
  logLine(state, `Charted ${best.name} — ${best.resource}, ${best.rarity} (+${best.ember} ember, +${CONFIG.scanReward} cr).`);
  return `Charted ${best.name}.`;
}

export function nearPort(state) {
  return distance(state.ship.x, state.ship.y, state.port.x, state.port.y) < CONFIG.portDockRange;
}

export function dockPort(state) {
  if (!nearPort(state)) return 'Too far from Cinderhome to dock.';
  state.mode = 'docked';
  state.plot = null;
  logLine(state, 'Docked at Cinderhome. Depot open — refuel, repair, refit, file.');
  return 'Docked at Cinderhome.';
}

export function undock(state) {
  state.mode = 'fly';
  state.ship.x = state.port.x + 130;
  state.ship.y = state.port.y + 40;
  state.ship.vx = 40;
  state.ship.vy = 0;
  logLine(state, 'Undocked. The Reach is waiting.');
}

export function refuel(state, units) {
  const room = state.ship.maxFuel - state.ship.fuel;
  const take = Math.min(room, units);
  const cost = Math.ceil(take * CONFIG.refuelCostPerUnit);
  if (take <= 0) return 'Tank already full.';
  if (state.credits < cost) return 'Not enough credits to refuel.';
  state.credits -= cost;
  state.ship.fuel += take;
  logLine(state, `Refuelled ${Math.round(take)} units for ${cost} cr.`);
  return `Refuelled ${Math.round(take)} units.`;
}

export function repairHull(state) {
  const missing = CONFIG.baseHull - state.ship.hull;
  if (missing <= 0) return 'Hull already at full strength.';
  const cost = Math.ceil(missing * CONFIG.repairCostPerHull);
  if (state.credits < cost) return 'Not enough credits for repairs.';
  state.credits -= cost;
  state.ship.hull = CONFIG.baseHull;
  logLine(state, `Hull patched to full for ${cost} cr.`);
  return 'Hull repaired.';
}

export function buyRefit(state, id) {
  const refit = REFITS.find((r) => r.id === id);
  if (!refit) return 'No such refit.';
  if (state.refits[id]) return `${refit.name} already fitted.`;
  if (state.credits < refit.cost) return 'Not enough credits for that refit.';
  state.credits -= refit.cost;
  state.refits[id] = true;
  if (id === 'tank') {
    state.ship.maxFuel = CONFIG.tankRefitFuel;
    state.ship.fuel = Math.min(state.ship.fuel + 40, state.ship.maxFuel);
  }
  logLine(state, `Refit fitted: ${refit.name} (${refit.desc}) — ${refit.cost} cr.`);
  return `${refit.name} fitted.`;
}

export function salvageDerelict(state) {
  let best = null;
  let bestD = CONFIG.salvageRange;
  for (const d of state.derelicts) {
    const dist = distance(state.ship.x, state.ship.y, d.x, d.y);
    if (!d.salvaged && dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  if (!best) return 'No derelict in salvage range.';
  best.salvaged = true;
  state.derelictsSalvaged += 1;
  state.ember += CONFIG.salvageEmber;
  addCredits(state, best.value, 'salvage');
  checkContract(state, 'salvage', state.derelictsSalvaged);
  logLine(state, `Salvaged ${best.name} — +${best.value} cr, +${CONFIG.salvageEmber} ember.`);
  return `Salvaged ${best.name}.`;
}

export function lightBeacon(state) {
  let best = null;
  let bestD = CONFIG.beaconRange;
  for (const b of state.beacons) {
    const dist = distance(state.ship.x, state.ship.y, b.x, b.y);
    if (!b.lit && dist < bestD) {
      bestD = dist;
      best = b;
    }
  }
  if (!best) return 'No unlit beacon in range.';
  best.lit = true;
  state.beaconsLit += 1;
  addCredits(state, CONFIG.beaconReward, 'beacon');
  checkContract(state, 'beacons', state.beaconsLit);
  logLine(state, `Lantern beacon ${best.id + 1} lit — the chain grows (+${CONFIG.beaconReward} cr).`);
  return `Beacon ${best.id + 1} lit.`;
}

function roverTerrain(state, world) {
  const rng = mulberry32(state.seed * 31 + world.id * 7919);
  const phases = [];
  for (let i = 0; i < 4; i++) phases.push({ amp: range(rng, 14, 46), freq: range(rng, 0.0016, 0.006), ph: range(rng, 0, Math.PI * 2) });
  return phases;
}

export function terrainHeight(phases, x) {
  let h = 0;
  for (const p of phases) h += p.amp * Math.sin(x * p.freq + p.ph);
  return 560 + h;
}

export function landRover(state) {
  let best = null;
  let bestD = CONFIG.landRange;
  for (const w of state.worlds) {
    const d = distance(state.ship.x, state.ship.y, w.x, w.y) - w.radius;
    if (w.landable && d < bestD) {
      bestD = d;
      best = w;
    }
  }
  if (!best) return 'No landable world in range.';
  const phases = roverTerrain(state, best);
  const rng = mulberry32(state.seed * 17 + best.id * 104729);
  const nodes = [];
  for (let i = 0; i < CONFIG.roverSamplesPerWorld; i++) {
    nodes.push({ x: range(rng, 140, CONFIG.roverWidth - 140), taken: false, kind: 'sample' });
  }
  let relic = null;
  if (best.hasRelic && !best.relicFound) {
    relic = { x: range(rng, 300, CONFIG.roverWidth - 300), found: false };
  }
  state.rover = {
    worldId: best.id,
    worldName: best.name,
    color: best.color,
    dark: best.dark,
    phases,
    x: 200,
    y: terrainHeight(phases, 200),
    vx: 0,
    vy: 0,
    grounded: true,
    nodes,
    relic,
    samplesHere: 0,
  };
  state.mode = 'rover';
  state.plot = null;
  logLine(state, `Planetfall on ${best.name}. Rover deployed — drive, hop, dig samples.`);
  return `Landed on ${best.name}.`;
}

export function stepRover(state, keys, dt) {
  const r = state.rover;
  if (!r) return;
  const accel = state.refits.treads ? 620 : 420;
  if (keys.left) r.vx -= accel * dt;
  if (keys.right) r.vx += accel * dt;
  r.vx *= Math.pow(0.92, dt * 60);
  r.vx = clamp(r.vx, -320, 320);
  r.x = clamp(r.x + r.vx * dt, 40, CONFIG.roverWidth - 40);
  const ground = terrainHeight(r.phases, r.x);
  if (keys.thrust && r.grounded) {
    r.vy = -340;
    r.grounded = false;
  }
  r.vy += 900 * dt;
  r.y += r.vy * dt;
  if (r.y >= ground) {
    r.y = ground;
    r.vy = 0;
    r.grounded = true;
  }
}

export function collectSample(state) {
  const r = state.rover;
  if (!r) return 'No rover deployed.';
  const perNode = state.refits.treads ? 2 : 1;
  for (const n of r.nodes) {
    if (!n.taken && Math.abs(n.x - r.x) < 46 && Math.abs(terrainHeight(r.phases, n.x) - r.y) < 60) {
      n.taken = true;
      state.samples += perNode;
      r.samplesHere += perNode;
      addCredits(state, CONFIG.sampleReward * perNode, 'sample');
      checkContract(state, 'samples', state.samples);
      logLine(state, `Sample dug up on ${r.worldName} (+${CONFIG.sampleReward * perNode} cr).`);
      return `Sample collected (+${CONFIG.sampleReward * perNode} cr).`;
    }
  }
  if (r.relic && !r.relic.found && Math.abs(r.relic.x - r.x) < 52) {
    r.relic.found = true;
    const world = findWorld(state, r.worldId);
    if (world) world.relicFound = true;
    state.relics += 1;
    addCredits(state, CONFIG.relicReward, 'relic');
    checkContract(state, 'relics', state.relics);
    logLine(state, `RELIC recovered on ${r.worldName} — an Old Ember, humming (+${CONFIG.relicReward} cr).`);
    return 'RELIC recovered!';
  }
  return 'Nothing to dig here — drive to a glowing node.';
}

export function liftOff(state) {
  if (!state.rover) return;
  logLine(state, `Lifted off from ${state.rover.worldName}.`);
  const world = findWorld(state, state.rover.worldId);
  state.ship.x = world ? world.x + world.radius + 80 : state.ship.x;
  state.ship.y = world ? world.y : state.ship.y;
  state.ship.vx = 0;
  state.ship.vy = -40;
  state.rover = null;
  state.mode = 'fly';
}

function gradeRun(state) {
  const c = state.creditsEarned;
  if (c >= 1500) return 'S';
  if (c >= 1100) return 'A';
  if (c >= 800) return 'B';
  return 'C';
}

export function fileChart(state) {
  if (state.mode !== 'docked') return 'File the chart from the Cinderhome depot.';
  let payout = 0;
  for (const c of state.contracts) {
    if (c.done) payout += c.reward;
  }
  state.credits += payout;
  const charted = state.worldsCharted;
  const complete = charted >= CONFIG.chartTarget;
  state.filed = true;
  state.grade = complete ? gradeRun(state) : '—';
  state.endReason = complete ? 'CHART FILED' : 'PARTIAL CHART';
  state.endStats = {
    worlds: charted,
    beacons: state.beaconsLit,
    derelicts: state.derelictsSalvaged,
    relics: state.relics,
    samples: state.samples,
    ember: state.ember,
    credits: state.credits,
    contractPayout: payout,
    solsUsed: state.sol,
    grade: state.grade,
  };
  state.mode = 'end';
  logLine(state, complete
    ? `Chart filed at Cinderhome — ${charted}/24 worlds, ${payout} cr in contract payouts.`
    : `Partial chart filed — only ${charted}/24 worlds. The Guild wanted ${CONFIG.chartTarget}.`);
  return state.endReason;
}

export function expireClock(state) {
  state.filed = false;
  state.grade = '—';
  state.endReason = 'EXPEDITION LOST';
  state.endStats = {
    worlds: state.worldsCharted,
    beacons: state.beaconsLit,
    derelicts: state.derelictsSalvaged,
    relics: state.relics,
    samples: state.samples,
    ember: state.ember,
    credits: state.credits,
    contractPayout: 0,
    solsUsed: CONFIG.solsTotal,
    grade: '—',
  };
  state.mode = 'end';
  logLine(state, 'Sol 30 ended with the chart unfiled. The Reach keeps its secrets.');
}
