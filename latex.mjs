import katex from 'katex';

const entities = { '&lt;': '<', '&gt;': '>', '&amp;': '&' };

const toMathml = (source, displayMode) =>
  katex.renderToString(source.replace(/&(?:lt|gt|amp);/g, (entity) => entities[entity]).trim(), {
    displayMode,
    output: 'mathml',
  });

export const renderLatex = (html) =>
  html.replace(/\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g, (_, display, inline) =>
    display === undefined ? toMathml(inline, false) : `<span class="equation">${toMathml(display, true)}</span>`);
