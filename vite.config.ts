import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import figlet from 'figlet';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { content } from './content/content.ts';
import { stackWords, type BannerArt } from './src/content/banner.ts';
import { applyContent, type Writeup } from './src/content/html.ts';
import { theme, themeVariables } from './src/core/theme.ts';

const base = '/portfolio/';
const siteUrl = 'https://ramiar-ch.github.io';

const writeupsDir = fileURLToPath(new URL('./content/writeups/', import.meta.url));
const BANNER_ID = 'virtual:banner';

function loadWriteups(): Writeup[] {
  return readdirSync(writeupsDir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ id: file.slice(0, -3), source: readFileSync(writeupsDir + file, 'utf8') }));
}

function bannerArt(): BannerArt {
  const render = (text: string): string[] => figlet.textSync(text, { font: theme.fonts.banner }).split('\n');
  const words = content.name.split(/\s+/).filter((word) => word !== '');
  return { name: content.name, variants: [render(words.join(' ')), stackWords(words.map(render))] };
}

function contentPlugin(): Plugin {
  return {
    name: 'portfolio-content',
    resolveId: (id) => (id === BANNER_ID ? `\0${BANNER_ID}` : undefined),
    load: (id) => (id === `\0${BANNER_ID}` ? `export const banner = ${JSON.stringify(bannerArt())};` : undefined),
    configureServer(server) {
      server.watcher.add(writeupsDir);
      server.watcher.on('change', (file) => {
        if (file.startsWith(writeupsDir)) server.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        applyContent(html, {
          content,
          writeups: loadWriteups(),
          siteUrl,
          base,
          themeVariables: themeVariables(),
          themeColor: theme.colors.background,
        }),
    },
  };
}

export default defineConfig({
  base,
  plugins: [contentPlugin()],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
