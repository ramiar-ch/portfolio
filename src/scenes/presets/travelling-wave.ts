import type { Preset } from '../grapher/preset';

export const travellingWave: Preset = {
  id: 'travelling-wave',
  title: 'Travelling wave',
  description: 'A sine wave, y = a sin(bx − t), moving steadily to the right. Sliders set its amplitude a and wavenumber b.',
  expressions: [{ source: 'y = a*sin(b*x - t)' }],
  sliders: [
    { name: 'a', value: 1.5, min: 0, max: 3, step: 0.1 },
    { name: 'b', value: 1, min: 0, max: 4, step: 0.1 },
  ],
  view: { xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -3.2, yMax: 3.2 },
};
