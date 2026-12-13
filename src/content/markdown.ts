export interface MarkdownOptions {
  headingOffset?: number;
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeHref(href: string): string | undefined {
  const url = href.trim();
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  if (scheme !== undefined && !['http', 'https', 'mailto'].includes(scheme)) return undefined;
  return url;
}

function emphasis(text: string): string {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, href: string) => {
      const url = safeHref(href.replaceAll('&amp;', '&'));
      return url === undefined ? match : `<a href="${escapeHtml(url)}">${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export function renderInline(text: string): string {
  return text
    .split(/(`[^`]+`)/)
    .map((part) =>
      part.length > 2 && part.startsWith('`') && part.endsWith('`')
        ? `<code>${escapeHtml(part.slice(1, -1))}</code>`
        : emphasis(part),
    )
    .join('');
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^[-*]\s+(.*)$/;
const NUMBERED = /^\d+\.\s+(.*)$/;
const FENCE = /^```/;

export function markdownTitle(source: string): string | undefined {
  for (const line of source.split('\n')) {
    const match = /^#\s+(.*)$/.exec(line.trim());
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

export function renderMarkdown(source: string, options: MarkdownOptions = {}): string {
  const offset = options.headingOffset ?? 0;
  const lines = source.replaceAll('\r\n', '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  const collect = (pattern: RegExp): string[] => {
    const items: string[] = [];
    for (let match = pattern.exec(lines[i]?.trim() ?? ''); match; match = pattern.exec(lines[i]?.trim() ?? '')) {
      items.push(`<li>${renderInline(match[1] ?? '')}</li>`);
      i++;
    }
    return items;
  };

  while (i < lines.length) {
    const line = (lines[i] ?? '').trim();
    const heading = HEADING.exec(line);
    if (line === '') {
      i++;
    } else if (FENCE.test(line)) {
      const code: string[] = [];
      for (i++; i < lines.length && !FENCE.test((lines[i] ?? '').trim()); i++) code.push(lines[i] ?? '');
      i++;
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (heading) {
      const level = Math.min(6, (heading[1] ?? '#').length + offset);
      out.push(`<h${level}>${renderInline(heading[2] ?? '')}</h${level}>`);
      i++;
    } else if (BULLET.test(line)) {
      out.push(`<ul>${collect(BULLET).join('')}</ul>`);
    } else if (NUMBERED.test(line)) {
      out.push(`<ol>${collect(NUMBERED).join('')}</ol>`);
    } else {
      const text: string[] = [];
      for (; i < lines.length; i++) {
        const next = (lines[i] ?? '').trim();
        if (next === '' || FENCE.test(next) || HEADING.test(next) || BULLET.test(next) || NUMBERED.test(next)) break;
        text.push(next);
      }
      out.push(`<p>${renderInline(text.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}
