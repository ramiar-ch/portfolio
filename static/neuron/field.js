// @ts-check
// The two-neuron map in https://www.shadertoy.com/view/XsBcDy, as pure functions
// with no DOM or WebGL.
// Author: TODO, add the name shown on that page.
// Shadertoy shaders are CC BY-NC-SA 3.0 unless their author says otherwise: keep this credit.

export const ORBITS = 512;
const SETTLE = 60; // steps dropped from each orbit, before it reaches the attractor

/** @param {number} v */
const sigmoid = (v) => 1 / (1 + Math.exp(-v));

/**
 * @param {number} x
 * @param {number} y
 */
export const step = (x, y) => [
  Math.tanh(-1.4 * x - 2.6 * y + 0.05) * sigmoid(2.6 * y + 2.5),
  Math.tanh(2.0 * x + 1.9 * y - 0.1) * sigmoid(4.6 * x + 2.0),
];

/**
 * Seeded random numbers in [0, 1) (mulberry32).
 * @param {number} seed
 */
function createRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Starts ORBITS settled orbits. The returned function writes the next count points
 * into out as x, y pairs, taking one from each orbit in turn. The sequence depends
 * only on the seed, not on how it is split into calls.
 * @param {number} seed
 */
export function createOrbits(seed = 1) {
  const random = createRandom(seed);
  const state = new Float64Array(ORBITS * 2);
  for (let i = 0; i < state.length; i += 2) {
    let x = random() * 2 - 1;
    let y = random() * 2 - 1;
    for (let n = 0; n < SETTLE; n++) [x, y] = step(x, y);
    state[i] = x;
    state[i + 1] = y;
  }

  let next = 0;
  /**
   * @param {Float32Array} out
   * @param {number} count
   */
  return (out, count) => {
    for (let i = 0; i < count * 2; i += 2) {
      const [x, y] = step(state[next], state[next + 1]);
      out[i] = state[next] = x;
      out[i + 1] = state[next + 1] = y;
      next = (next + 2) % state.length;
    }
  };
}
