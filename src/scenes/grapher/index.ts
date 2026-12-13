import type { Grid } from '../../core/grid';
import { drawAxes, drawTickLabels, plotCurve } from '../../math/plot';
import { defaultCamera, fitCamera, pan, viewOf, zoom, type Camera, type Viewport } from '../../math/view';
import type { Scene } from '../scene';
import { applyPreset, type Preset, type SequencePlayer } from './preset';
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
  return 'state' in scene && scene.state instanceof GrapherState;
}

export function displayExpression(source: string): string {
  return source.replaceAll('theta', 'θ').replaceAll('-', '−');
}

function fitLabel(text: string, width: number): string {
  const chars = [...text];
  return chars.length <= width ? text : chars.slice(0, Math.max(0, width - 1)).join('') + '…';
}

export function presetScene(preset: Preset): () => GrapherScene {
  return () => createGrapherScene(preset);
}

export function createGrapherScene(preset?: Preset): GrapherScene {
  const state = new GrapherState();
  let camera: Camera | undefined;
  let viewport: Viewport = { width: 0, height: 0, cellAspect: 2 };
  let time = 0;
  let player: SequencePlayer | undefined;

  const home = (): Camera => (preset?.view ? fitCamera(preset.view, viewport) : defaultCamera(viewport));
  const current = (): Camera => (camera ??= home());

  return {
    id: preset?.id ?? GRAPHER_ID,
    title: preset?.title ?? 'Grapher',
    description:
      preset?.description ??
      'An interactive grapher. Type explicit, parametric or polar equations into the expression list and they are plotted in text characters, with a slider for each parameter.',
    stillTime: preset?.still ?? 0,
    state,
    init() {
      if (state.expressions.length > 0) return;
      if (preset) player = applyPreset(state, preset);
      else state.add(INITIAL_EXPRESSION);
    },
    update(t, dt) {
      time = t;
      state.advance(dt);
      if (player && !player.advance(t)) player = undefined;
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
        const label = player?.id === selected.id ? player.label : undefined;
        const text = fitLabel(label ?? displayExpression(selected.curve.source), grid.width - 4);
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
      player = undefined;
    },
  };
}
