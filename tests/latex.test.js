import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderLatex } from '../latex.mjs';

test('inline and display LaTeX become MathML', () => {
  const html = renderLatex('<p>\\(x^2\\) and \\[ y \\]</p>');
  assert.match(html, /<msup>/);
  assert.match(html, /<span class="equation">.*display="block"/);
  assert.doesNotMatch(html, /\\[([]/);
});

test('HTML entities work inside LaTeX', () => {
  assert.match(renderLatex('\\(a &lt; b\\)'), /<mo>&lt;<\/mo>/);
});

test('HTML without LaTeX is unchanged', () => {
  const html = '<p>$5 (about £4) [Note]</p>';
  assert.equal(renderLatex(html), html);
});

test('invalid LaTeX throws', () => {
  assert.throws(() => renderLatex('\\(\\frac{1}\\)'), /KaTeX/);
});
