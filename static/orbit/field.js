// @ts-check
// The attractor in https://www.shadertoy.com/view/cdj3zz (the one field left
// uncommented there), as pure functions with no DOM or WebGL.
// Shadertoy shaders are CC BY-NC-SA 3.0 unless their author says otherwise: keep this credit.

export const COUNT = 500;
export const FADE = 0.997;
const T_MIN = -0.2852;
const T_MAX = -0.2851;

/** @param {number} time seconds */
export const parameter = (time) => T_MIN + ((Math.sin(time) + 1) / 2) * (T_MAX - T_MIN);

/**
 * @param {number} x
 * @param {number} y
 * @param {number} t
 */
export const field = (x, y, t) => [-y * t - t * x + y, x * x - t * x - x + t];

/**
 * Writes the COUNT orbit points for one frame into out as x, y pairs.
 * @param {number} time seconds
 * @param {Float32Array} out
 * @param {number} offset
 */
export function writeOrbit(time, out, offset = 0) {
  const t = parameter(time);
  let x = t;
  let y = t;
  for (let i = 0; i < COUNT; i++) {
    [x, y] = field(x, y, t);
    out[offset + 2 * i] = x;
    out[offset + 2 * i + 1] = y;
  }
}
