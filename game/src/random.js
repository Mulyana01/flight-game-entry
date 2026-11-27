// Deterministic randomness: the world must look identical for a given seed,
// in play and in screenshots alike, so nothing here touches Math.random.

/** mulberry32: small fast seeded PRNG, returns a function giving [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable integer hash of two grid coordinates; the same cell always hashes the same. */
export function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 1-D wander built from sines; used for the river and the coastline. */
export function wander(z, a1, f1, p1, a2, f2, p2) {
  return a1 * Math.sin(z * f1 + p1) + a2 * Math.sin(z * f2 + p2);
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
