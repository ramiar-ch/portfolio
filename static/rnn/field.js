// @ts-check
// The "rnn3" attractor from https://www.shadertoy.com/view/4s2yRd, written from its formula,
// as pure functions with no DOM or WebGL. Drawn by the Experience figure's renderer.
import { COUNT } from '../orbit/field.js';

export const SETTINGS = {
  start: [-0.7, 0.389543],
  discard: 10, // points skipped at the start of each orbit
  a: -1.4, // how much of the old x goes into the new one
  drift: 1e-4, // a moves across a range this wide, as the Experience figure's parameter does
  centre: [0.052, 0.161],
  span: 2.096, // width and height of the attractor
  fill: 0.88, // share of the canvas the span takes up
};

/** @param {number} time seconds */
export const parameter = (time) => SETTINGS.a + (Math.sin(time) * SETTINGS.drift) / 2;

/**
 * @param {number} x
 * @param {number} y
 * @param {number} a
 */
export const field = (x, y, a = SETTINGS.a) => [
  Math.tanh(a * x - 1.6 * y) + Math.tanh(x * x - 0.17),
  Math.tanh(x + 0.71 * y) + Math.tanh(y * y - 0.27),
];

/**
 * Writes the COUNT orbit points for one step into out as x, y pairs.
 * @param {number} time seconds
 * @param {Float32Array} out
 * @param {number} offset
 */
export function writeOrbit(time, out, offset = 0) {
  const a = parameter(time);
  let [x, y] = SETTINGS.start;
  for (let i = -SETTINGS.discard; i < COUNT; i++) {
    [x, y] = field(x, y, a);
    if (i < 0) continue;
    out[offset + 2 * i] = x;
    out[offset + 2 * i + 1] = y;
  }
}
