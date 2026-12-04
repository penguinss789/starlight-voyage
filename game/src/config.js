// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of survey window before the mission ends. */
export const MISSION_SECONDS = 180;

export const SHIP = {
  radius: 13,
  turnSpeed: 3.4,
  thrust: 430,
  drag: 0.12,
  maxSpeed: 330,
  /** Fuel burned per second of thrust. */
  fuelBurn: 7,
  /** Fuel below this flashes the low-fuel warning. */
  lowFuel: 30,
};

export const STATION = {
  name: 'HELIOS GATE',
  x: 150,
  y: 360,
  radius: 34,
  /** Inside this distance of the station the ship docks and refuels. */
  dockRadius: 78,
  /** Fuel per second while docked. */
  refuelRate: 30,
};

export const SCAN = {
  /** Extra reach beyond a planet's radius inside which a scan works. */
  range: 80,
  /** Seconds a scan takes to answer. */
  channelSeconds: 0.9,
  /** Points for revealing a find. */
  points: 5,
};

/** Extra reach beyond a planet's radius inside which a revealed find is collected. */
export const COLLECT_RANGE = 16;

export const PLANET_NAMES = [
  'AURORA PRIME',
  'EMBERFALL',
  'TIDEPOOL',
  'GLASSMERE',
  'IRONHOLD',
  'VESPER',
  'HOLLOWSTAR',
];

export const PLANET_COLOURS = [
  '#7fd4a8',
  '#e07840',
  '#4fa8e0',
  '#b9d6e8',
  '#c98a4b',
  '#9a7fe0',
  '#d8d8d8',
];

/**
 * One find per planet, shuffled by seed at map build: each names what the
 * surveyor found, which resource it pays into, how much, and its points.
 * `kind` is one of ore, data, fuel, relic.
 */
export const FINDS = [
  { label: 'Water ice', kind: 'ore', amount: 14, points: 20 },
  { label: 'Helium-3 pocket', kind: 'fuel', amount: 30, points: 15 },
  { label: 'Spore meadows', kind: 'data', amount: 12, points: 30 },
  { label: 'Old survey cache', kind: 'data', amount: 20, points: 40 },
  { label: 'Resonant crystals', kind: 'ore', amount: 22, points: 30 },
  { label: 'Ancient beacon', kind: 'relic', amount: 1, points: 60 },
  { label: 'Signal fragment', kind: 'data', amount: 8, points: 25 },
];

export const WRECK = {
  name: 'WRECK OF THE KESTREL',
  label: 'Kestrel flight recorder',
  kind: 'relic',
  amount: 1,
  points: 100,
  radius: 30,
  /** Discoveries after which the distress signal is triangulated. */
  revealAfter: 3,
};

export const SCORE = {
  /** Points per fuel left when the mission ends. */
  fuelBonusPerTwo: 1,
  /** Bonus for surveying every site on the map. */
  fullSurvey: 50,
};

export const PALETTE = {
  backdropTop: '#070a18',
  backdropBottom: '#0d1226',
  nebulaA: 'rgba(88, 60, 160, 0.20)',
  nebulaB: 'rgba(24, 110, 130, 0.18)',
  nebulaC: 'rgba(160, 70, 90, 0.12)',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#3a4a6e',
  text: '#eef1f5',
  bright: '#ffffff',
  muted: '#9aa5bd',
  dim: '#6b7690',
  fuel: '#5fd68a',
  fuelLow: '#e5534b',
  ore: '#f2c94c',
  data: '#6fc3f2',
  relic: '#d9a0f2',
  score: '#ffd166',
  ship: '#e8ecf4',
  flame: '#ffb347',
  scanRing: '#6fc3f2',
  waypoint: '#ffd166',
  station: '#8fd0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-voyage.best';
