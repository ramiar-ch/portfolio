import type { Preset } from '../grapher/preset';

export const FOURIER_HARMONICS = 15;
export const SQUARE_WAVE = 'y = 4floor(x/(2pi)) - 2floor(x/pi) + 1';

export function fourierSquare(harmonics: number): string {
  const terms = ['sin(x)'];
  for (let k = 2; k <= harmonics; k++) terms.push(`sin(${2 * k - 1}x)/${2 * k - 1}`);
  return `y = 4/pi*(${terms.join(' + ')})`;
}

const counts = Array.from({ length: FOURIER_HARMONICS }, (_, i) => i + 1);

export const fourierSquarePreset: Preset = {
  id: 'fourier-square',
  title: 'Fourier square wave',
  description:
    'A square wave with partial sums of its Fourier series drawn over it, one odd harmonic at a time. The sums close in on the square wave but keep overshooting at each jump, the Gibbs phenomenon.',
  still: 6.5,
  expressions: [{ source: SQUARE_WAVE }],
  sequence: {
    sources: counts.map(fourierSquare),
    labels: counts.map((n) => (n === 1 ? '1 odd harmonic' : `${n} odd harmonics`)),
    interval: 1.2,
    hold: 3,
  },
  view: { xMin: -1.5 * Math.PI, xMax: 1.5 * Math.PI, yMin: -1.6, yMax: 1.6 },
};
