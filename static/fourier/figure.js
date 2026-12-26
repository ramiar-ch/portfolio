// @ts-check
import { curvePath } from './fourier.js';

const figure = /** @type {HTMLElement} */ (document.querySelector('.fourier-figure'));
const curve = /** @type {SVGPathElement} */ (figure.querySelector('.sum'));
const slider = /** @type {HTMLInputElement} */ (figure.querySelector('input'));
const output = /** @type {HTMLOutputElement} */ (figure.querySelector('output'));

function draw() {
  output.value = slider.value;
  curve.setAttribute('d', curvePath(slider.valueAsNumber, { width: 500, height: 220, amplitude: 70 }));
}

slider.addEventListener('input', draw);
draw();
