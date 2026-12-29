# Portfolio v2 spec

## Attractor figure

- One animated figure on About, at the top of the text column in place of the profile image. It is as wide as the column, 16:9, transparent and unframed.
- No caption, button or on-page credit, at the owner's request. The credit comment stays in `attractor-shaders.js`.
- The canvas is 125% of the frame, centred and cropped. Ink only reaches the middle 80% of the canvas, so this enlarges the drawing without clipping it.
- Code is in `static/attractor/`. `figure.js` connects the supplied `createAttractor` to the page; the supplied files are unmodified. The `head` field in `site.mjs` loads it on About only.
- Uses the `colour` mode with its default settings. The animation starts at 3.5 s because the frame at 0 s is nearly empty, which matters for the reduced-motion still.
- Reduced motion shows a still image. Without WebGL or JavaScript the figure is hidden.
- `?debug` exposes `window.attractor`.
- Every page change is a full load, so `destroy()` is not called.

## Experience figure

- The active field from https://www.shadertoy.com/view/cdj3zz, with the same placement, markup, styles, reduced-motion, no-WebGL and `?debug` behaviour as About.
- Code is in `static/orbit/`: `field.js` is the maths, `orbit.js` the renderer, `figure.js` the page wiring.
- Keeps the sketch's field, 500 points per step, dot size, 0.997 fade and black on white. The framing is slightly tighter and recentred so the drawing fills the column.
- Dots are drawn as GL points instead of testing every point at every pixel. On load the trails build up from blank over 3 seconds. After a resize, or with reduced motion, they are filled in at once.

## Questions figure

- The attractor from https://www.shadertoy.com/view/XsBcDy on Questions, with the same placement, markup, styles, no-WebGL and `?debug` behaviour as About.
- Code is in `static/neuron/`: `field.js` is the maths, `neuron.js` the renderer, `figure.js` the page wiring.
- Keeps the sketch's map and its green-to-blue gradient, on a transparent canvas. The gradient preview bar is left out.
- Turned 20.8° anticlockwise from the sketch, so the long bottom edge is parallel to the text, and enlarged to fill the column.
- 512 seeded orbits plot 300,000 dots over 20 seconds, starting from blank and speeding up. It then stops rendering and keeps the drawing. The dots are the same size as on Experience. The sketch's look would take millions of faint dots; fewer, stronger ones are easier to see and cheaper to draw.
- Early dots are drawn in a stronger green so they can be seen one by one, then ease to their final strength as the lines fill in.
- Dot strength scales with the canvas, so the darkness is about the same at every size.
- It pauses off screen or in a hidden tab. After a resize or a lost WebGL context, the same points are replayed at once up to where it was.
- Reduced motion shows the finished drawing.

## Projects cards

- Projects is a 2-column grid of cards (1 column at 480px or narrower). Each card has a 16:9 video cover with a thin border, a bold title with a GitHub icon, an external-link icon and the year on the right, and a grey description.
- The icon links open the project in a new tab. Cards are listed in `pages/projects.html`.
- Covers are `static/projects/<slug>.mp4`, wired in with a commented `<source>` in the card's `<video>`. `static/projects/covers.js` plays the cover on hover or focus and pauses on leave, keeping `currentTime` so it resumes where it stopped. On touch, a tap toggles playback.
