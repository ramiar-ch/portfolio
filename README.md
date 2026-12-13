# ASCII maths portfolio

A personal portfolio drawn entirely in text characters: a Desmos-style grapher,
five expression presets, three bespoke simulations (Fourier epicycles, the
Lorenz attractor, a Galton board) and the portfolio content itself.

Live site: <https://ramiar-ch.github.io/portfolio/>

`SPEC.md` is the build spec and the source of truth for every decision.

## Setup

Requires Node 24 (see `.nvmrc`).

```
npm ci
npm run dev
```

The dev server prints its URL; the site is served under `/portfolio/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, strict mode, no output |
| `npm test` | Vitest unit tests |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

All of lint, typecheck, test and build must pass before a pull request. The
GitHub Actions workflow in `.github/workflows/deploy.yml` runs the same four
on every pull request, and deploys `dist/` to GitHub Pages on every push to
`main`.

Add `?debug` to the URL to show the frame rate, the time spent per frame and
the grid size on the bottom row.

## Editing content

All copy lives in `content/`. Nothing in `src/` needs to change.

| To change | Edit |
| --- | --- |
| Name, tagline, bio | `content/content.ts` |
| Projects | the `projects` array in `content/content.ts` |
| Experience | the `experience` array in `content/content.ts` |
| Email, GitHub, LinkedIn | `contact` in `content/content.ts` |
| Page title, description, link preview | `site` in `content/content.ts` |
| CV | replace `public/cv.pdf` |
| Link preview image | replace `public/og.png` (1200 x 630) |
| A maths write-up | `content/writeups/<scene-id>.md` |

`content.ts` is typed, and `npm test` checks it against its schema, so a
missing or misspelt field fails before it reaches the site.

Write-ups are Markdown: headings, paragraphs, lists, links, inline code and
fenced code blocks. Put equations in fenced blocks and keep each line to 36
characters so it fits a phone.

At build time the content plugin in `vite.config.ts` renders `content.ts` and
the write-ups into real HTML inside `index.html`, so search engines and link
previews can read the page without running any script. It also builds the name
banner with figlet.

## Adding or removing a scene

`src/scenes/registry.ts` is the single list of scenes. The menu, the write-up
buttons and the screen-reader descriptions all follow from it.

**Remove a scene:** delete its line (and its import) from `registry.ts`, then
delete its file or folder. Delete `content/writeups/<scene-id>.md` too if it
has one.

**Add an expression preset:** create one file in `src/scenes/presets/` that
exports a `Preset` (expressions, slider values and ranges, view window, and
optionally a `sequence` of expressions revealed over time). Then add one line
to `registry.ts`:

```ts
presetScene(myPreset),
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
touches the canvas or the DOM. `description` is read out to screen readers.
`stillTime` is the moment, in seconds, shown as the static frame when the
visitor prefers reduced motion. To give the scene a write-up, add
`content/writeups/<id>.md` with the same `id`; the write-up button appears on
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

The registry lists three kinds of scene. The grapher and the presets share
the expression pipeline in `src/math/`; showcases bring their own maths:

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
| typed expressions    |  | expressions as data  |  | bespoke simulations  |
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
| `src/scenes/` | Registry, grapher, presets, showcases |
| `src/ui/` | DOM chrome: scene menu, grapher panel, content panel, input |
| `src/content/` | Content schema, Markdown and HTML rendering, banner layout |
| `content/` | All copy: `content.ts` and the write-ups |
| `tests/` | Vitest suites |

Rules the code keeps to:

- The parser, the maths and the grid are free of DOM code, so they are unit
  tested in Node. Expressions are never passed to `eval` or `new Function`.
- All colours, fonts and character ramps come from `src/core/theme.ts`.
- The renderer redraws only the cells that changed since the last frame, from
  a cache of pre-drawn glyphs. If the frame rate stays under target for about
  two seconds the grid is made coarser, and finer again when there is
  headroom.
- The scene menu and the content panel are provisional (navigation is an open
  decision in `SPEC.md`) and are isolated in `src/ui/` so they can be replaced.

## Moving to a custom domain

In `vite.config.ts`, change `base` from `'/portfolio/'` to `'/'` and `siteUrl`
to the new origin. Nothing else refers to the path.
