# ASCII maths portfolio

[Ramiar Chowdhury's one-page portfolio](https://ramiar-ch.github.io/portfolio/)
uses TypeScript, Vite and the DOM. The interactive
[ASCII Grapher](https://github.com/ramiar-ch/ascii-grapher) lives in its own
repository. Only its frozen preset engine is part of this site.

[About](https://ramiar-ch.github.io/portfolio/#about) opens with a centred
figlet banner and bio. Five expression presets and three simulations rotate
every 12 seconds. Pause freezes both motion and rotation; Next keeps the
current play/pause state. With reduced motion, each scene starts on a still
frame until you choose Play.

[Projects](https://ramiar-ch.github.io/portfolio/#projects) shows a static
ASCII preview until you choose **Run demo**.
Only one demo runs at a time. Scrolling the card out of view pauses it,
and **Close demo** removes the iframe and restores the preview.

See [SPEC.md](SPEC.md) for the redesign and the original build history.

## Setup

Requires Node 24 (see `.nvmrc`).

```sh
npm ci
npm run dev
```

The dev server prints its URL; the site is served under `/portfolio/`.
Use `http://localhost` with the printed port for the live demo. The hosted
grapher accepts parent messages from `localhost` but not `127.0.0.1`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, strict mode, no output |
| `npm test` | Vitest unit tests |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test:e2e` | Test the built site with a local demo fixture and axe |
| `npm run test:smoke` | Test the built site with the real hosted demo in Chromium |

## Checks and deployment

Install the test browsers after `npm ci` and after Playwright upgrades. On
Linux, add `--with-deps` if the browser system libraries are missing.

```sh
npx playwright install --only-shell chromium firefox webkit
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright starts and stops Vite preview on `localhost:4173`; leave that
port free. Rebuild after source changes. The suite covers Chromium, Firefox,
WebKit, an emulated iPhone 13 and an emulated Pixel 5. It intercepts demo
requests before navigation, checks that none occur before **Run demo**, and
serves `e2e/fixtures/demo.html` at the demo URL. The fixture sends
`grapher:ready` and records theme and playback messages. Axe checks the
landing page and the open demo. Vitest uses happy-dom for card lifecycle,
message validation and the eight-second timeout, without network access.

The [Pages workflow](.github/workflows/deploy.yml) runs the five checks in
order on pull requests and `main`. Only a passing main build can deploy its
tested `dist/` to GitHub Pages. The independent `live-embed` job runs
`npm run test:smoke`; outages on the external site do not block deployment.

### Landing screenshots

Only CI compares the reduced-motion view against the five Linux baselines in
`e2e/screenshots/`. Local runs still check that the canvas stays still. For
an intentional change, review the `browser-results` artifact from the failed
check. Compare the actual images and diffs under `test-results/`, then put
only the approved CI captures in `e2e/screenshots/landing-<project>.png`.
Commit the changes and let CI compare again. Do not regenerate baselines on
a developer machine.

### Performance

Add `?debug` to the URL to show the frame rate, the time spent per frame and
the grid size on the bottom row.

## Editing content

All copy lives in `content/`. Nothing in `src/` needs to change.

| To change | Edit |
| --- | --- |
| Name, tagline, bio | `content/content.ts` |
| Animation titles and captions (up to two sentences) | `animations` in `content/content.ts` |
| Projects | the `projects` array in `content/projects.ts` |
| Experience | the `experience` array in `content/content.ts` |
| Email, GitHub, LinkedIn | `contact` in `content/content.ts` |
| Page title, description, link preview | `site` in `content/content.ts` |
| CV | replace `public/cv.pdf` |
| Link preview image | replace `public/og.png` (1200 x 630) |
| A maths write-up | `content/writeups/<scene-id>.md` |

The page runs About, Projects, Experience, Maths write-ups and Contact, in
that order. The top navigation links to About and Projects only.

`content.ts` is typed, and `npm test` checks it against its schema, so a
missing or misspelt field fails before it reaches the site.

Write-ups are Markdown: headings, paragraphs, lists, links, inline code and
fenced code blocks. Put equations in fenced blocks and keep each line to 36
characters so it fits a phone.

At build time the content plugin in `vite.config.ts` renders `content.ts` and
the write-ups into real HTML inside `index.html`, so search engines and link
previews can read the page without running any script. It also builds the name
banner with figlet.

## Adding a project

Append a record to `content/projects.ts` with a unique `id`, `title`,
`description` (at most two sentences), `tags`, `repoUrl` and `liveUrl`.
Omit `demo` to show "Demo coming soon" alongside both links.

For a live demo, add `demo: { type: 'iframe', src, previewAscii }`. Use the
embed URL for `src` and a multiline text drawing for `previewAscii`. The
portfolio adds the current theme to the URL and sends `grapher:theme`
when the frame posts `grapher:ready`. Demos must use this message protocol,
including `grapher:pause` and `grapher:resume`. If the frame doesn't signal
readiness within eight seconds, the card offers a direct link to `liveUrl`.

## Adding or removing a scene

`src/scenes/registry.ts` sets the rotation order. Each scene supplies the
title and short description for its caption.

**Remove a scene:** delete its line (and its import) from `registry.ts`, then
delete its file or folder. Delete `content/writeups/<scene-id>.md` too if it
has one.

**Add an expression preset:** create one file in `src/scenes/presets/` that
exports a `Preset` (expressions, slider values and ranges, view window, and
optionally a `sequence` of expressions revealed over time). Then add one line
to `registry.ts`:

```ts
presetAnimation(myPreset),
```

`travelling-wave.ts` is the smallest example; `taylor-sin.ts` shows a
sequence.

**Add a bespoke showcase:** create a folder in `src/scenes/showcases/` whose
`index.ts` exports a function returning a `Scene` (`src/scenes/scene.ts`):

```ts
export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly duration?: number;
  readonly stillTime?: number;
  init(): void;
  update(t: number, dt: number): void;
  draw(grid: Grid): void;
  dispose(): void;
}
```

Then add one line to `registry.ts`:

```ts
createMyScene,
```

A scene only ever writes characters into the `Grid` it is given; it never
touches the canvas or the DOM. Set `duration` to fit a longer simulation
into one 12-second turn. Preset sequences use their full period automatically.
`stillTime` is the moment, in seconds, shown as the static frame when the
visitor prefers reduced motion. To give the scene a write-up, add
`content/writeups/<id>.md` with the same `id`; the write-up link appears on
its own.

## Architecture

Every frame follows the same path. Scenes draw characters into one shared
grid, and the renderer is the only code that knows about `<canvas>`:

```
+--------------------+       +--------------------+       +--------------------+
| core/loop.ts       |       | core/adaptive.ts   |       | core/runner.ts     |
| rAF, t, dt, FPS    | ----> | picks grid columns | ----> | active Scene       |
+--------------------+       +--------------------+       +--------------------+
                                                                     |
                                           update(t, dt), draw(grid) |
                                                                     v
+--------------------+       +--------------------+       +--------------------+
| <canvas>           |       | render/            |       | core/grid.ts       |
| pixels             | <---- | canvas-renderer.ts | <---- | chars + styles     |
+--------------------+       +--------------------+       +--------------------+
```

The registry pairs each expression preset with the frozen grapher engine,
which uses `src/math/`. The three showcases bring their own maths:

```
                          +----------------------+
                          | scenes/registry.ts   |
                          | one line per scene   |
                          +----------------------+
                                      |
            +-------------------------+-------------------------+
            |                         |                         |
            v                         v                         v
+----------------------+  +----------------------+  +----------------------+
| scenes/grapher/      |  | scenes/presets/      |  | scenes/showcases/    |
| preset engine        |  | expressions as data  |  | bespoke simulations  |
+----------------------+  +----------------------+  +----------------------+
            |                         |
            +------------+------------+
                         |
                         v
+----------------+   +---------------+   +-----------------+   +---------------+
| math/lexer.ts  |   | parser.ts     |   | compile.ts      |   | plot.ts       |
| text -> tokens | > | tokens -> AST | > | AST -> function | > | curve -> grid |
+----------------+   +---------------+   +-----------------+   +---------------+
```

Content is turned into HTML at build time:

```
+-----------------------+     +----------------+     +---------------------+
| content/content.ts    |     | vite.config.ts |     | index.html          |
| content/projects.ts   |     |                |     |                     |
| content/writeups/*.md | --> | content plugin | --> | semantic HTML layer |
+-----------------------+     +----------------+     +---------------------+
```

Where things live:

| Path | Role |
| --- | --- |
| `src/main.ts` | Boot, scene switching, the frame callback |
| `src/core/` | Grid, loop, adaptive grid sizing, scene runner, theme |
| `src/render/` | Renderer interface and the canvas implementation |
| `src/math/` | Lexer, parser, compiler, plotting, view and camera |
| `src/scenes/` | Registry, preset engine, presets, showcases |
| `src/ui/` | About layout, animation controls, reduced motion and project demos |
| `src/content/` | Content schema, Markdown and HTML rendering, banner layout |
| `content/` | All copy: `content.ts`, `projects.ts` and the write-ups |
| `tests/` | Vitest suites (Node and happy-dom) |
| `e2e/` | Playwright specs, offline fixture and CI screenshot baselines |

Rules the code keeps to:

- The parser, the maths and the grid are free of DOM code, so they are unit
  tested in Node. Expressions are never passed to `eval` or `new Function`.
- All colours, fonts and character ramps come from `src/core/theme.ts`.
- The renderer redraws only the cells that changed since the last frame, from
  a cache of pre-drawn glyphs. If the frame rate stays under target for about
  two seconds the grid is made coarser, and finer again when there is
  headroom.
- The loop stops while About is offscreen or the tab is hidden. Returning
  continues from the same frame without undoing a manual pause.

## Moving to a custom domain

In `vite.config.ts`, change `base` from `'/portfolio/'` to `'/'` and `siteUrl`
to the new origin. Add that origin to the grapher's allowed parents before
switching so the demo can send its ready message.
