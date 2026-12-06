// EMBERWAKE — Chart the Cinder Reach: constants, palette, world table, contracts, refits.
// Every number the game balances on lives here, so tuning never touches the simulation.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  reachWidth: 3200,
  reachHeight: 2200,
  worldCount: 24,
  derelictCount: 6,
  beaconCount: 8,
  stormCount: 4,
  relicCount: 3,
  solsTotal: 30,
  solSeconds: 20,
  chartTarget: 18,
  sampleTarget: 40,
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
  salvageReward: 55,
  salvageEmber: 4,
  refuelCostPerUnit: 0.5,
  repairCostPerHull: 0.8,
  stormHullPerSecond: 2,
  stormFuelMultiplier: 1.5,
  giantPullRadius: 300,
  slingshotRadius: 320,
  slingshotFuelFactor: 0.6,
  portDockRange: 110,
  landRange: 120,
  beaconRange: 110,
  salvageRange: 110,
  roverWidth: 2400,
  roverSamplesPerWorld: 7,
};

export const PALETTE = {
  space: '#070b1a',
  nebulaEmber: 'rgba(255, 110, 40, 0.10)',
  nebulaTeal: 'rgba(40, 180, 200, 0.10)',
  nebulaViolet: 'rgba(140, 90, 255, 0.10)',
  hudPanel: 'rgba(8, 14, 30, 0.88)',
  hudBorder: '#2e4a6b',
  hudText: '#dfe9f5',
  hudDim: '#8fa3bd',
  hudGold: '#ffc857',
  hudEmber: '#ff7a2f',
  hudGreen: '#7ee787',
  hudRed: '#ff6b6b',
  hudCyan: '#5fd4e6',
  course: '#ffd166',
  storm: 'rgba(190, 120, 255, 0.55)',
  stormCore: 'rgba(230, 190, 255, 0.75)',
  beaconLit: '#ffd166',
  beaconUnlit: '#5a6b84',
  scanRing: '#7ee787',
};

// The 24 worlds of the Cinder Reach. Type drives colour, terrain and what it yields;
// rarity drives the ember a scan pulls out of it. Three worlds hide a relic.
export const WORLD_TYPES = {
  ember: { color: '#ff6a2a', dark: '#7a2d10', resource: 'molten ember', landable: true },
  ice: { color: '#a8d8f0', dark: '#3d6a84', resource: 'frost ore', landable: true },
  jungle: { color: '#5fc96a', dark: '#1e5c2a', resource: 'spore bloom', landable: true },
  desert: { color: '#e0b25a', dark: '#8a6a25', resource: 'sun glass', landable: true },
  ocean: { color: '#3d8fd1', dark: '#144a75', resource: 'brine pearls', landable: true },
  rock: { color: '#9a94a8', dark: '#4a4658', resource: 'iron shale', landable: true },
  stormwracked: { color: '#b78cff', dark: '#5a3a99', resource: 'storm crystal', landable: true },
  giant: { color: '#e8a34c', dark: '#8a5a1e', resource: 'ember gas', landable: false },
};

export const WORLD_NAMES = [
  ['Varkesh', 'ember'], ['Ilyas Tear', 'ice'], ['Cindral', 'giant'], ['Durnholt', 'ember'],
  ['Selmara', 'jungle'], ['Halcyon Drift', 'ocean'], ['Kestrels Rest', 'desert'],
  ['Nym', 'ice'], ['Ostran', 'rock'], ['Pell', 'desert'], ['Quorra', 'jungle'],
  ['Rill', 'ocean'], ['Sable', 'rock'], ['Tormund', 'stormwracked'], ['Ulric', 'ember'],
  ['Vessa', 'jungle'], ['Wren', 'ice'], ['Xal', 'stormwracked'], ['Yara', 'desert'],
  ['Zeth', 'rock'], ['Ashenmoor', 'ember'], ['Brindle', 'ocean'], ['Caelum', 'ice'],
  ['Duskfall', 'stormwracked'],
];

export const RARITY = {
  common: { ember: 2, label: 'Common' },
  uncommon: { ember: 5, label: 'Uncommon' },
  rare: { ember: 9, label: 'Rare' },
};

export const DERELICT_NAMES = [
  'wreck of the Pale Lantern', 'wreck of the Hollow Saint', 'wreck of the Nine Bells',
  'wreck of the Carters Folly', 'wreck of the Long Winter', 'wreck of the Amber Kite',
];

export const CONTRACTS = [
  { id: 'chart', name: 'Chart the Reach', target: CONFIG.chartTarget, reward: 250, unit: 'worlds' },
  { id: 'beacons', name: 'Light the Lantern Chain', target: CONFIG.beaconCount, reward: 200, unit: 'beacons' },
  { id: 'salvage', name: 'Salvage the Lost', target: 5, reward: 200, unit: 'derelicts' },
  { id: 'relics', name: 'Recover the Old Relics', target: CONFIG.relicCount, reward: 300, unit: 'relics' },
  { id: 'samples', name: 'Guild Sample Run', target: CONFIG.sampleTarget, reward: 250, unit: 'samples' },
];

export const REFITS = [
  { id: 'tank', name: 'Extended Tank', cost: 250, desc: '+40 max fuel' },
  { id: 'shield', name: 'Storm Shielding', cost: 200, desc: 'halves storm damage' },
  { id: 'scanner', name: 'Long-Range Scanner', cost: 180, desc: '2x scan range' },
  { id: 'treads', name: 'Rover Treads', cost: 150, desc: 'faster rover, +1 sample per node' },
];

export const SHIP_NAME = 'SS Emberwake';
export const PORT_NAME = 'Cinderhome';
export const REACH_NAME = 'the Cinder Reach';
