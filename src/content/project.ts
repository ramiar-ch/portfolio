import { escapeHtml as text } from './markdown.ts';
import { isWebUrl, type Project } from './schema.ts';

function externalLink(url: string, label: string): string {
  if (!isWebUrl(url)) return text(label);
  return `<a href="${text(url)}" target="_blank" rel="noopener noreferrer">${text(label)} &#8599;</a>`;
}

function preview(ascii: string): string {
  const lines = ascii.split('\n');
  const columns = Math.max(1, ...lines.map((line) => line.length));
  return `<pre class="demo-preview" aria-hidden="true" style="--cols:${columns};--rows:${lines.length}">${text(ascii)}</pre>`;
}

export function renderProject({ id, title, description, tags, repoUrl, liveUrl, demo }: Project): string {
  const key = text(id);
  const embed = demo?.type === 'iframe' && isWebUrl(demo.src) ? demo : undefined;
  const tagList = tags.map((tag) => `<li>${text(tag)}</li>`).join('');
  return `<article class="project" id="project-${key}" aria-labelledby="project-${key}-title">
  <div class="project-copy">
    <h3 id="project-${key}-title">${text(title)}</h3>
    <p>${text(description)}</p>
    ${tagList ? `<ul class="tags" aria-label="Technologies">${tagList}</ul>` : ''}
    <div class="project-actions">
      ${embed ? `<button type="button" data-demo-src="${text(embed.src)}" aria-controls="demo-${key}" aria-expanded="false" hidden>Run demo</button>` : ''}
      ${externalLink(repoUrl, 'GitHub')}
      ${externalLink(liveUrl, 'Live site')}
    </div>
  </div>
  ${embed ? `<div class="demo" id="demo-${key}">
    ${preview(embed.previewAscii)}
    <div role="status">
      <p class="demo-loading" hidden>Loading demo...</p>
      <p class="demo-error" hidden>Demo didn't load. ${externalLink(liveUrl, 'Open it directly')}</p>
    </div>
  </div>` : '<p class="demo-pending">Demo coming soon</p>'}
</article>`;
}
