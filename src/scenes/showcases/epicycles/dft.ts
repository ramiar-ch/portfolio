export interface ComplexSeries {
  re: Float64Array;
  im: Float64Array;
}

export interface Epicycle {
  freq: number;
  radius: number;
  phase: number;
}

function transform(input: ComplexSeries, sign: 1 | -1, scale: number): ComplexSeries {
  const n = input.re.length;
  const cos = new Float64Array(n);
  const sin = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    let sumRe = 0;
    let sumIm = 0;
    for (let j = 0; j < n; j++) {
      const i = (k * j) % n;
      const c = cos[i] as number;
      const s = sign * (sin[i] as number);
      const a = input.re[j] as number;
      const b = input.im[j] as number;
      sumRe += a * c - b * s;
      sumIm += a * s + b * c;
    }
    re[k] = sumRe * scale;
    im[k] = sumIm * scale;
  }
  return { re, im };
}

export function dft(path: ComplexSeries): ComplexSeries {
  return transform(path, -1, 1 / Math.max(1, path.re.length));
}

export function inverseDft(coefficients: ComplexSeries): ComplexSeries {
  return transform(coefficients, 1, 1);
}

export function epicycles(coefficients: ComplexSeries): Epicycle[] {
  const n = coefficients.re.length;
  const terms: Epicycle[] = [];
  for (let k = 0; k < n; k++) {
    const re = coefficients.re[k] as number;
    const im = coefficients.im[k] as number;
    terms.push({ freq: k < n / 2 ? k : k - n, radius: Math.hypot(re, im), phase: Math.atan2(im, re) });
  }
  return terms.sort((a, b) => (a.freq === 0 ? -1 : b.freq === 0 ? 1 : b.radius - a.radius));
}

export function tipAt(terms: readonly Epicycle[], u: number, out: Float64Array): void {
  let x = 0;
  let y = 0;
  for (const { freq, radius, phase } of terms) {
    const angle = 2 * Math.PI * freq * u + phase;
    x += radius * Math.cos(angle);
    y += radius * Math.sin(angle);
  }
  out[0] = x;
  out[1] = y;
}
