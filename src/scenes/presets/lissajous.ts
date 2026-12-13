import type { Preset } from '../grapher/preset';

export const lissajous: Preset = {
  id: 'lissajous',
  title: 'Drifting Lissajous',
  description:
    'A Lissajous figure, the closed looping curve (sin(as + t), sin(bs)), which changes shape continuously as the phase t advances.',
  expressions: [{ source: '(sin(a*s + t), sin(b*s))', range: [0, 2 * Math.PI] }],
  sliders: [
    { name: 'a', value: 3, min: 1, max: 6, step: 1 },
    { name: 'b', value: 2, min: 1, max: 6, step: 1 },
  ],
  view: { xMin: -1.35, xMax: 1.35, yMin: -1.35, yMax: 1.35 },
};
