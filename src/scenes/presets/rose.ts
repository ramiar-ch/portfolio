import { animations } from '../../../content/content';
import type { Preset } from '../grapher/preset';

export const rose: Preset = {
  id: 'rose',
  ...animations.rose,
  still: 4,
  expressions: [{ source: 'r = cos(k*theta)', range: [0, 2 * Math.PI] }],
  sliders: [{ name: 'k', value: 1, min: 1, max: 7, step: 0.1, animate: true }],
  view: { xMin: -1.25, xMax: 1.25, yMin: -1.25, yMax: 1.25 },
};
