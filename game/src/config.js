// LUMENWAKE — Chart the Starless Reach: every number the game balances on.
// Tuning lives here and nowhere else, so a balance change never touches the
// simulation, the renderer, or the hand-in program.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  reachWidth: 2800,
  reachHeight: 1900,
  worldCount: 12,
  derelictCount: 5,
  beaconCount: 6,
  stormCount: 3,
  anomalyCount: 3,
  gateCount: 2,
  solsTotal: 24,
  solSeconds: 20,
  chartTarget: 9,
  sampleTarget: 30,
  baseFuel: 100,
  tankRefitFuel: 140,
  baseHull: 100,
  thrustAccel: 300,
  maxSpeed: 430,
  thrustFuelPerSecond: 6,
  brakeFuelPerSecond: 2,
  scanRange: 95,
  scannerRange: 190,
  scanReward: 30,
  sampleReward: 6,
  relicReward: 150,
  beaconReward: 25,
  salvageEmber: 4,
  refuelCostPerUnit: 0.5,
  repairCostPerHull: 0.8,
  stormHullPerSecond: 2,
  stormFuelMultiplier: 1.5,
  surgeEverySol: 6,
  surgeEmberMultiplier: 2,
  surgeStormMultiplier: 1.5,
  giantPullRadius: 320,
  slingshotRadius: 340,
  slingshotFuelFactor: 0.6,
  skimRadius: 70,
  skimFuelPerSecond: 8,
  skimHeatPerSecond: 25,
  skimHeatDamage: 3,
  portDockRange: 115,
  landRange: 125,
  beaconRange: 115,
  salvageRange: 115,
  warpRange: 75,
  warpFuelCost: 8,
  warpFuelCostTuned: 4,
  anomalySenseRange: 150,
  anomalyRecoverRange: 125,
  roverWidth: 2400,
  roverSamplesPerWorld: 7,
};

export const PALETTE = {
  space: '#060a18',
  nebulaGold: 'rgba(255, 180, 60, 0.09)',
  nebulaTeal: 'rgba(50, 200, 210, 0.09)',
  nebulaRose: 'rgba(220, 90, 160, 0.09)',
  panel: 'rgba(7, 13, 28, 0.88)',
  border: '#2c4768',
  text: '#dde8f4',
  dim: '#8ba1bc',
  gold: '#ffcf5e',
  lumen: '#ffd27a',
  ember: '#ff7a2f',
  green: '#7fe68a',
  red: '#ff6d6d',
  cyan: '#63d6e8',
  violet: '#c78cff',
  course: '#ffd166',
  storm: 'rgba(190, 120, 255, 0.5)',
  stormCore: 'rgba(235, 195, 255, 0.8)',
  beaconLit: '#ffd166',
  beaconDark: '#5a6b84',
  scanRing: '#7fe68a',
  gate: '#63d6e8',
  anomaly: '#ff9de2',
};

// What a world is made of: its colour, its dark side, what it yields, and whether
// a rover can touch down on it. The giant is the only world with no surface.
export const WORLD_TYPES = {
  ember: { color: '#ff6a2a', dark: '#7a2d10', resource: 'molten ember', landable: true },
  ice: { color: '#a9d9f2', dark: '#3d6a84', resource: 'frost ore', landable: true },
  jungle: { color: '#62c96c', dark: '#1e5c2a', resource: 'spore bloom', landable: true },
  desert: { color: '#e2b45c', dark: '#8a6a25', resource: 'sun glass', landable: true },
  ocean: { color: '#3f90d2', dark: '#144a75', resource: 'brine pearls', landable: true },
  rock: { color: '#9b95a9', dark: '#4a4658', resource: 'iron shale', landable: true },
  storm: { color: '#b78cff', dark: '#5a3a99', resource: 'storm crystal', landable: true },
  giant: { color: '#e8a34c', dark: '#8a5a1e', resource: 'ember gas', landable: false },
};

// The twelve worlds of the Starless Reach. Rarity sets the ember a scan draws out;
// the three vaults (anomalies) are placed by the sector generator, not here.
export const WORLD_NAMES = [
  ['Vessk', 'ember'],
  ['Iolanthe', 'ice'],
  ['Marrow', 'giant'],
  ['Thessaly', 'jungle'],
  ['Dunmere', 'desert'],
  ['Kelpie', 'ocean'],
  ['Rook', 'rock'],
  ['Sable', 'storm'],
  ['Orinth', 'ember'],
  ['Calloway', 'ice'],
  ['Ysolde', 'jungle'],
  ['Tarn', 'desert'],
];

export const RARITY = {
  common: { ember: 2, label: 'Common' },
  uncommon: { ember: 5, label: 'Uncommon' },
  rare: { ember: 9, label: 'Rare' },
};

export const DERELICT_NAMES = [
  'the Silent Cantor',
  'the Wren of Nine Winters',
  'the Glass Pilgrim',
  'the Amber Meridian',
  'the Last Light of Torm',
];

export const VAULT_NAMES = [
  'Vault of the First Cartographer',
  'Vault of the Hollow Star',
  'Vault of the Drowned Bell',
];

export const GATE_NAMES = ['Gate Aureline', 'Gate Meridian'];

export const CONTRACTS = [
  { id: 'chart', name: 'Chart the Reach', target: CONFIG.chartTarget, reward: 250, unit: 'worlds' },
  { id: 'beacons', name: 'Light the Lantern Chain', target: CONFIG.beaconCount, reward: 200, unit: 'beacons' },
  { id: 'salvage', name: 'Salvage the Lost', target: 4, reward: 200, unit: 'derelicts' },
  { id: 'relics', name: 'Open the Three Vaults', target: CONFIG.anomalyCount, reward: 300, unit: 'vaults' },
  { id: 'samples', name: 'Guild Sample Run', target: CONFIG.sampleTarget, reward: 250, unit: 'samples' },
];

export const REFITS = [
  { id: 'tank', name: 'Extended Tank', cost: 250, desc: '+40 max fuel' },
  { id: 'shield', name: 'Storm Shielding', cost: 200, desc: 'halves storm damage' },
  { id: 'scanner', name: 'Long-Range Scanner', cost: 180, desc: '2x scan range' },
  { id: 'treads', name: 'Rover Treads', cost: 150, desc: 'faster rover, +1 sample per dig' },
  { id: 'gate', name: 'Gate Tuner', cost: 220, desc: 'warp gates cost 4 fuel, not 8' },
];

export const SHIP_NAME = 'SS Lumenwake';
export const PORT_NAME = 'Port Halcyon';
export const REACH_NAME = 'the Starless Reach';
