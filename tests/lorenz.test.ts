import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { theme } from '../src/core/theme';
import { createLorenzScene } from '../src/scenes/showcases/lorenz';
import { derivative, LORENZ, rk4Step, type Vec3 } from '../src/scenes/showcases/lorenz/lorenz';

function integrate(from: Vec3, h: number, steps: number): Vec3 {
  let state = from;
  for (let i = 0; i < steps; i++) state = rk4Step(state, h);
  return state;
}

const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('Lorenz system', () => {
  it('uses the classic parameters', () => {
    expect(LORENZ).toEqual({ sigma: 10, rho: 28, beta: 8 / 3 });
  });

  it('evaluates the right-hand side', () => {
    expect(derivative([1, 2, 3])).toEqual([10, 23, 2 - 8]);
    expect(derivative([0, 0, 0])).toEqual([0, 0, 0]);
    const c = Math.sqrt((8 / 3) * 27);
    for (const v of derivative([c, c, 27])) expect(v).toBeCloseTo(0, 12);
  });

  // Reference: the same RK4 step from (1, 1, 1) with h = 1/100 in exact rational arithmetic (Python fractions).
  it('matches a reference RK4 step', () => {
    const [x, y, z] = rk4Step([1, 1, 1], 0.01);
    expect(x).toBeCloseTo(1.0125671910736112, 13);
    expect(y).toBeCloseTo(1.2599177989452743, 13);
    expect(z).toBeCloseTo(0.9848909717916053, 13);
  });

  // Reference: the solution at t = 0.1 from (1, 1, 1) by an order-40 Taylor series method in exact arithmetic.
  it('converges to the true solution with fourth-order accuracy', () => {
    const exact: Vec3 = [2.133107618644515, 4.471420177185416, 1.1138988857786365];
    const coarse = distance(integrate([1, 1, 1], 0.01, 10), exact);
    const fine = distance(integrate([1, 1, 1], 0.005, 20), exact);
    expect(fine).toBeLessThan(1e-6);
    expect(distance(integrate([1, 1, 1], 0.000625, 160), exact)).toBeLessThan(1e-9);
    expect(coarse / fine).toBeGreaterThan(12);
    expect(coarse / fine).toBeLessThan(20);
  });

  it('stays on the attractor', () => {
    let state: Vec3 = [1, 1, 1];
    let maxX = 0;
    let maxY = 0;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < 40000; i++) {
      state = rk4Step(state, 0.005);
      maxX = Math.max(maxX, Math.abs(state[0]));
      maxY = Math.max(maxY, Math.abs(state[1]));
      minZ = Math.min(minZ, state[2]);
      maxZ = Math.max(maxZ, state[2]);
    }
    expect(maxX).toBeLessThan(25);
    expect(maxY).toBeLessThan(32);
    expect(minZ).toBeGreaterThan(-1);
    expect(maxZ).toBeLessThan(55);
    expect(maxX).toBeGreaterThan(15);
    expect(maxZ).toBeGreaterThan(40);
  });
});

describe('Lorenz scene', () => {
  function run(width: number, height: number) {
    const scene = createLorenzScene();
    scene.init();
    const draw = (t: number, dt: number): Grid => {
      const grid = new Grid(width, height);
      grid.cellAspect = 2;
      scene.update(t, dt);
      scene.draw(grid);
      return grid;
    };
    return draw;
  }

  it('shades the attractor with the brightness ramp, densest cells darkest', () => {
    const grid = run(220, 69)(0, 0);
    const levels = new Set<number>();
    let lit = 0;
    for (const char of grid.chars) {
      if (char === ' ') continue;
      lit++;
      expect(theme.ramp).toContain(char);
      levels.add(theme.ramp.indexOf(char));
    }
    expect(lit).toBeGreaterThan(1500);
    expect(levels.size).toBeGreaterThanOrEqual(6);
    expect(grid.styles.filter((style, i) => style === 'accent' && grid.chars[i] !== ' ').length).toBeGreaterThan(3);
  });

  it('fills the first frame and fits phone and desktop grids', () => {
    for (const [width, height] of [[40, 43], [220, 69]] as const) {
      const rows = run(width, height)(0, 0).toString().split('\n');
      expect(rows[0]!.trim()).toBe('');
      expect(rows[height - 1]!.trim()).toBe('');
      expect(rows.filter((row) => row.trim() !== '').length).toBeGreaterThan(height * 0.25);
    }
  });

  it('rotates and keeps integrating', () => {
    const draw = run(120, 40);
    const first = draw(0, 0).toString();
    expect(draw(0, 0).toString()).toBe(first);
    expect(draw(0, 0.5).toString()).not.toBe(first);
    const stepped = draw(0, 0).toString();
    expect(draw(15, 0).toString()).not.toBe(stepped);
  });

  it('changes smoothly from frame to frame', () => {
    const draw = run(120, 40);
    let previous = draw(0, 1 / 60);
    for (let i = 1; i <= 120; i++) {
      const next = draw(i / 60, 1 / 60);
      let changed = 0;
      let lit = 0;
      for (let c = 0; c < next.chars.length; c++) {
        if (next.chars[c] !== ' ') lit++;
        if (next.chars[c] !== previous.chars[c]) changed++;
      }
      expect(changed / lit).toBeLessThan(0.2);
      previous = next;
    }
  });
});
