# ASCII maths portfolio — build spec for Devin

Dec 13, 2026 · @Ramiar Chowdhury

## How to work through this spec

Work through the one-page redesign in phases 0 to 4. After each phase, report changes, lint, typecheck, unit, build and e2e results, and a browser checklist. Stop and wait for "next".

- Read the whole spec before starting Phase 0, but only implement the phase you have been asked to run.
- At the end of each phase, open a pull request against `main` with: what you built, how to see it in the browser, which acceptance criteria pass, and anything you were unsure about.
- Do not start the next phase until the owner explicitly approves the current one.
- Do not decide anything listed under "Open decisions". If a task depends on one, build the smallest neutral placeholder and flag it in the pull request.
- When the spec is silent on a detail, choose the simplest option that keeps the architecture below intact, and note the choice in the pull request.
- Keep `main` deployable at all times. Every merged phase must build, pass all tests and deploy to GitHub Pages.

## Concept and audience

This is a one-page portfolio for Ramiar Chowdhury, a first-year Financial Mathematics and Statistics student at LSE. Visitors land on About and can scroll to Projects. Keep the sections independent so Experience, Contact and side-rail animations can be added later.

The top navigation links to two sections:

1. **About** (`#about`) fills the viewport. Centre the figlet name banner and keep the bio readable over the decorative ASCII canvas (at least 4.5:1 contrast).
2. **Projects** (`#projects`) lists projects from `content/projects.ts`. Each can have an optional live demo. The first and only project for now is [ascii-grapher](https://github.com/ramiar-ch/ascii-grapher). The interactive grapher evolves in that repository, not here.

The audience is technical, mathematically minded people. They will judge the site on whether the maths is correct, whether it feels responsive, and whether the craft is visible. Favour precision and restraint over decoration.

## One-page redesign

These requirements supersede the original build's grapher UI, scene menu, provisional content panel and placeholder projects. Keep the existing visual style, renderer, maths and performance targets.

- **Phase 0: Prep.** Move the Source Serif 4 font face to the global stylesheet and record the test baseline. No visible change is expected.
- **Phase 1: Watch-only animations.** Remove the interactive grapher, editing panel, pan, zoom and `role="application"`. Keep all five presets and three showcases. Preserve the frozen engine in `src/math/` (including `plot.ts` and `view.ts`) and `src/scenes/grapher/{index,state,preset}.ts`. Preset sequences play through.
- **Phase 2: About.** Replace the content panel and scene menu with the scrollable landing section. Rotate animations about every 12 seconds. Show the name, a write-up of at most two sentences, pause/play and next. Pause offscreen or in a hidden tab. Show a still frame under reduced motion.
- **Phase 3: Projects.** Render cards from data. Show a static ASCII preview until "Run demo"; make no demo request before that click. Embed `https://ramiar-ch.github.io/ascii-grapher/?embed=1` with the current theme. Run at most one demo, pause it offscreen, resume it on return and remove it on close. Show "Demo coming soon" for projects without a demo.
- **Phase 4: Tests, CI and docs.** Cover cards with Vitest and happy-dom. Use Playwright with a local demo fixture, desktop and mobile browsers, axe and CI screenshot baselines. Gate deployment on lint, typecheck, unit tests, build and e2e in that order. Smoke-test the live embed separately without blocking deployment. Update the README.

## Tech stack and constraints

TypeScript with Vite, no UI framework, deployed to GitHub Pages from `https://github.com/ramiar-ch/portfolio`.

| Area | Decision |
| --- | --- |
| Language | TypeScript, `strict` mode on |
| Build tool | Vite |
| UI framework | None. Plain DOM for the small amount of UI chrome (input, sliders, menus, panels) |
| Rendering | HTML `<canvas>` drawing monospaced characters, behind a swappable renderer interface |
| Expression parsing | Hand-written tokenizer and parser. Do not use math.js or any other expression library |
| Tests | Vitest |
| Hosting | GitHub Pages, built and deployed by a GitHub Actions workflow on every push to `main` |
| Domain | `ramiar-ch.github.io/portfolio` for now; a custom domain comes later |

Hard constraints:

- Because the repo is named `portfolio` (a project site, not `ramiar-ch.github.io`), set Vite's `base` to `/portfolio/`. Keep it in one config value so switching to a custom domain later means changing it to `/`.
- No runtime dependencies beyond what this spec allows. Ask before adding any. Small, well-known libraries are acceptable only where this spec or an approved pull request names them (see "Using the ascii-skills" for figlet.js).
- No backend, no analytics, no cookies, no tracking.
- Keep the parser, the maths and the renderer free of DOM code, so they can be unit tested in Node.

## Architecture

Everything draws into one shared character grid; a renderer turns that grid into pixels. Scenes (the grapher, each showcase) never touch the canvas directly.

```
portfolio/
  index.html              # shell + static plain-HTML content layer (see Accessibility)
  vite.config.ts          # base: '/portfolio/'
  .github/workflows/deploy.yml
  public/
    cv.pdf                # placeholder until the owner supplies the real CV
  content/
    content.ts            # bio, projects, experience, links: the ONLY file edited to change content
    writeups/*.md         # one maths write-up per showcase
  src/
    main.ts               # boot, scene switching, main loop
    core/
      grid.ts             # Grid: width x height cells, each { char, style }
      loop.ts             # requestAnimationFrame loop, time t, FPS measurement
      adaptive.ts         # coarsens/refines grid size to hold the FPS target
      theme.ts            # colour tokens and character ramps (filled after Phase 0)
    render/
      renderer.ts         # interface Renderer { resize(); draw(grid); }
      canvas-renderer.ts  # the one implementation for now
    math/
      lexer.ts
      parser.ts           # -> AST
      compile.ts          # AST -> fast JS evaluator function
      plot.ts             # samples expressions, rasterises curves into the grid
    scenes/
      scene.ts            # interface Scene { id; title; init(); update(t, dt); draw(grid); dispose(); }
      registry.ts         # the single list of all scenes; add/remove a scene here only
      grapher/
      showcases/          # one folder per bespoke simulation
    ui/                   # expression input, sliders, preset menu, content panel
  tests/
```

Key rules:

- **One-line add/remove.** A showcase is a self-contained module implementing `Scene`. Adding or removing one means adding or removing its folder and one line in `registry.ts`. The owner expects to change the showcase list later.
- **Content is data.** No copy, names, links or project details inside `src/`. All of it comes from `content/`.
- **Renderer is swappable.** Only `render/` knows about `<canvas>`. A `<pre>`-based renderer must be possible later without touching scenes.
- **Theme in one place.** All colours and character ramps come from `theme.ts`, so the Phase 0 choice is applied in one file.

## Visual design

The site is bright: cream background, dark grey characters. It should feel like a printed maths paper, not a dark hacker terminal. Do not build a dark mode.

Fixed:

- Background: cream. Characters: dark grey. Exact values are chosen in Phase 0.
- Monospaced font throughout the canvas; text in the UI chrome may use a second, complementary typeface.
- Restraint. At most one accent colour, used only for whatever the eye should follow (the curve being drawn, the epicycle tip, the active slider).

Decided by mockups in Phase 0 (do not choose these yourself):

- Exact cream and grey values.
- Accent colour, or none.
- Character style: brightness ramp (e.g. `  .:-=+*#%@ `) for shaded showcases, line characters (`/ \ | _ ─ ╱ ╲`) for crisp grapher curves, or a mix. The working assumption is ramp for showcases and line characters for the grapher.
- Grid density: chunky and readable as text, or fine enough to read as an image from a distance. The working assumption is medium-fine.
- Fonts.

## Grapher and expression parser

Version 1 plots explicit, parametric and polar curves with slider parameters and a global time variable `t`. Implicit equations and 3D surfaces are out of scope until after Phase 5.

### Supported forms

| Form | Syntax typed by the user | Example |
| --- | --- | --- |
| Explicit | `y = f(x)` | `y = a*sin(b*x - t)` |
| Parametric | `(f(s), g(s))`, curve parameter `s` | `(cos(3s), sin(2s + t))` |
| Polar | `r = f(theta)` | `r = 1 + cos(theta)` |

Reserved names: `x`, `y` (explicit), `s` (parametric parameter), `r` and `theta` (polar), `t` (time, always the animation clock in seconds), `pi`, `e`. `t` never means the parametric parameter; that is `s`, so any expression can be animated by `t`. Display `theta` as `θ`.

Default ranges: `s` runs over \[0, 2π\] and `theta` over \[0, 2π\], each editable per expression.

### Parser requirements

- Pipeline: lexer → parser (recursive descent or shunting-yard) → AST → compiled JavaScript evaluator. Never use `eval` or `new Function` on user input.
- Operators: `+ - * / ^`, unary minus, parentheses. `^` is right-associative and binds tighter than unary minus (`-x^2` = −(x²)).
- Implicit multiplication, as in Desmos: `2x`, `3sin(x)`, `(x+1)(x-1)`, `2pi`.
- Functions: `sin cos tan asin acos atan sinh cosh tanh exp ln log sqrt abs floor ceil min max`.
- Errors are friendly and positioned: say what is wrong and where (e.g. "unexpected ')' at column 9"). A broken expression never crashes the page; the last valid plot stays visible.
- Any other single-letter identifier (e.g. `a`, `b`, `k`) becomes a **slider parameter** automatically.

### Sliders

- Created automatically for each parameter: default value 1, default range \[−10, 10\], with editable min, max and step.
- Each slider can be set to animate (sweep back and forth between its bounds).
- A preset is stored as data: expression(s), slider values and ranges, and view window.

### Plotting

- Several expressions at once, each in its own style (the accent colour is reserved for the selected one).
- Pan by dragging, zoom with scroll or pinch, and a reset-view control. Axes and light gridlines drawn in characters.
- Sample adaptively so steep sections are not broken, and do not draw lines across discontinuities (e.g. `tan(x)` asymptotes).
- With line-character style, pick each cell's character from the local slope.

## Presets and showcases

Version 1 ships five expression presets and three bespoke showcases. The list is provisional: the owner will add and remove items later, so each must be independent (see Architecture).

### Expression presets (run through the grapher)

| Preset | Expression(s) | What it shows |
| --- | --- | --- |
| Travelling wave | `y = a*sin(b*x - t)` | Basic animation with `t` and sliders |
| Drifting Lissajous | `(sin(a*s + t), sin(b*s))` | Parametric curve changing shape over time |
| Sweeping rose | `r = cos(k*theta)`, `k` animated | Polar curve morphing as `k` sweeps |
| Taylor series of sin x | `sin(x)` plus partial sums adding one term at a time | Polynomials converging to a function |
| Fourier square wave | Partial sums adding one odd harmonic at a time | Harmonics building a square wave, Gibbs overshoot |

The Taylor and Fourier presets need term-by-term build-up. Implement this as a preset feature (a sequence of expressions revealed over time), not as special-case code in the grapher.

### Bespoke showcases (own code, each a `Scene`)

| Showcase | Description | Notes |
| --- | --- | --- |
| Fourier epicycles | Rotating circles, chained tip to tip, tracing the owner's initials "RC" | Compute the DFT of the target path at startup; tip and trail in the accent colour |
| Lorenz attractor | The Lorenz system (σ = 10, ρ = 28, β = 8/3) integrated with RK4, projected to 2D, slowly rotating | Shade by density or speed using the brightness ramp |
| Galton board | Balls dropping through pegs into bins, a histogram building up | The statistics piece: overlay the limiting normal curve once enough balls have fallen |

Each showcase:

- Runs indefinitely or loops cleanly, with no visible jump at the loop point.
- Has pause/play and restart controls.
- Links to its write-up (see Site content).

## Site content

All content lives in `content/` and is typed, so the owner can update the site by editing data files only. Use clearly marked placeholders wherever real content is not yet supplied.

| Content | Source | Status |
| --- | --- | --- |
| Bio | `content.ts`: name, one-line tagline, two- to three-sentence bio | Draft: Ramiar Chowdhury, first-year Financial Mathematics and Statistics, LSE. Owner will refine |
| Projects | `content.ts`: array of `{ title, summary, tags, links, year }` | Placeholders only: three clearly fake entries ("Project One" etc.). The owner chooses real projects later |
| Experience and roles | `content.ts`: array of `{ role, organisation, dates, summary }` | Placeholders |
| CV | `public/cv.pdf` | Placeholder PDF saying "CV coming soon". The owner will supply the real file |
| Contact and links | `content.ts`: email, GitHub (`ramiar-ch`), LinkedIn | Placeholders for email and LinkedIn |
| Maths write-ups | `content/writeups/<showcase-id>.md` | Required in v1, one per showcase. Draft each in 150–300 words: the maths behind it, the key equation, one interesting fact. Owner will edit |

Write-ups render formulas legibly; plain-text or ASCII-art equations are acceptable and fit the theme. Do not add a heavy maths typesetting library without asking.

How visitors reach this content is an open decision (see the last section). Until it is designed, expose it through a minimal, clearly provisional panel.

## Devices, performance and accessibility

The site must work on phones, hold its frame rate, and stay readable by people and machines that cannot see the canvas.

| Requirement | Standard |
| --- | --- |
| Mobile | Fully viewable: showcases and content work, and the grid adapts to screen width (about 40 columns on a phone). The grapher is desktop-first, with a usable but simplified layout on touch |
| Frame rate | 60 fps on a mid-range laptop; 30 fps acceptable on mobile |
| Adaptive quality | If the frame rate stays below target for about 2 seconds, coarsen the grid; refine it again when headroom returns. No visible flicker when switching |
| Hidden tabs | Pause the loop when the page is not visible |
| Reduced motion | When `prefers-reduced-motion` is set, show a static frame of each scene with a visible play button |
| Screen readers | Each scene has a short text description exposed to assistive technology |
| Plain-HTML layer | All portfolio content (bio, projects, experience, links, write-ups) is also in real semantic HTML in the built `index.html`, not only drawn on the canvas, so search engines and link previews can read it |
| Metadata | Page title, description and Open Graph tags (title, description, preview image) |
| Keyboard | Every control (input, sliders, preset menu, panels) is reachable and usable by keyboard |

## Testing

Automated tests are mandatory, and the CI workflow must run them and block deployment if any fail. The parser carries the heaviest coverage because a parser bug silently draws wrong graphs.

**Parser and evaluator (Vitest), at minimum:**

- Precedence and associativity: `2+3*4` = 14, `2^3^2` = 512, `-x^2` at x = 3 is −9.
- Implicit multiplication: `2x`, `3sin(x)`, `(x+1)(x-1)`, `2pi`.
- Identities across many sampled points (within 1e-9): `sin(x)^2 + cos(x)^2` = 1, `exp(ln(x))` = x for x > 0.
- Every listed function, constant and reserved variable.
- Parameter detection: `a*sin(b*x - t)` yields sliders `a` and `b` only.
- Errors: unbalanced brackets, unknown function, trailing operator and empty input each give a positioned, readable message without throwing.
- Each of the three forms (explicit, parametric, polar) is recognised and evaluated correctly.

**Other units:**

- Grid and plot rasterisation: a known curve lights the expected cells; discontinuities are not bridged.
- Lorenz RK4 step against a reference value; the DFT used by the epicycles reconstructs its input path.
- Galton board bin counts converge towards the binomial distribution over many seeded runs.
- `content.ts` passes its type schema.

**Checks every phase:** `npm run build`, `npm test` and a type check all pass; no console errors on load.

## Using the ascii-skills

The owner has adapted the skills from [full-stack-skills/ascii-skills](https://github.com/full-stack-skills/ascii-skills) for Devin. Read the relevant skill before the matching task. These skills target terminals, so apply their principles (character sets, alignment, frame timing, low flicker) to the browser canvas; do not emit ANSI escape codes or terminal-only output.

| Skill | Use it for | Phase |
| --- | --- | --- |
| `ascii-terminal-animation-pack` | Frame-rate targets, loop policy, low-flicker redraw rules for the main loop and every scene | 1, 3 |
| `ascii-image-to-ascii` | Brightness-to-character ramps, charset and width controls; designing the shading ramps in the mockups and showcases | 0, 3 |
| `ascii-cli-logo-banner-figletjs` (via the `ascii-cli-logo-banner` entry point) | An ASCII banner of the owner's name for the landing view. figlet.js is an approved dependency for this, with a font chosen in Phase 0 | 0, 4 |
| `ascii-mini-charts` | The Galton board histogram and any small inline charts | 3 |
| `ascii-table-renderer` | Showing projects and experience as ASCII tables, if the content panel uses that style | 4 |
| `ascii-text-art-library` | Reusable titles, dividers and notice boxes for the content panel and write-ups | 4 |
| `ascii-progress-and-spinner` | A loading indicator while the first scene initialises (e.g. computing the epicycle DFT) | 3, 5 |
| `ascii-diagram-boxflow` | Architecture diagram in the README | 5 |

Not needed: `ascii-ansi-colorizer` (no ANSI in a browser), `ascii-motd-profile-banner`, `ascii-cli-logo-banner-python` and `cli-ascii-logo`.

If a skill conflicts with this spec, the spec wins; note the conflict in the pull request.

## Original build phases (completed)

Phases 0 to 5 each end in a pull request and an approval gate. Every phase after 0 must leave the deployed site working.

### Phase 0: Mockups

Build three or four static mockups of the landing view so the owner can choose the visual style by looking.

- Each mockup is a standalone HTML page under `mockups/`, showing a frozen frame of the Lorenz attractor, one grapher curve with axes, and the name banner.
- All use a cream background and dark grey characters. Vary: exact tones, accent colour (including one with none), ramp vs line characters, grid density and fonts.
- Label each mockup with its choices so the owner can mix and match.
- **Done when:** the mockups are viewable in the browser and the owner has picked a direction. Record the choice in `theme.ts` at the start of Phase 1.

### Phase 1: Foundations

Repo scaffolding, renderer, main loop, parser and deployment.

- Vite + TypeScript project, Vitest, lint and type check; GitHub Actions workflow that tests, builds and deploys to Pages with `base: '/portfolio/'`.
- Grid, canvas renderer, main loop with `t`, FPS measurement and adaptive grid sizing; theme from Phase 0.
- Lexer, parser, compiler and the full parser test suite from the Testing section.
- A placeholder scene: one hard-coded curve, e.g. `y = sin(x - t)`, animating.
- **Done when:** the live site at `ramiar-ch.github.io/portfolio` shows the animating curve in the chosen style, resizes correctly, and all parser tests pass in CI.

### Phase 2: Grapher

The full interactive grapher.

- Expression input with live, positioned errors; multiple expressions; explicit, parametric and polar forms.
- Automatic sliders with editable ranges and animate toggles.
- Pan, zoom, reset view, axes, adaptive sampling, discontinuity handling, slope-based line characters.
- **Done when:** a visitor can type each example from the Grapher section and see it plotted and animated correctly; bad input shows an error and never blanks the plot.

### Phase 3: Presets and showcases

- The five expression presets, including term-by-term build-up for Taylor and Fourier.
- The three showcases: Fourier epicycles tracing "RC", Lorenz attractor, Galton board.
- A preset/showcase menu; pause, play and restart; scene registry with one-line add/remove.
- **Done when:** every preset and showcase runs and loops cleanly at the frame-rate targets, and their unit tests pass.

### Phase 4: Content, write-ups and accessibility

- `content.ts` with placeholders, placeholder `cv.pdf`, name banner, write-ups for all three showcases.
- The minimal provisional content panel (see Open decisions).
- Plain-HTML content layer, scene descriptions, reduced-motion behaviour, keyboard access, metadata and Open Graph tags.
- **Done when:** all content is reachable on desktop and mobile, the built `index.html` contains the content as readable HTML, and reduced motion shows static frames with play buttons.

### Phase 5: Polish and launch

- Mobile layout pass, performance pass on a throttled CPU, cross-browser check (Chrome, Firefox, Safari).
- README with setup, how to edit content, how to add or remove a scene, and an architecture diagram.
- Remove `mockups/` from the deployed build.
- **Done when:** frame-rate targets hold, no console errors, and the owner signs off on the live site.

## Open decisions

These belong to the owner. Do not make them; build the neutral placeholder described and flag it in the pull request.

| Decision | Placeholder until decided |
| --- | --- |
| Final showcase list | The three in this spec; keep each removable in one line |
| Visual style details | Chosen by the owner from the Phase 0 mockups |
| Real CV | Placeholder PDF |
| Custom domain | `base: '/portfolio/'` on GitHub Pages |
| Email and LinkedIn URLs | Placeholders in `content.ts` |

Deferred until after Phase 5: implicit equations (e.g. `x^2 + y^2 = 1`) and rotatable 3D surfaces with ASCII shading.
