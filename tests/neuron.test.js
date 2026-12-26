import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORBITS, createOrbits, step } from '../static/neuron/field.js';

/** @param {number} actual @param {number} expected */
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('one step from a known point', () => {
  const [x0, y0] = step(0, 0);
  near(x0, 0.0461686235568); // tanh(0.05) * sigmoid(2.5)
  near(y0, -0.0877872784336); // tanh(-0.1) * sigmoid(2)

  const [x1, y1] = step(0.5, -0.25); // both lines use the old x and y
  near(x1, 0); // tanh(-0.7 + 0.65 + 0.05)
  near(y1, 0.3957643332375); // tanh(0.425) * sigmoid(4.3)
});

test('settled points stay within the attractor and reach its edges', () => {
  const count = ORBITS * 1000;
  const points = new Float32Array(count * 2);
  createOrbits()(points, count);
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    maxX = Math.max(maxX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxY = Math.max(maxY, points[i + 1]);
  }
  for (const [actual, expected] of [[minX, -0.873], [maxX, 0.724], [minY, -0.499], [maxY, 0.727]]) {
    assert.ok(Math.abs(actual - expected) < 0.002, `${actual} is not ${expected}`);
  }
});

test('the same seed gives the same points, however they are split up', () => {
  const whole = new Float32Array(4000);
  createOrbits(7)(whole, 2000);

  const write = createOrbits(7);
  const first = new Float32Array(1400);
  const rest = new Float32Array(2600);
  write(first, 700);
  write(rest, 1300);
  assert.deepEqual([...first, ...rest], [...whole]);

  const other = new Float32Array(4000);
  createOrbits(8)(other, 2000);
  assert.notDeepEqual(other, whole);
});
