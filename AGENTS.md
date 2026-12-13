# Agent rules

- Do not add Co-Authored-By trailers or any Devin/AI attribution to commit messages, PR descriptions, or code.

# Rules for every session
- SPEC.md is the source of truth. Read it fully before doing anything.
- Work only on the phase you are asked to run. Never start the next phase.
- Never decide anything in SPEC.md "Open decisions". Use the placeholder and flag it.
- No new dependencies without asking. Never use math.js, eval or new Function.
- Never delete, skip or weaken a test to make CI pass. If a test fails, fix the code or ask.
- Work on a branch named phase-N and open one pull request per phase.
- If anything in SPEC.md is ambiguous or contradictory, stop and ask instead of guessing.

# Commands
- `npm run dev`: local dev server (site is served under `/portfolio/`).
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`: all four must pass before a PR; CI runs the same.
- `npm run preview`: serve the production build. Add `?debug` to the URL for the FPS and grid-size readout.
- README.md covers setup, editing content, adding or removing a scene and the architecture; keep it in step with the code.

# Performance checks
- Chrome DevTools → Performance → CPU: 4× slowdown stands in for a mid-range laptop (60 fps target); device mode plus 6× for a phone (30 fps target). Read the result from `?debug`.
- Safari caps `requestAnimationFrame` at 30 fps in Low Power Mode. `AdaptiveQuality` only coarsens when the frame's own work fills a real share of the frame, so a capped but idle browser keeps the full grid.
- The canvas renderer redraws only changed cells (`src/render/frame-diff.ts`) from a glyph atlas; a scene that rewrites every cell every frame gives that saving up.

# Content
- All copy lives in `content/content.ts` and `content/writeups/<scene-id>.md`. The plugin in `vite.config.ts` renders it into `index.html` at the `<!--content:head-->` and `<!--content:body-->` markers and builds the name banner with figlet (`virtual:banner`).
- `node.d.ts` declares the few Node functions `vite.config.ts` uses; `@types/node` is not installed.
- To check reduced motion: Chrome DevTools → Rendering → "Emulate CSS prefers-reduced-motion".
