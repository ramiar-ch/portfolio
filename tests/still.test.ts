import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { SceneRunner } from '../src/core/runner';
import { scenes } from '../src/scenes/registry';
import type { Scene } from '../src/scenes/scene';
import { NORMAL_AFTER } from '../src/scenes/showcases/galton';
import { sceneLabel } from '../src/ui/a11y';

function frame(runner: SceneRunner, width = 120, height = 50): Grid {
  const grid = new Grid(width, height);
  grid.cellAspect = 2;
  runner.draw(grid);
  return grid;
}

describe('SceneRunner.still', () => {
  it('runs the scene up to its still time in small steps, then pauses', () => {
    const steps: number[] = [];
    const scene: Scene = {
      id: 'a',
      title: 'A',
      stillTime: 2,
      init: () => {},
      update: (t, dt) => {
        steps.push(dt);
        expect(t).toBeCloseTo(steps.reduce((sum, value) => sum + value, 0), 9);
      },
      draw: () => {},
      dispose: () => {},
    };
    const runner = new SceneRunner([() => scene]);
    runner.select(0);
    runner.still();
    expect(runner.playing).toBe(false);
    expect(runner.time).toBeCloseTo(2, 9);
    expect(steps).toHaveLength(60);
    for (const dt of steps) expect(dt).toBeCloseTo(1 / 30, 9);

    runner.advance(1);
    expect(steps).toHaveLength(60);
    runner.play();
    runner.advance(0.5);
    expect(runner.time).toBeCloseTo(2.5, 9);
  });

  it('pauses at once when a scene has no still time, and survives having no scene', () => {
    let updates = 0;
    const scene: Scene = { id: 'a', title: 'A', init: () => {}, update: () => updates++, draw: () => {}, dispose: () => {} };
    const runner = new SceneRunner([() => scene]);
    expect(() => runner.still()).not.toThrow();
    runner.select(0);
    runner.still();
    expect(updates).toBe(0);
    expect(runner.time).toBe(0);
    expect(runner.playing).toBe(false);
  });
});

describe('reduced-motion still frames', () => {
  it('gives every scene a non-empty frame that stays frozen until play', () => {
    for (const [width, height] of [[40, 43], [220, 69]] as const) {
      const runner = new SceneRunner(scenes);
      for (let index = 0; index < scenes.length; index++) {
        runner.select(index);
        runner.still();
        const id = runner.scene!.id;
        const still = frame(runner, width, height).toString();
        expect(still.trim(), id).not.toBe('');
        expect(runner.playing, id).toBe(false);
        expect(runner.time, id).toBeCloseTo(runner.scene!.stillTime ?? 0, 9);

        runner.advance(1);
        expect(frame(runner, width, height).toString(), id).toBe(still);

        runner.play();
        for (let i = 0; i < 60; i++) runner.advance(1 / 30);
        expect(frame(runner, width, height).toString(), id).not.toBe(still);
      }
    }
  }, 30000);

  it('shows the same still frame again after a restart', () => {
    const runner = new SceneRunner(scenes);
    for (let index = 0; index < scenes.length; index++) {
      runner.select(index);
      runner.still();
      const first = frame(runner).toString();
      runner.restart();
      runner.still();
      expect(frame(runner).toString(), runner.scene!.id).toBe(first);
    }
  }, 30000);

  it('freezes the showcases at a frame that shows the finished picture', () => {
    const runner = new SceneRunner(scenes);
    const ids = scenes.map((create) => create().id);
    const accents = (grid: Grid): number => grid.styles.filter((style, i) => style === 'accent' && grid.chars[i] !== ' ').length;

    runner.select(ids.indexOf('galton'));
    runner.still();
    const galton = frame(runner);
    const total = Number(/N = (\d+)/.exec(galton.toString())?.[1]);
    expect(total).toBeGreaterThanOrEqual(NORMAL_AFTER);
    expect(accents(galton)).toBeGreaterThan(10);

    runner.select(ids.indexOf('epicycles'));
    runner.still();
    expect(accents(frame(runner))).toBeGreaterThan(60);

    runner.select(ids.indexOf('lorenz'));
    runner.still();
    expect(frame(runner).chars.filter((char) => char !== ' ').length).toBeGreaterThan(300);
  });
});

describe('scene descriptions', () => {
  const listed = scenes.map((create) => create());

  it('gives every scene a short description that is a full sentence', () => {
    for (const scene of listed) {
      const description = scene.description ?? '';
      expect(description.length, scene.id).toBeGreaterThanOrEqual(40);
      expect(description.length, scene.id).toBeLessThanOrEqual(260);
      expect(description, scene.id).toMatch(/^[A-Z].*\.$/);
      expect(description.split(/(?<=[.!?])\s+/).length, scene.id).toBeLessThanOrEqual(2);
    }
    expect(new Set(listed.map((scene) => scene.description)).size).toBe(listed.length);
  });

  it('labels each animation without announcing controls that no longer exist', () => {
    expect(sceneLabel(listed[0]!)).toBe(`Travelling wave. ${listed[0]!.description}`);
    for (const scene of listed) {
      expect(sceneLabel(scene)).toBe(`${scene.title}. ${scene.description}`);
      expect(sceneLabel(scene)).not.toMatch(/arrow keys|zoom|sliders|type equations/i);
    }
    expect(sceneLabel({ title: 'Plain' })).toBe('Plain.');
  });
});
