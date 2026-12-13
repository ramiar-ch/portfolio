import type { Grid } from '../../../core/grid';
import { plotParametric, plotSampled } from '../../../math/plot';
import { fitCamera, viewOf, worldToCell, type View } from '../../../math/view';
import type { Scene } from '../../scene';
import { dft, epicycles, type Epicycle } from './dft';
import { INITIALS, samplePath } from './path';

export const EPICYCLES_PERIOD = 16;

const SAMPLES = 512;
const TABLE = 2 * SAMPLES;
const TRAIL = 0.94;
const MAX_CIRCLES = 14;
const MIN_CIRCLE_COLUMNS = 1.5;
const MAX_ARMS = 48;
export const EPICYCLES_WINDOW: View = { xMin: -1.25, xMax: 1.25, yMin: -0.9, yMax: 0.9 };
const TURN: readonly [number, number] = [0, 2 * Math.PI];

export function createEpicyclesScene(): Scene {
  let terms: Epicycle[] = [];
  let pen: Uint8Array = new Uint8Array(0);
  const tableX = new Float64Array(TABLE);
  const tableY = new Float64Array(TABLE);
  const trailX = new Float64Array(TABLE + 2);
  const trailY = new Float64Array(TABLE + 2);
  const armX = new Float64Array(MAX_ARMS + 2);
  const armY = new Float64Array(MAX_ARMS + 2);
  let time = 0;

  const inked = (u: number): boolean => {
    const at = (((u % 1) + 1) % 1) * SAMPLES;
    const n = Math.floor(at) % SAMPLES;
    return pen[n] === 1 && (at === n || pen[(n + 1) % SAMPLES] === 1);
  };

  return {
    id: 'epicycles',
    title: 'Fourier epicycles',
    description:
      'A chain of rotating circles, each centred on the rim of the one before. The tip of the last circle traces the initials RC, using radii and speeds taken from the discrete Fourier transform of the letters.',
    stillTime: EPICYCLES_PERIOD * 0.97,
    init() {
      const path = samplePath(INITIALS, SAMPLES);
      pen = path.pen;
      terms = epicycles(dft(path));
      const cos = new Float64Array(TABLE);
      const sin = new Float64Array(TABLE);
      for (let m = 0; m < TABLE; m++) {
        cos[m] = Math.cos((2 * Math.PI * m) / TABLE);
        sin[m] = Math.sin((2 * Math.PI * m) / TABLE);
      }
      tableX.fill(0);
      tableY.fill(0);
      for (const { freq, radius, phase } of terms) {
        const a = radius * Math.cos(phase);
        const b = radius * Math.sin(phase);
        const stride = ((freq % TABLE) + TABLE) % TABLE;
        for (let m = 0, i = 0; m < TABLE; m++, i = (i + stride) % TABLE) {
          const c = cos[i] as number;
          const s = sin[i] as number;
          tableX[m] = (tableX[m] as number) + a * c - b * s;
          tableY[m] = (tableY[m] as number) + a * s + b * c;
        }
      }
    },
    update(t) {
      time = t;
    },
    draw(grid: Grid) {
      if (grid.width === 0 || grid.height === 0 || terms.length === 0) return;
      const viewport = { width: grid.width, height: grid.height, cellAspect: grid.cellAspect };
      const view = viewOf(fitCamera(EPICYCLES_WINDOW, viewport), viewport);
      const perColumn = (view.xMax - view.xMin) / grid.width;
      const turns = time / EPICYCLES_PERIOD;
      const phase = turns % 1;

      let x = 0;
      let y = 0;
      armX[0] = 0;
      armY[0] = 0;
      for (let i = 0; i < terms.length; i++) {
        const { freq, radius, phase: offset } = terms[i] as Epicycle;
        if (freq !== 0 && i <= MAX_CIRCLES && radius >= MIN_CIRCLE_COLUMNS * perColumn) {
          const cx = x;
          const cy = y;
          const fx = (s: number): number => cx + radius * Math.cos(s);
          const fy = (s: number): number => cy + radius * Math.sin(s);
          plotParametric(grid, fx, fy, TURN, view, { style: 'grid', strokeWidth: 0.8 });
        }
        const angle = 2 * Math.PI * freq * phase + offset;
        x += radius * Math.cos(angle);
        y += radius * Math.sin(angle);
        if (i < MAX_ARMS) {
          armX[i + 1] = x;
          armY[i + 1] = y;
        }
      }
      const joints = Math.min(terms.length, MAX_ARMS);
      armX[joints + 1] = x;
      armY[joints + 1] = y;
      plotSampled(grid, armX, armY, joints + 2, view, { style: 'fg', strokeWidth: 0.8 });

      const span = Math.min(turns, TRAIL);
      const first = Math.ceil((turns - span) * TABLE);
      const last = Math.floor(turns * TABLE);
      let count = 0;
      for (let m = first; m <= last; m++) {
        const ink = inked(m / TABLE);
        const i = ((m % TABLE) + TABLE) % TABLE;
        trailX[count] = ink ? (tableX[i] as number) : NaN;
        trailY[count] = ink ? (tableY[i] as number) : NaN;
        count++;
      }
      const ink = inked(turns);
      trailX[count] = ink ? x : NaN;
      trailY[count] = ink ? y : NaN;
      plotSampled(grid, trailX, trailY, count + 1, view, { style: 'accent' });

      const tip = worldToCell(view, viewport, x, y);
      grid.set(Math.floor(tip.x), Math.floor(tip.y), '@', 'accent');
    },
    dispose() {
      terms = [];
    },
  };
}
