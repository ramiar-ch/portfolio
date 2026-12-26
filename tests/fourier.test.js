import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curvePath, partialSum } from '../static/fourier/fourier.js';

test('the partial sum approaches the square wave', () => {
  assert.ok(Math.abs(partialSum(500, Math.PI / 2) - 1) < 0.01);
  assert.ok(Math.abs(partialSum(500, -Math.PI / 2) + 1) < 0.01);
});

test('the overshoot tends to about 9% of the jump', () => {
  const overshoot = (partialSum(500, Math.PI / 1000) - 1) / 2;
  assert.ok(Math.abs(overshoot - 0.0895) < 0.001);
});

test('the curve spans the full width', () => {
  assert.match(curvePath(3, { width: 500, height: 220, amplitude: 70 }), /^M0\.00 .*L500\.00 [\d.]+$/);
});
