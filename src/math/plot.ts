import type { Grid } from '../core/grid';
import { theme, type Style } from '../core/theme';

export interface View {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface PlotOptions {
  style?: Style;
  ramp?: string;
  strokeWidth?: number;
}

const SAMPLES_PER_COLUMN = 4;
const SUBSAMPLES = 4;
const LIMIT = 1e6;

export function plotExplicit(
  grid: Grid,
  f: (x: number) => number,
  view: View,
  options: PlotOptions = {},
): void {
  const { width, height, cellAspect } = grid;
  if (width === 0 || height === 0) return;
  const style = options.style ?? 'fg';
  const ramp = options.ramp ?? theme.ramp;
  const reach = (options.strokeWidth ?? 1.1) / 2;
  const reachSq = reach * reach;

  const count = width * SAMPLES_PER_COLUMN;
  const ys = new Float64Array(count + 1);
  const yScale = (height * cellAspect) / (view.yMax - view.yMin);
  for (let i = 0; i <= count; i++) {
    const value = f(view.xMin + (i / count) * (view.xMax - view.xMin));
    const py = (view.yMax - value) * yScale;
    ys[i] = Number.isFinite(py) ? Math.max(-LIMIT, Math.min(LIMIT, py)) : NaN;
  }

  const margin = Math.ceil(reach) * SAMPLES_PER_COLUMN;
  for (let col = 0; col < width; col++) {
    const first = Math.max(0, col * SAMPLES_PER_COLUMN - margin);
    const last = Math.min(count, (col + 1) * SAMPLES_PER_COLUMN + margin);
    let top = Infinity;
    let bottom = -Infinity;
    for (let i = first; i <= last; i++) {
      const py = ys[i] as number;
      if (py < top) top = py;
      if (py > bottom) bottom = py;
    }
    if (top > bottom) continue;
    const rowFrom = Math.max(0, Math.floor((top - reach) / cellAspect));
    const rowTo = Math.min(height - 1, Math.floor((bottom + reach) / cellAspect));

    for (let row = rowFrom; row <= rowTo; row++) {
      let covered = 0;
      for (let sy = 0; sy < SUBSAMPLES; sy++) {
        const qy = (row + (sy + 0.5) / SUBSAMPLES) * cellAspect;
        for (let sx = 0; sx < SUBSAMPLES; sx++) {
          const qx = col + (sx + 0.5) / SUBSAMPLES;
          for (let i = first; i < last; i++) {
            const ay = ys[i] as number;
            const by = ys[i + 1] as number;
            if (ay !== ay || by !== by) continue;
            const ax = i / SAMPLES_PER_COLUMN;
            const vx = 1 / SAMPLES_PER_COLUMN;
            const vy = by - ay;
            let k = ((qx - ax) * vx + (qy - ay) * vy) / (vx * vx + vy * vy);
            k = k < 0 ? 0 : k > 1 ? 1 : k;
            const dx = qx - (ax + k * vx);
            const dy = qy - (ay + k * vy);
            if (dx * dx + dy * dy <= reachSq) {
              covered++;
              break;
            }
          }
        }
      }
      const level = Math.round((covered / (SUBSAMPLES * SUBSAMPLES)) * (ramp.length - 1));
      if (level > 0) grid.set(col, row, ramp.charAt(level), style);
    }
  }
}
