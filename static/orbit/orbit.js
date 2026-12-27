// @ts-check
// Draws the orbit in field.js, or another one passed in, as fading ink trails (WebGL 2).
// The sketch tests every orbit point at every pixel; this draws the same dots as
// GL points into a half-float buffer, which costs far less.
// Returns null if WebGL 2 or half-float buffers are unavailable.

import { chooseRenderScale } from '../attractor/attractor-utils.js';
import { COUNT, FADE, writeOrbit } from './field.js';

const STEP = 1 / 60;
const MAX_STEPS = 4;
const WARM_STEPS = 900;
const BATCH = 10;
const BUILD_SPEED = 5; // the first WARM_STEPS play this many times faster, so they take 3 seconds

/**
 * @typedef {object} Orbit
 * @property {typeof writeOrbit} writeOrbit
 * @property {number[]} centre
 * @property {number} halfHeight from the centre to the top of the canvas
 * @property {string} ink GLSL colour. trail.r is how many dots overlap, trail.a how opaque they are.
 */

/** @type {Orbit} */
const EXPERIENCE = {
  writeOrbit,
  centre: [0.08, 0.1],
  halfHeight: 0.55 / 0.8, // the middle 80% of the canvas is visible, so this shows 0.55 either side
  ink: 'vec3(0)',
};

const FULLSCREEN = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

const POINTS = `#version 300 es
layout(location = 0) in vec2 point;
uniform vec2 centre;
uniform vec2 halfSize;
void main() {
  gl_Position = vec4((point - centre) / halfSize, 0.0, 1.0);
  gl_PointSize = 3.0;
}`;

// The sketch's disk: radius 0.1 and a one-unit soft edge, where a pixel is 1.2 units.
const DOT = `#version 300 es
precision highp float;
out vec4 colour;
void main() {
  float d = length(gl_PointCoord - 0.5) * 3.0 * 1.2 - 0.1;
  colour = vec4(1.0 - smoothstep(0.0, 1.0, d));
}`;

/** @param {string} ink */
const inkShader = (ink) => `#version 300 es
precision highp float;
uniform highp sampler2D trails;
out vec4 colour;
void main() {
  vec4 trail = texelFetch(trails, ivec2(gl_FragCoord.xy), 0);
  colour = vec4((${ink}) * trail.a, trail.a);
}`;

// Must be enabled again after a lost context.
/** @param {WebGL2RenderingContext} gl */
const enableHalfFloat = (gl) =>
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Orbit} orbit
 */
export function createOrbit(canvas, orbit = EXPERIENCE) {
  const context = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!context || !enableHalfFloat(context)) return null;
  const gl = context;

  const points = new Float32Array(COUNT * 2 * BATCH);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {WebGLProgram} */ let dots;
  /** @type {WebGLProgram} */ let ink;
  /** @type {WebGLTexture} */ let trails;
  /** @type {WebGLFramebuffer} */ let target;

  let cssWidth = 0;
  let cssHeight = 0;
  let sizeDirty = true;
  let time = 0;
  let owed = 0;
  let building = 0;
  let started = false;
  let last = 0;
  let frameMs = 0;
  let rafId = 0;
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
      console.error('Orbit shader failed to build:', gl.getProgramInfoLog(program));
    }
    return program;
  }

  function setup() {
    dots = link(POINTS, DOT);
    ink = link(FULLSCREEN, inkShader(orbit.ink));
    trails = gl.createTexture();
    target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, trails);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    sizeDirty = true;
  }

  /** @param {number} steps at most BATCH */
  function advance(steps) {
    for (let i = 0; i < steps; i++) {
      time += STEP;
      orbit.writeOrbit(time, points, i * COUNT * 2);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.enable(gl.BLEND);

    // Fade what is there by FADE per step.
    gl.useProgram(ink);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.blendColor(0, 0, 0, FADE ** steps);
    gl.blendFunc(gl.ZERO, gl.CONSTANT_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(dots);
    gl.uniform2f(gl.getUniformLocation(dots, 'centre'), orbit.centre[0], orbit.centre[1]);
    gl.uniform2f(gl.getUniformLocation(dots, 'halfSize'), (orbit.halfHeight * canvas.width) / canvas.height, orbit.halfHeight);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, points, 0, steps * COUNT * 2);
    gl.drawArrays(gl.POINTS, 0, steps * COUNT);
  }

  // The first time, the trails build up on screen. After that, resizing clears them,
  // so draw enough steps to fill them in again. A still image is also filled in at once.
  function resize() {
    const scale = chooseRenderScale({
      cssWidth, cssHeight, devicePixelRatio: window.devicePixelRatio || 1,
      pixelBudget: 900_000, minPixelRatio: 0.5, maxPixelRatio: 2,
    });
    canvas.width = Math.max(1, Math.round(cssWidth * scale));
    canvas.height = Math.max(1, Math.round(cssHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, trails);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, canvas.width, canvas.height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, trails, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (running && !started) building = WARM_STEPS;
    else {
      building = 0;
      time = Math.max(0, time - WARM_STEPS * STEP);
      for (let i = 0; i < WARM_STEPS; i += BATCH) advance(BATCH);
    }
    started = true;
    sizeDirty = false;
  }

  /** @param {number} steps */
  function draw(steps) {
    if (!cssWidth || !cssHeight) return;
    if (sizeDirty) resize();
    if (steps) advance(steps);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.useProgram(ink);
    gl.bindTexture(gl.TEXTURE_2D, trails);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('is-ready');
  }

  /** @param {number} now */
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (last) {
      frameMs = frameMs * 0.9 + (now - last) * 0.1;
      owed += (now - last) / 1000;
    }
    last = now;
    const steps = Math.floor(owed / STEP + 0.1); // the 0.1 absorbs timer jitter at 60 Hz
    if (steps < 1) return;
    owed = steps > MAX_STEPS ? 0 : owed - steps * STEP;
    const drawn = building ? Math.min(steps * BUILD_SPEED, BATCH) : Math.min(steps, MAX_STEPS);
    draw(drawn);
    building = Math.max(0, building - drawn);
  }

  function sync() {
    cancelAnimationFrame(rafId);
    running = !destroyed && !contextLost && !manuallyPaused && onScreen && !document.hidden && !reducedMotion.matches;
    last = owed = 0;
    if (running) rafId = requestAnimationFrame(frame);
    else if (onScreen && !destroyed && !contextLost) rafId = requestAnimationFrame(() => draw(0));
  }

  const resizeObserver = new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width === cssWidth && contentRect.height === cssHeight) return;
    cssWidth = contentRect.width;
    cssHeight = contentRect.height;
    sizeDirty = true;
    if (!running) sync();
  });
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }, { rootMargin: '100px' });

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

  if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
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
    stats: () => ({ running, building: building > 0, fps: running && frameMs ? Math.round(1000 / frameMs) : 0, pixels: canvas.width * canvas.height }),
    destroy() {
      destroyed = true;
      sync();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', sync);
      reducedMotion.removeEventListener('change', sync);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
