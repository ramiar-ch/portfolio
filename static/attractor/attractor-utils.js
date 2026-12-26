// Pure helpers for the attractor background. No DOM or WebGL in here,
// so everything can be unit-tested in Node.

// The shader was designed on a 16:9 Shadertoy canvas. We always render it
// inside a 16:9 "frame" so it keeps its proportions on any screen shape.
export const FRAME_ASPECT = 16 / 9;

// Orbit points always stay inside [-2, 2]² and the widest glow reaches
// less than 0.4, so ink can only ever land where |uv| <= 2.4. The frame spans
// 6 uv units, which means only the middle 80% of it (per axis) can be inked.
export const ACTIVE_SPAN = 0.8;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Where the 16:9 frame sits inside a width × height area.
// 'contain' keeps the whole attractor visible; 'cover' fills the area.
export function fitFrame(width, height, fit = 'contain', aspect = FRAME_ASPECT) {
  const areaAspect = width / height;
  const matchHeight = fit === 'cover' ? areaAspect < aspect : areaAspect > aspect;
  const frameWidth = matchHeight ? height * aspect : width;
  const frameHeight = matchHeight ? height : width / aspect;
  return {
    x: (width - frameWidth) / 2,
    y: (height - frameHeight) / 2,
    width: frameWidth,
    height: frameHeight,
  };
}

// How many pixels of a width × height area can actually receive ink.
export function activeArea(width, height, frame) {
  const margin = (1 - ACTIVE_SPAN) / 2;
  const x0 = Math.max(0, frame.x + frame.width * margin);
  const x1 = Math.min(width, frame.x + frame.width * (1 - margin));
  const y0 = Math.max(0, frame.y + frame.height * margin);
  const y1 = Math.min(height, frame.y + frame.height * (1 - margin));
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

// Pick a render resolution (drawing-buffer pixels per CSS pixel) so the
// number of inkable pixels stays near a fixed budget. This keeps the GPU cost
// roughly the same on a phone, a laptop and a 4K monitor.
export function chooseRenderScale({
  cssWidth,
  cssHeight,
  devicePixelRatio = 1,
  fit = 'contain',
  pixelBudget,
  minPixelRatio,
  maxPixelRatio,
}) {
  const ceiling = Math.min(devicePixelRatio, maxPixelRatio);
  const floor = Math.min(minPixelRatio, ceiling);
  const area = activeArea(cssWidth, cssHeight, fitFrame(cssWidth, cssHeight, fit));
  if (area <= 0) return ceiling;
  return clamp(Math.sqrt(pixelBudget / area), floor, ceiling);
}

// Estimate the display refresh rate from requestAnimationFrame intervals.
// A low percentile is used because slow frames only ever make intervals longer.
export function estimateRefreshHz(intervalsMs) {
  const sorted = [...intervalsMs].filter((d) => d > 0).sort((a, b) => a - b);
  if (!sorted.length) return 60;
  const low = sorted[Math.floor(sorted.length * 0.1)];
  return 1000 / low;
}

// Render every Nth display refresh so frames stay evenly spaced
// (e.g. 120 Hz → every 2nd frame for 60 fps, never an uneven 2-1-2 pattern).
export function frameDivisor(refreshHz, maxFps) {
  return Math.max(1, Math.round(refreshHz / maxFps));
}

// Lowers resolution only when the GPU is genuinely too slow.
//
// Frame times are collected in windows; if the typical frame is too slow,
// resolution drops one step and the next window checks it actually helped.
// If two steps make no difference the slowness is not GPU cost (e.g. a phone
// in low-power mode capping frames at 30 fps), so the original resolution is
// restored and the scaler stops adjusting.
export class AdaptiveScaler {
  constructor({ targetMs = 1000 / 60, window = 30, step = 0.85, slack = 1.25, minFactor = 0.5 } = {}) {
    this.targetMs = targetMs;
    this.window = window;
    this.step = step;
    this.slack = slack;
    this.minFactor = minFactor;
    this.factor = 1; // multiplier on the budget-based render scale
    this.state = 'watching'; // 'watching' | 'checking' | 'settled'
    this.samples = [];
    this.before = null;
    this.failedChecks = 0;
  }

  setTarget(targetMs) {
    this.targetMs = targetMs;
    this.samples = [];
  }

  record(frameMs) {
    if (this.state === 'settled') return this.factor;
    this.samples.push(frameMs);
    if (this.samples.length < this.window) return this.factor;

    const typical = median(this.samples);
    this.samples = [];

    if (this.state === 'checking') {
      const helped = typical < this.before.typical * 0.9;
      if (helped) {
        this.state = 'watching';
        this.failedChecks = 0;
      } else if (this.failedChecks < 1 && this.factor > this.minFactor) {
        // Frame timing snaps to whole refresh intervals, so one step can be
        // too small to show. Try one more before giving up.
        this.failedChecks += 1;
        this.factor = Math.max(this.minFactor, this.factor * this.step);
        return this.factor;
      } else {
        this.factor = this.before.factor;
        this.state = 'settled';
        return this.factor;
      }
    }

    if (typical > this.targetMs * this.slack && this.factor > this.minFactor) {
      this.before = { factor: this.factor, typical };
      this.factor = Math.max(this.minFactor, this.factor * this.step);
      this.state = 'checking';
    }
    return this.factor;
  }
}

// Accepts '#rrggbb', '#rgb' or [r, g, b] in 0–1. Returns [r, g, b] in 0–1.
export function parseColour(colour) {
  if (Array.isArray(colour)) return colour.map((c) => clamp(Number(c), 0, 1));
  let hex = String(colour).trim().replace(/^#/, '');
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(hex)) throw new Error(`Unrecognised colour: ${colour}`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}
