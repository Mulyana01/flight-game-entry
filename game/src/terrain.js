// The world of Nusa Wings: a coastal plain seen from the air.
// Sea to the west, a wandering river, patchwork fields, low hills inland,
// one runway on the flat by the shore, and a line of golden rings to fly.
// Everything is a pure function of distance, so the world is endless and
// the same on every run with the same seed.

import { FIELD_COLORS, RING, RUNWAY } from './config.js';
import { clamp, hash2, wander } from './random.js';

/** Lateral position of the shoreline at distance z (sea lies west of it). */
export function coastEdge(z) {
  return -430 + wander(z, 120, 0.00021, 0.0, 55, 0.00083, 1.7);
}

/** Lateral position of the river's centre at distance z. */
export function riverCenter(z) {
  return 210 + wander(z, 210, 0.00016, 0.6, 85, 0.00071, 0.0);
}

export const RIVER_HALF = 40;

/** Ground height in metres: flat plain and sea at 0, hills rising far inland. */
export function groundHeight(x, z) {
  if (x < coastEdge(z) + 30) return 0;
  const inland = clamp((x - 330) / 700, 0, 1);
  if (inland <= 0) return 0;
  const bump = hash2(Math.floor(x / 130), Math.floor(z / 130));
  return inland * inland * (46 + bump * 62);
}

/** Colour of the field cell holding point (x, z); cells are 55 m squares. */
export function fieldColor(x, z) {
  const pick = hash2(Math.floor(x / 55), Math.floor(z / 55));
  return FIELD_COLORS[Math.floor(pick * FIELD_COLORS.length) % FIELD_COLORS.length];
}

/** Is point (x, z) on the runway strip? */
export function onRunway(x, z) {
  return z >= RUNWAY.z0 && z <= RUNWAY.z1 && Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2;
}

/** The ring with index i: where it hangs and how wide it is. */
export function ringAt(i) {
  return {
    index: i,
    z: RING.firstDist + i * RING.spacing,
    x: 40 + 300 * Math.sin(i * 0.9 + 0.4) + ((i % 3) - 1) * 55,
    alt: 100 + 52 * Math.sin(i * 1.3 + 0.2),
    r: Math.max(RING.minRadius, RING.baseRadius - i * 0.55),
  };
}

/**
 * Scenery objects in the 90 m chunk starting at chunkZ: trees and houses on
 * dry land, clear of the river and the runway. Deterministic per chunk.
 */
export function sceneryInChunk(chunkZ) {
  const items = [];
  const cells = 5;
  for (let c = 0; c < cells; c += 1) {
    const roll = hash2(chunkZ, c * 7 + 1);
    if (roll < 0.34) continue;
    const x = -760 + hash2(chunkZ, c * 13 + 2) * 1560;
    const z = chunkZ + hash2(chunkZ, c * 17 + 3) * 88;
    if (x < coastEdge(z) + 26) continue;                    // not in the sea or on the beach
    if (Math.abs(x - riverCenter(z)) < RIVER_HALF + 16) continue;
    if (onRunway(x, z)) continue;
    items.push({
      kind: roll > 0.82 ? 'house' : 'tree',
      x, z,
      size: 0.75 + hash2(chunkZ, c * 19 + 4) * 0.7,
      hue: hash2(chunkZ, c * 23 + 5),
    });
  }
  return items;
}
