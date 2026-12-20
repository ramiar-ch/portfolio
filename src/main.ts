import { banner } from 'virtual:banner';
import { fitBanner, widthOf } from './content/banner';
import { AdaptiveQuality, baseColumns } from './core/adaptive';
import { Grid } from './core/grid';
import { Loop } from './core/loop';
import { theme } from './core/theme';
import { CanvasRenderer } from './render/canvas-renderer';
import type { Renderer } from './render/renderer';
import { scenes } from './scenes/registry';
import { mountPlayback } from './ui/playback';
import { mountProjects } from './ui/projects';

function mountBanner(host: HTMLElement): void {
  const art = document.createElement('pre');
  host.append(art);
  let previousWidth = 0;
  const render = (): void => {
    const width = host.clientWidth;
    previousWidth = width;
    const lines = fitBanner(banner, Math.floor(width / 5)) ?? [];
    art.textContent = lines.join('\n');
    // JetBrains Mono advances 0.6 em per glyph. Leave room for subpixel rounding.
    const size = Math.min(20, width / (Math.max(1, widthOf(lines)) * 0.61));
    art.style.setProperty('--banner-size', `${size}px`);
  };
  render();
  const observer = new ResizeObserver(() => {
    // Switching between the wide and stacked banners changes the observed height.
    if (host.clientWidth !== previousWidth) requestAnimationFrame(render);
  });
  observer.observe(host);
}

function mountAbout(about: HTMLElement): void {
  mountBanner(about.querySelector<HTMLElement>('.name-banner')!);
  const figure = about.querySelector<HTMLElement>('.animation')!;
  const canvas = figure.querySelector<HTMLCanvasElement>('#stage')!;
  if (scenes.length === 0) return;

  const runner = mountPlayback(figure, scenes, schedule);
  const renderer: Renderer = new CanvasRenderer(canvas);
  const grid = new Grid(0, 0);
  const debug = new URLSearchParams(location.search).has('debug');
  canvas.classList.toggle('debug', debug);
  const targetFps = matchMedia('(pointer: coarse)').matches ? 30 : 60;
  const adaptive = new AdaptiveQuality({ targetFps });
  let needsResize = true;
  let visible = false;

  const draw = (): void => {
    if (needsResize) {
      // Leave enough rows for the Galton board even on a short phone screen.
      const layout = renderer.resize(adaptive.columns(baseColumns(canvas.clientWidth)), 24);
      grid.resize(layout.cols, layout.rows);
      grid.cellAspect = layout.cellHeight / layout.cellWidth;
      needsResize = false;
    }
    grid.clear();
    runner.draw(grid);
    if (debug) {
      const text = `${loop.fps.toFixed(0)} fps · ${loop.workMs.toFixed(1)} ms · ${grid.width}×${grid.height}`;
      grid.text(Math.max(0, Math.floor((grid.width - text.length) / 2)), grid.height - 1, text, 'fg');
    }
    renderer.draw(grid);
  };

  const loop = new Loop(
    ({ dt, fps, workMs }) => {
      if (adaptive.sample(fps, workMs, dt)) needsResize = true;
      runner.advance(dt);
      draw();
    },
    {
      request: (callback) => requestAnimationFrame(callback),
      cancel: (id) => cancelAnimationFrame(id),
    },
  );

  function schedule(): void {
    if (document.hidden || !visible) {
      loop.stop();
    } else if (!runner.playing) {
      loop.stop();
      draw();
    } else if (!loop.running) {
      adaptive.reset();
      loop.start();
    }
  }

  const invalidate = (): void => {
    needsResize = true;
    schedule();
  };
  new ResizeObserver(invalidate).observe(canvas);
  document.fonts.load(`16px ${theme.fonts.canvas}`).then(invalidate, invalidate);
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1]!.intersectionRatio > 0;
    schedule();
  }, { threshold: 0.001 }).observe(about);
}

const about = document.getElementById('about');
if (about) mountAbout(about);

const projects = document.getElementById('projects');
if (projects) mountProjects(projects);
