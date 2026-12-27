// @ts-check
import { createNeuron } from './neuron.js';

const figure = /** @type {HTMLElement} */ (document.querySelector('.attractor-figure'));
const canvas = /** @type {HTMLCanvasElement} */ (figure.querySelector('canvas'));

canvas.style.transition = 'none'; // the dots build up from blank, so a fade-in would hide the start
const attractor = createNeuron(canvas);

if (!attractor) figure.hidden = true;
else if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { attractor });
