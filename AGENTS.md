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

# Content
- All copy lives in `content/content.ts` and `content/writeups/<scene-id>.md`. The plugin in `vite.config.ts` renders it into `index.html` at the `<!--content:head-->` and `<!--content:body-->` markers and builds the name banner with figlet (`virtual:banner`).
- `node.d.ts` declares the few Node functions `vite.config.ts` uses; `@types/node` is not installed.
- To check reduced motion: Chrome DevTools → Rendering → "Emulate CSS prefers-reduced-motion".
