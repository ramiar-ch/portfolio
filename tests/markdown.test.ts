import { describe, expect, it } from 'vitest';
import { escapeHtml, markdownTitle, renderInline, renderMarkdown, safeHref } from '../src/content/markdown';

describe('renderMarkdown', () => {
  it('renders headings, paragraphs and joins wrapped lines', () => {
    expect(renderMarkdown('# Title\n\nFirst line\nsecond line.\n\n## Part')).toBe(
      '<h1>Title</h1>\n<p>First line second line.</p>\n<h2>Part</h2>',
    );
  });

  it('shifts heading levels by the offset and stops at h6', () => {
    expect(renderMarkdown('# A\n## B', { headingOffset: 2 })).toBe('<h3>A</h3>\n<h4>B</h4>');
    expect(renderMarkdown('##### A', { headingOffset: 4 })).toBe('<h6>A</h6>');
  });

  it('keeps code blocks verbatim, including spacing, markup and markdown characters', () => {
    const source = 'Before\n```\nc_k = (1/N) * sum\n      z_n * e^(-2 pi i k n / N)\n\n<b> & **x**\n```\nAfter';
    expect(renderMarkdown(source)).toBe(
      '<p>Before</p>\n<pre><code>c_k = (1/N) * sum\n      z_n * e^(-2 pi i k n / N)\n\n&lt;b&gt; &amp; **x**</code></pre>\n<p>After</p>',
    );
  });

  it('renders bulleted and numbered lists', () => {
    expect(renderMarkdown('- one\n- two\n\n1. first\n2. second')).toBe(
      '<ul><li>one</li><li>two</li></ul>\n<ol><li>first</li><li>second</li></ol>',
    );
  });

  it('survives an unclosed code block and empty input', () => {
    expect(renderMarkdown('```\nx = 1')).toBe('<pre><code>x = 1</code></pre>');
    expect(renderMarkdown('')).toBe('');
  });
});

describe('renderInline', () => {
  it('renders emphasis, code and links', () => {
    expect(renderInline('**bold** and *italic* and `a*b*c`')).toBe(
      '<strong>bold</strong> and <em>italic</em> and <code>a*b*c</code>',
    );
    expect(renderInline('see [the paper](https://example.com/a?b=1&c=2)')).toBe(
      'see <a href="https://example.com/a?b=1&amp;c=2">the paper</a>',
    );
  });

  it('escapes HTML everywhere', () => {
    expect(renderInline('<script>alert("x")</script> & `<i>`')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; <code>&lt;i&gt;</code>',
    );
    expect(escapeHtml(`<a href='x'>`)).toBe('&lt;a href=&#39;x&#39;&gt;');
  });

  it('refuses links with unsafe schemes', () => {
    expect(renderInline('[x](javascript:alert(1))')).not.toContain('<a');
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,x')).toBeUndefined();
    expect(safeHref('https://example.com')).toBe('https://example.com');
    expect(safeHref('mailto:a@example.com')).toBe('mailto:a@example.com');
    expect(safeHref('cv.pdf')).toBe('cv.pdf');
  });
});

describe('markdownTitle', () => {
  it('finds the first top-level heading', () => {
    expect(markdownTitle('intro\n\n# Lorenz attractor\n\n# Other')).toBe('Lorenz attractor');
    expect(markdownTitle('## Not a title')).toBeUndefined();
  });
});
