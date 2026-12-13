export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dropPath(random: () => number, rows: number): number {
  let path = 0;
  for (let row = 0; row < rows; row++) if (random() < 0.5) path |= 1 << row;
  return path;
}

export function rightsAfter(path: number, rows: number): number {
  let count = 0;
  for (let m = path & ((1 << rows) - 1); m !== 0; m &= m - 1) count++;
  return count;
}

export function binomialPmf(n: number, k: number): number {
  let value = Math.pow(0.5, n);
  for (let i = 1; i <= k; i++) value *= (n - k + i) / i;
  return value;
}

export function normalPdf(x: number, mean: number, variance: number): number {
  return Math.exp(-((x - mean) ** 2) / (2 * variance)) / Math.sqrt(2 * Math.PI * variance);
}

export interface Ball {
  path: number;
  stage: number;
}

export interface GaltonOptions {
  rows: number;
  seed: number;
  ballsPerSecond: number;
  stagesPerSecond: number;
  dropStages: number;
}

export class Galton {
  readonly bins: Uint32Array;
  readonly balls: Ball[] = [];
  total = 0;

  private readonly random: () => number;
  private pending = 0;

  constructor(readonly options: GaltonOptions) {
    this.bins = new Uint32Array(options.rows + 1);
    this.random = mulberry32(options.seed);
  }

  get stages(): number {
    return this.options.rows + 1 + this.options.dropStages;
  }

  get peak(): number {
    let peak = 0;
    for (const count of this.bins) if (count > peak) peak = count;
    return peak;
  }

  drop(): number {
    const bin = rightsAfter(dropPath(this.random, this.options.rows), this.options.rows);
    this.land(bin);
    return bin;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    const { rows, ballsPerSecond, stagesPerSecond } = this.options;
    let kept = 0;
    for (const ball of this.balls) {
      ball.stage += dt * stagesPerSecond;
      if (ball.stage >= this.stages) this.land(rightsAfter(ball.path, rows));
      else this.balls[kept++] = ball;
    }
    this.balls.length = kept;
    this.pending += dt * ballsPerSecond;
    while (this.pending >= 1) {
      this.pending -= 1;
      this.balls.push({ path: dropPath(this.random, rows), stage: this.pending / ballsPerSecond * stagesPerSecond });
    }
  }

  private land(bin: number): void {
    this.bins[bin] = (this.bins[bin] as number) + 1;
    this.total++;
  }
}
