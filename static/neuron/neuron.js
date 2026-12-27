// @ts-check
// Draws the attractor in field.js, building up over 20 seconds and then stopping (WebGL 2).
// Based on https://www.shadertoy.com/view/XsBcDy (credit and licence in field.js).
// The sketch runs 512 steps at every pixel, every frame; this adds orbit points to a
// half-float buffer as GL points, which costs far less.
// Returns null if WebGL 2 or half-float buffers are unavailable.

import { chooseRenderScale } from '../attractor/attractor-utils.js';
import { createOrbits } from './field.js';

const DURATION = 20; // seconds
const TOTAL = 300_000;
const BATCH = 10_000;
const RESIZE_DELAY = 150; // ms

// Turned anticlockwise so the long bottom edge is horizontal.
const ANGLE = (20.8 * Math.PI) / 180;
// After turning. The middle 80% of the canvas is visible, so this shows 0.53 above and below the centre.
const CENTRE = [-0.131, 0.147];
const HALF_HEIGHT = 0.53 / 0.8;

const DOT_AREA = 0.9; // pixels covered by one dot, counting its soft edge
const DENSITY = 0.17; // finished ink, averaged over a square as tall as the canvas
const FIRST_INK = 0.5; // strength of the first dots: bold, but still green

const FULLSCREEN = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

const POINTS = `#version 300 es
layout(location = 0) in vec2 point;
uniform vec2 turn; // cos, sin
uniform vec2 centre;
uniform vec2 halfSize;
void main() {
  vec2 turned = mat2(turn.x, turn.y, -turn.y, turn.x) * point;
  gl_Position = vec4((turned - centre) / halfSize, 0.0, 1.0);
  gl_PointSize = 3.0;
}`;

// The same dot as Experience (orbit.js).
const DOT = `#version 300 es
precision highp float;
uniform float gain;
out vec4 colour;
void main() {
  float d = length(gl_PointCoord - 0.5) * 3.0 * 1.2 - 0.1;
  colour = vec4(gain * (1.0 - smoothstep(0.0, 1.0, d)));
}`;

const INK = `#version 300 es
precision highp float;
uniform highp sampler2D density;
uniform float boost;
out vec4 colour;
void main() {
  float v = min(texelFetch(density, ivec2(gl_FragCoord.xy), 0).r * boost, 1.0);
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

  let time = reducedMotion.matches ? DURATION : 0;
  let plotted = 0;
  let gain = 0;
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
    gl.uniform2f(gl.getUniformLocation(dots, 'turn'), Math.cos(ANGLE), Math.sin(ANGLE));
    gl.uniform2f(gl.getUniformLocation(dots, 'centre'), CENTRE[0], CENTRE[1]);
    gl.uniform2f(gl.getUniformLocation(dots, 'halfSize'), (HALF_HEIGHT * canvas.width) / canvas.height, HALF_HEIGHT);
    gain = (DENSITY * canvas.height ** 2) / (TOTAL * DOT_AREA);
    gl.uniform1f(gl.getUniformLocation(dots, 'gain'), gain);
    writePoints = createOrbits();
    plotted = 0;
    dirty = false;
  }

  function draw() {
    if (!cssWidth || !cssHeight) return;
    if (dirty) reset();

    const goal = Math.round(TOTAL * (time / DURATION) ** 2); // slow at first, so single dots can be seen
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
    // Early dots are drawn strongly, easing to their final strength as the lines fill in.
    gl.uniform1f(gl.getUniformLocation(ink, 'boost'), Math.max(1, Math.min(FIRST_INK / gain, (TOTAL / Math.max(1, plotted)) ** 0.75)));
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

  function onMotionChange() {
    if (reducedMotion.matches) time = DURATION;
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
    stats: () => ({ running, points: plotted, fps: running && frameMs ? Math.round(1000 / frameMs) : 0, pixels: canvas.width * canvas.height }),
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
