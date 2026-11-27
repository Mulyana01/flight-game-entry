// Nusa Wings — tuning constants and colour palettes.
// One job: every number the rest of the game shares lives here.

export const VIEW = { width: 1280, height: 800, focal: 560, maxDrawDist: 2400 };

export const FLIGHT = {
  startAlt: 132,          // metres above the coastal plain
  startSpeed: 62,         // m/s, about 120 knots
  minSpeed: 34,
  maxSpeed: 118,
  stallSpeed: 44,         // below this the nose drops and the plane sinks
  throttleAccel: 26,      // m/s gained per second at full throttle
  drag: 0.49,             // balances full throttle near 73 m/s, cruise near 62
  pitchRate: 1.15,        // climb response to pitch input
  rollRate: 95,           // metres per second of lateral drift at full bank
  gravitySink: 9.5,       // m/s lost when stalled
  ceiling: 420,
};

export const RING = {
  firstDist: 1050,        // first ring this far ahead of the start
  spacing: 620,           // metres between rings
  baseRadius: 30,
  minRadius: 20,
  points: 100,
};

export const RUNWAY = { x: -330, z0: 480, z1: 1180, width: 46 };

// Two times of day. The dusk palette is the same world lit by a low sun.
export const PALETTES = {
  day: {
    skyTop: '#2f7fd0', skyMid: '#79b6e8', skyLow: '#cfe9f7',
    sun: '#fff3b0', sunGlow: 'rgba(255,240,170,0.55)', sunX: 0.72, sunY: 0.16,
    ridgeFar: '#7fa8c9', ridgeNear: '#5d8fb4', haze: '#9fc3ae',
    sea: '#1d6f9f', seaDeep: '#175d8c', sand: '#ecd9a0',
    cloud: 'rgba(255,255,255,0.92)', cloudShade: 'rgba(190,215,235,0.85)',
  },
  dusk: {
    skyTop: '#3b3f6e', skyMid: '#b65c7a', skyLow: '#ffb36b',
    sun: '#ffd9a0', sunGlow: 'rgba(255,170,80,0.6)', sunX: 0.3, sunY: 0.34,
    ridgeFar: '#6e5570', ridgeNear: '#4e3d55', haze: '#7a5568',
    sea: '#3a5a86', seaDeep: '#2c476e', sand: '#d9a86c',
    cloud: 'rgba(255,205,170,0.9)', cloudShade: 'rgba(200,140,140,0.8)',
  },
};

// Patchwork field colours, picked by a hash of the field's grid cell.
export const FIELD_COLORS = [
  '#69a84f', '#7cb75a', '#4f9e57', '#a9b95c', '#c2b25e',
  '#3f9163', '#8fae4e', '#6aa84f', '#b5a04f', '#57a773',
];
