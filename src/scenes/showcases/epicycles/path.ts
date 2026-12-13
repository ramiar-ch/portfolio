import type { ComplexSeries } from './dft';

export interface Stroke {
  points: readonly (readonly [number, number])[];
  pen: boolean;
}

export interface SampledPath extends ComplexSeries {
  pen: Uint8Array;
}

const ARC_STEPS = 32;
const TRAVEL_SPEED = 3;

function arc(cx: number, cy: number, radius: number, from: number, to: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= ARC_STEPS; i++) {
    const angle = ((from + ((to - from) * i) / ARC_STEPS) * Math.PI) / 180;
    points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return points;
}

const LETTER_R: [number, number][] = [
  [0, 0],
  [0, 1],
  [0.35, 1],
  ...arc(0.35, 0.75, 0.25, 90, -90),
  [0, 0.5],
  [0.3, 0.5],
  [0.65, 0],
];
const LETTER_C = arc(1.45, 0.5, 0.5, 45, 315);

function join(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]): Stroke {
  return { points: [a[a.length - 1] as [number, number], b[0] as [number, number]], pen: false };
}

export const INITIALS: readonly Stroke[] = [
  { points: LETTER_R, pen: true },
  join(LETTER_R, LETTER_C),
  { points: LETTER_C, pen: true },
  join(LETTER_C, LETTER_R),
];

export function samplePath(strokes: readonly Stroke[], count: number): SampledPath {
  const segments: { ax: number; ay: number; bx: number; by: number; start: number; time: number; pen: boolean }[] = [];
  let total = 0;
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const { points, pen } of strokes) {
    for (let i = 0; i < points.length; i++) {
      const [bx, by] = points[i] as [number, number];
      xMin = Math.min(xMin, bx);
      xMax = Math.max(xMax, bx);
      yMin = Math.min(yMin, by);
      yMax = Math.max(yMax, by);
      if (i === 0) continue;
      const [ax, ay] = points[i - 1] as [number, number];
      const time = Math.hypot(bx - ax, by - ay) / (pen ? 1 : TRAVEL_SPEED);
      if (!(time > 0)) continue;
      segments.push({ ax, ay, bx, by, start: total, time, pen });
      total += time;
    }
  }
  const re = new Float64Array(count);
  const im = new Float64Array(count);
  const pen = new Uint8Array(count);
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;
  let index = 0;
  for (let n = 0; n < count; n++) {
    const at = (n / count) * total;
    while (index < segments.length - 1 && at >= (segments[index + 1] as { start: number }).start) index++;
    const segment = segments[index];
    if (!segment) break;
    const k = Math.min(1, (at - segment.start) / segment.time);
    re[n] = segment.ax + (segment.bx - segment.ax) * k - cx;
    im[n] = segment.ay + (segment.by - segment.ay) * k - cy;
    pen[n] = segment.pen ? 1 : 0;
  }
  return { re, im, pen };
}
