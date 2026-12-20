import './style.css';
import { banner } from 'virtual:banner';
import { drawBanner, placeBanner, type CellRect } from './content/banner';
import { writeupAnchor } from './content/html';
import { AdaptiveQuality, baseColumns } from './core/adaptive';
import { Grid } from './core/grid';
import { Loop } from './core/loop';
import { SceneRunner } from './core/runner';
import { theme, themeVariables } from './core/theme';
import { CanvasRenderer } from './render/canvas-renderer';
import type { GridLayout, Renderer } from './render/renderer';
import { scenes } from './scenes/registry';
import { mountSceneAnnouncer } from './ui/a11y';
import { mountContentPanel } from './ui/content-panel';
import { mountPlayOverlay, watchReducedMotion } from './ui/reduced-motion';
import { mountSceneMenu } from './ui/scene-menu';

function applyTheme(root: HTMLElement): void {
  for (const [name, value] of Object.entries(themeVariables())) root.style.setProperty(name, value);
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

  const resize = (): void => {
    layout = renderer.resize(adaptive.columns(baseColumns(window.innerWidth)));
    grid.resize(layout.cols, layout.rows);
    grid.cellAspect = layout.cellHeight / layout.cellWidth;
    needsResize = false;
  };
  resize();

  const runner = new SceneRunner(scenes, mountSceneAnnouncer(canvas, ui));
  const items = scenes.map((create) => {
    const { id, title } = create();
    return { id, title, writeup: document.getElementById(writeupAnchor(id)) !== null };
  });
  const refresh = (): void => {
    menu.update(runner.index, runner.playing);
    overlay.update(reducedMotion() && !runner.playing);
  };
  const show = (index: number): void => {
    if (runner.select(index) && reducedMotion()) runner.still();
    refresh();
  };
  const menu = mountSceneMenu(ui, items, {
    select: show,
    toggle: () => {
      runner.toggle();
      refresh();
    },
    restart: () => show(runner.index),
    writeup: (index) => {
      const id = items[index]?.id;
      if (id !== undefined) content?.open(writeupAnchor(id));
    },
  });
  const overlay = mountPlayOverlay(ui, () => {
    runner.play();
    refresh();
  });
  const reducedMotion = watchReducedMotion((reduced) => {
    if (reduced) runner.pause();
    else runner.play();
    refresh();
  });
  show(0);

  const toCells = (rect: DOMRect): CellRect => ({
    left: rect.left / layout.cellWidth,
    right: rect.right / layout.cellWidth,
    top: (rect.top - layout.offsetY) / layout.cellHeight,
    bottom: (rect.bottom - layout.offsetY) / layout.cellHeight,
  });
  const drawLandingBanner = (): void => {
    if (runner.index !== 0) return;
    const placement = placeBanner(banner, grid.width, grid.height, [toCells(menu.bounds())]);
    if (placement) drawBanner(grid, placement);
  };

  const loop = new Loop(
    ({ dt, fps, workMs }) => {
      if (adaptive.sample(fps, workMs, dt)) needsResize = true;
      if (needsResize) resize();
      runner.advance(dt);
      grid.clear();
      runner.draw(grid);
      drawLandingBanner();
      if (debug) {
        const text = `${fps.toFixed(0)} fps · ${workMs.toFixed(1)} ms · ${grid.width}×${grid.height}`;
        grid.text(Math.max(0, Math.floor((grid.width - text.length) / 2)), grid.height - 1, text, 'grid');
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

  const layer = document.querySelector<HTMLElement>('#content');
  const content = layer ? mountContentPanel(ui, layer, [canvas, ui], () => schedule()) : undefined;

  const schedule = (): void => {
    if (document.hidden || content?.isOpen) {
      loop.stop();
    } else {
      adaptive.reset();
      loop.start();
    }
  };
  document.addEventListener('visibilitychange', schedule);
  schedule();
}

boot();
