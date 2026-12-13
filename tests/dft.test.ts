import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { fitCamera, viewOf, worldToCell } from '../src/math/view';
import { createEpicyclesScene, EPICYCLES_PERIOD, EPICYCLES_WINDOW } from '../src/scenes/showcases/epicycles';
import { dft, epicycles, inverseDft, tipAt, type ComplexSeries } from '../src/scenes/showcases/epicycles/dft';
import { INITIALS, samplePath } from '../src/scenes/showcases/epicycles/path';

function series(values: [number, number][]): ComplexSeries {
  return { re: Float64Array.from(values, (v) => v[0]), im: Float64Array.from(values, (v) => v[1]) };
}

describe('DFT', () => {
  it('finds a single rotating term', () => {
    const n = 16;
    const path = series(Array.from({ length: n }, (_, j) => {
      const angle = (2 * Math.PI * 3 * j) / n + 0.5;
      return [2 * Math.cos(angle), 2 * Math.sin(angle)];
    }));
    const c = dft(path);
    for (let k = 0; k < n; k++) {
      expect(Math.hypot(c.re[k]!, c.im[k]!)).toBeCloseTo(k === 3 ? 2 : 0, 12);
    }
    expect(Math.atan2(c.im[3]!, c.re[3]!)).toBeCloseTo(0.5, 12);
  });

  it('puts the mean in the constant term', () => {
    const c = dft(series([[1, 2], [3, -4], [5, 6], [-1, 0]]));
    expect(c.re[0]).toBeCloseTo(2, 12);
    expect(c.im[0]).toBeCloseTo(1, 12);
  });

  it('is inverted by the inverse transform', () => {
    const path = samplePath(INITIALS, 512);
    const back = inverseDft(dft(path));
    for (let j = 0; j < 512; j++) {
      expect(Math.abs(back.re[j]! - path.re[j]!)).toBeLessThan(1e-9);
      expect(Math.abs(back.im[j]! - path.im[j]!)).toBeLessThan(1e-9);
    }
  });

  it('gives epicycles whose tip reconstructs the input path at every sample', () => {
    const n = 512;
    const path = samplePath(INITIALS, n);
    const terms = epicycles(dft(path));
    expect(terms).toHaveLength(n);
    const out = new Float64Array(2);
    for (let j = 0; j < n; j++) {
      tipAt(terms, j / n, out);
      expect(Math.abs(out[0]! - path.re[j]!)).toBeLessThan(1e-9);
      expect(Math.abs(out[1]! - path.im[j]!)).toBeLessThan(1e-9);
    }
  });

  it('orders epicycles with the constant first, then by decreasing radius', () => {
    const terms = epicycles(dft(samplePath(INITIALS, 128)));
    expect(terms[0]!.freq).toBe(0);
    for (let i = 2; i < terms.length; i++) expect(terms[i]!.radius).toBeLessThanOrEqual(terms[i - 1]!.radius);
    expect(new Set(terms.map((term) => term.freq)).size).toBe(128);
    expect(Math.min(...terms.map((term) => term.freq))).toBe(-64);
    expect(Math.max(...terms.map((term) => term.freq))).toBe(63);
  });
});

describe('RC path', () => {
  it('is centred, closed and split into drawn and pen-up samples', () => {
    const n = 512;
    const { re, im, pen } = samplePath(INITIALS, n);
    expect(Math.abs(Math.min(...re) + Math.max(...re))).toBeLessThan(0.02);
    expect(Math.abs(Math.min(...im) + 0.5)).toBeLessThan(0.02);
    expect(Math.abs(Math.max(...im) - 0.5)).toBeLessThan(0.02);
    const drawn = pen.reduce((sum, p) => sum + p, 0);
    expect(drawn / n).toBeGreaterThan(0.75);
    expect(drawn).toBeLessThan(n);
    let longest = 0;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const jump = Math.hypot(re[k]! - re[j]!, im[k]! - im[j]!);
      if (pen[j] === 1 && pen[k] === 1) longest = Math.max(longest, jump);
      expect(jump).toBeLessThan(0.06);
    }
    expect(longest).toBeLessThan(0.02);
    let runs = 0;
    for (let j = 0; j < n; j++) if (pen[j] === 1 && pen[(j + n - 1) % n] === 0) runs++;
    expect(runs).toBe(2);
  });
});

describe('epicycles scene', () => {
  function frame(t: number, width = 120, height = 40): Grid {
    const scene = createEpicyclesScene();
    scene.init();
    const grid = new Grid(width, height);
    grid.cellAspect = 2;
    scene.update(t, 0);
    scene.draw(grid);
    return grid;
  }

  const count = (grid: Grid, style: string): number =>
    grid.styles.filter((s, i) => s === style && grid.chars[i] !== ' ').length;

  it('draws circles in the grid colour and the tip and trail in the accent', () => {
    const grid = frame(EPICYCLES_PERIOD * 1.5);
    expect(count(grid, 'grid')).toBeGreaterThan(40);
    expect(count(grid, 'accent')).toBeGreaterThan(60);
    expect(grid.chars.filter((c, i) => c === '@' && grid.styles[i] === 'accent').length).toBeGreaterThanOrEqual(1);
  });

  it('traces the RC path: every drawn sample of the path lies on the accent trail', () => {
    const n = 512;
    const { re, im, pen } = samplePath(INITIALS, n);
    for (const [width, height] of [[220, 69], [40, 43]] as const) {
      const grid = frame(2 * EPICYCLES_PERIOD - 0.01, width, height);
      const viewport = { width, height, cellAspect: 2 };
      const view = viewOf(fitCamera(EPICYCLES_WINDOW, viewport), viewport);
      let checked = 0;
      for (let j = Math.ceil(0.07 * n); j < n; j++) {
        if (pen[j] !== 1 || pen[(j + 1) % n] !== 1 || pen[j - 1] !== 1) continue;
        const cell = worldToCell(view, viewport, re[j]!, im[j]!);
        expect(grid.get(Math.floor(cell.x), Math.floor(cell.y))?.style, `sample ${j}`).toBe('accent');
        checked++;
      }
      expect(checked).toBeGreaterThan(350);
    }
  });

  it('starts with an empty trail that grows as the tip moves', () => {
    expect(count(frame(0), 'accent')).toBeLessThanOrEqual(6);
    const early = count(frame(2), 'accent');
    const later = count(frame(8), 'accent');
    expect(early).toBeGreaterThan(6);
    expect(later).toBeGreaterThan(early);
  });

  it('loops with no jump: one period later the frame is identical', () => {
    for (const t of [3, 7.5, 15.875]) {
      const a = frame(EPICYCLES_PERIOD + t);
      const b = frame(2 * EPICYCLES_PERIOD + t);
      expect(b.toString()).toBe(a.toString());
      expect(b.styles).toEqual(a.styles);
    }
  });

  it('moves the tip continuously across the loop point', () => {
    const cell = (t: number): [number, number] => {
      const grid = frame(t, 220, 69);
      const i = grid.chars.findIndex((c, j) => c === '@' && grid.styles[j] === 'accent');
      return [i % 220, Math.floor(i / 220)];
    };
    const before = cell(2 * EPICYCLES_PERIOD - 1 / 120);
    const after = cell(2 * EPICYCLES_PERIOD + 1 / 120);
    expect(Math.abs(after[0] - before[0])).toBeLessThanOrEqual(2);
    expect(Math.abs(after[1] - before[1])).toBeLessThanOrEqual(2);
  });

  it('keeps the whole trail inside phone and desktop grids', () => {
    for (const [width, height] of [[40, 43], [220, 69]] as const) {
      const grid = frame(EPICYCLES_PERIOD * 1.9, width, height);
      expect(count(grid, 'accent')).toBeGreaterThan(20);
      for (let x = 0; x < width; x++) {
        expect(grid.get(x, 0)?.style).not.toBe('accent');
        expect(grid.get(x, height - 1)?.style).not.toBe('accent');
      }
    }
  });
});
