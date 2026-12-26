// Animated attractor background (WebGL). Framework-free ES module.
//
//   import { createAttractor } from './attractor.js';
//   const attractor = createAttractor(document.querySelector('canvas.attractor'));
//
// Returns null if WebGL is unavailable; leave the canvas empty in that case.
//
// How it stays smooth without lowering quality:
//   - only renders while the canvas is on screen and the tab is visible;
//   - keeps the number of shaded pixels near a fixed budget on every screen;
//   - skips the parts of the canvas that can never be inked (often 40%+);
//   - caps at 60 fps with even frame spacing on 90/120/144 Hz displays;
//   - drops resolution only if this device genuinely can't keep up;
//   - animation time follows the real clock, so a slow frame never stutters motion;
//   - compiles the shader without blocking the page where the browser allows.

import { VERTEX_SHADER, fragmentShader } from './attractor-shaders.js';
import {
  AdaptiveScaler,
  chooseRenderScale,
  clamp,
  estimateRefreshHz,
  fitFrame,
  frameDivisor,
  parseColour,
} from './attractor-utils.js';

const DEFAULTS = {
  mode: 'ink',            // 'ink' (monochrome) or 'colour'
  ink: '#141a2e',         // ink colour for 'ink' mode
  strength: null,         // darkness; null = 6 for ink, 4 for colour
  soften: 0.4,            // colour mode: 0 = full colour, 1 = greyscale
  speed: 1,               // 1 = the original's speed
  startTime: 0,           // where the animation starts (seconds)
  fit: 'contain',         // 'contain' keeps the whole attractor visible; 'cover' fills
  maxFps: 60,
  pixelBudget: 900_000,   // target number of shaded pixels per frame
  maxPixelRatio: 2,       // never render sharper than this many px per CSS px
  minPixelRatio: 0.5,     // never render coarser than this
  pointer: false,         // let the pointer gently bend the attractor
  pointerStrength: 1.5,
};

const CONTEXT_ATTRIBUTES = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: false,
  powerPreference: 'default', // don't wake a laptop's discrete GPU for a background
};

export function createAttractor(canvas, options = {}) {
  let opts = { ...DEFAULTS, ...options };
  const gl =
    canvas.getContext('webgl2', CONTEXT_ATTRIBUTES) ||
    canvas.getContext('webgl', CONTEXT_ATTRIBUTES);
  if (!gl) return null;

  // GL resources
  let program = null;
  let buffer = null;
  let uniforms = {};
  let parallelCompile = null;
  let ready = false;
  let failed = false;
  let contextLost = false;

  // Size
  let cssWidth = 0;
  let cssHeight = 0;
  let budgetScale = 1;
  let renderScale = 1;
  let sizeDirty = true;

  // Timing
  let running = false;
  let rafId = 0;
  let stillId = 0;
  let time = opts.startTime;
  let lastTick = 0;
  let lastFrame = 0;
  let tick = 0;
  let refreshSamples = [];
  let refreshHz = null;
  let divisor = 1;
  let smoothedFrameMs = 0;
  const scaler = new AdaptiveScaler({ targetMs: 1000 / opts.maxFps });

  // Visibility
  let onScreen = true;
  let pageVisible = !document.hidden;
  let manuallyPaused = false;
  let destroyed = false;
  let shown = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Pointer
  let pointerClient = null;
  const pointerTarget = [0, 0];
  const pointerNow = [0, 0];

  // ---------- WebGL setup ----------

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function buildProgram() {
    ready = false;
    if (program) gl.deleteProgram(program);
    parallelCompile = gl.getExtension('KHR_parallel_shader_compile');

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, fragmentShader(opts.mode));
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
    program._shaders = [vs, fs];

    if (!buffer) {
      // One triangle that covers the whole screen (cheaper than a two-triangle quad).
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }
  }

  // Returns true once the program is ready to draw. With KHR_parallel_shader_compile
  // the browser compiles in the background and this is polled each frame instead
  // of freezing the page while the (large) shader compiles.
  function programReady() {
    if (ready) return true;
    if (failed || !program) return false;
    if (parallelCompile && !gl.getProgramParameter(program, parallelCompile.COMPLETION_STATUS_KHR)) {
      return false;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const [vs, fs] = program._shaders;
      console.error(
        'Attractor shader failed to build:\n',
        gl.getShaderInfoLog(vs) || '',
        gl.getShaderInfoLog(fs) || '',
        gl.getProgramInfoLog(program) || '',
      );
      failed = true;
      stop();
      return false;
    }
    program._shaders.forEach((s) => gl.deleteShader(s));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['uFrameOrigin', 'uFrameSize', 'uPhase', 'uInk', 'uStrength', 'uSoften']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    ready = true;
    sizeDirty = true;
    applyLook();
    return true;
  }

  function applyLook() {
    if (!ready) return;
    const strength = opts.strength ?? (opts.mode === 'colour' ? 4 : 6);
    gl.uniform3fv(uniforms.uInk, parseColour(opts.ink));
    gl.uniform1f(uniforms.uStrength, strength);
    gl.uniform1f(uniforms.uSoften, clamp(opts.soften, 0, 1));
  }

  // ---------- Size ----------

  function measure(width, height) {
    cssWidth = width;
    cssHeight = height;
    budgetScale = chooseRenderScale({
      cssWidth,
      cssHeight,
      devicePixelRatio: window.devicePixelRatio || 1,
      fit: opts.fit,
      pixelBudget: opts.pixelBudget,
      minPixelRatio: opts.minPixelRatio,
      maxPixelRatio: opts.maxPixelRatio,
    });
    sizeDirty = true;
  }

  function applySize() {
    const floor = Math.min(opts.minPixelRatio, budgetScale);
    renderScale = clamp(budgetScale * scaler.factor, floor, budgetScale);
    const width = Math.max(1, Math.round(cssWidth * renderScale));
    const height = Math.max(1, Math.round(cssHeight * renderScale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const frame = fitFrame(width, height, opts.fit);
    gl.uniform2f(uniforms.uFrameOrigin, frame.x, frame.y);
    gl.uniform2f(uniforms.uFrameSize, frame.width, frame.height);
    sizeDirty = false;
  }

  // ---------- Drawing ----------

  function updatePointer(dtSeconds) {
    if (!opts.pointer || !pointerClient) return;
    const rect = canvas.getBoundingClientRect();
    const x = (pointerClient[0] - (rect.left + rect.width / 2)) / rect.width;
    const y = -(pointerClient[1] - (rect.top + rect.height / 2)) / rect.height;
    pointerTarget[0] = clamp(x, -0.5, 0.5) * opts.pointerStrength;
    pointerTarget[1] = clamp(y, -0.5, 0.5) * opts.pointerStrength;
    const ease = dtSeconds > 0 ? 1 - Math.exp(-dtSeconds * 4) : 1;
    pointerNow[0] += (pointerTarget[0] - pointerNow[0]) * ease;
    pointerNow[1] += (pointerTarget[1] - pointerNow[1]) * ease;
  }

  function draw(dtSeconds) {
    if (!cssWidth || !cssHeight) return;
    if (sizeDirty) applySize();
    updatePointer(dtSeconds);
    gl.uniform2f(uniforms.uPhase, time + pointerNow[0], pointerNow[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) {
      shown = true;
      canvas.classList.add('is-ready');
    }
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (!programReady()) return;

    const sinceTick = lastTick ? now - lastTick : 0;
    lastTick = now;

    // Learn the display's refresh rate from the first frames, then pick an
    // even frame spacing for the fps cap.
    if (refreshSamples && sinceTick > 0) {
      refreshSamples.push(sinceTick);
      if (refreshSamples.length >= 30) {
        refreshHz = estimateRefreshHz(refreshSamples);
        divisor = frameDivisor(refreshHz, opts.maxFps);
        scaler.setTarget((1000 / refreshHz) * divisor);
        refreshSamples = null;
      }
    }

    tick += 1;
    if (tick % divisor !== 0) return;

    const frameMs = lastFrame ? now - lastFrame : 0;
    lastFrame = now;
    if (frameMs > 0) {
      time += (Math.min(frameMs, 100) / 1000) * opts.speed;
      smoothedFrameMs = smoothedFrameMs ? smoothedFrameMs * 0.9 + frameMs * 0.1 : frameMs;
      if (!refreshSamples) {
        const before = scaler.factor;
        if (scaler.record(frameMs) !== before) sizeDirty = true;
      }
    }
    draw(frameMs / 1000);
  }

  // Draw one frame without animating (reduced motion, paused, or resized while paused).
  function drawStill() {
    cancelAnimationFrame(stillId);
    const attempt = () => {
      if (destroyed || contextLost || running) return;
      if (!programReady()) {
        if (!failed) stillId = requestAnimationFrame(attempt);
        return;
      }
      draw(0);
    };
    stillId = requestAnimationFrame(attempt);
  }

  // ---------- Run / pause ----------

  function shouldAnimate() {
    return (
      !destroyed && !failed && !contextLost && !manuallyPaused &&
      onScreen && pageVisible && !reducedMotion.matches
    );
  }

  function start() {
    if (running) return;
    running = true;
    lastTick = 0;
    lastFrame = 0; // so time doesn't jump forward by however long we were paused
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
  }

  function sync() {
    if (shouldAnimate()) {
      start();
    } else {
      stop();
      if (onScreen && !destroyed && !contextLost) drawStill();
    }
  }

  // ---------- Observers and events ----------

  const resizeObserver = new ResizeObserver(([entry]) => {
    const box = entry.contentRect;
    measure(box.width, box.height);
    if (!running) drawStill();
  });

  const intersectionObserver = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    },
    { rootMargin: '100px' },
  );

  function onVisibilityChange() {
    pageVisible = !document.hidden;
    sync();
  }

  function onPointerMove(event) {
    pointerClient = [event.clientX, event.clientY];
  }

  function onContextLost(event) {
    event.preventDefault(); // tells the browser we want the context back
    contextLost = true;
    ready = false;
    program = null;
    buffer = null;
    stop();
  }

  function onContextRestored() {
    contextLost = false;
    buildProgram();
    sync();
  }

  const onMotionPreferenceChange = () => sync();

  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  reducedMotion.addEventListener('change', onMotionPreferenceChange);
  resizeObserver.observe(canvas);
  intersectionObserver.observe(canvas);

  buildProgram();
  const rect = canvas.getBoundingClientRect();
  measure(rect.width, rect.height);
  sync();

  // ---------- Public API ----------

  return {
    pause() {
      manuallyPaused = true;
      sync();
    },
    resume() {
      manuallyPaused = false;
      sync();
    },
    // Change any option at runtime, e.g. update({ mode: 'colour' }).
    update(changes) {
      const previous = opts;
      opts = { ...opts, ...changes };
      if (opts.mode !== previous.mode) buildProgram();
      if (
        opts.fit !== previous.fit ||
        opts.pixelBudget !== previous.pixelBudget ||
        opts.maxPixelRatio !== previous.maxPixelRatio ||
        opts.minPixelRatio !== previous.minPixelRatio
      ) {
        measure(cssWidth, cssHeight);
      }
      if (opts.maxFps !== previous.maxFps && refreshHz) {
        divisor = frameDivisor(refreshHz, opts.maxFps);
        scaler.setTarget((1000 / refreshHz) * divisor);
      }
      applyLook();
      if (!running) drawStill();
    },
    stats() {
      return {
        running,
        fps: running && smoothedFrameMs ? Math.round(1000 / smoothedFrameMs) : 0,
        refreshHz: refreshHz ? Math.round(refreshHz) : null,
        renderScale: Number(renderScale.toFixed(2)),
        pixels: canvas.width * canvas.height,
        adaptive: scaler.state,
        mode: opts.mode,
      };
    },
    destroy() {
      destroyed = true;
      stop();
      cancelAnimationFrame(stillId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      reducedMotion.removeEventListener('change', onMotionPreferenceChange);
      if (program) gl.deleteProgram(program);
      if (buffer) gl.deleteBuffer(buffer);
    },
  };
}
