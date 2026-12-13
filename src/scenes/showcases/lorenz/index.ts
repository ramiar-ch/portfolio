import type { Grid } from '../../../core/grid';
import { theme } from '../../../core/theme';
import { fitCamera, viewOf, type View } from '../../../math/view';
import type { Scene } from '../../scene';
import { rk4Step, type Vec3 } from './lorenz';

const STEP = 0.005;
const STEPS_PER_SECOND = 180;
const MAX_STEPS_PER_FRAME = 60;
const POINTS = 20000;
const TRANSIENT = 2000;
const HEAD = 160;
const TURN_SECONDS = 60;
const WINDOW: View = { xMin: -30, xMax: 30, yMin: -3, yMax: 53 };

export function createLorenzScene(): Scene {
  const xs = new Float32Array(POINTS);
  const ys = new Float32Array(POINTS);
  const zs = new Float32Array(POINTS);
  let state: Vec3 = [1, 1, 1];
  let head = 0;
  let pending = 0;
  let time = 0;
  let counts = new Uint16Array(0);
  let recent = new Uint8Array(0);
  let scale = 0;
  let moved = false;

  const step = (): void => {
    state = rk4Step(state, STEP);
    xs[head] = state[0];
    ys[head] = state[1];
    zs[head] = state[2];
    head = (head + 1) % POINTS;
  };

  return {
    id: 'lorenz',
    title: 'Lorenz attractor',
    description:
      'A trajectory of the Lorenz system, a butterfly-shaped tangle of two lobes that never repeats, slowly rotating. Denser characters mark where the trajectory passes most often.',
    stillTime: 0,
    init() {
      for (let i = 0; i < TRANSIENT; i++) state = rk4Step(state, STEP);
      for (let i = 0; i < POINTS; i++) step();
    },
    update(t, dt) {
      time = t;
      moved = true;
      pending += dt * STEPS_PER_SECOND;
      const steps = Math.min(MAX_STEPS_PER_FRAME, Math.floor(pending));
      pending = Math.min(1, pending - steps);
      for (let i = 0; i < steps; i++) step();
    },
    draw(grid: Grid) {
      const { width, height } = grid;
      if (width === 0 || height === 0) return;
      const size = width * height;
      if (counts.length !== size) {
        counts = new Uint16Array(size);
        recent = new Uint8Array(size);
        scale = 0;
      } else {
        counts.fill(0);
        recent.fill(0);
      }
      const viewport = { width, height, cellAspect: grid.cellAspect };
      const view = viewOf(fitCamera(WINDOW, viewport), viewport);
      const xScale = width / (view.xMax - view.xMin);
      const yScale = height / (view.yMax - view.yMin);
      const angle = (2 * Math.PI * time) / TURN_SECONDS;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      let peak = 1;
      let tip = -1;
      for (let age = POINTS - 1; age >= 0; age--) {
        const i = (head - 1 - age + 2 * POINTS) % POINTS;
        const px = (xs[i] as number) * cos - (ys[i] as number) * sin;
        const col = Math.floor((px - view.xMin) * xScale);
        const row = Math.floor((view.yMax - (zs[i] as number)) * yScale);
        if (col < 0 || row < 0 || col >= width || row >= height) continue;
        const cell = row * width + col;
        const count = (counts[cell] as number) + 1;
        counts[cell] = count;
        if (count > peak) peak = count;
        if (age < HEAD) recent[cell] = 1;
        if (age === 0) tip = cell;
      }

      if (scale === 0) scale = peak;
      else if (moved) scale += (peak - scale) * 0.05;
      moved = false;
      const { ramp } = theme;
      const top = ramp.length - 1;
      const span = Math.log(Math.max(2, scale));
      for (let cell = 0; cell < size; cell++) {
        const count = counts[cell] as number;
        if (count === 0) continue;
        const level = Math.min(top, 1 + Math.floor((Math.log(count) / span) * (top - 1)));
        grid.chars[cell] = cell === tip ? ramp.charAt(top) : ramp.charAt(level);
        grid.styles[cell] = recent[cell] === 1 ? 'accent' : 'fg';
      }
    },
    dispose() {
      counts = new Uint16Array(0);
      recent = new Uint8Array(0);
    },
  };
}
