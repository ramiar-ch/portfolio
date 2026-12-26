// @ts-check
// The maths of the rnn3 attractor. No DOM in here, so everything can be unit-tested in Node.
import { clamp } from '../attractor/attractor-utils.js';

export const SETTINGS = {
  start: [-0.7, 0.389543],
  discard: 100, // points skipped before counting, while the orbit settles

  // Framing, in the attractor's own units.
  centre: [0.052, 0.161],
  span: 2.096,
  fill: 0.88, // share of the canvas width the span takes up
  maxPixelRatio: 2,

  // Intensity is gain × count × P² / (points + fadeIn), clamped to 0–1.
  gain: 0.52,
  fadeIn: 300_000,

  // Colour: white, towards warm by v^warmPower, then towards deep by smoothstep(deepFrom, deepTo, v).
  paper: [255, 255, 255],
  warm: [255, 89, 0],
  deep: [128, 0, 128],
  warmPower: 0.35,
  deepFrom: 0.05,
  deepTo: 0.8,
  tableSize: 1024,

  // Motion, in points per second.
  startSpeed: 30_000,
  fullSpeed: 1_500_000,
  rampSeconds: 5,
  totalPoints: 20_000_000,
  stillPoints: 2_000_000, // for prefers-reduced-motion
  frameBudgetMs: 8,
  maxStepSeconds: 0.1, // a longer gap between frames counts as this much
  chunk: 2000, // points between checks of the frame budget
};

/** @typedef {{ x: number, y: number }} Point */

/**
 * Moves the point on by one step.
 * @param {Point} point
 */
export function step(point) {
  const { x, y } = point;
  point.x = Math.tanh(-1.4 * x - 1.6 * y) + Math.tanh(x * x - 0.17);
  point.y = Math.tanh(x + 0.71 * y) + Math.tanh(y * y - 0.27);
}

/** @returns {Point} the first point worth counting is one step on from here */
export function settledPoint() {
  const point = { x: SETTINGS.start[0], y: SETTINGS.start[1] };
  for (let i = 0; i < SETTINGS.discard; i++) step(point);
  return point;
}

/** @param {number} size canvas width in pixels */
export const pixelsPerUnit = (size) => (SETTINGS.fill * size) / SETTINGS.span;

/**
 * Position in pixels from the top left corner of the canvas.
 * @param {Point} point
 * @param {number} size
 */
export function toPixel({ x, y }, size) {
  const scale = pixelsPerUnit(size);
  return [size / 2 + (x - SETTINGS.centre[0]) * scale, size / 2 - (y - SETTINGS.centre[1]) * scale];
}

/**
 * Adds the next points to the hit counts, each shared between its 4 nearest pixels.
 * @param {Float32Array} counts size × size
 * @param {number} size
 * @param {Point} point
 * @param {number} amount
 */
export function plot(counts, size, point, amount) {
  const scale = pixelsPerUnit(size);
  const [originX, originY] = toPixel({ x: 0, y: 0 }, size);
  for (let i = 0; i < amount; i++) {
    step(point);
    // Pixel centres are at half pixels.
    const px = originX + point.x * scale - 0.5;
    const py = originY - point.y * scale - 0.5;
    const left = Math.floor(px);
    const top = Math.floor(py);
    const right = px - left;
    const down = py - top;
    const at = top * size + left;
    counts[at] += (1 - right) * (1 - down);
    counts[at + 1] += right * (1 - down);
    counts[at + size] += (1 - right) * down;
    counts[at + size + 1] += right * down;
  }
}

/**
 * What a pixel's count is multiplied by to give its intensity, before clamping.
 * @param {number} points
 * @param {number} size
 */
export const intensityScale = (points, size) =>
  (SETTINGS.gain * pixelsPerUnit(size) ** 2) / (points + SETTINGS.fadeIn);

/** @param {number} v intensity, 0–1 */
export function colour(v) {
  const { paper, warm, deep, warmPower, deepFrom, deepTo } = SETTINGS;
  const t = clamp((v - deepFrom) / (deepTo - deepFrom), 0, 1);
  const deepMix = t * t * (3 - 2 * t);
  const warmMix = v ** warmPower;
  return paper.map((white, i) => {
    const mixed = white + (warm[i] - white) * warmMix;
    return Math.round(mixed + (deep[i] - mixed) * deepMix);
  });
}

/** Opaque RGBA pixels for evenly spaced intensities from 0 to 1. */
export function colourTable() {
  const { tableSize } = SETTINGS;
  const bytes = new Uint8ClampedArray(tableSize * 4);
  for (let i = 0; i < tableSize; i++) bytes.set([...colour(i / (tableSize - 1)), 255], i * 4);
  return new Uint32Array(bytes.buffer);
}

/**
 * Total points due after this long at full pace.
 * @param {number} seconds
 */
export function pointsAt(seconds) {
  const { startSpeed, fullSpeed, rampSeconds, totalPoints } = SETTINGS;
  const ramp = Math.min(seconds, rampSeconds);
  const points = startSpeed * ramp + ((fullSpeed - startSpeed) * ramp ** 2) / (2 * rampSeconds)
    + fullSpeed * (seconds - ramp);
  return Math.min(totalPoints, Math.floor(points));
}
