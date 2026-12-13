import './style.css';
import { AdaptiveQuality, baseColumns } from './core/adaptive';
import { Grid } from './core/grid';
import { Loop } from './core/loop';
import { SceneRunner } from './core/runner';
import { styleColor, theme } from './core/theme';
import { CanvasRenderer } from './render/canvas-renderer';
import type { GridLayout, Renderer } from './render/renderer';
import { isGrapherScene } from './scenes/grapher';
import { scenes } from './scenes/registry';
import type { Scene } from './scenes/scene';
import { mountGrapherPanel, type GrapherPanel } from './ui/grapher-panel';
import { attachPointer } from './ui/pointer';
import { mountSceneMenu } from './ui/scene-menu';

function applyTheme(root: HTMLElement): void {
  root.style.setProperty('--bg', theme.colors.background);
  root.style.setProperty('--fg', theme.colors.foreground);
  root.style.setProperty('--grid', theme.colors.grid);
  root.style.setProperty('--accent', styleColor('accent'));
  root.style.setProperty('--font-canvas', theme.fonts.canvas);
  root.style.setProperty('--font-ui', theme.fonts.ui);
}

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#stage');
  const ui = document.querySelector<HTMLElement>('#ui');
  if (!canvas || !ui || scenes.length === 0) return;
  applyTheme(document.documentElement);

  const renderer: Renderer = new CanvasRenderer(canvas);
  const grid = new Grid(0, 0);
  const debug = new URLSearchParams(location.search).has('debug');
  const targetFps = matchMedia('(pointer: coarse)').matches ? 30 : 60;
  const adaptive = new AdaptiveQuality({ targetFps });
  let needsResize = false;
  let layout: GridLayout;
  let panel: GrapherPanel | undefined;
  let detachPointer: (() => void) | undefined;

  const resize = (): void => {
    layout = renderer.resize(adaptive.columns(baseColumns(window.innerWidth)));
    grid.resize(layout.cols, layout.rows);
    grid.cellAspect = layout.cellHeight / layout.cellWidth;
    needsResize = false;
  };
  resize();

  const runner = new SceneRunner(scenes, (scene: Scene) => {
    panel?.dispose();
    detachPointer?.();
    panel = undefined;
    detachPointer = undefined;
    const grapher = isGrapherScene(scene);
    canvas.classList.toggle('pannable', grapher);
    canvas.classList.remove('dragging');
    if (grapher) {
      panel = mountGrapherPanel(ui, scene);
      detachPointer = attachPointer(canvas, scene, () => layout);
    }
  });
  const items = scenes.map((create) => {
    const { id, title } = create();
    return { id, title };
  });
  const refresh = (): void => menu.update(runner.index, runner.playing);
  const menu = mountSceneMenu(ui, items, {
    select: (index) => {
      runner.select(index);
      refresh();
    },
    toggle: () => {
      runner.toggle();
      refresh();
    },
    restart: () => {
      runner.restart();
      refresh();
    },
  });
  runner.select(0);
  refresh();

  const loop = new Loop(
    ({ dt, fps, workMs }) => {
      if (adaptive.sample(fps, workMs, dt)) needsResize = true;
      if (needsResize) resize();
      runner.advance(dt);
      panel?.sync();
      grid.clear();
      runner.draw(grid);
      if (debug) {
        const text = `${fps.toFixed(0)} fps · ${workMs.toFixed(1)} ms · ${grid.width}×${grid.height}`;
        grid.text(2, grid.height - 1, text, 'grid');
      }
      renderer.draw(grid);
    },
    {
      request: (callback) => requestAnimationFrame(callback),
      cancel: (id) => cancelAnimationFrame(id),
    },
  );

  const invalidate = (): void => {
    needsResize = true;
  };
  window.addEventListener('resize', invalidate);
  window.visualViewport?.addEventListener('resize', invalidate);
  document.fonts.load(`16px ${theme.fonts.canvas}`).then(invalidate, invalidate);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loop.stop();
    } else {
      adaptive.reset();
      loop.start();
    }
  });

  if (!document.hidden) loop.start();
}

boot();
