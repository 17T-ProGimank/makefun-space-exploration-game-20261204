// The sector: one seeded deal of the Starless Reach, and the expedition state
// that travels with the ship. Generation is pure — same seed, same worlds,
// derelicts, beacons, storms, gates and vaults — so a screenshot can be staged
// and a run can be replayed exactly.

import { CONFIG, WORLD_NAMES, WORLD_TYPES, RARITY, DERELICT_NAMES, VAULT_NAMES, GATE_NAMES, CONTRACTS } from './config.js';
import { mulberry32, range, rangeInt, pick, shuffle } from './random.js';

export function newExpedition(seed) {
  const rng = mulberry32(seed);
  const reachW = CONFIG.reachWidth;
  const reachH = CONFIG.reachHeight;

  // Scatter the worlds on a loose grid so no two sit on top of each other and
  // every leg of the journey is a different length. The giant goes near the
  // middle, where a slingshot past it is worth plotting.
  const cells = [];
  const cols = 4;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) cells.push([c, r]);
  }
  const shuffledCells = shuffle(rng, cells);
  const worlds = WORLD_NAMES.map(([name, type], i) => {
    const [cx, cy] = shuffledCells[i];
    const x = 220 + cx * ((reachW - 440) / (cols - 1)) + range(rng, -90, 90);
    const y = 200 + cy * ((reachH - 400) / (rows - 1)) + range(rng, -80, 80);
    const rarityKey = pick(rng, ['common', 'common', 'uncommon', 'uncommon', 'rare']);
    const radius = type === 'giant' ? rangeInt(rng, 86, 100) : rangeInt(rng, 34, 58);
    return {
      name,
      type,
      x,
      y,
      radius,
      rarity: rarityKey,
      ember: RARITY[rarityKey].ember,
      resource: WORLD_TYPES[type].resource,
      landable: WORLD_TYPES[type].landable,
      charted: false,
      // deterministic surface detail: crater dots and ridge seeds for the renderer
      speckles: Array.from({ length: 7 }, () => [range(rng, -0.7, 0.7), range(rng, -0.7, 0.7), range(rng, 0.08, 0.22)]),
      phases: [range(rng, 0, 6.28), range(rng, 0, 6.28), range(rng, 0, 6.28)],
    };
  });
  // Keep the giant near the centre of the Reach so the slingshot is a real option.
  const giant = worlds.find((w) => w.type === 'giant');
  giant.x = reachW / 2 + range(rng, -160, 160);
  giant.y = reachH / 2 + range(rng, -120, 120);

  const port = { x: 240, y: reachH - 220, radius: 46 };

  const scatter = (minGap) => {
    for (let tries = 0; tries < 400; tries++) {
      const x = range(rng, 200, reachW - 200);
      const y = range(rng, 180, reachH - 180);
      const clear = [...worlds, port].every((w) => Math.hypot(w.x - x, w.y - y) > (w.radius || 40) + minGap);
      if (clear) return { x, y };
    }
    return { x: range(rng, 300, reachW - 300), y: range(rng, 300, reachH - 300) };
  };

  const derelicts = DERELICT_NAMES.map((name) => {
    const p = scatter(150);
    return { name, x: p.x, y: p.y, salvaged: false, value: rangeInt(rng, 55, 80) };
  });
  const beacons = Array.from({ length: CONFIG.beaconCount }, (_, i) => {
    const p = scatter(140);
    return { id: i + 1, x: p.x, y: p.y, lit: false };
  });
  const storms = Array.from({ length: CONFIG.stormCount }, () => {
    const p = scatter(180);
    return { x: p.x, y: p.y, radius: rangeInt(rng, 130, 180), vx: range(rng, -9, 9), vy: range(rng, -7, 7) };
  });
  const gates = GATE_NAMES.map((name, i) => {
    const p = i === 0 ? { x: 420, y: 320 } : { x: reachW - 420, y: 300 };
    return { name, x: p.x + range(rng, -60, 60), y: p.y + range(rng, -50, 50), radius: 52 };
  });
  const anomalies = VAULT_NAMES.map((name) => {
    const p = scatter(170);
    return { name, x: p.x, y: p.y, found: false, revealed: false };
  });

  const state = {
    seed,
    mode: 'title',
    started: false,
    paused: false,
    sol: 1,
    timeLeft: CONFIG.solsTotal * CONFIG.solSeconds,
    surge: false,
    ship: {
      x: port.x + 90,
      y: port.y - 40,
      vx: 0,
      vy: 0,
      angle: -0.6,
      fuel: CONFIG.baseFuel,
      maxFuel: CONFIG.baseFuel,
      hull: CONFIG.baseHull,
      heat: 0,
    },
    port,
    worlds,
    giant,
    derelicts,
    beacons,
    storms,
    gates,
    anomalies,
    credits: 120,
    creditsEarned: 0,
    ember: 0,
    samples: 0,
    relics: 0,
    worldsCharted: 0,
    beaconsLit: 0,
    derelictsSalvaged: 0,
    anomaliesFound: 0,
    plot: null,
    scanAnim: null,
    ping: null,
    warpFlash: 0,
    inStorm: false,
    skimming: false,
    rover: null,
    log: [],
    refits: {},
    contracts: CONTRACTS.map((c) => ({ ...c, have: 0, done: false })),
    grade: null,
    endReason: null,
    endStats: null,
    filed: false,
    camera: { x: reachW / 2, y: reachH / 2, zoom: 0.42 },
    stagedThrust: false,
    muted: false,
    codexOpen: false,
  };
  logLine(state, 'The Starless Reach: 12 worlds, 2 warp gates, 3 hidden vaults, 3 storm cells.');
  logLine(state, 'Chart 9 worlds, light the chain, open the vaults — then file at Port Halcyon.');
  return state;
}

export function logLine(state, text) {
  state.log.unshift({ sol: state.sol, text });
  if (state.log.length > 7) state.log.length = 7;
}

export function syncContracts(state) {
  const values = {
    chart: state.worldsCharted,
    beacons: state.beaconsLit,
    salvage: state.derelictsSalvaged,
    relics: state.anomaliesFound,
    samples: state.samples,
  };
  for (const c of state.contracts) {
    c.have = values[c.id] ?? 0;
    c.done = c.have >= c.target;
  }
}

export function nearestWorld(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const w of state.worlds) {
    const d = Math.hypot(w.x - x, w.y - y) - w.radius;
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

export function nearestUncharted(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.worlds) {
    if (w.charted) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

export function surgeActive(state) {
  return state.sol % CONFIG.surgeEverySol === 0;
}

// Rover ground height on a world: a few sines over the world's own phases, so
// every surface has its own hills and every dig site sits on solid ground.
export function terrainHeight(phases, x) {
  return 560
    + Math.sin(x * 0.004 + phases[0]) * 46
    + Math.sin(x * 0.011 + phases[1]) * 22
    + Math.sin(x * 0.027 + phases[2]) * 9;
}
