// Actions: everything the pilot can do that changes the expedition — scan, dock,
// refuel, refit, salvage, beacon, landfall, digging, warping, pinging vaults,
// and filing the chart. Each one returns the log line it wrote, so the self-test
// and the screenshots can read the same words the player sees.

import { CONFIG } from './config.js';
import { logLine, syncContracts, nearestWorld, terrainHeight } from './sector.js';
import { plotCourse } from './flight.js';
import { compassWord } from './random.js';

function earn(state, credits) {
  state.credits += credits;
  state.creditsEarned += credits;
}

export function scanWorld(state) {
  const range = state.refits.scanner ? CONFIG.scannerRange : CONFIG.scanRange;
  const w = nearestWorld(state, state.ship.x, state.ship.y, range);
  if (!w) return 'No world in scan range — close in and try again.';
  if (w.charted) return `${w.name} is already on the chart.`;
  w.charted = true;
  state.worldsCharted += 1;
  const ember = w.ember * (state.surge ? CONFIG.surgeEmberMultiplier : 1);
  state.ember += ember;
  earn(state, CONFIG.scanReward);
  state.scanAnim = { x: w.x, y: w.y, r: w.radius, t: 0, loop: false };
  syncContracts(state);
  const line = `Charted ${w.name} — ${w.resource}, ${w.rarity}${state.surge ? ' (surge ×2)' : ''} (+${ember} ember, +${CONFIG.scanReward} cr).`;
  logLine(state, line);
  return line;
}

export function dockPort(state) {
  const d = Math.hypot(state.port.x - state.ship.x, state.port.y - state.ship.y);
  if (d > CONFIG.portDockRange) return 'Too far from Port Halcyon to dock.';
  state.mode = 'docked';
  const line = 'Docked at Port Halcyon — depot open.';
  logLine(state, line);
  return line;
}

export function undock(state) {
  state.mode = 'fly';
  return 'Undocked — back to the Reach.';
}

export function refuel(state, amount) {
  const room = state.ship.maxFuel - state.ship.fuel;
  const want = Math.min(room, amount === 999 ? room : amount);
  if (want <= 0) return 'Tank is already full.';
  const cost = Math.ceil(want * CONFIG.refuelCostPerUnit);
  if (state.credits < cost) return `Refuel needs ${cost} cr — you hold ${state.credits} cr.`;
  state.credits -= cost;
  state.ship.fuel += want;
  const line = `Refuelled +${Math.round(want)} fuel for ${cost} cr.`;
  logLine(state, line);
  return line;
}

export function repairHull(state) {
  const missing = CONFIG.baseHull - state.ship.hull;
  if (missing <= 0) return 'Hull is already whole.';
  const cost = Math.ceil(missing * CONFIG.repairCostPerHull);
  if (state.credits < cost) return `Repairs need ${cost} cr — you hold ${state.credits} cr.`;
  state.credits -= cost;
  state.ship.hull = CONFIG.baseHull;
  const line = `Hull repaired to full for ${cost} cr.`;
  logLine(state, line);
  return line;
}

export function buyRefit(state, id, refit) {
  if (state.refits[id]) return `${refit.name} is already fitted.`;
  if (state.credits < refit.cost) return `${refit.name} costs ${refit.cost} cr — you hold ${state.credits} cr.`;
  state.credits -= refit.cost;
  state.refits[id] = true;
  if (id === 'tank') {
    state.ship.maxFuel = CONFIG.tankRefitFuel;
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + 40);
  }
  const line = `${refit.name} fitted — ${refit.desc}.`;
  logLine(state, line);
  return line;
}

export function salvageDerelict(state) {
  let best = null;
  let bestD = CONFIG.salvageRange;
  for (const d of state.derelicts) {
    if (d.salvaged) continue;
    const dist = Math.hypot(d.x - state.ship.x, d.y - state.ship.y);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  if (!best) return 'No unsalvaged derelict in reach.';
  best.salvaged = true;
  state.derelictsSalvaged += 1;
  state.ember += CONFIG.salvageEmber;
  earn(state, best.value);
  syncContracts(state);
  const line = `Salvaged ${best.name} — +${best.value} cr, +${CONFIG.salvageEmber} ember.`;
  logLine(state, line);
  return line;
}

export function lightBeacon(state) {
  let best = null;
  let bestD = CONFIG.beaconRange;
  for (const b of state.beacons) {
    if (b.lit) continue;
    const dist = Math.hypot(b.x - state.ship.x, b.y - state.ship.y);
    if (dist < bestD) {
      bestD = dist;
      best = b;
    }
  }
  if (!best) return 'No unlit beacon in reach.';
  best.lit = true;
  state.beaconsLit += 1;
  earn(state, CONFIG.beaconReward);
  syncContracts(state);
  const line = `Lantern beacon ${best.id} lit — the chain grows (+${CONFIG.beaconReward} cr).`;
  logLine(state, line);
  return line;
}

export function landRover(state) {
  const w = nearestWorld(state, state.ship.x, state.ship.y, CONFIG.landRange);
  if (!w) return 'No world close enough to land on.';
  if (!w.landable) return `${w.name} has no surface to land on — skim its air instead.`;
  const startX = 400;
  state.rover = {
    world: w,
    x: startX,
    y: terrainHeight(w.phases, startX),
    vx: 0,
    vy: 0,
    onGround: true,
    phases: w.phases,
    nodes: Array.from({ length: CONFIG.roverSamplesPerWorld }, (_, i) => ({
      x: 260 + i * 300 + (i % 2) * 70,
      taken: false,
    })),
    samplesHere: 0,
  };
  state.mode = 'rover';
  const line = `Landed the rover on ${w.name} — drive, dig, and watch the ground hum.`;
  logLine(state, line);
  return line;
}

export function liftOff(state) {
  if (!state.rover) return 'No rover down to lift.';
  const name = state.rover.world.name;
  state.rover = null;
  state.mode = 'fly';
  const line = `Rover recovered from ${name}.`;
  logLine(state, line);
  return line;
}

export function collectSample(state) {
  const r = state.rover;
  if (!r) return 'No rover down.';
  let best = null;
  let bestD = 60;
  for (const n of r.nodes) {
    if (n.taken) continue;
    const d = Math.hypot(n.x - r.x, terrainHeight(r.phases, n.x) - r.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  if (!best) return 'No sample node under the rover — drive on.';
  best.taken = true;
  const gain = state.refits.treads ? 2 : 1;
  r.samplesHere += gain;
  state.samples += gain;
  earn(state, CONFIG.sampleReward * gain);
  syncContracts(state);
  const line = `Sample dug up on ${r.world.name} (+${CONFIG.sampleReward * gain} cr).`;
  logLine(state, line);
  return line;
}

// Warp gates: stand close to a gate and jump to its twin. The jump is instant
// and cheap next to flying the whole Reach — the price is the fuel, and the
// choice is which side of the map you want to be on.
export function warpJump(state) {
  let gate = null;
  for (const g of state.gates) {
    if (Math.hypot(g.x - state.ship.x, g.y - state.ship.y) < CONFIG.warpRange) gate = g;
  }
  if (!gate) return 'No warp gate in reach — fly closer to one.';
  const other = state.gates.find((g) => g !== gate);
  const cost = state.refits.gate ? CONFIG.warpFuelCostTuned : CONFIG.warpFuelCost;
  if (state.ship.fuel < cost) return `The gate needs ${cost} fuel — you hold ${Math.round(state.ship.fuel)}.`;
  state.ship.fuel -= cost;
  state.ship.x = other.x + 90;
  state.ship.y = other.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.warpFlash = 1;
  state.plot = null;
  const line = `Warped ${gate.name} → ${other.name} (−${cost} fuel).`;
  logLine(state, line);
  return line;
}

// Ping: the scanner listens for the vaults' hum and answers with a bearing and
// a distance. Standing close to a vault reveals it on the chart.
export function pingAnomaly(state) {
  const hidden = state.anomalies.filter((a) => !a.found);
  if (hidden.length === 0) return 'All three vaults are open — nothing left to find.';
  let best = null;
  let bestD = Infinity;
  for (const a of hidden) {
    const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  state.ping = { x: best.x, y: best.y, t: 0 };
  if (bestD < CONFIG.anomalySenseRange) {
    best.revealed = true;
    const line = `The hum is right here — ${best.name} revealed on the chart. Press E to open it.`;
    logLine(state, line);
    return line;
  }
  const dir = compassWord(best.x - state.ship.x, best.y - state.ship.y);
  const line = `Ping: a vault hums ${dir}, about ${Math.round(bestD)} px out. Follow the arrow.`;
  logLine(state, line);
  return line;
}

export function openVault(state) {
  let best = null;
  let bestD = CONFIG.anomalyRecoverRange;
  for (const a of state.anomalies) {
    if (a.found) continue;
    const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  if (!best) return 'No vault in reach — ping first (X), then fly to the hum.';
  best.found = true;
  best.revealed = true;
  state.anomaliesFound += 1;
  state.relics += 1;
  earn(state, CONFIG.relicReward);
  syncContracts(state);
  const line = `${best.name} opened — an Old Relic, humming (+${CONFIG.relicReward} cr).`;
  logLine(state, line);
  return line;
}

// Filing the chart ends the expedition. The Guild pays every finished contract
// on top of what the run already earned, then grades the run: S for a full
// chart and a fat purse, C for a partial one.
export function fileChart(state) {
  if (state.filed) return 'The chart is already filed.';
  state.filed = true;
  let payout = 0;
  for (const c of state.contracts) {
    if (c.done) payout += c.reward;
  }
  state.credits += payout;
  state.creditsEarned += payout;
  const full = state.worldsCharted >= CONFIG.chartTarget;
  const earned = state.creditsEarned;
  const grade = !full ? 'C' : earned >= 1400 ? 'S' : earned >= 1100 ? 'A' : earned >= 800 ? 'B' : 'C';
  state.grade = grade;
  state.endReason = 'CHART FILED';
  state.mode = 'end';
  state.endStats = {
    worlds: state.worldsCharted,
    beacons: state.beaconsLit,
    derelicts: state.derelictsSalvaged,
    relics: state.anomaliesFound,
    samples: state.samples,
    ember: state.ember,
    credits: state.credits,
    contractPayout: payout,
    solsUsed: state.sol,
    grade,
  };
  const line = `Chart filed at Port Halcyon — ${state.worldsCharted}/${CONFIG.worldCount} worlds, ${payout} cr in contract payouts, grade ${grade}.`;
  logLine(state, line);
  return line;
}

export function endRun(state, reason) {
  state.endReason = reason;
  state.grade = '—';
  state.mode = 'end';
  state.endStats = {
    worlds: state.worldsCharted,
    beacons: state.beaconsLit,
    derelicts: state.derelictsSalvaged,
    relics: state.anomaliesFound,
    samples: state.samples,
    ember: state.ember,
    credits: state.credits,
    contractPayout: 0,
    solsUsed: state.sol,
    grade: '—',
  };
  const line = reason === 'TIME OUT'
    ? 'Sol 24 ran out — the Guild recalls the expedition.'
    : 'Hull breached — the SS Lumenwake is lost to the Reach.';
  logLine(state, line);
  return line;
}

// The contextual E key: scan first, then dock, salvage, or open a vault —
// whichever the ship is actually near, in that order.
export function contextAction(state) {
  const scan = scanWorld(state);
  if (scan.startsWith('Charted')) return scan;
  const dock = dockPort(state);
  if (dock.startsWith('Docked')) return dock;
  const vault = openVault(state);
  if (vault.includes('opened')) return vault;
  const salvage = salvageDerelict(state);
  if (salvage.startsWith('Salvaged')) return salvage;
  return scan;
}

export function replotCourse(state, x, y) {
  const ship = state.ship;
  let best = null;
  let bestD = 70;
  for (const w of state.worlds) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < w.radius + bestD) {
      bestD = d;
      best = w;
    }
  }
  if (!best) {
    state.plot = null;
    return null;
  }
  state.plot = plotCourse(state, best);
  return state.plot;
}
