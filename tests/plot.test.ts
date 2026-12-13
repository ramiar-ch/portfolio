import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { theme } from '../src/core/theme';
import { plotExplicit } from '../src/math/plot';
import { curveOf } from './helpers';

const view = { xMin: -4, xMax: 4, yMin: -2, yMax: 2 };

function litRows(grid: Grid, col: number): number[] {
  const rows: number[] = [];
  for (let row = 0; row < grid.height; row++) {
    if (grid.get(col, row)?.char !== ' ') rows.push(row);
  }
  return rows;
}

function gridFor(width = 40, height = 11): Grid {
  const grid = new Grid(width, height);
  grid.cellAspect = 2;
  return grid;
}

describe('plotExplicit', () => {
  it('lights the middle row for y = 0', () => {
    const grid = gridFor();
    plotExplicit(grid, () => 0, view);
    for (let col = 0; col < grid.width; col++) expect(litRows(grid, col)).toEqual([5]);
  });

  it('lights the expected row for a constant', () => {
    const grid = gridFor(40, 20);
    plotExplicit(grid, () => 1.5, view);
    for (let col = 0; col < grid.width; col++) expect(litRows(grid, col)).toContain(2);
    expect(litRows(grid, 0).every((row) => row <= 3)).toBe(true);
  });

  it('lights the cell containing each point of y = x', () => {
    const grid = gridFor(40, 20);
    plotExplicit(grid, (x) => x / 2, view);
    for (let col = 0; col < grid.width; col++) {
      const x = view.xMin + ((col + 0.5) / grid.width) * (view.xMax - view.xMin);
      const row = Math.floor(((view.yMax - x / 2) / (view.yMax - view.yMin)) * grid.height);
      expect(litRows(grid, col)).toContain(row);
    }
    expect(grid.get(0, 0)?.char).toBe(' ');
    expect(grid.get(39, 19)?.char).toBe(' ');
  });

  it('draws only ramp characters, in the requested style', () => {
    const grid = gridFor();
    plotExplicit(grid, Math.sin, view, { style: 'grid' });
    let lit = 0;
    for (let row = 0; row < grid.height; row++) {
      for (let col = 0; col < grid.width; col++) {
        const cell = grid.get(col, row);
        if (!cell || cell.char === ' ') continue;
        lit++;
        expect(theme.ramp).toContain(cell.char);
        expect(cell.style).toBe('grid');
      }
    }
    expect(lit).toBeGreaterThan(grid.width);
  });

  it('keeps steep sections connected', () => {
    const grid = gridFor(40, 30);
    plotExplicit(grid, (x) => 1.9 * Math.sin(3 * x), view);
    for (let col = 1; col < grid.width; col++) {
      const here = litRows(grid, col);
      const before = litRows(grid, col - 1);
      expect(here.length).toBeGreaterThan(0);
      const gap = Math.max(here[0]! - before[before.length - 1]!, before[0]! - here[here.length - 1]!);
      expect(gap).toBeLessThanOrEqual(1);
    }
  });

  it('leaves gaps where the function is not finite', () => {
    const grid = gridFor();
    plotExplicit(grid, (x) => Math.sqrt(x), { xMin: -4, xMax: 4, yMin: -2, yMax: 2 });
    for (let col = 0; col < 18; col++) expect(litRows(grid, col)).toEqual([]);
    for (let col = 21; col < grid.width; col++) expect(litRows(grid, col).length).toBeGreaterThan(0);
  });

  it('draws nothing when the curve is outside the view', () => {
    const grid = gridFor();
    plotExplicit(grid, () => 100, view);
    expect(grid.toString().trim()).toBe('');
  });

  it('plots a compiled expression that moves with t', () => {
    const curve = curveOf('y = sin(x - t)');
    if (curve.form !== 'explicit') throw new Error('expected explicit');
    const frame = (t: number): string => {
      const grid = gridFor(60, 16);
      plotExplicit(grid, (x) => curve.y(x, t), { xMin: -Math.PI, xMax: Math.PI, yMin: -1.5, yMax: 1.5 });
      return grid.toString();
    };
    expect(frame(0)).not.toBe(frame(1));
    expect(frame(0)).toBe(frame(2 * Math.PI));
  });
});
