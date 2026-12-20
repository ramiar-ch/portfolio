import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { SceneRunner } from '../src/core/runner';
import { scenes } from '../src/scenes/registry';

describe('scene registry', () => {
  const listed = scenes.map((create) => create());

  it('lists only the five presets and the three showcases', () => {
    expect(listed.map((scene) => scene.id)).toEqual([
      'travelling-wave',
      'lissajous',
      'rose',
      'taylor-sin',
      'fourier-square',
      'epicycles',
      'lorenz',
      'galton',
    ]);
    for (const scene of listed) expect(scene.title.length).toBeGreaterThan(0);
    expect(new Set(listed.map((scene) => scene.title)).size).toBe(listed.length);
  });

  it('does not expose interactive view controls on any scene', () => {
    for (const scene of listed) {
      for (const control of ['pan', 'zoom', 'resetView']) expect(scene, scene.id).not.toHaveProperty(control);
    }
  });

  it('runs every scene through the runner on phone and desktop grids', () => {
    for (const [width, height] of [[40, 43], [220, 69]] as const) {
      const runner = new SceneRunner(scenes);
      const grid = new Grid(width, height);
      grid.cellAspect = 2;
      for (let index = 0; index < scenes.length; index++) {
        expect(runner.select(index)).toBe(true);
        const frames: string[] = [];
        for (let i = 0; i < 90; i++) {
          runner.advance(1 / 30);
          grid.clear();
          runner.draw(grid);
          frames.push(grid.toString());
        }
        const id = runner.scene!.id;
        expect(frames[89]!.trim(), id).not.toBe('');
        expect(new Set(frames).size, id).toBeGreaterThan(1);

        runner.pause();
        runner.advance(1);
        grid.clear();
        runner.draw(grid);
        expect(grid.toString(), id).toBe(frames[89]);

        runner.restart();
        runner.advance(1 / 30);
        grid.clear();
        runner.draw(grid);
        expect(grid.toString(), id).toBe(frames[0]);
      }
    }
  }, 30000);

  it('draws safely on an empty grid and before the first update', () => {
    for (const create of scenes) {
      const scene = create();
      scene.init();
      expect(() => scene.draw(new Grid(0, 0))).not.toThrow();
      expect(() => scene.draw(new Grid(3, 2))).not.toThrow();
      expect(() => scene.dispose()).not.toThrow();
    }
  });
});
