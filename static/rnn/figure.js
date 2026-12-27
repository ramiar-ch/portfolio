// @ts-check
import { createOrbit } from '../orbit/orbit.js';
import { SETTINGS, writeOrbit } from './field.js';

const figure = /** @type {HTMLElement} */ (document.querySelector('.rnn-figure'));
const canvas = /** @type {HTMLCanvasElement} */ (figure.querySelector('canvas'));

const attractor = createOrbit(canvas, {
  writeOrbit,
  centre: SETTINGS.centre,
  halfHeight: SETTINGS.span / SETTINGS.fill / 2,
  // Orange dots, turning purple where they pile up into lines.
  ink: 'mix(vec3(255, 89, 0), vec3(128, 0, 128), smoothstep(0.5, 2.5, trail.r)) / 255.0',
});

if (!attractor) figure.hidden = true;
else if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { attractor });
