// GLSL for the attractor background.
//
// Based on "Attractor" — https://www.shadertoy.com/view/Wtt3z4
// which is itself based on https://www.shadertoy.com/view/Xsd3zn
// Shadertoy shaders are CC BY-NC-SA 3.0 unless their author says otherwise:
// keep this credit, and credit the original on the site.
//
// The attractor maths is unchanged from the original. What differs:
//   - it is drawn inside a fixed 16:9 frame, so it keeps its shape on any screen;
//   - pixels that can never be inked skip the loop entirely;
//   - colour is ink on paper (absorption) with transparent output, instead of
//     light on black, so it sits on the page's own white background.

import { FRAME_ASPECT } from './attractor-utils.js';

// Lowering this makes the attractor visibly thinner. Keep it at 300.
export const ITERATIONS = 300;

export const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

// mode: 'ink' (monochrome) or 'colour'. Compiled in rather than branched on,
// so the GPU only ever runs the code for the mode in use.
export function fragmentShader(mode) {
  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

#define ITERATIONS ${ITERATIONS}
#define INK_MODE ${mode === 'colour' ? 0 : 1}
#define FRAME_ASPECT ${FRAME_ASPECT.toFixed(7)}

uniform vec2 uFrameOrigin;   // bottom-left of the 16:9 frame, drawing-buffer px
uniform vec2 uFrameSize;     // size of the 16:9 frame, drawing-buffer px
uniform vec2 uPhase;         // the original's "mod": time (+ optional pointer)
uniform vec3 uInk;           // ink colour for INK_MODE 1
uniform float uStrength;     // how quickly density turns into ink
uniform float uSoften;       // colour mode: 0 = full colour, 1 = greyscale

void main() {
  vec2 s = (gl_FragCoord.xy - uFrameOrigin) / uFrameSize;
  vec2 uv = (s - 0.5) * 6.0;

  // Orbit points stay inside [-2, 2]^2 and the widest glow reaches < 0.4,
  // so nothing outside |uv| <= 2.4 can ever be inked. Skip those pixels.
  if (max(abs(uv.x), abs(uv.y)) > 2.4) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // The original's fragCoord.x / fragCoord.y, measured within the 16:9 frame
  // so the look no longer depends on the canvas shape.
  vec2 bd = vec2(1.5 * (s.x / s.y) * FRAME_ASPECT);

  vec2 p = vec2(0.0);
  vec3 acc = vec3(0.0);

  for (int k = 0; k < ITERATIONS; k++) {
    float i = 1.0 + float(k) / float(ITERATIONS);
    p = sin(uPhase + 1.5 * p.yx) - cos(uPhase + bd * p);
    // Identical to the original smoothstep(r * i, 0.0, d), but with the edges
    // in ascending order: the reversed form is undefined in the GLSL spec and
    // can render differently on some GPUs.
    acc += vec3(0.4, 0.2, 0.05) *
           (1.0 - smoothstep(vec3(0.0), vec3(0.05, 0.08, 0.2) * i, vec3(distance(uv, p))));
  }

  float lum = dot(acc, vec3(0.3, 0.4, 0.3));

#if INK_MODE == 1
  float a = 1.0 - exp(-lum * uStrength);
  gl_FragColor = vec4(uInk * a, a);                 // premultiplied alpha
#else
  // Each channel absorbs its complement: the tight red glow stays warm,
  // the wide blue haze reads as cool.
  vec3 col = exp(-mix(acc.bgr, vec3(lum), uSoften) * uStrength);
  float paper = min(min(col.r, col.g), col.b);
  gl_FragColor = vec4(col - paper, 1.0 - paper);    // premultiplied; equals col over white
#endif
}
`;
}
