// Unit tests for the attractor's pure helpers. Run with: node --test
// (Adapt to the repo's existing test runner if it has one; the assertions stay the same.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AdaptiveScaler,
  activeArea,
  chooseRenderScale,
  estimateRefreshHz,
  fitFrame,
  frameDivisor,
  parseColour,
} from '../static/attractor/attractor-utils.js';
import { ITERATIONS, fragmentShader } from '../static/attractor/attractor-shaders.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('fitFrame fills a 16:9 area exactly', () => {
  assert.deepEqual(fitFrame(1600, 900), { x: 0, y: 0, width: 1600, height: 900 });
});

test('fitFrame contain keeps the 16:9 frame inside a wide area, centred', () => {
  const f = fitFrame(2000, 900, 'contain');
  close(f.width, 1600);
  close(f.height, 900);
  close(f.x, 200);
  close(f.y, 0);
});

test('fitFrame contain keeps the 16:9 frame inside a tall (phone) area, centred', () => {
  const f = fitFrame(390, 844, 'contain');
  close(f.width, 390);
  close(f.height, 390 / (16 / 9));
  close(f.x, 0);
  close(f.y, (844 - f.height) / 2);
});

test('fitFrame cover fills a tall area and overflows sideways', () => {
  const f = fitFrame(390, 844, 'cover');
  close(f.height, 844);
  assert.ok(f.width > 390);
  close(f.x, (390 - f.width) / 2);
});

test('only the middle 80% of the frame (per axis) can be inked', () => {
  const frame = fitFrame(1600, 900);
  close(activeArea(1600, 900, frame), 1600 * 0.8 * 900 * 0.8);
});

test('render scale keeps shaded pixels near the budget', () => {
  const scale = chooseRenderScale({
    cssWidth: 1600, cssHeight: 900, devicePixelRatio: 2, fit: 'contain',
    pixelBudget: 900_000, minPixelRatio: 0.5, maxPixelRatio: 2,
  });
  const shaded = 1600 * 0.8 * 900 * 0.8 * scale * scale;
  close(shaded, 900_000, 1);
});

test('render scale never exceeds the device pixel ratio or the cap', () => {
  const small = { cssWidth: 300, cssHeight: 200, fit: 'contain', pixelBudget: 900_000, minPixelRatio: 0.5 };
  assert.equal(chooseRenderScale({ ...small, devicePixelRatio: 1, maxPixelRatio: 2 }), 1);
  assert.equal(chooseRenderScale({ ...small, devicePixelRatio: 3, maxPixelRatio: 2 }), 2);
});

test('render scale never drops below the floor on huge screens', () => {
  const scale = chooseRenderScale({
    cssWidth: 7680, cssHeight: 4320, devicePixelRatio: 1, fit: 'contain',
    pixelBudget: 900_000, minPixelRatio: 0.5, maxPixelRatio: 2,
  });
  assert.equal(scale, 0.5);
});

test('refresh rate estimate ignores slow frames', () => {
  const intervals = [...Array(25).fill(8.33), 16.7, 25, 33, 50, 40];
  close(estimateRefreshHz(intervals), 120, 0.5);
});

test('frame divisor gives even spacing at common refresh rates', () => {
  assert.equal(frameDivisor(60, 60), 1);
  assert.equal(frameDivisor(120, 60), 2);
  assert.equal(frameDivisor(144, 60), 2);
  assert.equal(frameDivisor(90, 60), 2);
  assert.equal(frameDivisor(30, 60), 1);
});

const feed = (scaler, ms, frames) => {
  for (let i = 0; i < frames; i++) scaler.record(ms);
};

test('scaler leaves a fast device at full resolution', () => {
  const scaler = new AdaptiveScaler({ targetMs: 16.7 });
  feed(scaler, 16.7, 300);
  assert.equal(scaler.factor, 1);
});

test('scaler lowers resolution on a slow GPU and keeps it when that helps', () => {
  const scaler = new AdaptiveScaler({ targetMs: 16.7 });
  feed(scaler, 33.3, 30); // too slow
  close(scaler.factor, 0.85);
  feed(scaler, 16.7, 30); // the lower resolution fixed it
  close(scaler.factor, 0.85);
  assert.equal(scaler.state, 'watching');
});

test('scaler tries a second step when frame timing snaps to whole refresh intervals', () => {
  const scaler = new AdaptiveScaler({ targetMs: 16.7 });
  feed(scaler, 33.3, 30);
  feed(scaler, 33.3, 30); // first step not enough to show
  close(scaler.factor, 0.85 * 0.85);
  feed(scaler, 16.7, 30); // second step did it
  close(scaler.factor, 0.85 * 0.85);
  assert.equal(scaler.state, 'watching');
});

test('scaler restores full resolution when slowness is not the GPU (e.g. low-power 30 fps cap)', () => {
  const scaler = new AdaptiveScaler({ targetMs: 16.7 });
  feed(scaler, 33.3, 90); // stays at 33 ms whatever the resolution
  assert.equal(scaler.factor, 1);
  assert.equal(scaler.state, 'settled');
  feed(scaler, 50, 300);
  assert.equal(scaler.factor, 1);
});

test('scaler never goes below its floor', () => {
  const scaler = new AdaptiveScaler({ targetMs: 16.7, minFactor: 0.5 });
  let ms = 200;
  for (let i = 0; i < 40; i++) {
    feed(scaler, ms, 30);
    ms *= 0.85; // every step helps a little, but it's never fast enough
  }
  assert.ok(scaler.factor >= 0.5);
});

test('parseColour reads hex and arrays', () => {
  assert.deepEqual(parseColour('#ffffff'), [1, 1, 1]);
  assert.deepEqual(parseColour('#000'), [0, 0, 0]);
  close(parseColour('#141a2e')[2], 0x2e / 255);
  assert.deepEqual(parseColour([0.5, 2, -1]), [0.5, 1, 0]);
  assert.throws(() => parseColour('navy'));
});

test('shader keeps the original 300 iterations and maths', () => {
  assert.equal(ITERATIONS, 300);
  for (const mode of ['ink', 'colour']) {
    const src = fragmentShader(mode);
    assert.match(src, /#define ITERATIONS 300/);
    assert.match(src, /sin\(uPhase \+ 1\.5 \* p\.yx\) - cos\(uPhase \+ bd \* p\)/);
    assert.match(src, /vec3\(0\.4, 0\.2, 0\.05\)/);
  }
  assert.match(fragmentShader('ink'), /#define INK_MODE 1/);
  assert.match(fragmentShader('colour'), /#define INK_MODE 0/);
});
