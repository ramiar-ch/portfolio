import { escapeHtml, renderMarkdown, safeHref } from './markdown.ts';
import type { Content, Link } from './schema.ts';

export interface Writeup {
  id: string;
  source: string;
}

export interface PageOptions {
  content: Content;
  writeups: readonly Writeup[];
  siteUrl: string;
  base: string;
  themeVariables: Record<string, string>;
  themeColor: string;
}

export const HEAD_MARKER = '<!--content:head-->';
export const BODY_MARKER = '<!--content:body-->';
export const THEME_MARKER = '/*theme:variables*/';
export const IMAGE_SIZE = { width: 1200, height: 630 } as const;

const text = escapeHtml;

export function writeupAnchor(id: string): string {
  return `writeup-${id}`;
}

function anchor({ label, href }: Link): string {
  const url = safeHref(href);
  return url === undefined ? text(label) : `<a href="${text(url)}">${text(label)}</a>`;
}

function bare(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

function section(id: string, title: string, body: string): string {
  return `<section id="${id}" aria-labelledby="${id}-heading" tabindex="-1">\n<h2 id="${id}-heading">${text(title)}</h2>\n${body}\n</section>`;
}

function about({ name, tagline, bio }: Content): string {
  return `<section id="about" aria-labelledby="about-heading" tabindex="-1">
  <header class="masthead">
    <div class="signature">
      <svg aria-hidden="true" viewBox="0 0 44 30" width="44" height="30" fill="none" stroke="currentColor">
        <path d="M1 15h42M22 1v28" opacity=".45"/>
        <path d="M2 15C9 -1 15 -1 22 15S35 31 42 15" stroke="var(--accent)" stroke-width="2.2"/>
      </svg>
      <h1>${text(name)}</h1>
    </div>
    <nav aria-label="Main">
      <a href="#about">About</a>
      <a href="#projects">Projects</a>
    </nav>
  </header>
  <div class="intro">
    <h2 id="about-heading">About</h2>
    <p class="tagline" hidden>${text(tagline)}</p>
    <div class="name-banner" aria-hidden="true"></div>
    <div class="bio">${bio.map((paragraph) => `<p>${text(paragraph)}</p>`).join(' ')}</div>
  </div>
  <figure class="animation" hidden>
    <div class="plot"><canvas id="stage" aria-hidden="true"></canvas></div>
    <figcaption>
      <div class="caption">
        <span class="figure-number"></span>
        <strong class="scene-title"></strong>
        <p><span class="scene-description"></span> <a class="scene-writeup" hidden>Full write-up</a></p>
      </div>
      <div class="controls">
        <button type="button" class="playback"></button>
        <button type="button" class="next" aria-label="Next animation">Next</button>
      </div>
      <span role="status" class="visually-hidden"></span>
    </figcaption>
  </figure>
</section>`;
}

export function renderContent(content: Content, writeups: readonly Writeup[]): string {
  const { contact } = content;
  const projects = content.projects.map(
    (project) =>
      `<article class="entry">\n<h3>${text(project.title)}</h3>\n<p class="entry-meta">${project.year}</p>\n<p>${text(project.summary)}</p>` +
      (project.tags.length > 0
        ? `\n<ul class="tags" aria-label="Tags">${project.tags.map((tag) => `<li>${text(tag)}</li>`).join('')}</ul>`
        : '') +
      (project.links.length > 0
        ? `\n<ul class="links">${project.links.map((link) => `<li>${anchor(link)}</li>`).join('')}</ul>`
        : '') +
      '\n</article>',
  );
  const experience = content.experience.map(
    (entry) =>
      `<article class="entry">\n<h3>${text(entry.role)}</h3>\n<p class="entry-meta">${text(entry.organisation)} · ${text(entry.dates)}</p>\n<p>${text(entry.summary)}</p>\n</article>`,
  );
  const links: [string, Link][] = [
    ['Email', { label: contact.email, href: `mailto:${contact.email}` }],
    ['GitHub', { label: bare(contact.github), href: contact.github }],
    ['LinkedIn', { label: bare(contact.linkedin), href: contact.linkedin }],
    ['CV', { label: contact.cv, href: contact.cv }],
  ];
  const articles = writeups.map(
    ({ id, source }) =>
      `<article id="${text(writeupAnchor(id))}" class="writeup" tabindex="-1">\n${renderMarkdown(source, { headingOffset: 2 })}\n</article>`,
  );

  const sections = [
    about(content),
    section('projects', 'Projects', projects.join('\n')),
    section('experience', 'Experience', experience.join('\n')),
    section(
      'contact',
      'Contact',
      `<ul class="contact">${links.map(([label, link]) => `<li>${label}: ${anchor(link)}</li>`).join('')}</ul>`,
    ),
  ];
  if (articles.length > 0) sections.push(section('writeups', 'Maths write-ups', articles.join('\n')));
  return `<main id="content" class="content">\n${sections.join('\n')}\n</main>`;
}

export function faviconHref(background: string, stroke: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${background}"/>` +
    `<path d="M4 16c4-12 8-12 12 0s8 12 12 0" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function renderHead({ content, siteUrl, base, themeColor, themeVariables }: PageOptions): string {
  const { site } = content;
  const pageUrl = new URL(base, siteUrl).href;
  const image = new URL(site.image, pageUrl).href;
  const meta = (key: 'name' | 'property', name: string, value: string): string =>
    `<meta ${key}="${name}" content="${text(value)}" />`;
  return [
    `<title>${text(site.title)}</title>`,
    meta('name', 'description', site.description),
    meta('name', 'theme-color', themeColor),
    `<link rel="icon" href="${text(faviconHref(themeColor, themeVariables['--accent'] ?? themeColor))}" />`,
    `<link rel="canonical" href="${text(pageUrl)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:title', site.title),
    meta('property', 'og:description', site.description),
    meta('property', 'og:url', pageUrl),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', String(IMAGE_SIZE.width)),
    meta('property', 'og:image:height', String(IMAGE_SIZE.height)),
    meta('property', 'og:image:alt', site.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
  ].join('\n    ');
}

export function applyContent(html: string, options: PageOptions): string {
  const markers = [HEAD_MARKER, BODY_MARKER, THEME_MARKER];
  if (!markers.some((marker) => html.includes(marker))) return html;
  for (const marker of markers) {
    if (!html.includes(marker)) throw new Error(`index.html is missing ${marker}`);
  }
  const variables = Object.entries(options.themeVariables)
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ');
  return html
    .replace(HEAD_MARKER, () => renderHead(options))
    .replace(BODY_MARKER, () => renderContent(options.content, options.writeups))
    .replace(THEME_MARKER, () => variables);
}
