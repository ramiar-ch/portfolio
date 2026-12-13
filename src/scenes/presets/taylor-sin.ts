import type { Preset } from '../grapher/preset';

export const TAYLOR_TERMS = 8;

export function taylorSin(terms: number): string {
  let source = 'y = x';
  let factorial = 1;
  for (let k = 1; k < terms; k++) {
    const power = 2 * k + 1;
    factorial *= (power - 1) * power;
    source += ` ${k % 2 === 1 ? '-' : '+'} x^${power}/${factorial}`;
  }
  return source;
}

const counts = Array.from({ length: TAYLOR_TERMS }, (_, i) => i + 1);

export const taylorSinPreset: Preset = {
  id: 'taylor-sin',
  title: 'Taylor series of sin x',
  description:
    'The sine curve with its Taylor polynomials drawn over it one term at a time. Each added term makes the polynomial follow the curve further from the origin.',
  still: 5,
  expressions: [{ source: 'y = sin(x)' }],
  sequence: {
    sources: counts.map(taylorSin),
    labels: counts.map((n) => `Taylor polynomial of degree ${2 * n - 1}`),
    interval: 1.5,
    hold: 3,
  },
  view: { xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -2.6, yMax: 2.6 },
};
