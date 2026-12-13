import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { createGaltonScene, GALTON_ROWS, NORMAL_AFTER } from '../src/scenes/showcases/galton';
import {
  binomialPmf,
  dropPath,
  Galton,
  mulberry32,
  normalPdf,
  rightsAfter,
} from '../src/scenes/showcases/galton/galton';

const OPTIONS = { rows: 12, seed: 1, ballsPerSecond: 12, stagesPerSecond: 8, dropStages: 4 };

function frequencies(seed: number, balls: number, rows = 12): number[] {
  const model = new Galton({ ...OPTIONS, rows, seed });
  for (let i = 0; i < balls; i++) model.drop();
  return Array.from(model.bins, (count) => count / balls);
}

function worstError(frequency: number[], rows = 12): number {
  return Math.max(...frequency.map((f, k) => Math.abs(f - binomialPmf(rows, k))));
}

describe('Galton helpers', () => {
  it('has a seeded, repeatable, uniform random source', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
    expect(Array.from({ length: 5 }, c)).not.toEqual(first);
    const random = mulberry32(7);
    let sum = 0;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 100000; i++) {
      const value = random();
      low = Math.min(low, value);
      high = Math.max(high, value);
      sum += value;
    }
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThan(1);
    expect(sum / 100000).toBeCloseTo(0.5, 2);
  });

  it('counts right turns along a path', () => {
    expect(rightsAfter(0b101101, 6)).toBe(4);
    expect(rightsAfter(0b101101, 3)).toBe(2);
    expect(rightsAfter(0b101101, 0)).toBe(0);
    const random = mulberry32(3);
    for (let i = 0; i < 200; i++) expect(dropPath(random, 12)).toBeLessThan(1 << 12);
  });

  it('knows the binomial and normal distributions', () => {
    expect(binomialPmf(4, 2)).toBeCloseTo(6 / 16, 12);
    expect(binomialPmf(12, 0)).toBeCloseTo(1 / 4096, 15);
    let total = 0;
    for (let k = 0; k <= 12; k++) total += binomialPmf(12, k);
    expect(total).toBeCloseTo(1, 12);
    expect(normalPdf(0, 0, 1)).toBeCloseTo(0.3989422804014327, 12);
    expect(normalPdf(6, 6, 3)).toBeCloseTo(binomialPmf(12, 6), 1);
  });
});

describe('Galton bin counts', () => {
  it('converge towards the binomial distribution over many seeded runs', () => {
    const errors = { small: 0, medium: 0, large: 0 };
    const seeds = Array.from({ length: 25 }, (_, i) => i + 1);
    for (const seed of seeds) {
      errors.small += worstError(frequencies(seed, 200)) / seeds.length;
      errors.medium += worstError(frequencies(seed, 5000)) / seeds.length;
      const large = worstError(frequencies(seed, 100000));
      expect(large).toBeLessThan(0.006);
      errors.large += large / seeds.length;
    }
    expect(errors.medium).toBeLessThan(errors.small / 3);
    expect(errors.large).toBeLessThan(errors.medium / 3);
  }, 30000);

  it('pass a chi-squared goodness-of-fit check against Binomial(12, 1/2)', () => {
    // 12 degrees of freedom: the 99.9th percentile is 32.9. Fixed seeds, so this cannot flake.
    const balls = 50000;
    for (const seed of [11, 22, 33, 44, 55]) {
      const chi = frequencies(seed, balls).reduce((sum, f, k) => {
        const expected = binomialPmf(12, k);
        return sum + (balls * (f - expected) ** 2) / expected;
      }, 0);
      expect(chi).toBeLessThan(32.9);
    }
  });

  it('have the binomial mean and variance, for other board sizes too', () => {
    for (const rows of [6, 12, 16]) {
      const f = frequencies(99, 200000, rows);
      const mean = f.reduce((sum, p, k) => sum + p * k, 0);
      const variance = f.reduce((sum, p, k) => sum + p * (k - mean) ** 2, 0);
      expect(mean).toBeCloseTo(rows / 2, 1);
      expect(variance / (rows / 4)).toBeCloseTo(1, 1);
    }
  });
});

describe('Galton model', () => {
  it('releases balls at the set rate and lands each in the bin its path leads to', () => {
    const model = new Galton(OPTIONS);
    const expected = new Array<number>(13).fill(0);
    const seen = new Set<object>();
    for (let i = 0; i < 600; i++) {
      model.step(1 / 60);
      for (const ball of model.balls) {
        if (seen.has(ball)) continue;
        seen.add(ball);
        expected[rightsAfter(ball.path, 12)]!++;
      }
    }
    expect(seen.size).toBe(120);
    const inFlight = new Array<number>(13).fill(0);
    for (const ball of model.balls) inFlight[rightsAfter(ball.path, 12)]!++;
    expect(Array.from(model.bins)).toEqual(expected.map((count, k) => count - inFlight[k]!));
    expect(model.total).toBe(120 - model.balls.length);
    expect(model.total).toBeGreaterThan(90);
    for (const ball of model.balls) expect(ball.stage).toBeLessThan(model.stages);
  });

  it('is deterministic for a seed and independent of the frame rate', () => {
    const run = (dt: number, frames: number): number[] => {
      const model = new Galton(OPTIONS);
      for (let i = 0; i < frames; i++) model.step(dt);
      return Array.from(model.bins);
    };
    expect(run(1 / 64, 1280)).toEqual(run(1 / 64, 1280));
    expect(run(1 / 32, 640)).toEqual(run(1 / 64, 1280));
  });

  it('ignores zero and negative time steps', () => {
    const model = new Galton(OPTIONS);
    model.step(0);
    model.step(-1);
    model.step(NaN);
    expect(model.balls).toHaveLength(0);
    expect(model.total).toBe(0);
  });
});

describe('Galton scene', () => {
  function run(seconds: number, width = 220, height = 69): Grid {
    const scene = createGaltonScene();
    scene.init();
    for (let i = 0; i < seconds * 60; i++) scene.update(i / 60, 1 / 60);
    const grid = new Grid(width, height);
    grid.cellAspect = 2;
    scene.draw(grid);
    return grid;
  }

  const accent = (grid: Grid): number =>
    grid.styles.filter((style, i) => style === 'accent' && grid.chars[i] !== ' ').length;

  it('draws a triangle of pegs and falling balls', () => {
    expect(run(0).chars.filter((c) => c === '·').length).toBe((GALTON_ROWS * (GALTON_ROWS + 1)) / 2);
    const grid = run(3);
    expect(grid.chars.filter((c) => c === 'o').length).toBeGreaterThan(5);
    expect(accent(grid)).toBe(0);
  });

  it('builds a histogram that peaks in the middle', () => {
    const grid = run(60);
    const heights = Array.from({ length: GALTON_ROWS + 1 }, (_, bin) => {
      const col = 110 + (2 * bin - GALTON_ROWS) * 4;
      let height = 0;
      for (let row = 0; row < 69; row++) if (grid.get(col, row)?.char === '#') height++;
      return height;
    });
    expect(Math.max(...heights)).toBeGreaterThan(25);
    expect(heights.indexOf(Math.max(...heights))).toBeGreaterThanOrEqual(5);
    expect(heights.indexOf(Math.max(...heights))).toBeLessThanOrEqual(7);
    expect(heights[0]).toBeLessThanOrEqual(1);
    expect(heights[GALTON_ROWS]).toBeLessThanOrEqual(1);
  });

  it('overlays the normal curve only once enough balls have fallen', () => {
    const balls = (grid: Grid): number => Number(/N = (\d+)/.exec(grid.toString())?.[1]);
    const early = run(10);
    expect(balls(early)).toBeLessThan(NORMAL_AFTER);
    expect(accent(early)).toBe(0);
    const late = run(30);
    expect(balls(late)).toBeGreaterThanOrEqual(NORMAL_AFTER);
    expect(accent(late)).toBeGreaterThan(40);
    const rows = late.toString().split('\n');
    for (let x = 0; x < 220; x++) {
      expect(late.get(x, 66)?.style).not.toBe('accent');
      expect(late.get(x, 28)?.style).not.toBe('accent');
    }
    expect(rows[66]).toMatch(/0 +1 +2 +3 +4 +5 +6 +7 +8 +9 +10 +11 +12/);
  });

  it('never outgrows the grid however long it runs', () => {
    for (const [width, height] of [[40, 43], [220, 69]] as const) {
      const rows = run(240, width, height).toString().split('\n');
      expect(rows[0]!.trim()).toBe('');
      expect(rows[2]!.trim()).toBe('');
      expect(rows[height - 2]!.trim()).toMatch(/^N = \d+$/);
      expect(rows[height - 1]!.trim()).toBe('');
    }
  });

  it('draws nothing on a grid too small for the board', () => {
    expect(run(5, 20, 10).toString().trim()).toBe('');
  });
});
