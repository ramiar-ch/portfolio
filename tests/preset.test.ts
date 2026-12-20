import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { createGrapherScene, type GrapherScene } from '../src/scenes/grapher';
import { sequencePeriod, sequenceStep, type Preset } from '../src/scenes/grapher/preset';
import { FOURIER_HARMONICS, fourierSquare, fourierSquarePreset, SQUARE_WAVE } from '../src/scenes/presets/fourier-square';
import { lissajous } from '../src/scenes/presets/lissajous';
import { rose } from '../src/scenes/presets/rose';
import { TAYLOR_TERMS, taylorSin, taylorSinPreset } from '../src/scenes/presets/taylor-sin';
import { travellingWave } from '../src/scenes/presets/travelling-wave';
import { evaluate, samples } from './helpers';

const presets: readonly Preset[] = [travellingWave, lissajous, rose, taylorSinPreset, fourierSquarePreset];

function start(preset: Preset): GrapherScene {
  const scene = createGrapherScene(preset);
  scene.init();
  return scene;
}

function frame(scene: GrapherScene, t: number, dt = 0, width = 120, height = 40): Grid {
  const grid = new Grid(width, height);
  grid.cellAspect = 2;
  scene.update(t, dt);
  scene.draw(grid);
  return grid;
}

function accent(grid: Grid): number {
  return grid.styles.filter((style, i) => style === 'accent' && grid.chars[i] !== ' ').length;
}

describe('expression presets', () => {
  it('ships the five presets from the spec, each compiling without errors', () => {
    expect(presets.map((preset) => preset.id)).toEqual([
      'travelling-wave',
      'lissajous',
      'rose',
      'taylor-sin',
      'fourier-square',
    ]);
    for (const preset of presets) {
      const scene = start(preset);
      expect(scene.id).toBe(preset.id);
      expect(scene.title).toBe(preset.title);
      expect(scene.state.expressions.length).toBeGreaterThan(0);
      for (const expression of scene.state.expressions) {
        expect(expression.error, `${preset.id}: ${expression.source}`).toBeUndefined();
        expect(expression.curve).toBeDefined();
      }
      expect(accent(frame(scene, 0))).toBeGreaterThan(20);
      expect(accent(frame(scene, 0, 0, 40, 43))).toBeGreaterThan(5);
    }
  });

  it('uses the expressions given in the spec', () => {
    expect(travellingWave.expressions[0]?.source).toBe('y = a*sin(b*x - t)');
    expect(lissajous.expressions[0]?.source).toBe('(sin(a*s + t), sin(b*s))');
    expect(rose.expressions[0]?.source).toBe('r = cos(k*theta)');
    expect(taylorSinPreset.expressions[0]?.source).toBe('y = sin(x)');
  });

  it('applies slider values, ranges and animate flags', () => {
    const wave = start(travellingWave).state;
    expect(wave.sliders.map(({ name, value, min, max }) => [name, value, min, max])).toEqual([
      ['a', 1.5, 0, 3],
      ['b', 1, 0, 4],
    ]);
    expect(wave.expressions[0]?.curve?.getParam('a')).toBe(1.5);
    const k = start(rose).state.sliders[0];
    expect(k).toMatchObject({ name: 'k', min: 1, max: 7, animate: true });
  });

  it('animates: the wave and Lissajous move with t and the rose with its slider', () => {
    for (const preset of [travellingWave, lissajous]) {
      const scene = start(preset);
      expect(frame(scene, 0).toString()).not.toBe(frame(scene, 0.9).toString());
    }
    const scene = start(rose);
    const before = frame(scene, 0).toString();
    expect(frame(scene, 1, 1).toString()).not.toBe(before);
    expect(scene.state.sliders[0]?.value).toBeGreaterThan(1);
  });

  it('repeats exactly: the wave and Lissajous are periodic in t', () => {
    for (const preset of [travellingWave, lissajous]) {
      const scene = start(preset);
      const a = frame(scene, 1.25).toString();
      expect(frame(scene, 1.25 + 2 * Math.PI).toString()).toBe(a);
    }
  });

  it('keeps the whole preset in view when resizing between tall and wide grids', () => {
    const scene = start(lissajous);
    for (const [width, height] of [[40, 43], [220, 69], [40, 43]] as const) {
      const grid = frame(scene, 0, 0, width, height);
      expect(accent(grid)).toBeGreaterThan(20);
      for (let x = 0; x < width; x++) {
        expect(grid.get(x, 0)?.style).not.toBe('accent');
        expect(grid.get(x, height - 1)?.style).not.toBe('accent');
      }
      for (let y = 0; y < height; y++) {
        expect(grid.get(0, y)?.style).not.toBe('accent');
        expect(grid.get(width - 1, y)?.style).not.toBe('accent');
      }
    }
  });
});

describe('sequence timing', () => {
  it('adds one step per interval, holds, removes one per interval, then repeats', () => {
    const steps = samples(0.5, 10.5, 11).map((t) => sequenceStep(4, 1, 3, t));
    expect(steps).toEqual([0, 1, 2, 3, 3, 3, 2, 1, 0, 1, 2]);
    expect(sequencePeriod(4, 1, 3)).toBe(8);
  });

  it('never jumps by more than one step, including across the loop point', () => {
    for (const { sequence } of [taylorSinPreset, fourierSquarePreset]) {
      const { sources, interval, hold } = sequence!;
      const period = sequencePeriod(sources.length, interval, hold);
      let previous = sequenceStep(sources.length, interval, hold, 0);
      const seen = new Set<number>();
      for (let t = 0; t <= 2.5 * period; t += 0.01) {
        const step = sequenceStep(sources.length, interval, hold, t);
        expect(Math.abs(step - previous)).toBeLessThanOrEqual(1);
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThan(sources.length);
        seen.add(step);
        previous = step;
      }
      expect(seen.size).toBe(sources.length);
    }
  });

  it('handles degenerate sequences', () => {
    expect(sequenceStep(1, 1, 1, 5)).toBe(0);
    expect(sequenceStep(0, 1, 1, 5)).toBe(0);
    expect(sequenceStep(4, 0, 0, 5)).toBe(0);
    expect(sequenceStep(4, 1, 3, NaN)).toBe(0);
    expect([0.5, 1.5, 2.5, 3.5].map((t) => sequenceStep(2, 1, 1, t))).toEqual([0, 1, 0, 1]);
  });
});

describe('Taylor and Fourier build-up', () => {
  it('writes the Taylor partial sums of sin x', () => {
    expect(taylorSin(1)).toBe('y = x');
    expect(taylorSin(3)).toBe('y = x - x^3/6 + x^5/120');
    expect(taylorSinPreset.sequence?.sources).toHaveLength(TAYLOR_TERMS);
    for (let n = 1; n <= TAYLOR_TERMS; n++) {
      for (const x of samples(-6, 6, 25)) {
        let sum = 0;
        let term = x;
        for (let k = 0; k < n; k++) {
          sum += term;
          term *= (-x * x) / ((2 * k + 2) * (2 * k + 3));
        }
        expect(evaluate(taylorSin(n), x)).toBeCloseTo(sum, 9);
      }
    }
  });

  it('converges to sin x as terms are added', () => {
    const error = (n: number): number =>
      Math.max(...samples(-Math.PI, Math.PI, 41).map((x) => Math.abs(evaluate(taylorSin(n), x) - Math.sin(x))));
    for (let n = 2; n <= TAYLOR_TERMS; n++) expect(error(n)).toBeLessThan(error(n - 1));
    expect(error(TAYLOR_TERMS)).toBeLessThan(1e-6);
  });

  it('writes the Fourier partial sums of the square wave', () => {
    expect(fourierSquare(1)).toBe('y = 4/pi*(sin(x))');
    expect(fourierSquare(3)).toBe('y = 4/pi*(sin(x) + sin(3x)/3 + sin(5x)/5)');
    expect(fourierSquarePreset.sequence?.sources).toHaveLength(FOURIER_HARMONICS);
    for (const n of [1, 2, 7, FOURIER_HARMONICS]) {
      for (const x of samples(-7, 7, 29)) {
        let sum = 0;
        for (let k = 1; k <= n; k++) sum += Math.sin((2 * k - 1) * x) / (2 * k - 1);
        expect(evaluate(fourierSquare(n), x)).toBeCloseTo((4 / Math.PI) * sum, 9);
      }
    }
  });

  it('draws the reference square wave as the sign of sin x', () => {
    for (const x of samples(-9.7, 9.9, 57)) {
      expect(evaluate(SQUARE_WAVE, x)).toBe(Math.sign(Math.sin(x)));
    }
  });

  it('approaches the square wave away from the jumps and overshoots by about 9% beside them', () => {
    const top = fourierSquare(FOURIER_HARMONICS);
    for (const x of samples(0.6, Math.PI - 0.6, 15)) expect(Math.abs(evaluate(top, x) - 1)).toBeLessThan(0.05);
    const peak = Math.max(...samples(0, 0.5, 2001).map((x) => evaluate(top, x)));
    expect(peak).toBeGreaterThan(1.17);
    expect(peak).toBeLessThan(1.19);
  });

  it('reveals the partial sums one at a time on the scene clock, in the accent', () => {
    for (const preset of [taylorSinPreset, fourierSquarePreset]) {
      const { sources, labels, interval, hold } = preset.sequence!;
      const scene = start(preset);
      const [reference, partial] = scene.state.expressions;
      expect(scene.state.expressions).toHaveLength(2);
      expect(scene.state.selectedId).toBe(partial!.id);
      expect(reference!.source).toBe(preset.expressions[0]!.source);

      const shown: string[] = [];
      const period = sequencePeriod(sources.length, interval, hold);
      for (let t = 0; t < period; t += interval / 4) {
        const grid = frame(scene, t);
        if (shown[shown.length - 1] !== partial!.source) shown.push(partial!.source);
        expect(partial!.error).toBeUndefined();
        const step = sources.indexOf(partial!.source);
        expect(grid.toString().split('\n')[38]!.trimEnd().endsWith(labels![step]!)).toBe(true);
      }
      expect(shown).toEqual([...sources, ...sources.slice(1, -1).reverse()]);
      frame(scene, period + interval / 2);
      expect(partial!.source).toBe(sources[0]);
    }
  });

  it('changes the picture when a term is added', () => {
    const scene = start(fourierSquarePreset);
    const { interval } = fourierSquarePreset.sequence!;
    expect(frame(scene, 0.1).toString()).not.toBe(frame(scene, interval + 0.1).toString());
  });

  it('keeps following the scene clock even if the underlying expression changes', () => {
    const { interval } = taylorSinPreset.sequence!;
    const edited = start(taylorSinPreset);
    const partial = edited.state.expressions[1]!;
    frame(edited, interval * 1.5);
    expect(partial.source).toBe(taylorSin(2));
    edited.state.setSource(partial.id, 'y = x^2');
    frame(edited, interval * 3.5);
    expect(partial.source).toBe(taylorSin(4));
    frame(edited, interval * 4.5);
    expect(partial.source).toBe(taylorSin(5));

    const removed = start(taylorSinPreset);
    removed.state.remove(removed.state.expressions[1]!.id);
    expect(() => frame(removed, interval * 2.5)).not.toThrow();
    expect(removed.state.expressions).toHaveLength(1);
  });

  it('leaves the travelling wave untouched when a sequence advances', () => {
    const scene = start(travellingWave);
    const before = frame(scene, 1).toString();
    frame(start(taylorSinPreset), 5);
    expect(scene.id).toBe('travelling-wave');
    expect(scene.state.expressions.map((expression) => expression.source)).toEqual(['y = a*sin(b*x - t)']);
    expect(frame(scene, 1).toString()).toBe(before);
  });
});
