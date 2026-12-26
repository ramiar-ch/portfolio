// @ts-check
import { createAttractor } from './attractor.js';

const figure = /** @type {HTMLElement} */ (document.querySelector('.attractor-figure'));
const canvas = /** @type {HTMLCanvasElement} */ (figure.querySelector('canvas'));

const attractor = createAttractor(canvas, { mode: 'colour', startTime: 3.5 });

if (!attractor) figure.hidden = true;
else if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { attractor });
