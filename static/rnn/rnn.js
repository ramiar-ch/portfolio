// @ts-check
import { SETTINGS, colourTable, intensityScale, plot, pointsAt, settledPoint } from './map.js';

/**
 * Draws the attractor in the figure's canvas and wires up its button.
 * The canvas's data-points attribute is the number of points drawn so far.
 * @param {HTMLElement} figure
 * @returns {() => void} cleanup
 */
export function mountRnn(figure) {
  const canvas = /** @type {HTMLCanvasElement} */ (figure.querySelector('canvas'));
  const button = /** @type {HTMLButtonElement} */ (figure.querySelector('button'));
  const context2d = canvas.getContext('2d');
  if (!context2d) {
    figure.hidden = true;
    return () => {};
  }
  const context = context2d;
  const table = colourTable();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let size = 0;
  let counts = new Float32Array(0);
  /** @type {ImageData} */ let image;
  /** @type {Uint32Array} */ let pixels;
  let point = settledPoint();
  let points = 0;
  let seconds = 0; // how far through the animation we are
  let playing = !reducedMotion.matches;
  let still = false; // showing the reduced-motion image
  let fillTo = 0; // while not playing, compute up to this many points, then show them
  let last = 0;
  let paintMs = 0;
  let rafId = 0;
  let onScreen = true;

  function paint() {
    const start = performance.now();
    const top = table.length - 1;
    const scale = intensityScale(points, size) * top;
    for (let i = 0; i < counts.length; i++) pixels[i] = table[Math.min(top, counts[i] * scale + 0.5) | 0];
    context.putImageData(image, 0, 0);
    canvas.dataset.points = String(points);
    paintMs = performance.now() - start;
  }

  /**
   * Adds points until the target or the end of the frame budget.
   * @param {number} target
   * @param {number} budgetMs
   */
  function plotUntil(target, budgetMs) {
    const end = performance.now() + budgetMs;
    while (points < target) {
      const amount = Math.min(SETTINGS.chunk, target - points);
      plot(counts, size, point, amount);
      points += amount;
      if (performance.now() >= end) break;
    }
  }

  /** @param {number} now */
  function frame(now) {
    if (playing) {
      const dt = last ? Math.min((now - last) / 1000, SETTINGS.maxStepSeconds) : 0;
      last = now;
      const before = points;
      const target = pointsAt(seconds + dt);
      plotUntil(target, SETTINGS.frameBudgetMs - paintMs);
      // If the budget ran out, the animation falls behind instead of owing points.
      seconds += target > before ? (dt * (points - before)) / (target - before) : dt;
      paint();
      if (points >= SETTINGS.totalPoints) playing = false;
    } else {
      plotUntil(fillTo, SETTINGS.frameBudgetMs);
      if (points >= fillTo) paint();
    }
    sync();
  }

  function sync() {
    cancelAnimationFrame(rafId);
    const busy = playing || points < fillTo;
    if (busy && size && onScreen && !document.hidden) rafId = requestAnimationFrame(frame);
    else last = 0;
    const label = playing ? 'Pause' : points >= SETTINGS.totalPoints ? 'Replay' : 'Play';
    if (button.textContent !== label) button.textContent = label;
  }

  function clear() {
    counts.fill(0);
    point = settledPoint();
    points = seconds = last = 0;
  }

  function showStill() {
    clear();
    playing = false;
    still = true;
    fillTo = SETTINGS.stillPoints;
    sync();
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, SETTINGS.maxPixelRatio);
    const newSize = Math.round(canvas.clientWidth * ratio);
    if (!newSize || newSize === size) return;
    const drawn = Math.max(points, fillTo);
    const finished = drawn >= SETTINGS.totalPoints;
    const pausedAt = seconds;
    size = canvas.width = canvas.height = newSize;
    counts = new Float32Array(size * size);
    image = context.createImageData(size, size);
    pixels = new Uint32Array(image.data.buffer);
    clear();
    if (still || (finished && reducedMotion.matches)) return showStill();
    if (finished) playing = true;
    else if (!playing) {
      // Paused: redraw the same picture at the new size and stay paused.
      fillTo = drawn;
      seconds = pausedAt;
    }
    sync();
  }

  function onClick() {
    // The still image, or a finished one, plays from the beginning.
    if (still || points >= SETTINGS.totalPoints) clear();
    playing = !playing;
    still = false;
    fillTo = 0;
    sync();
  }

  function onMotionChange() {
    if (reducedMotion.matches) showStill();
  }

  const resizeObserver = new ResizeObserver(resize);
  const intersectionObserver = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    sync();
  });

  button.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', onMotionChange);
  window.addEventListener('resize', resize); // zooming changes the pixel ratio but not the CSS size
  resizeObserver.observe(canvas);
  intersectionObserver.observe(canvas);
  if (reducedMotion.matches) showStill();
  else sync();

  return () => {
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    button.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', sync);
    reducedMotion.removeEventListener('change', onMotionChange);
    window.removeEventListener('resize', resize);
  };
}
