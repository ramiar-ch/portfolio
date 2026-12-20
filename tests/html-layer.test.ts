import { describe, expect, it } from 'vitest';
import { content } from '../content/content';
import indexHtml from '../index.html?raw';
import {
  applyContent,
  BODY_MARKER,
  faviconHref,
  HEAD_MARKER,
  renderContent,
  THEME_MARKER,
  writeupAnchor,
  type PageOptions,
  type Writeup,
} from '../src/content/html';
import { escapeHtml, markdownTitle } from '../src/content/markdown';
import { validateContent, type Content } from '../src/content/schema';
import { themeVariables } from '../src/core/theme';
import { scenes } from '../src/scenes/registry';

const sources = import.meta.glob<string>('../content/writeups/*.md', { query: '?raw', import: 'default', eager: true });
const writeups: Writeup[] = Object.entries(sources)
  .map(([path, source]) => ({ id: path.slice(path.lastIndexOf('/') + 1, -3), source }))
  .sort((a, b) => a.id.localeCompare(b.id));

const options: PageOptions = {
  content,
  writeups,
  siteUrl: 'https://ramiar-ch.github.io',
  base: '/portfolio/',
  themeVariables: themeVariables(),
  themeColor: '#F5EFE0',
};
const page = applyContent(indexHtml, options);

describe('maths write-ups', () => {
  it('has one for each of the three showcases, each matching a registered scene', () => {
    expect(writeups.map((writeup) => writeup.id)).toEqual(['epicycles', 'galton', 'lorenz']);
    const ids = scenes.map((create) => create().id);
    for (const { id } of writeups) expect(ids).toContain(id);
  });

  it('is 150 to 300 words with a title, a key equation and an interesting fact', () => {
    for (const { id, source } of writeups) {
      const words = source.split(/\s+/).filter((word) => word !== '').length;
      expect(words, id).toBeGreaterThanOrEqual(150);
      expect(words, id).toBeLessThanOrEqual(300);
      expect(markdownTitle(source), id).toBeTruthy();
      expect(source, id).toContain('```');
      expect(source, id).toContain('interesting fact');
    }
  });

  it('keeps equation lines short enough for a phone', () => {
    for (const { id, source } of writeups) {
      const blocks = source.split('```').filter((_, i) => i % 2 === 1);
      for (const line of blocks.flatMap((block) => block.split('\n'))) expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(36);
    }
  });
});

describe('plain-HTML content layer', () => {
  it('fills every marker in the real index.html', () => {
    for (const marker of [HEAD_MARKER, BODY_MARKER, THEME_MARKER]) {
      expect(indexHtml).toContain(marker);
      expect(page).not.toContain(marker);
    }
    expect(page.indexOf('<main id="content"')).toBeGreaterThan(page.indexOf('<body>'));
    expect(page.indexOf('</main>')).toBeLessThan(page.indexOf('</body>'));
  });

  it('contains the bio, projects, experience and links as text', () => {
    const expected = [
      content.name,
      content.tagline,
      ...content.bio,
      ...content.projects.flatMap((project) => [
        project.title, project.description, ...project.tags,
        `href="${escapeHtml(project.repoUrl)}"`, `href="${escapeHtml(project.liveUrl)}"`,
      ]),
      ...content.experience.flatMap((entry) => [entry.role, entry.organisation, entry.dates, entry.summary]),
      `href="mailto:${content.contact.email}"`,
      `href="${content.contact.github}"`,
      `href="${content.contact.linkedin}"`,
    ];
    for (const value of expected) expect(page).toContain(value.startsWith('href=') ? value : escapeHtml(value));
    expect(page).not.toMatch(/\bCV\b|cv\.pdf/);
  });

  it('renders project previews as literal text and keeps projects without demos usable', () => {
    const first = content.projects[0]!;
    const other = { ...first, id: 'another', title: 'Another project', demo: undefined };
    const data = { ...content, projects: [first, other] };
    expect(validateContent(data)).toEqual([]);
    const body = renderContent(data, []);
    expect(body).toContain(escapeHtml(first.demo!.previewAscii));
    expect(body).not.toContain('<iframe');
    expect(body.match(/Run demo/g)).toHaveLength(1);
    const card = body.slice(body.indexOf('id="project-another"')).split('</article>')[0]!;
    expect(card).toContain(other.title);
    expect(card).toContain('Demo coming soon');
    expect(card).not.toContain('data-demo-src');
    expect(card).toContain(`href="${other.repoUrl}"`);
    expect(card).toContain(`href="${other.liveUrl}"`);
  });

  it('lands on a labelled About section with real navigation, bio and a decorative canvas', () => {
    const about = page.slice(page.indexOf('<section id="about"'), page.indexOf('</section>'));
    expect(page.indexOf('<section id="about"')).toBeLessThan(page.indexOf('<section id="projects"'));
    expect(about).toContain('href="#about"');
    expect(about).toContain('href="#projects"');
    expect(about).toContain(`<h1>${content.name}</h1>`);
    for (const paragraph of content.bio) expect(about).toContain(escapeHtml(paragraph));
    expect(about).toContain('<canvas id="stage" aria-hidden="true">');
    expect(about).toContain('<figcaption>');
    expect(page).not.toMatch(/role="application"|<input|scene-menu|content-toggle/);
  });

  it('contains every write-up in full under its own anchor', () => {
    for (const { id, source } of writeups) {
      expect(page).toContain(`<article id="${writeupAnchor(id)}"`);
      expect(page).toContain(`<h3>${escapeHtml(markdownTitle(source) ?? '')}</h3>`);
      const prose = source.split('```').filter((_, i) => i % 2 === 0).join(' ');
      const sentence = prose.split('\n').find((line) => line.length > 80 && !/[*`[]/.test(line)) ?? '';
      expect(sentence, id).not.toBe('');
      expect(page).toContain(escapeHtml(sentence.trim()));
      const equation = source.split('```')[1]?.trim().split('\n')[0] ?? '';
      expect(page).toContain(escapeHtml(equation));
    }
  });

  it('uses semantic elements with one h1 and labelled sections', () => {
    const body = renderContent(content, writeups);
    expect(body.match(/<h1>/g)).toHaveLength(1);
    expect(body).toContain(`<h1>${content.name}</h1>`);
    for (const id of ['about', 'projects', 'experience', 'contact', 'writeups']) {
      expect(body).toContain(`<section id="${id}" aria-labelledby="${id}-heading"`);
      expect(body).toContain(`<h2 id="${id}-heading">`);
    }
    expect(body.match(/<article class="project" /g)).toHaveLength(content.projects.length);
    expect(body.match(/<article class="entry">/g)).toHaveLength(content.experience.length);
    expect(body).not.toMatch(/<h[56]/);
  });

  it('writes the title, description and Open Graph tags with absolute URLs', () => {
    const { site } = content;
    expect(page).toContain(`<title>${escapeHtml(site.title)}</title>`);
    expect(page).toContain(`<meta name="description" content="${escapeHtml(site.description)}" />`);
    expect(page).toContain(`<meta property="og:title" content="${escapeHtml(site.title)}" />`);
    expect(page).toContain(`<meta property="og:description" content="${escapeHtml(site.description)}" />`);
    expect(page).toContain('<meta property="og:url" content="https://ramiar-ch.github.io/portfolio/" />');
    expect(page).toContain('<meta property="og:image" content="https://ramiar-ch.github.io/portfolio/og.png" />');
    expect(page).toContain(`<meta property="og:image:alt" content="${escapeHtml(site.imageAlt)}" />`);
    expect(page).toContain('<link rel="canonical" href="https://ramiar-ch.github.io/portfolio/" />');
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(page.match(/<title>/g)).toHaveLength(1);
  });

  it('inlines a favicon in the theme colours, so no icon request can fail', () => {
    const accent = themeVariables()['--accent'] ?? '';
    const href = faviconHref(options.themeColor, accent);
    expect(page).toContain(`<link rel="icon" href="${escapeHtml(href)}" />`);
    const svg = decodeURIComponent(href.slice(href.indexOf(',') + 1));
    expect(href.startsWith('data:image/svg+xml,')).toBe(true);
    expect(svg).toContain(`fill="${options.themeColor}"`);
    expect(svg).toContain(`stroke="${accent}"`);
  });

  it('follows the base path and site URL, so a custom domain is a config change', () => {
    const custom = applyContent(indexHtml, { ...options, siteUrl: 'https://example.org', base: '/' });
    expect(custom).toContain('<meta property="og:url" content="https://example.org/" />');
    expect(custom).toContain('<meta property="og:image" content="https://example.org/og.png" />');
  });

  it('defines the theme variables before any script runs', () => {
    for (const [name, value] of Object.entries(themeVariables())) expect(page).toContain(`${name}: ${value};`);
    expect(page.indexOf('--bg:')).toBeLessThan(page.indexOf('<script'));
  });

  it('escapes content and drops unsafe links', () => {
    const hostile: Content = {
      ...content,
      name: '<img src=x onerror=alert(1)>',
      bio: ['a & b < c'],
      projects: [
        {
          ...content.projects[0]!,
          id: 'a"><script>',
          title: '"quoted"',
          description: '<script>bad</script>',
          tags: ['<t>'],
          repoUrl: 'javascript:alert(1)',
          liveUrl: 'javascript:alert(1)',
          demo: { type: 'iframe', src: 'javascript:alert(1)', previewAscii: 'x' },
        },
        {
          ...content.projects[0]!,
          demo: { type: 'iframe', src: 'https://example.org', previewAscii: '</pre><img src=x>' },
        },
      ],
    };
    const body = renderContent(hostile, [{ id: 'x"><script>', source: '# <script>alert(1)</script>' }]);
    expect(body).not.toContain('<img');
    expect(body).not.toContain('<script');
    expect(body).not.toContain('javascript:');
    expect(body).toContain('&lt;/pre&gt;&lt;img src=x&gt;');
    expect(body).toContain('a &amp; b &lt; c');
    expect(body).toContain('&quot;quoted&quot;');
  });

  it('leaves other HTML pages alone and rejects a half-marked page', () => {
    const other = '<!doctype html><title>Phase 0 mockups</title>';
    expect(applyContent(other, options)).toBe(other);
    expect(() => applyContent(`<head>${HEAD_MARKER}</head>`, options)).toThrow(/missing/);
  });

  it('omits the write-ups section when there are none', () => {
    expect(renderContent(content, [])).not.toContain('id="writeups"');
  });
});
