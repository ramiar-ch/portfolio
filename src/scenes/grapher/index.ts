import type { Grid } from '../../core/grid';
import { drawAxes, drawTickLabels, plotCurve } from '../../math/plot';
import { defaultCamera, pan, viewOf, zoom, type Camera, type Viewport } from '../../math/view';
import type { Scene } from '../scene';
import { GrapherState } from './state';

export const GRAPHER_ID = 'grapher';
export const INITIAL_EXPRESSION = 'y = a*sin(b*x - t)';

export interface GrapherScene extends Scene {
  readonly state: GrapherState;
  pan(dxCells: number, dyCells: number): void;
  zoom(factor: number, cellX: number, cellY: number): void;
  resetView(): void;
}

export function isGrapherScene(scene: Scene): scene is GrapherScene {
  return scene.id === GRAPHER_ID;
}

export function displayExpression(source: string): string {
  return source.replaceAll('theta', 'θ').replaceAll('-', '−');
}

export function createGrapherScene(): GrapherScene {
  const state = new GrapherState();
  let camera: Camera | undefined;
  let viewport: Viewport = { width: 0, height: 0, cellAspect: 2 };
  let time = 0;

  const current = (): Camera => (camera ??= defaultCamera(viewport));

  return {
    id: GRAPHER_ID,
    title: 'Grapher',
    state,
    init() {
      if (state.expressions.length === 0) state.add(INITIAL_EXPRESSION);
    },
    update(t, dt) {
      time = t;
      state.advance(dt);
    },
    draw(grid: Grid) {
      if (grid.width === 0 || grid.height === 0) return;
      viewport = { width: grid.width, height: grid.height, cellAspect: grid.cellAspect };
      const view = viewOf(current(), viewport);
      drawAxes(grid, view);
      const selected = state.selected;
      for (const { id, curve, range } of state.expressions) {
        if (curve && id !== selected?.id) plotCurve(grid, curve, time, view, { range });
      }
      if (selected?.curve) {
        plotCurve(grid, selected.curve, time, view, { range: selected.range, style: 'accent' });
      }
      drawTickLabels(grid, view);
      if (selected?.curve) {
        const text = displayExpression(selected.curve.source);
        grid.text(grid.width - [...text].length - 2, grid.height - 2, text, 'grid');
      }
    },
    pan(dxCells, dyCells) {
      if (viewport.width > 0) camera = pan(current(), viewport, dxCells, dyCells);
    },
    zoom(factor, cellX, cellY) {
      if (viewport.width > 0) camera = zoom(current(), viewport, factor, cellX, cellY);
    },
    resetView() {
      camera = undefined;
    },
    dispose() {
      camera = undefined;
    },
  };
}
