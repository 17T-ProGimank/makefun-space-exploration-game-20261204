// Sector generation for EMBERWAKE: deals 24 worlds, 6 derelicts, 8 lantern beacons,
// 4 drifting storm cells and Port Cinderhome from one seed, then builds the full
// expedition state a fresh run starts from.

import { CONFIG, WORLD_NAMES, WORLD_TYPES, RARITY, DERELICT_NAMES, CONTRACTS, SHIP_NAME, PORT_NAME } from './config.js';
import { mulberry32, range, rangeInt, pick, distance } from './random.js';

function scatterWorlds(rng) {
  const placed = [];
  const worlds = [];
  for (let i = 0; i < WORLD_NAMES.length; i++) {
    const [name, type] = WORLD_NAMES[i];
    let x = 0;
    let y = 0;
    let ok = false;
    for (let attempt = 0; attempt < 200 && !ok; attempt++) {
      x = range(rng, 220, CONFIG.reachWidth - 220);
      y = range(rng, 220, CONFIG.reachHeight - 220);
      ok = placed.every((p) => distance(x, y, p.x, p.y) > 300);
    }
    placed.push({ x, y });
    const rarity = type === 'giant' ? 'rare' : rng() < 0.55 ? 'common' : rng() < 0.7 ? 'uncommon' : 'rare';
    worlds.push({
      id: i,
      name,
      type,
      x,
      y,
      radius: type === 'giant' ? range(rng, 95, 115) : range(rng, 34, 58),
      color: WORLD_TYPES[type].color,
      dark: WORLD_TYPES[type].dark,
      resource: WORLD_TYPES[type].resource,
      rarity,
      ember: RARITY[rarity].ember,
      landable: WORLD_TYPES[type].landable,
      charted: false,
      hasRelic: false,
      relicFound: false,
      seedOffset: range(rng, 0, 1000),
      ring: type === 'giant' || rng() < 0.18,
    });
  }
  return worlds;
}

function placeRelics(rng, worlds) {
  const landable = worlds.filter((w) => w.landable);
  const picks = new Set();
  while (picks.size < CONFIG.relicCount) {
    picks.add(rangeInt(rng, 0, landable.length - 1));
  }
  for (const idx of picks) landable[idx].hasRelic = true;
  return worlds;
}

function scatterPoints(rng, count, minGap, avoid) {
  const points = [];
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let attempt = 0; attempt < 200 && !ok; attempt++) {
      x = range(rng, 200, CONFIG.reachWidth - 200);
      y = range(rng, 200, CONFIG.reachHeight - 200);
      ok = points.every((p) => distance(x, y, p.x, p.y) > minGap)
        && avoid.every((p) => distance(x, y, p.x, p.y) > 260);
    }
    points.push({ x, y });
  }
  return points;
}

export function generateSector(seed) {
  const rng = mulberry32(seed);
  const worlds = placeRelics(rng, scatterWorlds(rng));
  const giant = worlds.find((w) => w.type === 'giant');
  const port = { x: 640, y: 1120, name: PORT_NAME };
  const derelictSpots = scatterPoints(rng, CONFIG.derelictCount, 320, [...worlds, port]);
  const derelicts = derelictSpots.map((p, i) => ({
    id: i,
    name: DERELICT_NAMES[i % DERELICT_NAMES.length],
    x: p.x,
    y: p.y,
    salvaged: false,
    value: CONFIG.salvageReward + rangeInt(rng, 0, 25),
  }));
  const beaconSpots = scatterPoints(rng, CONFIG.beaconCount, 340, [...worlds, port, ...derelicts]);
  const beacons = beaconSpots.map((p, i) => ({ id: i, x: p.x, y: p.y, lit: false }));
  const storms = [];
  for (let i = 0; i < CONFIG.stormCount; i++) {
    let sx = 0;
    let sy = 0;
    // Never spawn a storm on top of the port: the first burn out should be safe.
    for (let attempt = 0; attempt < 100; attempt++) {
      sx = range(rng, 400, CONFIG.reachWidth - 400);
      sy = range(rng, 400, CONFIG.reachHeight - 400);
      if (distance(sx, sy, port.x, port.y) > 480) break;
    }
    storms.push({
      id: i,
      x: sx,
      y: sy,
      radius: range(rng, 130, 195),
      vx: range(rng, -14, 14),
      vy: range(rng, -10, 10),
      phase: range(rng, 0, Math.PI * 2),
      spin: rng() < 0.5 ? 1 : -1,
    });
  }
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: range(rng, 0, CONFIG.reachWidth),
      y: range(rng, 0, CONFIG.reachHeight),
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  return { seed, worlds, giant, port, derelicts, beacons, storms, stars };
}

// A fresh expedition: ship docked at Cinderhome, full tank, 30 sols on the clock.
export function newExpedition(seed) {
  const sector = generateSector(seed);
  return {
    ...sector,
    shipName: SHIP_NAME,
    mode: 'title',
    paused: false,
    muted: false,
    sol: 1,
    solClock: 0,
    timeLeft: CONFIG.solsTotal * CONFIG.solSeconds,
    ship: {
      x: sector.port.x + 90,
      y: sector.port.y,
      vx: 0,
      vy: 0,
      angle: 0,
      fuel: CONFIG.baseFuel,
      maxFuel: CONFIG.baseFuel,
      hull: CONFIG.baseHull,
    },
    ember: 0,
    credits: 120,
    creditsEarned: 0,
    samples: 0,
    relics: 0,
    worldsCharted: 0,
    beaconsLit: 0,
    derelictsSalvaged: 0,
    plot: null,
    scanAnim: null,
    log: [],
    contracts: CONTRACTS.map((c) => ({ ...c, have: 0, done: false })),
    refits: { tank: false, shield: false, scanner: false, treads: false },
    rover: null,
    inStorm: false,
    stormWarned: false,
    filed: false,
    endReason: '',
    grade: '',
    endStats: null,
    camera: { x: CONFIG.reachWidth / 2, y: CONFIG.reachHeight / 2, zoom: 0.42 },
    started: false,
  };
}

export function findWorld(state, id) {
  return state.worlds.find((w) => w.id === id);
}

export function nearestWorld(state, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const w of state.worlds) {
    const d = distance(x, y, w.x, w.y) - w.radius;
    if (d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  return best;
}

export function contractById(state, id) {
  return state.contracts.find((c) => c.id === id);
}

export function addCredits(state, amount, why) {
  state.credits += amount;
  state.creditsEarned += amount;
  return amount;
}

export function logLine(state, text) {
  state.log.unshift({ sol: state.sol, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function checkContract(state, id, have) {
  const c = contractById(state, id);
  if (!c || c.done) return;
  c.have = have;
  if (c.have >= c.target) {
    c.done = true;
    logLine(state, `Contract complete: ${c.name} — ${c.reward} cr banked on filing.`);
  }
}
