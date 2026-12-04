// Seeded randomness only: every roll in the game comes from a mulberry32
// stream, so the same seed always builds the same star map and the same
// screenshots. No Math.random anywhere in the game.

/** A small fast seeded PRNG (mulberry32). `seed` is any 32-bit integer. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max]. */
export function integer(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** A new array with `items` shuffled by the seeded stream (Fisher-Yates). */
export function shuffle(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const held = out[i];
    out[i] = out[j];
    out[j] = held;
  }
  return out;
}

/** One item picked from `items` by the seeded stream. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
