// @ts-check
import { createNeuron } from './neuron.js';

const figure = /** @type {HTMLElement} */ (document.querySelector('.attractor-figure'));
const canvas = /** @type {HTMLCanvasElement} */ (figure.querySelector('canvas'));

const attractor = createNeuron(canvas);

if (!attractor) figure.hidden = true;
else if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { attractor });
