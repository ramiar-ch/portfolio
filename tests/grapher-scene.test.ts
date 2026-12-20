import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { theme } from '../src/core/theme';
import { defaultCamera, pan, viewOf, zoom, type Camera, type View } from '../src/math/view';
import { createGrapherScene, displayExpression, type GrapherScene } from '../src/scenes/grapher';
import { scenes } from '../src/scenes/registry';

const viewport = { width: 120, height: 40, cellAspect: 2 };

function frame(scene: GrapherScene, t = 0): Grid {
  const grid = new Grid(viewport.width, viewport.height);
  grid.cellAspect = viewport.cellAspect;
  scene.update(t, 0);
  scene.draw(grid);
  return grid;
}

function start(sources: string[], view?: View): GrapherScene {
  const scene = createGrapherScene({
    id: 'test',
    title: 'Test',
    expressions: sources.map((source) => ({ source })),
    view,
  });
  scene.init();
  return scene;
}

function styled(grid: Grid, style: string): number {
  let count = 0;
  for (let i = 0; i < grid.chars.length; i++) {
    if (grid.styles[i] === style && theme.ramp.includes(grid.chars[i] ?? ' ') && grid.chars[i] !== ' ') count++;
  }
  return count;
}

function axisColumn(grid: Grid): number {
  return grid.toString().split('\n')[grid.height - 1]!.indexOf('│');
}

describe('grapher scene', () => {
  it('starts with the travelling wave preset and its configured parameters', () => {
    const scene = scenes[0]!();
    scene.init();
    expect(scene).toMatchObject({
      id: 'travelling-wave',
      state: {
        expressions: [{ source: 'y = a*sin(b*x - t)' }],
        sliders: [{ name: 'a', value: 1.5 }, { name: 'b', value: 1 }],
      },
    });
  });

  it('plots and animates each example from the spec', () => {
    for (const source of ['y = a*sin(b*x - t)', '(cos(3s), sin(2s + t))', 'r = 1 + cos(theta - t)']) {
      const scene = start([source]);
      expect(scene.state.expressions[0]!.error).toBeUndefined();
      expect(styled(frame(scene, 0), 'accent')).toBeGreaterThan(40);
      expect(frame(scene, 0).toString()).not.toBe(frame(scene, 0.7).toString());
    }
    const still = start(['r = 1 + cos(theta)']);
    expect(styled(frame(still, 0), 'accent')).toBeGreaterThan(40);
    expect(frame(still, 0).toString()).toBe(frame(still, 0.7).toString());
  });

  it('moves the curve when a slider changes or animates', () => {
    const scene = start(['y = a*sin(b*x - t)']);
    const before = frame(scene, 1).toString();
    scene.state.setSlider('a', { value: 2 });
    const taller = frame(scene, 1).toString();
    expect(taller).not.toBe(before);
    scene.state.setSlider('b', { animate: true });
    const grid = new Grid(120, 40);
    grid.cellAspect = 2;
    scene.update(1, 0.5);
    scene.draw(grid);
    expect(grid.toString()).not.toBe(taller);
  });

  it('keeps the last valid plot on screen while the input is broken', () => {
    const scene = start(['y = a*sin(b*x - t)']);
    const { id } = scene.state.expressions[0]!;
    const good = frame(scene, 2).toString();
    for (const broken of ['y = a*sin(b*x - t', 'y = foo(x)', 'y = 2+', '']) {
      scene.state.setSource(id, broken);
      expect(scene.state.expressions[0]!.error).toBeDefined();
      expect(frame(scene, 2).toString()).toBe(good);
    }
    expect(frame(scene, 2).toString()).not.toBe(frame(scene, 2.5).toString());
  });

  it('draws the selected expression in the accent and the others in the foreground', () => {
    const scene = start(['y = sin(x)', '(2cos(s), 2sin(s))']);
    const [first, second] = scene.state.expressions;
    const one = frame(scene);
    expect(styled(one, 'accent')).toBeGreaterThan(40);
    expect(styled(one, 'fg')).toBeGreaterThan(40);
    scene.state.select(second!.id);
    const two = frame(scene);
    expect(two.toString().split('\n').slice(0, 38)).toEqual(one.toString().split('\n').slice(0, 38));
    expect(two.styles).not.toEqual(one.styles);
    scene.state.remove(first!.id);
    expect(styled(frame(scene), 'fg')).toBe(0);
  });

  it('labels the selected expression on the canvas with θ', () => {
    expect(displayExpression('r = 1 + cos(theta - t)')).toBe('r = 1 + cos(θ − t)');
    const scene = start(['r = 1 + cos(theta)']);
    expect(frame(scene).toString().split('\n')[38]!.endsWith('r = 1 + cos(θ)  ')).toBe(true);
  });

  it('renders fixed preset views at different offsets and scales without affecting the original', () => {
    const camera = defaultCamera(viewport);
    const drawAt = (at: Camera) => frame(start(['y = x'], viewOf(at, viewport)));
    const scene = start(['y = x']);
    const home = frame(scene);
    expect(axisColumn(home)).toBe(60);

    const right = pan(camera, viewport, 10, 0);
    expect(axisColumn(drawAt(right))).toBe(70);
    const down = drawAt(pan(right, viewport, 0, 5));
    expect(down.toString().split('\n').findIndex((row) => row.startsWith('──'))).toBe(25);
    expect(frame(scene).toString()).toBe(home.toString());

    const closer = zoom(camera, viewport, 0.5, 60, 20);
    const zoomed = drawAt(closer);
    expect(axisColumn(zoomed)).toBe(60);
    expect(zoomed.toString()).not.toBe(home.toString());
    expect(axisColumn(drawAt(zoom(closer, viewport, 2, 90, 20)))).toBe(75);
    expect(frame(scene).toString()).toBe(home.toString());
  });

  it('draws only the axes when there are no expressions', () => {
    const scene = start(['y = x']);
    scene.state.remove(scene.state.expressions[0]!.id);
    const grid = frame(scene);
    expect(styled(grid, 'accent') + styled(grid, 'fg')).toBe(0);
    expect(axisColumn(grid)).toBe(60);
  });

  it('draws nothing on an empty grid and survives extreme preset scales', () => {
    const sources = ['y = tan(x)', 'y = 1/x', 'r = 1/theta'];
    const scene = start(sources);
    expect(() => scene.draw(new Grid(0, 0))).not.toThrow();
    frame(scene);
    let camera = defaultCamera(viewport);
    for (let i = 0; i < 60; i++) camera = zoom(camera, viewport, 0.5, 13, 7);
    expect(() => frame(start(sources, viewOf(camera, viewport)))).not.toThrow();
    for (let i = 0; i < 120; i++) camera = zoom(camera, viewport, 2, 100, 30);
    expect(() => frame(start(sources, viewOf(camera, viewport)))).not.toThrow();
  });
});
