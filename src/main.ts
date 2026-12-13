import './style.css';
import { AdaptiveQuality, baseColumns } from './core/adaptive';
import { Grid } from './core/grid';
import { Loop } from './core/loop';
import { theme } from './core/theme';
import { CanvasRenderer } from './render/canvas-renderer';
import type { Renderer } from './render/renderer';
import { scenes } from './scenes/registry';

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#stage');
  const createScene = scenes[0];
  if (!canvas || !createScene) return;

  const renderer: Renderer = new CanvasRenderer(canvas);
  const grid = new Grid(0, 0);
  const debug = new URLSearchParams(location.search).has('debug');
  const targetFps = matchMedia('(pointer: coarse)').matches ? 30 : 60;
  const adaptive = new AdaptiveQuality({ targetFps });
  let needsResize = true;

  const scene = createScene();
  scene.init();

  const resize = (): void => {
    const layout = renderer.resize(adaptive.columns(baseColumns(window.innerWidth)));
    grid.resize(layout.cols, layout.rows);
    grid.cellAspect = layout.cellHeight / layout.cellWidth;
    needsResize = false;
  };

  const loop = new Loop(
    ({ t, dt, fps, workMs }) => {
      if (adaptive.sample(fps, workMs, dt)) needsResize = true;
      if (needsResize) resize();
      scene.update(t, dt);
      grid.clear();
      scene.draw(grid);
      if (debug) {
        const text = `${fps.toFixed(0)} fps · ${workMs.toFixed(1)} ms · ${grid.width}×${grid.height}`;
        grid.text(2, grid.height - 2, text, 'grid');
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
