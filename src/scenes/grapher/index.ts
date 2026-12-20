import type { Grid } from '../../core/grid';
import { drawAxes, drawTickLabels, plotCurve } from '../../math/plot';
import { defaultCamera, fitCamera, viewOf } from '../../math/view';
import type { Scene } from '../scene';
import { applyPreset, type Preset, type SequencePlayer } from './preset';
import { GrapherState } from './state';

export interface GrapherScene extends Scene {
  readonly state: GrapherState;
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

export function createGrapherScene(preset: Preset): GrapherScene {
  const state = new GrapherState();
  let time = 0;
  let player: SequencePlayer | undefined;

  return {
    id: preset.id,
    title: preset.title,
    description: preset.description,
    stillTime: preset.still ?? 0,
    state,
    init() {
      if (state.expressions.length === 0) player = applyPreset(state, preset);
    },
    update(t, dt) {
      time = t;
      state.advance(dt);
      player?.advance(t);
    },
    draw(grid: Grid) {
      if (grid.width === 0 || grid.height === 0) return;
      const camera = preset.view ? fitCamera(preset.view, grid) : defaultCamera(grid);
      const view = viewOf(camera, grid);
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
    dispose() {
      player = undefined;
    },
  };
}
