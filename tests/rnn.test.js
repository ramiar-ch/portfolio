import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS, colour, colourTable, intensityScale, plot, pointsAt, settledPoint, step, toPixel } from '../static/rnn/map.js';

test('the first three points are right to 6 decimals', () => {
  const point = { x: SETTINGS.start[0], y: SETTINGS.start[1] };
  for (const [x, y] of [[0.651838, -0.51752], [0.165171, 0.274799], [-0.72734, 0.153389]]) {
    step(point);
    assert.ok(Math.abs(point.x - x) < 1e-6 && Math.abs(point.y - y) < 1e-6);
  }
});

test('after the first 100, 100,000 points stay in bounds and on the canvas', () => {
  const point = settledPoint();
  for (let i = 0; i < 100_000; i++) {
    step(point);
    assert.ok(point.x >= -1 && point.x <= 1.1 && point.y >= -0.81 && point.y <= 1.13);
    assert.ok(toPixel(point, 100).every((pixel) => pixel > 1 && pixel < 99));
  }
});

test('the centre maps to the middle of the canvas, with y pointing up', () => {
  const [x, y] = SETTINGS.centre;
  assert.deepEqual(toPixel({ x, y }, 200), [100, 100]);
  assert.ok(toPixel({ x, y: y + 0.5 }, 200)[1] < 100);
});

test('colour runs from white to purple', () => {
  assert.deepEqual(colour(0), [255, 255, 255]);
  assert.deepEqual(colour(1), [128, 0, 128]);
  const bytes = new Uint8Array(colourTable().buffer);
  assert.equal(bytes.length, SETTINGS.tableSize * 4);
  assert.deepEqual([...bytes.slice(0, 4)], [255, 255, 255, 255]);
  assert.deepEqual([...bytes.slice(-4)], [128, 0, 128, 255]);
});

test('each point adds exactly 1 to the counts', () => {
  const counts = new Float32Array(64 * 64);
  plot(counts, 64, settledPoint(), 5000);
  assert.ok(Math.abs(counts.reduce((sum, count) => sum + count, 0) - 5000) < 0.1);
});

test('average intensity is the same at any size', () => {
  const mean = (size) => intensityScale(1e6, size) / size ** 2;
  assert.ok(Math.abs(mean(200) / mean(832) - 1) < 1e-9);
});

test('the speed ramps up, and drawing finishes in about 16 seconds', () => {
  assert.equal(pointsAt(0), 0);
  assert.ok(Math.abs(pointsAt(0.01) - 300) < 20);
  assert.equal(pointsAt(5), 3_825_000);
  assert.equal(pointsAt(6), 5_325_000);
  assert.ok(pointsAt(15.7) < SETTINGS.totalPoints);
  assert.equal(pointsAt(16), SETTINGS.totalPoints);
});
