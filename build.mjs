import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { renderLatex } from './latex.mjs';
import { layout } from './layout.mjs';
import { menu } from './site.mjs';

const root = import.meta.dirname;
const pages = [{ ...menu.find((p) => p.slug === 'about'), slug: 'index', source: 'about' }, ...menu];
const types = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const render = async ({ slug, source = slug, label, head }) =>
  layout(label, renderLatex(await readFile(join(root, 'pages', `${source}.html`), 'utf8')), head);

async function build() {
  const dist = join(root, 'dist');
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist);
  await cp(join(root, 'static'), join(dist, 'static'), { recursive: true });
  await Promise.all(pages.map(async (page) => writeFile(join(dist, `${page.slug}.html`), await render(page))));
  console.log(`Built ${pages.length} pages into dist/`);
}

function serve() {
  const port = Number(process.env.PORT ?? 3000);
  createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname.startsWith('/static/')) {
        const file = await readFile(join(root, decodeURIComponent(pathname)));
        const headers = {
          'Content-Type': types[extname(pathname)] ?? 'application/octet-stream',
          'Accept-Ranges': 'bytes',
        };
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
        if (range) {
          const start = Number(range[1]);
          const end = Math.min(range[2] ? Number(range[2]) : file.length - 1, file.length - 1);
          return res
            .writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${file.length}` })
            .end(file.subarray(start, end + 1));
        }
        return res.writeHead(200, headers).end(file);
      }
      const slug = pathname.slice(1).replace(/\.html$/, '') || 'index';
      const page = pages.find((p) => p.slug === slug);
      if (!page) return res.writeHead(404).end('Not found');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await render(page));
    } catch (error) {
      if (error.code !== 'ENOENT') console.error(error);
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end(error.message);
    }
  }).listen(port, 'localhost', () => console.log(`http://localhost:${port}`));
}

if (process.argv.includes('--serve')) serve();
else await build();
