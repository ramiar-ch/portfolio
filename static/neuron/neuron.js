// @ts-check
// Draws the attractor in field.js, building up over 20 seconds and then stopping (WebGL 2).
// Based on https://www.shadertoy.com/view/XsBcDy (credit and licence in field.js).
// The sketch runs 512 steps at every pixel, every frame; this adds orbit points to a
// half-float buffer as GL points, which costs far less.
// Returns null if WebGL 2 or half-float buffers are unavailable.

import { chooseRenderScale } from '../attractor/attractor-utils.js';
import { createOrbits } from './field.js';

const DURATION = 20; // seconds
const TOTAL = 6_000_000;
const STILL_TOTAL = 2_000_000; // with reduced motion
const FIRST = 100_000; // plotted before the first frame
const BATCH = 50_000;
const RESIZE_DELAY = 150; // ms

// The middle 80% of the canvas is visible, so this shows 0.65 either side of the centre.
const CENTRE = [-0.074, 0.114];
const HALF_HEIGHT = 0.65 / 0.8;

const FULLSCREEN = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

// Points are shared between the four channels, which INK adds up. Each total stays
// smaller, so half floats still register the faint dots of a small canvas.
const POINTS = `#version 300 es
layout(location = 0) in vec2 point;
uniform vec2 centre;
uniform vec2 halfSize;
flat out vec4 channel;
void main() {
  gl_Position = vec4((point - centre) / halfSize, 0.0, 1.0);
  gl_PointSize = 3.0;
  channel = vec4(equal(ivec4(gl_VertexID % 4), ivec4(0, 1, 2, 3)));
}`;

const DOT = `#version 300 es
precision highp float;
uniform float gain;
flat in vec4 channel;
out vec4 colour;
void main() {
  float q = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 3.0 / 1.3);
  colour = channel * gain * q * q * (3.0 - 2.0 * q);
}`;

const INK = `#version 300 es
precision highp float;
uniform highp sampler2D density;
out vec4 colour;
void main() {
  float v = min(dot(texelFetch(density, ivec2(gl_FragCoord.xy), 0), vec4(1.0)), 1.0);
  float a = sqrt(v);
  float t = smoothstep(0.2, 1.5, v);
  colour = vec4(vec3(0.2, 0.6, 0.2) * a * (1.0 - t) + vec3(0.4, 0.4, 0.9) * t, 1.0 - (1.0 - a) * (1.0 - t));
}`;

// Must be enabled again after a lost context.
/** @param {WebGL2RenderingContext} gl */
const enableHalfFloat = (gl) =>
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

/** @param {HTMLCanvasElement} canvas */
export function createNeuron(canvas) {
  const context = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!context || !enableHalfFloat(context)) return null;
  const gl = context;

  const points = new Float32Array(BATCH * 2);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {WebGLProgram} */ let dots;
  /** @type {WebGLProgram} */ let ink;
  /** @type {WebGLTexture} */ let density;
  /** @type {WebGLFramebuffer} */ let target;
  /** @type {ReturnType<typeof createOrbits>} */ let writePoints;

  let total = reducedMotion.matches ? STILL_TOTAL : TOTAL;
  let time = reducedMotion.matches ? DURATION : 0;
  let plotted = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let dirty = true;
  let last = 0;
  let frameMs = 0;
  let rafId = 0;
  let resizeTimer = 0;
  let running = false;
  let onScreen = true;
  let manuallyPaused = false;
  let contextLost = false;
  let destroyed = false;

  /**
   * @param {string} vertex
   * @param {string} fragment
   */
  function link(vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of /** @type {[number, string][]} */ ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]])) {
      const shader = /** @type {WebGLShader} */ (gl.createShader(type));
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      console.error('Neuron shader failed to build:', gl.getProgramInfoLog(program));
    }
    return program;
  }

  function setup() {
    dots = link(POINTS, DOT);
    ink = link(FULLSCREEN, INK);
    density = gl.createTexture();
    target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, density);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    dirty = true;
  }

  // Clears the drawing and restarts the orbits, so the same points are plotted again.
  function reset() {
    const scale = chooseRenderScale({
      cssWidth, cssHeight, devicePixelRatio: window.devicePixelRatio || 1,
      pixelBudget: 900_000, minPixelRatio: 0.5, maxPixelRatio: 2,
    });
    canvas.width = Math.max(1, Math.round(cssWidth * scale));
    canvas.height = Math.max(1, Math.round(cssHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, canvas.width, canvas.height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, density, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(dots);
    gl.uniform2f(gl.getUniformLocation(dots, 'centre'), CENTRE[0], CENTRE[1]);
    gl.uniform2f(gl.getUniformLocation(dots, 'halfSize'), (HALF_HEIGHT * canvas.width) / canvas.height, HALF_HEIGHT);
    gl.uniform1f(gl.getUniformLocation(dots, 'gain'), (0.05 * canvas.height ** 2) / total);
    writePoints = createOrbits();
    plotted = 0;
    dirty = false;
  }

  function draw() {
    if (!cssWidth || !cssHeight) return;
    if (dirty) reset();

    const goal = Math.round(FIRST + (total - FIRST) * (time / DURATION));
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.enable(gl.BLEND);
    gl.useProgram(dots);
    while (plotted < goal) {
      const count = Math.min(BATCH, goal - plotted);
      writePoints(points, count);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, points, 0, count * 2);
      gl.drawArrays(gl.POINTS, 0, count);
      plotted += count;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.useProgram(ink);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('is-ready');
  }

  /** @param {number} now */
  function frame(now) {
    if (last) {
      frameMs = frameMs * 0.9 + (now - last) * 0.1;
      time = Math.min(DURATION, time + (now - last) / 1000);
    }
    last = now;
    draw();
    running = time < DURATION;
    if (running) rafId = requestAnimationFrame(frame);
  }

  function sync() {
    cancelAnimationFrame(rafId);
    const visible = !destroyed && !contextLost && onScreen && !document.hidden;
    running = visible && !manuallyPaused && time < DURATION;
    last = 0;
    if (running) rafId = requestAnimationFrame(frame);
    else if (visible) rafId = requestAnimationFrame(draw);
  }

  // Redrawing replays every point, so wait for a resize to end. CSS stretches the
  // old drawing until then.
  const resizeObserver = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    window.clearTimeout(resizeTimer);
    if (width === cssWidth && height === cssHeight) return;
    const apply = () => {
      cssWidth = width;
      cssHeight = height;
      dirty = true;
      if (!running) sync();
    };
    if (cssWidth) resizeTimer = window.setTimeout(apply, RESIZE_DELAY);
    else apply();
  });
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }, { rootMargin: '100px' });

  // A finished drawing stays as it is.
  function onMotionChange() {
    if (!reducedMotion.matches || time >= DURATION) return;
    total = STILL_TOTAL;
    time = DURATION;
    dirty = true;
    sync();
  }
  /** @param {Event} event */
  function onContextLost(event) {
    event.preventDefault();
    contextLost = true;
    sync();
  }
  function onContextRestored() {
    contextLost = false;
    enableHalfFloat(gl);
    setup();
    sync();
  }

  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', onMotionChange);
  setup();
  resizeObserver.observe(canvas);
  intersectionObserver.observe(canvas);

  return {
    pause() {
      manuallyPaused = true;
      sync();
    },
    resume() {
      manuallyPaused = false;
      sync();
    },
    stats: () => ({ running, points: plotted, total, fps: running && frameMs ? Math.round(1000 / frameMs) : 0, pixels: canvas.width * canvas.height }),
    destroy() {
      destroyed = true;
      sync();
      window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', sync);
      reducedMotion.removeEventListener('change', onMotionChange);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
