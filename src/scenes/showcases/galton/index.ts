import type { Grid } from '../../../core/grid';
import { theme } from '../../../core/theme';
import { plotExplicit } from '../../../math/plot';
import type { Scene } from '../../scene';
import { Galton, normalPdf, rightsAfter } from './galton';

export const GALTON_ROWS = 12;
export const NORMAL_AFTER = 200;

const SEED = 20261213;
const MIN_PEAK = 12;
const BAR_RAMP = theme.ramp.slice(0, 8);
const OPTIONS = { rows: GALTON_ROWS, seed: SEED, ballsPerSecond: 12, stagesPerSecond: 8, dropStages: 4 };

export function createGaltonScene(): Scene {
  let model = new Galton(OPTIONS);

  return {
    id: 'galton',
    title: 'Galton board',
    description:
      'Balls fall through twelve rows of pegs, going left or right at random, and pile up in bins. The pile grows into a bell-shaped histogram, and a normal curve is drawn over it after 200 balls.',
    stillTime: 24,
    init() {
      model = new Galton(OPTIONS);
    },
    update(_t, dt) {
      model.step(dt);
    },
    draw(grid: Grid) {
      const { width, height } = grid;
      if (width < GALTON_ROWS * 2 + 4 || height < GALTON_ROWS + 10) return;
      const rows = GALTON_ROWS;
      const half = Math.max(1, Math.min(4, Math.floor((width - 4) / (2 * (rows + 1)))));
      const pitch = height >= 56 ? 2 : 1;
      const centre = Math.floor(width / 2);
      const boardTop = 3 + pitch;
      const boardBottom = boardTop + rows * pitch;
      const base = height - 4;
      const barRows = base - boardBottom;
      const barHalf = Math.max(0, half - 1);
      const column = (halfSteps: number): number => centre + halfSteps * half;

      for (let row = 0; row < rows; row++) {
        for (let j = 0; j <= row; j++) grid.set(column(2 * j - row), boardTop + row * pitch, '·', 'grid');
      }

      const peak = Math.max(MIN_PEAK, model.peak);
      const top = BAR_RAMP.length - 1;
      const full = BAR_RAMP.charAt(top);
      const levelOf = (bin: number): number => ((model.bins[bin] as number) / peak) * barRows;
      for (let bin = 0; bin <= rows; bin++) {
        const level = levelOf(bin);
        const whole = Math.floor(level);
        const part = BAR_RAMP.charAt(Math.round((level - whole) * top));
        const at = column(2 * bin - rows);
        for (let col = at - barHalf; col <= at + barHalf; col++) {
          for (let k = 0; k < whole; k++) grid.set(col, base - k, full, 'fg');
          if (part !== ' ') grid.set(col, base - whole, part, 'fg');
        }
        if (half >= 2) {
          const text = String(bin);
          grid.text(at - Math.floor((text.length - 1) / 2), base + 1, text, 'grid');
        }
      }

      for (const { path, stage } of model.balls) {
        const s = Math.floor(stage);
        const f = stage - s;
        let x: number;
        let y: number;
        if (s === 0) {
          x = 0;
          y = boardTop - pitch + f * pitch;
        } else if (s <= rows) {
          const from = 2 * rightsAfter(path, s - 1) - (s - 1);
          const to = 2 * rightsAfter(path, s) - s;
          x = from + (to - from) * f;
          y = boardTop + (s - 1 + f) * pitch;
        } else {
          const bin = rightsAfter(path, rows);
          const landing = base - Math.floor(levelOf(bin));
          x = 2 * bin - rows;
          y = boardBottom + ((stage - rows - 1) / OPTIONS.dropStages) * (landing - boardBottom);
        }
        grid.set(Math.round(centre + x * half), Math.round(y), 'o', 'fg');
      }

      const count = `N = ${model.total}`;
      grid.text(centre - Math.floor(count.length / 2), base + 2, count, 'grid');

      if (model.total >= NORMAL_AFTER) {
        const cells = { xMin: 0, xMax: width, yMin: 0, yMax: height };
        const floor = height - 1 - base;
        const curve = (px: number): number => {
          const bin = (px - 0.5 - centre) / (2 * half) + rows / 2;
          const level = ((model.total * normalPdf(bin, rows / 2, rows / 4)) / peak) * barRows;
          return level < 0.6 ? NaN : floor + level;
        };
        plotExplicit(grid, curve, cells, { style: 'accent' });
      }
    },
    dispose() {
      model.balls.length = 0;
    },
  };
}
