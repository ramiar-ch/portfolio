import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNT } from '../static/orbit/field.js';
import { SETTINGS, field, parameter, writeOrbit } from '../static/rnn/field.js';

test('the first three points are right to 6 decimals', () => {
  let [x, y] = SETTINGS.start;
  for (const expected of [[0.651838, -0.51752], [0.165171, 0.274799], [-0.72734, 0.153389]]) {
    [x, y] = field(x, y);
    assert.ok(Math.abs(x - expected[0]) < 1e-6 && Math.abs(y - expected[1]) < 1e-6);
  }
});

test('after the first 100, 100,000 points stay in bounds', () => {
  let [x, y] = SETTINGS.start;
  for (let i = 0; i < 100_100; i++) {
    [x, y] = field(x, y);
    if (i >= 100) assert.ok(x >= -1 && x <= 1.1 && y >= -0.81 && y <= 1.13);
  }
});

test('the parameter drifts by the set amount', () => {
  assert.ok(Math.abs(parameter(Math.PI / 2) - parameter(-Math.PI / 2) - SETTINGS.drift) < 1e-12);
});

test('every orbit drawn stays inside the canvas', () => {
  const half = SETTINGS.span / SETTINGS.fill / 2;
  const points = new Float32Array(COUNT * 2);
  for (let frame = 0; frame < 1200; frame++) {
    writeOrbit(frame / 60, points);
    for (let i = 0; i < points.length; i += 2) {
      assert.ok(Math.abs(points[i] - SETTINGS.centre[0]) < half && Math.abs(points[i + 1] - SETTINGS.centre[1]) < half);
    }
  }
});
