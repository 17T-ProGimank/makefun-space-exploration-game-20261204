'use strict';
/* GLOAMREACH — Chart the Ember Tide
   config.js — constants, palette, world table, contracts, refits. */

const PALETTE = {
  bg: '#0A1024',
  bgDeep: '#060A1A',
  gold: '#D9A441',
  goldDim: '#8A6A2A',
  teal: '#2EC4B6',
  cream: '#F2E8C9',
  ember: '#E4572E',
  emberSoft: '#F08A4B',
  muted: '#8B93B8',
  panel: 'rgba(10, 16, 36, 0.82)',
  panelEdge: 'rgba(217, 164, 65, 0.45)',
};

const CFG = {
  SECTOR_W: 4200,
  SECTOR_H: 2800,
  SOL_SECONDS: 20,          // one sol = 20 real seconds; 24 sols ~= 8 minutes
  MISSION_SOLS: 24,
  THRUST_ACCEL: 175,
  ROT_SPEED: 2.7,
  MAX_SPEED: 345,
  DRAG: 0.012,
  THRUST_FUEL: 2.6,         // fuel per second of burn
  BRAKE_FUEL: 1.0,
  FUEL_TANK: 100,
  FUEL_COST_PER_UNIT: 0.018,   // course-plot estimate, direct route
  SLINGSHOT_FUEL_FACTOR: 0.6,
  CRUISE_SPEED: 240,
  SCAN_RANGE: 330,
  LAND_RANGE: 170,
  DOCK_RANGE: 190,
  VESKARA_ATMO: 440,        // scoop radius from Veskara centre
  VESKARA_GRAVITY_R: 980,
  VESKARA_GRAVITY_K: 300000,
  ASSIST_RADIUS: 560,
  ASSIST_BOOST: 75,
  SCOOP_RATE: 14,           // fuel per second while skimming
  HEAT_RATE: 16,            // heat per second while skimming
  HEAT_COOL: 9,
  OVERHEAT: 100,
  SAMPLE_CREDITS: 6,
  RELIC_CREDITS: 150,
  SCAN_CREDITS: 25,
  ROVER_SAMPLES_PER_WORLD: 6,
  CHART_TARGET: 6,
  SAMPLE_TARGET: 40,
  RELIC_TARGET: 3,
};

/* Port Gloam depot station (not a world). */
const PORT_GLOAM = { x: 620, y: 1400, r: 34, name: 'PORT GLOAM' };

/* The eight worlds of the Ember Tide sector. Positions are the sector's
   canonical layout; a seed only jitters them slightly (see random.js). */
const WORLD_DEFS = [
  {
    id: 'veskara', name: 'VESKARA', type: 'Ringed gas giant',
    x: 2100, y: 1400, r: 240, color: '#D9A441', band1: '#C98F2E', band2: '#E8B95C',
    band3: '#8A5A2A', band4: '#F2E8C9', landable: false, scoopable: true,
    rarity: 'EMBER TIDE · UNIQUE', resource: 'Ember gas (fuel)',
    find: 'The Ember Tide currents',
    flavour: 'Bands of burning gold — the Tide itself. Skim the upper air to drink fuel, but mind the heat.',
  },
  {
    id: 'ilyra', name: 'ILYRA', type: 'Ice world',
    x: 950, y: 520, r: 70, color: '#A8D8E8', landColor: '#BFE3EE', landable: true,
    rarity: 'FLORA · RARE', resource: 'Cryo-bloom spores',
    find: 'Frostpetal colony',
    flavour: 'Glass-blue plains. Frostpetals sing when the wind crosses them — the Guild pays well for spores.',
  },
  {
    id: 'durnholt', name: 'DURNHOLT', type: 'Volcanic world',
    x: 3350, y: 620, r: 80, color: '#E4572E', landColor: '#3A1F16', landable: true,
    rarity: 'MINERAL · EPIC', resource: 'Obsidian glass',
    find: 'Magma vent field',
    flavour: 'The ground glows. Obsidian glass grows like teeth around the vents. A relic signal hums beneath the ash.',
    relic: 'Ember Idol',
  },
  {
    id: 'selmara', name: 'SELMARA', type: 'Desert world',
    x: 3450, y: 2250, r: 75, color: '#E0B36A', landColor: '#C99A52', landable: true,
    rarity: 'RELIC · RARE', resource: 'Dune glass',
    find: 'Buried caravan',
    flavour: 'A caravan swallowed by the dunes, its cargo intact. Something old ticks under the sand.',
    relic: 'Caravan Astrolabe',
  },
  {
    id: 'orvane', name: 'ORVANE', type: 'Ocean world',
    x: 1150, y: 2350, r: 85, color: '#2E7F9E', landColor: '#123A4A', landable: true,
    rarity: 'FAUNA · EPIC', resource: 'Abyssal pearls',
    find: 'Lantern-whale migration',
    flavour: 'Lantern-whales light the deep like a travelling city. Their pearls fetch a fortune at Port Gloam.',
  },
  {
    id: 'pellin', name: 'PELLIN', type: 'Jungle world',
    x: 2650, y: 420, r: 78, color: '#3FA34D', landColor: '#1E4D2A', landable: true,
    rarity: 'FAUNA · RARE', resource: 'Canopy spores',
    find: 'Chorus-frog groves',
    flavour: 'The canopy never stops singing. The frogs answer in chords, and the spores drift like green snow.',
  },
  {
    id: 'cindral', name: 'CINDRAL', type: 'Ash world',
    x: 3850, y: 1500, r: 65, color: '#8B8578', landColor: '#4A463E', landable: true,
    rarity: 'MINERAL · COMMON', resource: 'Ash iron',
    find: 'Ashfall fields',
    flavour: 'Grey snow that never melts. Ash iron — honest, cheap, and always in demand.',
  },
  {
    id: 'halcyon', name: 'HALCYON DRIFT', type: 'Derelict / anomaly',
    x: 950, y: 2050, r: 55, color: '#B9C4D6', landColor: '#2A2F3A', landable: true,
    rarity: 'ANOMALY · EPIC', resource: 'Pre-Tide salvage',
    find: 'The Halcyon wreck',
    flavour: 'A ship older than the Guild, drifting with its lights still on. Its core is still warm.',
    relic: 'Halcyon Core',
  },
];

const CONTRACT_DEFS = [
  { id: 'chart', name: 'Chart the sector', desc: 'Chart 6 of 8 worlds', target: CFG.CHART_TARGET, reward: 200 },
  { id: 'relics', name: 'Relic recovery', desc: 'Recover 3 relics', target: CFG.RELIC_TARGET, reward: 300 },
  { id: 'samples', name: 'Sample delivery', desc: 'Deliver 40 samples', target: CFG.SAMPLE_TARGET, reward: 250 },
];

const REFIT_DEFS = [
  { id: 'tank', name: 'Extended tank', desc: '+40 max fuel', cost: 250 },
  { id: 'heatsink', name: 'Heat sinks', desc: 'Halve scoop heat, cool faster', cost: 200 },
  { id: 'scanner', name: 'Long-range scanner', desc: '2x scan range', cost: 180 },
];

const ROVER_NAMES = ['MOTE', 'EMBER', 'KITE'];
