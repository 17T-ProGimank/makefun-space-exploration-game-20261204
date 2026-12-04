// STARFALL SURVEY — every tuning number, colour and planet in one place.
// The canvas is a fixed 1280x720 logical area; the renderer scales it to the window,
// and the galaxy itself is a larger world the camera moves through, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The galaxy the ship flies in, in world units. */
export const WORLD = { width: 2600, height: 1800 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  thrust: 300,
  turn: 3.4,
  maxSpeed: 340,
  brake: 220,
  fuelBurn: 5.5,
  scanRange: 150,
  longScanRange: 250,
  dockGap: 30,
};

export const MISSION = {
  /** Seconds on the mission clock. */
  timeLimit: 420,
  /** Planets to survey before returning home. */
  surveyTarget: 6,
  startCredits: 60,
  startFuel: 100,
  fuelMax: 100,
};

/** Refuel prices, in credits per 30 fuel. */
export const REFUEL = { station: 15, iceWorld: 5 };

/**
 * The nine survey worlds. `at` is the hand-placed anchor; the galaxy generator jitters
 * it a little so no two seeded galaxies are laid out identically, while the map always
 * reads the same way: a spread of distinct places worth reaching.
 */
export const PLANETS = [
  { name: 'Veyra', resource: 'Ember Ore', value: 120, harvest: 45, radius: 46, at: [700, 420], color: '#e2703a', light: '#ffb347', dark: '#7a2f12', ring: false, kind: 'ore' },
  { name: 'Thalassa', resource: 'Glacial Ice', value: 90, harvest: 60, radius: 40, at: [1150, 300], color: '#7fd4ff', light: '#e8f7ff', dark: '#2a5d80', ring: false, kind: 'ice' },
  { name: 'Nyxara', resource: 'Ancient Relics', value: 220, harvest: 30, radius: 38, at: [1750, 380], color: '#b78cff', light: '#e6d6ff', dark: '#4a2a80', ring: false, kind: 'relic' },
  { name: 'Solmire', resource: 'Storm Gas', value: 140, harvest: 70, radius: 64, at: [2150, 750], color: '#e8b64c', light: '#fff0b0', dark: '#8a5f14', ring: true, kind: 'gas' },
  { name: 'Brindle', resource: 'Bio-signs', value: 160, harvest: 55, radius: 44, at: [2050, 1300], color: '#7ddc7a', light: '#d8ffd0', dark: '#2c5e2a', ring: false, kind: 'bio' },
  { name: 'Cindral', resource: 'Resonant Crystal', value: 180, harvest: 40, radius: 36, at: [1500, 1450], color: '#6fe3e0', light: '#dffff8', dark: '#1f6a66', ring: true, kind: 'crystal' },
  { name: 'Maelstrom', resource: 'Storm Gas', value: 110, harvest: 65, radius: 52, at: [950, 1500], color: '#c65b7c', light: '#ffd9e2', dark: '#5e1f33', ring: false, kind: 'storm' },
  { name: 'Ferros', resource: 'Iron Ore', value: 100, harvest: 50, radius: 42, at: [520, 1250], color: '#b08968', light: '#e8c9a8', dark: '#5c3d22', ring: false, kind: 'ore' },
  { name: 'Halcyon', resource: 'Bloom Algae', value: 130, harvest: 50, radius: 40, at: [1350, 900], color: '#8fb8ff', light: '#dfeaff', dark: '#2c4d80', ring: false, kind: 'bio' },
];

/** Home base: the station the mission starts from and must return to. */
export const STATION = { name: 'Starfall Station', at: [300, 900], radius: 30 };

export const PALETTE = {
  space: '#05070f',
  nebulaA: '#1b2a55',
  nebulaB: '#3a1b4d',
  nebulaC: '#123a3a',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: '#2c4a6e',
  text: '#eef3fa',
  muted: '#93a7c4',
  accent: '#ffd166',
  good: '#7ddc7a',
  warn: '#ff9d5c',
  bad: '#ff6b6b',
  fuel: '#4fc3f7',
  line: '#7fd4ff',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** Rank titles for the mission-complete screen, by credits earned. */
export function rankTitle(credits) {
  if (credits >= 900) return 'Master Surveyor';
  if (credits >= 650) return 'Star Charted';
  if (credits >= 400) return 'Seasoned Scout';
  return 'Rookie Surveyor';
}
