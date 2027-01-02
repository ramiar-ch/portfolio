# Portfolio v2

Static site modelled on patrickcollison.com. No runtime dependencies; ESLint, TypeScript, Playwright and KaTeX are dev-only.

- `npm run dev`: serve at http://localhost:3000 (set `PORT` to change). Pages and static files are read per request, so refresh to see edits; restart after changing `site.mjs`, `layout.mjs` or `latex.mjs`.
- `npm run build`: write the site to `dist/`.
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e` must all pass. Run `npx playwright install chromium` once before the e2e tests.
- `static/attractor/`: the About figure. `figure.js` is the page wiring; do not change the shader maths or performance code in the other files. Mask the canvas in screenshot tests.
- `static/orbit/`: the Experience figure, in the same `.attractor-figure` markup as About.
- `static/neuron/`: the Questions figure, in the same `.attractor-figure` markup as About. It draws for 20 seconds and then stops.
- Projects is a grid of cards in `pages/projects.html`. Covers are videos at `static/projects/<slug>.mp4` (add a `<source>` in the card's `<video>`) with `poster` stills at `static/projects/<slug>.jpg`, played on hover by `static/projects/covers.js`.
- LaTeX works in any page: `\(...\)` inline, `\[...\]` displayed. `latex.mjs` converts it to MathML with KaTeX (dev-only) at build time; invalid LaTeX fails the build.
- `static/fourier/`: the square wave figure on Mathematics.
- `static/rnn/`: the attractor on Writing. `field.js` has the settings and the maths; it is drawn by `static/orbit/orbit.js`, so changes there affect both figures.
- To add a page, create `pages/<slug>.html` (content only) and add it to `menu` in `site.mjs`.
- Links are relative and extensionless, so the site works under a subpath but the host must serve `/about` from `about.html` (GitHub Pages does).
- Branches: work on `v2`. `v1` (tag `v1.0`) is the old ASCII portfolio; leave it alone. Pushing to `main` deploys to https://ramiar-ch.github.io/portfolio/, so only merge `v2` into it when asked.
- Do not add AI attribution or Co-Authored-By trailers to commits, PRs or code.
