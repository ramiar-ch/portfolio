import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNT, FADE, field, parameter, writeOrbit } from '../static/orbit/field.js';

test('keeps the sketch constants and field', () => {
  assert.equal(COUNT, 500);
  assert.equal(FADE, 0.997);
  assert.deepEqual(field(2, 3, 0.5), [0.5, 1.5]); // -yt - tx + y, xx - tx - x + t
  for (let time = 0; time < 7; time += 0.1) {
    assert.ok(parameter(time) >= -0.2852 && parameter(time) <= -0.2851);
  }
});

test('the orbit stays inside the visible part of the canvas', () => {
  const points = new Float32Array(COUNT * 2);
  for (let frame = 0; frame < 1200; frame++) {
    writeOrbit(frame / 60, points);
    for (let i = 0; i < points.length; i += 2) {
      assert.ok(Math.abs(points[i] - 0.08) < (0.55 * 16) / 9 && Math.abs(points[i + 1] - 0.1) < 0.55);
    }
  }
});
